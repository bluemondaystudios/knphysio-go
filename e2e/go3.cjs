// KN Physio Go phase 3 walkthrough: the daily pain check-in, their pain charted, treatment plans with goals and Kabelo's scores.
//   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   npx vite preview --port 4174 &
//   node e2e/go3.cjs
const { createRequire } = require('node:module');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const req = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = req('playwright');
const { createFakeGo } = require('./fakeGo.cjs');

const BASE = process.env.APP_URL || 'http://localhost:4174/';
const OUT = 'screenshots';
function check(cond, msg) {
  if (!cond) throw new Error('CHECK FAILED: ' + msg);
  console.log('  ok  ' + msg);
}

async function open(browser, viewport) {
  const fake = createFakeGo();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route('https://fake.supabase.co/**', async (route) => {
    const r = route.request();
    const res = fake.handle({ method: r.method(), url: r.url(), body: r.postData() });
    await route.fulfill({ status: res.status, contentType: res.contentType ?? 'application/json', body: res.body });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  return { ctx, page, fake, errors };
}

async function signIn(page) {
  await page.goto(BASE + '#/');
  await page.getByLabel('Cellphone number or email').fill('082 123 4567');
  await page.getByLabel('Password').fill('kvnx-5699-sxwe');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Thabo/ }).waitFor();
}

const day = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

function seed(fake) {
  fake.state.me.must_change_password = false;
  fake.state.plans.push({ id: 'plan1', condition: 'Lower back pain', goals: 'Sit through a work day without pain\nWalk 30 minutes\nPick up my daughter', status: 'active', started_on: day(28), ended_on: null, planned_sessions: 8, sessions_done: 5 });
  const m = (id, d, kind, label, value, extra = {}) => ({ id, plan_id: 'plan1', measured_on: day(d), kind, label, side: null, value, scale_max: kind === 'pain' ? 10 : null, unit: kind === 'pain' ? '/10' : kind === 'rom' ? '°' : '%', created_at: new Date().toISOString(), ...extra });
  fake.state.measures.push(
    m('m1', 28, 'pain', 'Pain', 8), m('m2', 14, 'pain', 'Pain', 5), m('m3', 3, 'pain', 'Pain', 3),
    m('m4', 28, 'function', 'ODI', 46, { scale_max: 100 }), m('m5', 3, 'function', 'ODI', 22, { scale_max: 100 }),
    m('m6', 28, 'rom', 'Lumbar flexion', 35), m('m7', 3, 'rom', 'Lumbar flexion', 55),
  );
  for (const [d, p] of [[12, 6], [9, 6], [6, 5], [4, 4], [1, 3]]) fake.state.checkins.push({ checked_on: day(d), pain: p, note: null });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  console.log('patient, phone');
  const { ctx, page, fake, errors } = await open(browser, { width: 390, height: 844 });
  seed(fake);
  await signIn(page);
  check((await page.locator('.go-bottomnav .nav-item').count()) === 5, 'five tabs: Home, Exercises, Progress, Visits, Me');
  await page.getByText("How's your pain today?").first().waitFor();
  await page.getByRole('link', { name: /How's your pain today/ }).click();
  await page.getByRole('heading', { name: 'Progress', exact: true }).waitFor();
  const scale = page.getByRole('radiogroup', { name: 'Pain from 0 to 10' });
  check((await scale.getByRole('radio').count()) === 11, 'a 0 to 10 scale');
  check(await page.getByRole('button', { name: "Save today's pain" }).isDisabled(), 'a number must be chosen');
  await scale.getByRole('radio', { name: /^8:/ }).click();
  await page.getByText("That's a lot of pain.").waitFor();
  check((await page.getByText('8: Severe').count()) === 1, 'the number in words, and advice for severe pain');
  await scale.getByRole('radio', { name: /^2:/ }).click();
  await page.getByLabel('Anything to add?').fill('Only stiff in the morning');
  await page.screenshot({ path: `${OUT}/go3-01-checkin.png` });
  await page.getByRole('button', { name: "Save today's pain" }).click();
  await page.getByText('Today: 2/10, mild').waitFor();
  check(fake.state.checkins.some((c) => c.checked_on === day(0) && c.pain === 2 && c.note === 'Only stiff in the morning'), 'the check-in reaches the practice');
  check((await page.getByText(/lower than when you started checking in \(6 → 2\)/).count()) === 1, 'their pain is charted and summed up in words');
  check((await page.getByRole('article', { name: 'Lower back pain' }).getByText('Session 5 of 8').count()) === 1, 'the plan with sessions so far');
  check((await page.getByText('Pick up my daughter').count()) === 1, 'their goals');
  check((await page.locator('.plan-go .chart').count()) === 3, 'Kabelo’s scores charted: pain, ODI and lumbar flexion');
  check((await page.getByText('8/10 → 3/10, improved by 5').count()) === 1, 'with the change in words');
  await page.screenshot({ path: `${OUT}/go3-02-progress.png`, fullPage: true });
  await page.getByRole('button', { name: 'Change' }).click();
  await scale.getByRole('radio', { name: /^3:/ }).click();
  await page.getByRole('button', { name: "Save today's pain" }).click();
  await page.getByText('Today: 3/10, mild').waitFor();
  check(fake.state.checkins.filter((c) => c.checked_on === day(0)).length === 1, 'changing today’s check-in replaces it');
  await page.getByRole('link', { name: 'Home' }).first().click();
  await page.getByText('Pain today: 3/10').waitFor();
  check(true, 'Home shows today’s check-in');
  check(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await ctx.close();

  console.log('new patient');
  const none = await open(browser, { width: 390, height: 844 });
  none.fake.state.me.must_change_password = false;
  await signIn(none.page);
  await none.page.getByRole('link', { name: 'Progress' }).first().click();
  await none.page.getByText('No treatment plan yet.').waitFor();
  check((await none.page.getByText('Your pain', { exact: true }).count()) === 0, 'no chart before the first check-in');
  await none.ctx.close();

  console.log('patient, desktop');
  const dsk = await open(browser, { width: 1366, height: 768 });
  seed(dsk.fake);
  await signIn(dsk.page);
  await dsk.page.getByRole('link', { name: 'Progress' }).first().click();
  await dsk.page.locator('.plan-go .chart').first().waitFor();
  await dsk.page.screenshot({ path: `${OUT}/go3-03-desktop.png` });
  check(dsk.errors.length === 0, 'no page errors on desktop');
  await dsk.ctx.close();

  await browser.close();
  console.log('ALL UI CHECKS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
