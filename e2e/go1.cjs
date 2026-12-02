// KN Physio Go phase 1 walkthrough: asking for a home visit, withdrawing a request, and seeing the practice's answer.
//   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   npx vite preview --port 4174 &
//   node e2e/go1.cjs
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

function nextSunday() {
  const x = new Date();
  x.setDate(x.getDate() + ((7 - x.getDay()) % 7 || 7));
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  console.log('patient, phone');
  const { ctx, page, fake, errors } = await open(browser, { width: 390, height: 844 });
  fake.state.me.must_change_password = false;
  await signIn(page);
  await page.getByRole('link', { name: 'Ask for a home visit' }).click();
  await page.getByRole('heading', { name: 'Ask for a home visit' }).waitFor();
  check((await page.getByLabel('Where should Kabelo come?').inputValue()) === '12 Oak Street\nParkrand, Boksburg', 'the address on file is filled in');
  check((await page.getByLabel('Best number to reach you').inputValue()) === '082 123 4567', 'and their number');
  check((await page.getByRole('radiogroup', { name: 'Day', exact: true }).getByRole('radio').count()) === 6, 'six days to choose from');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Choose a time of day').waitFor();
  check((await page.getByText('Choose a day', { exact: true }).count()) === 1 && (await page.getByText('Tell us briefly what the visit is for').count()) === 1, 'missing answers are pointed out');
  await page.getByLabel('Another day').fill(nextSunday());
  await page.getByRole('radio', { name: 'Morning' }).click();
  await page.getByLabel('What is the visit for?').fill('Lower back pain since Monday');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Home visits are Monday to Saturday. Choose another day.').waitFor();
  check(fake.state.requests.length === 0, 'a Sunday is refused before anything is sent');
  const third = page.getByRole('radiogroup', { name: 'Day', exact: true }).getByRole('radio').nth(2);
  await third.click();
  check((await third.getAttribute('aria-checked')) === 'true', 'a day is chosen with one tap');
  await page.screenshot({ path: `${OUT}/go1-01-ask.png`, fullPage: true });
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByRole('heading', { name: 'Request sent' }).waitFor();
  const r1 = fake.state.requests[0];
  check(r1 && r1.preferred_time === 'morning' && r1.reason === 'Lower back pain since Monday' && r1.address === '12 Oak Street\nParkrand, Boksburg', 'the request reaches the practice');
  await page.screenshot({ path: `${OUT}/go1-02-sent.png` });

  await page.getByRole('link', { name: 'See my requests' }).click();
  await page.getByRole('heading', { name: 'Your requests' }).waitFor();
  check((await page.getByText('Waiting for a reply').count()) === 1, 'the request shows as waiting');
  await page.screenshot({ path: `${OUT}/go1-03-visits.png`, fullPage: true });

  // Two waiting is the limit
  await page.getByRole('link', { name: 'Ask' }).click();
  await page.getByRole('radiogroup', { name: 'Day', exact: true }).getByRole('radio').nth(3).click();
  await page.getByRole('radio', { name: 'Any time' }).click();
  await page.getByLabel('What is the visit for?').fill('Follow-up for my knee');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByRole('heading', { name: 'Request sent' }).waitFor();
  await page.getByRole('link', { name: 'Home' }).first().click();
  await page.getByRole('link', { name: 'Ask for a home visit' }).click();
  await page.getByText('You already have two requests waiting.').waitFor();
  check(await page.getByRole('button', { name: 'Send request' }).isDisabled(), 'with two waiting, a third can’t be sent');

  await page.goto(BASE + '#/visits');
  const knee = page.getByRole('article').filter({ hasText: 'Follow-up for my knee' });
  await knee.getByRole('button', { name: 'Withdraw request' }).click();
  await knee.getByText('Withdrawn').waitFor();
  check(fake.state.requests[1].status === 'withdrawn', 'a waiting request can be withdrawn');

  // The practice answers
  fake.answer(r1.id, { status: 'booked', starts_at: fake.at(3, 10), clinician_name: 'Kabelo Nyalungu', reply: 'Please have your scans ready.' });
  await page.reload();
  const booked = page.getByRole('article').filter({ hasText: 'Lower back pain since Monday' }).filter({ hasText: 'You asked for' });
  await booked.getByText(/Booked for .* at 10:00/).waitFor();
  check((await booked.getByText('Please have your scans ready.').count()) === 1, 'the booking and Kabelo’s message show on the request');
  check((await page.locator('.visit', { hasText: 'Lower back pain since Monday' }).count()) === 1, 'the booked visit is in Coming up');
  await page.getByRole('link', { name: 'Ask', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Day', exact: true }).getByRole('radio').nth(1).click();
  await page.getByRole('radio', { name: /^Afternoon/ }).click();
  await page.getByLabel('What is the visit for?').fill('Shoulder pain');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByRole('heading', { name: 'Request sent' }).waitFor();
  fake.answer(fake.state.requests[2].id, { status: 'declined', reply: 'That day is fully booked. Please choose another day in the app, or WhatsApp us and we’ll find a time.' });
  await page.goto(BASE + '#/');
  await page.reload();
  await page.getByText('Not possible').waitFor();
  check((await page.getByText(/fully booked/).count()) === 1, 'Home shows a declined request with the reason');
  check((await page.getByText(/Booked for .* at 10:00/).count()) === 1, 'and the booked one, for a week');
  await page.screenshot({ path: `${OUT}/go1-04-home-answers.png`, fullPage: true });
  check(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await ctx.close();

  console.log('patient, desktop');
  const dsk = await open(browser, { width: 1366, height: 768 });
  dsk.fake.state.me.must_change_password = false;
  await signIn(dsk.page);
  await dsk.page.goto(BASE + '#/request');
  await dsk.page.getByRole('heading', { name: 'Ask for a home visit' }).waitFor();
  await dsk.page.screenshot({ path: `${OUT}/go1-05-desktop.png` });
  check(dsk.errors.length === 0, 'no page errors on desktop');
  await dsk.ctx.close();

  await browser.close();
  console.log('ALL UI CHECKS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
