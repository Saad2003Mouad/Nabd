import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';

const WEB_URL = process.env.PLAYWRIGHT_WEB_URL || 'http://127.0.0.1:3000';
const API_URL = process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:4000';
const SCREENSHOT_DIR =
  process.env.PLAYWRIGHT_SCREENSHOT_DIR ||
  path.resolve('artifacts/playwright-screenshots');
const CHROME_PATH =
  process.env.CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

function passwordFor(key) {
  const seed = process.env.NABD_WORKSPACE_PASSWORD_SEED?.trim();
  if (!seed || seed.length < 24) {
    throw new Error('NABD_WORKSPACE_PASSWORD_SEED must be set via dotenv');
  }
  const body = createHmac('sha256', seed)
    .update(`nabd-workspace:${key}:v1`)
    .digest('base64url')
    .slice(0, 15);
  return `Nabd!${body}7`;
}

async function waitForServer(url, name, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${name} did not become ready at ${url} within ${timeoutMs}ms`);
}

async function auditPage(page, { name, url, viewport, locale, screenshotFile }) {
  await page.setViewportSize(viewport);
  await page.context().addCookies([
    {
      name: 'nabd_locale',
      value: locale,
      url: WEB_URL,
    },
  ]);

  const errors = [];
  const serverErrors = [];
  const onConsole = (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  };
  const onResponse = (res) => {
    if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
  };
  page.on('console', onConsole);
  page.on('response', onResponse);

  await page.goto(`${WEB_URL}${url}`, { waitUntil: 'networkidle', timeout: 60_000 });
  // Scroll down in viewport steps so IntersectionObserver-based animations and
  // scroll-driven components hydrate cleanly, matching a real user scrolling.
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.75));
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(900);
  const htmlDir = await page.evaluate(() => document.documentElement.getAttribute('dir'));
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );

  // Run WCAG 2.0/2.1 A/AA axe-core audit
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const seriousOrCritical = axe.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  if (screenshotFile) {
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, screenshotFile),
      fullPage: true,
    });
  }

  page.off('console', onConsole);
  page.off('response', onResponse);

  return {
    name,
    url,
    locale,
    viewport: `${viewport.width}x${viewport.height}`,
    htmlDir,
    overflow,
    consoleErrors: errors,
    serverErrors,
    axeViolations: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')),
    })),
    seriousOrCriticalCount: seriousOrCritical.length,
  };
}

async function loginAs(page, email, key) {
  await page.goto(`${WEB_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"], input[name="email"]', email);
  await page.fill('input[type="password"], input[name="password"]', passwordFor(key));
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60_000 }),
    page.click('button[type="submit"]'),
  ]);
}

