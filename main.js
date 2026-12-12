import { downloadModel } from "./model.js";
import { travelMap, visitedPlaces } from "./travel-map.js";

const routes = {
  now: { title: "工作室", icon: "home" },
  works: {
    title: "项目看板", icon: "projects", intro: "查看进行中的现案，或翻阅旧案存档。",
    panel: "在册项目", action: "翻看项目签", scene: "江边船坞里，工匠正在搭建木船，船身露出一排弯曲的肋骨。",
  },
  books: {
    title: "财务账簿", icon: "books", intro: "按月查看资金、收入和生活与创作开销。",
    panel: "月度账页", action: "翻开账页", scene: "临江的账房里，桌上摊着账簿，旁边摆着算盘和茶盏。",
  },
  milestones: {
    title: "里程碑", icon: "milestones", intro: "从阶段目标到每一期经营报告。",
    panel: "阶段档案", action: "查看进展", scene: "石阶沿山路向上延伸，远处的塔俯瞰珠江。",
  },
  trips: {
    title: "旅行地图", icon: "trips", intro: "拖动旋转，滚轮或双指缩放。点地名翻看旅途记录。",
    panel: "到访记录", action: "查看旅途",
  },
  study: {
    title: "书房", icon: "study", intro: "写成篇的文章，和随手记下的感悟。",
    panel: "文章与感悟", action: "翻阅文稿", scene: "暮色中的窗棂旁，油灯照亮了书架和摊开的笔记。",
  },
};
const stages = ["设定", "样件", "内部可玩", "公开试玩"];
const home = document.querySelector("#home");
const archive = document.querySelector("#archive");
const archiveTitle = document.querySelector("#archive-title");
const archiveBody = document.querySelector("#archive-body");
const windowNav = document.querySelector("#window-nav");
const windowAction = document.querySelector("#window-action");
const panelTitle = document.querySelector("#panel-title");
const periodSelection = new Map();
const projectSelection = new Map();
let data;
let dataState = "loading";
let activeTravelMap;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}

function chineseMonth(period) {
  const [year, month] = period.split("-");
  return year + " 年 " + Number(month) + " 月";
}

function currentRoute() {
  const fragment = location.hash.slice(1);
  if (fragment === "spend") return "books";
  return Object.hasOwn(routes, fragment) ? fragment : "now";
}

const visitedRooms = new Set();
try {
  for (const id of (localStorage.getItem("roam-windows") || "").split(",")) {
    if (id === "spend") visitedRooms.add("books");
    else if (routes[id]?.panel) visitedRooms.add(id);
  }
} catch { /* Session-only stamps when local storage is unavailable. */ }

function stampWindows(id) {
  if (data && routes[id].panel && !visitedRooms.has(id)) {
    visitedRooms.add(id);
    try { localStorage.setItem("roam-windows", [...visitedRooms].join(",")); } catch {}
  }
  const cards = document.querySelectorAll(".overview-card");
  for (const card of cards) {
    card.querySelector(".window-stamp").hidden = !visitedRooms.has(card.dataset.route);
  }
  document.querySelector("#stamp-total").textContent = cards.length
    ? "已探访 " + visitedRooms.size + " / " + cards.length : "";
}

// Try a second resolution before hiding an unavailable illustration.
function protectArt(image) {
  const candidates = image.srcset.split(",").map(item => item.trim().split(" ")[0]).filter(Boolean);
  function recover() {
    const failed = new URL(image.currentSrc || image.src, document.baseURI);
    const alternate = candidates.find(src => new URL(src, document.baseURI).pathname !== failed.pathname);
    image.removeAttribute("srcset");
    image.onerror = () => { image.style.visibility = "hidden"; };
    failed.searchParams.set("retry", "1");
    image.src = alternate || failed.href;
  }
  image.onerror = recover;
  if (image.complete && !image.naturalWidth && image.isConnected) recover();
}
document.querySelectorAll(".room-art, .operator-poster, .operator-identity img").forEach(protectArt);

function loadPhoto(image, src, unavailable, preview = false) {
  const original = "./" + src;
  const compact = preview && document.documentElement.hasAttribute("data-previews")
    && src.startsWith("assets/projects/") && src.endsWith(".png");
  image.onerror = () => {
    image.onerror = unavailable;
    image.src = compact ? original : original + "?retry=1";
  };
  image.src = compact ? original.replace(/\.png$/, ".preview.webp") : original;
}

