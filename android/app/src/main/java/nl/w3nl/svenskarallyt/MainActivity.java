package nl.w3nl.svenskarallyt;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.hardware.input.InputManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.Locale;

/**
 * Svenska Rallyt on Android (phone, tablet, Chromebook), always in landscape (AndroidManifest.xml).
 *
 * The game is inside the app (assets/game, put there by the workflow "Build the Android app") and is loaded from an
 * https address, so localStorage (settings, best laps) works and no internet is needed to race alone. Racing together
 * uses the internet like the website does (WebRTC and the relays).
 *
 * A controller is passed on by the app itself as window.__nativePad, in the standard layout that js/input.js reads,
 * because the WebView does not pass on the Gamepad API on every device. The triggers are analogue (gas and brake).
 * The Back button (and the back gesture) asks the game for one step back (window.appBack); in the main menu the app
 * closes. Links to other sites open in the browser.
 *
 * window.RallytApp gives the game what a WebView lacks: a voice for the co-driver (js/codriver.js) and Android's share
 * sheet (js/dare.js, js/own.js), and a place among the device's pictures for a photo (js/photo.js). Only the game's own pages run in this WebView, so nothing else can call it.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME = "/assets/game/index.html";
    private static final String START = "https://" + HOST + GAME;
    private static final int N = 17;
    private static final int PICK_FILE = 1;

    private WebView web;
    // A D-pad can come as keys or as a "hat" axis, and a trigger as a key or as an axis: each keeps its own state,
    // the game gets them together.
    private final float[] keyButtons = new float[N];
    private final float[] axisButtons = new float[N];
    private final float[] buttons = new float[N];
    private final int[] presses = new int[N];
    private final float[] axes = new float[4];
    private String lastPad = "";
    private boolean padQueued = false;
    private InputManager inputs;
    private OnBackInvokedCallback backCallback;
    private TextToSpeech speech;
    private volatile boolean speechReady = false;
    private ValueCallback<Uri[]> picking; // who waits for the files you are choosing (js/own.js)

    /** A controller that goes away (unplugged, switched off) leaves nothing held: no gas pedal stuck down. */
    private final InputManager.InputDeviceListener devices = new InputManager.InputDeviceListener() {
        @Override public void onInputDeviceAdded(int id) { }
        @Override public void onInputDeviceChanged(int id) { }
        @Override public void onInputDeviceRemoved(int id) { releaseAll(); }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        startSpeech();
        web = makeWeb();
        setContentView(web);
        hideSystemBars();
        if (state == null) web.loadUrl(START);
        else web.restoreState(state);
        web.requestFocus();

        inputs = (InputManager) getSystemService(INPUT_SERVICE);
        inputs.registerInputDeviceListener(devices, null);
        // Android 13 and newer: Back (the button and the gesture) comes here, not as KEYCODE_BACK in dispatchKeyEvent.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback = this::goBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
    }

    /** The WebView with the game's settings: no file:// or content:// pages, the game's files from asset(). */
    private WebView makeWeb() {
        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // the game comes from asset() over https: no file:// or content:// pages
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return asset(request.getUrl());
            }

            // A new page (the game started again, or came back from the privacy policy) has counted no presses yet: start
            // from nothing too, or it would take every press so far for a new one and open menus by itself.
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (view != web) return;
                Arrays.fill(presses, 0);
                lastPad = "";
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost())) return false;
                // the source code, the licence and the privacy policy: in the browser, not in the game
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException e) {
                    // no browser: stay in the game
                }
                return true;
            }

            // The game's renderer stopped (Android needed its memory, or it crashed). Without this the app would close
            // with it; instead the game starts again in a new WebView, in the menu.
            @Override
            @TargetApi(Build.VERSION_CODES.O)
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == web) restartWeb();
                else view.destroy();
                return true;
            }
        });
        // "Open a file" (js/own.js): Android's own file picker; the game gets only the files you choose there
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams params) {
                picked(null);
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(pick, PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    return false; // no file picker: the text can still be pasted
                }
                picking = done;
                return true;
            }
        });
        w.addJavascriptInterface(new Bridge(), "RallytApp");
        w.setFocusable(true);
        w.setFocusableInTouchMode(true);
        return w;
    }

    /** Android's own speech, for the co-driver. It takes a moment to start; until then the game shows only the arrow. */
    private void startSpeech() {
        speech = new TextToSpeech(getApplicationContext(), status -> speechReady = status == TextToSpeech.SUCCESS);
        speech.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
        speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { said(id); }
            @Override @SuppressWarnings("deprecation") public void onError(String id) { said(id); }
            @Override public void onError(String id, int code) { said(id); }
            @Override public void onStop(String id, boolean interrupted) { said(id); }
        });
    }

    /** Tell the game these words are out (or never will be), so it can say the next ones. The id is the game's number. */
    private void said(String id) {
        if (id == null || !id.matches("\\d{1,9}")) return;
        runOnUiThread(() -> {
            if (web != null && !isDestroyed()) web.evaluateJavascript("window.coAppSaid&&coAppSaid(" + id + ")", null);
        });
    }

    /** What the game can ask of the app, as window.RallytApp. These run on a thread of the WebView, not on the main one. */
    private final class Bridge {
        /** Whether Android's speech has started. */
        @JavascriptInterface
        public boolean ready() { return speechReady; }

        /** Whether there is a voice for this language ("nl-NL") on the device. */
        @JavascriptInterface
        public boolean voice(String lang) {
            if (!speechReady || lang == null) return false;
            try {
                return speech.isLanguageAvailable(Locale.forLanguageTag(lang)) >= TextToSpeech.LANG_AVAILABLE;
            } catch (RuntimeException e) { // a speech engine that fell over: then no voice
                return false;
            }
        }

        /** Say this now, instead of what is still being said; said() tells the game when it is out. */
        @JavascriptInterface
        public void speak(String text, String lang, float volume, float rate, int id) {
            int ok = TextToSpeech.ERROR;
            if (speechReady && text != null && lang != null) {
                try {
                    speech.setLanguage(Locale.forLanguageTag(lang));
                    speech.setSpeechRate(rate);
                    Bundle how = new Bundle();
                    how.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clamp(volume));
                    ok = speech.speak(text, TextToSpeech.QUEUE_FLUSH, how, Integer.toString(id));
                } catch (RuntimeException e) {
                    ok = TextToSpeech.ERROR;
                }
            }
            if (ok != TextToSpeech.SUCCESS) said(Integer.toString(id));
        }

        @JavascriptInterface
        public void hush() { if (speechReady) speech.stop(); }

        /**
         * Keeps a photo of the race (a JPEG in base64) among the device's own pictures, in an album of the game. Since
         * Android 10 an app may add pictures without a permission; on an older one it says no (false).
         */
        @JavascriptInterface
        public boolean photo(String name, String data) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || name == null || data == null) return false;
            if (!name.matches("[a-z0-9-]{1,80}\\.jpg") || data.length() > 40000000) return false;
            Uri uri = null;
            try {
                byte[] jpeg = Base64.decode(data, Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Svenska Rallyt");
                uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return false;
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new IOException("no stream");
                    out.write(jpeg);
                }
                return true;
            } catch (IOException | RuntimeException e) {
                if (uri != null) getContentResolver().delete(uri, null, null); // no empty picture left behind
                return false;
            }
        }

        /** Android's share sheet with this text: you pick the app and who gets it. */
        @JavascriptInterface
        public void share(String text) {
            if (text == null || text.length() > 200000) return;
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                try {
                    startActivity(Intent.createChooser(send, null));
                } catch (ActivityNotFoundException e) {
                    // nothing to share with
                }
            });
        }
    }

    /** Hands over the chosen files (null: none); the WebView waits for an answer each time. */
    private void picked(Uri[] files) {
        ValueCallback<Uri[]> done = picking;
        picking = null;
        if (done != null) done.onReceiveValue(files);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_FILE) return;
        Uri[] files = null;
        if (result == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                files = new Uri[clip.getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = clip.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                files = new Uri[] { data.getData() };
            }
        }
        picked(files);
    }

    private void restartWeb() {
        picking = null; // the WebView that asked is gone
        if (speechReady) speech.stop();
        WebView old = web;
        web = makeWeb();
        setContentView(web);
        old.destroy();
        padQueued = false; // a send planned on the old WebView never comes
        lastPad = "";
        web.loadUrl(START);
        web.requestFocus();
    }

    /**
     * The game's files from the app's assets, at https://appassets.androidplatform.net/assets/... (a secure origin, so
     * localStorage works). Anything else (another host, another path) goes to the network.
     */
    private WebResourceResponse asset(Uri url) {
        if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) return null;
        String path = url.getPath();
        if (path == null || !path.startsWith("/assets/")) return null;
        String name = path.substring("/assets/".length());
        if (name.isEmpty() || name.contains("..")) return missing();
        try {
            InputStream in = getAssets().open(name, AssetManager.ACCESS_STREAMING);
            String mime = mimeType(name);
            // text in UTF-8 (the game's texts hold å, ä, ö and emoji); images and fonts are bytes
            boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("+xml");
            return new WebResourceResponse(mime, text ? "utf-8" : null, in);
        } catch (IOException e) {
            return missing();
        }
    }

    /** A file the app does not hold: a real 404, so the game and the console see it as not found. */
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
    }

    /** The MIME type by file extension; a script must be text/javascript or the WebView will not run it. */
    private static String mimeType(String name) {
        int dot = name.lastIndexOf('.');
        int slash = name.lastIndexOf('/');
        String ext = dot <= slash ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            case "": return "text/plain"; // LICENSE
            default:
                String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return type != null ? type : "application/octet-stream";
        }
    }

    /** Back: the game takes one step back; in the main menu the app closes. On any other page: back to the game. */
    private void goBack() {
        String url = web.getUrl();
        Uri u = url == null ? null : Uri.parse(url);
        if (u != null && !(HOST.equals(u.getHost()) && GAME.equals(u.getPath()))) {
            if (web.canGoBack()) web.goBack(); else web.loadUrl(START);
            return;
        }
        web.evaluateJavascript("window.appBack ? window.appBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    private void releaseAll() {
        Arrays.fill(keyButtons, 0);
        Arrays.fill(axisButtons, 0);
        Arrays.fill(axes, 0);
        combine();
        sendPad();
    }

    /** The buttons the game sees: a key or an axis, whichever is pressed most; a press counts when a button goes down. */
    private void combine() {
        for (int i = 0; i < N; i++) {
            float v = Math.max(keyButtons[i], axisButtons[i]);
            if (v > .5f && buttons[i] <= .5f) presses[i]++;
            buttons[i] = v;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        super.onPause();
        releaseAll(); // nothing stays held while another app is in front
        if (speechReady) speech.stop();
        // Another app in front: the WebView stops its timers, and the game hears the page is hidden (a race on your
        // own pauses, the sound stops).
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private static boolean fromController(InputEvent e) {
        int src = e.getSource();
        return (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    /** An Android button as the button in the standard layout (as js/input.js reads it), or -1. */
    private static int standardButton(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;      // A: gas, choose
            case KeyEvent.KEYCODE_BUTTON_B: return 1;      // B: handbrake, back
            case KeyEvent.KEYCODE_BUTTON_X: return 2;      // X: brake
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;      // Y: back on the road
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;     // LB: previous car
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;     // RB: next car
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;     // LT: brake
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;     // RT: gas
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8; // Select / View: the controls
            case KeyEvent.KEYCODE_BUTTON_START: return 9;  // Start: pause, the settings
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            default: return -1;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        // Back before Android 13 (from 13 on it goes to the OnBackInvokedCallback)
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && backCallback == null) {
            if (!down && e.getRepeatCount() == 0) goBack();
            return true;
        }
        if (fromController(e)) {
            int b = standardButton(e.getKeyCode());
            if (b >= 0) {
                // A controller with analogue triggers often also sends them as keys: its axis alone decides, so a light
                // touch stays a little gas. A controller whose triggers are keys only still drives with them.
                if ((b == 6 || b == 7) && analogueTrigger(e.getDevice(), b)) return true;
                float v = down ? 1 : 0;
                if (keyButtons[b] != v) { keyButtons[b] = v; combine(); sendPad(); }
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (fromController(e) && e.getAction() == MotionEvent.ACTION_MOVE) {
            axes[0] = e.getAxisValue(MotionEvent.AXIS_X);
            axes[1] = e.getAxisValue(MotionEvent.AXIS_Y);
            axes[2] = e.getAxisValue(MotionEvent.AXIS_Z);
            axes[3] = e.getAxisValue(MotionEvent.AXIS_RZ);
            // the D-pad of many controllers comes in as a "hat" axis
            float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
            axisButtons[14] = hx < -.5f ? 1 : 0; axisButtons[15] = hx > .5f ? 1 : 0;
            axisButtons[12] = hy < -.5f ? 1 : 0; axisButtons[13] = hy > .5f ? 1 : 0;
            // the triggers are analogue (some controllers send them as brake and gas): a light touch is a little gas
            axisButtons[6] = clamp(Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)));
            axisButtons[7] = clamp(Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS)));
            combine();
            sendPad();
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    /** Whether this controller reports the trigger (6 LT, 7 RT) as an axis, which dispatchGenericMotionEvent reads. */
    private static boolean analogueTrigger(InputDevice d, int b) {
        if (d == null) return false;
        return b == 6
                ? d.getMotionRange(MotionEvent.AXIS_LTRIGGER) != null || d.getMotionRange(MotionEvent.AXIS_BRAKE) != null
                : d.getMotionRange(MotionEvent.AXIS_RTRIGGER) != null || d.getMotionRange(MotionEvent.AXIS_GAS) != null;
    }

    private static float clamp(float v) { return Float.isNaN(v) ? 0 : Math.max(0, Math.min(1, v)); }

    /** Send the controller to the game at most once per frame: a stick gives hundreds of small moves a second. */
    private void sendPad() {
        if (padQueued) return;
        padQueued = true;
        web.postOnAnimation(this::flushPad);
    }

    private static String round(float v) {
        float r = Float.isNaN(v) ? 0 : Math.round(v * 100) / 100f; // rounded: no noise
        return r == (int) r ? Integer.toString((int) r) : Float.toString(r);
    }

    private void flushPad() {
        padQueued = false;
        StringBuilder js = new StringBuilder("window.__nativePad={buttons:[");
        for (int i = 0; i < N; i++) js.append(i > 0 ? "," : "").append(round(buttons[i]));
        js.append("],presses:[");
        for (int i = 0; i < N; i++) js.append(i > 0 ? "," : "").append(presses[i]);
        js.append("],axes:[");
        for (int i = 0; i < axes.length; i++) js.append(i > 0 ? "," : "").append(round(axes[i]));
        js.append("]};");
        String out = js.toString();
        if (out.equals(lastPad)) return; // nothing changed
        lastPad = out;
        web.evaluateJavascript(out, null);
    }

    @Override
    protected void onDestroy() {
        if (inputs != null) inputs.unregisterInputDeviceListener(devices);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null)
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        if (speech != null) speech.shutdown();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
