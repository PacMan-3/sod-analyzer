"use strict";
const { $, html: h, icon, btn, options, download, modal, toast, init } = ui;
let data = structuredClone(sample),
  analysis = SoD.evaluate(data),
  view = "Findings",
  selected,
  source = "Sample data",
  page = 0,
  draft;
let search = "",
  severity = "",
  status = "";
const color = (v) =>
  ({
    Critical: "red",
    High: "amber",
    Medium: "tint",
    Expired: "red",
    Covered: "green",
    Scheduled: "tint",
  })[v] || "";
const tag = (v) => `<span class="tag ${color(v)}">${h(v)}</span>`;
const short = (s) =>
  h(
    s
      .split(/\s+/)
      .map((x) => x[0])
      .slice(0, 2)
      .join(""),
  );
const current = () => analysis.findings.find((f) => f.key === selected);
function shell() {
  $("app").innerHTML =
    `<header class="appbar"><div class="wrap row"><div class="brand"><img src="mark.svg" alt="">SoD Analyzer</div>
 <nav>${["Findings", "Rules", "Assignments"].map((v) => `<button data-action="tab" aria-current="${v === view ? "page" : "false"}">${v}</button>`).join("")}</nav>
 <div class="actions"><span class="local">Offline</span>${btn("open", "Import", "upload", "primary")}</div></div></header>
 <main class="wrap"><div class="row title"><div><h1>${{ Findings: "Access conflicts", Rules: "Conflict rules", Assignments: "Access assignments" }[view]}</h1>
 <div class="meta line"><span class="tag tint">${h(source)}</span><label>As of <input type="date" id="day" value="${h(data.asOf)}"></label></div></div>
 <div class="actions">${btn("save", "Save review", "doc") + btn("report", "Export CSV", "download") + btn("print", "Print", "print")}</div></div>
 <div id="content"></div>
 <footer class="row"><span>Local session · Save a review file to keep changes.</span><div class="actions">${btn("help", "Review guide", "info", "textbtn") + btn("reset", "Restore sample", "restart", "textbtn")}</div></footer></main>`;
  $("day").onchange = (e) => {
    if (!SoD.validDate(e.target.value)) {
      e.target.value = data.asOf;
      return;
    }
    data.asOf = e.target.value;
    refresh();
  };
  if (view === "Findings") findings();
  else catalog();
  printReport();
}
function refresh() {
  analysis = SoD.evaluate(data);
  shell();
}
function findings() {
  const all = analysis.findings,
    n = (fn) => all.filter(fn).length;
  const stats = [
    ["user", "People reviewed", analysis.people.size, ""],
    ["layers", "Conflicts", all.length, "tint"],
    ["warn", "Critical", n((f) => f.rule.severity === "Critical"), "red"],
    ["clock", "Expired controls", n((f) => f.status === "Expired"), "amber"],
  ];
  $("content").innerHTML =
    `<div class="stats">${stats.map(([ic, k, v, c]) => `<div class="panel metric"><span class="glyph ${c}">${icon(ic, 21)}</span><div><small>${k}</small><strong>${v}</strong></div></div>`).join("")}</div>
 <div class="split"><section class="panel board"><div class="toolbar"><label class="search">${icon("search")}<input type="search" id="search" value="${h(search)}" aria-label="Search findings" placeholder="Search people or rules"></label>
 <select aria-label="Severity" id="severity">${options([["", "All severities"], ...SoD.severities], severity)}</select>
 <select aria-label="Control status" id="status">${options([["", "All statuses"], "Open", "Expired", "Covered", "Scheduled"], status)}</select></div>
 <div id="rows"></div></section><section class="panel detail" id="detail" aria-label="Conflict details"></section></div>`;
  $("search").oninput = (e) => {
    search = e.target.value;
    page = 0;
    renderList();
  };
  $("severity").onchange = (e) => {
    severity = e.target.value;
    page = 0;
    renderList();
  };
  $("status").onchange = (e) => {
    status = e.target.value;
    page = 0;
    renderList();
  };
  renderList();
}
function renderList() {
  const rows = analysis.findings.filter(
    ({ rule: r, user: u, status: s }) =>
      (!severity || r.severity === severity) &&
      (!status || s === status) &&
      [r.title, r.id, r.left, r.right, u.id, u.name, u.department]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const size = 8;
  page = Math.max(0, Math.min(page, Math.ceil(rows.length / size) - 1));
  const batch = rows.slice(page * size, (page + 1) * size);
  if (!batch.some((r) => r.key === selected)) selected = batch[0]?.key;
  $("rows").innerHTML =
    `<div class="scroll"><table><thead><tr><th>Employee</th><th>Conflicting duties</th><th>Severity</th><th>Control</th></tr></thead>
 <tbody>${batch.map(({ user: u, rule: r, status: s, key }) => `<tr data-action="select" data-key="${h(key)}" class="${key === selected ? "chosen" : ""}"><td><button class="identity" aria-pressed="${key === selected}"><span class="avatar a${u.id.charCodeAt(u.id.length - 1) % 4}">${short(u.name)}</span><span>${h(u.name)}<small>${h(u.id)}</small></span></button></td><td>${h(r.title)}<small>${h(r.id)}</small></td><td>${tag(r.severity)}</td><td><span class="state ${s}">${s}</span></td></tr>`).join("")}</tbody></table></div>
 ${rows.length ? "" : '<p class="pad">No matching conflicts. Check your filters or review the assignments.</p>'}
 <div class="pager row"><small>${rows.length ? "Showing " + (page * size + 1) + "–" + (page * size + batch.length) + " of " + rows.length : "0 results"}</small><div class="line"><button aria-label="Previous" data-action="prev" ${page === 0 ? "disabled" : ""}>${icon("back", 15)}</button><button aria-label="Next" data-action="next" ${(page + 1) * size >= rows.length ? "disabled" : ""}>${icon("arrow", 15)}</button></div></div>`;
  showDetail();
}
function showDetail() {
  const f = current();
  if (!f) {
    $("detail").innerHTML =
      "<h2>Conflict details</h2><p>Select a matching finding to inspect its access paths.</p>";
    return;
  }
  const { user: u, rule: r, exception: x } = f;
  const trace = (arr, right) =>
    `<div class="trace"><b>${h(right)}</b>${arr
      .map(
        ({ path }) =>
          `<div class="path">${path
            .slice(0, -1)
            .map(h)
            .join(" " + icon("chevron", 13) + " ")}</div>`,
      )
      .join("")}</div>`;
  $("detail").innerHTML =
    `<div class="row"><span class="label">Finding · ${h(r.id)}</span>${tag(r.severity)}</div><h2>${h(r.title)}</h2><div class="person">${h(u.name)} · ${h(u.department)}</div><p>${h(r.why)}</p>
 <div class="sub">Access paths</div><div class="traces">${trace(f.left, r.left)}${trace(f.right, r.right)}</div>
 <div class="sub">Recommended action</div><p>${h(r.fix)}</p>
 <div class="sub row">Compensating control ${tag(f.status)}</div>
 ${x ? `<p>${h(x.control)}</p><small>${h(x.reference)} · ${h(x.owner)}<br>${h(x.from)} to ${h(x.until)}</small>` : "<p>No independent review recorded.</p>"}
 <div class="stack">${btn("simulate", "Simulate access removal", "layers", "primary") + btn("exception", x ? "Edit control" : "Record control", "shield")}</div>`;
}
function simulate() {
  const { user: u } = current();
  modal(
    "Simulate access removal",
    `<p>Choose the assignments to remove for <b>${h(u.name)}</b>. This preview leaves the review unchanged.</p>
 <div class="choices">${[...u.roots.keys()].map((k) => `<label><input type="checkbox" value="${h(k)}">${h(k.replace("role:", "Role · ").replace("grant:", "Direct · "))}</label>`).join("")}</div><div class="notice" id="result" aria-live="polite"></div>`,
  );
  const update = () => {
    const check = [...$("dialog").querySelectorAll("input:checked")].map(
      (x) => x.value,
    );
    const res = SoD.simulate(analysis, u.id, check);
    $("result").innerHTML =
      `<b>${res.resolved.length} of ${res.total} conflicts would clear</b><p>${h(res.resolved.join(", "))}</p>Permissions lost · ${h(res.lost.join(", ") || "None")}${check.length && !res.lost.length ? "<p>Every right is still granted by another assignment.</p>" : ""}`;
  };
  $("dialog")
    .querySelectorAll("input")
    .forEach((i) => (i.onchange = update));
  update();
}
function editControl() {
  const f = current(),
    x = f.exception || {};
  modal(
    "Compensating control",
    `<p>${h(f.user.name)} · ${h(f.rule.id)}. Coverage records a safeguard. The conflicting access stays visible.</p><form id="control">
 ${[
   ["owner", "Independent reviewer", "text"],
   ["reference", "Evidence reference", "text"],
   ["from", "Valid from", "date"],
   ["until", "Valid through", "date"],
 ]
   .map(
     ([k, t, type]) =>
       `<label>${t}<input name="${k}" required type="${type}" maxlength="90" value="${h(x[k] || (k === "from" ? data.asOf : ""))}"></label>`,
   )
   .join("")}
 <label>Control description<input name="control" required maxlength="360" value="${h(x.control)}"></label>
 <p id="problem" role="alert"></p><button class="primary">Save control</button></form>`,
  );
  $("control").onsubmit = (e) => {
    e.preventDefault();
    const x = Object.fromEntries(new FormData(e.target));
    const exceptions = data.exceptions.filter(
      (x) => x.employee !== f.user.id || x.rule !== f.rule.id,
    );
    exceptions.push({ ...x, employee: f.user.id, rule: f.rule.id });
    try {
      SoD.evaluate({ ...data, exceptions });
    } catch {
      $("problem").textContent =
        "Check the reviewer, evidence, description and date range.";
      return;
    }
    data.exceptions = exceptions;
    $("dialog").close();
    refresh();
    toast("Control saved for this session");
  };
}
function catalog() {
  if (view === "Rules") {
    $("content").innerHTML =
      `<section class="panel pad"><h2>Incompatible permissions</h2><p>Each pair triggers one finding per employee, including inherited access.</p>
 ${data.catalog.rules.map((r) => `<details><summary>${tag(r.severity)} &nbsp; ${h(r.id)} · ${h(r.title)}</summary><p><b>${h(r.left)}</b> + <b>${h(r.right)}</b></p><p>${h(r.why)} ${h(r.fix)}</p></details>`).join("")}</section>
 <section class="panel pad"><h2>Role catalogue</h2><div class="scroll"><table><thead><tr><th>Role</th><th>Direct permissions</th><th>Includes roles</th></tr></thead><tbody>${data.catalog.roles.map((r) => `<tr><td>${h(r.id)}</td><td>${h(r.grants.join(", ") || "—")}</td><td>${h(r.inherits.join(", ") || "—")}</td></tr>`).join("")}</tbody></table></div></section>`;
  } else {
    $("content").innerHTML =
      `<section class="panel pad"><h2>${analysis.people.size} employees · ${data.rows.length} assignment rows</h2>
 <p>${analysis.duplicates} duplicate assignments ignored. People with no conflict remain in scope.</p><input type="search" id="lookup" placeholder="Search employees" aria-label="Search employees"><div id="assignments"></div></section>`;
    const update = () => {
      const users = [...analysis.people.values()].filter((u) =>
        (u.name + " " + u.department + " " + u.id)
          .toLowerCase()
          .includes($("lookup").value.toLowerCase()),
      );
      $("assignments").innerHTML =
        `<p>Showing ${Math.min(users.length, 100)} of ${users.length} employees</p>${users
          .slice(0, 100)
          .map(
            (u) =>
              `<details><summary>${h(u.id + " · " + u.name + " · " + u.department)}</summary><p>Assignments · ${[...u.roots.keys()].map(h).join(", ")}</p><p>Effective permissions · ${[...u.sources.keys()].map(h).join(", ")}</p></details>`,
          )
          .join("")}`;
    };
    $("lookup").oninput = update;
    update();
  }
}
function printReport() {
  $("print").innerHTML =
    `<h1>Segregation of duties review</h1><p>${h(data.asOf)} · ${analysis.people.size} employees · ${analysis.findings.length} findings · ${h(source)}</p>
 <p>One finding per person and rule. A compensating control does not remove access.</p>
 ${analysis.findings.map(({ user: u, rule: r, status: s, exception: x, left, right }) => `<section><h3>${h(u.name)} (${h(u.id)}) · ${h(r.id)} · ${r.severity} · ${s}</h3><p>${[...left, ...right].map((p) => p.path.map(h).join(" → ")).join("<br>")}</p><p>${h(r.fix)}</p>${x ? `<p>${h(x.control)} ${h(x.owner)} · ${h(x.reference)} · ${h(x.from)} to ${h(x.until)}</p>` : ""}</section>`).join("")}`;
}
function prepare(candidate, name) {
  const checked = SoD.evaluate(candidate);
  draft = { candidate, name };
  modal(
    "Replace current review?",
    `<p>${checked.people.size} people · ${checked.findings.length} conflicts · ${checked.duplicates} duplicate rows ignored.</p><p>Save your current review before replacing it if you want to keep changes.</p><div class="actions">${btn("replace", "Replace review", "check", "primary") + btn("close", "Cancel")}</div>`,
  );
}
init(
  {
    tab: (b) => {
      view = b.textContent;
      shell();
    },
    next: () => {
      page++;
      renderList();
    },
    prev: () => {
      page--;
      renderList();
    },
    select: (b) => {
      selected = b.dataset.key;
      renderList();
      if (matchMedia("(max-width:960px)").matches)
        $("detail").scrollIntoView({ behavior: "smooth" });
    },
    simulate,
    exception: editControl,
    save: () => download("sod-review.json", JSON.stringify(data, null, 2)),
    report: () =>
      download("sod-findings.csv", SoD.report(data, analysis), "text/csv"),
    reset: () => prepare(structuredClone(sample), "Sample data"),
    replace: () => {
      data = draft.candidate;
      source = draft.name;
      draft = null;
      search = severity = status = "";
      page = 0;
      selected = null;
      view = "Findings";
      $("dialog").close();
      refresh();
    },
    open: () =>
      modal(
        "Import access data",
        `<p>Upload a UTF-8 assignment CSV or a saved JSON review. CSV imports use the built-in roles and rules and start without controls.</p><p>Use one role or one direct permission per row. Up to 5,000 rows and 2 MB.</p><a href="examples/assignments.csv" download>Download sample CSV</a><div class="actions">${btn("import", "Choose file", "upload", "primary") + btn("close", "Cancel")}</div>`,
      ),
    help: () =>
      modal(
        "Review guide",
        `<p>Each finding combines two incompatible permissions. Search by person, rule ID or permission. Open a finding to trace role membership and preview removals.</p><p><b>Covered</b> means an exception is in its recorded validity period. Expired or scheduled controls provide no current coverage. The tool does not verify supporting evidence.</p><p>Use Rules for the policy catalogue. CSV and print include every finding, even when filtered. Save review keeps the full case as JSON on your device.</p>`,
      ),
  },
  (text, name) =>
    prepare(
      /\.csv$/i.test(name)
        ? SoD.fromCSV(text, sample.catalog)
        : JSON.parse(text),
      "Imported data",
    ),
);
shell();
