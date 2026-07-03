# 🌮 Fiesta Catering Co. — Full-Stack Catering Business Platform

A complete business-operations platform for a taco catering company, built end-to-end: public marketing site with an instant quote builder, and a full admin back office covering quotes → invoices → payments → scheduling → expenses.

> **Portfolio note:** This is a sanitized showcase of a real production system that runs a live catering business. All branding, contact details, and sample data here are fictional ("Fiesta Catering Co."); the architecture, features, and code are the real thing.

## The Problem

A small catering business was running on phone calls, paper notes, and manual Square invoices. Quoting was slow and inconsistent, payment tracking was scattered across Square, Zelle, Venmo, and cash, and nothing connected quotes to events to money. This platform replaces all of that with one system.

## What It Does

**Public site** — customers browse the menu, build a package, and get an instant quote with real pricing (all DB-driven), submit it, and receive a branded confirmation email with a PDF estimate.

**Admin back office** — the owner manages the entire business lifecycle: review quotes, convert to invoices, send them (via Square or branded email depending on payment method), record payments into a ledger, watch the calendar, plan event days, track expenses with receipts, and email the mailing list.

## Key Features

- **Instant quote builder** — package/protein/add-on selection with live pricing, tax, and an automatic **travel-fee engine**: flat fee inside Orange County (validated against a 146-zip list), per-mile round-trip via Google Distance Matrix outside it, with dual verification (zip list vs. geocoding) that falls back to the safer calculation when the two disagree.
- **Payment-method-aware invoicing** — card invoices go through the Square Invoices API; Zelle/Venmo/cash/check invoices send a branded, mobile-responsive HTML email (mirroring the PDF layout) and never touch Square. One smart-routing send path so every "send" button behaves identically.
- **Payment ledger as source of truth** — Square's Payments API can't apply payments to invoice-linked orders, so the app keeps its own `invoice_payments` ledger: card tenders sync in from Square by polling (idempotent), manual payments are recorded directly, and `amount_paid`/status are always derived from the ledger sum.
- **Editable deposits** — per-invoice deposit amounts with sensible minimums, skipped automatically for small totals.
- **Event lifecycle** — quote → booked → scheduled → completed, with a Vercel Cron job auto-completing past events, blocked-date management, and past-date validation server-side.
- **Mobile agenda planner** — the events grid becomes a day-grouped agenda on phones (breakpoint-tested for landscape), with a 5-day/6-hour-block planner view.
- **Admin photo gallery** — upload/caption/reorder (native HTML5 drag-and-drop) photos that feed the public site's carousel, backed by Supabase Storage with row-level security.
- **Expense tracking** — logged expenses with month filtering and CSV export, receipt uploads to a **private** bucket served via signed URLs, plus reusable expense templates.
- **Mailing list + broadcast** — customer opt-in, branded broadcast emails with images, and one-click unsubscribe with signed tokens.
- **Hardened surface** — token-gated staff routes, whitelisted PATCH fields, fail-closed cron auth, rate limiting (Upstash Redis) on public endpoints, and RLS throughout the database.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js (App Router) + React |
| Database & Auth | Supabase (Postgres, RLS, Storage, Realtime) |
| Payments | Square API (invoices, catalog sync, tender polling) |
| Email | Resend (transactional + broadcast) |
| Styling | Tailwind CSS |
| PDFs | jsPDF (client-side estimates & invoices) |
| Maps | Google Distance Matrix + Geocoding |
| Rate limiting | Upstash Redis |
| Hosting | Vercel (with Cron) |

## Screenshots

> _Screenshots coming soon — placeholders below._

| Public quote builder | Admin invoices | Mobile agenda |
|---|---|---|
| _screenshot_ | _screenshot_ | _screenshot_ |

| Payment ledger | Expense tracking | Photo gallery manager |
|---|---|---|
| _screenshot_ | _screenshot_ | _screenshot_ |

## Getting Started

1. **Clone and install**

   ```bash
   npm install
   ```

2. **Configure environment** — copy `.env.example` to `.env.local` and fill in your own keys (Supabase project, Resend, Square sandbox, Google Maps, Upstash):

   ```bash
   cp .env.example .env.local
   ```

3. **Set up the database** — run `supabase/schema.sql` then `supabase/schema_additions.sql` against your Supabase project.

4. **Run**

   ```bash
   npm run dev
   ```

   The public site is at `/`, the admin dashboard at `/admin`, and the staff schedule at `/schedule`.

> The hero section looks for a background video at `public/images/hero-video.mp4` — drop in your own, or it gracefully falls back to a static poster. The images in `public/images/` are generated placeholders; replace them with your own.

## Architecture Notes

- **App is the source of truth for money.** Square is treated as a payment rail, not a database — payment state lives in the app's own ledger and syncs in via idempotent polling rather than webhooks (which proved unreliable in production).
- **Prices live in the database.** Packages, proteins, add-ons, tax, and travel-fee settings are all admin-editable; historical quotes and invoices keep the prices captured at creation time.
- **Server-side is the real gate.** Every validation that matters (past dates, payment amounts, field whitelists) is enforced in API routes, with the UI checks as convenience only.

---

Built by **Adrian Parrilla**
