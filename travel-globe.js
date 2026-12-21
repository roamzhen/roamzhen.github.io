import { en, t } from "./i18n.js";
import {
  CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, Scene, SphereGeometry, SRGBColorSpace, Vector3,
} from "three";
import { createTransparentRenderer } from "./renderer.js";
import { chartFrame, placePin } from "./travel-map.js";

const initialView = { latitude: 34, longitude: 85 };
const rad = Math.PI / 180;
const initialZoom = 1.85;
const maxZoom = 36;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Sample the same equirectangular height field for relief and the HTML anchors.
async function terrain() {
  const image = new Image();
  image.src = "./assets/travel-height.png";
  const geometry = new SphereGeometry(1, 384, 192);
  try {
    await image.decode();
  } catch {
    return { geometry, radius: () => 1, elevation: () => 0 };
  }
  const sheet = document.createElement("canvas");
  const w = sheet.width = image.width;
  const h = sheet.height = image.height;
  const ctx = sheet.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  function sample(x, y) {
    return pixels[4 * (clamp(y, 0, h - 1) * w + (x + w) % w)] / 255;
  }
  function elevation(u, v) {
    const x = u * w - .5, y = v * h - .5;
    const i = Math.floor(x), j = Math.floor(y);
    const a = x - i, b = y - j;
    return (sample(i, j) * (1-a) + sample(i+1, j) * a) * (1-b)
      + (sample(i, j+1) * (1-a) + sample(i+1, j+1) * a) * b;
  }
  const { position, uv } = geometry.attributes;
  const point = new Vector3();
  const relief = .012;
  for (let i = 0; i < position.count; i++) {
    const height = elevation(uv.getX(i), 1 - uv.getY(i));
    point.fromBufferAttribute(position, i).multiplyScalar(1 + height * relief);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return { geometry, elevation, radius: p => 1 + relief * elevation(.5 + p.longitude / 360, .5 - p.latitude / 180) };
}

// SphereGeometry maps the texture's left edge to −180° and its top to the north pole.
function position(latitude, longitude) {
  const lat = latitude * rad;
  const lon = longitude * rad;
  return new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}

// Trace softened height bands once. Their outlines stay vector paths at every zoom.
function contour(elevation, threshold) {
  const edges = new Map();
  const stride = 513;
  function edge(a, b) {
    if (!edges.has(a)) edges.set(a, []);
    edges.get(a).push(b);
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < 512 && y < 256 &&
    elevation((x + .5) / 512, (y + .5) / 256) >= threshold;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
    if (!inside(x, y)) continue;
    const i = y * stride + x;
    if (!inside(x, y-1)) edge(i, i+1);
    if (!inside(x+1, y)) edge(i+1, i+1+stride);
    if (!inside(x, y+1)) edge(i+1+stride, i+stride);
    if (!inside(x-1, y)) edge(i+stride, i);
  }
  const path = new Path2D();
  for (const start of edges.keys()) {
    let current = start;
    const points = [];
    do {
      points.push([current % stride * 7200 / 512, Math.floor(current / stride) * 7200 / 512]);
      const next = edges.get(current);
      const previous = current;
      current = next.pop();
      if (!next.length) edges.delete(previous);
    } while (current !== start);
    if (points.length < 10) continue;
    const smooth = points.map(([x,y], i) => {
      const a = points[(i + points.length - 1) % points.length], b = points[(i+1) % points.length];
      return [(a[0]+2*x+b[0])/4, (a[1]+2*y+b[1])/4];
    });
    let [x,y] = smooth.at(-1);
    path.moveTo((x+smooth[0][0])/2, (y+smooth[0][1])/2);
    for (let i = 0; i < smooth.length; i++) {
      [x,y] = smooth[i];
      const [nx,ny] = smooth[(i+1) % smooth.length];
      path.quadraticCurveTo(x, y, (x+nx)/2, (y+ny)/2);
    }
    path.closePath();
  }
  return path;
}

function atlasTexture(svg, elevation, geometry) {
  const land = new Path2D([...svg.matchAll(/<path d="([^"]+)"/g)].map(m => m[1]).join(""));
  const sheet = document.createElement("canvas");
  sheet.width = 2560;
  sheet.height = 1536;
  const ctx = sheet.getContext("2d");
  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const bands = [
    [.045,"#d8c692","#ac9666"], [.115,"#e9c388","#c49a60"],
    [.23,"#cf945c","#ad7044"], [.45,"#a86747","#864e3a"],
  ].map(([level, day, dusk]) => [contour(elevation, level), day, dusk]);

  // Ink details share map coordinates with the coast, so turning never reshuffles them.
  const peaks = new Path2D(), snow = new Path2D(), shade = new Path2D();
  let seed = 137;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let y = 80; y < 3500; y += 44) for (let x = 25; x < 7150; x += 54) {
    const u = x + random()*25, v = y + random()*18;
    const high = elevation(u/7200, v/3600);
    const slope = Math.abs(high - elevation(u/7200, (v+32)/3600));
    if (high > .27 && slope > .085 && random() < .68 && v > 390 && v < 3160) {
      const r = 18 + random()*16;
      peaks.moveTo(u-r,v); peaks.lineTo(u,v-r*1.32); peaks.lineTo(u+r,v); peaks.closePath();
      shade.moveTo(u,v-r*1.32); shade.lineTo(u+r,v); shade.lineTo(u-3,v-2); shade.closePath();
      snow.moveTo(u-r*.48,v-r*.68); snow.lineTo(u,v-r*1.32); snow.lineTo(u+r*.45,v-r*.72);
      snow.lineTo(u+r*.15,v-r*.82); snow.lineTo(u,v-r*.59); snow.lineTo(u-r*.2,v-r*.8); snow.closePath();
    }
  }

  function paint(scale, night) {
    ctx.lineJoin = ctx.lineCap = "round";
    const stroke = (path, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    };
    const fill = (path, color) => { ctx.fillStyle = color; ctx.fill(path, "evenodd"); };
    // Keep wave ornaments small even when a single bay fills the screen.
    const waves = new Path2D();
    const size = 12 / scale;
    const transform = ctx.getTransform();
    const x0 = Math.max(0, -transform.e / transform.a);
    const x1 = Math.min(7200, (sheet.width - transform.e) / transform.a);
    const y0 = Math.max(0, -transform.f / transform.d);
    const y1 = Math.min(3600, (sheet.height - transform.f) / transform.d);
    const spacing = 85 / scale;
    for (let j = Math.floor(y0/spacing); j <= y1/spacing+1; j++) {
      for (let i = Math.floor(x0/spacing); i <= x1/spacing+1; i++) {
        const x = (i + .5 + .31*Math.sin(i*35+j*21)) * spacing;
        const y = (j + .5 + .32*Math.cos(i*11-j*37)) * spacing;
        if (x > 7200 || y > 3600 || Math.sin(i*53+j*39) < .25) continue;
        waves.moveTo(x-size,y);
        waves.quadraticCurveTo(x-size/2,y+size/2,x,y);
        waves.quadraticCurveTo(x+size/2,y+size/2,x+size,y);
      }
    }
    stroke(waves, night ? "#aed0c250" : "#d0efda6b", 1.9/scale);
    const grid = new Path2D();
    for (let i = 0; i <= 7200; i += 300) {
      grid.moveTo(i,0); grid.lineTo(i,3600);
      grid.moveTo(0,i); grid.lineTo(7200,i);
    }
    stroke(grid, "#ffefba42", 1.9/scale);
    stroke(land, "#b7e7d028", 31/scale);
    stroke(land, "#a6decd5e", 18/scale);
    stroke(land, night ? "#dbad6d" : "#f9e2a9", 8/scale);
    fill(land, night ? "#809779" : "#b9bf8e");
    ctx.save();
    ctx.clip(land, "evenodd");
    for (const [path,day,dusk] of bands) fill(path,night ? dusk : day);
    fill(peaks,"#edcd93");
    fill(shade,"#a77552");
    stroke(peaks,"#866748",1.6);
    fill(snow,"#fff9e4");
    ctx.restore();
    stroke(land, "#665139", 2.1/scale);
  }

  // Repaint a padded geographic window, reusing it during short pans.
  const uv = geometry.attributes.uv;
  const original = uv.array.slice();
  let cache;
  function update(center, zoom, aspect, night) {
    const lon = ((center.longitude + 180) % 360 + 360) % 360 / 360;
    const lat = .5 - center.latitude / 180;
    const vertical = Math.min(1, 1.22 * Math.max(1, 1/aspect) / zoom);
    const horizontal = Math.min(1, 1.22 * Math.max(1, aspect) / zoom);
    const extent = Math.asin(vertical) / Math.PI;
    const cosLat = Math.cos(center.latitude * rad) * Math.sqrt(1 - vertical**2) -
      Math.abs(Math.sin(center.latitude * rad)) * vertical;
    const span = cosLat <= 0 || horizontal >= cosLat ? .5 : Math.asin(horizontal/cosLat)/(2*Math.PI);
    const w = Math.min(1, 2.8*span), h = Math.min(1, 2.8*extent);
    if (cache && cache.night === night && cache.w <= w*1.6 && cache.h <= h*1.6 &&
        (cache.w === 1 || Math.abs(lon-cache.x) + span < cache.w/2) &&
        (cache.h === 1 || Math.abs(lat-cache.y) + extent < cache.h/2)) return;
    const x = w === 1 ? .5 : lon, y = h === 1 ? .5 : lat;
    cache = { x, y, w, h, night };
    ctx.resetTransform();
    const sea = ctx.createLinearGradient(0, sheet.height*(.5-y/h), 0, sheet.height*(.5+(1-y)/h));
    sea.addColorStop(0, night ? "#578c8d" : "#87b2b3");
    sea.addColorStop(.32, night ? "#153c56" : "#286376");
    sea.addColorStop(.55, night ? "#19556a" : "#438c92");
    sea.addColorStop(.8, night ? "#1b394f" : "#2c5b71");
    sea.addColorStop(1, night ? "#789d9b" : "#95bfbb");
    ctx.fillStyle = sea;
    ctx.fillRect(0,0,sheet.width,sheet.height);
    const scale = Math.pow(1/w, .72);
    for (const offset of [-1,0,1]) {
      if (offset >= x+w/2 || offset+1 <= x-w/2) continue;
      ctx.setTransform(sheet.width/(7200*w),0,0,sheet.height/(3600*h),
        sheet.width*(.5+(offset-x)/w),sheet.height*(.5-y/h));
      paint(scale,night);
    }
    for (let i = 0; i < uv.count; i++) {
      const u = original[2*i], v = original[2*i+1];
      const wrap = w === 1 ? 0 : Math.round(x-u);
      uv.setXY(i, .5+(u+wrap-x)/w, .5+(v-1+y)/h);
    }
    uv.needsUpdate = true;
    texture.needsUpdate = true;
  }
  return { texture, update };
}

export async function createGlobe(places, onSelect, fallback) {
  const canvas = document.createElement("canvas");
  canvas.className = "trip-globe-canvas";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", t("三维旅行地球，拖动或用方向键旋转"));
  const [svg, { geometry, radius, elevation }] = await Promise.all([
    fetch("./assets/travel-atlas.svg").then(response => {
      if (!response.ok) throw new Error("Missing travel atlas");
      return response.text();
    }), terrain(),
  ]);
  const { texture, update } = atlasTexture(svg, elevation, geometry);
  let renderer;
  try {
    renderer = await createTransparentRenderer(canvas);
  } catch (error) {
    texture.dispose();
    geometry.dispose();
    throw error;
  }
  const node = document.createElement("div");
  node.className = "trip-atlas trip-globe";
  const { chart, controls, control, read } = chartFrame(node, places);
  const limb = document.createElement("div");
  limb.className = "trip-limb";
  limb.setAttribute("aria-hidden","true");
  chart.append(limb,canvas);
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 12);
  const material = new MeshStandardMaterial({ map: texture, roughness: 1 });
  const sky = new HemisphereLight("#fff4d3", "#9ccbd7", 1.95);
  const sun = new DirectionalLight("#fff3dc", 1.4);
  scene.add(new Mesh(geometry, material), sky, sun);
  const labels = document.createElement("div");
  labels.className = "trip-globe-labels";
  const groups = new Map();
  const picker = document.createElement("dialog");
  picker.className = "trip-nearby";
  picker.setAttribute("aria-label", t("选择附近地点"));
  picker.addEventListener("click", event => {
    if (event.target === picker) picker.close();
  });
  node.append(picker);
  function openPlace(place) {
    const nearby = groups.get(place);
    if (!nearby || nearby.length === 1) return onSelect(place);
    const close = document.createElement("button");
    close.textContent = t("关闭");
    close.onclick = () => picker.close();
    const heading = document.createElement("header");
    heading.append((en ? "Nearby · " : "附近地点 · ") + nearby.length, close);
    picker.replaceChildren(heading);
    for (const item of nearby) {
      const button = document.createElement("button");
      button.textContent = item.name;
      button.onclick = () => {
        picker.close();
        onSelect(item);
      };
      picker.append(button);
    }
    picker.showModal();
    picker.scrollTop = 0;
  }
  const markers = places.map((place) => {
    const pin = placePin(place, openPlace);
    labels.append(pin);
    return { place, pin, radius: radius(place), vector: position(place.latitude, place.longitude) };
  });
  chart.append(labels);

  const more = control("+", "放大地球", () => zoomBy(1.5));
  const less = control("−", "缩小地球", () => zoomBy(1 / 1.5));
  control("全图", "重置地球视角", () => {
    center = { ...initialView };
    fit = false;
    zoom = 1;
    schedule();
  });
  let center = { ...initialView };
  let zoom = initialZoom;
  let fit = true;
  let selected = null;
  const pointers = new Map();
  let frame = 0;
  let width = 0;
  let height = 0;
  let disposed = false;
  const projection = new Vector3();
  const bounds = new ResizeObserver(schedule);
  bounds.observe(chart);
  const lighting = new MutationObserver(schedule);
  lighting.observe(document.body,{attributes:true,attributeFilter:["data-night"]});

  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw);
  }
  function zoomBy(factor, anchor) {
    fit = false;
    const previous = zoom;
    zoom = clamp(zoom * factor, 1, maxZoom);
    if (anchor && zoom > previous) {
      // Keep the point under the cursor in view as the globe expands.
      const rect = canvas.getBoundingClientRect();
      const scale = 2.44 * (1 / previous - 1 / zoom) / (Math.min(width, height) * rad);
      turn((anchor.x - rect.left - width / 2) * scale / Math.max(.25, Math.cos(center.latitude * rad)),
        (rect.top + height / 2 - anchor.y) * scale);
    }
    schedule();
  }
  function turn(x, y) {
    center.longitude = (center.longitude + x) % 360;
    center.latitude = Math.max(-87, Math.min(87, center.latitude + y));
    schedule();
  }

  function draw() {
    frame = 0;
    const w = chart.clientWidth;
    const h = chart.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setSize(w, h, false);
      width = w;
      height = h;
    }
    // Keep the brass graduation visible on narrow chart windows until
    // the visitor sets their own zoom, even after a device rotation.
    if (fit) zoom = clamp(1.22 * (w - 44) / Math.min(w,h), 1, initialZoom);
    const halfHeight = 1.22 * Math.max(1, h / w) / zoom;
    camera.left = -halfHeight * w / h;
    camera.right = -camera.left;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    const eye = position(center.latitude, center.longitude);
    camera.position.copy(eye).multiplyScalar(4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    sun.position.copy(new Vector3(-2, 3, 4).applyQuaternion(camera.quaternion));
    const night = document.body.hasAttribute("data-night");
    sky.intensity = night ? 1.45 : 1.95;
    sun.intensity = night ? 1.57 : 1.4;
    update(center, zoom, w/h, night);
    read(center,selected && Math.abs(center.longitude-selected.longitude)<.001 &&
      Math.abs(center.latitude-selected.latitude)<.001 ? selected : null);

    // The brass bezel follows the orthographic silhouette, including at
    // partial zooms. Never allocate a giant off-screen element at city scale.
    const diameter = h/halfHeight;
    limb.hidden = diameter > Math.hypot(w,h);
    if(!limb.hidden) limb.style.width = diameter + "px";
    renderer.render(scene, camera);
    more.disabled = zoom >= maxZoom;
    less.disabled = zoom <= 1;

    // The instrument rail is outside this projection, so even the lower
    // edge of the chart is available for selecting a place.
    const boxes = [];
    const hits = [];
    groups.clear();
    const compact = w < 480;
    const candidates = [...markers].sort((a, b) =>
      Number(b.place === selected) - Number(a.place === selected) ||
      b.place.visits.length - a.place.visits.length || b.vector.dot(eye) - a.vector.dot(eye));
    for (const { place, vector, pin, radius } of candidates) {
      projection.copy(vector).multiplyScalar(radius).project(camera);
      const x = (projection.x + 1) * w / 2;
      const y = (1 - projection.y) * h / 2;
      const margin = y < 60 ? w * .12 : 16;
      pin.hidden = vector.dot(eye) <= .12 || x < margin || x > w - margin || y < 18 ||
        y > h - 16;
      pin.setAttribute("aria-pressed", String(place === selected));
      if (pin.hidden) continue;
      const separation = zoom >= 4 ? 28 : compact ? 34 : 40;
      const group = hits.find(hit => Math.hypot(x - hit.x, y - hit.y) < separation);
      if (group) {
        pin.hidden = true;
        group.nearby.push(place);
        continue;
      }
      const nearby = [place];
      groups.set(place, nearby);
      hits.push({ pin, place, x, y, nearby });
    }
    for (const { pin, place, x, y, nearby } of hits) {
      const count = nearby.length;
      pin.setAttribute("aria-label", count > 1 ? en ? place.name + " · " + count + " nearby places" : place.name + "附近，选择 " + count + " 个地点之一" : place.name);
      pin.toggleAttribute("data-group", count > 1);
      pin.style.left = x + "px";
      pin.style.top = y + "px";
      const extra = count > 1 ? " +" + (count - 1) : "";
      const name = place.name + extra;
      if (pin.firstChild.textContent !== name) pin.firstChild.textContent = name;
      // Try both sides of each dot. Only the lettering consumes space here,
      // since the first pass already separated the pins themselves.
      const half = place.name.length * (en ? 3.8 : 6.5) + extra.length * 4 + 9;
      const inset = y < 74 ? w*.11 : 6;
      const left = clamp(x, half + inset, w - half - inset);
      pin.style.setProperty("--offset", (left - x) + "px");
      const options = [false,true].map(below=>({
        below, left:left-half, right:left+half, top:y+(below?10:-38), bottom:y+(below?38:-10)
      }));
      let label;
      if (boxes.length < (compact ? 4 : 9)) {
        label = options.find(box=>box.top>3 && box.bottom<h-2 &&
          !boxes.some(b=> box.left < b.right+9 && box.right+9>b.left &&
            box.top<b.bottom+6 && box.bottom+6>b.top) &&
          !hits.some(hit=>hit.pin!==pin && hit.x>box.left-10 && hit.x<box.right+10 &&
            hit.y>box.top-10 && hit.y<box.bottom+10));
      }
      if(!label && place===selected)label=options[Number(y<43)];
      pin.toggleAttribute("data-below",label?.below ?? y<43);
      pin.toggleAttribute("data-label",!!label);
      if(label)boxes.push(label);
    }
  }

  function separation() {
    const [a, b] = pointers.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  // Listen on the container so gestures can start on a marker too.
  let moved = false;
  chart.addEventListener("pointerdown", event => {
    if (picker.open || event.button !== 0 || controls.contains(event.target) || pointers.size >= 2) return;
    moved = pointers.size > 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.target.setPointerCapture(event.pointerId);
  });
  node.addEventListener("pointermove", event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const dx = last.x - event.clientX, dy = event.clientY - last.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    const distance = pointers.size === 2 ? separation() : 0;
    last.x = event.clientX;
    last.y = event.clientY;
    if (distance) {
      const [a, b] = pointers.values();
      zoomBy(separation() / distance, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    } else {
      const speed = 2.44 / (Math.min(width, height) * zoom * rad);
      turn(dx * speed / Math.max(.25, Math.cos(center.latitude * rad)), dy * speed);
    }
  });
  node.addEventListener("lostpointercapture", event => pointers.delete(event.pointerId));
  node.addEventListener("click", event => {
    if (!picker.open && moved && event.detail && !controls.contains(event.target)) event.stopPropagation();
  }, true);
  chart.addEventListener("wheel", event => {
    if (picker.open) return;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    if ((delta > 0 && zoom <= 1) || (delta < 0 && zoom >= maxZoom)) return;
    event.preventDefault();
    zoomBy(Math.exp(-clamp(delta, -200, 200) * (event.ctrlKey ? .012 : .002)), event);
  }, { passive: false });
  canvas.addEventListener("keydown", (event) => {
    if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      zoomBy(event.key === "-" ? 1 / 1.5 : 1.5);
      return;
    }
    const step = 12 / zoom;
    const direction = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key];
    if (!direction) return;
    event.preventDefault();
    turn(...direction);
  });
  renderer.onDeviceLost = fallback;
  canvas.addEventListener("webglcontextlost", fallback);

  return {
    node,
    select(place) {
      selected = place;
      center = place ? { latitude: Math.max(-87, Math.min(87, place.latitude)), longitude: place.longitude } : { ...initialView };
      fit = !place;
      zoom = place ? Math.max(zoom, 5) : initialZoom;
      schedule();
    },
    dispose() {
      disposed = true;
      bounds.disconnect();
      lighting.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", fallback);
      texture.dispose();
      material.dispose();
      geometry.dispose();
      renderer.dispose();
    },
  };
}
