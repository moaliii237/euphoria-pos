# Euphoria

Euphoria is an offline desktop CRM and point-of-sale app for tile and ceramics shops. I built it
first for my dad's shop in Iran to replace paper receipts, and then I turned it into a product I can
sell to other shops. The shop owner installs one `.exe` and that is it: there is no website to sign
up for, no monthly fee, no cloud account, and no internet needed to run it. Everything, including the
database, lives on the shop's own computer.

I am the only author. The internal package name is `kashi-crm` (kashi means tile in Persian).

## What it does

It runs the front desk of a tile shop:

- Customers with full purchase history, phone, address, and birthday.
- A product catalog built the way tile is actually traded: every product belongs to a brand, the
  same product name under two brands stays two separate products, and tile is sold by square meter.
- Stock tracked per dye-lot (the `lot` table). Tile from two batches can have a slightly different
  shade, so the inventory is keyed by lot, not just by product, and a re-order from an old lot can be
  flagged.
- Invoicing where the box-rounding and VAT math runs on the server, so the front end can never be
  tricked into a bad price. You enter the area to cover, the app rounds up to whole boxes and shows
  the waste.
- A warehouse delivery voucher (حواله) for the driver with no prices on it, plus a separate
  accounting copy that does show cost and margin, so the driver never sees the money.
- Suppliers, payables, and a supplier ledger.
- Reports the owner cares about: sales by month, by brand, best customers, and the ones who stopped
  coming back. Employees do not see money totals, only the owner and accountant do.
- A Persian (Jalali) calendar on the home page with reminders, plus birthday messages I can send to
  customers over SMS (Kavenegar) or WhatsApp.
- Four roles with real access limits: developer (the setup account only I hold), owner, accountant,
  and salesperson. The permission map is in `app/lib/auth-core.ts`: a salesperson can reach sales,
  products, customers and birthdays but not reports, users, or settings.

The whole UI is Persian, right-to-left, with Persian digits and Jalali dates.

## Stack

- Electron 33 desktop shell that wraps the app, so the shop installs a single Windows program built
  with electron-builder (NSIS installer).
- Next.js 15.1.6 (App Router) and React 19, TypeScript in strict mode.
- Drizzle ORM. In the shipped app the database is embedded Postgres (PGlite, `@electric-sql/pglite`),
  so there is no separate database server to install. The schema is 24 tables of plain pg-core.
- Tailwind v4, RTL-first, with the Vazirmatn and El Messiri fonts committed into the repo.
- date-fns-jalali and `@persian-tools/persian-tools` for the calendar and Persian number handling.
- Vitest for the unit tests on the money, tile, and tax math (14 tests across three files).

## The parts I found interesting to build

**One .exe, no setup.** The hard part of selling software to a small shop is that they will not
install Node, a database, or anything technical. So the Electron shell spawns the Next.js standalone
server as a child process using Electron's own bundled Node (`ELECTRON_RUN_AS_NODE=1`), so the
customer never installs Node. It then polls `/api/health` until the database has migrated and seeded,
and only then opens the window. The shop just sees an app icon that opens. All the writable data goes
to the user's AppData folder, because the install directory under Program Files is read-only. See
`desktop/main.js`.

**Embedded Postgres (PGlite).** I wanted real Postgres and real SQL, but I could not ask a shop to
run a Postgres server. PGlite runs Postgres inside the app process and stores its data as files under
AppData. The `db/index.ts` layer is a thin seam: it creates the PGlite client, runs the Drizzle
migrations from `./drizzle`, then seeds demo data if the tables are empty, all behind one `getDb()`.
Because the schema is pure pg-core, the same Drizzle code would run on a normal Postgres server too.

**Offline license check with Ed25519.** Because there is no server, I can't check licenses online. A
license is a small signed token shaped `payload.signature`, where the payload is base64url JSON
(`{ biz, iat, exp, v }`) and the signature is an Ed25519 signature made with my private key. The app
ships only the matching public key, which is safe to ship, and verifies the license offline with
Node's `crypto.verify`. An optional `exp` field supports time-limited licenses. Nobody can forge a
license without my private key, and the key never leaves my machine. The verify code is in
`desktop/license.js`; I mint licenses with the script in `desktop/scripts`.

**Per-install login secret.** Each install generates its own random 48-byte session-signing secret on
first run and stores it in `.auth-secret` next to the data. So a login cookie from one shop's copy can
never be replayed on another shop's copy. Passwords use scrypt (built into Node, no extra dependency)
with a per-password salt and a `timingSafeEqual` compare, and sessions are an HMAC-SHA256 signed
cookie. See `app/lib/auth-core.ts`.

**Automatic backups.** Since PGlite is just files on disk, a backup is a folder copy. The Electron menu
can copy the whole database to a folder the owner picks (a USB stick or a second drive) on demand, or
on a schedule (every day, 3 days, or week), keeping the most recent 14 automatic backups. Restore does
a safe swap: it keeps the current data as a `.bak` until the copy succeeds and rolls back on any error,
so an interrupted restore can never destroy the shop's live data. I tell every shop to back up, because
the data only lives on their machine.

