# KN Physio Go: build context

**KN Physio Go** is the patients' app for Kabelo Nyalungu Physiotherapy, at **app.knphysio.online**. Kabelo's work is moving from a rented practice to **home visits** (developer's decision, from his books: most of his business is house calls), so patients get a light app of their own: their visits, and later their exercises, progress and invoices. It's built by Blue Monday Studios (GitHub org `bluemondaystudios`) beside **KN Physio Administrative** (`bluemondaystudios/knphysio-admin`, admin.knphysio.online), which stays as the practice's records system. Explain choices in plain language; the developer shares updates with a non-technical client.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Kind of app | Installable web app (PWA), **not** on the Play Store or App Store | Patients are invited; no store listing or reviews; updates reach everyone at once |
| Database | **The same Supabase project as the admin app** (`zgaolfrbyjciaoawulxm`); all database changes are migrations in **knphysio-admin** (`0012_patient_app.sql` onwards) and tested there | One record per patient, nothing copied |
| Who gets in | Patients Kabelo invites. Sign-ups stay off. The developer creates the login in Supabase weekly; an admin links it in the admin app (patient page → KN Physio Go) and sends the details on WhatsApp | The practice controls who has access |
| Logins | **Cellphone number** (or email) and a password. A number becomes `27XXXXXXXXX@phone.knphysio.online`, an address that never receives mail (`src/lib/goLogin.ts`, same rule as `go_login_email()` in the database) | Many patients don't use email; Supabase's free email can't send invites reliably |
| First sign-in | A temporary password from the practice; the app makes them choose their own (`must_change_password`, `go_password_changed()`) | Only the patient knows their password |
| What patients see | **Only their own** information, through the `go_*` database functions. No table access, no clinical notes, nothing about other patients or staff. Patients can never be staff (database trigger) | Health information (POPIA) |
| Look | KN Physio Administrative's blues, system font and logo, with **Go** under the name | Same practice, same feel |
| Address | `app.knphysio.online` (developer's choice): CNAME `app` → `bluemondaystudios.github.io` | |

## Stack and layout

React 19, Vite, TypeScript (strict), React Router (hash router), `@supabase/supabase-js` v2 (PKCE), TanStack Query, vite-plugin-pwa, Vitest. Plain CSS with the admin app's tokens (`src/styles`). Shared pieces copied from knphysio-admin: `ui/` (Icon, Logo, Sheet, Field, PageHeader, EmptyState, ActionBar), `lib/` (supabase, dates, phone, whatsapp, greeting, goLogin, attempt, useOnline). Keep shared code in step by hand when it changes there.

```
src/lib/api.ts            go_me, go_visits, go_requests and asking/withdrawing, change password (the only ways this app reads data)
src/lib/account.ts        invoice states in words, what's owed, bank rows, proof file types (+ tests)
src/lib/pain.ts           pain in words, today's check-in, chart series and summary (+ tests)
src/lib/progress.ts       score series and chart scales (from knphysio-admin) and plain names for patients (+ tests)
src/lib/exercises.ts      dose in words, the week of ticks, encouragement (+ tests)
src/lib/requests.ts       days on offer, time-of-day wording, the same day checks as the database (+ tests)
src/lib/visits.ts         visit wording: Today/Tomorrow, times, upcoming vs earlier (+ tests)
src/features/auth/        SignInPage (number or email), ChangePasswordForm, RequirePatient (signed in, linked, own password)
src/features/home|exercises|progress|visits|me|requests|account
src/ui/GoShell.tsx        top bar, five tabs (Home, Exercises, Progress, Visits, Me), rail on laptops
e2e/fakeGo.cjs, go0–4.cjs a patient's-eye stand-in for Supabase, and the walkthroughs for each phase
```

## Phases

- **Phase 0 (done):** sign-in with a cellphone number or email; choose-your-password on first sign-in; a "not set up yet" screen for a login that isn't linked; Home (greeting, next visit, WhatsApp or call Kabelo, emergency number); Visits (coming up, last three months); Me (details, change password, sign out, practice contact). Database: knphysio-admin `0012_patient_app.sql`.
- **Phase 1 (done):** ask for a home visit (`/request`: one-tap day for the next six working days or another day up to three months ahead, Monday to Saturday; morning, afternoon, late afternoon or any time; address from their file, editable; reason; best number). At most two waiting. Requests show on Home and Visits with their status (waiting, booked with the time, not possible with Kabelo's message, withdrawn); a waiting one can be withdrawn. In the admin app they appear on Today and under More → Visit requests, to book into the diary (one step) or decline with a message. Database: knphysio-admin `0013_visit_requests.sql` (`go_request_visit()`, `go_withdraw_request()`, `go_requests()`). Rules for days in `src/lib/requests.ts` (tested), same as the database. Walkthrough `e2e/go1.cjs`.
- **Phase 2 (done):** home exercises. A fourth tab, **Exercises**: each active programme with Kabelo's notes, the last seven days as tappable circles (tick off today or up to a week back; how it felt: easy, OK or hard, with safety advice for hard; an optional note for Kabelo; untick a mistake), and every exercise with its picture (signed links from the private `exercise-images` bucket; patients can open only their own programme's pictures), dose in words and instructions. Home shows "Today's exercises". Database: knphysio-admin `0014_go_exercises.sql` (`go_programmes()`, `go_log_session()`, `go_undo_session()`). Wording: `src/lib/exercises.ts` (tested). Walkthrough `e2e/go2.cjs`.
- **Phase 3 (done):** progress and a pain check-in. A **Progress** tab (five tabs now): "How's your pain today?" 0–10 with words (no pain, mild, moderate, severe) and an optional note, once a day (checking in again replaces it; advice to contact Kabelo at 8+); their check-ins charted with a summary in words; each treatment plan (active, or ended in the last year) with sessions so far, their goals, and Kabelo's scores charted with plain names (`plainTitle()`: "Bending forward" for lumbar flexion). Kabelo's notes on scores are never sent. Home shows today's check-in. Database: knphysio-admin `0015_go_progress.sql` (`go_progress()`, `go_pain_checkin()`). Charts and series copied from knphysio-admin (`src/lib/progress.ts`, `src/ui/ProgressChart.tsx`; keep in step). Walkthrough `e2e/go3.cjs`.
- **Phase 4 (done):** invoices and paying. **Me → Invoices and payments** (`/account`) and a "You owe R…" card on Home: the total owed (proofs being checked are counted apart), the practice's bank details with Copy buttons (account number, branch code, the invoice number as reference), and every issued or cancelled invoice of the last two years with its state in words (you owe, overdue, proof being checked, waiting for the medical aid, paid, cancelled). An invoice (`/account/:id`): lines, total, what the medical aid paid or is still expected to pay, what's owed, the claims in words, **Download invoice (PDF)** (the admin app's invoice PDF, copied: `src/lib/pdf/invoicePdf.ts` with `src/lib/invoiceTypes.ts`, `money.ts`, `invoiceMath.ts`, `logo.ts`; loaded on demand), and **I've paid: send proof of payment** (photo, screenshot or PDF; photos compressed with `images.ts`; amount, date, reference, note), with each proof's status and the practice's reply. Database: knphysio-admin `0016_go_payments.sql` (`go_invoices()`, `go_invoice()`, `go_bank_details()`, `go_add_payment_proof()`, private bucket `payment-proofs`). Logic: `src/lib/account.ts` (tested). Walkthrough `e2e/go4.cjs`.

## Setup

1. Database: run knphysio-admin's `0012_patient_app.sql`, `0013_visit_requests.sql`, `0014_go_exercises.sql`, `0015_go_progress.sql` and `0016_go_payments.sql`, in the KN Physio project (see that repo's SETUP).
2. GitHub (this repo): Settings → Pages → Source **GitHub Actions**, custom domain `app.knphysio.online`; Variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (the **same** values as knphysio-admin).
3. DNS (where knphysio.online is managed): CNAME `app` → `bluemondaystudios.github.io`.
4. Supabase → Authentication → URL configuration: add `https://app.knphysio.online` to the redirect URLs.
5. Per patient: Supabase → Users → Add user (the login email and temporary password the admin app shows, Auto confirm) → admin app, patient page → KN Physio Go → Link → send the WhatsApp.

## Conventions

Same as the other apps: feature branch; PR and merge only when the developer asks. Before pushing: `npm test`, `npm run typecheck`, the walkthroughs against `vite preview --port 4174`, screenshots at 390×844 and 1366×768. Database changes go in knphysio-admin with tests there. Keep secrets out of chat, the repo and logs.
