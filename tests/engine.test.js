const test = require("node:test"),
  assert = require("node:assert/strict");
const s = require("../engine"),
  d = require("../examples");
const fs = require("node:fs"),
  path = require("node:path");
const copy = () => structuredClone(d);
test("published findings reproduce the complete sample review", () => {
  const expected = fs.readFileSync(
    path.join(__dirname, "../examples/findings.csv"),
    "utf8",
  );
  assert.deepEqual(s.csvRows(s.report(d, s.evaluate(d))), s.csvRows(expected));
});
test("a role with several paths to a permission yields one shortest explanation", () => {
  const a = copy();
  a.catalog.roles.push({
    id: "Combined",
    grants: [],
    inherits: ["Procurement lead", "AP clerk"],
  });
  a.rows[0].role = "Combined";
  const { findings } = s.evaluate(a);
  assert.equal(findings.length, 10);
  assert.equal(findings[0].left.length, 1);
  assert.deepEqual(findings[0].left[0].path, [
    "Combined",
    "AP clerk",
    "Create vendor",
  ]);
});
test("baseline, direct, inherited and single-role conflicts", () => {
  const { people, findings } = s.evaluate(d);
  assert.equal(people.size, 18);
  assert.equal(findings.length, 10);
  assert.equal(findings.filter((f) => f.status === "Covered").length, 2);
  assert.equal(findings.filter((f) => f.status === "Expired").length, 1);
  assert.deepEqual(findings[0].left[0].path, [
    "Procurement lead",
    "AP clerk",
    "Create vendor",
  ]);
  assert.equal(findings.find((f) => f.user.id === "E-102").right.length, 2);
});
test("single grant removal can leave alternate paths, or solve several issues", () => {
  const result = s.evaluate(d);
  assert.deepEqual(
    s.simulate(result, "E-102", ["grant:Release payment"]).lost,
    [],
  );
  assert.equal(
    s.simulate(result, "E-102", ["role:Payments supervisor"]).resolved.length,
    1,
  );
  assert.equal(
    s.simulate(result, "E-109", ["role:Treasury approver"]).resolved.length,
    2,
  );
  assert.equal(s.evaluate(d).findings.length, 10);
});
test("inclusive validity, future date, impossible dates", () => {
  const a = copy();
  for (const [date, state] of [
    ["2026-09-15", "Covered"],
    ["2026-06-30", "Scheduled"],
    ["2026-09-16", "Expired"],
  ]) {
    a.asOf = date;
    assert.equal(
      s.evaluate(a).findings.find((f) => f.user.id === "E-101").status,
      state,
    );
  }
  a.asOf = "2026-02-30";
  assert.throws(() => s.evaluate(a));
});
test("unknown rights, cyclic inheritance and inconsistent identities fail closed", () => {
  const a = copy();
  a.catalog.roles[0].inherits = ["Procurement lead"];
  assert.throws(() => s.evaluate(a), /cycle/);
  const b = copy();
  b.rows[0].role = "Unknown";
  assert.throws(() => s.evaluate(b), /Unknown/);
  const c = copy();
  c.rows[1].name = "Other";
  assert.throws(() => s.evaluate(c), /Conflicting/);
});
test("deduplication, no-conflict subset and deterministic CSV replay", () => {
  const a = copy();
  a.rows.push(a.rows[0]);
  assert.equal(s.evaluate(a).duplicates, 1);
  const rows = s.fromCSV(
    fs.readFileSync(
      path.join(__dirname, "../examples/assignments.csv"),
      "utf8",
    ),
    d.catalog,
  );
  assert.deepEqual(rows.rows, d.rows);
  assert.equal(s.evaluate(rows).findings.length, 10);
  a.rows = a.rows.slice(-2);
  a.exceptions = [];
  assert.equal(s.evaluate(a).findings.length, 0);
});
test("CSV handles escaped quotes and protects spreadsheet consumers", () => {
  assert.deepEqual(s.csvRows('\ufeff"Rao, ""A""",X\r\n'), [['Rao, "A"', "X"]]);
  assert.throws(() => s.csvRows('"broken'));
  assert.throws(() => s.fromCSV("field\r\nbad", d.catalog));
  assert.equal(s.csvRows(s.csv([["=1+2"]]))[0][0], "'=1+2");
  assert.equal(s.csvRows(s.report(d, s.evaluate(d))).length, 11);
});
