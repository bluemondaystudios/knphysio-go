// A stand-in for Supabase as a patient sees it: sign-in, password change, and the go_* functions.
// Mirrors supabase/migrations/0012_patient_app.sql in knphysio-admin. For the walkthroughs only.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function createFakeGo() {
  const now = () => new Date().toISOString();
  const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const accounts = {
    '27821234567@phone.knphysio.online': { id: '00000000-0000-0000-0000-0000000000b1', password: 'kvnx-5699-sxwe', linked: true },
    '27839999999@phone.knphysio.online': { id: '00000000-0000-0000-0000-0000000000b2', password: 'temp-1234-pass', linked: false },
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
    const input = body ? JSON.parse(body) : {};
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
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.slice('/rest/v1/rpc/'.length);
      if (!user) return json(401, { message: 'JWT expired' });
      if (!user.acc.linked) return json(400, { message: "This login isn't linked to a patient. Contact the practice.", code: 'P0001' });
      if (fn === 'go_me') return json(200, state.me);
      if (fn === 'go_visits') return json(200, state.visits);
      if (fn === 'go_password_changed') { state.me.must_change_password = false; return json(200, null); }
      return json(404, { message: `fake: no function ${fn}` });
    }
    return json(404, { message: `fake: ${method} ${path}` });
  }
  return { handle, state, accounts };
}

module.exports = { createFakeGo };