// The skyline doubles as a preview of the room being explored.
const panorama = document.querySelector(".masthead .river");
for (const spot of document.querySelectorAll(".room .hotspot")) {
  function previewRoom() { panorama.dataset.route = spot.dataset.route; }
  function clearPreview() { delete panorama.dataset.route; }
  spot.addEventListener("pointerenter", previewRoom);
  spot.addEventListener("pointerleave", clearPreview);
  spot.addEventListener("focus", previewRoom);
  spot.addEventListener("blur", clearPreview);
  spot.addEventListener("click", clearPreview);
}

function overviewCard(id, label, value) {
  const card = element("a", "overview-card");
  card.href = "#" + id;
  card.dataset.route = id;
  const title = element("span", "card-label");
  title.append(icon(routes[id].icon), label);
  const art = element("img");
  art.alt = "";
  art.sizes = "(max-width: 580px) 46vw, (max-width: 1424px) 23vw, 320px";
  art.srcset = `./assets/window-${id}-720.webp 720w, ./assets/window-${id}-1440.webp 1440w`;
  art.src = "./assets/window-" + id + "-720.webp";
  art.loading = "lazy";
  protectArt(art);
  const stamp = element("span", "window-stamp");
  stamp.append(icon(routes[id].icon), "已访");
  card.append(art, stamp, title, element("strong", "", value), icon("arrow"));
  return card;
}

function renderOverview() {
  document.querySelector("#current-period").textContent = chineseMonth(data.period);
  document.querySelector("#dispatch-copy").textContent = data.dispatch;
  document.querySelector("#overview-asof").textContent = "更新于 " + data.updated;
  const tripCount = data.trips.filter((trip) => trip.status === "已到访").length;
  const hasTripPlan = data.trips.some((trip) => trip.status === "计划");
  const inProgress = data.projects.filter((project) => project.kind.startsWith("现案 · ")).length;
  const reportCount = (data.milestones || []).filter(item => item.kind === "阶段报告").length;
  document.querySelector("#overview-cards").replaceChildren(
    overviewCard("works", "项目看板", inProgress ? inProgress + " 个进行中" : data.projects.length + " 个在册"),
    overviewCard("books", "财务账簿", "资金与开销"),
    overviewCard("milestones", "里程碑", reportCount ? reportCount + " 期阶段报告" : "阶段目标"),
    overviewCard("trips", "旅行地图", tripCount ? tripCount + " 篇手记" : hasTripPlan ? "行程草案" : "待记录"),
    overviewCard("study", "书房", data.study?.length ? data.study.length + " 篇文稿" : "文章与感悟"),
  );
}

function selectTag(label, activate) {
  const button = element("button", "archive-tag", label);
  button.type = "button";
  button.addEventListener("click", activate);
  return button;
}

function projectCard(project, archived = false) {
  const card = element("article", "project-paper");
  const top = element("div", "paper-heading");
  const badge = element("span", "paper-badge", project.kind.replace(/^(现案|旧案) · /, ""));
  const date = element("p", "paper-date", (archived ? "最后记录于 " : "更新于 ") + chineseMonth(project.updated));
  if (archived) top.append(date, badge);
  else top.append(element("h4", "", project.title), badge);
  card.append(top);
  if (!archived) card.append(date);
  card.append(element("p", "project-summary", project.summary));
  if (archived) {
    card.append(element("p", "project-archive-stage", "存案时阶段 · " + stages[project.stage - 1]));
  } else {
    const steps = element("ol", "project-steps");
    steps.setAttribute("aria-label", "项目阶段");
    stages.forEach((stage, index) => {
      const step = element("li", index < project.stage ? "reached" : "", stage);
      if (index === project.stage - 1) step.setAttribute("aria-current", "step");
      steps.append(step);
    });
    card.append(steps);
  }
  const result = element("div", "project-result");
  result.append(element(archived ? "h4" : "h5", "", "已验证的结果"), element("p", "", project.performance));
  if (archived) card.append(result);
  const count = project.gallery?.filter(block => block.src).length;
  const read = selectTag("阅读项目档案" + (count ? " · " + count + " 张配图" : "") + "　→", () => openReader(project));
  read.classList.add("reader-open");
  card.append(read);
  return card;
}

function photosForPlace(trip, event) {
  const photos = (trip.detail || []).filter(block => block.src);
  if (!event) return photos;
  return photos.filter(photo => {
    const separator = photo.caption.indexOf("｜");
    if (separator < 0) return trip.events?.length === 1;
    return photo.caption.slice(0, separator).trim() === event.place;
  });
}

