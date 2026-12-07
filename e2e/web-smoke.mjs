// Small-phone + offline smoke test against the static web export.
// Usage: npx expo export --platform web && node e2e/web-smoke.mjs [distDir] [outDir] [--fixtures]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const dist = path.resolve(process.argv[2] ?? 'dist');
const out = path.resolve(process.argv[3] ?? 'e2e/screenshots');
const withFixtures = process.argv.includes('--fixtures');
fs.mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
const results = [];
const check = (name, ok) => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
};

for (const vp of [{ name: 'se1', width: 320, height: 568 }, { name: 'se3', width: 375, height: 667 }]) {
  const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith(base)) external.push(r.url()); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  const noOverflow = async (label) => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check(`${vp.name} ${label}: no horizontal overflow (${w[0]} <= ${w[1]})`, w[0] <= w[1]);
  };
  const shot = (n) => page.screenshot({ path: path.join(out, `${vp.name}-${n}.png`), fullPage: false });

  await page.goto(base);
  await page.getByText('Your reading').waitFor();
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await shot('01-home');
  await noOverflow('home');

  await page.getByLabel('Driver Operator, 0 of 5 readings complete').click();
  await page.getByText('0 of 5 readings complete').waitFor();
  await shot('02-track');
  await noOverflow('track');
  await page.getByTestId('toggle-co-cdl-2023-sec02').click();
  await page.getByText('1 of 5 readings complete').waitFor();
  check(`${vp.name} offline toggle updates track total`, true);

  await page.getByTestId('reading-row-ifsta-paad-4e-ch01').getByRole('button', { name: /Open IFSTA Chapter 1/ }).click();
  await page.getByText('Assigned source').waitFor();
  await shot('03-reading');
  await noOverflow('reading');
  await page.getByTestId('note-input').fill('Offline note test');
  await page.getByText('Save note').click();
  await page.goBack();
  await page.goBack();
  await page.getByText('Your reading').waitFor();
  for (const [name, total] of [['Driver Operator', 5], ['Driver Operator Pumper', 16], ['Driver Operator Aerial', 8]]) {
    check(`${vp.name} home shows 1 of ${total} for ${name}`, (await page.getByLabel(`${name}, 1 of ${total} readings complete`).count()) === 1);
  }
  await shot('04-home-progress');

  // Restart: reload the app (online only for the static file server) and confirm progress survives.
  await context.setOffline(false);
  await page.reload();
  await page.getByText('Your reading').waitFor();
  await context.setOffline(true);
  check(`${vp.name} progress survives restart`, (await page.getByLabel('Driver Operator Aerial, 1 of 8 readings complete').count()) === 1);
  check(`${vp.name} continue studying resumes last reading`, (await page.getByLabel('Continue studying: IFSTA Chapter 1').count()) === 1);

  await page.getByText('Practice', { exact: true }).last().click();
  await page.getByText('Flashcards & quizzes').waitFor();
  await shot('05-practice');
  await noOverflow('practice');

  if (withFixtures) {
    await page.getByText('Start quiz').click();
    await page.getByText('[TEST FIXTURE] Question 1').waitFor();
    await page.getByTestId('choice-a').click();
    await shot('06-quiz-feedback');
    await noOverflow('quiz');
    await page.getByText('Next question').click();
    await page.getByTestId('choice-a').click();
    await page.getByText('Next question').click();
    await page.getByTestId('choice-a').click();
    await page.getByText('See results').click();
    await page.getByTestId('score').waitFor();
    await shot('07-results');
    await noOverflow('results');
    await page.goBack();
    await page.getByText('Flashcards & quizzes').waitFor();
    await page.getByText('Start flashcards').click();
    await page.getByTestId('flashcard').waitFor();
    await page.getByTestId('flashcard').click();
    await shot('08-flashcard-back');
  } else {
    check(`${vp.name} practice empty state`, (await page.getByText('No reviewed practice yet').count()) === 1);
  }

  check(`${vp.name} no requests left the device`, external.length === 0);
  check(`${vp.name} no page errors`, errors.length === 0);
  if (errors.length) console.log(errors);
  await context.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
