# kashi-crm (the Next.js app)

This folder is the actual Euphoria application: a tile and ceramics shop CRM and invoicing tool.
It is Persian RTL, uses Jalali dates, shows money in Toman, and is built to be Moadian-ready (the
Iranian e-invoicing system). The desktop build in `../desktop` wraps this app so the shop installs
one `.exe`. This README is just for running the app on its own in dev.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript (strict)
- Drizzle ORM. In dev I run embedded Postgres (PGlite) so there is no database to install. The
  `db/` folder is a thin seam, so swapping the Postgres client later does not touch the app code.
- Tailwind v4, RTL-first, Vazirmatn font
- date-fns-jalali. I store every timestamp as UTC and only convert to Jalali when I render it.
- Money is stored as integer Rial and displayed as Toman, so there is never a floating point bug.
- Moadian e-invoicing behind a swappable adapter (`stub`, then `relay`, then `direct`).

## Run it in dev

```
npm install        # first time only
npm run dev        # http://localhost:3000
```

The dev server uses PGlite, so you do not need Docker or a separate Postgres. On first run the app
creates the tables, runs the Drizzle migrations, and seeds demo data. Use `npm`, not `pnpm`.

To start from a clean (empty) install instead of demo data, set `SEED_DEMO=false`.

## Tests

```
npm test
```

The tests cover the parts that are easy to get wrong and expensive if they are wrong: the money and
locale helpers, the tile box-rounding and VAT math, and the Moadian validation (the rejection
cases). I tested these first because a money or tax bug is the one thing a shop will never forgive.

## Fonts

I commit the fonts into `public/fonts/` so nothing is fetched from a CDN at build time (the app has
to work fully offline, and a CDN can be blocked in Iran anyway). The body font is Vazirmatn and the
display font is El Messiri. If a font file is missing the app falls back to Tahoma and still renders
Persian fine.

## Moadian (the legally hard part)

The app does not try to certify itself with the tax system. It either runs offline with a fake tax
id, or it sends the invoice through a certified relay provider and stores the tax id that comes back.

- `MOADIAN_MODE=stub` (default): fully offline, returns a believable fake tax id. I use this until a
  shop is actually enrolled.
- `MOADIAN_MODE=relay`: set `MOADIAN_RELAY_BASE_URL` and `MOADIAN_RELAY_API_KEY` (Malitor or Limotx).
  The relay adapter POSTs the invoice and stores `{ taxid, referenceNumber, status }`.
- `MOADIAN_MODE=direct`: not enabled yet. I will not turn this on until the gates in
  BUILD-SPEC.md section 1 are met.

The adapter interface lives in `lib/moadian/`. The rest of the app only calls `getMoadian()` and
never knows which path is active, so switching is a config change, not a rewrite.

Before any real transmission the shop has to confirm with their accountant: an active کارپوشه, the
economic code, the شناسه یکتای حافظه مالیاتی (fiscal memory id), the legal-person type
(حقیقی or حقوقی), and the 13-digit شناسه کالا item codes with their VAT rates.

## Layout

```
app/            Next.js routes. layout.tsx is the RTL shell, the rest are the screens.
db/             Drizzle schema (batch-first) and the client
lib/            money, digits, date (Jalali), tile math. All unit tested.
lib/moadian/    the swappable Moadian adapter (stub | relay | direct) plus validation
scripts/        build helper that assembles the standalone bundle for the desktop app
```
