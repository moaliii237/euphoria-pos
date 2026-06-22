# 07 - Roles, Permissions, and Next Features

This is my plan for adding user roles and access control to Euphoria, plus a per-employee
daily sales target feature. Euphoria is my tile and ceramics shop CRM with invoicing
(Persian RTL, Jalali calendar, Moadian e-invoicing). Before writing this I looked at how
big CRMs do roles (Salesforce, HubSpot, Zoho, Pipedrive, Dynamics), how accounting apps do
it (QuickBooks, Xero, Zoho Books, Wave, Akaunting), and how the Iranian shop software does
it (Holoo, Hesabfa, Sepidar/Dasht, Mahak, Parmis, Siba). Then I compared all that to what
my app does today to find the gaps.

---

## 0. The one idea behind everything: separate "can DO" from "can SEE"

Every big CRM splits two things, and I want Euphoria to do the same:

- Capability ("can DO") = create, edit, delete, or export an invoice, product, or customer.
- Visibility scope ("can SEE") = which records you are allowed to look at: own, team, or all.

So a role is not a single on/off switch. Each Euphoria role = (a set of action permissions)
plus (a record-visibility scope). An employee may be allowed to CREATE an invoice
(capability) but only SEE the invoices they made themselves (scope = own). I want to build
the scope as an enum `own | team | all` from day one, even though I only have one shop now,
so that supporting multiple branches later is just a config change and not a database
migration.

Deny by default: a new user starts with the least access (employee scope) until I promote
them. This is how Holoo works (every permission starts as a red X you have to turn green),
and it matches the least-privilege idea every accounting app talks about.

---

## 1. The four roles and their Persian UI labels

| Code (`app_user.role`) | Persian UI label | Transliteration | CRM / accounting equivalent | One-line definition |
|---|---|---|---|---|
| `developer_admin` | `مدیر سیستم` | Modir-e Sistem | Super Admin / System Administrator | Technical god-mode, held by me as the builder. System internals, DB, Moadian credentials, user/role config, impersonation for support. |
| `owner` | `مدیر` | Modir | Admin / Business Owner / سوپروایزر | Everything about the business: all sales, all money, all reports, sets targets, voids, period lock. Does NOT touch DB, code, or Moadian API keys. |
| `accountant` | `حسابدار` | Hesabdar | Finance / bookkeeping role | Full view of money, records payments and reconciles, but cannot hard-delete financial records or change settings. The books, not the system. |
| `employee` | `صندوق‌دار` | Sandoughdar (front desk / فروشنده) | Sales Rep / فقط فاکتور | POS only: create invoice and receipt, see own daily target vs actual, see own customers. No reports, no cost, no cheque ledger. |

Notes:
- The split I care about most, and the one small apps get wrong, is `developer_admin` vs
  `owner`. HubSpot and Salesforce both warn against giving a non-technical business user
  true Super Admin. So I keep DB, code, and Moadian config only in `developer_admin`. That
  way the shop owner cannot accidentally break the tax submission or the database.
- `صندوق‌دار` (cashier) is the normal front-desk label in Iranian tile software (Holoo's
  ceramic edition shows "مدیر / حسابدار / صندوق‌دار"). If you want the sales-attribution
  flavor instead, `فروشنده` (Forooshandeh) is another label for the same role. Pick one for
  the UI and keep the code value `employee`.
