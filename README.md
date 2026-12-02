# KN Physio Go

The patients' app for Kabelo Nyalungu Physiotherapy: home visits, and soon exercises, progress and invoices. An installable web app at app.knphysio.online, on the same database as KN Physio Administrative. Built by Blue Monday Studios. See [`CLAUDE.md`](CLAUDE.md).

```bash
npm ci
cp .env.example .env.local      # the same Supabase URL and publishable key as KN Physio Administrative
npm run dev
npm run typecheck && npm test
```