function openReader(entry, isTrip = false, selectedEvent = null, collection = null) {
  const list = collection?.list ?? (isTrip ? data.trips.filter(t => t.status === entry.status) :
    data.projects.filter(p => p.kind.split(" · ")[0] === entry.kind.split(" · ")[0]));
  let index = list.indexOf(entry);
  const dialog = element("dialog", "archive-reader");
  dialog.dataset.type = isTrip ? "trip" : "project";
  dialog.setAttribute("aria-labelledby", "reader-title");
  const bar = element("header", "reader-bar");
  const back = selectTag("返回" + (collection?.label || (currentRoute() === "study" ? "书房" : isTrip ? "地图" : "看板")), () => dialog.close());
  const size = selectTag("大字", () => {
    size.setAttribute("aria-pressed", String(dialog.classList.toggle("large-type")));
  });
  size.setAttribute("aria-pressed", "false");
  const number = element("span");
  bar.append(back, number, size);
  const page = element("article", "reader-page");
  const footer = element("footer", "reader-footer");
  const previous = selectTag("", () => show(index - 1));
  const next = selectTag("", () => show(index + 1));
  footer.append(previous, next);
  footer.hidden = list.length < 2;
  dialog.append(bar, page, footer);

  function show(i, wholeTrip = false) {
    index = i;
    const item = list[i];
    const active = isTrip && !wholeTrip && item.events?.length > 1 && item.events.includes(selectedEvent)
      ? selectedEvent : null;
    const title = isTrip ? (active?.place ?? item.region) : item.title;
    const heading = element("h2", "", title);
    heading.id = "reader-title";
    heading.tabIndex = -1;
    const date = chineseMonth(isTrip ? (active?.date ?? item.period) : (item.updated || item.period));
    const type = isTrip ? "旅行手记" : item.kind;
    number.textContent = (collection?.label || (isTrip ? "旅途" : "项目")) + "  " + (i + 1) + " / " + list.length;
    page.replaceChildren(element("p", "reader-meta", type + "　／　" + date), heading);
    const blocks = active ? photosForPlace(item, active) : (isTrip ? item.detail : item.gallery) || [];
    if (collection) {
      for (const paragraph of item.body.split(/\n\s*\n/)) {
        const section = paragraph.startsWith("### ");
        page.append(element(section ? "h3" : "p", "", section ? paragraph.slice(4) : paragraph));
      }
    } else if (isTrip) {
      const visits = item.events || [];
      if (visits.length) {
        const route = element("details", "reader-route");
        const stops = [...new Set(visits.map(event => event.place))];
        const label = stops.join(" · ");
        route.append(element("summary", "", label + "　／　" + visits.length + " 条足迹"));
        const timeline = element("ol");
        for (const event of visits) {
          const stop = element("li");
          if (event === active) stop.setAttribute("aria-current", "location");
          stop.append(element("strong", "", event.place + " · " + event.date), element("p", "", event.note));
          timeline.append(stop);
        }
        route.append(timeline);
        page.append(route);
      }
      if (active) {
        page.append(element("p", "", active.note));
      } else if (!blocks.some(b => b.text)) page.append(element("p", "", item.note));
    } else {
      page.append(element("p", "", item.summary));
      const result = element("section", "reader-result");
      result.append(element("h3", "", stages[item.stage - 1] + " · 已验证的结果"), element("p", "", item.performance));
      page.append(result);
    }
    const photos = blocks.filter(block => block.src);
    for (const block of blocks) {
      if ("text" in block) {
        page.append(element("p", "", block.text));
        continue;
      }
      const figure = element("figure");
      const button = element("button", "reader-image");
      button.type = "button";
      const image = element("img");
      image.alt = block.caption || title;
      image.loading = "lazy";
      if (!isTrip) {
        button.classList.add("project-plate");
        image.width = 1600;
        image.height = 900;
      }
      image.decoding = "async";
      function readPhoto() {
        button.setAttribute("aria-label", "放大查看 · " + image.alt);
        button.replaceChildren(image);
        button.onclick = () => openGallery(title, photos, photos.indexOf(block));
        loadPhoto(image, block.src, () => {
          button.textContent = "图片加载失败 · 点击重试";
          button.setAttribute("aria-label", "重新加载 · " + image.alt);
          button.onclick = readPhoto;
        }, true);
      }
      readPhoto();
      figure.append(button, element("figcaption", "", block.caption || title));
      page.append(figure);
    }
    if (active) {
      page.append(selectTag("阅读全文 · " + item.region, () => show(i, true)));
    }
    previous.disabled = i === 0;
    next.disabled = i === list.length - 1;
    previous.textContent = previous.disabled ? "已是首篇" : "← " + (list[i-1].region || list[i-1].title);
    next.textContent = next.disabled ? "已是末篇" : (list[i+1].region || list[i+1].title) + " →";
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }
  document.body.append(dialog);
  show(index);
  present(dialog);
}

