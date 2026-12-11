import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshBasicNodeMaterial, Object3D,
  PlaneGeometry, Shape, ShapeGeometry, Vector3,
} from "three";
import { float, smoothstep, uv, vec3 } from "three/tsl";
import { lampPosition } from "./illustration.js";

const dustCount = 38;
const leafCount = 7;
function seed(index, salt) {
  const value = Math.sin(index * 19.227 + salt * 41.73) * 951.135;
  return value - Math.floor(value);
}

function moteTexture() {
  const image = document.createElement("canvas");
  image.width = image.height = 48;
  const context = image.getContext("2d");
  const fade = context.createRadialGradient(24, 24, 0, 24, 24, 24);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(0.17, "#fffffff5");
  fade.addColorStop(0.40, "#ffffff67");
  fade.addColorStop(1, "#ffffff00");
  context.fillStyle = fade;
  context.fillRect(0, 0, 48, 48);
  return new CanvasTexture(image);
}

function beam(start, end, width, clock, night) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([
    start[0], start[1], start[2] - width * 0.42,
    start[0], start[1], start[2] + width * 0.42,
    end[0], end[1], end[2] - width * 0.78,
    end[0], end[1], end[2] + width * 0.78,
  ], 3));
  geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  const material = new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true, depthWrite: false });
  const st = uv();
  const edge = float(1).sub(smoothstep(0.04, 0.5, st.x.sub(0.5).abs()));
  const ends = smoothstep(0, 0.20, st.y).mul(float(1).sub(smoothstep(0.40, 1, st.y)));
  const sway = st.x.mul(7).add(clock.mul(0.42)).sin().mul(0.044).add(0.12);
  material.colorNode = vec3(1.46, 1.16, 0.65);
  material.opacityNode = edge.mul(ends).mul(sway).mul(float(1).sub(night));
  return new Mesh(geometry, material);
}

function leafGeometry() {
  const shape = new Shape();
  shape.moveTo(-0.54, 0);
  shape.quadraticCurveTo(-0.02, 0.43, 0.56, 0.05);
  shape.quadraticCurveTo(0.03, -0.39, -0.54, 0);
  return new ShapeGeometry(shape, 6);
}

export function createAtmosphere({ clock, night }) {
  const group = new Group();
  const proxy = new Object3D();
  const lamp = new Vector3(...lampPosition);
  group.add(
    beam([-2.54, 2.38, -0.95], [0.60, 0.22, 0.53], 1.06, clock, night),
    beam([-2.54, 2.02, 0.22], [0.42, 0.23, 1.54], 0.60, clock, night),
  );

  const texture = moteTexture();
  const dustMaterial = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const dust = new InstancedMesh(new PlaneGeometry(1, 1), dustMaterial, dustCount);
  const leavesMaterial = new MeshBasicMaterial({ side: DoubleSide, transparent: true, depthWrite: false });
  const leaves = new InstancedMesh(leafGeometry(), leavesMaterial, leafCount);
  const glowMaterial = new MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false,
    color: new Color().setRGB(1.95, 0.97, 0.30),
  });
  const glow = new Mesh(new PlaneGeometry(0.49, 0.49), glowMaterial);
  glow.position.copy(lamp).add(new Vector3(-0.11, 0.05, -0.07));

  // The geometry is reused; only instance transforms are updated during drift.
  for (const mesh of [dust, leaves]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
  }
  group.add(dust, leaves, glow);
  const leafColors = [0x7a981f, 0xa2aa31, 0x758c42, 0xc3a74d].map((value) => new Color(value));
  for (let index = 0; index < leafCount; index++) {
    leaves.setColorAt(index, leafColors[index % leafColors.length]);
  }

  function update(seconds, darkness, camera) {
    dustMaterial.color.setRGB(1.36 + darkness * 0.80, 1.18 + darkness * 0.10, 0.66 - darkness * 0.34);
    for (let index = 0; index < dustCount; index++) {
      const phase = (seed(index, 1) + seconds * (0.035 + seed(index, 2) * 0.032)) % 1;
      const angle = seed(index, 3) * Math.PI * 2 + seconds * 0.42;
      const lane = seed(index, 4);
      const drift = Math.sin(angle) * 0.16;
      const x = -2.43 + phase * 3.50;
      const y = 2.26 - phase * 1.39 + drift + (lane - 0.5) * 0.82;
      const z = seed(index, 5) * 1.83 - 0.97 + phase * 1.37 + Math.cos(angle * 0.8) * 0.18;
      proxy.position.set(
        MathUtils.lerp(x, lamp.x + Math.cos(angle) * (0.45 + lane), darkness),
        MathUtils.lerp(y, lamp.y + Math.sin(angle * 0.68) * 0.49 + (phase - 0.5) * 0.52, darkness),
        MathUtils.lerp(z, lamp.z + Math.sin(angle) * (0.40 + lane * 0.78), darkness),
      );
      const pulse = 0.55 + Math.sin(angle * 1.7) * 0.36;
      const envelope = Math.sin(Math.PI * phase);
      proxy.quaternion.copy(camera.quaternion);
      const size = (0.025 + lane * 0.045) * pulse * envelope;
      proxy.scale.setScalar(index > 16 ? size * MathUtils.lerp(1, 0.42, darkness) : size);
      proxy.updateMatrix();
      dust.setMatrixAt(index, proxy.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < leafCount; index++) {
      const phase = (seed(index, 6) + seconds * (0.041 + seed(index, 7) * 0.025)) % 1;
      const roll = seconds * (0.77 + seed(index, 8)) + index * 1.75;
      proxy.position.set(
        -2.76 + phase * 1.56 + Math.sin(roll * 0.77) * 0.19,
        2.66 - phase * 1.54 + Math.sin(roll * 1.35) * 0.15,
        -1.65 + seed(index, 2) * 2.85 + Math.sin(roll * 0.43) * 0.38,
      );
      proxy.rotation.set(roll * 0.63, roll, roll * 0.62);
      proxy.scale.setScalar((0.082 + seed(index, 9) * 0.077) * Math.sin(Math.PI * phase));
      proxy.updateMatrix();
      leaves.setMatrixAt(index, proxy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    leavesMaterial.opacity = MathUtils.lerp(0.90, 0.08, darkness);
    glow.quaternion.copy(camera.quaternion);
    glowMaterial.opacity = darkness * (0.28 + Math.sin(seconds * 1.46) * 0.014);
  }

  return { group, update };
}
