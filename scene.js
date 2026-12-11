import { MathUtils, OrthographicCamera, Scene } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createTransparentRenderer } from "./renderer.js";
import { illustrationPipeline, paintModel } from "./illustration.js";

export async function mount(portrait) {
  const canvas = portrait.querySelector("canvas");
  const spin = portrait.querySelector(".spin");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = await createTransparentRenderer(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1.25, 1.25, 1.25, -1.25, 0.1, 30);
  camera.position.set(0, 2.36, 6.5);
  camera.lookAt(0, 1.135, 0);
  let operator;
  try {
    const model = await new GLTFLoader().loadAsync("./assets/roam-operator.glb?v=painted-cartoon");
    operator = model.scene;
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  scene.add(operator);
  paintModel(operator, {});
  const pipeline = illustrationPipeline(renderer, scene, camera);
  const initialAngle = -0.14;
  let goal = initialAngle;
  let angle = goal;
  const start = performance.now();
  let lastFrame = start;
  let frame = 0;
  let visible = false;
  let lost = false;

  function resize() {
    const { width, height } = portrait.getBoundingClientRect();
    if (lost || !width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(1.27, 0.62 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (motion.matches || !visible) draw(performance.now());
  }

  function draw(now) {
    const time = (now - start) / 1000;
    const elapsed = Math.min((now - lastFrame) / 1000, 0.05);
    const animated = !motion.matches;
    lastFrame = now;
    angle = animated ? MathUtils.damp(angle, goal, 4.6, elapsed) : goal;
    operator.rotation.y = angle + (animated ? Math.sin(time * 0.85) * 0.07 : 0);
    operator.scale.y = animated ? 1 + Math.sin(time * 1.6) * 0.012 : 1;
    pipeline.render();
  }

  function animate(now) {
    frame = 0;
    if (!visible || lost || document.hidden || motion.matches) return;
    if (now - lastFrame >= 29 || Math.abs(goal - angle) > 0.003) draw(now);
    frame = requestAnimationFrame(animate);
  }

  function syncLoop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (visible && !lost && !document.hidden) {
      lastFrame = performance.now();
      if (motion.matches) draw(lastFrame);
      else frame = requestAnimationFrame(animate);
    }
  }

  function fallback() {
    lost = true;
    syncLoop();
    portrait.dataset["3d"] = "off";
    spin.hidden = true;
  }

  renderer.onDeviceLost = fallback;
  canvas.addEventListener("webglcontextlost", fallback);
  spin.addEventListener("click", () => {
    goal += motion.matches ? Math.PI / 3 : Math.PI * 2;
    if (motion.matches && !lost) draw(performance.now());
  });
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncLoop();
  });
  intersection.observe(portrait);
  const observer = new ResizeObserver(resize);
  observer.observe(portrait);
  document.addEventListener("visibilitychange", syncLoop);
  motion.addEventListener("change", syncLoop);

  resize();
  if (lost) return;
  portrait.dataset["3d"] = "on";
  portrait.dataset.backend = renderer.backend.isWebGPUBackend ? "webgpu" : "webgl2";
  spin.hidden = false;
}
