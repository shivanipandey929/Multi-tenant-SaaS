import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

async function checkAxeContrast(page, label) {
  const results = await new AxeBuilder({ page })
    .withRules(['color-contrast'])
    .analyze();
  const contrastIssues = results.violations.filter((v) => v.id === 'color-contrast');
  if (contrastIssues.length > 0) {
    const summary = contrastIssues[0].nodes
      .slice(0, 5)
      .map((n) => `${n.html.slice(0, 80)} -> ${n.failureSummary}`)
      .join('\n');
    throw new Error(`Axe color-contrast violations on ${label}:\n${summary}`);
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SCREENSHOTS_DIR = path.join(ROOT_DIR, 'docs', 'screenshots');
const BASE_URL = 'http://localhost:5173';
const API_HEALTH_URL = 'http://localhost:5000/api/health';

fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function isReachable(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForUrl(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isReachable(url)) return true;
    await new Promise((r) => setTimeout(r, 750));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  if (overflow) {
    throw new Error(`Horizontal overflow detected on ${label}`);
  }
}

function attachErrorListeners(page, errors, allow404ForCrossTenant = () => false) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (allow404ForCrossTenant() && text.includes('404')) return;
      console.error('[E2E console.error]', text);
      errors.push(`[console.error] ${text}`);
    }
  });
  page.on('pageerror', (err) => {
    console.error('[E2E pageerror]', err.message);
    errors.push(`[pageerror] ${err.message}`);
  });
  page.on('response', (res) => {
    const status = res.status();
    if (status >= 400 && !res.url().includes('/api/auth/me') && !(status === 404 && allow404ForCrossTenant())) {
      console.error(`[E2E http ${status}]`, res.url());
    }
    if (status >= 500) {
      errors.push(`[http ${status}] ${res.url()}`);
    } else if (status === 404 && !allow404ForCrossTenant() && res.url().includes('/api/')) {
      errors.push(`[http 404] ${res.url()}`);
    }
  });
}

