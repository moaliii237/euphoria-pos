# Euphoria CRM - QA / Break-Test Report

Date: 1405/03/29 (2026-06-19). I tested the SHIPPED artifacts: the Next.js standalone bundle
that the desktop app runs, the Electron portable build, and the compiled installer. I used
demo data for the functional tests, and a clean (`SEED_DEMO=false`) install for the
provisioning and desktop tests.

## Verdict: PASS, ready to sell.

Every blocker and high-severity issue from my code review is fixed and verified at runtime,
and the full business flow works end to end with correct money, stock, tax, and access
control.

---

## 1. Build and static checks
| Check | Result |
|---|---|
| TypeScript `tsc --noEmit` | clean |
| Unit tests (`vitest`) | 14/14 pass (tile math, money, Moadian) |
| Production build | 22 routes compiled, no errors |
| Transaction guarantees (`scripts/smoke-tx.mts`, real PGlite) | commit persists, rollback reverts, guarded decrement refuses to go negative |

## 2. Authentication and access control (RBAC)
| Test | Expected | Result |
|---|---|---|
| Login as owner | full access | 9 nav items, all pages |
| Login as employee (فروشنده) | sales/products/customers/birthdays only | nav = 5 items; `/reports /suppliers /users /settings /users/new` redirect to dashboard |
| Login as accountant (حسابدار) | reports/suppliers/customers/sales, NO products | `/reports`,`/suppliers` allowed; `/products`,`/products/new`,`/users`,`/settings` blocked |
| Logged-out, any protected page | redirect to /login | confirmed (`/reports` goes to `/login`) |
| Logout | session cleared | returns to /login |
| Role escalation | only developer creates developer; admin can't self-deactivate | enforced in code (M2/M3) |

RBAC is genuinely per-role (employee and accountant have different allowed sets), not one blanket gate.

## 3. The sale (the flow I fixed the most)
Cash sale, Euphoria Mocha 60x60, 50 sqm + 10% waste:
| Item | Result |
|---|---|
| Box rounding (server-side) | 50 sqm becomes 39 boxes (56.16 sqm), correct |
| Money | subtotal 6,739,200 + 10% VAT 673,920 = payable 7,413,120 تومان, exact |
| Invoice number | INV-1024, derived from the row id (no count() race) |
| Moadian (stub) | tax id returned, status "accepted" |
| Receipt page | renders the full breakdown plus the tax id |
| Stock decrement | lot L24-B02 goes 120 to 81 (exactly 39), the other lot untouched |
| Multi-brand rule | "موکا ۶۰x۶۰" under Marca Corona (265k) and Euphoria (120k) stay separate products |

## 4. Money-integrity edge cases
| Test | Expected | Result |
|---|---|---|
| Credit sale (نسیه) to علی محمدی | no cash received, balance = receivable | customer balance became exactly 1,280,664 تومان (the payable), no payment row |
| Oversell: 200 sqm of hex with 8 boxes | blocked, nothing saved | "موجودی کافی نیست: هگز آبی ساردینیا"; transaction rolled back, stock unchanged |
| Invoice id after a rolled-back sale | gap, never reuse | next sale = INV-1026 (id 25 skipped), correct sequence behaviour |
| Discount clamp / qty recompute | server recomputes, ignores the client | enforced in `saveInvoice` |

## 5. Other screens (owner)
| Screen | Result |
|---|---|
| Reports | PowerBI-style: 25 sales, 181M تومان revenue (up 99%), 47.8M profit (up 129%), monthly bars (sales/profit/invoices/customers), sales-by-brand |
| Suppliers | payables ledger, total debt 77M تومان |
| Birthdays | renders |
| Dashboard | calendar + reminders + sales board all render |
| Delivery note (حواله) | renders, shows NO prices (it is the driver voucher) |

## Round 2 - new features (verified in the browser and by an adversarial review)
| Feature | Result |
|---|---|
| Multi-supplier product (same brand, different supplier name) | `/products/[id]` shows "موکا ۶۰x۶۰" sourced from Tehran (موکا کلاسیک, 82k) and Sardinia (براون ۶۰x۶۰, 86k) |
| Driver حواله shows the supplier's own item name | INV with Tehran delivery prints "نام نزد تامین‌کننده: موکا کلاسیک", no prices |
| Accountant حواله copy (buy/sell/margin) | gated to the reports role; verified 82k buy / 120k sell / 875,520 profit |
| Customer 360 page | invoices + payments + reminders + SMS + lifetime stats on one screen |
| A/B/C customer grade | top-spender = A (I fixed the single-buyer edge case after review) |
| Reports Jalali date-range + Excel/CSV export + print | "this month" filtered 25 sales down to 8; export and print present |
| Letterhead print (چاپ روی سربرگ) | the uploaded image renders BEHIND the live data; content padding clears the header (36mm = 136px) |
| Carrier / driver block on receipt and حواله | "حمل و نقل": company / driver / phone / plate, only shown when entered |

For the adversarial review I ran a 12-agent workflow. It raised 8 issues, I confirmed 6, and
I fixed the real ones: the RBAC guard I had missed on the customers list (a blocker), the
A/B/C single-buyer grade bug, and the upload accept/allow-list mismatch (WebP). The
letterhead multi-page case (page 2 and beyond) is a known minor limitation; tile receipts are
single-page, and those print correctly. Upload is raster-only (PNG/JPG/WebP, 3 MB cap),
stored in the DB so it travels with the backup.

## Notes / follow-ups I want to do later (non-blocking)
- Next.js version: pinned to 15.1.6, which npm flags for a CVE. The desktop app binds to
  127.0.0.1 only (no network exposure, single local user), so the real risk is small, but I
  still want to bump to a patched 15.x before a wider rollout.
- حواله is optional per sale (only created when a supplier or driver is chosen). If every
  sale should auto-generate a pickup voucher, that is a small product change, not a bug.
- Fixed during QA: the login page no longer shows the demo credentials on a real install, and
  I added the app favicon (which removes the only console 404).