function present(dialog) {
  const origin = document.activeElement;
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  }, { once: true });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.showModal();
}

function openGallery(title, photos, start) {
  const dialog = element("dialog", "project-gallery");
  const header = element("header");
  const heading = element("h3", "", title);
  heading.id = "project-gallery-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  const close = selectTag("关闭", () => dialog.close());
  header.append(heading, close);

  const figure = element("figure");
  const image = element("img");
  const missing = element("p", "empty", "这张配图暂时无法加载。");
  const caption = element("figcaption");
  const controls = element("div", "gallery-controls");
  const previous = selectTag("上一张", () => show(index - 1));
  const next = selectTag("下一张", () => show(index + 1));
  const counter = element("span");
  counter.setAttribute("aria-live", "polite");
  controls.append(previous, counter, next);
  const viewport = element("div", "gallery-viewport");
  const zoom = selectTag("放大", () => {
    const expanded = viewport.classList.toggle("zoomed");
    zoom.textContent = expanded ? "适应" : "放大";
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  });
  header.insertBefore(zoom, close);
  viewport.append(image);
  figure.append(viewport, missing, caption);
  dialog.append(header);
  controls.hidden = photos.length === 1;
  dialog.append(figure, controls);
  let index = 0;

  function show(nextIndex) {
    index = Math.max(0, Math.min(photos.length - 1, nextIndex));
    const photo = photos[index];
    viewport.classList.remove("zoomed");
    zoom.textContent = "放大";
    zoom.disabled = false;
    missing.hidden = true;
    image.hidden = false;
    image.alt = photo.caption || "项目配图";
    loadPhoto(image, photo.src, () => {
      zoom.disabled = true;
      image.hidden = true;
      missing.hidden = false;
    });
    caption.textContent = photo.caption;
    counter.textContent = (index + 1) + " / " + photos.length;
    previous.disabled = index === 0;
    next.disabled = index === photos.length - 1;
  }
  missing.append(selectTag("重新加载", () => show(index)));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
  let touch;
  image.addEventListener("touchstart", event => { touch = event.touches.length === 1 ? event.touches[0] : null; });
  image.addEventListener("touchend", event => {
    if (!touch || event.touches.length || viewport.classList.contains("zoomed")) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(end.clientY - touch.clientY) * 1.5) show(index - Math.sign(dx));
    touch = null;
  });
  document.body.append(dialog);
  show(start);
  present(dialog);
}

function projectSection(label, meta) {
  const group = element("section", "project-group");
  const heading = element("header", "project-group-heading");
  heading.append(element("h3", "project-group-title", label), element("span", "panel-meta", meta));
  group.append(heading);
  return group;
}

function projectGroup(label, description, projects) {
  const group = projectSection(label, [description, projects.length + " 项"].filter(Boolean).join(" · "));
  const tags = element("div", "archive-tags project-tags");
  tags.setAttribute("role", "group");
  tags.setAttribute("aria-label", "选择" + label);
  const content = element("div");
  content.setAttribute("aria-live", "polite");
  const tabs = projects.map((project, index) => selectTag(project.title, () => showProject(index)));

  function showProject(index) {
    projectSelection.set(label, index);
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
    content.replaceChildren(projectCard(projects[index]));
  }

  tags.append(...tabs);
  group.append(tags, content);
  showProject(Math.min(projectSelection.get(label) ?? 0, projects.length - 1));
  return group;
}

function archivedProjects(projects) {
  const group = projectSection("旧案", projects.length + " 项");
  const directory = element("ul", "project-archive");
  for (const project of projects) {
    const item = element("li");
    const details = element("details");
    const summary = element("summary");
    summary.append(element("span", "", project.title), icon("down"));
    details.append(summary, projectCard(project, true));
    item.append(details);
    directory.append(item);
  }
  group.append(directory);
  return group;
}