async function run() {
  let devProc = null;
  const alreadyUp = (await isReachable(API_HEALTH_URL)) && (await isReachable(BASE_URL));

  if (!alreadyUp) {
    console.log('Starting dev server for E2E verification...');
    devProc = spawn('npm', ['run', 'dev'], {
      cwd: ROOT_DIR,
      shell: true,
      stdio: 'pipe',
    });
    await Promise.all([waitForUrl(API_HEALTH_URL, 60000), waitForUrl(BASE_URL, 60000)]);
  }

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(chromePath) ? { executablePath: chromePath } : {}),
  });

  const errors = [];
  let allowExpected404 = false;
  const ts = Date.now();
  const orgAEmail = `e2e.a.${ts}@example.com`;
  const orgAMemberEmail = `e2e.a.member.${ts}@example.com`;
  const orgBEmail = `e2e.b.${ts}@example.com`;
  const pass = 'StrongPass123!';

  try {
    // --- CONTEXT A: Org A ---
    const contextA = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const pageA = await contextA.newPage();
    attachErrorListeners(pageA, errors, () => allowExpected404);

    // 1. Auth pages (Light & Dark, 1366x768 & 375x812)
    await pageA.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'login-1366');
    await checkAxeContrast(pageA, 'login-light-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'auth-login-light-1366.png') });

    // Toggle theme on login page to Dark
    await pageA.getByRole('button', { name: /Switch to dark theme|Switch to light theme/i }).click();
    await pageA.waitForTimeout(200);
    await checkAxeContrast(pageA, 'login-dark-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'auth-login-dark-1366.png') });
    // Toggle back to Light
    await pageA.getByRole('button', { name: /Switch to light theme|Switch to dark theme/i }).click();

    await pageA.goto(`${BASE_URL}/forgot-password`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'forgot-password-1366');

    await pageA.setViewportSize({ width: 375, height: 812 });
    await pageA.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'register-375');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'auth-register-375.png') });

    // 2. Register Org A via 3-step wizard at 1366x768
    await pageA.setViewportSize({ width: 1366, height: 768 });
    await pageA.locator('#organizationName').fill(`Acme E2E ${ts}`);
    await pageA.getByRole('button', { name: /Continue to Admin Account/i }).click();
    await pageA.locator('#adminName').fill('Alice Admin');
    await pageA.locator('#email').fill(orgAEmail);
    await pageA.locator('#password').fill(pass);
    await pageA.getByRole('button', { name: /Review & Continue/i }).click();
    await pageA.locator('button[type="submit"]').click();

    await pageA.waitForURL(`${BASE_URL}/`, { timeout: 15000, waitUntil: 'commit' }).catch(async (err) => {
      console.error('[E2E DEBUG] Stuck at URL:', pageA.url());
      console.error('[E2E DEBUG] Body text:', (await pageA.locator('body').innerText()).slice(0, 600));
      throw err;
    });
    await pageA.waitForSelector('h1', { timeout: 10000 });
    await assertNoHorizontalOverflow(pageA, 'dashboard-empty-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'dashboard-light-1366.png') });

    // 3. Invite teammate on /team
    await pageA.goto(`${BASE_URL}/team`, { waitUntil: 'networkidle' });
    console.log('Team page URL:', pageA.url());
    await pageA.locator('#member-name').fill('Bob Member');
    await pageA.locator('#member-email').fill(orgAMemberEmail);
    await pageA.locator('#member-password').fill(pass);
    await pageA.getByRole('button', { name: /Add Team Member/i }).click();
    await pageA.waitForSelector(`text=${orgAMemberEmail}`, { timeout: 10000 });

    // 4. Create Campaign 1 (to keep & test details, deliverables, comments, budget, board, my-work)
    await pageA.goto(`${BASE_URL}/records/new`, { waitUntil: 'networkidle' });
    await pageA.locator('#title').fill('Alpha Launch E2E');
    await pageA.locator('#description').fill('Verify full Module 3 lifecycle');
    await pageA.locator('button[type="submit"]').click();
    await pageA.waitForURL(/\/records\/[a-f0-9]+$/i, { timeout: 15000, waitUntil: 'commit' });
    const orgAProjectUrl = pageA.url();
    const orgAProjectId = orgAProjectUrl.split('/').pop();

    // Add deliverable & comment
    await pageA.getByRole('tab', { name: /Deliverables/i }).click();
    await pageA.getByPlaceholder(/deliverable/i).fill('Verify E2E checklist');
    await pageA.getByRole('button', { name: /Add/i }).click();
    await pageA.waitForSelector('text=Verify E2E checklist', { timeout: 10000 });

    await pageA.getByRole('tab', { name: /Comments/i }).click();
    await pageA.getByPlaceholder(/Write a comment/i).fill('Looks great from E2E!');
    await pageA.getByRole('button', { name: /Post Comment/i }).click();
    await pageA.waitForSelector('text=Looks great from E2E!', { timeout: 10000 });

    // 4b. Real-time Socket.IO verification in second window (pageA2)
    const pageA2 = await contextA.newPage();
    attachErrorListeners(pageA2, errors, () => allowExpected404);
    await pageA2.goto(`${BASE_URL}/records`, { waitUntil: 'networkidle' });
    await pageA2.waitForSelector('text=Alpha Launch E2E', { timeout: 10000 });

    // Create a second campaign on pageA and verify pageA2 receives it live without reload
    await pageA.goto(`${BASE_URL}/records/new`, { waitUntil: 'networkidle' });
    await pageA.locator('#title').fill('Realtime Socket Campaign E2E');
    await pageA.locator('button[type="submit"]').click();
    await pageA.waitForURL(/\/records\/[a-f0-9]+$/i, { timeout: 15000, waitUntil: 'commit' });
    await pageA2.waitForSelector('text=Realtime Socket Campaign E2E', { timeout: 15000 });
    await pageA2.close();

    // 5. Visit Board, My Work, Activity, Reports
    await pageA.goto(`${BASE_URL}/board`, { waitUntil: 'networkidle' });
    await pageA.waitForSelector('text=Alpha Launch E2E', { timeout: 10000 });
    await assertNoHorizontalOverflow(pageA, 'board-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'board-light-1366.png') });

    await pageA.goto(`${BASE_URL}/my-work`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'my-work-1366');

    await pageA.goto(`${BASE_URL}/activity`, { waitUntil: 'networkidle' });
    await pageA.waitForSelector('text=Alpha Launch E2E', { timeout: 10000 });
    await assertNoHorizontalOverflow(pageA, 'activity-1366');

    await pageA.goto(`${BASE_URL}/reports`, { waitUntil: 'networkidle' });
    await pageA.waitForSelector('text=Alpha Launch E2E', { timeout: 10000 });
    await assertNoHorizontalOverflow(pageA, 'reports-1366');

    // 6. Create Campaign 2 and test Archive -> Permanent Delete
    await pageA.goto(`${BASE_URL}/records/new`, { waitUntil: 'networkidle' });
    await pageA.locator('#title').fill('Archive Me E2E');
    await pageA.locator('button[type="submit"]').click();
    await pageA.waitForURL(/\/records\/[a-f0-9]+$/i, { timeout: 15000, waitUntil: 'commit' });

    await pageA.getByRole('button', { name: /^Archive$/i }).click();
    await pageA.getByRole('button', { name: /Archive Campaign/i }).click();
    await pageA.waitForURL(`${BASE_URL}/records`, { timeout: 10000, waitUntil: 'commit' });

    await pageA.goto(`${BASE_URL}/archive`, { waitUntil: 'networkidle' });
    await pageA.waitForSelector('text=Archive Me E2E', { timeout: 10000 });
    await pageA.getByRole('button', { name: /Delete Forever/i }).click();
    await pageA.getByRole('button', { name: /^Delete Forever$/i }).last().click();
    await pageA.waitForSelector('text=Archive is empty', { timeout: 10000 });

    // 7. Light & Dark Mode + Axe Contrast + Tablet (768px) + Mobile (375px) screenshots
    await pageA.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await checkAxeContrast(pageA, 'dashboard-light-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'dashboard-light-1366.png') });

    await pageA.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await pageA.getByRole('button', { name: /Dark Mode/i }).first().click();
    await pageA.waitForTimeout(250);
    const isDark = await pageA.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark');
    if (!isDark) throw new Error('Dark mode was not applied to <html data-theme="dark">');

    await pageA.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await checkAxeContrast(pageA, 'dashboard-dark-1366');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'dashboard-dark-1366.png') });

    await pageA.setViewportSize({ width: 768, height: 1024 });
    await pageA.goto(`${BASE_URL}/records`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'records-768');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'records-dark-768.png') });

    await pageA.setViewportSize({ width: 375, height: 812 });
    await pageA.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(pageA, 'dashboard-375');
    await pageA.screenshot({ path: path.join(SCREENSHOTS_DIR, 'dashboard-dark-375.png') });

    // --- CONTEXT B: Org B (Tenant Isolation Verification) ---
    const contextB = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const pageB = await contextB.newPage();
    attachErrorListeners(pageB, errors, () => allowExpected404);

    await pageB.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
    await pageB.locator('#organizationName').fill(`Beta E2E ${ts}`);
    await pageB.getByRole('button', { name: /Continue to Admin Account/i }).click();
    await pageB.locator('#adminName').fill('Beta Owner');
    await pageB.locator('#email').fill(orgBEmail);
    await pageB.locator('#password').fill(pass);
    await pageB.getByRole('button', { name: /Review & Continue/i }).click();
    await pageB.locator('button[type="submit"]').click();
    await pageB.waitForURL(`${BASE_URL}/`, { timeout: 15000, waitUntil: 'commit' });

    await pageB.goto(`${BASE_URL}/records`, { waitUntil: 'networkidle' });
    const hasOrgAData = await pageB.locator('text=Alpha Launch E2E').count();
    if (hasOrgAData > 0) {
      throw new Error('TENANT ISOLATION BREACH: Org B saw Org A project in /records');
    }

    allowExpected404 = true;
    await pageB.goto(`${BASE_URL}/records/${orgAProjectId}`, { waitUntil: 'networkidle' });
    await pageB.waitForSelector('text=/not found/i', { timeout: 15000 });
    allowExpected404 = false;

    await contextA.close();
    await contextB.close();

    if (errors.length > 0) {
      throw new Error(`Console/HTTP errors detected:\n${errors.join('\n')}`);
    }

    console.log('E2E verification PASSED with zero console/page/5xx errors!');
  } finally {
    await browser.close();
    if (devProc?.pid) {
      if (process.platform === 'win32') {
        try {
          execSync(`taskkill /pid ${devProc.pid} /T /F`, { stdio: 'ignore' });
        } catch {
          // ignore
        }
      } else {
        devProc.kill();
      }
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