async function main() {
  await waitForServer(`${API_URL}/api/v1/health`, 'NABD API');
  await waitForServer(`${WEB_URL}/`, 'NABD Web');

  const healthRes = await fetch(`${API_URL}/api/v1/health`);
  const healthJson = await healthRes.json();
  console.log('HEALTH CHECK:', JSON.stringify(healthJson));

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const results = [];
  try {
    // 1. Public & Auth routes in RTL (ar) & LTR (en) across desktop/tablet/mobile
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    results.push(
      await auditPage(page, {
        name: 'landing-ar-desktop',
        url: '/',
        viewport: { width: 1280, height: 800 },
        locale: 'ar',
        screenshotFile: '01-landing-ar-desktop.png',
      }),
    );
    results.push(
      await auditPage(page, {
        name: 'landing-en-desktop',
        url: '/',
        viewport: { width: 1280, height: 800 },
        locale: 'en',
        screenshotFile: '02-landing-en-desktop.png',
      }),
    );
    results.push(
      await auditPage(page, {
        name: 'doctors-ar-mobile',
        url: '/doctors',
        viewport: { width: 375, height: 812 },
        locale: 'ar',
        screenshotFile: '03-doctors-ar-mobile.png',
      }),
    );
    results.push(
      await auditPage(page, {
        name: 'login-ar-tablet',
        url: '/login',
        viewport: { width: 768, height: 1024 },
        locale: 'ar',
        screenshotFile: '04-login-ar-tablet.png',
      }),
    );
    await ctx.close();

    // 2. Patient portal journey (dashboard, notifications, records, consent)
    const patCtx = await browser.newContext();
    const patPage = await patCtx.newPage();
    await loginAs(patPage, 'patient@nabd.test', 'patient');
    results.push(
      await auditPage(patPage, {
        name: 'patient-dashboard-ar',
        url: '/patient',
        viewport: { width: 1280, height: 800 },
        locale: 'ar',
        screenshotFile: '05-patient-dashboard-ar.png',
      }),
    );
    results.push(
      await auditPage(patPage, {
        name: 'patient-records-en-mobile',
        url: '/patient/records',
        viewport: { width: 375, height: 812 },
        locale: 'en',
        screenshotFile: '06-patient-records-en-mobile.png',
      }),
    );
    await patCtx.close();

    // 3. Doctor portal journey (dashboard, reference library, clinical)
    const docCtx = await browser.newContext();
    const docPage = await docCtx.newPage();
    await loginAs(docPage, 'doctor@nabd.test', 'doctor');
    results.push(
      await auditPage(docPage, {
        name: 'doctor-dashboard-ar',
        url: '/doctor',
        viewport: { width: 1280, height: 800 },
        locale: 'ar',
        screenshotFile: '07-doctor-dashboard-ar.png',
      }),
    );
    results.push(
      await auditPage(docPage, {
        name: 'doctor-reference-library-en',
        url: '/doctor/reference-library?q=aspirin',
        viewport: { width: 1280, height: 800 },
        locale: 'en',
        screenshotFile: '08-doctor-reference-library-en.png',
      }),
    );
    await docCtx.close();

    // 4. Organization portal journey (reports w/ Recharts, patients w/ TanStack Table)
    const orgCtx = await browser.newContext();
    const orgPage = await orgCtx.newPage();
    await loginAs(orgPage, 'owner@nabd.test', 'owner');
    results.push(
      await auditPage(orgPage, {
        name: 'org-reports-ar',
        url: '/org/reports',
        viewport: { width: 1280, height: 800 },
        locale: 'ar',
        screenshotFile: '09-org-reports-ar.png',
      }),
    );
    results.push(
      await auditPage(orgPage, {
        name: 'org-patients-en',
        url: '/org/patients',
        viewport: { width: 1280, height: 800 },
        locale: 'en',
        screenshotFile: '10-org-patients-en.png',
      }),
    );
    await orgCtx.close();

    // 5. Admin portal journey (clinical knowledge console + security MFA)
    const admCtx = await browser.newContext();
    const admPage = await admCtx.newPage();
    await loginAs(admPage, 'admin@nabd.test', 'admin');
    results.push(
      await auditPage(admPage, {
        name: 'admin-knowledge-ar',
        url: '/admin/knowledge',
        viewport: { width: 1280, height: 800 },
        locale: 'ar',
        screenshotFile: '11-admin-knowledge-ar.png',
      }),
    );
    results.push(
      await auditPage(admPage, {
        name: 'admin-security-en',
        url: '/admin/security',
        viewport: { width: 1280, height: 800 },
        locale: 'en',
        screenshotFile: '12-admin-security-en.png',
      }),
    );
    await admCtx.close();
  } finally {
    await browser.close();
  }

  console.log('\n=== PLAYWRIGHT + AXE AUDIT SUMMARY ===');
  let failures = 0;
  for (const r of results) {
    console.log(
      `- ${r.name} [${r.locale} ${r.viewport}] dir=${r.htmlDir} overflow=${r.overflow} serverErr=${r.serverErrors.length} seriousAxe=${r.seriousOrCriticalCount}`,
    );
    if (r.axeViolations.length) {
      for (const v of r.axeViolations) {
        console.log(`    axe [${v.impact}] ${v.id}: ${v.description} (${v.nodes} nodes) => ${(v.targets || []).join(' | ')}`);
      }
    }
    if (r.overflow || r.serverErrors.length > 0 || r.seriousOrCriticalCount > 0) {
      failures += 1;
    }
  }
  console.log(`Total audited pages: ${results.length}, Pages with serious/critical issues: ${failures}`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Playwright audit failed:', err);
  process.exit(1);
});
