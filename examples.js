"use strict";
const sample = (() => {
  const pairs = [
    [
      "FIN-01",
      "Vendor setup & payment",
      "Critical",
      "Create vendor",
      "Release payment",
      "One person could create a supplier and release a payment to it.",
      "Separate vendor onboarding from payment release. Review recent vendor changes independently.",
    ],
    [
      "FIN-02",
      "Payment approval",
      "Critical",
      "Create payment",
      "Release payment",
      "The same person could prepare and release a transfer.",
      "Move release rights to an independent treasury approver.",
    ],
    [
      "IAM-01",
      "Access approval",
      "High",
      "Request access",
      "Approve access",
      "A requester could authorize their own elevated access.",
      "Assign approval to an independent system owner.",
    ],
    [
      "IT-01",
      "Production releases",
      "High",
      "Commit code",
      "Deploy production",
      "An author could publish changes without a second reviewer.",
      "Remove direct deployment rights and require an independent release gate.",
    ],
    [
      "HR-01",
      "Payroll changes",
      "Critical",
      "Edit salary",
      "Release payroll",
      "An editor could release their own compensation changes.",
      "Split payroll preparation from release and reconcile changes.",
    ],
    [
      "FIN-03",
      "Invoice & refund",
      "Medium",
      "Create invoice",
      "Issue refund",
      "A single operator can create invoices and reverse customer funds.",
      "Route refunds to a separate reviewer and reconcile reversals.",
    ],
    [
      "IT-02",
      "Log independence",
      "High",
      "Manage identities",
      "Modify audit logs",
      "An administrator could alter the evidence of identity changes.",
      "Assign log administration to a separate team and review retention settings.",
    ],
    [
      "FIN-04",
      "Journal posting",
      "High",
      "Create journal",
      "Approve journal",
      "The journal preparer also holds approval rights.",
      "Keep journal review independent from preparation.",
    ],
  ];
  const rules = pairs.map(([id, title, severity, left, right, why, fix]) => ({
    id,
    title,
    severity,
    left,
    right,
    why,
    fix,
  }));
  const permissions = [
    ...new Set([
      ...rules.flatMap((x) => [x.left, x.right]),
      "View ledger",
      "Read tickets",
    ]),
  ];
  const role = (id, grants = [], inherits = []) => ({ id, grants, inherits });
  const roles = [
    role("AP clerk", ["Create vendor", "View ledger"]),
    role("Procurement lead", [], ["AP clerk"]),
    role("Treasury approver", ["Release payment", "View ledger"]),
    role("Payments maker", ["Create payment"]),
    role("Payments supervisor", [], ["Payments maker", "Treasury approver"]),
    role("Service desk", ["Request access", "Read tickets"]),
    role("IAM reviewer", ["Approve access"]),
    role("Engineer", ["Commit code"]),
    role("Release manager", ["Deploy production"]),
    role("Payroll clerk", ["Edit salary"]),
    role("HR lead", [], ["Payroll clerk"]),
    role("Payroll signatory", ["Release payroll"]),
    role("Billing analyst", ["Create invoice"]),
    role("Care lead", ["Issue refund"]),
    role("Identity admin", ["Manage identities"]),
    role("Log custodian", ["Modify audit logs"]),
    role("Accountant", ["Create journal"]),
    role("Controller", ["Approve journal", "View ledger"]),
    role("Observer", ["View ledger", "Read tickets"]),
  ];
  const rows = [];
  const worker = (name, department, ...items) => {
    const employee_id =
      "E-" + (101 + new Set(rows.map((r) => r.employee_id)).size);
    items.forEach((item) =>
      rows.push({
        employee_id,
        name,
        department,
        role: item.startsWith("+") ? "" : item,
        permission: item.startsWith("+") ? item.slice(1) : "",
      }),
    );
  };
  worker("Amira Roy", "Procurement", "Procurement lead", "Treasury approver");
  worker("Jules Kim", "Finance", "Payments supervisor", "+Release payment");
  worker("Léa Mercier", "People", "HR lead", "Payroll signatory");
  worker("Sam Rivera", "Engineering", "Engineer", "Release manager");
  worker("Noah Fortin", "IT operations", "Service desk", "IAM reviewer");
  worker("Célia Grant", "Finance", "Accountant", "Controller");
  worker("Alex Chen", "Security", "Identity admin", "Log custodian");
  worker("Ada Moreau", "Customer care", "Billing analyst", "Care lead");
  worker(
    "Luke Diaz",
    "Finance",
    "AP clerk",
    "Payments maker",
    "Treasury approver",
  );
  worker("Sofia Lane", "Finance", "Accountant");
  worker("Chloe Singh", "Customer care", "Billing analyst");
  worker("Theo King", "People", "Payroll clerk");
  worker("Mila Reed", "Engineering", "Engineer", "Observer");
  worker("Ari David", "IT operations", "Service desk");
  worker("Idris Hart", "Finance", "Controller");
  worker("Elsa Reed", "Finance", "Treasury approver");
  worker("Lou Marchand", "Procurement", "Procurement lead");
  worker("Zara Lin", "Finance", "Payments maker");
  const exceptions = [
    {
      employee: "E-101",
      rule: "FIN-01",
      owner: "Treasury control lead",
      reference: "EX-014",
      control:
        "An independent controller reviews the vendor change log before each payment batch.",
      from: "2026-07-01",
      until: "2026-09-15",
    },
    {
      employee: "E-104",
      rule: "IT-01",
      owner: "Engineering manager",
      reference: "EX-023",
      control:
        "Two independent reviewers must approve every production change.",
      from: "2026-09-01",
      until: "2026-10-31",
    },
    {
      employee: "E-108",
      rule: "FIN-03",
      owner: "Finance lead",
      reference: "EX-040",
      control: "Reconcile refunds against approved returns every day.",
      from: "2026-09-12",
      until: "2026-11-30",
    },
  ];
  return {
    format: "sod-v1",
    asOf: "2026-09-30",
    catalog: { permissions, roles, rules },
    rows,
    exceptions,
  };
})();
if (typeof module !== "undefined") module.exports = sample;
