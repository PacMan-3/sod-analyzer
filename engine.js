"use strict";
const SoD = (() => {
  const header = ["employee_id", "name", "department", "role", "permission"];
  const severities = ["Critical", "High", "Medium"];
  function requireValue(ok, msg) {
    if (!ok) throw Error(msg);
  }
  const str = (value, limit = 90) =>
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= limit &&
    !/[\u0000-\u001F\u007F]/.test(value);
  function validDate(d) {
    return (
      typeof d === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().slice(0, 10) === d
    );
  }
  function csvRows(input) {
    const text = input.replace(/^\ufeff/, "");
    const rows = [];
    let row = [],
      field = "",
      quoted = false,
      closed = false;
    function endField() {
      row.push(field.trim());
      field = "";
      closed = false;
    }
    function endLine() {
      endField();
      if (row.some(Boolean)) rows.push(row);
      row = [];
    }
    for (let i = 0; i < text.length; i++) {
      let ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            quoted = false;
            closed = true;
          }
        } else field += ch;
      } else if (ch === ",") endField();
      else if (ch === "\n" || ch === "\r") {
        endLine();
        if (ch === "\r" && text[i + 1] === "\n") i++;
      } else if (ch === '"' && !field && !closed) quoted = true;
      else {
        requireValue(!closed && ch !== '"', "Malformed quotation in the CSV.");
        field += ch;
      }
    }
    requireValue(!quoted, "Unclosed quoted field in the CSV.");
    endLine();
    return rows;
  }
  function fromCSV(input, catalog) {
    const [keys, ...records] = csvRows(input);
    requireValue(
      keys?.length === header.length && header.every((k) => keys.includes(k)),
      "Expected columns: " + header.join(", "),
    );
    const rows = records.map((r, i) => {
      requireValue(
        r.length === keys.length,
        "Incorrect field count on record " + (i + 1) + ".",
      );
      return Object.fromEntries(keys.map((key, j) => [key, r[j]]));
    });
    return {
      format: "sod-v1",
      asOf: new Date().toISOString().slice(0, 10),
      catalog,
      rows,
      exceptions: [],
    };
  }
  function csv(rows) {
    return (
      "\ufeff" +
      rows
        .map((row) =>
          row
            .map((v) => {
              let s = String(v ?? "");
              if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
              return '"' + s.replaceAll('"', '""') + '"';
            })
            .join(","),
        )
        .join("\r\n") +
      "\r\n"
    );
  }
  function catalogIndex({ permissions, roles, rules }) {
    requireValue(
      Array.isArray(permissions) &&
        permissions.length &&
        permissions.length <= 200 &&
        permissions.every((p) => str(p)) &&
        new Set(permissions).size === permissions.length,
      "Supply unique permission names.",
    );
    requireValue(
      Array.isArray(roles) && roles.length <= 150,
      "Invalid role list.",
    );
    const map = new Map(roles.map((r) => [r.id, r]));
    requireValue(map.size === roles.length, "Duplicate role ID.");
    for (const r of roles) {
      requireValue(
        str(r.id) &&
          r.id !== "Direct" &&
          Array.isArray(r.grants) &&
          Array.isArray(r.inherits) &&
          r.grants.length + r.inherits.length > 0,
        "Invalid role definition.",
      );
      requireValue(
        r.grants.every((p) => permissions.includes(p)) &&
          r.inherits.every((k) => map.has(k)),
        "Unknown permission or parent role in " + r.id,
      );
    }
    // Keep one shortest explanation per permission per root. A diamond cannot multiply findings.
    const cache = new Map();
    function walk(id, trail = new Set()) {
      requireValue(!trail.has(id), "Role inheritance cycle involving " + id);
      if (cache.has(id)) return cache.get(id);
      trail.add(id);
      const r = map.get(id),
        paths = new Map(r.grants.map((p) => [p, [id, p]]));
      for (const parent of r.inherits)
        for (const [p, via] of walk(parent, trail)) {
          if (!paths.has(p) || paths.get(p).length > via.length + 1)
            paths.set(p, [id, ...via]);
        }
      trail.delete(id);
      cache.set(id, paths);
      return paths;
    }
    for (const r of roles) walk(r.id);
    requireValue(
      Array.isArray(rules) &&
        rules.length > 0 &&
        rules.length <= 100 &&
        new Set(rules.map((x) => x.id)).size === rules.length,
      "Supply 1 to 100 unique rule IDs.",
    );
    for (const x of rules)
      requireValue(
        typeof x.id === "string" &&
          /^[A-Z0-9-]{1,20}$/.test(x.id) &&
          str(x.title) &&
          str(x.why, 400) &&
          str(x.fix, 400) &&
          severities.includes(x.severity) &&
          x.left !== x.right &&
          [x.left, x.right].every((k) => permissions.includes(k)),
        "Invalid rule definition.",
      );
    return cache;
  }
  function evaluate(data) {
    requireValue(
      data?.format === "sod-v1" && validDate(data.asOf),
      "Select a valid SoD review and date.",
    );
    const cache = catalogIndex(data.catalog);
    requireValue(
      Array.isArray(data.rows) &&
        data.rows.length > 0 &&
        data.rows.length <= 5000,
      "Use 1 to 5,000 assignment records.",
    );
    const people = new Map();
    let duplicates = 0;
    data.rows.forEach((r, i) => {
      const { employee_id: id, name, department, role, permission } = r;
      const error = "Check record " + (i + 1) + ". ";
      requireValue(
        str(id, 40) &&
          /^[A-Za-z0-9_.-]+$/.test(id) &&
          str(name) &&
          str(department),
        error + "ID, name and department are required.",
      );
      requireValue(
        typeof role === "string" &&
          typeof permission === "string" &&
          !!role !== !!permission,
        error + "Set either role or permission on each row.",
      );
      requireValue(
        role ? cache.has(role) : data.catalog.permissions.includes(permission),
        error + "Unknown role or permission. Check the catalogue.",
      );
      if (!people.has(id))
        people.set(id, { id, name, department, roots: new Map() });
      const user = people.get(id);
      requireValue(
        user.name === name && user.department === department,
        error + "Conflicting identity details for " + id,
      );
      const key = role ? "role:" + role : "grant:" + permission;
      if (user.roots.has(key)) duplicates++;
      user.roots.set(
        key,
        role
          ? cache.get(role)
          : new Map([[permission, ["Direct", permission]]]),
      );
    });
    const controls = new Map();
    requireValue(
      Array.isArray(data.exceptions) && data.exceptions.length <= 5000,
      "Invalid exceptions list.",
    );
    for (const x of data.exceptions) {
      const key = x.employee + "|" + x.rule;
      requireValue(
        people.has(x.employee) &&
          data.catalog.rules.some((r) => r.id === x.rule) &&
          !controls.has(key) &&
          str(x.reference) &&
          str(x.owner) &&
          str(x.control, 360) &&
          validDate(x.from) &&
          validDate(x.until) &&
          x.from <= x.until,
        "Invalid or duplicate compensating control.",
      );
      controls.set(key, x);
    }
    const findings = [];
    for (const user of people.values()) {
      const sources = new Map();
      for (const [root, paths] of user.roots)
        for (const [p, path] of paths) {
          if (!sources.has(p)) sources.set(p, []);
          sources.get(p).push({ root, path });
        }
      user.sources = sources;
      for (const rule of data.catalog.rules) {
        const left = sources.get(rule.left),
          right = sources.get(rule.right);
        if (!left || !right) continue;
        const key = user.id + "|" + rule.id,
          exception = controls.get(key);
        const status = !exception
          ? "Open"
          : data.asOf > exception.until
            ? "Expired"
            : data.asOf < exception.from
              ? "Scheduled"
              : "Covered";
        requireValue(
          findings.length < 10000,
          "More than 10,000 findings. Split the review into smaller batches.",
        );
        findings.push({ key, user, rule, left, right, status, exception });
      }
    }
    const rank = ["Expired", "Open", "Scheduled", "Covered"];
    findings.sort(
      (a, b) =>
        severities.indexOf(a.rule.severity) -
          severities.indexOf(b.rule.severity) ||
        rank.indexOf(a.status) - rank.indexOf(b.status) ||
        a.key.localeCompare(b.key),
    );
    return { people, findings, duplicates };
  }
  function simulate(result, id, removed) {
    const person = result.people.get(id);
    const rights = new Set();
    for (const [k, paths] of person.roots)
      if (!removed.includes(k)) for (const p of paths.keys()) rights.add(p);
    const current = result.findings.filter((f) => f.user.id === id);
    return {
      lost: [...person.sources.keys()].filter((p) => !rights.has(p)),
      resolved: current
        .filter((f) => !rights.has(f.rule.left) || !rights.has(f.rule.right))
        .map((f) => f.rule.id),
      total: current.length,
    };
  }
  function report(data, result) {
    const paths = (list) => list.map((x) => x.path.join(" > ")).join(" | ");
    return csv([
      [
        "as_of",
        "employee_id",
        "name",
        "department",
        "rule",
        "pair",
        "severity",
        "status",
        "left_path",
        "right_path",
        "reviewer",
        "evidence",
        "from",
        "through",
        "control",
        "recommendation",
      ],
      ...result.findings.map(
        ({ user, rule, left, right, status, exception: x }) => [
          data.asOf,
          user.id,
          user.name,
          user.department,
          rule.id,
          rule.title,
          rule.severity,
          status,
          paths(left),
          paths(right),
          x?.owner,
          x?.reference,
          x?.from,
          x?.until,
          x?.control,
          rule.fix,
        ],
      ),
    ]);
  }
  return {
    header,
    csv,
    csvRows,
    fromCSV,
    evaluate,
    simulate,
    report,
    validDate,
    severities,
  };
})();
if (typeof module !== "undefined") module.exports = SoD;
