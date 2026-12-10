# School Finance Portal — workflow contract and audit baseline

## Scope boundary

This document covers the **school-management School Finance portal** (`SchoolFinancePortal.tsx`) and its school-scoped fee ledger. It is separate from the individual-learning subscription finance portal and its global `finance_*` tables.

The portal must use the active school membership and existing Supabase schema/RPCs. Do not introduce mock finance data, invent Boriyad transactions, bypass RLS, or grant finance permissions to other roles.

## Role and authority boundaries

- **School Finance staff** own operational fee collection: invoice generation from approved fee structures, payment recording, receipt issuance, payment reversals with reasons, parent reminders, unpaid-account escalation, and finance reporting.
- **School Manager / School Admin** can inspect school finance records and reports, review and resolve unpaid follow-ups, and record management review/comments where supported. They must not record, reverse, or otherwise perform Finance transactions.
- **HR Director** has the separate invoice publication responsibility: review and publish Finance-prepared invoices to linked parents under the active HR Director appointment and explicit finance-summary permission. HR publication is not a grant of payment-processing authority.
- **Parents** can see only invoices/payments for their actively linked children after invoice publication, plus the related parent notifications.
- **Extreme Admin** retains platform-wide oversight through existing guarded policies; this does not remove school scoping for normal staff.
- **Students** must not lose learning access because of unpaid fees. Fee status is informational/administrative and must not become an academic access gate.

## Existing workflows confirmed in the current code

1. **Finance overview**
   - Loads school fee structures, invoices, payments, unpaid follow-ups, school membership labels, sections, academic years, and recent audit events.
   - Shows outstanding balances grouped by currency, confirmed payment totals, invoice count, and open follow-up count.
   - Shows recent payments and outstanding invoices.

2. **Fee structures and invoice generation**
   - School Manager configures fee structures; Finance reads active/inactive structures.
   - Finance generates invoices for the fee structure's grade and academic year, optionally limited to a matching section.
   - Database generation is idempotent for an existing fee-structure/student pair and uses private per-school invoice sequences.
   - Student membership must belong to the same school/grade/year/section scope.

3. **Invoice register and reminders**
   - Finance can inspect invoice amount, paid amount, balance, due date, status and student.
   - Finance can send a reminder only after HR publication, and only to currently active parent memberships with active links.
   - Reminder RPC rejects unpublished or paid invoices and rejects invoices with no active linked parent account.

4. **Payment ledger and receipts**
   - Finance records a positive payment no greater than the invoice balance.
   - Supported school payment methods currently are cash, bank transfer, mobile money and other.
   - Receipt numbers are generated from a private per-school sequence.
   - Confirmed/reversed payment ledger changes recalculate invoice paid amount, balance and status.
   - Finance can reverse a confirmed payment only with a reason; the original record is retained with an audit trail.
   - Parent notifications are emitted for confirmed payments on published invoices; payments recorded before publication are surfaced when the invoice is published.

5. **Unpaid follow-ups**
   - Finance can report an outstanding invoice to School Manager with a required explanatory note.
   - Manager/Admin can acknowledge/resolve through the guarded database workflow; Finance can inspect follow-up history.
   - Finance does not resolve its own management escalation.

6. **Invoice publication and parent visibility**
   - Finance prepares/generates invoices.
   - HR Director separately publishes invoices using the HR Director appointment/permission contract.
   - Parent invoice/payment visibility is gated by publication and an active parent-student link.
   - Historical invoices were grandfathered as published by the migration to preserve existing parent access.

7. **Audit and reporting**
   - School Finance reads recent school finance audit events and shows high-level ledger summaries.
   - Fee, invoice, payment and follow-up tables are school-scoped with RLS and guarded RPCs.
   - Invoice and receipt sequence tables are not directly readable by authenticated clients.

8. **Staff leave**
   - Finance portal includes the existing staff leave workspace; retain it and its current role permissions.

## Known audit gaps to verify or improve

These are observations from the current UI/schema, not permission to invent business rules:

- The Finance UI currently reads fee structures; fee configuration is owned by School Manager. Confirm the Manager editor exposes all necessary fee fields and the correct academic-year/grade scoping.
- Finance reports support date, grade and section filters, currency-aware totals, audit-event details and CSV export of all matching invoice, payment and audit-event rows. The report action now loads every invoice, payment, follow-up and audit-event page in bounded 500-row requests before calculating totals or exporting; it does not reuse the limited register page. Invoice and payment registers remain bounded 100-row pages with explicit load-more controls, and their search labels clearly describe the loaded-record scope.
- Each payment ledger row now offers a printable receipt that can also be saved as PDF from the browser print dialog. Reversed payments are explicitly marked invalid as proof of completed payment and retain the reversal reason. A server-generated, signed PDF and parent self-service receipt download remain separate follow-ups.
- The invoice register and payment ledger support search/status filters over loaded pages and explicit load-more controls; searches do not silently query unloaded records.
- The Finance overview and operational ledgers intentionally show bounded recent pages with explicit loaded-record labels. The Finance Reports workspace loads all pages before presenting whole-school totals or exporting; the isolated CI fixture includes more than 500 audit events to exercise the multi-page report path.
- Verify behavior when there are no configured fee structures, no sections, no linked parents, multiple currencies, partial payments, overdue invoices, and a reversed payment.
- Verify that the Manager review/comment experience is read-only for financial transactions and that follow-up resolution does not grant transaction permissions.
- Verify that invoice publication is an explicit HR step and Finance cannot silently publish or alter HR publication state.
- Verify parent portal filters invoices and payments to published invoices for active linked children, including child switching and link revocation.
- Verify there is no fee-based student access restriction in route guards, RLS policies, content queries, or learning entitlement logic.

## Required end-to-end acceptance flows

1. Manager configures a fee structure for the correct school, academic year, grade, amount, currency, due date and mandatory/optional status.
2. Finance generates invoices for all matching students or one matching section; rerunning does not duplicate invoices.
3. HR Director reviews and publishes an invoice; only the linked parent(s) can then see it and receive the publication notification.
4. Finance records a partial payment; invoice balance/status recalculates and the parent receives a payment notification.
5. Finance records the remaining payment; invoice becomes paid and receipt details remain available.
6. Finance sends a reminder for an outstanding invoice; only active linked parent accounts receive it.
7. Finance escalates an unpaid invoice with a note; Manager reviews/resolves it with a resolution note without recording/reversing a payment.
8. Finance reverses a payment with a required reason; ledger and invoice balance recalculate, the audit trail remains, and repeat reversal is rejected.
9. Parent A cannot read Parent B's invoices, payments or receipts; a revoked parent link immediately removes access.
10. Finance staff in School A cannot read or mutate School B finance data; unaffiliated roles cannot invoke finance RPCs.
11. No unpaid invoice changes student sign-in, learning content access, assessment access or grade-tier entitlements.
12. Large data sets, empty states, mobile layouts, currency grouping, and concurrent payment attempts behave correctly.

## Safety and implementation constraints

- Preserve existing school records and the original production Supabase project.
- Run database and browser QA only against isolated local/CI test Supabase data, never the production backend or the empty migration-copy project.
- Do not add destructive migrations, delete tables/data, disable RLS, or weaken role checks.
- Do not merge the pull request automatically; owner reviews and merges after CI.
- Keep school fee finance distinct from individual subscription finance.


## Additional CI isolation coverage
- A second active parent account without a student link must not read the first parent's published invoices or receipts.
- Finance in School A must not read invoice records scoped to School B.
- Finance lifecycle and publication tests run serially because publication mutates the shared CI invoice fixture; do not allow the unpublished-invoice assertion to race the publication workflow.
