# Euphoria

Euphoria is an offline desktop CRM and point-of-sale app for tile and ceramics shops. I built it
for my dad's shop in Iran to replace paper receipts, and then I made it into a product I can sell
to other shops. The shop owner installs one `.exe`, and that is it: there is no website to sign up
for, no monthly fee, no cloud account, and no internet needed to run it. Everything, including the
database, lives on the shop's own computer.

The internal package name is `kashi-crm` (kashi means tile in Persian).

## What it does

It runs the front desk of a tile shop:

- Customers with full purchase history, phone, address, and birthday.
- A product catalog built the way tile is actually traded: every product belongs to a brand, the
  same product name under two brands stays two separate products, and tile is sold by square meter.
- Stock tracked per dye-lot (batch). Tile from two batches can have a slightly different shade, so
  when a customer buys more of something they bought before, the app warns if it would come from a
  different lot.
- Invoicing with the box-rounding and VAT math done on the server so the front end can never be
  tricked into a bad price. You enter the area to cover, the app rounds up to whole boxes and shows
  the waste.
- A warehouse delivery voucher (حواله) for the driver with no prices on it, plus a separate
  accounting copy that does show cost and margin, so the driver never sees the money.
- Suppliers, payables, and a simple ledger.
- Reports the owner cares about: sales by month, by brand, best customers, and the ones who stopped
  coming back. Employees do not see money totals, only the owner and accountant do.
- A Persian (Jalali) calendar on the home page with reminders, plus birthday messages I can send to
  customers over SMS or WhatsApp.
- Role-based access: owner, accountant, salesperson, and a vendor (developer) account that only I
  hold, used to set up each shop.

The whole UI is Persian, right-to-left, with Persian digits and Jalali dates.

## Stack

- Electron desktop shell that wraps the app, so the shop installs a single Windows program.
- Next.js 15 (App Router) and React 19, TypeScript in strict mode.
- Drizzle ORM on Postgres. In the shipped app the database is embedded Postgres (PGlite), so there
  is no separate database server to install.
- Tailwind v4, RTL-first, with the Vazirmatn and El Messiri fonts committed into the repo.
- date-fns-jalali for the calendar.
- Vitest for the tests on the money, tile, and tax math.

## The parts I found interesting to build

**One .exe, no setup.** The hard part of selling software to a small shop is that they will not
install Node, a database, or anything technical. So the Electron shell starts the Next.js server in
the background using Electron's own built-in Node (the customer never installs Node), waits on a
health check until the database has migrated and seeded, and only then opens the window. The shop
just sees an app icon that opens.

**Embedded Postgres (PGlite).** I wanted real Postgres features and real SQL, but I could not ask a
shop to run a Postgres server. PGlite runs Postgres inside the app process and stores its data in a
folder under the user's AppData. The `db/` layer is a thin seam, so the same Drizzle code runs on
PGlite in the shipped app and on a normal Postgres in dev if I want.

**Offline license check with Ed25519.** Because there is no server, I can't check licenses online.
A license is a small signed token: `payload.signature`, where the payload is the shop name and an
optional expiry, and the signature is an Ed25519 signature made with my private key. The app ships
only the matching public key (which is safe to ship) and verifies the license offline. Nobody can
forge a license without my private key, and the key never leaves my machine. The license code is in
`desktop/license.js`, and I mint licenses with `desktop/scripts/make-license.mjs`.

**Per-install login secret.** Each install generates its own random session-signing secret on first
run and stores it in `.auth-secret` next to the data. So a login from one shop's copy can never be
replayed on another shop's copy. Passwords use scrypt (built into Node, no extra dependency) and
sessions are an HMAC-signed cookie. See `app/lib/auth-core.ts`.

**Automatic backups.** The Electron menu can copy the whole database to a folder the owner picks (a
USB stick or a second drive), and it can do this automatically on a schedule. I tell every shop to
back up, because the data only lives on their machine.

**Optional LAN multi-PC mode.** By default the server binds to `127.0.0.1` only, so nothing leaves
the machine. If a shop has several computers, the main PC can turn on network mode: it then binds to
the LAN on a stable port and shows an address like `http://192.168.1.50:8420` that the other
computers open in a browser. They all share the one live database on the main PC. It stays on the
local network and never touches the internet, and there is still no central server.

**Moadian-ready, behind an adapter.** Iran's e-invoicing system (سامانه مودیان) is legally required
for VAT-registered businesses, but a solo developer can't self-certify direct transmission. So I put
it behind a swappable adapter: `stub` mode runs fully offline and returns a believable fake tax id,
`relay` mode sends through a certified relay provider, and `direct` mode is left for later. The rest
of the app only calls `getMoadian()` and does not know which one is active, so switching is a config
change, not a rewrite. See `app/lib/moadian/`.

**Money and tile math, tested first.** Money is stored as integer Rial and only shown as Toman, so
there is no floating point bug. The box-rounding and VAT math, the money helpers, and the Moadian
validation are the things a shop would never forgive me for getting wrong, so those are the parts I
unit-tested.

## Run it in dev

The application is the Next.js project in `app/`:

```
cd app
npm install
npm run dev      # http://localhost:3000
```

Dev uses embedded PGlite, so you do not need Docker or a separate database. On first run it creates
the tables, runs the migrations, and seeds demo data. Use `npm`, not `pnpm`.

To build the Windows installer, see `desktop/README.md`. To see how I license and sell it to a shop,
see `desktop/HOW-TO-SELL.md`.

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
desktop/        the Electron shell, the installer build, and the offline license code
brand/          logo files and the brand notes
*.md            my planning, research, build spec, code review, and QA notes from building it
SCHEMA.sql      the original SQL schema the Drizzle schema was ported from
screen-*.png    screenshots
```

## A note on the docs

The numbered markdown files (`01-iranian-pos-landscape.md` and so on) and the spec, plan, and review
files are my own notes from building this: the market I was selling into, why I picked this stack,
the tile and Iran constraints, my code review and QA passes, and a competitive look at Payamgostar.
They are rough working notes, not polished documentation.
