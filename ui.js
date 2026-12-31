"use strict";
const ui = (() => {
  const $ = (id) => document.getElementById(id);
  const html = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const paths = {
    download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    upload: "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5",
    shield: "M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8.5 11.5 11 14l4.5-5",
    search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0M15 15l6 6",
    user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-7 16-7 16 0v2",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
    flag: "M5 22V3q4-2 8 0t7 0v11q-4 2-7 0t-8 0",
    arrow: "M4 12h16m-7-7 7 7-7 7",
    back: "M20 12H4l7-7m-7 7 7 7",
    chevron: "m9 6 6 6-6 6",
    check: "m4 12 5 5L20 6",
    warn: "M12 3 2 21h20zM12 10v4m0 3v1",
    close: "M5 5l14 14M5 19 19 5",
    restart: "M4 11a8 8 0 1 1 2 7M4 4v7h7",
    doc: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6",
    print: "M6 9V3h12v6M6 18H2V9h20v9h-4M6 14h12v8H6zM18 11h1",
    layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v1",
    list: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
  };
  const icon = (name, w = 17) =>
    `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const btn = (action, label, ico, cls = "") =>
    `<button type="button" data-action="${action}" class="${cls}">${ico ? icon(ico) : ""}${html(label)}</button>`;
  const options = (items, current) =>
    items
      .map((v) => {
        const [key, name] = Array.isArray(v) ? v : [v, v];
        return `<option value="${html(key)}" ${String(key) === String(current) ? "selected" : ""}>${html(name)}</option>`;
      })
      .join("");
  function download(name, content, type = "application/json") {
    const url = URL.createObjectURL(
      new Blob([content], { type: type + ";charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function modal(title, body) {
    const el = $("dialog");
    el.innerHTML = `<div class="row"><h2 id="dialog-title">${html(title)}</h2><button class="close" aria-label="Close dialog" data-action="close">${icon("close")}</button></div>${body}`;
    if (!el.open) el.showModal();
  }
  function toast(message) {
    const e = $("toast");
    e.textContent = message;
    e.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (e.hidden = true), 4700);
  }
  function init(actions, load) {
    const input = $("file");
    document.addEventListener("click", (e) => {
      const target = e.target.closest("[data-action]");
      if (!target) return;
      const op = target.dataset.action;
      if (op === "close") $("dialog").close();
      else if (op === "import") input.click();
      else if (op === "print") window.print();
      else if (Object.hasOwn(actions, op)) actions[op](target);
    });
    input.addEventListener("change", async () => {
      const f = input.files[0];
      input.value = "";
      if (!f) return;
      try {
        if (f.size > 2 * 1024 * 1024)
          throw Error("Use a file smaller than 2 MB.");
        const text = new TextDecoder("utf-8", { fatal: true }).decode(
          await f.arrayBuffer(),
        );
        load(text, f.name);
      } catch (err) {
        modal(
          "Could not open file",
          `<p>${html(err.message)}</p><p>Your current case is unchanged.</p>`,
        );
      }
    });
  }
  return { $, html, icon, btn, options, download, modal, toast, init };
})();
