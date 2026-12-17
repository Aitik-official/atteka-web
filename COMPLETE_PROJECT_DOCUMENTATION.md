# Ateka Logistics ERP — Complete Project Documentation

**Document type:** Business, functional, UX, and technical reference  
**Project folder:** `client-a-replica`  
**Generated for:** Client presentation, onboarding, and product walkthrough  
**Scope:** Verified against the current codebase (Next.js App Router, MongoDB/Mongoose, JWT RBAC). Incomplete or simulated features are labelled explicitly.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [User Roles & Access Management](#2-user-roles--access-management)
3. [Complete Website Navigation Flow](#3-complete-website-navigation-flow)
4. [Detailed Module Documentation](#4-detailed-module-documentation)
5. [End-to-End Business Workflows](#5-end-to-end-business-workflows)
6. [Database & Information Flow](#6-database--information-flow)
7. [API & Third-Party Integrations](#7-api--third-party-integrations)
8. [Dashboard Explanation](#8-dashboard-explanation)
9. [Realistic User Scenarios](#9-realistic-user-scenarios)
10. [Client Presentation & Demonstration Guide](#10-client-presentation--demonstration-guide)
11. [Missing Features & Project Limitations](#11-missing-features--project-limitations)
12. [Technical Architecture](#12-technical-architecture)
13. [Glossary & Terminology](#13-glossary--terminology)
14. [Final Verification Notes](#14-final-verification-notes)

---

## 1. Project Overview

### 1.1 Project name

**Ateka Logistics ERP** (also branded **Ateka Road Carrier** for the second business line).  
Codebase package name: `client-a-replica`.

### 1.2 Category and industry

Enterprise **Transport Management System (TMS) / Logistics ERP** for road freight and logistics companies operating in India (GST, SAC codes, bank instruments, e-invoice concepts).

### 1.3 Business problem it solves

Logistics companies need one system to:

- Book consignments (CNs / dockets).
- Plan trips and pickups/deliveries (Trip Sheets / PDCs).
- Bill customers and pay vendors.
- Collect money (Money Receipts) and record expenses (vouchers).
- Track cash/bank movements and print statutory-looking documents.
- Correct mistakes through controlled “Exceptional” overrides.
- Report operational and accounting performance by branch and party.

Without such a platform, teams rely on spreadsheets, disconnected booking tools, and manual bank reconciliation—leading to revenue leakage, slow collections, and weak audit trail.

### 1.4 Purpose of the website

This application is a **web-based ERP replica** of the client’s reference WebCoreVision-style TMS. It provides a role-gated dashboard shell with modules for Operations, Finance, CRM, Fleet, Tracking, Exceptional corrections, Reports, and Admin masters.

### 1.5 Target audience

| Audience | How they use the product |
|----------|--------------------------|
| Branch operations staff | Book CNs, prepare trips/PDCs, print documents |
| Accounts / finance staff | Bills, MRs, vouchers, cash/bank, cheques |
| Fleet / trip desk | Company advances, trip settlement, fuel |
| Sales / CRM | Leads, visits, quotations, customer masters |
| Managers / admins | Masters, exceptional edits, reports, APIs hub |
| Client stakeholders (demo) | Evaluate workflow parity and product roadmap |

### 1.6 Types of users (roles)

Application roles (JWT session): **ADMIN**, **MANAGER**, **OPERATOR**, **ACCOUNTS**, **GUEST**.  
Demo / seed identities include `ADMIN01`, `AL002` / `DEMO01` (operator), `MGR01`, `ACC01`, `GUEST01` (see `src/lib/rbacPolicy.ts`).

### 1.7 Core business objectives

1. Capture freight bookings end-to-end (CN → trip → delivery evidence).
2. Convert completed freight into customer bills and collections.
3. Pay vendors / trip advances and settle company vehicles.
4. Maintain a cash & bank book from real money movements.
5. Support dual stationery series: **ALC (Logistics)** and **ARC (Road Carrier)**.
6. Provide exceptional corrections without breaking audit narrative.
7. Surface operational and financial reports for management.

### 1.8 Major capabilities

- CN / docket booking and listing  
- Trip sheets, pickup PDC, delivery PDC  
- Customer billing + print formats (including ARC bill layout)  
- Money receipts (with rebate flow) and credit notes  
- Finance vouchers (debit/credit/contra/journal/vendor)  
- Cash & Bank Transaction Statement  
- Company advance + trip settlement  
- Exceptional ops/finance corrections  
- Reports (operations, finance O/S, ledgers, final accounts UI)  
- Masters (customers, vendors, vehicles, dockets, branches, etc.)  
- Simulated GST IRN and IndusInd H2H adapters; Cloudinary/local file upload  

### 1.9 Value proposition

**One browser ERP** that mirrors how Ateka’s logistics desk actually works: book → move → bill → collect → pay → report—with branch context, dual ALC/ARC document numbers, and print-ready formats for customer and management use.

### 1.10 How it helps customers

- Reduces dependency on the legacy ASP.NET-style screens by offering a modern Next.js shell.  
- Makes workflows demonstrable to clients module-by-module.  
- Persists core domain data in MongoDB (with memory fallbacks when Mongo is unavailable).  
- Separates **working durable flows** from **UI/demo/simulated** areas so roadmap discussions stay honest.

---

## 2. User Roles & Access Management

### 2.1 How users access the platform

1. Open `/login`.  
2. Enter User ID + password.  
3. API `POST /api/auth/login` issues JWT cookie `wcv_auth_session`.  
4. User lands on `/dashboard` (role-filtered sidebar + hub cards).  
5. Logout via `POST /api/auth/logout`.  

**Registration / forgot-password / reset:** Not implemented as self-service product flows in this replica (users are seeded / admin-provisioned). Treat as **Not Working / Not Built** for client demos.

Policy source: `src/lib/rbacPolicy.ts`, guards: `src/lib/rbac.ts`, UI: `src/components/rbac/RbacProvider.tsx`.

### 2.2 Role summaries

| Role | Purpose | Typical modules | Restricted |
|------|---------|-----------------|------------|
| **ADMIN** | Full system control | All modules including Admin write | None (permission `*`) |
| **MANAGER** | Branch/ops leadership | Ops, Finance, CRM, Fleet, Tracking, Exceptional, Reports, Masters write; Admin read | Admin write |
| **OPERATOR** | Day-to-day booking & finance entry | Ops write, Finance write, CRM/Fleet/Tracking/Reports/Masters read | Exceptional write, Admin |
| **ACCOUNTS** | Billing, vouchers, exceptional finance | Finance write, Exceptional write, Ops/CRM/Fleet/Tracking/Reports/Masters read | Ops write, Admin, Masters write |
| **GUEST** | Read-only tour | Ops/Finance/CRM/Fleet/Tracking/Reports/Masters read | All write permissions |

### 2.3 Role–permission matrix

| Permission | ADMIN | MANAGER | OPERATOR | ACCOUNTS | GUEST |
|------------|:-----:|:-------:|:--------:|:--------:|:-----:|
| operations.read/write | ✓/✓ | ✓/✓ | ✓/✓ | ✓/— | ✓/— |
| finance.read/write | ✓/✓ | ✓/✓ | ✓/✓ | ✓/✓ | ✓/— |
| crm.read/write | ✓/✓ | ✓/✓ | ✓/✓ | ✓/— | ✓/— |
| fleet.read/write | ✓/✓ | ✓/✓ | ✓/✓ | ✓/— | ✓/— |
| tracking.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| exceptional.read/write | ✓/✓ | ✓/✓ | —/— | ✓/✓ | —/— |
| reports.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| admin.read/write | ✓/✓ | ✓/— | —/— | —/— | —/— |
| masters.read/write | ✓/✓ | ✓/✓ | ✓/— | ✓/— | ✓/— |

Dashboard path rules map `/dashboard/{module}` prefixes to these permissions (`DASHBOARD_RULES` in `rbacPolicy.ts`).

### 2.4 How roles interact

```mermaid
flowchart LR
  OP[OPERATOR] -->|Books CN / Trip| DATA[(Mongo domain data)]
  AC[ACCOUNTS] -->|Bills / MR / Vouchers| DATA
  MG[MANAGER] -->|Approves exceptional edits| DATA
  AD[ADMIN] -->|Masters & APIs| DATA
  GU[GUEST] -->|Views reports/lists| DATA
```

---

## 3. Complete Website Navigation Flow

### 3.1 Site map (actual structure)

```
Website
├── /login                          Authentication
├── /dashboard                      Home hub
├── /dashboard/profile              Employee profile
├── /dashboard/access-denied        RBAC denial page
│
├── Operations
│   ├── /dashboard/operations
│   ├── /freight-booking
│   ├── /cn-operations (+ edit-cns, view-print-cn)
│   ├── /new-cn
│   ├── /dockets
│   ├── /tracking                   (ops live tracking shortcut)
│   ├── /tripsheets
│   │   ├── prepare (+ prepare/new)
│   │   ├── prepare-pickup-pdc
│   │   ├── prepare-delivery-pdc
│   │   └── update-delivery-pdc
│   └── /view-print (+ delivery-pdc, pickup-pdc)
│
├── Finance
│   ├── /dashboard/finance
│   ├── vendor-billing (+ PDC advance/balance single/multiple, tripsheet pay, finalization)
│   ├── customer-billing (+ completion-financial, transport-bill, other-bill, view-print-bills, customer-invoice, download-multiple-pods)
│   ├── e-invoice (+ auth token, generate-irn, cancel-irn, credit-note-irn)
│   ├── mr-entry (+ bill MR, rebate MR, paid-topay, view-print, credit notes)
│   ├── vouchers (+ debit/credit/contra/journal/vendor invoice-payment/debit-note/GSTR2B/views/cancels)
│   ├── cheque-management (+ on-account receipt/deposit, assign book)
│   ├── cash-bank-statement (+ view-print-cbs, online payment report/reprocess, api-bank-statement)
│   ├── print-dot-matrix (+ pdc freight memo, vouchers, debit advice, docket print)
│   ├── bank-payment
│   └── bank-statement
│
├── CRM
│   ├── /dashboard/crm
│   ├── lead-details, visit-details, activity
│   └── masters/customers, masters/customer-gst
│
├── Fleet
│   ├── /dashboard/fleet
│   ├── trip-management (+ company-advance, trip-settlement, view-print settlement/advance, voucher-payment)
│   └── fuel-toll (+ bpcl-sale-transaction)
│
├── Tracking
│   ├── /dashboard/tracking
│   ├── documents (+ cn-tracking, new-cn-tracking, track-documents)
│   └── party
│
├── Exceptional
│   ├── /dashboard/exceptional
│   ├── operation (+ 9 correction screens)
│   ├── finance (+ advance payable branch, bill remark/address; many cards unavailable)
│   ├── brs
│   └── vehicle
│
├── Reports
│   ├── operations / finance / accounts / purchase / erp-tracking / final-accounts / company-vehicles
│   └── (many child registers & ledgers — see module catalog)
│
└── Admin
    ├── /dashboard/admin
    ├── company-structure, business-partners, operations, finance-accounts, apis
    └── masters/docket-numbers (+ other masters via hubs)
```

Full searchable catalogue: `src/lib/moduleCatalog.ts` (`MODULE_SEARCH_CATALOG`).  
Sidebar groups: `src/components/layout/Sidebar.tsx`.

### 3.2 Where the user starts / after login

1. Unauthenticated users hitting protected routes are redirected to `/login` (middleware checks cookie presence).  
2. After login → `/dashboard`.  
3. Sidebar expands the group matching the current path.  
4. Global header search uses `searchModules()` with RBAC filters.  
5. Form submits typically call `/api/...`, show toast (`toastBus`), then stay on page, return to list, or open print/success modal depending on module.

### 3.3 Dual business lines (ALC / ARC)

`src/lib/businessLines.ts` defines:

| Line | Short | Example prefixes |
|------|-------|------------------|
| Ateka Logistics | ALC | `ALC126` dockets, `BLALC` bills, `MRALC` MRs, `DSALC` trips |
| Ateka Road Carrier | ARC | `ARC126`, `BLARC`, `MRARC`, `DSARC` |

Debit vouchers use `DV` + series (e.g. `DVARC126…`) via `vouchersEngine.nextDebitVoucherNumber`.

---

## 4. Detailed Module Documentation

> Convention for **Module Completion Status**: Fully Functional | Partially Functional | UI Only | Mock Data | Backend Not Implemented | External Integration Required | Not Working | Unable to Verify.

---

### 4.1 Authentication

**A. Overview**  
Login gate for the ERP. Exists to protect commercial data and enforce RBAC.

**B. Navigation**  
`/login` → success → `/dashboard`.

**C. Flow**  
Enter credentials → `POST /api/auth/login` → JWT cookie → dashboard. Failures return 401 with toast/error.

**D–F.** Fields: User ID, Password. Validation: required + bcrypt verify. Session fields include `userId`, `name`, `role`, `branchCode`, `financialYear`.

**J. Status:** **Fully Functional** for login/logout/session; **Not Built** for register/forgot password.

---

### 4.2 Dashboard Home (`/dashboard`)

**A.** Landing hub with module tiles filtered by role (`page.tsx` under dashboard).  
**J.** **Partially Functional** — navigation hub; statistics depth varies by role and data availability.

---

### 4.3 Operations

#### 4.3.1 Operations Hub — `/dashboard/operations`

Cards into freight booking, CN ops, tripsheets, view/print. **Status:** Fully Functional as navigation hub.

#### 4.3.2 New CN Booking — `/dashboard/operations/new-cn` (C010)

**A.** Create consignment/docket for a billing party.  
**C. Flow:** Open form → select customer/route/vehicle/weights/freight → submit → `POST /api/consignments` → CN stored (`Consignment`) with ALC/ARC series when configured.  
**G.** Entity: `Consignment`. Links later to TripSheet, Billing, Tracking.  
**J.** **Fully Functional** (Mongo + memory fallback patterns). Evidence: `src/app/api/consignments/route.ts`, `src/models/Consignment.ts`.

#### 4.3.3 CN Operations / Edit / View-Print

Routes under `/dashboard/operations/cn-operations/*`.  
APIs: `/api/operations/edit-cns`, `/api/operations/view-print-cn`.  
**J.** **Partially Functional** — list/edit/print present; completeness depends on seeded CN data.

#### 4.3.4 TripSheet Operations

| Screen | Route | Purpose | Status |
|--------|-------|---------|--------|
| Hub | `/operations/tripsheets` | Entry | Fully Functional (nav) |
| Prepare Loading Slip | `.../prepare` | Select trips to prepare | Partially Functional |
| Prepare Trip Sheet / New | `.../prepare/new` | Create trip with dockets, vendor ARC001 rules, vehicle/driver | Fully / Partially Functional |
| Pickup PDC | `.../prepare-pickup-pdc` | Pickup challan | Partially Functional |
| Delivery PDC | `.../prepare-delivery-pdc` | Delivery challan | Partially Functional |
| Update Delivery PDC | `.../update-delivery-pdc` | Close/update | Partially Functional |
| View/Print PDCs | `/operations/view-print/*` | Print | Partially Functional |

Engine: `operationsPdcEngine.ts`, API `tripsheets`, `operations/prepare-*`.  
Model: `TripSheet` (`sheetKind`: THC | PICKUP_PDC | DELIVERY_PDC | TRIP).

#### 4.3.5 Dockets / Freight Booking / Ops Tracking

- `/operations/dockets` — consignments list.  
- `/operations/freight-booking` — booking hub/entry.  
- `/operations/tracking` — ops tracking shortcut.  
**J.** Mix of **Fully/Partially Functional** depending on endpoint persistence.

---

### 4.4 Finance — Customer Billing (C194)

#### Transport Bill — `/dashboard/finance/customer-billing/transport-bill`

**A.** Generate customer freight bills from completed/billable dockets.  
**C.** Select criteria → choose dockets → generate → `CustomerBill` created → ledger posting via `postBillLedger` (`booksEngine`).  
**G.** Affects Reports (bills generated), MR allocation, print.  
**J.** **Fully / Partially Functional** — durable billing path exists (`customerBillingMrEngine`, `/api/billing`).

#### View / Print Bills

Print uses `billPrintFormats.ts` (Ateka + Road Carrier formats). Remark/address/GST from bill record (updated by Exceptional remark screen).  
**J.** **Fully Functional** for print generation when bills exist.

#### Other Bill / Customer Invoice / Completion Financial / POD Download

Child routes under customer-billing with dedicated APIs (`other-bill`, `customer-invoice`, `completion-financial`, `download-multiple-pods`).  
**J.** **Partially Functional** — UI + APIs present; some paths may seed demo rows.

---

### 4.5 Finance — MR Entry (C202)

#### Generate Bill MR With Rebate — `.../generate-bill-mr-rebate`

**A.** Collect against bills with rebate/TDS/payment mode (Cash/Cheque/NEFT/DD/…).  
**C.** Filter bills → allocate → payment details (deposited account) → submit → `MoneyReceipt` + `postMoneyReceiptLedger` → bills marked PAID.  
**Print:** `mrPrintFormats.ts`.  
**J.** **Fully Functional** for core create/print/ledger hook (verified in recent work).

#### Bill MR / Paid-Topay MR / View Print / Credit Notes

Sibling routes + APIs under `/api/finance/*` and `/api/mr`.  
**J.** **Partially Functional** overall; Paid-Topay posts cash MR ledger.

---

### 4.6 Finance — Vouchers (C208)

#### Debit Voucher — `/dashboard/finance/vouchers/debit-voucher`

**A.** Record payments (expense) with GST%/TDS and cash/bank mode.  
**B.** Hub → Debit Voucher → filter list → Add New.  
**C. Flow:**  
1. Filter by date/type/number.  
2. Add New.  
3. Fill location, Paid To (master dropdown + Other), sync voucher/document dates.  
4. Browse accounts (groups ALL/ASSET/EXPENSES/INCOME/LIABILITIES).  
5. Tax/TDS/payment details.  
6. Submit → `POST /api/finance/debit-voucher` → number `DV`+`ALC126`/`ARC126`+seq.  
7. Success modal (copyable voucher no., Yes/No copy entry).  
8. Appears on Cash & Bank Statement for matching cash/bank book.  

**J.** **Fully Functional** for create/list/cancel/ledger/CBS inclusion (as of current code).

#### Credit / Contra / Journal / Vendor Invoice & Payment / Debit Note / GSTR2B / Views

Parallel pages under vouchers with engines in `vouchersEngine.ts`.  
**J.** **Partially Functional** — CRUD/list patterns exist; some seed/demo data; GSTR2B booking is replica logic.

---

### 4.7 Finance — Cash & Bank Statement (C223)

**A.** Cash/bank book for CASH, HDFC, INDUSIND, DCB.  
**C.** Select branch + account + dates → View → rows with Opening, transactions, Closing.  
**Include (verified in `booksEngine.buildCashBankStatement`):**  
Money Receipts (in), Debit Vouchers (out), Credit Vouchers (in), Vendor Payments (out), Contra, Company Advances (non-fuel), orphan ledger cash/bank lines.  
**Exclude:** Bills, CNs, vendor invoices, journals, cancelled vouchers, fuel/BPCL advances.  
**J.** **Fully Functional** for aggregation rules; accuracy depends on source documents having correct cash/bank account & mode.

---

### 4.8 Finance — Vendor Billing (C181)

PDC freight/advance/balance (single & multiple), tripsheet advance/balance, vendor bill finalization.  
APIs under `/api/finance/pdc-*`, `tripsheet-*`, `vendor-bill-finalization`.  
Engine: `vendorBillingEngine.ts`.  
**J.** **Partially Functional** — Mongo writes for several payment paths; UI may still show demo assists.

---

### 4.9 Finance — E-Invoice (C655)

Authentication token, Generate IRN, Cancel IRN, Credit Note IRN.  
Service: `src/services/gstService.ts` → **MockGstService**.  
Env gate: `GST_IRP_MODE` (`off` / sandbox / live). Live NIC HTTP client **not present**.  
**J.** **External Integration Required** / **Mock Data** for government IRP; UI **Partially Functional**.

---

### 4.10 Finance — Cheque, Bank Payment, Dot-Matrix Print

| Area | Routes | Status |
|------|--------|--------|
| Cheque Management | `/finance/cheque-management/*` | Partially Functional (`bankChequeEngine`, FinanceCheque, ChequeBook) |
| IndusInd H2H | `/finance/bank-payment` | **Mock Data** (`MockIndusIndBankService`) |
| Bank Statement | `/finance/bank-statement` | Partially Functional / import UI |
| Dot-matrix print | `/finance/print-dot-matrix/*` | Partially Functional (`printEngine`, PrintJob) |

---

### 4.11 Fleet — Trip Management (C749)

#### Company Advance Payment

Search trips → entry screen → voucher lines (Diesel/Toll/…) → `CompanyAdvancePayment` → optional bank payment stub.  
**J.** **Fully / Partially Functional**.

#### Trip Settlement

1. Filter open tripsheets.  
2. Settle → header (readonly) + Company Advance table + expense fields.  
3. Submit → `TripSettlement` + tripsheet `COMPLETED`.  
Engine: `tripSettlementEngine.ts`.  
**J.** **Fully Functional** for pending list → detail → finalize path.

#### View Print Settlement / Advance / Voucher Payment / Fuel-Toll BPCL

**J.** Settlement/advance print **Partially Functional**; BPCL **Partially Functional** with local model `BpclSaleTransaction` (external SmartFleet feed not verified as live).

---

### 4.12 CRM

| Screen | Route | Status |
|--------|-------|--------|
| CRM Hub | `/dashboard/crm` | Nav Fully Functional |
| Lead Details | `/crm/lead-details` | Partially Functional / Unable to Verify depth |
| Visit Details | `/crm/visit-details` | Partially Functional (`CrmVisit`) |
| Activity | `/crm/activity` | Partially Functional |
| Customer Master | `/masters/customers` | Fully / Partially Functional |
| Customer GST | `/masters/customer-gst` | Fully / Partially Functional |

---

### 4.13 Tracking

CN tracking, New CN tracking, Track Documents (CN/TC/THC/PDC), Track Customer/Vendor.  
API: `/api/tracking/cn`.  
**J.** **Partially Functional** — UI + API; live GPS/third-party tracking **Unable to Verify / Not Built**.

---

### 4.14 Exceptional

#### Operation (C117) — **9 working screens**

Reassign next location, Cancel delivery PDC, Edit THC vendor/date/vehicle, Change route, Edit billing party, Edit manual document number, Edit PDC vendor/date/vehicle, Edit billing party/branch/PO, Edit from & to location.  
Engine: `exceptionalOpsEngine.ts`, API `/api/exceptional/operation`.  
**J.** **Fully / Partially Functional** per slug.

#### Finance (C132)

| Working dedicated screens | Unavailable cards (UI notice only) |
|---------------------------|------------------------------------|
| Edit PDC Advance Payable Branch | Edit PDC Balance Payable Branch |
| Edit Bill Remark and Bill Address | Cancel PDC Advance (single/multiple) |
| (plus redirects to ops/billing/cheque/voucher hubs) | Edit Bill Collection Branch, Bill Amount, Bill Date, MR Bank, Voucher Date/Amount/Narration/Account Head, PDC Non-Financial→Financial, Dedicated Bill Amount |

**Edit Bill Remark & Address flow:** Enter bill no → header table → edit remark/address/GSTIN/destination/city/pin → GST picker (`…`) → Submit updates `CustomerBill` for print.  
**J.** Dedicated screens **Fully Functional**; many hub tiles **UI Only / Backend Not Implemented**.

#### BRS / Company Vehicle Exceptional

**J.** **Partially Functional / Unable to Verify** depth without dedicated deep audit of every child page.

---

### 4.15 Reports

Large surface under `/dashboard/reports/**` with many `/api/reports/*` routes (registers, O/S ageing, ledgers, trial balance, P&L, balance sheet variants).  

| Subgroup | Examples | Status note |
|----------|----------|-------------|
| Operations | CN register, delivery, booking summary, PDC, POD, DSR | Partially Functional |
| Finance | Unbilled, bills generated, submitted O/S*, MR collection | Partially Functional; some historically fabricated |
| Accounts | GL, subsidiary, customer ledger, branch P&L, CBS alias | Partially Functional; CBS uses real aggregation |
| Final Accounts | Trial balance, P&L, balance sheet, “new” variants | Partially Functional / Mock Data risk |
| Purchase / ERP Tracking / Company Vehicles | Hub pages | Partially Functional / UI navigation |

Evidence of dual demo/durable patterns: `PROJECT_FUNCTIONAL_GAP_ANALYSIS.md`.

---

### 4.16 Admin & Masters

Company structure, business partners, operations admin, finance-accounts admin, APIs hub, docket number master, vehicles, vendors, branches, routes, FTL types, SAC codes, employees.  
**J.** Masters CRUD generally **Fully / Partially Functional** via `/api/customers|vendors|vehicles|branches|...`. Admin “APIs” page is configuration/docs style — **Unable to Verify** as live connector console.

---

### 4.17 Module catalogue quick reference

All searchable modules (label → route) live in `MODULE_SEARCH_CATALOG` (`src/lib/moduleCatalog.ts`). Treat that file as the authoritative inventory of named screens for demos.

---

## 5. End-to-End Business Workflows

### 5.1 Freight to cash (customer)

```mermaid
flowchart TD
  A[Login OPERATOR/ACCOUNTS] --> B[New CN Booking]
  B --> C[Prepare Trip Sheet / PDC]
  C --> D[Delivery / POD evidence]
  D --> E[Completion Financial / Transport Bill]
  E --> F[CustomerBill + Bill Ledger]
  F --> G[Generate Bill MR]
  G --> H[MoneyReceipt + Cash/Bank Ledger]
  H --> I[Cash and Bank Statement]
  F --> J[View / Print Bills]
```

### 5.2 Vendor / trip pay

```mermaid
flowchart TD
  A[TripSheet with vendor] --> B[Vendor Billing PDC Advance/Balance]
  A --> C[Company Advance Payment]
  C --> D[Trip Settlement]
  D --> E[Trip COMPLETED]
  B --> F[Finance vouchers / bank stubs]
```

### 5.3 Debit voucher expense

```mermaid
flowchart TD
  A[Debit Voucher form] --> B{Cash or Bank mode?}
  B -->|Cash| C[CASH book]
  B -->|NEFT/Transfer/Cheque| D[HDFC/INDUSIND/DCB book]
  C --> E[CBS Credit column]
  D --> E
```

### 5.4 Exceptional bill print correction

```mermaid
flowchart TD
  A[Enter Bill No] --> B[Load CustomerBill]
  B --> C[Edit Remark / Address / GST]
  C --> D[Optional GST picker]
  D --> E[Save to CustomerBill]
  E --> F[View/Print Bills shows updates]
```

---

## 6. Database & Information Flow

### 6.1 Technology

**MongoDB** via **Mongoose**. Connection: `src/lib/mongodb.ts` using env `MONGODB_URI`.  
Many engines also write to `memoryStore` when Mongo fails (demo resilience).

### 6.2 Main collections (models)

| Collection / Model | Purpose |
|--------------------|---------|
| User | Login identities & roles |
| Customer / CustomerGst | Party master & GST lines |
| Vendor / VendorGst | Hire vendors & GST |
| Consignment | CN / docket |
| TripSheet | Trip / THC / PDC |
| CustomerBill | Customer invoice/bill |
| MoneyReceipt | Collections |
| FinanceVoucher | Debit/credit/etc. |
| LedgerEntry | GL lines |
| CompanyAdvancePayment | Vehicle advances |
| TripSettlement | Settlement snapshot |
| Vehicle / Branch / Route / FtlType / SacCode / DocketNumber | Masters |
| FinanceCheque / ChequeBook / OnlinePayment / BankStatementLine / BankOperation | Banking |
| BpclSaleTransaction | Fuel |
| CrmVisit / CrmQuotation | CRM |
| Employee / PrintJob / GstOperation | Support |

### 6.3 Relationship sketch

```mermaid
erDiagram
  Customer ||--o{ Consignment : bills
  Consignment }o--o{ TripSheet : loaded_on
  Customer ||--o{ CustomerBill : invoiced
  CustomerBill ||--o{ MoneyReceipt : collected_via
  TripSheet ||--o{ CompanyAdvancePayment : advances
  TripSheet ||--o| TripSettlement : settled
  FinanceVoucher ||--o{ LedgerEntry : posts
  MoneyReceipt ||--o{ LedgerEntry : posts
  CustomerBill ||--o{ LedgerEntry : posts
```

### 6.4 Request path

```mermaid
flowchart LR
  UI[Next.js Page] --> API[Route Handler /api/*]
  API --> RBAC[requireApiSession / permission]
  API --> ENG[lib/*Engine]
  ENG --> DB[(MongoDB)]
  ENG --> MEM[memoryStore fallback]
  ENG --> SVC[services/* adapters]
  API --> UI2[JSON + Toast/UI update]
```

---

## 7. API & Third-Party Integrations

### 7.1 Internal API surface

~120 `route.ts` handlers under `src/app/api/**` covering auth, consignments, tripsheets, billing, MR, finance vouchers, bank, fleet, CRM, reports, masters, upload, exceptional.

### 7.2 External / adapter integrations

| Integration | Purpose | Used in | Status |
|-------------|---------|---------|--------|
| **MongoDB Atlas/local** | Primary persistence | All engines | Functional when `MONGODB_URI` valid |
| **Cloudinary** | File/POD uploads | `storageService` / `/api/upload` | Functional with creds; else local `public/uploads` |
| **GST NIC IRP** | E-invoice IRN | e-invoice module | **Mock / External Integration Required** (`GST_IRP_MODE`) |
| **IndusInd H2H** | Online vendor payouts | bank-payment, online payment report | **Mock** |
| **BPCL SmartFleet** | Fuel sales import | fuel-toll | Local model; live feed **Unable to Verify** |

**Never commit or share:** API secrets, NIC passwords, Mongo credentials, AUTH_SECRET values.

---

## 8. Dashboard Explanation

### 8.1 Main dashboard (`/dashboard`)

**Purpose:** Role-aware launchpad.  
**Shows:** Module cards (Operations, Finance, CRM, Fleet, Tracking, Exceptional, Reports, Admin) filtered by `canPath` / `canModule`.  
**Business message:** “Here is everything you are allowed to run today.”  
**Data source:** Static module definitions + RBAC—not a live KPI warehouse.

### 8.2 Module hubs

Each hub (`/finance`, `/operations`, …) presents action cards into child workflows. Some exceptional finance cards are explicitly **unavailable** and open an honest “Not linked yet” dialog instead of fake billing redirects.

### 8.3 Report dashboards

Report pages typically: filter → fetch `/api/reports/...` → table/export. Numbers come from Mongo aggregations **or** fabricated demo datasets depending on endpoint maturity (see gap analysis).

---

## 9. Realistic User Scenarios

### 9.1 Successful bill & collect (supported)

1. OPERATOR logs in → New CN → Prepare trip → mark movement.  
2. ACCOUNTS opens Transport Bill → generates bill.  
3. ACCOUNTS opens Generate Bill MR (rebate) → deposits to INDUSIND/HDFC/CASH.  
4. Manager opens Cash & Bank Statement for that account → sees MR debit.  

### 9.2 Debit expense (supported)

ACCOUNTS creates Debit Voucher (Paid To from vendor master, Toll expense, Cash) → success modal shows `DVALC126…` → CBS Cash book shows credit.

### 9.3 Trip settle (supported)

Fleet user pays company advances → Trip Settlement → expenses vs advances → Submit → trip completed; no longer in pending settlement list.

### 9.4 Exceptional print fix (supported)

Wrong remark on printed bill → Exceptional Finance → Edit Bill Remark & Address → update → reprint from View/Print Bills.

### 9.5 Restricted access (supported)

GUEST opens Admin → denied / hidden. OPERATOR cannot write Exceptional finance APIs (403).

### 9.6 Simulated e-invoice (supported as mock)

User generates IRN while `GST_IRP_MODE=off` → simulated IRN stored; **not** a live NIC acknowledgement.

### 9.7 Hypothetical (not claimed as live)

End-to-end live IndusInd payout with bank confirmation files — **not verified**; mock adapter only.

---

## 10. Client Presentation & Demonstration Guide

### A. Project introduction (≈90 seconds)

> “Ateka Logistics ERP is a browser-based transport management system for Ateka’s logistics and road-carrier businesses. It covers the full desk-to-accounts journey: booking consignments, planning trips, billing customers, collecting money, paying vendors and company vehicles, maintaining cash and bank books, correcting exceptions, and reporting. It supports two stationery series—ALC for Logistics and ARC for Road Carrier—so documents look native to each business line.”

### B. Business problem

Disconnected booking, billing, and cash books create leakage, slow collections, and weak auditability across branches.

### C. Proposed solution

A single role-gated ERP with durable Mongo records for core ops/finance, print formats for customer-facing documents, and clearly labelled simulations where government/bank networks are not connected.

### D. Module-by-module demo order

| Step | Open | Show | Explain | Benefit | Next |
|------|------|------|---------|---------|------|
| 1 | `/login` | Role login | Security & branch session | Controlled access | Dashboard |
| 2 | `/dashboard` | Sidebar groups | Module map | Orientation | New CN |
| 3 | `/operations/new-cn` | Book a CN | Operational capture | Source of truth | Trip prepare |
| 4 | `/operations/tripsheets/prepare/new` | Load dockets | Execution | Capacity planning | Billing |
| 5 | `/finance/customer-billing/transport-bill` | Generate bill | Revenue recognition | Customer invoice | Print |
| 6 | `/finance/customer-billing/view-print-bills` | Print preview | ARC/ALC formats | Professional docs | MR |
| 7 | `/finance/mr-entry/generate-bill-mr-rebate` | Collect | Cash/bank deposit | Working capital | CBS |
| 8 | `/finance/cash-bank-statement/view-print-cbs` | Statement | MR + Debit vouchers | Treasury control | Debit voucher |
| 9 | `/finance/vouchers/debit-voucher` | Create DV | Expense + DV number | Expense discipline | Fleet |
| 10 | `/fleet/trip-management/company-advance-payment` | Advance | Trip cash | Driver support | Settlement |
| 11 | `/fleet/trip-management/trip-settlement` | Settle | Advances vs expenses | Close the trip | Exceptional |
| 12 | `/exceptional/finance/edit-bill-remark-and-bill-address` | Fix remark | Print correction | Customer satisfaction | Reports |
| 13 | `/reports/finance` or accounts | O/S / ledger | Management view | Visibility | Honest limitations |

### E. Suggested speaking script

> “We’ll start with login and the dashboard so you can see how each role only gets the menus they need. Operations books the consignment and attaches it to a trip. Finance turns completed freight into a bill and then a money receipt—this is where cash actually enters the company. The cash and bank statement is not a decorative report; it lists real receipts, debit vouchers, and advances for the account you select. Fleet manages company-vehicle advances and closes trips in settlement. When a printed bill needs a corrected remark or address, Exceptional Finance updates the same bill record the printer uses. Finally, Reports give branch and party visibility. Where government e-invoice or bank host-to-host rails are required, this replica currently uses safe simulators so we can demonstrate screens without live credentials.”

### F. Likely client Q&A

| Question | Answer (verified) |
|----------|-------------------|
| What is the purpose of Cash & Bank Statement? | Show actual cash/bank movements (MR, debit/credit vouchers, vendor payments, advances) for a selected book. |
| Do Debit Vouchers appear in CBS? | Yes, when paid from that cash/bank account/mode. |
| Can we go live on GST IRN today? | UI exists; NIC live adapter is not implemented—mock only unless built/configured. |
| Who can edit exceptional finance? | ADMIN, MANAGER, ACCOUNTS (write). OPERATOR cannot. |
| Are ALC and ARC separate? | Yes—prefixes and branding via `businessLines.ts`. |
| What if Mongo is down? | Many flows fall back to in-memory store for demo continuity. |
| Incomplete exceptional cards? | Marked unavailable in UI; they do not silently redirect to billing anymore. |

---

## 11. Missing Features & Project Limitations

| Issue | Where | Intended | Current | Workflow impact | Needed |
|-------|-------|----------|---------|-----------------|--------|
| Self-service register/forgot password | Auth | User recovery | Not built | Onboarding | Build or keep admin-provisioned |
| Middleware auth depth | Edge middleware | Full JWT verify | Cookie presence oriented (gap docs) | Security hardening | Align middleware with jose verify |
| Live GST IRP | E-invoice | NIC IRN | MockGstService | Compliance filing | Real NIC client + keys |
| Live IndusInd H2H | Bank payment | Host payouts | Mock bank service | Vendor payouts | Bank certification |
| Many Exceptional Finance cards | Exceptional finance hub | Dedicated overrides | `unavailable: true` | Corrections | Build screens or remove tiles |
| Some report endpoints | Reports finance/accounts | Durable ledgers | Historical fabricated COA risk | Audit reporting | Point all reports at `LedgerEntry` |
| Dual data patterns | ~many finance APIs | Single source of truth | Mongo **and** demo fallbacks | Demo vs production confusion | Environment flags / empty-state honesty |
| Tracking GPS | Tracking module | Live track | Local document status | Visibility | Integrate telematics if required |
| Password/secrets in env | `.env.local` | Private | Must never be documented or committed | Security | Rotate if ever exposed |

Detailed historical gap catalogue: `PROJECT_FUNCTIONAL_GAP_ANALYSIS.md`, `docs/DEFECT_LOG.md`, `docs/FEATURE_PARITY_CHECKLIST.md`.

---

## 12. Technical Architecture

### 12.1 Stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Lucide |
| Backend | Next.js Route Handlers (`src/app/api`) |
| DB | MongoDB + Mongoose |
| Auth | JWT cookie + bcrypt; RBAC policy |
| Validation | Zod (selected forms/APIs) |
| Files | Cloudinary or local `public/uploads` |
| Package manager | npm/pnpm compatible (`package.json`) |

### 12.2 Folder map

```
client-a-replica/
├── src/app/(auth)            Login
├── src/app/(dashboard)       ERP pages
├── src/app/api               REST handlers
├── src/components            Shell, forms, RBAC UI
├── src/lib                   Engines, RBAC, print, books
├── src/models                Mongoose schemas
├── src/services              Bank/GST/Storage adapters
├── scripts                   seed.js
├── docs                      Historical audits
└── public                    Static + uploads
```

### 12.3 Architecture diagram

```mermaid
flowchart TB
  subgraph Client
    Browser[Browser ERP UI]
  end
  subgraph NextApp[Next.js 14]
    Pages[App Router Pages]
    API[API Route Handlers]
    Engines[Domain Engines]
    RBAC[RBAC Policy]
    Services[Service Adapters]
  end
  subgraph Data
    Mongo[(MongoDB)]
    Mem[memoryStore]
    Files[Cloudinary / Local]
  end
  Browser --> Pages
  Pages --> API
  API --> RBAC
  API --> Engines
  Engines --> Mongo
  Engines --> Mem
  Engines --> Services
  Services --> Files
```

### 12.4 Deployment (identifiable)

Designed as a standard Node Next.js app (`next build` / `next start`) with MongoDB URI and auth secret. Exact hosting topology (Vercel/VM) is **Unable to Verify** from code alone; `PORT` / `NEXT_PUBLIC_APP_URL` appear in env examples.

---

## 13. Glossary & Terminology

| Term | Meaning |
|------|---------|
| **CN / Docket** | Consignment note—the freight booking document |
| **Trip Sheet / THC** | Vehicle trip / truck hire challan grouping dockets |
| **PDC** | Pickup or Delivery Challan |
| **POD** | Proof of Delivery (scan/upload) |
| **Bill** | Customer invoice (`CustomerBill`) |
| **MR** | Money Receipt—customer collection |
| **Debit Voucher** | Payment/expense voucher (`DV…` numbers) |
| **CBS** | Cash & Bank Statement |
| **ALC / ARC** | Ateka Logistics / Ateka Road Carrier series |
| **IRN** | Invoice Reference Number (GST e-invoice) |
| **H2H** | Host-to-Host bank payment integration |
| **Exceptional** | Controlled correction module after documents exist |
| **RBAC** | Role-based access control |
| **SAC** | Service Accounting Code for GST |
| **GSTR-2B** | Purchase-side GST invoice booking screen in vouchers |

---

## 14. Final Verification Notes

| Check | Result |
|-------|--------|
| Sidebar groups documented | Yes (Operations→Admin) |
| Module catalog referenced | Yes (`moduleCatalog.ts`) |
| Roles & matrix | Yes (`rbacPolicy.ts`) |
| Major workflows connected | Yes (CN→Bill→MR→CBS; Advance→Settlement; Debit Voucher→CBS) |
| Incomplete features labelled | Yes (§11 + per-module Status) |
| Client presentation usable | Yes (§10) |
| Mermaid diagrams project-specific | Yes |
| Secrets excluded | Yes (env **names** only) |

### Areas that could not be fully verified

- Live NIC GST IRP and IndusInd production connectivity.  
- Every report endpoint’s data purity (durable vs fabricated) without executing each API against an empty vs seeded DB.  
- Depth of every CRM/Tracking child screen beyond route + model presence.  
- Production deployment topology.  
- Middleware JWT verification strictness in all environments (see gap docs).

---

*End of COMPLETE_PROJECT_DOCUMENTATION.md*  
*Documentation-only deliverable — no application code was modified to produce this file.*
