import { en, t, count as quantity, initLanguage, loadEnglish } from "./i18n.js";
import { bookmarked, catalogue, initFinder, readingShelf, toggleBookmark } from "./library.js";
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
    title: "旅行地图", icon: "trips", intro: "拖动旋转，双指或滚轮缩放。点地名读游记。",
    panel: "到访记录", action: "查看旅途",
  },
  study: {
    title: "书房", icon: "study", intro: "写成篇的文章，和随手记下的感悟。",
    panel: "文章与感悟", action: "翻阅文稿", scene: "暮色中的窗棂旁，油灯照亮了书架和摊开的笔记。",
  },
  mail: {
    title: "给我写信", icon: "mail", intro: "聊聊游戏、旅途，或是你最近在做的事。",
    panel: "叶记经营所", action: "写邮件", scene: "临江的红信箱旁，灯下放着一封盖了火漆的信。",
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
let records = [];
let tripYear = "";
let studyView = "全部";
let galleryStrip;
let studioArchive;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = t(text);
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

const englishMonth = new Intl.DateTimeFormat("en", {year:"numeric", month:"long", timeZone:"UTC"});
function displayMonth(period) {
  const [year, month] = period.split("-");
  if (en) return englishMonth.format(Date.UTC(+year, +month-1));
  return year + " 年 " + Number(month) + " 月";
}

function currentRoute() {
  const fragment = location.hash.slice(1);
  if (fragment === "spend") return "books";
  if (fragment === "guestbook") return "mail";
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
    ? (en ? "Visited " : "已探访 ") + visitedRooms.size + " / " + cards.length : "";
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
  title.append(icon(routes[id].icon), t(label));
  const art = element("img");
  art.alt = "";
  art.sizes = "(max-width: 580px) 46vw, (max-width: 1424px) 23vw, 320px";
  art.srcset = `./assets/window-${id}-720.webp 720w, ./assets/window-${id}-1440.webp 1440w`;
  art.src = "./assets/window-" + id + "-720.webp";
  art.loading = "lazy";
  protectArt(art);
  const stamp = element("span", "window-stamp");
  stamp.append(icon(routes[id].icon), t("已访"));
  card.append(art, stamp, title, element("strong", "", value), icon("arrow"));
  return card;
}

function readRecord({ section, entry }) {
  if (section === "projects") return openReader(entry);
  if (section === "trips") return openReader(entry, true);
  openReader(entry, false, null, { list: data[section], label: routes[section].title });
}

function makeOverview(inProgress) {
  const milestones = data.milestones || [];
  const completed = milestones.filter(m => m.kind === "已达成").length;
  const figures = document.querySelector("#figures");
  figures.replaceChildren();
  for (const [id, label, count] of [
    ["works", "在制项目", inProgress],
    ["milestones", "目标达成", completed],
    ["trips", "到访地点", visitedPlaces(data.trips).length],
  ]) {
    const link = element("a");
    link.href = "#" + id;
    link.dataset.route = id;
    link.append(element("strong","",String(count).padStart(2,"0")), element("span","",label));
    figures.append(link);
  }
  const report = records.find(row => row.section === "milestones" && row.entry.kind === "阶段报告")?.entry;
  const button = document.querySelector("#report-link");
  button.hidden = !report;
  if (report) {
    button.replaceChildren(icon("milestones"), element("span","","读阶段报告"), icon("arrow"));
    button.onclick = () => readRecord({section:"milestones",entry:report});
  }
  const projects = data.projects.filter(p => p.kind.startsWith("现案 · "));
  document.querySelector("#workbench").hidden = !projects.length;
  const desk = document.querySelector("#productions");
  desk.replaceChildren();
  for (const project of projects) {
    const tile = element("button","production");
    const photo = project.gallery?.find(item => item.src);
    const cover = element("img");
    cover.alt = "";
    cover.loading = "lazy";
    const fallback = () => {
      cover.onerror = () => { cover.style.visibility = "hidden"; };
      cover.src = "./assets/window-works-720.webp";
    };
    if (photo) loadPhoto(cover, photo.src, fallback, true);
    else fallback();
    const track = element("span","track");
    track.setAttribute("aria-label", (en ? "Stage " : "阶段 ") + project.stage + " / " + stages.length);
    stages.forEach((_, i) => track.append(element("i",i < project.stage ? "done" : "")));
    tile.append(cover,element("strong","",project.title),element("span","status",stages[project.stage-1]),track);
    tile.onclick = () => openReader(project);
    desk.append(tile);
  }
  // Paint only the same public covers and place coordinates already used by the page.
  studioArchive = {
    period:data.period,
    places:visitedPlaces(data.trips),
    projects:projects.slice(0,3).map((p,i)=>({
      title:t(p.title), stage:t(stages[p.stage-1]), cover:desk.children[i].querySelector('img'),
      open:()=>openReader(p)
    }))
  };
  updateStudio();
}

function renderOverview() {
  document.querySelector("#current-period").textContent = displayMonth(data.period);
  document.querySelector("#dispatch-copy").textContent = t(data.dispatch);
  document.querySelector("#overview-asof").textContent = (en ? "Updated " : "更新于 ") + data.updated;
  const tripCount = data.trips.filter((trip) => trip.status === "已到访").length;
  const hasTripPlan = data.trips.some((trip) => trip.status === "计划");
  const inProgress = data.projects.filter((project) => project.kind.startsWith("现案 · ")).length;
  const reportCount = (data.milestones || []).filter(item => item.kind === "阶段报告").length;
  makeOverview(inProgress);
  document.querySelector("#overview-cards").replaceChildren(
    overviewCard("works", "项目看板", inProgress ? quantity(inProgress, "个进行中", "active", "active") : quantity(data.projects.length, "个在册", "listed", "listed")),
    overviewCard("books", "财务账簿", "资金与开销"),
    overviewCard("milestones", "里程碑", reportCount ? quantity(reportCount, "期阶段报告", "report") : "阶段目标"),
    overviewCard("trips", "旅行地图", tripCount ? quantity(tripCount, "篇手记", "journal") : hasTripPlan ? "行程草案" : "待记录"),
    overviewCard("study", "书房", data.study?.length ? quantity(data.study.length, "篇文稿", "piece") : "文章与感悟"),
    overviewCard("mail", "写信", "联系我"),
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
  const badge = element("span", "paper-badge", t(project.kind).replace(/^(现案|旧案|Active|Archive) · /, ""));
  const prefix = archived ? (en ? "Last entry " : "最后记录于 ") : (en ? "Updated " : "更新于 ");
  const date = element("p", "paper-date", prefix + displayMonth(project.updated));
  if (archived) top.append(date, badge);
  else top.append(element("h4", "", project.title), badge);
  card.append(top);
  if (!archived) card.append(date);
  card.append(element("p", "project-summary", project.summary));
  if (archived) {
    card.append(element("p", "project-archive-stage", (en ? "Archived at · " : "存案时阶段 · ") + t(stages[project.stage - 1])));
  } else {
    const steps = element("ol", "project-steps");
    steps.setAttribute("aria-label", t("项目阶段"));
    stages.forEach((stage, index) => {
      const step = element("li", index < project.stage ? "reached" : "", stage);
      if (index === project.stage - 1) step.setAttribute("aria-current", "step");
      steps.append(step);
    });
    card.append(steps);
  }
  const result = element("div", "project-result");
  result.append(element(archived ? "h4" : "h5", "", "已验证的结果"), element("p", "", project.performance));
  card.append(result);
  const count = project.gallery?.filter(block => block.src).length;
  const read = selectTag(t("阅读项目档案") + (count ? " · " + quantity(count, "张配图", "image") : "") + "　→", () => openReader(project));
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
    if (photo.caption.slice(0, separator).trim() !== event.place) return false;
    const month = photo.caption.slice(separator + 1).match(/^(\d{4})年(\d{1,2})月 · /);
    if (month) return event.date.slice(0, 7) === month[1] + "-" + month[2].padStart(2, "0");
    // 同一篇跨月回访时，未标月份的照片只在全文展示。
    return !trip.events.some(visit => visit.place === event.place && visit.date.slice(0, 7) !== event.date.slice(0, 7));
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
  const back = selectTag((en ? "Back to " : "返回") + t(routes[currentRoute()].title), () => dialog.close());
  const size = selectTag("大字", () => {
    size.setAttribute("aria-pressed", String(dialog.classList.toggle("large-type")));
  });
  size.setAttribute("aria-pressed", "false");
  const number = element("span");
  let shelfChanged = false;
  const mark = selectTag("", () => {
    shelfChanged = true;
    toggleBookmark(list[index]);
    updateMark();
  });
  function updateMark() {
    const saved = bookmarked(list[index]);
    mark.setAttribute("aria-pressed",String(saved));
    mark.replaceChildren(icon("mark"), en ? (saved ? "Saved" : "Save") : saved ? "已收藏" : "收藏");
  }
  const progress = element("div","read-progress");
  const updateProgress = () => {
    const distance = dialog.scrollHeight - dialog.clientHeight;
    progress.style.transform = "scaleX(" + (distance > 0 ? Math.min(1,dialog.scrollTop / distance) : 1) + ")";
  };
  bar.append(back, number, mark, size, progress);
  const page = element("article", "reader-page");
  const openedFrom = currentRoute();
  const footer = element("footer", "reader-footer");
  const previous = selectTag("", () => show(index - 1));
  const next = selectTag("", () => show(index + 1));
  footer.append(previous, next);
  footer.hidden = list.length < 2;
  dialog.append(bar, page, footer);
  const resize = new ResizeObserver(updateProgress);
  resize.observe(page);
  dialog.addEventListener("scroll", updateProgress, {passive:true});
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "ArrowRight" && !next.disabled) show(index+1);
    if (event.key === "ArrowLeft" && !previous.disabled) show(index-1);
  });
  dialog.addEventListener("close", () => {
    resize.disconnect();
    if (currentRoute() !== openedFrom) return;
    if (shelfChanged && openedFrom === "study" && data) refreshShelf();
    exhibitItem?.locate?.(list[index]);
  }, {once:true});

  function show(i, wholeTrip = false) {
    index = i;
    updateMark();
    const item = list[i];
    const active = isTrip && !wholeTrip && item.events?.length > 1 && item.events.includes(selectedEvent)
      ? selectedEvent : null;
    const title = isTrip ? (active?.place ?? item.region) : item.title;
    const heading = element("h2", "", title);
    heading.id = "reader-title";
    heading.tabIndex = -1;
    const date = displayMonth(isTrip ? (active?.date ?? item.period) : (item.updated || item.period));
    const type = isTrip ? "旅行手记" : item.kind;
    number.dataset.count = (i + 1) + " / " + list.length;
    number.textContent = t(collection?.label || (isTrip ? "旅途" : "项目")) + "  " + (i + 1) + " / " + list.length;
    page.replaceChildren(element("p", "reader-meta", t(type) + "　／　" + date), heading);
    const blocks = active ? photosForPlace(item, active) : (isTrip ? item.detail : item.gallery) || [];
    if (collection && !isTrip) {
      for (const paragraph of t(item.body).split(/\n\s*\n/)) {
        const section = paragraph.startsWith("### ");
        page.append(element(section ? "h3" : "p", "", section ? paragraph.slice(4) : paragraph));
      }
    } else if (isTrip) {
      const visits = item.events || [];
      if (visits.length) {
        const route = element("details", "reader-route");
        const stops = [...new Set(visits.map(event => event.place))];
        const label = stops.map(t).join(" · ");
        route.append(element("summary", "", label + "　／　" + quantity(visits.length, "条足迹", "stop")));
        const timeline = element("ol");
        for (const event of visits) {
          const stop = element("li");
          if (event === active) stop.setAttribute("aria-current", "location");
          stop.append(element("strong", "", t(event.place) + " · " + event.date), element("p", "", event.note));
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
      result.append(element("h3", "", t(stages[item.stage - 1]) + " · " + t("已验证的结果")), element("p", "", item.performance));
      const intro = element("div", "project-intro");
      intro.append(...page.children, result);
      page.append(intro);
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
      image.alt = t(block.caption || title);
      image.loading = "lazy";
      if (!isTrip) {
        button.classList.add("project-plate");
        image.width = 1600;
        image.height = 900;
      }
      image.decoding = "async";
      image.onload = () => {
        figure.classList.toggle("portrait-plate", image.naturalHeight > image.naturalWidth);
        // Limit enlargement of small travel photos exported from the original posts.
        if (isTrip) figure.style.setProperty("--photo-width", image.naturalWidth * 1.5 + "px");
      };
      function readPhoto() {
        button.setAttribute("aria-label", (en ? "Enlarge · " : "放大查看 · ") + image.alt);
        button.replaceChildren(image);
        button.onclick = () => openGallery(title, photos, photos.indexOf(block));
        loadPhoto(image, block.src, () => {
          button.textContent = t("图片加载失败 · 点击重试");
          button.setAttribute("aria-label", (en ? "Reload · " : "重新加载 · ") + image.alt);
          button.onclick = readPhoto;
        }, true);
      }
      readPhoto();
      figure.append(button, element("figcaption", "", block.caption || title));
      page.append(figure);
    }
    if (active) {
      page.append(selectTag(t("阅读全文") + " · " + t(item.region), () => show(i, true)));
    }
    previous.disabled = i === 0;
    next.disabled = i === list.length - 1;
    previous.textContent = previous.disabled ? t("已是首篇") : "← " + t(list[i-1].region || list[i-1].title);
    next.textContent = next.disabled ? t("已是末篇") : t(list[i+1].region || list[i+1].title) + " →";
    dialog.scrollTop = 0;
    updateProgress();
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

function openGallery(title, photos, start, onReturn) {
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
  image.onload = () => viewport.classList.toggle("portrait-plate", image.naturalHeight > image.naturalWidth);
  const zoom = selectTag("放大", () => {
    const expanded = viewport.classList.toggle("zoomed");
    zoom.textContent = expanded ? t("适应") : t("放大");
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = viewport.classList.contains("portrait-plate") ? 0 : (viewport.scrollHeight - viewport.clientHeight) / 2;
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
    viewport.classList.remove("zoomed", "portrait-plate");
    viewport.scrollTo(0, 0);
    zoom.textContent = t("放大");
    zoom.disabled = false;
    missing.hidden = true;
    image.hidden = false;
    image.alt = t(photo.caption || "项目配图");
    loadPhoto(image, photo.src, () => {
      zoom.disabled = true;
      image.hidden = true;
      missing.hidden = false;
    });
    caption.textContent = t(photo.caption);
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
  if(onReturn)dialog.addEventListener('close',()=>onReturn(index),{once:true});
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
  const group = projectSection(label, [t(description), quantity(projects.length, "项", "project")].filter(Boolean).join(" · "));
  const tags = element("div", "archive-tags project-tags");
  tags.setAttribute("role", "group");
  tags.setAttribute("aria-label", (en ? "Select " : "选择") + t(label));
  const content = element("div");
  content.setAttribute("aria-live", "polite");
  const tabs = projects.map((project, index) => selectTag(project.title, () => showProject(index)));

  function showProject(index) {
    projectSelection.set(label, index);
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
    content.replaceChildren(projectCard(projects[index]));
    if (label === "现案") displayProject(projects[index]);
  }

  tags.append(...tabs);
  group.append(tags, content);
  showProject(Math.min(projectSelection.get(label) ?? 0, projects.length - 1));
  return group;
}

function archivedProjects(projects) {
  const group = projectSection("旧案", quantity(projects.length, "项", "project"));
  const directory = element("ul", "project-archive");
  for (const project of projects) {
    const item = element("li");
    const details = element("details");
    const summary = element("summary");
    summary.append(element("span", "", project.title), icon("down"));
    details.open = restoring?.expanded.has(directory.children.length) ?? false;
    details.append(summary, projectCard(project, true));
    item.append(details);
    directory.append(item);
  }
  group.append(directory);
  return group;
}

function displayProject(project) {
  galleryStrip?.remove();
  const photos = (project.gallery || []).filter(row => row.src);
  const picture = document.querySelector("#window-picture");
  const art = picture.querySelector(".window-art");
  picture.querySelector(".project-cover")?.remove();
  archive.toggleAttribute("data-slides",!!photos.length);
  if (!photos.length || !art) {
    presentDesk('works',{entry:project,open:()=>openReader(project)});
    return;
  }
  const cover = element("button","project-cover");
  cover.type = "button";
  let index = 0;
  const label = element("span");
  galleryStrip = element("div","slide-controls");
  const left = selectTag("‹", () => show(index-1));
  const right = selectTag("›", () => show(index+1));
  left.setAttribute("aria-label",t("上一幅配图"));
  right.setAttribute("aria-label",t("下一幅配图"));
  left.hidden = right.hidden = photos.length < 2;
  cover.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  };
  label.setAttribute("aria-live","polite");
  galleryStrip.append(left,label,right);
  picture.append(cover);
  archiveWindow.append(galleryStrip);
  function show(i) {
    index = (i + photos.length) % photos.length;
    const photo = photos[index];
    const image = element("img");
    image.alt = t(photo.caption || project.title);
    loadPhoto(image, photo.src, () => {
      if (!cover.contains(image)) return;
      cover.replaceChildren(element("span", "slide-error","配图加载失败，点击重试"));
      cover.onclick = () => show(index);
    }, true);
    cover.onclick = event => {
      if (event.detail && archive.hasAttribute('data-live') && photos.length>1) {
        const step=desk?.filmButton(event);
        if(step)return show(index+step);
      }
      openGallery(project.title,photos,index,viewed=>{
        if(cover.isConnected && currentRoute()==='works' && viewed!==index) show(viewed);
      });
    };
    presentDesk('works',{entry:project,image,index});
    cover.replaceChildren(image);
    cover.setAttribute("aria-label", (en ? "Enlarge " : "放大查看 ") + t(photo.caption));
    label.textContent = (index+1) + " / " + photos.length + "　" + t(photo.caption);
  }
  show(restoring?.index ?? 0);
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
  else if (other.length || archived.length) displayProject(other[0] || archived[0]);
  if (archived.length) groups.push(archivedProjects(archived));
  if (other.length) groups.push(projectGroup("其他记录", "", other));
  archiveBody.replaceChildren(...(groups.length ? groups :
    [element("p", "empty", "看板上暂时没有公开项目。")]));
}

function ledgerTable(rows) {
  const table = element("table", "ledger");
  const head = element("thead");
  const headingRow = element("tr");
  for (const label of ["分类", en ? "Item" : "项目", "状态"]) {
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

function refreshShelf() {
  const panel = document.querySelector("#archive-panel");
  const top = panel.scrollTop;
  const source = document.activeElement;
  const origin = [...panel.querySelectorAll(".folio-list button")].indexOf(source);
  collection("study");
  if (origin >= 0) {
    const rows = panel.querySelectorAll(".folio-list button");
    const target = rows[origin] || rows[rows.length-1] || panel.querySelector("[aria-pressed=true]");
    target?.focus({preventScroll:true});
  }
  panel.scrollTop = top;
}

// Keep the selected folio, the scene and the existing full reader on one record.
function bindFolio(id,content,items) {
  const rows=[...content.querySelectorAll('.folio-entry,.reading-link')];
  const total=items.length;
  let current=0;
  const strip=element('div','slide-controls folio-controls');
  const back=selectTag('‹',()=>turn(current-1));
  const next=selectTag('›',()=>turn(current+1));
  const read=element('button','folio-read');
  read.type='button';
  read.setAttribute('aria-live','polite');
  read.onclick=()=>rows[current].click();
  back.setAttribute('aria-label',t('上一篇'));
  next.setAttribute('aria-label',t('下一篇'));
  back.hidden=next.hidden=total<2;
  strip.append(back,read,next);
  archiveWindow.querySelector('.folio-controls')?.remove();
  if(total)archiveWindow.append(strip);
  function locate(item) {
    const i=items.indexOf(item);
    if(i>=0 && i!==current)turn(i);
  }
  function turn(i) {
    if(!total) {
      presentDesk(id,{empty:content.textContent,total});
      return;
    }
    const step=i<current?-1:1;
    current=(i+total)%total;
    const entry=items[current];
    const row=rows[current];
    rows.forEach((el,i)=>el.toggleAttribute('data-current',i===current));
    read.replaceChildren(element('span','',entry.title || entry.region),element('b','','阅读全文'),icon('arrow'));
    const image=row.querySelector('img');
    if (image) image.loading='eager';
    presentDesk(id,{index:current,total,entry,image,step,locate,open:()=>row.click()});
  }
  rows.forEach((row,i)=>{
    const open=row.onclick;
    row.onclick=()=>{if(i!==current) turn(i);open();};
  });
  turn(restoring?.index ?? 0);
}

function collection(id) {
  const study = id === "study";
  const entries = data[id] || [];
  const readings = study ? data.trips.filter(t => t.detail?.some(b => b.text) && t.status === "已到访").slice(0, 3) : [];
  const filters = study
    ? [["全部", entries], ["文章", entries.filter(e => e.kind === "文章")], ["感悟", entries.filter(e => e.kind === "感悟")]]
    : [["全部", entries], ["阶段目标", entries.filter(e => e.kind !== "阶段报告")], ["阶段报告", entries.filter(e => e.kind === "阶段报告")]];
  const shelf = study ? readingShelf(records) : [];
  if (study && !entries.length) filters.splice(1);
  if (study) filters.push(["收藏",shelf]);
  const tabs = element("div", "archive-tags");
  const content = element("div", "folio-list");
  content.setAttribute("aria-live", "polite");
  const controls = filters.map(([label, list], i) => {
    const name = study && !i ? "选读" : t(label) + " " + list.length;
    return selectTag(name, () => show(i));
  });
  tabs.append(...controls);
  function show(index) {
    const [label, list] = filters[index];
    if (study) studyView = label;
    controls.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
    content.replaceChildren();
    if (label === "收藏") {
      content.append(element("p","archive-note",shelf.length ? "仅保存在本浏览器中" : "打开一篇档案，点击「收藏」，就能在这里找回它。"));
      for (const row of shelf) {
        const link = element("button","reading-link");
        link.append(element("strong","",row.title), element("time","",row.date),icon("arrow"));
        link.onclick = () => readRecord(row);
        content.append(link);
      }
      bindFolio(id,content,shelf.map(row=>row.entry));
      return;
    }
    if (!list.length && !(readings.length && !index)) content.append(element("p", "empty", index ? (en ? "No published " + t(label).toLowerCase() + " yet." : "暂时没有公开的" + label + "。") :
      study ? "书房还没有公开的文章和感悟。" : "尚未记录阶段目标和报告。"));
    for (const item of list) {
      const row = element("button", "folio-entry");
      row.type = "button";
      row.dataset.kind = item.kind;
      const meta = element("span", "folio-meta");
      meta.append(element("span", "paper-badge", item.kind), displayMonth(item.period));
      row.append(meta, element("strong", "", item.title), icon("arrow"));
      if (study || item.kind === "阶段报告") {
        row.append(element("span", "folio-excerpt", t(item.body).replace(/^### /gm, "")));
      }
      row.onclick = () => openReader(item, false, null, { list, label: study ? "书房" : "里程碑" });
      content.append(row);
    }
    if (!index && readings.length) {
      content.append(element("h3", "reading-label", "旅途选读"));
      for (const trip of readings) {
        const row = element("button", "reading-link");
        row.type = "button";
        const photo = trip.detail.find(block => block.src);
        if (photo) {
          const thumb = element("img");
          thumb.alt = "";
          thumb.loading = "lazy";
          loadPhoto(thumb, photo.src, () => thumb.remove());
          row.append(thumb);
        }
        const excerpt = element("span","reading-excerpt");
        excerpt.append(element("strong","",trip.region),element("small","",trip.note));
        row.append(excerpt, element("time", "", trip.period), icon("arrow"));
        row.onclick = () => openReader(trip, true, null, {list:readings,label:"旅途选读"});
        content.append(row);
      }
    }
    bindFolio(id,content,index ? list : [...list,...readings]);
  }
  archiveBody.replaceChildren(tabs, content);
  if (!study && filters[1][1].length) {
    const goals = filters[1][1];
    const achieved = goals.filter(goal=>goal.kind === "已达成").length;
    const score = element("div","goal-score");
    const meter = element("progress");
    meter.max = goals.length;
    meter.value = achieved;
    meter.setAttribute("aria-label",t("目标达成进度"));
    score.append(icon("milestones"), en ? achieved + " / " + goals.length + " goals met" : "已达成 " + achieved + " / " + goals.length + " 项目标",meter);
    archiveBody.prepend(score);
  }
  show(study ? Math.max(0, filters.findIndex(([label])=>label===studyView)) : Math.max(0, restoring?.filter ?? 0));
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
    const option = element("option", "", displayMonth(report.period));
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
  earlier.setAttribute("aria-label", t("上一个账期"));
  later.setAttribute("aria-label", t("下一个账期"));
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
  privacy.append(icon("lock"), t("金额与流水保留在私人账簿"));

  function showPeriod() {
    const report = reports.find((entry) => entry.period === select.value);
    const count = report?.rows.length || 0;
    earlier.disabled = select.selectedIndex >= reports.length - 1;
    later.disabled = select.selectedIndex <= 0;
    summary.textContent = count ? quantity(count, "条记录", "entry", "entries") : "";
    const pages=[data.finance,data.expenses].map(source=>source.find(r=>r.period===select.value)?.rows || []);
    presentDesk('books',{period:select.value,pages,expenses});
    for (const [i, rows] of pages.entries()) {
      const n = rows.length;
      tabs.children[i].textContent = t(i ? "开销" : "资金与收入") + " " + n;
    }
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

function tripCard(trip, selectedEvent = null, group = null) {
  const card = element("button", "postcard postcard-front");
  card.type = "button";
  const stamp = element("span", "postcard-stamp");
  stamp.dataset.status = trip.status;
  stamp.append(icon("pin"), t(trip.status));
  const top = element("span", "postcard-heading");
  const heading = element("span");
  heading.append(element("span", "postcard-title", trip.region),
    element("span", "paper-date", displayMonth(selectedEvent?.date ?? trip.period)));
  top.append(heading, stamp);
  const images = photosForPlace(trip, selectedEvent);
  const count = images.length;
  if (count) {
    const strip = element("img", "trip-strip");
    loadPhoto(strip, images[0].src, () => strip.remove());
    strip.alt = t(images[0].caption);
    card.append(strip);
  }
  const action = t(trip.status === "已到访" ? "阅读游记" : "查看计划") + (count ? " · " + quantity(count, "张配图", "image") : "");
  card.append(top);
  if (!selectedEvent || trip.events.length === 1) card.append(element("span", "postcard-note", trip.note));
  card.append(element("span", "postcard-action", action + "　→"));
  card.onclick = () => openReader(trip, true, selectedEvent, group ? { list:group, label:"旅途" } : null);
  return card;
}

function travelJournal() {
  const years = [...new Set(data.trips.flatMap(trip =>
    [trip.period, ...(trip.events || []).map(event => event.date)].map(date => date.slice(0, 4))
  ))].sort().reverse();
  const yearField = element("label","trip-place-field","年份");
  const year = element("select");
  year.append(new Option(t("历年"),""));
  years.forEach(y=>year.append(new Option(y,y)));
  year.value = tripYear;
  yearField.append(year);
  yearField.hidden = years.length < 2;
  year.onchange = () => {
    tripYear = year.value;
    activeTravelMap?.dispose();
    travelJournal();
    archiveBody.querySelector("select").focus({preventScroll:true});
  };
  const inYear = event => event.date.startsWith(tripYear);
  const entries = data.trips.filter(trip => trip.events?.length
    ? trip.events.some(inYear) : trip.period.startsWith(tripYear)
  ).sort((a,b)=>b.period.localeCompare(a.period));
  const places = visitedPlaces(entries).filter(place => {
    place.visits = place.visits.filter(visit => inYear(visit.event));
    return place.visits.length;
  });
  const placeField = element("label", "trip-place-field", "到访地点");
  const placePicker = element("select");
  placePicker.append(new Option(t("全部地点"), ""));
  places.forEach(place => placePicker.append(new Option(place.name, place.key)));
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
      const counter = element("div", "trip-count", quantity(places.length, "处足迹", "place") + " · " + quantity(visits.length, "篇手记", "journal"));
      const preview = element("div", "travel-sample");
      const sample = trip => {
        const event = tripYear && trip.events.some(stop => !inYear(stop))
          ? trip.events.find(inYear) : null;
        return tripCard(trip, event, visits);
      };
      let position = restoring?.sample ?? 0;
      const draw = selectTag("换一张", () => {
        position = (position + 1 + Math.floor(Math.random() * (visits.length - 1))) % visits.length;
        preview.replaceChildren(sample(visits[position]));
        preview.dataset.sample = position;
      });
      draw.hidden = visits.length <= 1;
      counter.append(draw);
      preview.setAttribute("aria-live", "polite");
      preview.append(sample(visits[position]));
      preview.dataset.sample = position;
      panel.replaceChildren(counter, preview);
      return;
    }
    const visits = [...place.visits].sort((a, b) => b.event.date.localeCompare(a.event.date));
    const related = [...new Set(visits.map(v => v.trip))];
    const timeline = element("section", "trip-timeline");
    timeline.append(element("h3", "", place.name));
    const record = element("div", "postcards");
    record.setAttribute("aria-live", "polite");

    function showVisit(index) {
      const { event, trip } = visits[index];
      const date = element("time", "", event.date);
      date.dateTime = event.date;
      const story = element("p", "", event.note);
      record.replaceChildren(date, story, tripCard(trip, event, related));
    }

    if (visits.length > 1) {
      const field = element("label", "trip-place-field", "到访记录");
      const picker = element("select");
      visits.forEach(({ event }) => picker.append(element("option", "", event.date + " · " + t(event.note))));
      picker.selectedIndex = restoring?.visit ?? 0;
      picker.addEventListener("change", () => showVisit(picker.selectedIndex));
      field.append(picker);
      timeline.append(field);
    }
    timeline.append(record);
    panel.replaceChildren(timeline);
    showVisit(restoring?.visit ?? 0);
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
    picker.setAttribute("aria-label", t(label));
    trips.forEach((trip) => picker.append(element("option", "", t(trip.region) + " · " + trip.period)));
    const card = element("div");
    card.append(tripCard(trips[0], null, trips));
    picker.addEventListener("change", () => card.replaceChildren(tripCard(trips[picker.selectedIndex], null, trips)));
    details.append(element("summary", "", t(label) + " · " + quantity(trips.length, "项", "trip")), picker, card);
    extras.append(details);
  }
  const filters = element("div","trip-filters");
  filters.append(yearField,placeField);
  archiveBody.replaceChildren(filters, panel, extras);
  choosePlace(places.find(place => place.key === restoring?.place) ?? null);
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
    label.append(icon(route.icon), t(route.title), icon("arrow"));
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
  archiveTitle.textContent = t(route.title);
  const intro = document.querySelector("#archive-intro");
  const hints = {
    works: "点银幕放大配图，用左右箭头换片。",
    books: "点左页看资金与收入，点右页看开销。",
    milestones: "用箭头切换目标与报告，点卡片读全文。",
    study: "用箭头翻阅文章与手记，点书页读全文。",
  };
  intro.replaceChildren(element("span","archive-description",route.intro));
  if(hints[id])intro.append(element("span","archive-hint",hints[id]));
  document.querySelector("#panel-icon").replaceChildren(icon(route.icon));
  panelTitle.textContent = t(route.panel);
  windowAction.querySelector("span").textContent = t(route.action);
  if (id === "trips") {
    document.querySelector("#window-picture").replaceChildren();
    return;
  }

  const art = element("img", "window-art");
  art.alt = t(artId === "spend" ? "江边果摊上，摊主正把鲜果包好。" : route.scene);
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
  document.querySelectorAll(".project-gallery[open], .archive-reader[open], #finder[open]").forEach(dialog => dialog.close());
  if (!restoring) desk?.show(false);
  exhibitItem=undefined;
  archive.removeAttribute("data-readable");
  windowAction.removeAttribute("aria-label");
  archiveWindow.querySelector('.folio-controls')?.remove();
  activeTravelMap?.dispose();
  activeTravelMap = undefined;
  galleryStrip?.remove();
  archive.removeAttribute("data-slides");
  document.querySelector("#archive-panel").scrollTop = 0;
  if (document.querySelector(".room-frame.expanded")) expandRoom(false);
  const id = currentRoute();
  const route = routes[id];
  stampWindows(id);
  home.hidden = id !== "now";
  archive.hidden = id === "now";
  document.title = id === "now"
    ? (en ? "Roam & Co. · Independent Studio" : "叶记经营所 · ROAM & CO.")
    : t(route.title) + " · " + t("叶记经营所");
  for (const link of document.querySelectorAll(".topnav [data-route], .window-nav [data-route]")) {
    if (link.dataset.route === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (id === "now") {
    syncDesk();
    if (focus) document.querySelector("#main").focus({ preventScroll: true });
    return;
  }
  setWindow(id, route);
  const updated = document.querySelector("#archive-date");
  updated.hidden = !data || id === "mail";
  if (data) {
    updated.dateTime = data.updated;
    updated.textContent = (en ? "Archive updated " : "档案更新于 ") + data.updated;
  }
  if (id === "mail") {
    archiveBody.replaceChildren(contactCard);
    presentDesk(id, {});
  }
  else if (!data) archiveBody.replaceChildren(loadingMessage());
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
    const [response] = await Promise.all([fetch("./life.json", { cache: "no-cache" }), loadEnglish()]);
    if (!response.ok) throw new Error("HTTP " + response.status);
    data = await response.json();
    records = catalogue(data);
    renderOverview();
    dataState = "ready";
    document.querySelector("#find").disabled = false;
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
const emailLink = document.querySelector("#contact-email");
const contactCard = element("div", "contact-card");
const address = element("a", "contact-address", emailLink.textContent.trim());
address.href = emailLink.href;
const actions = element("div", "contact-actions");
const compose = element("a", "contact-compose", "写邮件");
compose.href = address.href;
compose.append(icon("arrow"));
const copy = element("button", "contact-copy", "复制邮箱");
const feedback = element("p", "contact-feedback");
feedback.setAttribute("role", "status");
let clearFeedback;
copy.addEventListener("click", async () => {
  clearTimeout(clearFeedback);
  try {
    await navigator.clipboard.writeText(address.textContent);
    feedback.textContent = t("邮箱地址已复制");
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = t("请手动复制上方邮箱地址");
  }
  clearFeedback = setTimeout(() => { feedback.textContent = ""; }, 3500);
});
actions.append(compose, copy);
contactCard.append(
  element("p", "contact-recipient", "叶振鹏  收"),
  address, actions, feedback
);

windowAction.addEventListener("click", () => {
  if (currentRoute() === "mail") return compose.click();
  if(exhibitItem?.open)return exhibitItem.open();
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
  paperSwitch.textContent = hidden ? t("显示纸签") : t("收起纸签");
});
const switches = [document.querySelector("#lighting"), document.querySelector("#mode-switch")];
function applyLighting(night) {
  room.dataset.light = night ? "night" : "day";
  document.body.toggleAttribute("data-night", night);
  document.querySelector('meta[name="theme-color"]').content = night ? "#182f35" : "#fff9e8";
  for (const button of switches) {
    button.setAttribute("aria-pressed", String(night));
    button.title = night ? t("切换日间灯光") : t("切换夜间灯光");
    button.setAttribute("aria-label", button.title);
    button.querySelector("use").setAttribute("href", night ? "#i-sun" : "#i-moon");
  }
}
initLanguage(changeLanguage);
try { applyLighting(localStorage.getItem("roam-light") === "night"); } catch { applyLighting(false); }
for (const button of switches) button.addEventListener("click", () => {
  applyLighting(room.dataset.light !== "night");
  try { localStorage.setItem("roam-light", room.dataset.light); } catch { /* Private browsing */ }
});

initFinder({records:()=>records, read:readRecord, element, icon});
const expand = document.querySelector("#expand-room");
function expandRoom(on) {
  const frame = document.querySelector(".room-frame");
  frame.classList.toggle("expanded",on);
  expand.setAttribute("aria-pressed",String(on));
  expand.title = on ? t("退出放大") : t("放大场景");
  expand.setAttribute("aria-label",expand.title);
  document.querySelectorAll(".skip, .topbar, .masthead, .operator, #workbench, .overview, .bottom").forEach(node => { node.inert = on; });
}
expand.onclick = () => expandRoom(expand.getAttribute("aria-pressed") !== "true");
document.addEventListener("keydown",event => {
  if (!event.defaultPrevented && event.key === "Escape" && expand.getAttribute("aria-pressed") === "true") {
    expandRoom(false);
    expand.focus();
  }
});
windowLinks();
function loadVisibleModel(container, module, path, priority = "auto") {
  const retry = container.querySelector(".model-retry");

  async function load() {
    retry.disabled = true;
    retry.textContent = t("正在加载…");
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
      retry.textContent = t("重试 3D");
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

// Defer both the new world and the GLB until the visitor sees that view.
const switchView = document.querySelector("#switch-view");
let desk, miniatureStarted = false;
function updateStudio() {
  if (!studioArchive || !desk) return;
  try { desk.update(studioArchive); }
  catch (error) { console.warn("Studio textures unavailable", error); }
}
function showStudio(interior) {
  room.removeAttribute("data-arriving");
  desk?.show(interior);
  if (!interior) {
    const poster = room.querySelector(".room-art");
    poster.alt = t("岭南工作室微缩全景，木格拱窗前有书桌，前景陈列着一艘双帆木船。");
    if (!miniatureStarted) {
      miniatureStarted = true;
      poster.sizes = "(max-width: 820px) 100vw, 970px";
      poster.srcset = "./assets/workshop-diorama-760.webp?v=river-sash 760w, ./assets/workshop-diorama.webp?v=river-sash 1536w";
      poster.src = "./assets/workshop-diorama.webp?v=river-sash";
      poster.style.visibility = "";
      protectArt(poster);
      loadVisibleModel(room, () => import("./room.js"), "./assets/workshop-diorama.glb?v=river-sash");
    }
    document.querySelector("#room-instructions").textContent =
      room.dataset["3d"] === "on" ? t("拖动换视角 · 点纸签") : t("点纸签打开档案");
  }
  const name = interior ? "微缩全景" : "临江实景";
  switchView.querySelector("span").textContent = t(name);
  switchView.title = (en ? "Switch to " : "切换到") + t(name);
  room.setAttribute("aria-label", interior ? t("临江工作室") : t("工作室微缩全景"));
  switchView.hidden = !desk;
}
let startup,exhibitItem,preferInterior=true,unavailable=false;
function useMiniature() {
  desk = undefined;
  unavailable = true;
  room.removeAttribute("data-interior");
  archive.removeAttribute("data-live");
  document.querySelector("#desk-controls").hidden = true;
  if (currentRoute()==='now') showStudio(false);
}
switchView.onclick = () => {
  preferInterior=!room.hasAttribute("data-interior");
  showStudio(preferInterior);
};
function presentDesk(id,value) {
  if(currentRoute()!==id)return;
  exhibitItem=value;
  archive.toggleAttribute('data-readable',!!value.open);
  windowAction.setAttribute('aria-label',value.open ? (en ? "Read " : "阅读")+t(value.entry?.title || value.entry?.region) : t(routes[id].action));
  syncDesk();
}
function syncDesk() {
  const id=currentRoute();
  if(id==='trips')return;
  if(unavailable) {
    if(id==='now')showStudio(false);
    return;
  }
  if(!desk) {
    startup??=import("./studio-view.js").then(async ({mountDesk})=>{
      desk=await mountDesk(room,useMiniature);
      updateStudio();
      syncDesk();
    }).catch(error=>{
      console.warn("Riverside view unavailable",error);
      useMiniature();
    });
    return;
  }
  if(id==='now') showStudio(preferInterior);
  else if(exhibitItem) desk.exhibit(id,exhibitItem);
}
// Restore selections by record key, never by a translated label or sort order.
let restoring;
function changeLanguage() {
  const panel = document.querySelector("#archive-panel");
  const scroll = panel.scrollTop;
  restoring = {
    index: exhibitItem?.index,
    expanded: new Set([...archiveBody.querySelectorAll(".project-archive details")].flatMap((item,i) => item.open ? [i] : [])),
    filter: [...archiveBody.querySelectorAll(".archive-tags button")].findIndex(button => button.matches('[aria-pressed="true"]')),
    place: archiveBody.querySelector(".trip-filters label:last-child select")?.value,
    visit: archiveBody.querySelector(".trip-timeline select")?.selectedIndex,
    sample: Number(archiveBody.querySelector(".travel-sample")?.dataset.sample || 0),
  };
  try {
    applyLighting(room.dataset.light === "night");
    paperSwitch.textContent = t(room.hasAttribute("data-no-labels") ? "显示纸签" : "收起纸签");
    compose.replaceChildren(t("写邮件"), icon("arrow"));
    copy.textContent = t("复制邮箱");
    contactCard.querySelector(".contact-recipient").textContent = t("叶振鹏  收");
    feedback.textContent = "";
    windowNav.replaceChildren();
    windowLinks();
    delete archive.dataset.art;
    if (data) renderOverview();
    renderRoute();
    if (room.hasAttribute("data-interior")) desk?.describe();
    panel.scrollTop = scroll;
  } finally {
    restoring = undefined;
  }
}

loadData();
loadVisibleModel(document.querySelector("#portrait-view"), () => import("./scene.js"),
  "./assets/roam-operator.glb?v=classic-c04275e", "low");
