import { Color, MeshBasicNodeMaterial, RenderPipeline } from "three";
import {
  dot, float, luminance, max, mix, normalView, normalWorld, pass, positionViewDirection,
  positionWorld, screenSize, screenUV, smoothstep, texture, uniform, vec2, vec3, vec4,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";

export const lampPosition = [-1.02, 1.42, 1.92];

// The light direction and normals live in world space so the painted shadow
// shapes stay on the surface while the camera or character turns.
export function paintModel(model, { night, clock, room = false }) {
  const materials = new Map();
  const n = normalWorld.normalize();
  const lightDirection = room ? vec3(-0.80, 0.56, -0.18) : vec3(-0.64, 0.62, 0.50);
  const light = dot(n, lightDirection.normalize());
  const levels = smoothstep(-0.19, -0.12, light).mul(0.22)
    .add(smoothstep(0.26, 0.33, light).mul(0.43))
    .add(smoothstep(0.67, 0.74, light).mul(0.35));
  const lit = mix(vec3(0.47, 0.61, 0.82), vec3(1.36, 1.14, 0.90), levels);
  const viewEdge = float(1).sub(dot(normalView.normalize(), positionViewDirection).abs());
  const rim = smoothstep(0.66, 0.96, viewEdge).mul(smoothstep(-0.2, 0.75, light));
  const daylight = lit.add(vec3(0.28, 0.22, 0.11).mul(rim));

  let lighting = daylight;
  if (room) {
    // Cast a soft projection through the arch from the exterior toward the floor.
    const p = positionWorld;
    const fromWindow = p.x.add(2.48);
    const archY = p.y.add(fromWindow.mul(0.67));
    const archZ = p.z.sub(fromWindow.mul(0.26)).add(0.14);
    const archTop = archY.sub(1.78).max(0).div(0.96);
    const opening = float(1).sub(smoothstep(0.78, 1.03, archZ.div(1.57).pow(2).add(archTop.pow(2))));
    const sill = smoothstep(0.91, 1.14, archY);
    const floorFacing = smoothstep(0.36, 0.88, n.y);
    const movingShade = p.x.mul(5.6).add(p.z.mul(6.4)).add(clock.mul(0.5).sin().mul(0.44)).sin();
    const brokenShade = p.z.mul(12.3).sub(p.x.mul(3.7)).add(clock.mul(0.68).cos().mul(0.34)).sin();
    const dapple = smoothstep(-0.42, 0.42, movingShade.add(brokenShade.mul(0.46))).mul(0.40).add(0.60);
    const projection = opening.mul(sill).mul(floorFacing).mul(dapple)
      .mul(smoothstep(-0.12, 0.24, fromWindow));
    // Match the muntins of the new sash, in window space.
    const bars = archZ.sub(.42).mul(Math.PI / .72).sin().abs();
    const throughGlass = smoothstep(.035, .27, bars).mul(.7).add(.3);
    const sunny = daylight.add(projection.mul(throughGlass).mul(vec3(.28, .22, .14)));

    const lampVector = vec3(...lampPosition).sub(p);
    const falloff = float(1).sub(smoothstep(0.10, 2.40, lampVector.length())).pow(1.5);
    const lampAngle = smoothstep(-0.29, 0.65, dot(n, lampVector.normalize())).mul(0.75).add(0.25);
    const lampLight = falloff.mul(lampAngle).mul(clock.mul(1.4).sin().mul(0.022).add(1.7));
    const moonlit = mix(vec3(0.23, 0.31, 0.50), vec3(0.48, 0.59, 0.78), levels)
      .add(vec3(1.52, 0.79, 0.30).mul(lampLight))
      .add(vec3(0.06, 0.12, 0.23).mul(rim));
    const stand = p.xz.sub(vec2(1.83, 1.16)).length();
    const contact = float(1).sub(smoothstep(.25, .56, stand))
      .mul(float(1).sub(smoothstep(.14, .20, p.y))).mul(.38);
    lighting = mix(sunny, moonlit, night).mul(float(1).sub(contact));
  }

  function painted(original) {
    if (materials.has(original)) return materials.get(original);
    const material = new MeshBasicNodeMaterial({
      side: original.side,
      transparent: original.transparent,
      alphaTest: original.alphaTest,
      opacity: original.opacity,
    });
    const base = original.map ? texture(original.map).rgb : vec3(1);
    const albedo = base.mul(original.color ?? new Color(0xffffff));
    const paper = vec3(1.04, 1.0, .93).mul(luminance(albedo));
    material.colorNode = (room ? mix(albedo, paper, .24) : albedo).mul(lighting);
    materials.set(original, material);
    return material;
  }

  model.traverse((object) => {
    if (!object.isMesh) return;
    object.material = Array.isArray(object.material) ? object.material.map(painted) : painted(object.material);
  });
}

export function illustrationPipeline(renderer, scene, camera, { room = false, night } = {}) {
  const scenePass = pass(scene, camera);
  const beauty = scenePass.getTextureNode("output");
  const depth = scenePass.getTextureNode("depth");
  const pixel = vec2(room ? 1.20 : 1.34).div(screenSize);
  const center = depth.r;
  const horizontal = vec2(pixel.x, 0);
  const vertical = vec2(0, pixel.y);
  // Use only the nearer side of a depth discontinuity, which avoids drawing
  // the HUD or the painted sky into the object's outline.
  const dx = max(depth.sample(screenUV.add(horizontal)).r, depth.sample(screenUV.sub(horizontal)).r);
  const dy = max(depth.sample(screenUV.add(vertical)).r, depth.sample(screenUV.sub(vertical)).r);
  const ink = smoothstep(room ? 0.0010 : 0.0017, room ? 0.0079 : 0.010, max(dx, dy).sub(center))
    .mul(room ? 0.48 : 0.58);
  const shadowInk = room ? mix(vec3(0.29, 0.24, 0.32), vec3(0.20, 0.26, 0.42), night) : vec3(0.48, 0.31, 0.20);
  // Lift deep shadows into blue ink, keeping the transparent sky clear.
  const wash = beauty.rgb.add(vec3(.012, .018, .038).mul(beauty.a).mul(
    float(1).sub(smoothstep(.02, .38, luminance(beauty.rgb)))));
  const outlined = mix(wash, wash.mul(shadowInk), ink);
  const pipeline = new RenderPipeline(renderer);
  if (room) {
    const glow = bloom(beauty, 0.40, 0.48, 0.99);
    glow.setResolutionScale(0.32);
    const spill = glow.rgb;
    // Keep the CSS sky visible through the render target while letting a small
    // amount of the practical light extend beyond an opaque surface.
    const alpha = max(beauty.a, luminance(spill).mul(0.35).clamp(0, 0.24));
    pipeline.outputNode = vec4(outlined.add(spill), alpha);
  } else {
    pipeline.outputNode = vec4(outlined, beauty.a);
  }
  return pipeline;
}

export function illustrationTime() {
  return { night: uniform(0), clock: uniform(0) };
}
