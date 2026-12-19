// Manual control experiment for Explorer preview switches. This loads no
// Garnet code and renders no image data. Times are sampled, not frame-exact.
const { _electron } = require('playwright-core');
const fs = require('node:fs'),
  path = require('node:path');
const exe = process.argv[2];
if (!exe) throw Error('Usage: node test/white-switch.js PATH_TO_VSCODE');
const p = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'garnet-vsix-white-'));
const ext = path.join(p, 'ext', 'garnet-test.white-only-0.0.1');
fs.mkdirSync(ext, { recursive: true });
fs.writeFileSync(
  path.join(ext, 'package.json'),
  JSON.stringify({
    name: 'white-only',
    publisher: 'garnet-test',
    version: '0.0.1',
    engines: { vscode: '^1.85.0' },
    main: './extension.js',
    contributes: {
      customEditors: [
        {
          viewType: 'garnet.image',
          displayName: 'Solid White Test',
          selector: [{ filenamePattern: '*.bmp' }],
          priority: 'default',
        },
      ],
    },
  }),
);
fs.writeFileSync(
  path.join(ext, 'extension.js'),
  `const vscode=require('vscode');
exports.activate=context=>{
 const registration=vscode.window.registerCustomEditorProvider('garnet.image',{
 openCustomDocument(uri){return {uri,dispose(){}};},
 resolveCustomEditor(doc,panel){
   panel.webview.html='<!DOCTYPE html><html style="background:#fff!important"><head><title>Solid white test</title></head><body style="background:#fff!important;margin:0"><div id="white-only" data-file="'+encodeURIComponent(doc.uri.path.split('/').pop())+'" style="position:fixed;inset:0;background:#fff"></div></body></html>';
 }
 },{supportsMultipleEditorsPerDocument:true,webviewOptions:{retainContextWhenHidden:true}});
 context.subscriptions.push(registration);
};`,
);
console.log('Disposable profile', p);
async function run() {
  const dir = path.join(p, 'switch-cube');
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= 6; i++) fs.writeFileSync(path.join(dir, i + '.bmp'), Buffer.alloc(0));
  const settings = path.join(p, 'user', 'User', 'settings.json');
  fs.mkdirSync(path.dirname(settings), { recursive: true });
  fs.writeFileSync(
    settings,
    JSON.stringify({
      'workbench.editorAssociations': { '*.bmp': 'garnet.image' },
      'workbench.startupEditor': 'none',
      'workbench.secondarySideBar.defaultVisibility': 'hidden',
    }),
  );
  const app = await _electron.launch({
    executablePath: exe,
    args: [
      '--user-data-dir=' + path.join(p, 'user'),
      '--extensions-dir=' + path.join(p, 'ext'),
      '--disable-workspace-trust',
      '--skip-welcome',
      '--skip-release-notes',
      '--disable-updates',
      '--disable-telemetry',
      '--new-window',
      dir,
    ],
    timeout: 25000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForTimeout(2800);
    await page.keyboard.press('Escape');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Shift+e' : 'Control+Shift+e');
    const entry = (n) =>
      page
        .locator('.explorer-viewlet .monaco-list-row')
        .filter({ hasText: n + '.bmp' })
        .first();
    await entry(1).click({ timeout: 4000 });
    async function waitFor(n) {
      const end = Date.now() + 6500;
      while (Date.now() < end) {
        for (const f of page.frames())
          if (
            await f
              .evaluate((s) => document.getElementById('white-only')?.dataset.file === s, n + '.bmp')
              .catch(() => false)
          )
            return f;
        await page.waitForTimeout(40);
      }
      throw Error('no image ' + n);
    }
    const first = await waitFor(1);
    const box = await first.locator('#white-only').boundingBox();
    console.log('box', box);
    const pos = {
      x: Math.floor(box.x + box.width * 0.12),
      y: Math.floor(box.y + box.height * 0.12),
      width: 2,
      height: 2,
    };
    const win = await app.browserWindow(page);
    for (const n of [2, 3, 4, 5, 6]) {
      await page.waitForTimeout(170);
      const shot = win.evaluate(async (w, rect) => {
        const start = Date.now(),
          pixels = [];
        let last = -1;
        while (Date.now() - start < 680) {
          const b = (await w.webContents.capturePage(rect)).toBitmap();
          const c = Math.round((b[0] + b[1] + b[2]) / 3);
          if (Math.abs(last - c) > 10) {
            pixels.push([Date.now() - start, c]);
            last = c;
          }
          await new Promise((resolve) => setTimeout(resolve, 4));
        }
        return pixels;
      }, pos);
      await entry(n).click({ timeout: 4000 });
      await page.waitForTimeout(570);
      await waitFor(n);
      const trace = await shot;
      const dark = trace.findIndex(([, v]) => v < 128);
      const white = trace.find(([t, v]) => dark >= 0 && t > trace[dark][0] && v > 240);
      console.log(
        n + '.bmp',
        white ? 'approx ' + (white[0] - trace[dark][0]) + ' ms dark' : 'no complete dark interval sampled',
        trace,
      );
    }
  } finally {
    await app.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