- Labels worth reserving for later: `انباردار` (warehouse keeper, counts stock not money)
  and `فقط خواندنی` (read-only, for an owner's partner who only watches). The live SQL enum
  already has `warehouse`, so I can map it to `انباردار` if I keep it.

---

## 2. PERMISSION MATRIX (the main thing this doc is for)

For each major area, allow or deny per role. Scope codes: `A` = all records, `O` = owned
only (records where `salesperson_id` or the creator is this user). "view" alone means
read-only.

| Area / Action | developer-admin (مدیر سیستم) | owner (مدیر) | accountant (حسابدار) | employee (صندوق‌دار) |
|---|:--:|:--:|:--:|:--:|
| **SALES / INVOICE** | | | | |
| Create invoice / sale | allow (A) | allow (A) | allow (A) | allow (O) |
| Edit invoice (before finalize) | allow (A) | allow (A) | allow (A) | allow (O) |
| Edit / void finalized invoice | allow | allow | void only, logged | deny |
| Hard-delete invoice | allow | allow | **deny** | **deny** |
| View invoices | A | A | A | **O** |
| Record receipt / payment | allow | allow | allow | allow (on own sale) |
| Apply discount | allow (any) | allow (any) | allow (any) | allow up to `max_discount_pct` |
| Create delivery note (حواله) | allow | allow | view | allow (on own sale) |
| **PRODUCTS + PRICES** | | | | |
| Add / edit product | allow | allow | deny | **deny** |
| View selling price | allow | allow | allow | allow |
| **View cost price / margin / profit** | allow | allow | allow | **deny** |
| Edit price tiers (نقدی/چکی/همکار/عمده) | allow | allow | deny | apply only, not edit |
| Adjust stock / inventory | allow | allow | qty view | deny (or pick only) |
| **CUSTOMERS** | | | | |
| Add / edit customer | allow | allow | allow | allow (own) |
| View customer ledger / balance | A | A | A | **O** |
| Delete customer | allow | allow | deny | deny |
| Birthday messaging | allow | allow | deny | optional |
| **SUPPLIERS + CHEQUES** | | | | |
| Supplier payables ledger | allow | allow | allow (view + record) | **deny** |
| Cheque board (in + out) | allow | allow | **allow (full, this is the job)** | **deny** |
| Pay / settle supplier | allow | allow | allow (record) | deny |
| **REPORTS + PROFIT** | | | | |
| Owner reports (profit, sales charts, brand sales, top customers) | allow | allow | allow | **deny** |
| AR / AP aging reports | allow | allow | allow | deny |
| VAT / Moadian reconciliation report | allow | allow | allow | deny |
| Export data (CSV/Excel) | allow | allow | **allow (needs it for filing)** | **deny** |
| All-employee target leaderboard | allow | allow | view | **deny** |
| View own target / progress | allow | allow | n/a | **allow (O)** |
| **USERS** | | | | |
| Manage users / roles | allow | **limited** (cannot edit dev-admin) | deny | deny |
| View audit log | allow | allow | view (cannot clear) | deny |
| Impersonate ("acting as") | allow | deny | deny | deny |
| **SETTINGS / TARGETS** | | | | |
| Set employee sales targets | allow | allow | deny | deny |
| Period lock / close the books | allow | allow | deny | deny |
| Daily cash close (بستن صندوق) | allow | allow (review) | allow | allow (own drawer) |
| **System settings, tax rates, Moadian API credentials, DB** | **allow (only)** | **deny** | deny | deny |

The two rows that small apps get wrong and that matter most for my shop:
1. **An employee cannot see product cost, margin, or profit** (I strip those fields on the
   server, not just hide them in the UI).
2. **Only developer-admin touches Moadian, system config, or the DB.**

How I want to build it (I am not building a Salesforce engine): a `role` enum on the user,
plus a small set of permission booleans/ints on `app_user` (or a `role_permission` table) so
the owner can fine-tune without me changing code, like the granular grid in Hesabfa and
Sepidar. Flags I have in mind: `can_see_cost`, `can_void`, `max_discount_pct`,
`can_close_drawer`, `can_view_audit`, `see_only_own_documents`, `allowed_locations`. I
enforce all of it with one server-side helper `can(user, action, resource)` plus an
ownership check (`resource.salesperson_id === user.id`) for the employee scope. That is the
Salesforce "two checks" model (capability plus sharing) squeezed into one function.

---

## 3. Next features to build, in order (6 to 10)

For each: what it is, the one reason why, and how hard it is. The P0 items have to come
first because nothing else works without them.

**P0 - foundations (nothing above works without these)**

1. **Login + session + middleware (real enforcement).** Why: the schema has users and roles,
   but the running app has no auth at all, no login wall, no session, no middleware. So
   right now "access control" is only a SQL comment, not something the app enforces. How
   hard: medium. I will roll local auth (argon2/bcrypt, as the schema already notes), a
   session cookie, and a route middleware that redirects anonymous users to login and gates
   each section by role.

2. **Expand the role model and add permission flags.** Why: the live enum is
   `owner/clerk/warehouse`, but I want `developer_admin / owner / accountant / employee`. I
   need to add `accountant` (`حسابدار`) and `developer_admin`, and I should not hardcode
   behavior to role strings alone. How hard: easy to medium. Widen the `app_user.role` CHECK
   and add the permission columns from section 2.

3. **Stamp `actor_id` on every write, automatically.** Why: `invoice.salespersonId` and the
   `audit_log` table already exist, but with no session every row is anonymous. I cannot
   measure a clerk's sales or trust the audit trail without real attribution. How hard:
   medium. Wire `currentUser()` into every server action (invoice, void, price edit, stock
   adjust, payment).

**P1 - the features I actually asked for**

4. **Per-employee daily and monthly sales target plus a scoreboard.** Why: this is my
   headline new feature, and a real motivator that none of the Iranian competitors I looked
   at do well for a small shop. The employee sees their own progress bar, the owner sees the
   leaderboard. How hard: medium. Add `employee_target (user_id, period_type day|week|month,
   period_start, target_rial, optional target_sqm)`. Attainment = `(actual / target) * 100`,
   computed from the invoices already filtered by `salesperson_id` and date. I can reuse my
   brand-sales and top-customer chart code with employee as the grouping dimension. The
   employee dashboard shows only their own number, the owner dashboard shows everyone.

5. **Daily cash close / drawer reconciliation (بستن صندوق روزانه, X/Z report).** Why: this
   is the biggest operational trust hole. Every Iranian POS (Holoo, Mahak, Sepidar) and
   every global POS has a shift close where the cashier counts the drawer, the system shows
   expected vs counted by tender, logs the difference (کسری/اضافه صندوق), and locks the day.
   It ties straight into #4 (the close screen shows each employee's sales vs target). How
   hard: medium. Add `cash_session (opened_by, opened_at, opening_float, closed_by,
   closed_at, counted_cash, expected_cash, variance, status)`, broken down by
   cash/card(کارتخوان)/cheque/transfer(کارت به کارت). Reopening needs the owner and is
   logged.

6. **Turn on the audit log (writer plus viewer).** Why: the `audit_log` table exists but
   nothing writes to it or reads from it. For a multi-user cash-handling shop, and for Iran
   e-invoicing, this is basic (QuickBooks Audit Log, Hesabfa لاگ کاربران, Holoo گزارش
   وقایع). How hard: easy to medium. Auto-write (append-only) on sensitive actions
   (`invoice_void`, `price_change`, `stock_adjust`, `discount_override`, `target_edit`,
   `drawer_close`, `login`) with the user, a Jalali timestamp, and before/after JSON. Then
   build an owner/hesabdar-only filterable viewer ("show me everything user X did on date
   Y").

7. **Hide cost and margin fields from the employee.** Why: an employee has to see the
   selling price to write an invoice, but must never learn my supplier markup. This is a
   normal field-level rule (Zoho hides cost fields from non-finance profiles). How hard: easy
   once the flags from #2 exist. Strip `cost_rial`, `landed_cost_rial`, and margin from the
   product and line responses on the server when `role === employee` (or `can_see_cost ===
   false`).

8. **Staff commission (پورسانت), separate from installer commission.** Why: it goes
   naturally with targets. Holoo and Mahak ship tiered salesman commission (پورسانت پلکانی),
   and my existing `installer_commission` is for outside referrers, not staff. How hard:
   medium. Add a `staff_commission` accrual keyed to `salesperson_id` (flat %, or tiered by
   target attainment, or per product/category like Hesabfa), with a monthly settlement view.
   I will ship targets first and design the schema so the % plugs in later.

**P1/P2 - cheap, high-value accountant and control add-ons**

9. **Period lock / close the books, AR/AP aging, and VAT-Moadian reconciliation.** Why:
   these are the three things any real hesabdar expects (QuickBooks "Close the Books", Xero
   "Lock Dates", AR/AP aging bucketed by Jalali days overdue, and matching the books to what
   Moadian accepted vs rejected so they can resubmit). How hard: lock is easy (a date plus a
   guard). Aging is easy (bucket the existing balances). Moadian reconciliation is medium (I
   already store the submission status). Use void or a credit note (برگشت از فروش) instead of
   delete, so the audit and the Moadian trail stay intact.

10. **Discount/void approval gates plus "copy access from existing user."** Why: an employee
    discounting past `max_discount_pct`, or voiding a posted invoice, should need approval
    from the owner or hesabdar (same idea as my dye-lot guard). And Dasht's "کپی سطوح
    دسترسی" lets a new shift cashier inherit an existing cashier's rights in seconds. How
    hard: easy once #2 and #6 exist (gate plus log the override, then clone the permission
    row).

---

## 4. Do this first

Ship the three P0 foundations in order: (1) real auth + session + middleware, (2) add
`accountant` and `developer_admin` to the role model with the permission booleans from
section 2, (3) stamp `actor_id` on every write. These three unlock everything else, and
they turn the existing-but-dormant `app_user` / `salesperson_id` / `audit_log` schema into
something the app actually enforces. After that I build the daily cash close (#5) and the
audit-log writer plus viewer (#6), because those are the owner's two biggest trust gaps,
then the per-employee target scoreboard (#4) as the motivation and differentiator layer.
Cost hiding (#7) and the discount/void gates (#10) are almost free once the permission flags
exist. I will keep the four roles as fixed presets but back them with a granular flag set so
the owner can fine-tune, and default every new user to least privilege (employee scope).

---

## 5. Schema changes this implies

- `app_user.role` CHECK: replace `('owner','clerk','warehouse')` with
  `('developer_admin','owner','accountant','employee')` (keep `warehouse` only if I build the
  anbardar role).
- New permission columns on `app_user`, or a `role_permission` table: `can_see_cost`,
  `can_void`, `max_discount_pct`, `can_close_drawer`, `can_view_audit`,
  `see_only_own_documents`, `allowed_locations`, `visibility_scope (own|team|all)`.
- New `employee_target (user_id, period_type, period_start, target_rial, target_sqm)`.
- New `staff_commission` accrual keyed to `salesperson_id` (separate from
  `installer_commission`).
- New `cash_session` (open/close, opening_float, counted vs expected by tender, variance,
  status, lock).
- Turn on the existing `audit_log` (app-side writer plus owner/hesabdar viewer), and extend
  its action vocabulary with `discount_override`, `target_edit`, `drawer_close`,
  `invoice_void`, `price_change`, `login`.
- Define `app_user` and `audit_log` in the live Drizzle schema (`app/db/schema.ts`). Today
  only `invoice.salespersonId` references `appUser.id`, but the `appUser` and `auditLog`
  tables themselves are not yet ported from `SCHEMA.sql` into Drizzle.

Relevant files: `SCHEMA.sql` (app_user lines 61-71, installer_commission 450-462),
`app/db/schema.ts` (live Drizzle schema, 283 lines, `salespersonId` FK at line 188, no
appUser/auditLog tables yet), `BUILD-SPEC.md` (auth note, owner-only margin chip),
`02-global-tile-crm.md` (user-roles and audit-trail must-haves, daily-sales-by-tender box).
There is no `middleware.ts`, no `lib/auth`, and no login route today, so this is a
green-field auth build, not a retrofit.
