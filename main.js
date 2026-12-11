import { downloadModel } from "./model.js";

const routes = {
  now: { title: "工作室", icon: "home" },
  works: {
    title: "项目看板", icon: "projects", intro: "在做的作品、当前阶段和已经验证的结果。",
    panel: "在册项目", action: "翻看项目签", scene: "下午的光照在图纸看板和岭南建筑样件上。",
  },
  books: {
    title: "财务账簿", icon: "books", intro: "按月翻阅公开的资金与收入结构。",
    panel: "月度账页", action: "翻开账页", scene: "绿罩台灯旁，一本线装账簿摊在木桌上。",
  },
  spend: {
    title: "开销抽屉", icon: "spend", intro: "生活与创作开销，按月收在这一格。",
    panel: "收据夹", action: "看看收据", scene: "暮色里的木抽屉半开着，里面是夹好的各类票据。",
  },
  trips: {
    title: "旅行地图", icon: "trips", intro: "去过的地方和还在计划里的行程。",
    panel: "旅途明信片", action: "翻看明信片", scene: "旧地图、明信片和旅行箱放在同一扇窗里。",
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
let activeProject = 0;
let tripFilter = "全部";
let data;
let dataState = "loading";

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
  return Object.hasOwn(routes, fragment) ? fragment : "now";
}

function overviewCard(id, label, value) {
  const card = element("a", "overview-card");
  card.href = "#" + id;
  card.dataset.route = id;
  const title = element("span", "card-label");
  title.append(icon(routes[id].icon), label);
  card.append(title, element("strong", "", value), icon("arrow"));
  return card;
}

function renderOverview() {
  document.querySelector("#current-period").textContent = chineseMonth(data.period);
  document.querySelector("#dispatch-copy").textContent = data.dispatch;
  document.querySelector("#overview-asof").textContent = "更新于 " + data.updated;
  const tripCount = data.trips.filter((trip) => trip.status === "已到访").length;
  const hasTripPlan = data.trips.some((trip) => trip.status === "计划");
  document.querySelector("#overview-cards").replaceChildren(
    overviewCard("works", "项目", data.projects.length + " 个在册"),
    overviewCard("books", "财务", "资金结构"),
    overviewCard("spend", "开销", "支出分类"),
    overviewCard("trips", "旅途", tripCount ? tripCount + " 条到访记录" : hasTripPlan ? "行程草案" : "待记录"),
  );
}

function selectTag(label, activate) {
  const button = element("button", "archive-tag", label);
  button.type = "button";
  button.addEventListener("click", activate);
  return button;
}

function projectCard(project) {
  const card = element("article", "project-paper");
  const top = element("div", "paper-heading");
  top.append(element("h3", "", project.title), element("span", "paper-badge", project.kind));
  const steps = element("ol", "project-steps");
  steps.setAttribute("aria-label", "项目阶段");
  stages.forEach((stage, index) => {
    const step = element("li", index < project.stage ? "reached" : "", stage);
    if (index === project.stage - 1) step.setAttribute("aria-current", "step");
    steps.append(step);
  });
  const result = element("div", "project-result");
  result.append(element("h4", "", "已验证的结果"), element("p", "", project.performance));
  card.append(top, element("p", "paper-date", "更新于 " + chineseMonth(project.updated)),
    element("p", "project-summary", project.summary), steps, result);
  return card;
}

function projectBoard() {
  if (!data.projects.length) {
    archiveBody.replaceChildren(element("p", "empty", "看板上暂时没有公开项目。"));
    return;
  }
  const meta = element("p", "panel-meta", data.projects.length + " 个在册 · " +
    data.projects.filter((project) => project.stage >= 3).length + " 个已达到内部可玩");
  const tags = element("div", "archive-tags project-tags");
  tags.setAttribute("role", "group");
  tags.setAttribute("aria-label", "选择项目");
  const content = element("div");
  content.setAttribute("aria-live", "polite");
  const tabs = data.projects.map((project, index) => selectTag(project.title, () => showProject(index)));

  function showProject(index) {
    activeProject = index;
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
    content.replaceChildren(projectCard(data.projects[index]));
  }

  tags.append(...tabs);
  archiveBody.replaceChildren(meta, tags, content);
  showProject(Math.min(activeProject, data.projects.length - 1));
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

function ledger(id) {
  const reports = (id === "books" ? data.finance : data.expenses)
    .slice().sort((a, b) => b.period.localeCompare(a.period));
  const meta = element("div", "report-controls");
  const label = element("label", "", "账期");
  const select = element("select");
  for (const report of reports) {
    const option = element("option", "", chineseMonth(report.period));
    option.value = report.period;
    select.append(option);
  }
  const newestPublished = reports.find((report) => report.rows.length);
  select.value = periodSelection.get(id) ?? newestPublished?.period ?? reports[0]?.period ?? "";
  select.disabled = !reports.length;
  label.append(select);
  const summary = element("span", "panel-meta");
  meta.append(label, summary);
  const content = element("div", "report-content");
  content.setAttribute("aria-live", "polite");
  const privacy = element("p", "archive-note");
  privacy.append(icon("lock"), "金额与流水保留在私人账簿");

  function showPeriod() {
    const report = reports.find((entry) => entry.period === select.value);
    const count = report?.rows.length || 0;
    summary.textContent = count ? count + " 条记录" : "";
    if (!count) {
      content.replaceChildren(element("p", "empty", report ? "这个月暂时没有公开记录。" : "暂时没有公开账期。"));
      return;
    }
    content.replaceChildren(id === "books" ? ledgerTable(report.rows) : receipts(report.rows));
  }

  select.addEventListener("change", () => {
    periodSelection.set(id, select.value);
    showPeriod();
  });
  archiveBody.replaceChildren(meta, content, privacy);
  showPeriod();
}

function travelJournal() {
  const entries = [...data.trips].sort((a, b) => b.period.localeCompare(a.period));
  const filters = element("div", "archive-tags travel-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "筛选旅途状态");
  const list = element("div", "postcards");
  list.setAttribute("aria-live", "polite");
  const states = ["全部", "已到访", "计划"];
  const tags = states.map((state) => selectTag(state, () => showTrips(state)));

  function showTrips(state) {
    tripFilter = state;
    tags.forEach((tag, index) => tag.setAttribute("aria-pressed", String(states[index] === state)));
    const cards = entries.filter((trip) => state === "全部" || state === trip.status).map((trip) => {
      const postcard = element("article", "postcard");
      const stamp = element("span", "postcard-stamp");
      stamp.dataset.status = trip.status;
      stamp.append(icon("pin"), trip.status);
      const top = element("div", "postcard-heading");
      const text = element("div");
      text.append(element("h3", "", trip.region), element("p", "paper-date", chineseMonth(trip.period)));
      top.append(text, stamp);
      postcard.append(top, element("p", "postcard-note", trip.note));
      return postcard;
    });
    if (!cards.length) cards.push(element("p", "empty", "这一格还没有旅途记录。"));
    list.replaceChildren(...cards);
  }
  filters.append(...tags);
  archiveBody.replaceChildren(filters, list);
  showTrips(tripFilter);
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
    art.src = `./assets/window-${id}-720.webp`;
    const label = element("span", "window-link-label");
    label.append(icon(route.icon), route.title, icon("arrow"));
    link.append(art, label);
    windowNav.append(link);
  }
}

function setWindow(id, route) {
  if (archive.dataset.room === id) return;
  archive.dataset.room = id;
  document.querySelector("#archive-icon").replaceChildren(icon(route.icon));
  archiveTitle.textContent = route.title;
  document.querySelector("#archive-intro").textContent = route.intro;
  document.querySelector("#panel-icon").replaceChildren(icon(route.icon));
  panelTitle.textContent = route.panel;
  windowAction.querySelector("span").textContent = route.action;

  const art = element("img", "window-art");
  art.alt = route.scene;
  art.width = 1440;
  art.height = 960;
  art.sizes = "(max-width: 740px) 94vw, (max-width: 1120px) 57vw, 800px";
  art.srcset = `./assets/window-${id}-720.webp 720w, ./assets/window-${id}-1440.webp 1440w`;
  art.src = `./assets/window-${id}-720.webp`;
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
  const id = currentRoute();
  const route = routes[id];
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
  else ledger(id);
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
window.addEventListener("hashchange", () => {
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
const lightButton = document.querySelector("#lighting");
lightButton.addEventListener("click", () => {
  const night = room.dataset.light !== "night";
  room.dataset.light = night ? "night" : "day";
  lightButton.setAttribute("aria-pressed", String(night));
  lightButton.title = night ? "切换日间灯光" : "切换夜间灯光";
  lightButton.setAttribute("aria-label", lightButton.title);
  lightButton.querySelector("use").setAttribute("href", night ? "#i-sun" : "#i-moon");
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

loadVisibleModel(room, () => import("./room.js"), "./assets/workshop-diorama.glb?v=desk-surface-fix");
loadVisibleModel(document.querySelector("#portrait-view"), () => import("./scene.js"),
  "./assets/roam-operator.glb?v=painted-cartoon", "low");
