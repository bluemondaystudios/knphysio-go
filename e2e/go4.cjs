// KN Physio Go phase 4 walkthrough: what's owed, bank details, an invoice with the medical aid's part, the PDF,
// and sending proof of payment.
//   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   npx vite preview --port 4174 &
//   node e2e/go4.cjs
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

const seller = { practice_name: 'Kabelo Nyalungu Physiotherapy', legal_name: null, practice_no: '1204459', registration_no: null, vat_registered: false, vat_no: null,
  address: 'Vita Star Medical Centre, K90 Centre, Boksburg', phone: '082 310 5343', alt_phone: null, email: 'kabelonyalungu7@gmail.com',
  bank_name: 'FNB', account_name: 'KN Physiotherapy', account_no: '62812345678', branch_code: '250655', account_type: 'Cheque', invoice_footer: 'Rehabilitation. Real Recovery.' };
const patient = { first_name: 'Thabo', last_name: 'Molefe', file_no: 'KN-00001', id_number: null, date_of_birth: null, address: '12 Oak Street, Parkrand', phone: '082 123 4567', email: null };
const split = (o) => ({ paid_cents: 0, scheme_paid_cents: 0, patient_paid_cents: 0, scheme_expected_cents: 0, balance_cents: 0, patient_owes_cents: 0, ...o });
const line = (id, description, cents, d) => ({ id, position: 0, service_date: day(d), description, tariff_code: '72101', icd10_codes: ['M54.5'], nappi_code: null, quantity: 1, unit_price_cents: cents, amount_cents: cents });
const invoice = (o) => ({ bill_to: 'patient', patient_snapshot: patient, membership_snapshot: null, seller_snapshot: seller, notes: null, vat_rate_bp: 0, vat_cents: 0,
  void_reason: null, voided_at: null, payments: [], claims: [], proofs: [], ...o, subtotal_cents: o.total_cents });

