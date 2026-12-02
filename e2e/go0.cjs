// KN Physio Go phase 0 walkthrough: first sign-in with a cellphone number, choosing a password, home, visits, me.
//   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   npx vite preview --port 4174 &
//   node e2e/go0.cjs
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

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  console.log('patient, phone');
  const { ctx, page, fake, errors } = await open(browser, { width: 390, height: 844 });
  await page.goto(BASE + '#/');
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  check(page.url().includes('#/sign-in'), 'signed out: the sign-in screen');
  await page.screenshot({ path: `${OUT}/go-01-sign-in.png` });
  await page.getByLabel('Cellphone number').fill('082 123 4567');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByText("That number (or email) and password don't match.").waitFor();
  check(true, 'a wrong password says so plainly');
  await page.getByLabel('Password').fill('kvnx-5699-sxwe');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Choose your password' }).waitFor();
  check(true, 'the temporary password must be replaced first');
  await page.getByLabel('New password').fill('short');
  await page.getByLabel('Type it again').fill('short');
  await page.getByRole('button', { name: 'Save password' }).click();
  await page.getByText('Choose a password of at least 8 characters.').waitFor();
  await page.getByLabel('New password').fill('kvnx-5699-sxwe');
  await page.getByLabel('Type it again').fill('kvnx-5699-sxwe');
  await page.getByRole('button', { name: 'Save password' }).click();
  await page.getByText('Choose a new password, different from the temporary one.').waitFor();
  check(true, 'the temporary password can’t be kept');
  await page.screenshot({ path: `${OUT}/go-02-choose-password.png` });
  await page.getByLabel('New password').fill('mobility-2026');
  await page.getByLabel('Type it again').fill('mobility-2026');
  await page.getByRole('button', { name: 'Save password' }).click();
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Thabo/ }).waitFor();
  check(fake.state.passwordChanges === 1 && fake.state.me.must_change_password === false, 'own password saved; the app opens');

  check((await page.getByText('Tomorrow').count()) === 1, 'the next visit: tomorrow');
  check((await page.getByText('Home visit with Kabelo Nyalungu').count()) >= 1, 'who is coming');
  check((await page.getByText('And 1 more booked').count()) === 1, 'more visits are mentioned');
  const wa = decodeURIComponent(await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'));
  check(wa.startsWith("https://wa.me/27823105343?text=Hi Kabelo, it's Thabo. About my visit on Tomorrow at 09:00"), 'WhatsApp Kabelo, about the next visit');
  await page.screenshot({ path: `${OUT}/go-03-home.png`, fullPage: true });

  await page.getByRole('link', { name: 'Visits', exact: true }).click();
  await page.getByRole('heading', { name: 'Coming up' }).waitFor();
  check((await page.locator('.visit').count()) === 3 && (await page.getByText('Done').count()) === 1, 'visits coming up and the earlier one, marked done');
  await page.screenshot({ path: `${OUT}/go-04-visits.png`, fullPage: true });

  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByText('Signs in with').waitFor();
  check((await page.getByText('0821234567').count()) === 1, 'shows the number they sign in with');
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByLabel('New password').fill('mobility-2027');
  await page.getByLabel('Type it again').fill('mobility-2027');
  await page.getByRole('button', { name: 'Save password' }).click();
  await page.getByText('Your new password is saved.').waitFor();
  check(fake.state.passwordChanges === 2, 'they can change their password later');
  await page.screenshot({ path: `${OUT}/go-05-me.png`, fullPage: true });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  check(true, 'sign out');
  const side = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!side, 'no sideways scrolling on the phone');
  check(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await ctx.close();

  console.log('a login that isn’t linked yet');
  const nl = await open(browser, { width: 390, height: 844 });
  await nl.page.goto(BASE + '#/sign-in');
  await nl.page.getByLabel('Cellphone number').fill('083 999 9999');
  await nl.page.getByLabel('Password').fill('temp-1234-pass');
  await nl.page.getByRole('button', { name: 'Sign in' }).click();
  await nl.page.getByRole('heading', { name: 'Not set up yet' }).waitFor();
  check((await nl.page.getByRole('link', { name: 'WhatsApp Kabelo' }).count()) === 1, 'explains and offers WhatsApp to Kabelo');
  check(nl.errors.length === 0, 'no page errors');
  await nl.ctx.close();

  console.log('email sign-in');
  const em = await open(browser, { width: 390, height: 844 });
  em.fake.state.me.must_change_password = false;
  await em.page.goto(BASE + '#/');
  await em.page.getByRole('heading', { name: 'Sign in' }).waitFor();
  check((await em.page.getByLabel('Cellphone number').getAttribute('inputmode')) === 'tel', 'the number keypad is the default');
  await em.page.getByRole('button', { name: 'Use my email instead' }).click();
  const emailBox = em.page.getByLabel('Email');
  check((await emailBox.getAttribute('inputmode')) === 'email' && (await emailBox.getAttribute('type')) === 'email', 'switching to email gives the full keyboard');
  await emailBox.fill('Thabo.Molefe@example.com');
  await em.page.getByLabel('Password').fill('mine-5678-word');
  await em.page.screenshot({ path: `${OUT}/go-00-email-sign-in.png` });
  await em.page.getByRole('button', { name: 'Sign in' }).click();
  await em.page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).waitFor();
  check(true, 'a patient can sign in with an email');
  check(em.errors.length === 0, 'no page errors signing in with email');
  await em.ctx.close();

  console.log('desktop');
  const dsk = await open(browser, { width: 1366, height: 768 });
  dsk.fake.state.me.must_change_password = false;
  await dsk.page.goto(BASE + '#/sign-in');
  await dsk.page.getByLabel('Cellphone number').fill('0821234567');
  await dsk.page.getByLabel('Password').fill('kvnx-5699-sxwe');
  await dsk.page.getByRole('button', { name: 'Sign in' }).click();
  await dsk.page.getByRole('heading', { name: /Good (morning|afternoon|evening), Thabo/ }).waitFor();
  await dsk.page.screenshot({ path: `${OUT}/go-06-desktop-home.png` });
  check(dsk.errors.length === 0, 'no page errors on desktop');
  await dsk.ctx.close();

  await browser.close();
  console.log('ALL UI CHECKS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
