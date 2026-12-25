import { chromium } from 'playwright';
import fs from 'fs';

const pageUrl = process.env.PAGE_URL || 'https://whitneyglum-lab.github.io/SmartSpenders-/';
console.log('Smoke-testing:', pageUrl);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

const consoleLog = [];
const pageErrors = [];
const requestFailures = [];

page.on('console', msg => {
  const line = `[${msg.type()}] ${msg.text()}`;
  consoleLog.push(line);
  console.log('PAGE:', line);
});
page.on('pageerror', err => {
  const line = `pageerror: ${err.message}\n${err.stack || ''}`;
  pageErrors.push(line);
  console.log('PAGE-ERR:', line);
});
page.on('requestfailed', req => {
  const line = `${req.method()} ${req.url()} -> ${req.failure()?.errorText}`;
  requestFailures.push(line);
  console.log('REQ-FAIL:', line);
});
page.on('response', resp => {
  if (resp.status() >= 400) {
    console.log('BAD-STATUS:', resp.status(), resp.url());
  }
});

// Retry up to 6 times because Pages CDN may need a moment after deploy
let success = false;
let lastErr = null;
for (let attempt = 1; attempt <= 6; attempt++) {
  console.log(`\n--- Attempt ${attempt} ---`);
  try {
    const resp = await page.goto(pageUrl, { waitUntil: 'networkidle', timeout: 30000 });
    console.log('Initial response:', resp?.status());
    // Wait for React to mount: look for a non-empty #root
    await page.waitForFunction(
      () => {
        const r = document.getElementById('root');
        return r && r.children.length > 0 && r.textContent && r.textContent.trim().length > 0;
      },
      { timeout: 15000 }
    );
    const text = await page.textContent('#root');
    console.log('App mounted. #root text snippet:', (text || '').slice(0, 200));
    if (text && text.includes('SmartSpenders')) {
      success = true;
      break;
    } else {
      console.log('Mounted but no SmartSpenders text yet, retrying...');
      await new Promise(r => setTimeout(r, 10000));
    }
  } catch (e) {
    lastErr = e;
    console.log('Attempt failed:', e.message);
    await new Promise(r => setTimeout(r, 10000));
  }
}

if (!success) {
  console.log('\n=== FAILURE — gathering diagnostics ===');
  try {
    await page.screenshot({ path: 'smoke-screenshot.png', fullPage: true });
    const html = await page.content();
    fs.writeFileSync('smoke-page.html', html);
    fs.writeFileSync('smoke-console.log',
      'CONSOLE:\n' + consoleLog.join('\n') +
      '\n\nPAGE ERRORS:\n' + pageErrors.join('\n\n') +
      '\n\nREQUEST FAILURES:\n' + requestFailures.join('\n')
    );
    console.log('Last error:', lastErr?.message);
    console.log('Page console messages:', consoleLog.length);
    console.log('Page errors:', pageErrors.length);
    console.log('Request failures:', requestFailures.length);
    // Print all errors to the log
    if (pageErrors.length) {
      console.log('\n=== PAGE ERRORS ===');
      pageErrors.forEach(e => console.log(e));
    }
    if (requestFailures.length) {
      console.log('\n=== REQUEST FAILURES ===');
      requestFailures.forEach(e => console.log(e));
    }
  } catch (e) {
    console.log('Could not capture diagnostics:', e.message);
  }
}

await browser.close();
process.exit(success ? 0 : 1);
