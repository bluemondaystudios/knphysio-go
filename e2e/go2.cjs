// KN Physio Go phase 2 walkthrough: home exercises with pictures, ticking off days, how it felt, unticking.
//   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   npx vite preview --port 4174 &
//   node e2e/go2.cjs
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
  fake.state.programmes.push({
    id: 'p1', title: 'Lower back: stage 1', notes: 'Every morning before work. Slow and controlled.', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    items: [
      { id: 'i1', name: 'Bridge', instructions: 'Lie on your back, knees bent.\nLift your hips until your body is straight, then lower slowly.', image_path: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg', sets: 3, reps: 10, hold_seconds: 3, frequency: 'once a day', notes: null },
      { id: 'i2', name: 'Cat-camel', instructions: 'On hands and knees, round your back up, then let it sag gently.', image_path: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.jpg', sets: 2, reps: 8, hold_seconds: null, frequency: null, notes: 'Only as far as is comfortable.' },
      { id: 'i3', name: 'Walk', instructions: 'A brisk walk on flat ground.', image_path: null, sets: null, reps: null, hold_seconds: null, frequency: '20 minutes a day', notes: null },
    ],
    sessions: [{ done_on: day(2), feeling: 'hard', note: 'Sore after the bridges' }, { done_on: day(4), feeling: 'ok', note: null }],
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  console.log('patient, phone');
  const { ctx, page, fake, errors } = await open(browser, { width: 390, height: 844 });
  seed(fake);
  await signIn(page);
  check((await page.locator('.go-bottomnav .nav-item').count()) === 4, 'four tabs: Home, Exercises, Visits, Me');
  await page.getByText("3 exercises · tap when you've done them").waitFor();
  check(true, "Home shows today's exercises, not done yet");
  await page.getByRole('link', { name: /Lower back: stage 1/ }).click();
  await page.getByRole('heading', { name: 'Exercises' }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('img.exercise-img')].filter((i) => i.complete && i.naturalWidth > 0).length === 2);
  check(true, 'the pictures load from the private store');
  check((await page.getByText('3 sets × 10 reps · hold 3 s · once a day').count()) === 1, 'the dose is in words');
  check((await page.getByText('Only as far as is comfortable.').count()) === 1, "Kabelo's note on an exercise shows");
  const week = page.getByRole('list', { name: 'The last 7 days' });
  check((await week.getByRole('button').count()) === 7 && (await week.locator('.is-done').count()) === 2, 'the last seven days with two ticked');
  await page.screenshot({ path: `${OUT}/go2-01-exercises.png`, fullPage: true });

  await page.getByRole('button', { name: 'I did my exercises today' }).click();
  const sheet = page.locator('dialog[open]');
  check(await sheet.getByRole('button', { name: 'Mark as done' }).isDisabled(), 'how it felt must be chosen');
  await sheet.getByRole('radio', { name: /^Hard/ }).click();
  await sheet.getByText('If an exercise causes sharp pain').waitFor();
  check(true, '“hard” gives safety advice');
  await sheet.getByRole('radio', { name: /^OK/ }).click();
  await sheet.getByLabel('Anything Kabelo should know?').fill('Better than Monday');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/go2-02-tick.png` });
  await sheet.getByRole('button', { name: 'Mark as done' }).click();
  await page.getByRole('button', { name: 'Done today · felt ok' }).waitFor();
  const s = fake.state.programmes[0].sessions;
  check(s.some((x) => x.done_on === day(0) && x.feeling === 'ok' && x.note === 'Better than Monday'), 'today is ticked off, with how it felt and the note');

  await week.getByRole('button', { name: /^Yesterday/ }).click();
  await sheet.getByRole('radio', { name: /^Easy/ }).click();
  await sheet.getByRole('button', { name: 'Mark as done' }).click();
  await page.getByText('4 of the last 7 days. Keep it up.').waitFor();
  check(true, 'a forgotten day can be ticked off');
  await week.locator('.week-day.feel-hard').click();
  await sheet.getByRole('button', { name: /untick/ }).click();
  await page.getByText('3 of the last 7 days. Keep it up.').waitFor();
  check(!fake.state.programmes[0].sessions.some((x) => x.done_on === day(2)), 'a mistaken tick can be undone');
  await page.screenshot({ path: `${OUT}/go2-03-week.png` });

  await page.getByRole('link', { name: 'Home' }).first().click();
  await page.getByText('Done today · felt ok').waitFor();
  check(true, 'Home shows today as done');
  await page.screenshot({ path: `${OUT}/go2-04-home.png`, fullPage: true });
  check(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await ctx.close();

  console.log('patient without a programme');
  const none = await open(browser, { width: 390, height: 844 });
  none.fake.state.me.must_change_password = false;
  await signIn(none.page);
  check((await none.page.getByText("Today's exercises").count()) === 0, 'no exercises card on Home');
  await none.page.getByRole('link', { name: 'Exercises' }).first().click();
  await none.page.getByText('No exercises yet.').waitFor();
  check(true, 'the empty Exercises tab explains what comes here');
  await none.ctx.close();

  console.log('patient, desktop');
  const dsk = await open(browser, { width: 1366, height: 768 });
  seed(dsk.fake);
  await signIn(dsk.page);
  await dsk.page.getByRole('link', { name: 'Exercises' }).first().click();
  await dsk.page.waitForFunction(() => [...document.querySelectorAll('img.exercise-img')].filter((i) => i.complete && i.naturalWidth > 0).length === 2);
  await dsk.page.screenshot({ path: `${OUT}/go2-05-desktop.png` });
  check(dsk.errors.length === 0, 'no page errors on desktop');
  await dsk.ctx.close();

  await browser.close();
  console.log('ALL UI CHECKS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
