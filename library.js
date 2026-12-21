import { t, english, count as quantity } from "./i18n.js";
// Only the public JSON enters this index. Keep bookmarks local, without storing article text.
const key = "roam-shelf-v1";
const saved = new Set();
try {
  const values = JSON.parse(localStorage.getItem(key));
  if (Array.isArray(values)) values.forEach(id => saved.add(id));
} catch { /* Private mode keeps a session shelf. */ }

function idFor(item) {
  if (item.region) return JSON.stringify(["trips", item.period, item.region]);
  if (item.stage) return JSON.stringify(["projects", item.title]);
  const type = ["阶段目标","进行中","已达成"].includes(item.kind) ? "目标" : item.kind;
  return JSON.stringify([type, item.period, item.title]);
}

export const bookmarked = item => saved.has(idFor(item));
export function toggleBookmark(item) {
  const id = idFor(item);
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try { localStorage.setItem(key, JSON.stringify([...saved])); } catch {}
}

export function catalogue(data) {
  const result = [];
  for (const section of ["projects", "milestones", "study", "trips"]) {
    for (const entry of data[section] || []) {
      const text = [entry.title, entry.region, entry.summary, entry.performance, entry.body,
        entry.note, entry.kind, entry.period, entry.updated, entry.status];
      for (const block of entry.detail || entry.gallery || []) text.push(block.text, block.caption);
      for (const event of entry.events || []) text.push(event.date, event.place, event.note);
      result.push({section, entry, title:entry.title || entry.region, date:entry.period || entry.updated || "",
        text:text.concat(text.map(english)).join(" ").toLowerCase()});
    }
  }
  return result.sort((a,b) => b.date.localeCompare(a.date));
}

export function readingShelf(records) {
  const byKey = new Map(records.map(record => [idFor(record.entry), record]));
  return [...saved].reverse().map(key => byKey.get(key)).filter(Boolean);
}

export function initFinder({ records, read, element, icon }) {
  const open = document.querySelector("#find");
  const dialog = document.querySelector("#finder");
  const input = dialog.querySelector("input");
  const results = dialog.querySelector(".matches");
  const count = dialog.querySelector("output");
  const filters = dialog.querySelector(".scopes");
  const names = { all:"全部", projects:"项目", milestones:"里程碑", trips:"旅途", study:"文章" };
  let scope = "all";
  function render() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = records().filter(row => (scope === "all" || row.section === scope)
      && terms.every(term => row.text.includes(term)));
    const first = terms[0];
    if (first) matches.sort((a,b) =>
      Number(t(b.title).toLowerCase().includes(first)) - Number(t(a.title).toLowerCase().includes(first)));
    results.replaceChildren();
    count.textContent = quantity(matches.length, "条记录", "entry", "entries");
    for (const row of matches) {
      const button = element("button", "match");
      button.type = "button";
      const item = row.entry;
      button.append(element("span","match-type",names[row.section]),
        element("strong","",row.title), element("time","",row.date), icon("arrow"));
      const stops = [...new Set((item.events || []).map(event=>t(event.place)))].join(" · ");
      const summary = stops || t(item.summary || item.body || item.note);
      if (summary) button.append(element("small","",summary.replace(/^### /gm,"")));
      button.onclick = () => { dialog.close(); read(row); };
      results.append(button);
    }
    if (!matches.length) results.append(element("p","empty","没有匹配的档案。试试地名、项目名或年份。"));
    results.scrollTop = 0;
    for (const filter of filters.children) filter.setAttribute("aria-pressed",String(filter.value === scope));
  }
  for (const [value, name] of Object.entries(names)) {
    const button = element("button","archive-tag",name);
    button.value = value;
    button.onclick = () => {scope = value; render();};
    filters.append(button);
  }
  function launch() {
    if (document.querySelector("dialog[open], .room-frame.expanded") || open.disabled) return;
    for (const filter of filters.children) filter.textContent = t(names[filter.value]);
    input.value = "";
    scope = "all";
    render();
    dialog.showModal();
    input.focus();
  }
  open.onclick = launch;
  input.oninput = render;
  dialog.querySelector(".close-search").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  };
  dialog.onkeydown = event => {
    if (event.isComposing) return;
    if (event.target === input && event.key === "Enter") {
      event.preventDefault();
      results.querySelector("button")?.click();
    }
    if (!["ArrowUp","ArrowDown"].includes(event.key)) return;
    if (event.target !== input && !results.contains(event.target)) return;
    event.preventDefault();
    const down = event.key === "ArrowDown";
    if (event.target === input) (down ? results.firstElementChild : results.lastElementChild)?.focus();
    else (down ? event.target.nextElementSibling : event.target.previousElementSibling)?.focus();
    if (!down && event.target === results.firstElementChild) input.focus();
  };
  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest("dialog, input, textarea, select, [contenteditable]")) return;
    event.preventDefault();
    launch();
  });
}
