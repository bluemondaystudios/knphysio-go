// A stand-in for Supabase as a patient sees it: sign-in, password change, and the go_* functions.
// Mirrors supabase/migrations/0012_patient_app.sql, 0013_visit_requests.sql 0014_go_exercises.sql and 0015_go_progress.sql and 0016_go_payments.sql in knphysio-admin. For the walkthroughs only.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function createFakeGo() {
  const now = () => new Date().toISOString();
  const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const accounts = {
    '27821234567@phone.knphysio.online': { id: '00000000-0000-0000-0000-0000000000b1', password: 'kvnx-5699-sxwe', linked: true },
    '27839999999@phone.knphysio.online': { id: '00000000-0000-0000-0000-0000000000b2', password: 'temp-1234-pass', linked: false },
    'thabo.molefe@example.com': { id: '00000000-0000-0000-0000-0000000000b3', password: 'mine-5678-word', linked: true },
  };
  const state = {
    me: { first_name: 'Thabo', preferred_name: null, last_name: 'Molefe', file_no: 'KN-00001', phone: '082 123 4567', address: '12 Oak Street\nParkrand, Boksburg',
      must_change_password: true,
      practice: { practice_name: 'Kabelo Nyalungu Physiotherapy', phone: '082 310 5343', alt_phone: null, email: 'kabelonyalungu7@gmail.com', address: 'Vita Star Medical Centre, K90 Centre, Boksburg' } },
    visits: [
      { id: 'v1', starts_at: at(1, 9), duration_minutes: 60, kind: 'home_visit', status: 'booked', reason: 'Knee rehab', clinician_name: 'Kabelo Nyalungu', address: '12 Oak Street\nParkrand, Boksburg' },
      { id: 'v2', starts_at: at(8, 9), duration_minutes: 60, kind: 'home_visit', status: 'booked', reason: 'Knee rehab', clinician_name: 'Kabelo Nyalungu', address: '12 Oak Street\nParkrand, Boksburg' },
      { id: 'v0', starts_at: at(-6, 9), duration_minutes: 60, kind: 'home_visit', status: 'seen', reason: 'Knee rehab', clinician_name: 'Kabelo Nyalungu', address: '12 Oak Street\nParkrand, Boksburg' },
    ],
    requests: [],
    programmes: [],
    plans: [],
    measures: [],
    checkins: [],
    invoices: [],
    uploads: {},
    bank: { practice_name: 'Kabelo Nyalungu Physiotherapy', bank_name: 'FNB', account_name: 'KN Physiotherapy', account_no: '62812345678', branch_code: '250655', account_type: 'Cheque' },
    passwordChanges: 0,
  };
  let user = null;
  const session = () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, aal: 'aal1', exp, role: 'authenticated', aud: 'authenticated', iss: 'fake', iat: exp - 3600 })}.sig`;
    return { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: { id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now() } };
  };

  function handle({ method, url, body }) {
    const u = new URL(url);
    const path = u.pathname;
    const json = (status, data) => ({ status, body: data === undefined ? '' : JSON.stringify(data) });
    let input = {};
    try { input = body ? JSON.parse(body) : {}; } catch { input = {}; }
    if (path === '/auth/v1/token') {
      if (u.searchParams.get('grant_type') === 'refresh_token') return user ? json(200, session()) : json(400, { error: 'invalid_grant', msg: 'Invalid Refresh Token' });
      const acc = accounts[String(input.email).toLowerCase()];
      if (!acc || acc.password !== input.password) return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' });
      user = { id: acc.id, email: String(input.email).toLowerCase(), acc };
      return json(200, session());
    }
    if (path === '/auth/v1/user' && method === 'GET') return json(200, session().user);
    if (path === '/auth/v1/user' && method === 'PUT') {
      if (input.password.length < 8) return json(422, { code: 'weak_password', msg: 'Password should be at least 8 characters.' });
      if (input.password === user.acc.password) return json(422, { code: 'same_password', msg: 'New password should be different from the old password.' });
      user.acc.password = input.password;
      state.passwordChanges += 1;
      return json(200, session().user);
    }
    if (path === '/auth/v1/logout') { user = null; return json(204); }
    // Exercise pictures: signed links, then the picture itself (a drawn placeholder)
    if (path === '/storage/v1/object/sign/exercise-images' && method === 'POST') {
      if (!user) return json(401, { message: 'JWT expired' });
      const allowed = new Set(state.programmes.flatMap((p) => p.items.map((i) => i.image_path)).filter(Boolean));
      return json(200, input.paths.map((p) => allowed.has(p) ? { path: p, signedURL: `/object/sign/exercise-images/${p}?token=t`, error: null } : { path: p, signedURL: null, error: 'Object not found' }));
    }
    if (path.startsWith('/storage/v1/object/sign/exercise-images/')) {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#dbeafe"/><circle cx="300" cy="140" r="40" fill="#1d4ed8"/><path d="M300 180 L300 290 M300 210 L230 250 M300 210 L370 250 M300 290 L250 370 M300 290 L350 370" stroke="#1d4ed8" stroke-width="16" stroke-linecap="round"/></svg>';
      return { status: 200, body: svg, contentType: 'image/svg+xml' };
    }
    const up = /^\/storage\/v1\/object\/payment-proofs\/(.+)$/.exec(path);
    if (up && method === 'POST') {
      const name = decodeURIComponent(up[1]);
      const ok = state.invoices.some((i) => i.proofs.some((p) => p.storage_path === name));
      if (!ok) return json(400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      state.uploads[name] = (body ?? '').length;
      return json(200, { Key: `payment-proofs/${name}` });
    }
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.slice('/rest/v1/rpc/'.length);
      if (!user) return json(401, { message: 'JWT expired' });
      if (!user.acc.linked) return json(400, { message: "This login isn't linked to a patient. Contact the practice.", code: 'P0001' });
      if (fn === 'go_me') return json(200, state.me);
      if (fn === 'go_visits') return json(200, state.visits);
      if (fn === 'go_requests') return json(200, [...state.requests].sort((x, y) => y.created_at.localeCompare(x.created_at)));
      if (fn === 'go_request_visit') {
        const fail = (message) => json(400, { message, code: 'P0001' });
        const t = new Date(); const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        if (!input.p_date || input.p_date < today) return fail('Choose a day from today onwards');
        if (new Date(`${input.p_date}T12:00:00`).getDay() === 0) return fail('Home visits are Monday to Saturday. Choose another day.');
        if (!['morning', 'afternoon', 'late', 'any'].includes(input.p_time)) return fail('Choose a time of day');
        if (!String(input.p_address ?? '').trim()) return fail('Enter the address for the visit');
        if (!String(input.p_reason ?? '').trim()) return fail('Tell us briefly what the visit is for');
        if (state.requests.filter((r) => r.status === 'waiting').length >= 2) return fail("You already have two requests waiting. We'll reply to those first.");
        const r = { id: `r${state.requests.length + 1}`, preferred_date: input.p_date, preferred_time: input.p_time, address: input.p_address.trim(), reason: input.p_reason.trim(),
          phone: input.p_phone ?? null, status: 'waiting', reply: null, created_at: now(), decided_at: null, starts_at: null, clinician_name: null };
        state.requests.push(r);
        return json(200, r.id);
      }
      if (fn === 'go_withdraw_request') {
        const r = state.requests.find((x) => x.id === input.p_request_id && x.status === 'waiting');
        if (!r) return json(400, { message: 'This request has already been answered. Contact the practice to change a booking.', code: 'P0001' });
        Object.assign(r, { status: 'withdrawn', decided_at: now() });
        return json(200, null);
      }
      if (fn === 'go_invoices') return json(200, state.invoices.map((i) => ({
        id: i.id, number: i.number, status: i.status, bill_to: i.bill_to, issue_date: i.issue_date, due_date: i.due_date, total_cents: i.total_cents,
        scheme_name: i.membership_snapshot?.scheme_name ?? null, void_reason: i.void_reason, first_service: i.invoice_lines[0]?.service_date ?? null,
        description: i.invoice_lines.map((l) => l.description).join(', '), proofs: i.proofs.map(({ storage_path, ...p }) => p), ...i.split })));
      if (fn === 'go_invoice') {
        const i = state.invoices.find((x) => x.id === input.p_invoice_id);
        if (!i) return json(400, { message: 'Invoice not found', code: 'P0001' });
        return json(200, { ...i, proofs: i.proofs.map(({ storage_path, ...p }) => p) });
      }
      if (fn === 'go_bank_details') return json(200, state.bank);
      if (fn === 'go_add_payment_proof') {
        const i = state.invoices.find((x) => x.id === input.p_invoice_id && x.status === 'issued');
        if (!i) return json(400, { message: 'Proof of payment can only be sent for one of your open invoices', code: 'P0001' });
        const id = `pp${i.proofs.length + 1}`;
        const storage_path = `a1/${id}.${input.p_file_type}`;
        i.proofs.unshift({ id, amount_cents: input.p_amount_cents, paid_on: input.p_paid_on, reference: input.p_reference, note: input.p_note, status: 'received', reply: null, created_at: now(), storage_path });
        return json(200, storage_path);
      }
      if (fn === 'go_progress') return json(200, { plans: state.plans, measures: state.measures, checkins: [...state.checkins].sort((a, b) => a.checked_on.localeCompare(b.checked_on)) });
      if (fn === 'go_pain_checkin') {
        if (!Number.isInteger(input.p_pain) || input.p_pain < 0 || input.p_pain > 10) return json(400, { message: 'Choose a number from 0 (no pain) to 10 (worst pain)', code: 'P0001' });
        const t = new Date(); const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        state.checkins = state.checkins.filter((c) => c.checked_on !== today);
        state.checkins.push({ checked_on: today, pain: input.p_pain, note: input.p_note ?? null });
        return json(200, null);
      }
      if (fn === 'go_programmes') return json(200, state.programmes.filter((p) => p.active !== false).map(({ active, ...p }) => ({ ...p, sessions: [...p.sessions].sort((a, b) => b.done_on.localeCompare(a.done_on)) })));
      if (fn === 'go_log_session' || fn === 'go_undo_session') {
        const p = state.programmes.find((x) => x.id === input.p_programme_id && x.active !== false);
        if (!p) return json(400, { message: "This programme isn't active any more. Ask Kabelo for your current exercises.", code: 'P0001' });
        const ago = Math.round((new Date(new Date().toDateString()) - new Date(`${input.p_done_on}T00:00:00`)) / 86400000);
        if (ago < 0 || ago > 7) return json(400, { message: 'You can tick off today or the last seven days', code: 'P0001' });
        p.sessions = p.sessions.filter((x) => x.done_on !== input.p_done_on);
        if (fn === 'go_log_session') p.sessions.push({ done_on: input.p_done_on, feeling: input.p_feeling, note: input.p_note ?? null });
        return json(200, null);
      }
      if (fn === 'go_password_changed') { state.me.must_change_password = false; return json(200, null); }
      return json(404, { message: `fake: no function ${fn}` });
    }
    return json(404, { message: `fake: ${method} ${path}` });
  }
  /** The practice answers a request in the admin app (book_visit_request() / decline_visit_request()) */
  const answer = (id, change) => {
    const r = state.requests.find((x) => x.id === id);
    Object.assign(r, { decided_at: now(), ...change });
    if (change.status === 'booked') {
      state.visits.push({ id: `v-${id}`, starts_at: change.starts_at, duration_minutes: 60, kind: 'home_visit', status: 'booked', reason: r.reason, clinician_name: change.clinician_name, address: r.address });
    }
  };
  return { handle, state, accounts, answer, at };
}

module.exports = { createFakeGo };