**Optional LAN multi-PC mode.** By default the server binds to `127.0.0.1` only, so nothing leaves the
machine. If a shop has several computers, the main PC can turn on network mode: it then binds to
`0.0.0.0` on a stable port (8420 when free) and shows an address like `http://192.168.1.50:8420` that
the other computers open in a browser. They all share the one live database on the main PC. The IP
detection skips loopback, link-local, and virtual/VPN adapters so it picks the real LAN address. It
stays on the local network and never touches the internet, and there is still no central server. A
single-instance lock stops a second copy from fighting over the single-writer database.

**Moadian-ready, behind an adapter.** Iran's e-invoicing system (سامانه مودیان) is legally required for
VAT-registered businesses, but a solo developer cannot self-certify direct transmission. So I put it
behind a swappable adapter: `stub` mode runs fully offline and returns a believable fake tax id,
`relay` mode sends through a certified relay provider, and `direct` mode is left for later. The rest of
the app only calls `getMoadian()` and does not know which one is active, so switching is a config
change, not a rewrite. The SMS sender (`app/lib/sms`) follows the same pattern: a stub by default, real
sending once a Kavenegar key is set. See `app/lib/moadian/`.

**Money and tile math, tested first.** Money is stored as integer Rial and only shown as Toman, so
there is no floating point bug (1 Toman = 10 Rial, and Rial stays a multiple of 10). Tile is sold by
square meter but ships in whole boxes, so `sqmToBoxes` takes the area to cover plus a cutting-waste
percent and rounds up with `Math.ceil` to whole boxes, then reports the waste. `computeLine` does
gross, percent-or-absolute discount, VAT (default 10%), and total, all in Rial integers. These are the
parts a shop would never forgive me for getting wrong, so they are the parts I unit-tested first
(`app/lib/money.test.ts`, `app/lib/tile.test.ts`, `app/lib/moadian/stub-adapter.test.ts`).

## Run it in dev

The application is the Next.js project in `app/`:

```
cd app
npm install
npm run dev      # http://localhost:3000
```

Dev uses embedded PGlite, so you do not need Docker or a separate database. On first run it creates the
tables, runs the migrations, and seeds demo data. Use `npm`, not `pnpm`.

Other useful scripts in `app/`:

```
npm test               # run the Vitest unit tests
npm run db:generate    # generate a Drizzle migration from the schema
npm run db:studio      # open Drizzle Studio
```

To build the Windows installer, see `desktop/README.md`. To see how I license and sell it to a shop,
see `desktop/HOW-TO-SELL.md`.

## Limitations, stated honestly

- Windows only. The installer target is NSIS x64; I have not built Mac or Linux.
- `direct` Moadian mode is a placeholder. Real fiscal submission needs the `relay` adapter with a
  certified provider; the default `stub` returns a fake tax id for offline use.
- LAN mode shares one live database on the main PC, so that PC has to stay on during shop hours, and
  the database is single-writer.
- The only backup safety net is the folder copy. If a shop ignores my advice and never sets a backup
  folder, a dead disk loses their data, because there is no cloud copy by design.

## Screenshots

- Login: `screen-login.png`
- Owner dashboard: `screen-dashboard.png`, `screen-owner.png`
- Customizable dashboard widgets: `screen-custom-dashboard.png`, `screen-settings.png`
- Employee view (no money totals): `screen-employee.png`
- Home page Jalali calendar: `screen-home-calendar.png`
- Sales targets, day and month: `screen-target-day.png`, `screen-target-month.png`
- Products and a new product: `screen-products.png`, `screen-new-product.png`
- Bulk product import from CSV: `screen-import.png`
- Suppliers: `screen-supplier.png`
- New invoice and printed receipt: `screen-invoice.png`, `screen-receipt.png`
- Warehouse delivery voucher: `screen-delivery.png`
- Reports: `screen-reports.png`
- Birthday messages: `screen-birthdays.png`
- Display font option: `screen-lux-font.png`

Brand assets and the logo story are in `brand/`.

## Repo layout

```
app/            the Next.js + React + Drizzle application (the real app)
  db/           the PGlite seam, the 24-table schema, and the seed
  lib/          money, tile, auth-core, the moadian and sms adapters, the tests
  drizzle/      generated SQL migrations
desktop/        the Electron shell, the installer build, and the offline license code
brand/          logo files and the brand notes
SCHEMA.sql      the original SQL schema the Drizzle schema was ported from
screen-*.png    screenshots
*.md            my planning, research, build spec, code review, and QA notes
```

## A note on the docs

The numbered markdown files (`01-iranian-pos-landscape.md` and so on) and the spec, plan, and review
files are my own notes from building this: the market I was selling into, why I picked this stack, the
tile and Iran constraints, my code review and QA passes, and a competitive look at Payamgostar. They
are rough working notes, not polished documentation.
