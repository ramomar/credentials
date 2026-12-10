(() => {
  "use strict";

  const STORAGE_KEY = "resume-builder:v1";
  const PT = 4 / 3; // CSS px per pt
  const PAGE_H = 841.89;
  const BOTTOM_LIMIT = PAGE_H - 30; // lowest point text may reach, in pt

  // Section icons (units are pt).
  const ICONS = {
    person: { w: 6, h: 8.5, rule: "evenodd", d: "M5 2C5 3.1 4.1 4 3 4C1.9 4 1 3.1 1 2C1 .9 1.9 0 3 0C4.1 0 5 .9 5 2ZM3 4.9C6 4.9 6 8.5 6 8.5L0 8.5C0 8.5 0 4.9 3 4.9Z" },
    briefcase: { w: 8, h: 8, rule: "evenodd", d: "M2 2L2 .5C2 .22 2.22 0 2.5 0L5.5 0C5.78 0 6 .22 6 .5L6 2L7 2C7.55 2 8 2.45 8 3L8 7C8 7.55 7.55 8 7 8L1 8C.45 8 0 7.55 0 7L0 3C0 2.45 .45 2 1 2ZM3 2L5 2L5 1L3 1Z" },
    sprout: { w: 9, h: 8, rule: "evenodd", d: "M0 0C0 1.5 .5 4.4 4 4.5L4 8L5 8L5 5C7.5 5.4 9 4 9 2C7.5 1.4 5 2 4.5 3.5C4.5 1.5 3 0 0 0Z" },
    cap: { w: 10, h: 8, rule: "nonzero", d: "M5 0L0 2.5L5 4.75L9 2.9L9 5.5L10 5.5L10 2.5ZM5 6L2 4.5L2 6.5L5 8L8 6.5L8 4.5Z" },
    bolt: { w: 6, h: 9, rule: "nonzero", d: "M4 0L0 5.2L2.7 5.2L2 9L6 3.6L3.3 3.6Z" },
    none: null,
  };
  const ICON_LABELS = { person: "Person", briefcase: "Briefcase", sprout: "Sprout", cap: "Graduation cap", bolt: "Lightning", none: "None" };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (_) { /* storage unavailable */ }
    return normalize(clone(window.DEFAULT_RESUME));
  }
  const newId = () => "s" + Math.random().toString(36).slice(2, 8);
  // Fill in fields added after a resume was first saved (ids, placement) and drop
  // settings that no longer exist. `sidebar` keeps its old name so saved data and
  // JSON files stay compatible; it now holds the contact/list groups.
  function normalize(data) {
    delete data.layout; // the classic two-column layout was removed
    delete data.rowStyle; // no longer configurable: rows are always one contact line
    for (const sec of data.sections) sec.id = sec.id || newId();
    const firstId = data.sections[0] && data.sections[0].id;
    for (const g of data.sidebar) {
      const t = (g.title || "").toLowerCase();
      if (!g.place) g.place = /link|skill/.test(t) && firstId ? `after:${firstId}` : "top";
      if (!g.display) g.display = /skill/.test(t) ? "section" : "row";
      if (!g.icon) g.icon = /skill/.test(t) ? "bolt" : "none";
      delete g.style; // sidebar spacing, classic layout only
    }
    // v2: icon contact lines; location + languages under the first heading;
    // email leads the links line.
    if ((data.version || 1) < 2) {
      const links = data.sidebar.find((g) => /link/i.test(g.title || ""));
      for (const g of data.sidebar) {
        if (/detail|lang/i.test(g.title || "") && g.place === "top" && firstId) g.place = `start:${firstId}`;
        if (links && g !== links) {
          const mails = g.items.filter((i) => (i.url || "").startsWith("mailto:"));
          g.items = g.items.filter((i) => !mails.includes(i));
          links.items.unshift(...mails);
        }
      }
      data.version = 2;
    }
    // v3: location + languages move into the header, below the headline.
    if (data.version < 3) {
      for (const g of data.sidebar) {
        if (/detail|lang/i.test(g.title || "") && (g.place || "").startsWith("start:")) g.place = "header";
      }
      data.version = 3;
    }
    // v4: shorter default PDF file name.
    if (data.version < 4) {
      if (/^\d{4}-.*_-_Software_Engineering$/.test(data.fileName || "")) data.fileName = "Software_Engineering";
      data.version = 4;
    }
    return data;
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* ignore */ }
  }

  // ---------------------------------------------------------------- DOM utils
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (k in node && k !== "list") node[k] = v;
      else node.setAttribute(k, v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }
  // Body text is broken into lines here rather than by the browser: lines never
  // break at hyphens, and word spaces may shrink so a slightly-too-long line still
  // fits (those lines end flush at the edge).
  const MAIN_RIGHT = 555.28; // pt, right edge of the text column
  const BODY_PT = 10.6;
  const SPACE_SHRINK = 0.2; // fraction of a space's width that may be squeezed out
  const ctx = document.createElement("canvas").getContext("2d");
  const widthCache = new Map();
  function textWidth(s) {
    let w = widthCache.get(s);
    if (w === undefined) {
      ctx.font = `400 ${BODY_PT}pt "Resume Sans"`;
      w = ctx.measureText(s).width / PT;
      widthCache.set(s, w);
    }
    return w;
  }
  function breakLines(text, maxPt) {
    const out = [];
    for (const para of text.split("\n")) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push({ text: "", spacing: 0 }); continue; }
      const space = textWidth(" ");
      let line = [words[0]];
      const flush = (last) => {
        const natural = textWidth(line.join(" "));
        const gaps = line.length - 1;
        const spacing = !last && gaps && natural > maxPt ? (maxPt - natural) / gaps : 0;
        out.push({ text: line.join(" "), spacing });
      };
      for (const w of words.slice(1)) {
        const candidate = line.concat(w);
        const natural = textWidth(candidate.join(" "));
        if (natural - (candidate.length - 1) * space * SPACE_SHRINK <= maxPt) line = candidate;
        else { flush(false); line = [w]; }
      }
      flush(true);
    }
    return out;
  }
  function prose(cls, text, leftPt) {
    const node = el("div", { class: cls });
    if (cls.includes("r-bullet")) node.append(el("span", { class: "dot" }, "•"));
    for (const l of breakLines(text, MAIN_RIGHT - leftPt)) {
      const line = el("div", { class: "line" }, l.text || " ");
      if (l.spacing) line.style.wordSpacing = l.spacing.toFixed(3) + "pt";
      node.append(line);
    }
    return node;
  }
  function svgIcon(name) {
    const icon = ICONS[name];
    if (!icon) return null;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${icon.w} ${icon.h}`);
    svg.style.width = icon.w + "pt";
    svg.style.height = icon.h + "pt";
    // Icon is centred at x = 6pt from the column edge, y = middle of the heading line
    svg.style.left = 6 - icon.w / 2 + "pt";
    svg.style.top = `calc(100% - 8.8pt - ${icon.h / 2}pt)`;
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", icon.d);
    path.setAttribute("fill-rule", icon.rule);
    svg.append(path);
    return svg;
  }

  // ---------------------------------------------------------------- Rendering
  function buildUnits() {
    // A unit is one flowable block; `keep` glues it to the next unit.
    const units = [];
    const ids = new Set(state.sections.map((s) => s.id));
    const groupsAt = (place) => state.sidebar.filter((g) =>
      g.place === place ||
      (place === "top" && !["top", "header"].includes(g.place) && !ids.has(g.place.split(":")[1])));
    // Consecutive "row" groups at one spot are merged into one contact line.
    // `keep` glues the groups to what follows (used for groups placed under a heading).
    const pushGroups = (place, keep = false) => {
      let rows = [];
      const flush = () => {
        if (rows.length) units.push(...rowUnits(rows).map((u) => ({ ...u, keep: keep || u.keep })));
        rows = [];
      };
      for (const g of groupsAt(place)) {
        if (!g.items.some((i) => i.text.trim())) continue;
        if (g.display === "section") { flush(); units.push(...groupUnits(g)); } else rows.push(g);
      }
      flush();
    };

    pushGroups("top");
    for (const sec of state.sections) {
      units.push({ node: heading(sec.title, sec.icon), keep: true });
      pushGroups(`start:${sec.id}`, true);

      if (sec.kind === "text") {
        if (sec.text.trim()) units.push({ node: prose("r-block r-text", sec.text.trim(), 58) });
        pushGroups(`after:${sec.id}`);
        continue;
      }
      for (const entry of sec.entries) {
        const bullets = entry.bullets.map((b) => b.trim()).filter(Boolean);
        const desc = (entry.description || "").trim();
        const head = el("div", { class: "r-block r-entry-head" + (entry.dates ? "" : " no-dates") },
          el("h4", {}, entry.title),
          entry.dates ? el("div", { class: "dates" }, entry.dates) : null);
        units.push({ node: head, keep: !!(desc || bullets.length) });
        if (desc) units.push({ node: prose("r-block r-desc", desc, 58) });
        for (const b of bullets) units.push({ node: prose("r-block r-bullet", b, 81.8) });
      }
      pushGroups(`after:${sec.id}`);
    }
    // Merge keep-with-next runs into chunks
    const chunks = [];
    let cur = [];
    for (const u of units) {
      cur.push(u.node);
      if (!u.keep) { chunks.push(cur); cur = []; }
    }
    if (cur.length) chunks.push(cur);
    return chunks;
  }

  function heading(title, iconName) {
    const h = el("div", { class: "r-block r-heading" }, el("h2", {}, title));
    const icon = svgIcon(iconName);
    if (icon) h.append(icon);
    return h;
  }
  function itemNode(i, cls) {
    return i.url ? el("a", { class: cls + " link", href: i.url }, i.text) : el("span", { class: cls }, i.text);
  }
  // A group shown as a section — heading plus "a · b · c" items.
  function groupUnits(g) {
    const items = g.items.filter((i) => i.text.trim());
    if (!items.length) return [];
    const list = [];
    items.forEach((i, n) => {
      // Zero-width space after the dot lets long lists wrap between items.
      if (n) list.push(el("span", { class: "sep" }, "·"), "\u200b");
      list.push(itemNode(i, "chip"));
    });
    return [
      { node: heading(g.title, g.icon), keep: true },
      { node: el("div", { class: "r-block r-inline-list" }, list) },
    ];
  }

  // Small stroke icons for contact items (10×10 viewBox).
  // Paths only (no circle/rect), so the PDF exporter can redraw them as-is.
  const MINI = {
    pin: ["M5 9.4S1.6 6.3 1.6 4a3.4 3.4 0 0 1 6.8 0c0 2.3-3.4 5.4-3.4 5.4Z", "M6.2 4a1.2 1.2 0 1 1-2.4 0a1.2 1.2 0 1 1 2.4 0Z"],
    mail: ["M1.6 1.8h6.8a1 1 0 0 1 1 1v4.4a1 1 0 0 1-1 1H1.6a1 1 0 0 1-1-1V2.8a1 1 0 0 1 1-1Z", "M1.2 2.6 5 5.5l3.8-2.9"],
    phone: ["M2 1h2l.8 2.2-1.3.9a5.5 5.5 0 0 0 2.4 2.4l.9-1.3L9 6v2a1 1 0 0 1-1 1A7 7 0 0 1 1 2a1 1 0 0 1 1-1Z"],
    globe: ["M9.3 5a4.3 4.3 0 1 1-8.6 0a4.3 4.3 0 1 1 8.6 0Z", "M6.9 5a1.9 4.3 0 1 1-3.8 0a1.9 4.3 0 1 1 3.8 0Z", "M.7 5h8.6"],
    linkedin: ["M2.1.7h5.8a1.4 1.4 0 0 1 1.4 1.4v5.8a1.4 1.4 0 0 1-1.4 1.4H2.1A1.4 1.4 0 0 1 .7 7.9V2.1A1.4 1.4 0 0 1 2.1.7Z", "M3.1 4.4v2.9M3.1 2.8v.05M5 7.3V4.4m0 1.5c0-.9.6-1.5 1.3-1.5s1.2.5 1.2 1.4v1.5"],
    code: ["M3.4 2.6 1 5l2.4 2.4M6.6 2.6 9 5 6.6 7.4"],
    doc: ["M2.6.7h4.8a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1V1.7a1 1 0 0 1 1-1Z", "M3.4 3.4h3.2M3.4 5h3.2M3.4 6.6h2"],
    chat: ["M1 1.4h8v5.4H4.6L2.6 8.8v-2H1Z"],
  };
  function miniIcon(name) {
    const span = el("span", { class: "mini" });
    span.innerHTML = `<svg viewBox="0 0 10 10">${MINI[name].map((d) => `<path d="${d}"/>`).join("")}</svg>`;
    return span;
  }
  function iconFor(item, group) {
    const u = (item.url || "").toLowerCase();
    if (!u) return /lang/i.test(group.title) ? "chat" : "pin";
    if (u.startsWith("mailto:")) return "mail";
    if (u.startsWith("tel:")) return "phone";
    // Match on the address, or on the label ("LinkedIn", "GitHub"…) for custom domains.
    // (A *.github.io site is a portfolio, so only github.com counts in the address.)
    const label = item.text.toLowerCase();
    const has = (domains, words) => domains.some((d) => u.includes(d)) || words.test(label);
    if (has(["linkedin.com"], /linkedin/)) return "linkedin";
    if (has(["github.com", "gitlab.com"], /github|gitlab/)) return "code";
    if (has(["medium.com", "substack.com", "dev.to"], /medium|substack|blog/)) return "doc";
    return "globe";
  }
  // Runs of plain (non-link) items become one phrase: "Lisbon, Portugal".
  function itemRuns(items) {
    const runs = [];
    for (const i of items) {
      const last = runs[runs.length - 1];
      if (!i.url && last && !last[0].url) last.push(i); else runs.push([i]);
    }
    return runs;
  }
  // One contact line: each item (or run of plain items) gets a small icon.
  function rowUnits(groups) {
    const parts = [];
    for (const g of groups) {
      for (const run of itemRuns(g.items.filter((i) => i.text.trim()))) {
        const text = run.map((i) => i.text).join(", ");
        const node = itemNode({ text, url: run[0].url }, "contact-text");
        parts.push(el("span", { class: "contact" }, miniIcon(iconFor(run[0], g)), node), "\u200b");
      }
    }
    return [{ node: el("div", { class: "r-block r-contacts" }, parts) }];
  }

  function newPage(first) {
    const page = el("section", { class: "page" + (first ? " first" : "") });
    if (first) {
      const header = el("div", { class: "r-header" },
        el("div", { class: "r-name" }, state.name),
        state.title ? el("div", { class: "r-title" }, state.title) : null);
      const inHeader = state.sidebar.filter((g) => g.place === "header" && g.items.some((i) => i.text.trim()));
      if (inHeader.length) {
        const line = rowUnits(inHeader)[0].node;
        line.classList.remove("r-block");
        header.append(line);
      }
      page.append(header);
    }
    const main = el("div", { class: "r-main" });
    page.append(main);
    return { page, main };
  }

  function paginate(target) {
    target.innerHTML = "";
    const limit = BOTTOM_LIMIT * PT;
    let cur = newPage(true);
    target.append(cur.page);
    // Page 1 content starts a fixed gap below the header, however tall it is.
    const header = cur.page.querySelector(".r-header");
    cur.main.style.top = (header.offsetTop + header.offsetHeight) / PT + 22.4 + "pt";
    const bottom = (m) => m.offsetTop + m.offsetHeight;

    for (const chunk of buildUnits()) {
      const hadContent = cur.main.childElementCount > 0;
      if (!hadContent) chunk[0].classList.add("page-top");
      cur.main.append(...chunk);
      if (bottom(cur.main) > limit + 0.5 && hadContent) {
        chunk.forEach((n) => n.remove());
        cur = newPage(false);
        target.append(cur.page);
        chunk[0].classList.add("page-top");
        cur.main.append(...chunk);
      }
    }
    return target.childElementCount;
  }

  const measure = document.getElementById("measure");
  const pagesEl = document.getElementById("pages");
  const scaler = document.getElementById("scaler");
  const preview = document.getElementById("preview");
  const statusEl = document.getElementById("status");

  function renderPreview() {
    const count = paginate(measure);
    pagesEl.replaceChildren(...measure.children);
    statusEl.textContent = `${count} page${count === 1 ? "" : "s"} · A4`;
    fitPreview();
  }
  function fitPreview() {
    const pageW = 595.28 * PT;
    const scale = Math.min(1, (preview.clientWidth - 48) / pageW);
    pagesEl.style.transform = `scale(${scale})`;
    pagesEl.style.transformOrigin = "top left";
    scaler.style.width = pageW * scale + "px";
    scaler.style.height = pagesEl.offsetHeight * scale + "px";
  }
  let timer;
  function changed() {
    save();
    clearTimeout(timer);
    timer = setTimeout(renderPreview, 120);
  }
  window.addEventListener("resize", fitPreview);

  // ---------------------------------------------------------------- Editor
  const editor = document.getElementById("editor");

  function input(label, value, onInput, opts = {}) {
    const ctl = opts.multiline
      ? el("textarea", { rows: opts.rows || 3, placeholder: opts.placeholder || "" })
      : el("input", { type: "text", placeholder: opts.placeholder || "" });
    ctl.value = value || "";
    ctl.addEventListener("input", () => {
      onInput(ctl.value);
      if (opts.summary) {
        const label = ctl.closest("details")?.querySelector(":scope > summary .summary-text");
        if (label) label.textContent = ctl.value || "Untitled";
      }
      changed();
    });
    return el("label", {}, label, opts.hint ? el("span", { class: "hint" }, opts.hint) : null, ctl);
  }
  function select(label, value, options, onChange) {
    const s = el("select", {}, Object.entries(options).map(([v, t]) => el("option", { value: v }, t)));
    s.value = value;
    s.addEventListener("change", () => { onChange(s.value); changed(); });
    return el("label", {}, label, s);
  }
  function moveBtns(list, i) {
    const mv = (d) => (e) => {
      e.preventDefault();
      const j = i + d;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      structural();
    };
    return [
      el("button", { class: "icon", title: "Move up", onclick: mv(-1), disabled: i === 0 }, "↑"),
      el("button", { class: "icon", title: "Move down", onclick: mv(1), disabled: i === list.length - 1 }, "↓"),
      el("button", { class: "icon danger", title: "Remove", onclick: (e) => {
        e.preventDefault();
        if (confirm("Remove this item?")) { list.splice(i, 1); structural(); }
      } }, "✕"),
    ];
  }
  function card(title, open, actions, body, key) {
    const d = el("details", { class: "card" },
      el("summary", {}, el("span", { class: "summary-text" }, title), actions),
      el("div", { class: "card-body" }, body));
    if (openState.has(key) ? openState.get(key) : open) d.open = true;
    d.addEventListener("toggle", () => openState.set(key, d.open));
    return d;
  }
  const openState = new Map();

  const itemsToText = (items) => items.map((i) => (i.url ? `${i.text} | ${i.url}` : i.text)).join("\n");
  const textToItems = (txt) => txt.split("\n").filter((l) => l.trim()).map((l) => {
    const k = l.lastIndexOf("|");
    if (k === -1) return { text: l.trim() };
    const url = l.slice(k + 1).trim();
    return url ? { text: l.slice(0, k).trim(), url } : { text: l.slice(0, k).trim() };
  });

  function buildEditor() {
    const parts = [];

    parts.push(el("div", { class: "group-title" }, "Header"));
    parts.push(el("div", { class: "card" }, el("div", { class: "card-body", style: "padding-top:12px" },
      el("div", { class: "row" },
        input("Name", state.name, (v) => (state.name = v)),
        input("Headline", state.title, (v) => (state.title = v))),
      input("PDF file name", state.fileName, (v) => (state.fileName = v), { hint: "suggested name when saving the PDF" }))));

    parts.push(el("div", { class: "group-title" }, "Sections"));
    state.sections.forEach((sec, si) => {
      const body = [
        el("div", { class: "row" },
          input("Title", sec.title, (v) => (sec.title = v), { summary: true }),
          select("Icon", sec.icon, ICON_LABELS, (v) => (sec.icon = v))),
        select("Type", sec.kind, { text: "Paragraph", entries: "Entries (jobs, schools…)" }, (v) => {
          sec.kind = v; structural();
        }),
      ];
      if (sec.kind === "text") {
        body.push(input("Text", sec.text, (v) => (sec.text = v), { multiline: true, rows: 6 }));
      } else {
        sec.entries.forEach((en, ei) => {
          body.push(card(en.title || "Untitled entry", false, moveBtns(sec.entries, ei), [
            input("Title", en.title, (v) => (en.title = v), { placeholder: "Role at Company, City", summary: true }),
            input("Dates", en.dates, (v) => (en.dates = v), { placeholder: "Jan 2020 — Dec 2022" }),
            input("Description", en.description, (v) => (en.description = v), { multiline: true, rows: 2, hint: "optional paragraph" }),
            input("Bullets", en.bullets.join("\n"), (v) => (en.bullets = v.split("\n")),
              { multiline: true, rows: Math.max(4, en.bullets.length * 3), hint: "one bullet per line" }),
          ], `entry:${si}:${ei}`));
        });
        body.push(el("button", { class: "add", onclick: () => {
          sec.entries.push({ title: "New entry", dates: "", description: "", bullets: [] });
          openState.set(`entry:${si}:${sec.entries.length - 1}`, true);
          structural();
        } }, "+ Add entry"));
      }
      parts.push(card(sec.title || "Untitled section", false, moveBtns(state.sections, si), body, `sec:${si}`));
    });
    parts.push(el("button", { class: "add", onclick: () => {
      state.sections.push({ id: newId(), title: "New Section", icon: "none", kind: "entries", text: "", entries: [] });
      openState.set(`sec:${state.sections.length - 1}`, true);
      structural();
    } }, "+ Add section"));

    const places = { header: "Header, below the headline", top: "Top, above all sections" };
    for (const sec of state.sections) {
      places[`start:${sec.id}`] = `Under the “${sec.title}” heading`;
      places[`after:${sec.id}`] = `After “${sec.title}”`;
    }
    parts.push(el("div", { class: "group-title" }, "Details & lists"));
    state.sidebar.forEach((g, gi) => {
      parts.push(card(g.title || "Untitled group", false, moveBtns(state.sidebar, gi), [
        el("div", { class: "row" },
          input("Title", g.title, (v) => (g.title = v), { summary: true }),
          select("Placement", places[g.place] ? g.place : "top", places, (v) => (g.place = v))),
        el("div", { class: "row" },
          select("Show as", g.display, { row: "Contact line (with icons)", section: "Section (heading + items)" }, (v) => {
            g.display = v; structural();
          }),
          g.display === "section" ? select("Icon", g.icon, ICON_LABELS, (v) => (g.icon = v)) : el("span")),
        input("Items", itemsToText(g.items), (v) => (g.items = textToItems(v)), {
          multiline: true, rows: Math.max(3, g.items.length + 1),
          hint: "one per line · add “ | https://…” or “ | mailto:…” to make it a link",
        }),
      ], `side:${gi}`));
    });
    parts.push(el("button", { class: "add", onclick: () => {
      state.sidebar.push({ title: "New Group", place: "top", display: "row", icon: "none", items: [] });
      openState.set(`side:${state.sidebar.length - 1}`, true);
      structural();
    } }, "+ Add group"));

    editor.replaceChildren(...parts);
  }

  function structural() {
    buildEditor();
    changed();
  }

  // ---------------------------------------------------------------- Toolbar
  const pdfBtn = document.getElementById("btn-pdf");
  pdfBtn.addEventListener("click", async () => {
    clearTimeout(timer);
    renderPreview(); // make sure the latest edits are laid out
    pdfBtn.disabled = true;
    pdfBtn.textContent = "Building PDF…";
    try {
      await window.exportResumePdf([...pagesEl.children], {
        fileName: state.fileName || state.name || "resume",
        title: state.title, author: state.name,
      });
    } catch (err) {
      alert("PDF export failed: " + err.message);
    } finally {
      pdfBtn.disabled = false;
      pdfBtn.textContent = "Download PDF";
    }
  });
  document.getElementById("btn-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: (state.fileName || "resume") + ".json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const fileInput = document.getElementById("file-import");
  document.getElementById("btn-import").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const f = fileInput.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.sections) || !Array.isArray(data.sidebar)) throw new Error("Missing sections/sidebar");
      state = normalize(data);
      openState.clear();
      structural();
    } catch (err) {
      alert("Could not load that file: " + err.message);
    }
    fileInput.value = "";
  });
  document.getElementById("btn-reset").addEventListener("click", () => {
    if (!confirm("Replace all content with the sample resume?")) return;
    state = normalize(clone(window.DEFAULT_RESUME));
    openState.clear();
    structural();
  });

  // ---------------------------------------------------------------- Boot
  save(); // persist any upgrade normalize() applied to an older saved resume
  buildEditor();
  Promise.all([
    document.fonts.load('400 10pt "Resume Sans"'),
    document.fonts.load('600 10pt "Resume Sans"'),
  ]).catch(() => {}).then(() => document.fonts.ready).then(renderPreview);
})();