function projectBoard() {
  const current = [];
  const archived = [];
  const other = [];
  for (const project of data.projects) {
    if (project.kind.startsWith("现案 · ")) current.push(project);
    else if (project.kind.startsWith("旧案 · ")) archived.push(project);
    else other.push(project);
  }
  const groups = [];
  if (current.length) groups.push(projectGroup("现案", "进行中", current));
  if (archived.length) groups.push(archivedProjects(archived));
  if (other.length) groups.push(projectGroup("其他记录", "", other));
  archiveBody.replaceChildren(...(groups.length ? groups :
    [element("p", "empty", "看板上暂时没有公开项目。")]));
}

function ledgerTable(rows) {
  const table = element("table", "ledger");
  const head = element("thead");
  const headingRow = element("tr");
  for (const label of ["分类", "项目", "状态"]) {
    const field = element("th", "", label);
    field.scope = "col";
    headingRow.append(field);
  }
  head.append(headingRow);
  const body = element("tbody");
  for (const row of rows) {
    const line = element("tr");
    const category = element("th", "", row.category);
    category.scope = "row";
    const status = element("td", "ledger-status");
    status.append(element("span", "paper-badge", row.status));
    line.append(category, element("td", "", row.item), status);
    body.append(line);
  }
  table.append(head, body);
  return table;
}

function receipts(rows) {
  const list = element("ul", "receipts");
  for (const row of rows) {
    const receipt = element("li", "receipt");
    receipt.append(element("strong", "", row.category), element("span", "paper-badge", row.status),
      element("p", "", row.item));
    list.append(receipt);
  }
  return list;
}

