// Svenska Rallyt for Linux (snap, Flatpak and AppImage): one window with the game in it, as the Android app is. The game
// is the same files as the website, copied into game/ (npm run game). See docs/linux.md.
const { app, BrowserWindow, Menu, net, protocol, shell } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

const GAME = path.join(__dirname, "game");
// a fixed address, so what is stored (times, points, settings) stays when the app is updated: never change it.
// js/settings.js knows the app by it (LINUX_APP), and the key service lets it in (cloudflare/turn/worker.mjs)
const HOST = "svenska-rallyt", HOME = `app://${HOST}/index.html`;
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// without a graphics driver Chromium no longer draws 3D at all; the game is our own, so let it draw in software: slow, but it plays
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
// the co-driver's voice: the computer's own speech, where there is one (Speech Dispatcher)
app.commandLine.appendSwitch("enable-speech-dispatcher");
if (process.env.FLATPAK_ID) app.setDesktopName(process.env.FLATPAK_ID + ".desktop"); // so the window gets the icon

const TEXT = {
  en: { full: "Full screen", quit: "Quit" },
  nl: { full: "Volledig scherm", quit: "Afsluiten" },
  sv: { full: "Helskärm", quit: "Avsluta" }
};

const inGame = (url) => { try { const u = new URL(url); return u.protocol === "app:" && u.host === HOST && u.pathname === "/index.html"; } catch (_) { return false; } };
const outside = (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); }; // the player's own browser

let win = null;
function open() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360, autoHideMenuBar: true,
    backgroundColor: "#10202c", title: "Svenska Rallyt", icon: path.join(GAME, "icons", "icon-512.png"),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e) => { if (!inGame(e.url)) { e.preventDefault(); outside(e.url); } });
  win.on("closed", () => { win = null; });
  win.loadURL(HOME);
}

// app://svenska-rallyt/<file>: the files of the game, and nothing outside game/
async function serve(req) {
  const none = () => new Response("Not found", { status: 404 });
  let file;
  try {
    const u = new URL(req.url); if (u.host !== HOST) return none();
    file = path.join(GAME, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
    if (!file.startsWith(GAME + path.sep)) return none();
    return await net.fetch(pathToFileURL(file).toString());
  } catch (_) { return none(); }
}

if (!app.requestSingleInstanceLock()) app.quit(); // started again: the window that is open comes to the front
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => {
    const text = TEXT[app.getLocale().slice(0, 2)] || TEXT.en;
    // the bar hides (Alt shows it); its keys always work
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: "Svenska Rallyt", submenu: [
      { role: "togglefullscreen", label: text.full, accelerator: "F11" },
      { type: "separator" },
      { role: "quit", label: text.quit, accelerator: "Control+Q" }
    ] }]));
    protocol.handle("app", serve);
    open();
  });
}
