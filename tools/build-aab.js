// `npm run build:aab`: builds a signed Google Play bundle (.aab) on GitHub Actions and downloads it to dist/.
// Usage: npm run build:aab [-- --ref <branch>]   (see docs/android.md)
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { setTimeout: delay } = require('timers/promises');

const root = path.resolve(__dirname, '..');
const workflow = 'android.yml';
const artifact = 'rallyt-google-play';
const archiveName = 'rallyt-google-play.7z';
const bundleName = 'svenska-rallyt.aab';

function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
  if (result.error) {
    if (result.error.code === 'ENOENT') {
      throw new Error(`"${command}" was not found. Install it and try again.`);
    }
    throw result.error;
  }
  if (result.status !== 0) {
    const details = capture ? result.stderr.trim() : '';
    throw new Error(`${command} exited with status ${result.status}${details ? `: ${details}` : ''}`);
  }
  return capture ? result.stdout : '';
}

function getRuns(ref) {
  return JSON.parse(run('gh', [
    'run', 'list', '--workflow', workflow, '--branch', ref,
    '--event', 'workflow_dispatch', '--limit', '20', '--json', 'databaseId,displayTitle',
  ], { capture: true }));
}

function parseRef(args) {
  let ref = 'main';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: npm run build:aab [-- --ref <branch>]');
      console.log('Builds a signed AAB with GitHub Actions; the default branch is main.');
      process.exit(0);
    }
    if (args[i] !== '--ref' || !args[i + 1] || args[i + 1].startsWith('--')) {
      throw new Error('Usage: npm run build:aab [-- --ref <branch>]');
    }
    ref = args[++i];
  }
  return ref;
}

async function main() {
  const ref = parseRef(process.argv.slice(2));
  run('gh', ['auth', 'status']);
  run('7z', ['i'], { capture: true });

  // This call's own id goes into the run's name (run-name in the workflow), so another `npm run build:aab` at the
  // same time can never hand us its run, and the run is never cancelled by another one.
  const request = `aab-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  // This command is for uploading the bundle yourself, and Google Play takes a version code only once, so say no to the
  // workflow's own upload. Only main does that; a branch may still have a workflow that does not know this input.
  const play = /^(refs\/heads\/)?main$/.test(ref) ? ['-f', 'play=false'] : [];
  console.log(`Starting ${workflow} on ${ref} (${request})…`);
  run('gh', ['workflow', 'run', workflow, '--ref', ref, '-f', `request=${request}`, ...play]);

  let id = null;
  const deadline = Date.now() + 90_000;
  while (!id && Date.now() < deadline) {
    await delay(2_000);
    id = (getRuns(ref).find(item => String(item.displayTitle || '').includes(`(${request})`)) || {}).databaseId;
  }
  if (!id) {
    throw new Error('The new workflow run was not found. Check Actions on GitHub and try again.');
  }

  run('gh', ['run', 'watch', String(id), '--exit-status']);

  const out = path.join(root, 'dist', `rallyt-aab-${id}`);
  fs.mkdirSync(out, { recursive: true });
  try {
    run('gh', ['run', 'download', String(id), '--name', artifact, '--dir', out]);
  } catch (error) {
    throw new Error(
      `Could not download the ${artifact} artifact: ${error.message}. ` +
      'If the workflow finished without a bundle, check that ANDROID_KEYSTORE_BASE64 and ' +
      'ANDROID_KEYSTORE_PASSWORD are configured as repository secrets in GitHub Actions.',
    );
  }

  const archive = path.join(out, archiveName);
  if (!fs.existsSync(archive)) {
    throw new Error(`${archiveName} was not included in the downloaded artifact.`);
  }
  console.log('\nEnter the Android signing-key password when 7-Zip asks for it:');
  run('7z', ['x', archive, `-o${out}`]);

  const bundle = path.join(out, bundleName);
  if (!fs.existsSync(bundle)) {
    throw new Error(`${bundleName} was not found in ${path.relative(root, out)}.`);
  }
  console.log(`\nReady: ${path.relative(root, bundle)}`);
}

main().catch(error => {
  console.error(`\nAAB build failed: ${error.message}`);
  process.exitCode = 1;
});
