# School Parent Portal — workflow contract and audit baseline

## Scope

This contract covers the school-management Parent Portal at `/school/parent` and its school-scoped records. It is separate from the legacy individual-learning Parent Dashboard at `/parent-dashboard`, and separate from individual subscription finance. School Parent accounts must use their active school membership and existing school-scoped RLS/RPCs.

Parent-child linking is managed through the school membership workflow by authorized school leadership. Do not reuse the individual-learning `parent_links` claim-code RPCs for school memberships, and do not let a parent attach an arbitrary student by supplying an ID.

## Existing functionality confirmed on main

1. **Child access and switching**
   - Lists students linked to the authenticated parent membership through active `school_parent_student_links`.
   - Supports multiple linked children and a selected-child view.
   - Child identity comes from the school membership and the linked profile.

2. **Academic results**
   - Reads published `school_term_results` only.
   - Shows term-level overall average/rank and subject averages, grades and ranks.
   - Unpublished results are blocked by database RLS.

3. **Attendance**
   - Reads attendance records for actively linked children and resolves their attendance sessions/dates.
   - Shows attendance status and teacher note.

4. **Behavior**
   - Shows approved behavior reports only, including severity, report description and school review note.

5. **Homework**
   - Shows approved homework for the selected child's section and that child's submission status, grade and teacher feedback.

6. **School fees**
   - Reads invoices and payments for actively linked children.
   - Database invoice/payment policies require HR publication and an active parent-child link.
   - This is school-fee information, not the individual subscription finance ledger.

7. **Announcements and notifications**
   - Reads announcements visible to linked children under audience/grade/section RLS.
   - Reads school-parent notifications and supports marking a notification as read.

8. **School communication**
   - Resolves assigned teachers and School Admin contacts through `school_parent_school_contacts`.
   - Starts guarded direct conversations and reads/sends messages through participant-checked RLS/RPCs.

## Confirmed gaps and risks to address

- **Notification link revocation:** the original `school_can_view_parent_notification` and `school_can_mark_parent_notification_read` helpers checked the parent's active account but did not re-check the active link to the notification's child. A revoked link could therefore leave old child-specific notifications readable. The Parent Portal completion migration must require the exact active parent-child link for both read and mark-read.
- **Unbounded/implicit data limits:** attendance and behavior had fixed 300/100-row limits, notifications and announcements had 100-row limits, while other queries relied on Supabase's default row cap. The UI did not consistently tell parents that histories could be truncated. Fetch authorized records in stable, bounded pages and do not silently stop at the first page.
- **School-switch race:** a slower response from the previously active school could overwrite the newly selected school's Parent Portal state. Reset data on school/membership changes and ignore stale async responses.
- **Payment clarity and receipts:** parent payment rows did not show confirmed/reversed status or reversal reason, and parents had no receipt print/save-as-PDF action. Show the ledger status accurately and let a linked parent print/save a receipt only for a published invoice; reversed receipts must be prominently marked invalid as proof of payment.
- **Message context:** changing the selected child should not leave the previous child's direct conversation selected without clear context. Keep conversation selection and message loading aligned with the active school/child.
- **Automated coverage:** there was no dedicated School Parent Portal Playwright suite. Add desktop/mobile portal coverage plus RLS tests for link revocation, parent isolation and the publication/visibility boundary.

## Role and privacy boundaries

- Parents are read-only for school records; they cannot edit grades, attendance, behavior reports, invoices, payments or school membership links.
- A parent can read child records only while the exact parent-child link is active and the child remains eligible under the relevant table's policy.
- A parent must never see another parent's child records, receipts, notifications, messages or profile data.
- A revoked link must remove access to the child's school records, including notifications and conversation access.
- School Admin/Manager linking authority remains in the school-management workflow; parent self-service must not bypass it.
- HR publication gates parent invoice and payment visibility. Parent UI filters are not a substitute for RLS.
- No school fee status may block student sign-in, lessons, assessments or other learning access.
- QA must use isolated local/CI Supabase fixtures only. Never use production or the empty migration-copy project.
- Preserve existing data, tables, RLS and authentication. Do not weaken policies or perform destructive migrations.

## Required end-to-end acceptance workflows

1. Parent signs in and sees only active school memberships and linked children in the selected school.
2. Parent with two linked children can switch between them; results, attendance, behavior, homework, fees and messages follow the selected child.
3. Parent sees only published official term results and their subject/overall ranks.
4. Parent sees attendance history and approved behavior reports only.
5. Parent sees approved homework and the correct child's submission status/feedback.
6. Parent sees invoices only after HR publication, and only while the child link is active.
7. Parent sees payment ledger status accurately, including reversals; can print/save a receipt for a visible published invoice.
8. Parent sees notifications for currently linked children and can mark them read; after a link is revoked, old notifications and mark-read access are denied.
9. Parent sees only announcements matching school/grade/section/parent audience rules.
10. Parent can start a direct conversation only with an assigned teacher or School Admin, and can read/send only in conversations permitted by the active link.
11. Parent A cannot read Parent B's children, invoices, payments, notifications, announcements targeted only to B's children or direct messages.
12. A parent in School A cannot access School B data; school switching cannot display stale records from the previous school.
13. Long attendance, behavior, homework, payment, announcement, notification and message histories load beyond one database page without silent truncation.
14. An unpaid invoice does not change student authentication, content access, assessment access or grade-tier entitlements.

## Implementation notes

- Use existing `school_parent_student_links` and school membership workflows; do not create a second school-parent identity system.
- Keep parent-facing receipt output based on the same published invoice and ledger fields as Finance. Escape dynamic values in printable HTML.
- Keep the legacy individual Parent Dashboard separate; do not change its parent_tasks, parent_goals or individual `parent_links` behavior as part of this school portal work.
