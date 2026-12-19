// Optional end-to-end check against a VSIX installed into a disposable profile.
const { _electron } = require('playwright-core');

const path = require('node:path');
const assert = require('node:assert/strict');
async function check() {
  const [executablePath, profile] = process.argv.slice(2);
  assert.ok(executablePath && profile && path.basename(profile).startsWith('garnet-vsix-'));
  const fs = require('node:fs');
  const dir = fs.mkdtempSync(path.join(profile, 'fixture-'));
  const image = path.join(dir, 'cube1.dds');
  const git = (...args) =>
    require('node:child_process').execFileSync('git', args, { cwd: dir, windowsHide: true });
  git('init', '-q');
  git('lfs', 'install', '--local');
  git('lfs', 'track', '*.dds');
  fs.writeFileSync(image, require('./fixtures').cube());
  git('add', '.gitattributes', 'cube1.dds');
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'fixture',
  );
  const app = await _electron.launch({
    executablePath,
    args: [
      '--user-data-dir=' + path.join(profile, 'user'),
      '--extensions-dir=' + path.join(profile, 'ext'),
      '--disable-workspace-trust',
      '--skip-welcome',
      '--skip-release-notes',
      '--disable-updates',
      '--disable-telemetry',
      '--new-window',
      image,
    ],
    timeout: 20000,
  });
  try {
    const page = await app.firstWindow();
    const deadline = Date.now() + 18000;
    let retried = false;
    while (Date.now() < deadline) {
      if (!retried && Date.now() > deadline - 12000 && page.frames().length === 1) {
        retried = true;
        await page.keyboard.press('Escape');
        await page.keyboard.press(process.platform === 'darwin' ? 'Meta+p' : 'Control+p');
        await page.keyboard.insertText(image);
        await page.waitForTimeout(900);
        await page.keyboard.press('Enter');
      }
      for (const frame of page.frames()) {
        if (
          !(await frame
            .locator('#details')
            .count()
            .catch(() => 0))
        )
          continue;
        const details = await frame.locator('#details').innerText();
        if ((await frame.locator('#files').innerText()).includes('cube1.dds')) {
          console.log(details);
          assert.equal(await frame.locator('#face option').count(), 6);
          await frame.selectOption('#mip', '3', { timeout: 4000 });
          await frame.waitForFunction(() => document.querySelector('#a').width === 2, null, {
            timeout: 5000,
          });
          await frame.locator('#toggleHist').click({ timeout: 4000 });
          await frame.waitForSelector('#plots[aria-valuetext]', { timeout: 4000 });
          assert.equal(await frame.locator('#plots canvas:visible').count(), 5);
          assert.ok(await frame.isChecked('#histogram'));
          await frame.selectOption('#scopeMode', 'parade', { timeout: 4000 });
          await frame.waitForFunction(() => document.getElementById('scopePlot').width === 768, null, {
            timeout: 5000,
          });
          await frame.selectOption('#scopeMode', 'hist', { timeout: 4000 });
          await frame.locator('#closeHist').click({ timeout: 4000 });
          assert.equal(await frame.isChecked('#histogram'), false);
          console.log('Installed editor opened 6 faces, switched to mip 3 and verified the histogram');
          await frame.locator('#stage').click({ button: 'right', timeout: 4000 });
          await frame.locator('#history').click({ timeout: 4000 });
          await page.locator('.quick-input-widget input:visible').first().waitFor({ timeout: 6000 });
          await page.keyboard.press('Enter');
          await frame.waitForFunction(
            () => document.getElementById('stats').textContent.startsWith('0 / 256'),
            null,
            { timeout: 12000 },
          );
          console.log('Git HEAD comparison verified for LFS cube', await frame.locator('#stats').innerText());
          await frame.locator('#stage').click({ button: 'right', timeout: 4000 });
          await frame.locator('#overview').click({ timeout: 4000 });
          const until = Date.now() + 9000;
          while (Date.now() < until) {
            for (const overview of page.frames()) {
              if (
                !(await overview
                  .locator('#defaultViewer')
                  .count()
                  .catch(() => 0))
              )
                continue;
              assert.equal(await overview.locator('h1').innerText(), 'Inspect every texel.');
              for (const name of ['texels', 'diff', 'scopes', 'textures']) {
                await overview.locator('[aria-controls="' + name + '"]').click({ timeout: 4000 });
                const image = overview.locator('#' + name + ' img');
                assert.ok(await image.isVisible());
                await image.evaluate((el) => el.decode());
                assert.equal(await overview.locator('figure:visible').count(), 1);
              }
              for (const id of ['defaultViewer', 'defaultDiff']) {
                const control = overview.locator('#' + id);
                assert.equal(await control.isChecked(), false);
                await control.evaluate((el) => el.click());
                const setting = path.join(profile, 'user', 'User', 'settings.json');
                await page.waitForFunction(() => true);
                const timeout = Date.now() + 4000;
                while (
                  Date.now() < timeout &&
                  (!fs.existsSync(setting) ||
                    !fs.readFileSync(setting, 'utf8').includes('garnetTexture.' + id))
                )
                  await page.waitForTimeout(100);
                assert.ok(fs.readFileSync(setting, 'utf8').includes('garnetTexture.' + id));
                await control.evaluate((el) => el.click());
              }
              console.log('Overview and independent settings verified');
              return;
            }
            await page.waitForTimeout(200);
          }
          throw Error('Overview did not load');
        }
        if (await frame.locator('#status.error').count())
          throw Error(await frame.locator('#status').innerText());
      }
      await new Promise((r) => setTimeout(r, 350));
    }
    console.log(page.frames().map((f) => f.url().split('?')[0]));
    throw Error('Installed editor did not render');
  } finally {
    await app.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