function seed(fake) {
  fake.state.me.must_change_password = false;
  fake.state.invoices.push(
    invoice({ id: 'inv3', number: 'INV-0003', status: 'issued', issue_date: day(2), due_date: day(-5), total_cents: 65000,
      invoice_lines: [line('l3', 'Home visit: physiotherapy treatment', 65000, 2)], split: split({ balance_cents: 65000, patient_owes_cents: 65000 }) }),
    invoice({ id: 'inv2', number: 'INV-0002', status: 'issued', bill_to: 'medical_aid', issue_date: day(20), due_date: day(13), total_cents: 59800,
      membership_snapshot: { scheme_name: 'Discovery Health', plan: 'Classic Saver', member_no: '123456789', dependant_code: '00', is_main_member: true, main_member_name: null, main_member_id_number: null },
      invoice_lines: [line('l2', 'Physiotherapy consultation', 59800, 20)],
      payments: [{ id: 'p1', payer: 'medical_aid', claim_id: 'c1', paid_on: day(10), amount_cents: 45000, method: 'eft', reference: 'DH' }],
      claims: [{ id: 'c1', submitted_on: day(19), claimed_cents: 59800, status: 'part_paid', scheme_reference: 'DH-1', rejection_reason: null }],
      split: split({ paid_cents: 45000, scheme_paid_cents: 45000, balance_cents: 14800, patient_owes_cents: 14800 }) }),
    invoice({ id: 'inv1', number: 'INV-0001', status: 'issued', issue_date: day(40), due_date: day(33), total_cents: 52000,
      invoice_lines: [line('l1', 'First assessment', 52000, 40)], payments: [{ id: 'p0', payer: 'patient', claim_id: null, paid_on: day(35), amount_cents: 52000, method: 'eft', reference: 'INV-0001' }],
      split: split({ paid_cents: 52000, patient_paid_cents: 52000 }) }),
  );
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  console.log('patient, phone');
  const { ctx, page, fake, errors } = await open(browser, { width: 390, height: 844 });
  seed(fake);
  await signIn(page);
  await page.getByText(/You owe R\s798,00/).waitFor();
  check(true, 'Home says what is owed across invoices');
  await page.getByRole('link', { name: /You owe/ }).click();
  await page.getByRole('heading', { name: 'Invoices and payments' }).waitFor();
  check((await page.locator('.owed-amount').innerText()).replace(/\s/g, ' ') === 'R 798,00', 'the total owed');
  check((await page.getByText('62812345678').count()) === 1 && (await page.getByRole('button', { name: 'Copy account number' }).count()) === 1, 'bank details with copy buttons');
  const rows = page.locator('.list-row');
  check((await rows.count()) === 3, 'three invoices');
  check((await rows.filter({ hasText: 'INV-0003' }).getByText(/You owe R\s650,00/).count()) === 1, 'an open invoice says what is owed');
  check((await rows.filter({ hasText: 'INV-0001' }).getByText('Paid').count()) === 1, 'a paid one says paid');
  await page.screenshot({ path: `${OUT}/go4-01-account.png`, fullPage: true });

  await rows.filter({ hasText: 'INV-0002' }).click();
  await page.getByRole('heading', { name: 'INV-0002' }).waitFor();
  check((await page.getByText('Discovery Health paid').count()) === 1, 'a medical aid invoice shows what the scheme paid');
  check((await page.getByText(/Partly paid by the medical aid/).count()) === 1, 'and the claim in words');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download invoice (PDF)' }).click()]);
  check(dl.suggestedFilename() === 'INV-0002.pdf', 'the invoice downloads as a PDF');
  const pdf = fs.readFileSync(await dl.path());
  check(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 5000, 'a real PDF');
  await page.screenshot({ path: `${OUT}/go4-02-medical-aid.png`, fullPage: true });

  await page.goto(BASE + '#/account/inv3');
  await page.getByRole('heading', { name: 'INV-0003' }).waitFor();
  check((await page.getByRole('button', { name: 'Copy reference' }).count()) === 1, 'the invoice number is the reference to copy');
  await page.getByRole('button', { name: "I've paid: send proof of payment" }).click();
  const sheet = page.locator('dialog[open]');
  check((await sheet.getByLabel('Amount paid').inputValue()) === '650.00' && (await sheet.getByLabel('Reference you used').inputValue()) === 'INV-0003', 'amount and reference filled in');
  await sheet.getByRole('button', { name: 'Send proof of payment' }).click();
  await sheet.getByText('Add a photo or screenshot of the proof of payment.').waitFor();
  check(true, 'the proof itself is needed');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  await sheet.getByLabel('Proof of payment file').setInputFiles({ name: 'fnb-slip.png', mimeType: 'image/png', buffer: png });
  await sheet.getByLabel('Note').fill('Paid from my FNB app');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/go4-03-proof.png` });
  await sheet.getByRole('button', { name: 'Send proof of payment' }).click();
  await page.getByText('Thank you. Kabelo will check your proof of payment').waitFor();
  const proof = fake.state.invoices[0].proofs[0];
  check(proof && proof.amount_cents === 65000 && proof.note === 'Paid from my FNB app' && fake.state.uploads[proof.storage_path] > 0, 'the proof and its photo reach the practice');
  check((await page.getByText('Being checked').count()) === 1 && (await page.getByRole('button', { name: "I've paid: send proof of payment" }).count()) === 0, 'the invoice shows it is being checked');
  await page.goto(BASE + '#/account');
  await page.getByText(/R\s650,00 more is being checked/).waitFor();
  check((await page.locator('.owed-amount').innerText()).replace(/\s/g, ' ') === 'R 148,00', 'what is being checked is no longer counted as owed');

  // The practice replies that it wasn't received
  Object.assign(fake.state.invoices[0].proofs[0], { status: 'not_found', reply: "We can't see this payment yet. Please send the bank's confirmation." });
  await page.goto(BASE + '#/account/inv3');
  await page.reload();
  await page.getByText('Not received').waitFor();
  check((await page.getByText(/We can't see this payment yet/).count()) === 1 && (await page.getByRole('button', { name: "I've paid: send proof of payment" }).count()) === 1, 'the reply shows, and proof can be sent again');
  await page.screenshot({ path: `${OUT}/go4-04-reply.png`, fullPage: true });
  await page.getByRole('link', { name: 'Me', exact: true }).first().click();
  await page.getByRole('heading', { name: 'Me', exact: true }).waitFor();
  check((await page.getByRole('link', { name: 'Invoices and payments' }).count()) === 1, 'Invoices and payments is under Me');
  check(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await ctx.close();

  console.log('patient with nothing owed, desktop');
  const dsk = await open(browser, { width: 1366, height: 768 });
  dsk.fake.state.me.must_change_password = false;
  await signIn(dsk.page);
  check((await dsk.page.getByText(/You owe/).count()) === 0, 'no owing card when nothing is owed');
  await dsk.page.goto(BASE + '#/account');
  await dsk.page.getByText('Nothing to pay right now').waitFor();
  check((await dsk.page.getByText('How to pay').count()) === 0, 'no bank details when nothing is owed');
  await dsk.page.screenshot({ path: `${OUT}/go4-05-desktop.png` });
  check(dsk.errors.length === 0, 'no page errors on desktop');
  await dsk.ctx.close();

  await browser.close();
  console.log('ALL UI CHECKS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