function collection(id) {
  const study = id === "study";
  const entries = data[id] || [];
  const readings = study ? data.trips.filter(t => t.detail?.some(b => b.text) && t.status === "已到访").slice(0, 3) : [];
  const filters = study
    ? [["全部", entries], ["文章", entries.filter(e => e.kind === "文章")], ["感悟", entries.filter(e => e.kind === "感悟")]]
    : [["全部", entries], ["阶段目标", entries.filter(e => e.kind !== "阶段报告")], ["阶段报告", entries.filter(e => e.kind === "阶段报告")]];
  const tabs = element("div", "archive-tags");
  const content = element("div", "folio-list");
  content.setAttribute("aria-live", "polite");
  const controls = filters.map(([label, list], i) => selectTag(label, () => show(i)));
  tabs.append(...controls);
  function show(index) {
    const [label, list] = filters[index];
    controls.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
    content.replaceChildren();
    if (!list.length) content.append(element("p", "empty", index ? "暂时没有公开的" + label + "。" :
      study ? "书房还没有公开的文章和感悟。" : "尚未记录阶段目标和报告。"));
    for (const item of list) {
      const row = element("button", "folio-entry");
      row.type = "button";
      row.dataset.kind = item.kind;
      const meta = element("span", "folio-meta");
      meta.append(element("span", "paper-badge", item.kind), chineseMonth(item.period));
      row.append(meta, element("strong", "", item.title), icon("arrow"));
      if (study || item.kind === "阶段报告") {
        row.append(element("span", "folio-excerpt", item.body.replace(/^### /gm, "")));
      }
      row.onclick = () => openReader(item, false, null, { list, label: study ? "书房" : "里程碑" });
      content.append(row);
    }
    if (!index && readings.length) {
      content.append(element("h3", "reading-label", "旅途选读"));
      for (const trip of readings) {
        const row = element("button", "reading-link");
        row.type = "button";
        row.append(element("span", "", trip.region), element("time", "", trip.period), icon("arrow"));
        row.onclick = () => openReader(trip, true);
        content.append(row);
      }
    }
  }
  archiveBody.replaceChildren(tabs, content);
  show(0);
}

function ledger() {
  const expenses = location.hash === "#spend";
  const tabs = element("div", "archive-tags ledger-tabs");
  for (const [href, name] of [["#books", "资金与收入"], ["#spend", "开销"]]) {
    const link = element("a", "archive-tag", name);
    link.href = href;
    if (href === (expenses ? "#spend" : "#books")) link.setAttribute("aria-current", "page");
    tabs.append(link);
  }
  const periods = [...new Set([...data.finance, ...data.expenses].map(entry => entry.period))].sort().reverse();
  const source = expenses ? data.expenses : data.finance;
  const reports = periods.map(period => source.find(r => r.period === period) || { period, rows: [] });
  const meta = element("div", "report-controls");
  const label = element("label", "", "账期");
  const select = element("select");
  for (const report of reports) {
    const option = element("option", "", chineseMonth(report.period));
    option.value = report.period;
    select.append(option);
  }
  const newestPublished = reports.find((report) => report.rows.length);
  select.value = periodSelection.get("books") ?? newestPublished?.period ?? reports[0]?.period ?? "";
  select.disabled = !reports.length;
  label.append(select);
  const summary = element("span", "panel-meta");
  const arrows = element("div", "period-pager");
  const earlier = selectTag("‹", () => turnPeriod(1));
  const later = selectTag("›", () => turnPeriod(-1));
  earlier.setAttribute("aria-label", "上一个账期");
  later.setAttribute("aria-label", "下一个账期");
  function turnPeriod(step) {
    select.selectedIndex += step;
    select.dispatchEvent(new Event("change"));
  }
  arrows.append(earlier, later);
  arrows.hidden = reports.length < 2;
  meta.append(label, summary, arrows);
  const content = element("div", "report-content");
  content.setAttribute("aria-live", "polite");
  const privacy = element("p", "archive-note");
  privacy.append(icon("lock"), "金额与流水保留在私人账簿");

  function showPeriod() {
    const report = reports.find((entry) => entry.period === select.value);
    const count = report?.rows.length || 0;
    earlier.disabled = select.selectedIndex >= reports.length - 1;
    later.disabled = select.selectedIndex <= 0;
    summary.textContent = count ? count + " 条记录" : "";
    if (!count) {
      content.replaceChildren(element("p", "empty", report ? "这个月暂时没有公开记录。" : "暂时没有公开账期。"));
      return;
    }
    content.replaceChildren(expenses ? receipts(report.rows) : ledgerTable(report.rows));
  }

  select.addEventListener("change", () => {
    periodSelection.set("books", select.value);
    showPeriod();
  });
  archiveBody.replaceChildren(tabs, meta, content, privacy);
  showPeriod();
}

function tripCard(trip, selectedEvent = null) {
  const card = element("button", "postcard postcard-front");
  card.type = "button";
  const stamp = element("span", "postcard-stamp");
  stamp.dataset.status = trip.status;
  stamp.append(icon("pin"), trip.status);
  const top = element("span", "postcard-heading");
  const heading = element("span");
  heading.append(element("span", "postcard-title", trip.region),
    element("span", "paper-date", chineseMonth(selectedEvent?.date ?? trip.period)));
  top.append(heading, stamp);
  const images = photosForPlace(trip, selectedEvent);
  const count = images.length;
  if (count) {
    const strip = element("img", "trip-strip");
    loadPhoto(strip, images[0].src, () => strip.remove());
    strip.alt = images[0].caption;
    card.append(strip);
  }
  const action = (trip.status === "已到访" ? "阅读游记" : "查看计划") + (count ? " · " + count + " 张配图" : "");
  card.append(top);
  if (!selectedEvent || trip.events.length === 1) card.append(element("span", "postcard-note", trip.note));
  card.append(element("span", "postcard-action", action + "　→"));
  card.onclick = () => openReader(trip, true, selectedEvent);
  return card;
}

function travelJournal() {
  const entries = [...data.trips].sort((a, b) => b.period.localeCompare(a.period));
  const places = visitedPlaces(entries);
  const placeField = element("label", "trip-place-field", "到访地点");
  const placePicker = element("select");
  placePicker.append(element("option", "", "全部地点"));
  places.forEach((place) => placePicker.append(element("option", "", place.name)));
  placePicker.addEventListener("change", () => choosePlace(places[placePicker.selectedIndex - 1] ?? null));
  placeField.append(placePicker);
  placeField.hidden = !places.length;
  const panel = element("div", "postcards");
  const map = travelMap(places, choosePlace);
  activeTravelMap = map;
  document.querySelector("#window-picture").replaceChildren(map.node);

  function choosePlace(place) {
    placePicker.selectedIndex = places.indexOf(place) + 1;
    map.select(place);
    if (!place) {
      if (!places.length) {
        panel.replaceChildren(element("p", "empty", "暂无已标注的到访地。"));
        return;
      }
      const visits = entries.filter(t => t.status === "已到访" && t.events?.length);
      const counter = element("div", "trip-count", places.length + " 处足迹　·　" + visits.length + " 篇手记");
      const preview = element("div", "travel-sample");
      let position = 0;
      const draw = selectTag("换一张", () => {
        position = (position + 1 + Math.floor(Math.random() * (visits.length - 1))) % visits.length;
        preview.replaceChildren(tripCard(visits[position]));
      });
      draw.hidden = visits.length <= 1;
      counter.append(draw);
      preview.setAttribute("aria-live", "polite");
      preview.append(tripCard(visits[position]));
      panel.replaceChildren(counter, preview);
      return;
    }
    const visits = [...place.visits].sort((a, b) => b.event.date.localeCompare(a.event.date));
    const timeline = element("section", "trip-timeline");
    timeline.append(element("h3", "", place.name));
    const record = element("div", "postcards");
    record.setAttribute("aria-live", "polite");

    function showVisit(index) {
      const { event, trip } = visits[index];
      const date = element("time", "", event.date);
      date.dateTime = event.date;
      const story = element("p", "", event.note);
      record.replaceChildren(date, story, tripCard(trip, event));
    }

    if (visits.length > 1) {
      const field = element("label", "trip-place-field", "到访记录");
      const picker = element("select");
      visits.forEach(({ event }) => picker.append(element("option", "", event.date + " · " + event.note)));
      picker.addEventListener("change", () => showVisit(picker.selectedIndex));
      field.append(picker);
      timeline.append(field);
    }
    timeline.append(record);
    panel.replaceChildren(timeline);
    showVisit(0);
  }

  const extras = element("div", "trip-extras");
  const groups = [
    ["未标注记录", entries.filter((trip) => trip.status === "已到访" && !trip.events?.length)],
    ["旅行计划", entries.filter((trip) => trip.status === "计划")],
  ];
  for (const [label, trips] of groups) {
    if (!trips.length) continue;
    const details = element("details");
    const picker = element("select");
    picker.setAttribute("aria-label", label);
    trips.forEach((trip) => picker.append(element("option", "", trip.region + " · " + trip.period)));
    const card = element("div");
    card.append(tripCard(trips[0]));
    picker.addEventListener("change", () => card.replaceChildren(tripCard(trips[picker.selectedIndex])));
    details.append(element("summary", "", label + " · " + trips.length + " 项"), picker, card);
    extras.append(details);
  }
  archiveBody.replaceChildren(placeField, panel, extras);
  choosePlace(null);
}

function windowLinks() {
  for (const [id, route] of Object.entries(routes)) {
    if (id === "now") continue;
    const link = element("a", "window-link");
    link.dataset.route = id;
    link.href = "#" + id;
    const art = element("img");
    art.alt = "";
    art.loading = "lazy";
    art.width = 720;
    art.height = 480;
    art.sizes = "100px";
    art.srcset = `./assets/window-${id}-720.webp 720w, ./assets/window-${id}-1440.webp 1440w`;
    art.src = `./assets/window-${id}-720.webp`;
    protectArt(art);
    const label = element("span", "window-link-label");
    label.append(icon(route.icon), route.title, icon("arrow"));
    link.append(art, label);
    windowNav.append(link);
  }
}

function setWindow(id, route) {
  const artId = id === "books" && location.hash === "#spend" ? "spend" : id;
  if (archive.dataset.art === artId) return;
  archive.dataset.art = artId;
  archive.dataset.room = id;
  document.querySelector("#archive-icon").replaceChildren(icon(route.icon));
  archiveTitle.textContent = route.title;
  document.querySelector("#archive-intro").textContent = route.intro;
  document.querySelector("#panel-icon").replaceChildren(icon(route.icon));
  panelTitle.textContent = route.panel;
  windowAction.querySelector("span").textContent = route.action;
  if (id === "trips") {
    document.querySelector("#window-picture").replaceChildren();
    return;
  }

  const art = element("img", "window-art");
  art.alt = artId === "spend" ? "江边果摊上，摊主正把鲜果包好。" : route.scene;
  art.width = 1440;
  art.height = 960;
  art.sizes = "(max-width: 740px) 94vw, (max-width: 1120px) 57vw, 800px";
  art.srcset = `./assets/window-${artId}-720.webp 720w, ./assets/window-${artId}-1440.webp 1440w`;
  art.src = `./assets/window-${artId}-720.webp`;
  protectArt(art);
  document.querySelector("#window-picture").replaceChildren(art);
}

function loadingMessage() {
  if (dataState !== "error") return element("p", "empty", "正在读取公开档案…");
  const message = element("p", "empty", "公开档案暂时无法读取。");
  const retry = element("button", "text-action", "重试");
  retry.type = "button";
  retry.addEventListener("click", loadData);
  message.append(retry);
  return message;
}

function renderRoute({ focus = false } = {}) {
  document.querySelectorAll(".project-gallery[open], .archive-reader[open]").forEach(dialog => dialog.close());
  activeTravelMap?.dispose();
  activeTravelMap = undefined;
  const id = currentRoute();
  const route = routes[id];
  stampWindows(id);
  home.hidden = id !== "now";
  archive.hidden = id === "now";
  document.title = id === "now" ? "叶记经营所 · ROAM & CO." : route.title + " · 叶记经营所";
  for (const link of document.querySelectorAll(".topnav [data-route], .window-nav [data-route]")) {
    if (link.dataset.route === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (id === "now") {
    if (focus) document.querySelector("#main").focus({ preventScroll: true });
    return;
  }
  setWindow(id, route);
  const updated = document.querySelector("#archive-date");
  updated.hidden = !data;
  if (data) {
    updated.dateTime = data.updated;
    updated.textContent = "档案更新于 " + data.updated;
  }
  if (!data) archiveBody.replaceChildren(loadingMessage());
  else if (id === "works") projectBoard();
  else if (id === "trips") travelJournal();
  else if (id === "books") ledger();
  else collection(id);
  if (focus) archiveTitle.focus({ preventScroll: true });
}

async function loadData() {
  dataState = "loading";
  document.querySelector("#data-error").hidden = true;
  renderRoute();
  try {
    const response = await fetch("./life.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    data = await response.json();
    renderOverview();
    dataState = "ready";
  } catch {
    data = undefined;
    dataState = "error";
    document.querySelector("#data-error").hidden = false;
  }
  renderRoute();
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-route]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  renderRoute({ focus: true });
  window.scrollTo(0, 0);
});
window.addEventListener("hashchange", event => {
  const finance = ["#books", "#spend"];
  if (finance.includes(new URL(event.oldURL).hash) && finance.includes(location.hash)) {
    renderRoute();
    document.querySelector(".ledger-tabs [aria-current]")?.focus({ preventScroll: true });
    return;
  }
  renderRoute({ focus: true });
  window.scrollTo(0, 0);
});
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#main").focus();
});
document.querySelector("#retry").addEventListener("click", loadData);
windowAction.addEventListener("click", () => {
  panelTitle.focus({ preventScroll: true });
  panelTitle.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
});
const archiveWindow = document.querySelector(".archive-window");
new IntersectionObserver(([entry]) => {
  archiveWindow.toggleAttribute("data-in-view", entry.isIntersecting);
}).observe(archiveWindow);

const room = document.querySelector("#room");
const paperSwitch = document.querySelector("#paper-switch");
paperSwitch.addEventListener("click", () => {
  const hidden = room.toggleAttribute("data-no-labels");
  paperSwitch.setAttribute("aria-pressed", String(hidden));
  paperSwitch.textContent = hidden ? "显示纸签" : "收起纸签";
});
const switches = [document.querySelector("#lighting"), document.querySelector("#mode-switch")];
function applyLighting(night) {
  room.dataset.light = night ? "night" : "day";
  document.body.toggleAttribute("data-night", night);
  document.querySelector('meta[name="theme-color"]').content = night ? "#182f35" : "#fff9e8";
  for (const button of switches) {
    button.setAttribute("aria-pressed", String(night));
    button.title = night ? "切换日间灯光" : "切换夜间灯光";
    button.setAttribute("aria-label", button.title);
    button.querySelector("use").setAttribute("href", night ? "#i-sun" : "#i-moon");
  }
}
try { applyLighting(localStorage.getItem("roam-light") === "night"); } catch { applyLighting(false); }
for (const button of switches) button.addEventListener("click", () => {
  applyLighting(room.dataset.light !== "night");
  try { localStorage.setItem("roam-light", room.dataset.light); } catch { /* Private browsing */ }
});

windowLinks();
loadData();
function loadVisibleModel(container, module, path, priority = "auto") {
  const retry = container.querySelector(".model-retry");

  async function load() {
    retry.disabled = true;
    retry.textContent = "正在加载…";
    try {
      const [{ mount }, model] = await Promise.all([module(), downloadModel(path, priority)]);
      await mount(container, model);
      retry.hidden = true;
    } catch (error) {
      container.dataset["3d"] = "off";
      retry.hidden = error?.name !== "ModelDownloadError";
      console.warn("3D preview unavailable", error);
    } finally {
      retry.disabled = false;
      retry.textContent = "重试 3D";
    }
  }

  retry.addEventListener("click", load);
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    load();
  }, { rootMargin: "120px" });
  observer.observe(container);
}

loadVisibleModel(room, () => import("./room.js"), "./assets/workshop-diorama.glb?v=river-studio");
loadVisibleModel(document.querySelector("#portrait-view"), () => import("./scene.js"),
  "./assets/roam-operator.glb?v=river-artist", "low");
