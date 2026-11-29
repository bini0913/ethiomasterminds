import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const portal = read("src/pages/HRDirectorPortal.tsx");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("finance reporting is gated by the HR finance-summary permission", /can\("view_finance_summary"\)[\s\S]*Financial reports/.test(portal));
check("report supports invoice issue date range filters", portal.includes("reportStart") && portal.includes("reportEnd") && portal.includes('label="Invoice period from"') && portal.includes('label="Invoice period to"'));
check("report supports grade filter", portal.includes("reportGrade") && portal.includes("All grades"));
check("report supports currency filter", portal.includes("reportCurrency") && portal.includes("All currencies"));
check("report supports invoice status filter", portal.includes("reportStatus") && portal.includes("Partially paid"));
check("filtered summaries include invoice value, payments and outstanding balances", portal.includes("Invoice value") && portal.includes("Payments in period") && portal.includes("Remaining balance"));
check("report loads confirmed payments in pages to avoid silent 1000-row truncation", portal.includes("pageSize = 1000") && portal.includes(".range(from, from + pageSize - 1)") && portal.includes("allPayments.push(...page)"));
check("payment report uses confirmed payment data and received date", /\.eq\("status", "confirmed"\)[\s\S]*received_at/.test(portal) && portal.includes("receivedDate"));
check("report CSV export includes invoice and payment/receipt fields", portal.includes("Export CSV") && portal.includes("receipt_number") && portal.includes("payment_method") && portal.includes("school-finance-report.csv"));
check("finance report is read-only and directs transaction entry to Finance", portal.includes("Read-only school finance summary") && portal.includes("Open School Finance"));
check("report includes invoice register detail", portal.includes("Filtered invoice register") && portal.includes("invoice.invoice_number") && portal.includes("invoice.balance"));

if (failures.length) {
  console.error("HR Director Part 3 financial reporting audit failed:");
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("HR Director Part 3 financial reporting audit passed: permission-gated filters, invoice/payment summaries, invoice register and CSV export.");
}
