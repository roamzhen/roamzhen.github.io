import { WebGPURenderer } from "three";

let adapterProbe;

export async function createTransparentRenderer(canvas) {
  adapterProbe ??= navigator.gpu?.requestAdapter().catch(() => null) ?? Promise.resolve(null);
  const forceWebGL = !(await adapterProbe);
  const options = { canvas, forceWebGL, alpha: true, antialias: true };

  if (forceWebGL) {
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) throw new Error("WebGPU and WebGL 2 are unavailable.");
    options.context = context;
  }

  const renderer = new WebGPURenderer(options);
  await renderer.init();
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  return renderer;
}
