import { t } from "./i18n.js";
import {
  Box3, CanvasTexture, MathUtils, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createTransparentRenderer } from "./renderer.js";
import { illustrationPipeline, illustrationTime, paintModel } from "./illustration.js";
import { createAtmosphere } from "./atmosphere.js";

const initialYaw = 0.74;
const initialPitch = 0.34;
const orbitLimit = 0.47;
const normalHint = "点纸签打开档案";
const orbitHint = "拖动换视角 · 点纸签";
const locations = {
  mail: [0.8, 1.1, 0.8],
  books: [-0.35, 1.35, 1.90],
  works: [-0.11, 1.99, -2.37],
  study: [-1.95, 1.92, -1.45],
  milestones: [2.38, 1.39, -0.38],
  trips: [1.92, 1.94, -2.39],
};

function floorShadow(width, depth) {
  const pixels = document.createElement("canvas");
  pixels.width = pixels.height = 96;
  const context = pixels.getContext("2d");
  const tone = context.createRadialGradient(48, 48, 8, 48, 48, 48);
  tone.addColorStop(0, "rgba(41, 60, 39, .35)");
  tone.addColorStop(.6, "rgba(41, 60, 39, .19)");
  tone.addColorStop(1, "rgba(41, 60, 39, 0)");
  context.fillStyle = tone;
  context.fillRect(0, 0, 96, 96);
  const map = new CanvasTexture(pixels);
  const shadow = new Mesh(
    new PlaneGeometry(width * 1.5, depth * 1.6),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.055;
  return shadow;
}

export async function mount(room, { bytes, base }) {
  const canvas = room.querySelector("#room-canvas");
  const controls = room.closest(".room-frame").querySelector(".room-controls");
  const hint = document.querySelector("#room-instructions");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = await createTransparentRenderer(canvas);

  let model;
  try {
    const asset = await new GLTFLoader().parseAsync(bytes, base);
    model = asset.scene;
  } catch (error) {
    renderer.dispose();
    throw error;
  }

  const scene = new Scene();
  scene.add(model);
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  model.position.sub(center);
  model.position.y += size.y / 2;
  scene.add(floorShadow(size.x, size.z));
  const target = new Vector3(0, size.y * 0.46, 0);
  const distance = Math.hypot(size.x, size.y, size.z) * 1.6;
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const time = illustrationTime();
  const effects = createAtmosphere(time);
  scene.add(effects.group);
  paintModel(model, { ...time, room: true });
  const pipeline = illustrationPipeline(renderer, scene, camera, { room: true, night: time.night });

  const anchors = [...room.querySelectorAll(".hotspot")].map((link) => ({
    link,
    point: new Vector3(...locations[link.dataset.route]),
  }));
  const projected = new Vector3();
  let roomWidth, roomHeight;
  let yaw = initialYaw;
  let pitch = initialPitch;
  let nextYaw = yaw;
  let nextPitch = pitch;
  let night = room.dataset.light === "night" ? 1 : 0;
  let nextNight = night;
  let frame = 0;
  let previous = 0;
  let drag = null;
  let lost = false;
  let visible = false;
  let ambientTime = 0;

  function draw(now) {
    frame = 0;
    if (room.hasAttribute("data-interior") || lost || document.hidden || !room.clientWidth || !room.clientHeight) return;
    const immediate = reduced.matches;
    const active = visible && !immediate;
    const moving = Math.abs(nextYaw - yaw) + Math.abs(nextPitch - pitch) + Math.abs(nextNight - night) > 0.002;
    if (active && !moving && now - previous < 30) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const elapsed = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    if (active) ambientTime += elapsed;
    yaw = immediate ? nextYaw : MathUtils.damp(yaw, nextYaw, 12, elapsed);
    pitch = immediate ? nextPitch : MathUtils.damp(pitch, nextPitch, 12, elapsed);
    night = immediate ? nextNight : MathUtils.damp(night, nextNight, 8, elapsed);

    camera.position.set(
      distance * Math.sin(yaw) * Math.cos(pitch),
      target.y + distance * Math.sin(pitch),
      distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
    time.night.value = night;
    time.clock.value = immediate ? 0 : ambientTime;
    effects.update(time.clock.value, night, camera);
    pipeline.render();

    // Give the labels nearest free slots around their projected objects.
    const placed = [];
    for (const { link, point, labelWidth, labelHeight } of anchors) {
      projected.copy(point).project(camera);
      const width = roomWidth, height = roomHeight;
      const px = (projected.x + 1) * width / 2;
      const py = (1 - projected.y) * height / 2;
      const left = labelWidth / 2 + 6, top = labelHeight / 2 + 8;
      const x = MathUtils.clamp(px, left, width - left);
      const y = MathUtils.clamp(py, top, height - top);
      const xs = [x], ys = [y];
      for (const other of placed) {
        const dx = (other.labelWidth + labelWidth) / 2 + 6;
        const dy = (other.labelHeight + labelHeight) / 2 + 9;
        xs.push(other.x - dx, other.x + dx);
        ys.push(other.y - dy, other.y + dy);
      }
      let best = { x, y, labelWidth, labelHeight }, distance = Infinity;
      for (const cx of xs) for (const cy of ys) {
        const cost = (cx - x) ** 2 + (cy - y) ** 2;
        if (cost >= distance || cx < left || cx > width - left || cy < top || cy > height - top) continue;
        if (placed.some(other => Math.abs(cx - other.x) < (labelWidth + other.labelWidth)/2 + 6 &&
            Math.abs(cy - other.y) < (labelHeight + other.labelHeight)/2 + 9)) continue;
        best = { x: cx, y: cy, labelWidth, labelHeight };
        distance = cost;
      }
      placed.push(best);
      link.style.setProperty("--room-x", best.x + "px");
      link.style.setProperty("--room-y", best.y + "px");
    }

    if (active || moving) frame = requestAnimationFrame(draw);
  }

  function requestDraw() {
    if (frame || lost || document.hidden) return;
    previous = performance.now() - 16;
    frame = requestAnimationFrame(draw);
  }

  function resize() {
    const width = room.clientWidth;
    const height = room.clientHeight;
    if (!width || !height || lost) return;
    roomWidth = width;
    roomHeight = height;
    for (const anchor of anchors) {
      anchor.labelWidth = anchor.link.offsetWidth;
      anchor.labelHeight = anchor.link.offsetHeight;
    }
    const aspect = width / height;
    const halfHeight = Math.max(size.y * 0.64 + size.z * 0.135, Math.hypot(size.x, size.z) * 0.53 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    requestDraw();
  }

  function turn(delta) {
    nextYaw = MathUtils.clamp(nextYaw + delta, initialYaw - orbitLimit, initialYaw + orbitLimit);
    requestDraw();
  }

  for (const button of controls.querySelectorAll("[data-room-turn]")) {
    button.addEventListener("click", () => turn(0.25 * Number(button.dataset.roomTurn)));
  }
  controls.querySelector("[data-room-reset]").addEventListener("click", () => {
    nextYaw = initialYaw;
    nextPitch = initialPitch;
    requestDraw();
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: nextYaw, pitch: nextPitch };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    nextYaw = MathUtils.clamp(drag.yaw - (event.clientX - drag.x) * 0.006, initialYaw - orbitLimit, initialYaw + orbitLimit);
    if (event.pointerType === "mouse") {
      nextPitch = MathUtils.clamp(drag.pitch + (event.clientY - drag.y) * 0.004, initialPitch - 0.1, initialPitch + 0.18);
    }
    requestDraw();
  });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });

  const weather = new MutationObserver(() => {
    nextNight = room.dataset.light === "night" ? 1 : 0;
    requestDraw();
  });
  const dimensions = new ResizeObserver(resize);
  function syncMotion() {
    room.dataset.motion = visible && !document.hidden && !reduced.matches && !lost ? "on" : "off";
    cancelAnimationFrame(frame);
    frame = 0;
    if (visible) requestDraw();
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  function fallback() {
    lost = true;
    cancelAnimationFrame(frame);
    weather.disconnect();
    dimensions.disconnect();
    intersection.disconnect();
    document.removeEventListener("visibilitychange", syncMotion);
    reduced.removeEventListener("change", syncMotion);
    room.dataset.motion = "off";
    room.dataset["3d"] = "off";
    controls.hidden = true;
    hint.textContent = t(normalHint);
  }
  renderer.onDeviceLost = fallback;
  canvas.addEventListener("webglcontextlost", fallback);
  weather.observe(room, { attributeFilter: ["data-light"] });
  dimensions.observe(room);
  intersection.observe(canvas);
  document.addEventListener("visibilitychange", syncMotion);
  reduced.addEventListener("change", syncMotion);
  resize();
  if (frame) {
    cancelAnimationFrame(frame);
    draw(performance.now());
  }
  if (!lost) {
    room.dataset["3d"] = "on";
    room.dataset.backend = renderer.backend.isWebGPUBackend ? "webgpu" : "webgl2";
    controls.hidden = false;
    hint.textContent = t(orbitHint);
  }
}
