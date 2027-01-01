import { MutableRefObject, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AccidentId, CAPACITY_ML, ObjectId, fluidDensityAt, getObject } from '../data/liquidLab';
import {
  createBaseLabScene,
  createFlameShaderMaterial,
  createGlassMaterial,
  createLabTable,
  disposeScene,
} from '../labs/sceneHelpers';

// ============================================================================
// What the bench asks the scene to show
// ============================================================================

export interface SceneLayer {
  key: string;
  colorHex: string;
  tint: number;
  ior: number;
  viscosity: number;
  density: number;
  volumeMl: number;
}

export interface SceneBottle {
  id: string;
  /** Shelf entry this bottle stands for, given back when it pours */
  source: string;
  /** Experiment it belongs to: a dose never follows the user into another one */
  bench: string;
  label: string;
  colorHex: string;
  tint: number;
  viscosity: number;
  /** mL (or g) per second when fully tilted */
  rate: number;
  solid: boolean;
}

export interface SceneView {
  vessel: 'beaker' | 'cylinder';
  layers: SceneLayer[];
  sediments: { colorHex: string; mmol: number }[];
  fizz: number;
  boiling: boolean;
  heating: boolean;
  tempC: number;
  bottle: SceneBottle;
  /** The "pour" button is held down */
  pouring: boolean;
  /** Running total of the exact doses asked for; the scene pours each increase */
  asked: number;
  stirs: number;
  objects: ObjectId[];
  accident: AccidentId | null;
}

interface LiquidScene3DProps {
  view: SceneView;
  onPour: (amount: number, source: string) => void;
  /** True while the scene is animating, i.e. able to pour a dose by itself */
  liveRef: MutableRefObject<boolean>;
  ariaLabel: string;
  failedText: string;
}

const VESSELS = {
  beaker: { radius: 0.6, height: 1.5, mlToHeight: 1.35 / CAPACITY_ML, baseY: 0.88 },
  cylinder: { radius: 0.42, height: 2.05, mlToHeight: 1.9 / CAPACITY_ML, baseY: 0.24 },
};
const TABLE_Y = 0.16;
const BOTTLE_HEIGHT = 0.92;
const BOTTLE_REST = new THREE.Vector3(1.55, TABLE_Y, 0.3);
const MAX_TILT = 1.85;
const thickness = (viscosity: number) => Math.max(0, Math.log10(viscosity));
const smooth = THREE.MathUtils.smoothstep;

// ============================================================================
// Geometry rebuilt every frame: liquid layers and tubes
// ============================================================================

const SEGMENTS = 40;
const RINGS = 6;

/** One liquid layer: a wall plus a top surface that can tilt, ripple and curve up at the glass */
class LayerMesh {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  volume = 0;
  target = 0;
  density = 1;
  ior = 1.33;
  viscosity = 1;
  color = new THREE.Color();
  targetColor = new THREE.Color();
  tint = 0;
  targetTint = 0;

  constructor(layer: SceneLayer) {
    const row = SEGMENTS + 1;
    const count = row * 2 + 1 + row * RINGS;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const shade = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      // Deeper liquid absorbs more light
      const value = i < row ? 1 : i < row * 2 ? 0.72 : 1.08;
      shade.fill(value, i * 3, i * 3 + 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i += 1) index.push(i, row + i, i + 1, i + 1, row + i, row + i + 1);
    const center = row * 2;
    const ring = (k: number, i: number) => center + 1 + (k - 1) * row + i;
    for (let i = 0; i < SEGMENTS; i += 1) {
      index.push(center, ring(1, i), ring(1, i + 1));
      for (let k = 1; k < RINGS; k += 1) {
        index.push(ring(k, i), ring(k + 1, i), ring(k, i + 1), ring(k, i + 1), ring(k + 1, i), ring(k + 1, i + 1));
      }
    }
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        roughness: 0.07,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      })
    );
    this.mesh.frustumCulled = false;
    this.color.set(layer.colorHex);
    this.tint = layer.tint;
  }

  build(radius: number, bottom: (x: number, z: number) => number, top: (x: number, z: number) => number) {
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const row = SEGMENTS + 1;
    for (let i = 0; i <= SEGMENTS; i += 1) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      const x = sin * radius;
      const z = cos * radius;
      const low = Math.max(0, bottom(x, z));
      const high = Math.max(low, top(x, z));
      pos.setXYZ(i, x, high, z);
      pos.setXYZ(row + i, x, low, z);
      for (let k = 1; k <= RINGS; k += 1) {
        // Rings get closer near the glass, where the meniscus curves
        const r = radius * (1 - Math.pow(1 - k / RINGS, 1.8));
        pos.setXYZ(row * 2 + 1 + (k - 1) * row + i, sin * r, k === RINGS ? high : Math.max(0, top(sin * r, cos * r)), cos * r);
      }
    }
    pos.setXYZ(row * 2, 0, Math.max(0, top(0, 0)), 0);
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A tube through moving points, for the poured stream and the stirring rod */
class TubeMesh {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  points: THREE.Vector3[];
  radii: number[];
  private sides = 10;

  constructor(rings: number, material: THREE.MeshPhysicalMaterial) {
    this.points = Array.from({ length: rings }, () => new THREE.Vector3());
    this.radii = new Array<number>(rings).fill(0.02);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rings * this.sides * 3), 3));
    const index: number[] = [];
    for (let r = 0; r < rings - 1; r += 1) {
      for (let s = 0; s < this.sides; s += 1) {
        const a = r * this.sides + s;
        const b = r * this.sides + ((s + 1) % this.sides);
        index.push(a, a + this.sides, b, b, a + this.sides, b + this.sides);
      }
    }
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  update() {
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    this.points.forEach((p, r) => {
      for (let s = 0; s < this.sides; s += 1) {
        const a = (s / this.sides) * Math.PI * 2;
        pos.setXYZ(r * this.sides + s, p.x + Math.cos(a) * this.radii[r], p.y, p.z - Math.sin(a) * this.radii[r]);
      }
    });
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

// ============================================================================
// Particles: ink swirls, bubbles, precipitate, foam, steam, drops
// ============================================================================

const SOFT = 0;
const BUBBLE = 1;
const GRAIN = 2;
type Motion = 'ink' | 'bubble' | 'floc' | 'foam' | 'steam' | 'drop' | 'chalk' | 'smoke';

interface Spawn {
  motion: Motion;
  x: number;
  y: number;
  z: number;
  size: number;
  color: THREE.Color;
  alpha: number;
  life: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

const MAX_PARTICLES = 900;

class Particles {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private items: (Spawn & { vx: number; vy: number; vz: number; age: number })[] = [];

  constructor() {
    const g = new THREE.BufferGeometry();
    const attribute = (name: string, size: number) =>
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * size), size));
    attribute('position', 3);
    attribute('aColor', 3);
    attribute('aLook', 3); // size, alpha, kind
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uScale: { value: 600 } },
        vertexShader: `
          attribute vec3 aColor;
          attribute vec3 aLook;
          uniform float uScale;
          varying vec3 vColor;
          varying vec2 vLook;
          void main() {
            vColor = aColor;
            vLook = aLook.yz;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aLook.x * uScale / -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying vec2 vLook;
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float d = length(p);
            if (d > 1.0) discard;
            vec3 c = vColor;
            float a = vLook.x;
            if (vLook.y < 0.5) {
              a *= pow(1.0 - d, 1.6);
            } else if (vLook.y < 1.5) {
              float glint = smoothstep(0.35, 0.0, length(p - vec2(-0.35, -0.4)));
              a *= 0.16 + 0.75 * smoothstep(0.55, 0.92, d) + glint;
            } else {
              c *= 1.0 - 0.45 * smoothstep(-0.4, 1.0, p.y);
              a *= smoothstep(1.0, 0.8, d);
            }
            gl_FragColor = vec4(c, a);
            #include <colorspace_fragment>
          }
        `,
      })
    );
    this.points.frustumCulled = false;
  }

  add(s: Spawn) {
    if (this.items.length >= MAX_PARTICLES) return;
    this.items.push({ vx: 0, vy: 0, vz: 0, ...s, color: s.color.clone(), age: 0 });
  }

  clear() {
    this.items = [];
  }

  step(dt: number, liquid: { radius: number; surface: number; viscosity: number; floor: number }) {
    const slow = 1 / (1 + thickness(liquid.viscosity) * 1.4);
    const edge = liquid.radius * 0.93;
    this.items = this.items.filter((p) => {
      p.age += dt;
      if (p.age > p.life) return false;
      const wobble = Math.sin(p.age * 7 + p.x * 40);
      if (p.motion === 'bubble') {
        p.y += (0.55 + p.size * 7) * slow * dt;
        p.x += wobble * 0.1 * dt;
        if (p.y > liquid.surface - 0.01) return false;
      } else if (p.motion === 'floc') {
        if (p.y > 0.03) p.y -= (0.1 + p.size * 1.6) * slow * dt;
        p.x += wobble * 0.03 * dt;
        p.z += Math.cos(p.age * 5 + p.z * 30) * 0.03 * dt;
      } else if (p.motion === 'chalk') {
        if (p.y > liquid.surface) p.vy -= 6 * dt;
        else p.vy += (-0.9 * slow - p.vy) * Math.min(1, dt * 8);
        p.y = Math.max(0.04, p.y + p.vy * dt);
        p.x += p.vx * dt * (p.y > 0.05 ? 1 : 0);
      } else if (p.motion === 'drop') {
        p.vy -= 6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const inside = Math.hypot(p.x, p.z) < liquid.radius;
        if (p.y < (inside ? liquid.surface : liquid.floor)) return false;
      } else {
        const drag = Math.exp(-dt * (p.motion === 'ink' ? 1.6 + 3 * (1 - slow) : 0.5));
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;
        p.x += (p.vx + wobble * 0.05) * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.size *= 1 + dt * (p.motion === 'foam' ? 0.15 : 0.55);
        if (p.motion === 'ink') p.y = THREE.MathUtils.clamp(p.y, 0.05, Math.max(0.05, liquid.surface - 0.05));
        if (p.motion === 'foam' && Math.hypot(p.x, p.z) > liquid.radius + 0.02) p.vy -= 1.6 * dt;
      }
      const inGlass = p.motion === 'ink' || p.motion === 'bubble' || p.motion === 'floc' || p.motion === 'chalk';
      const r = Math.hypot(p.x, p.z);
      if (inGlass && r > edge) {
        p.x *= edge / r;
        p.z *= edge / r;
      }
      return true;
    });

    const { position, aColor, aLook } = this.points.geometry.attributes as Record<string, THREE.BufferAttribute>;
    this.items.forEach((p, i) => {
      const t = p.age / p.life;
      const fade = Math.min(1, p.age * 6) * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1);
      const kind = p.motion === 'bubble' || p.motion === 'foam' ? BUBBLE : p.motion === 'floc' || p.motion === 'chalk' || p.motion === 'drop' ? GRAIN : SOFT;
      position.setXYZ(i, p.x, p.y, p.z);
      aColor.setXYZ(i, p.color.r, p.color.g, p.color.b);
      aLook.setXYZ(i, p.size, p.alpha * fade, kind);
    });
    position.needsUpdate = aColor.needsUpdate = aLook.needsUpdate = true;
    this.points.geometry.setDrawRange(0, this.items.length);
  }
}

// ============================================================================
// Glassware and props
// ============================================================================

const lathe = (profile: [number, number][], material: THREE.Material, segments = 48) =>
  new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments),
    material
  );

/** Real glass is nearly invisible face on and bright at grazing angles */
function clearGlass(faceOn: number, edge: number): THREE.MeshPhysicalMaterial {
  const material = createGlassMaterial(1.52, 0xe6f4ff, 1);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float grazing = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      diffuseColor.a = mix(${faceOn.toFixed(3)}, ${edge.toFixed(3)}, pow(grazing, 2.5));
      #include <opaque_fragment>`
    );
  };
  material.customProgramCacheKey = () => `clear-glass-${faceOn}-${edge}`;
  return material;
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createVessel(kind: SceneView['vessel']): { glass: THREE.Group; stand: THREE.Group } {
  const { radius: R, height: H, mlToHeight, baseY } = VESSELS[kind];
  const glass = new THREE.Group();
  const wall = lathe(
    [
      [0, -0.04],
      [R + 0.03, -0.04],
      [R + 0.035, H],
      [R + 0.09, H + 0.05],
      [R + 0.05, H + 0.04],
      [R + 0.005, H - 0.02],
      [R + 0.005, 0],
      [0, 0],
    ],
    clearGlass(0.05, 0.62)
  );
  wall.renderOrder = 20;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.08, 0.012, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = H + 0.05;
  rim.renderOrder = 21;

  const marks = canvasTexture(256, 512, (ctx) => {
    ctx.strokeStyle = ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    for (let ml = 25; ml <= CAPACITY_ML; ml += 25) {
      const y = 512 * (1 - (ml * mlToHeight) / H);
      const major = ml % 50 === 0;
      ctx.lineWidth = major ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(major ? 74 : 44, y);
      ctx.stroke();
      if (major) ctx.fillText(ml === CAPACITY_ML ? '250 mL' : String(ml), 88, y);
    }
  });
  const scale = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.04, R + 0.04, H, 24, 1, true, kind === 'beaker' ? 0.15 : 0.1, kind === 'beaker' ? 0.75 : 1),
    new THREE.MeshBasicMaterial({ map: marks, transparent: true, opacity: 0.85, depthWrite: false })
  );
  scale.position.y = H / 2;
  scale.renderOrder = 22;
  glass.add(wall, rim, scale);

  const stand = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.3 });
  if (kind === 'beaker') {
    // Tripod, gauze and Bunsen burner
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.08, 0.025, 10, 48), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = baseY - 0.09;
    stand.add(ring);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 10), metal);
      leg.position.set(Math.cos(a) * (R + 0.12), TABLE_Y + 0.31, Math.sin(a) * (R + 0.12));
      leg.rotation.set(Math.sin(a) * -0.1, 0, Math.cos(a) * 0.1);
      leg.castShadow = true;
      stand.add(leg);
    }
    const gauze = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.02, 40),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.75 })
    );
    gauze.position.y = baseY - 0.055;
    const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.07, 32), metal);
    burnerBase.position.y = TABLE_Y + 0.035;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.26, 20), metal);
    tube.position.y = TABLE_Y + 0.2;
    stand.add(gauze, burnerBase, tube);
  } else {
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.16, R + 0.2, 0.06, 6),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
    );
    foot.position.y = TABLE_Y + 0.02;
    foot.castShadow = true;
    stand.add(foot);
  }
  return { glass, stand };
}

function createBottle(bottle: SceneBottle, clip: THREE.Plane): THREE.Group {
  const group = new THREE.Group();
  const glass = lathe(
    [
      [0, 0],
      [0.27, 0],
      [0.29, 0.03],
      [0.29, 0.56],
      [0.24, 0.66],
      [0.1, 0.74],
      [0.09, 0.88],
      [0.12, 0.9],
      [0.12, BOTTLE_HEIGHT],
      [0.075, BOTTLE_HEIGHT],
      [0.075, 0.75],
    ],
    clearGlass(0.1, 0.7),
    36
  );
  glass.renderOrder = 32;
  const content = lathe(
    [
      [0, 0.03],
      [0.26, 0.03],
      [0.26, 0.55],
      [0.22, 0.64],
      [0.07, 0.74],
      [0.07, BOTTLE_HEIGHT],
      [0, BOTTLE_HEIGHT],
    ],
    new THREE.MeshPhysicalMaterial({
      color: bottle.colorHex,
      transparent: true,
      opacity: bottle.solid ? 1 : 0.34 + 0.6 * bottle.tint,
      roughness: bottle.solid ? 0.95 : 0.08,
      clearcoat: bottle.solid ? 0 : 1,
      side: THREE.DoubleSide,
      clippingPlanes: [clip],
    }),
    36
  );
  content.renderOrder = 30;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.296, 0.296, 0.27, 24, 1, true, -0.95, 1.9),
    new THREE.MeshStandardMaterial({
      roughness: 0.8,
      map: canvasTexture(384, 180, (ctx) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 384, 180);
        ctx.fillStyle = bottle.tint > 0.4 ? bottle.colorHex : '#0284c7';
        ctx.fillRect(0, 0, 384, 20);
        ctx.fillRect(0, 160, 384, 20);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let size = 64;
        do {
          size -= 3;
          ctx.font = `bold ${size}px Inter, sans-serif`;
        } while (ctx.measureText(bottle.label).width > 340 && size > 22);
        ctx.fillText(bottle.label, 192, 92);
      }),
    })
  );
  label.position.y = 0.29;
  label.renderOrder = 33;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  grip.position.y = 0.48;
  grip.name = 'grip-bottle';
  group.add(glass, content, label, grip);
  return group;
}

function createObject(id: ObjectId): THREE.Group {
  const group = new THREE.Group();
  const matte = (color: number, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  const size = getObject(id).size;
  if (id === 'cork') add(new THREE.CylinderGeometry(0.085, 0.07, size, 20), matte(0xc08a53, 0.95));
  if (id === 'candle') {
    add(new THREE.CylinderGeometry(0.07, 0.07, size, 20), matte(0xf43f5e, 0.55));
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), matte(0x1e293b), size / 2 + 0.02);
  }
  if (id === 'brick') {
    const plastic = matte(0xfacc15, 0.35);
    add(new THREE.BoxGeometry(0.2, size * 0.8, 0.12), plastic, -size * 0.1);
    for (const x of [-0.05, 0.05]) add(new THREE.CylinderGeometry(0.032, 0.032, size * 0.2, 14), plastic, size * 0.4).position.x = x;
  }
  if (id === 'egg') add(new THREE.SphereGeometry(size / 2, 24, 18), matte(0xe7bd91, 0.6)).scale.set(0.8, 1, 0.8);
  if (id === 'coin') {
    add(new THREE.CylinderGeometry(0.1, 0.1, size * 0.7, 28), matte(0xe2e8f0, 0.25, 0.95));
    add(new THREE.CylinderGeometry(0.06, 0.06, size * 0.75, 28), matte(0xfbbf24, 0.3, 0.95));
  }
  return group;
}

function disposeGroup(group: THREE.Object3D) {
  group.removeFromParent();
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    (node.geometry as THREE.BufferGeometry).dispose();
    const material = node.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.dispose();
  });
}

// ============================================================================
// The simulation loop
// ============================================================================

function startScene(
  container: HTMLDivElement,
  viewRef: MutableRefObject<SceneView>,
  onPourRef: MutableRefObject<LiquidScene3DProps['onPour']>,
  liveRef: MutableRefObject<boolean>
): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.localClippingEnabled = true;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  container.appendChild(renderer.domElement);

  const scene = createBaseLabScene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.8;
  room.dispose();
  pmrem.dispose();
  scene.add(createLabTable(7, 3.6));

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.85;
  controls.maxPolarAngle = 1.53;
  controls.minAzimuthAngle = -0.9;
  controls.maxAzimuthAngle = 0.9;
  // A vertical swipe on a phone scrolls the page instead of turning the scene
  renderer.domElement.style.touchAction = 'pan-y';

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    camera.aspect = width / height;
    // Keeps the beaker and the bottle in view on narrow screens
    const distance = 5.5 * Math.max(1, 1.22 / camera.aspect);
    const direction = camera.position.clone().sub(controls.target);
    if (direction.lengthSq() < 0.01) direction.set(0, 0.2, 1);
    controls.target.set(0.38, 1.38, 0);
    camera.position.copy(controls.target).add(direction.setLength(distance));
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    particles.points.material.uniforms.uScale.value =
      (height * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    // Resizing clears the canvas: redraw at once, or it blinks while the sheet is dragged
    if (kind) renderer.render(scene, camera);
  };

  // ---- Vessel
  const vessel = new THREE.Group();
  scene.add(vessel);
  const particles = new Particles();
  particles.points.renderOrder = 14;
  vessel.add(particles.points);
  let kind: SceneView['vessel'] | null = null;
  let glass = new THREE.Group();
  let stand = new THREE.Group();
  let dims = VESSELS.beaker;

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.9, 12), new THREE.MeshBasicMaterial({ visible: false }));
  grip.position.y = 0.9;
  grip.name = 'grip-vessel';
  vessel.add(grip);

  // ---- Liquids
  const layers = new Map<string, LayerMesh>();
  const slosh = { x: 0, z: 0, vx: 0, vz: 0 };
  let ripple = 0;
  const impact = new THREE.Vector2(0.1, 0);
  let vortex = 0;
  let murk = 0;
  const murkColor = new THREE.Color();

  // ---- Solids at the bottom
  const mounds: { mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>; height: number }[] = [];
  const objects = new Map<ObjectId, { group: THREE.Group; y: number; v: number; angle: number }>();

  // ---- Stirring rod
  const rod = new TubeMesh(
    34,
    new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide })
  );
  vessel.add(rod.mesh);
  let stirTime = 0;
  let stirSeen = viewRef.current.stirs;
  let rodIn = 0;

  // ---- Bottle and stream
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  let bottle = new THREE.Group();
  let bottleId = '';
  let bottleSource = '';
  let bottleBench = '';
  let tilt = 0;
  let flow = 0;
  let poured = 0;
  let unsent = 0;
  let sentAt = 0;
  let askedSeen = viewRef.current.asked;
  let dose: number | null = null;
  /** The dose is complete: nothing more may leave the neck while the bottle swings back */
  let closing = false;
  const stream = new TubeMesh(
    20,
    new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.08, clearcoat: 1, side: THREE.DoubleSide })
  );
  stream.mesh.renderOrder = 16;
  scene.add(stream.mesh);
  let streamHead = 0;
  let streamTail = 0;
  let push = 0;
  /** Where the stream left the neck: what has already fallen does not follow the bottle */
  const source = new THREE.Vector3();

  // ---- Fire, puddle, broken glass
  const burner = new THREE.Group();
  for (const [radius, height, color, opacity] of [
    [0.13, 0.36, 0x1d4ed8, 0.6],
    [0.07, 0.2, 0x7dd3fc, 0.95],
  ]) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 24, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })
    );
    cone.position.y = height / 2;
    burner.add(cone);
  }
  burner.position.y = TABLE_Y + 0.33;
  scene.add(burner);
  const fires = [-0.28, 0, 0.28].map((x, i) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.8 + (i % 2) * 0.35, 24, 12, true), createFlameShaderMaterial());
    mesh.material.uniforms.uComplete.value = 0;
    mesh.renderOrder = 26;
    mesh.visible = false;
    mesh.position.set(x, 0, (i % 2) * 0.12);
    vessel.add(mesh);
    return mesh;
  });
  const fireLight = new THREE.PointLight(0xff8a3c, 0, 6);
  scene.add(fireLight);
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0, roughness: 0.05, clearcoat: 1, depthWrite: false })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, TABLE_Y + 0.012, 0.1);
  puddle.renderOrder = 1;
  scene.add(puddle);
  const shards: { mesh: THREE.Mesh; velocity: THREE.Vector3; spin: THREE.Vector3 }[] = [];
  let accidentSeen: AccidentId | null = null;

  const WHITE = new THREE.Color(0xffffff);
  const GREY = new THREE.Color(0x64748b);
  const rand = (spread: number) => (Math.random() - 0.5) * 2 * spread;
  const topColor = new THREE.Color(0xbae6fd);

  // ---- Hands on: drag the bottle to tilt it, drag the vessel to shake it
  const raycaster = new THREE.Raycaster();
  let drag: { what: 'bottle' | 'vessel'; x: number; from: number; id: number } | null = null;
  let handTilt: number | null = null;
  let vesselTarget = 0;
  const hit = (e: PointerEvent): 'bottle' | 'vessel' | null => {
    const box = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(
      new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
      camera
    );
    const found = raycaster.intersectObjects([bottle, grip], true).find((h) => h.object.name.startsWith('grip-'));
    return found ? (found.object.name === 'grip-bottle' ? 'bottle' : 'vessel') : null;
  };
  const onDown = (e: PointerEvent) => {
    const what = hit(e);
    if (!what) return;
    controls.enabled = false;
    container.setPointerCapture(e.pointerId);
    drag = { what, x: e.clientX, from: what === 'bottle' ? tilt : vessel.position.x, id: e.pointerId };
    container.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) {
      if (e.pointerType === 'mouse') container.style.cursor = hit(e) ? 'grab' : '';
      return;
    }
    if (e.pointerId !== drag.id) return;
    const moved = (e.clientX - drag.x) / (container.clientWidth || 1);
    if (drag.what === 'bottle') handTilt = THREE.MathUtils.clamp(drag.from - moved / 0.32, 0, 1);
    else vesselTarget = THREE.MathUtils.clamp(drag.from + moved * 3.4, -0.4, 0.4);
  };
  const onUp = () => {
    if (!drag) return;
    drag = null;
    handTilt = null;
    vesselTarget = 0;
    controls.enabled = true;
    container.style.cursor = '';
  };
  container.addEventListener('pointerdown', onDown, true);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);

  let vesselV = 0;
  const lip = new THREE.Vector3();
  const local = new THREE.Vector3();
  const right = new THREE.Vector3();

  const step = (dt: number, time: number) => {
    const view = viewRef.current;

    // Vessel swap between the mixing bench and the tower
    if (view.vessel !== kind) {
      kind = view.vessel;
      dims = VESSELS[kind];
      disposeGroup(glass);
      disposeGroup(stand);
      ({ glass, stand } = createVessel(kind));
      vessel.add(glass);
      scene.add(stand);
      layers.forEach((l) => l.dispose());
      layers.clear();
      particles.clear();
      murk = 0;
    }
    const R = dims.radius;

    // Shaking: the liquid lags behind the glass
    const pull = (vesselTarget - vessel.position.x) * 120 - vesselV * 14;
    vesselV += pull * dt;
    vessel.position.set(vessel.position.x + vesselV * dt, dims.baseY, 0);

    // ---- Layers
    const wanted = new Set(view.layers.map((l) => l.key));
    for (const info of view.layers) {
      let layer = layers.get(info.key);
      if (!layer) {
        layer = new LayerMesh(info);
        layers.set(info.key, layer);
        vessel.add(layer.mesh);
      }
      layer.target = info.volumeMl;
      layer.density = info.density;
      layer.ior = info.ior;
      layer.viscosity = info.viscosity;
      layer.targetColor.set(info.colorHex);
      layer.targetTint = info.tint;
    }
    layers.forEach((layer, key) => {
      if (!wanted.has(key)) layer.target = 0;
      layer.volume += (layer.target - layer.volume) * (1 - Math.exp(-dt * 7));
      // Colour spreads quickly in water, slowly in honey
      const spread = 1 - Math.exp((-dt * 1.6) / (1 + thickness(layer.viscosity) * 0.6));
      layer.color.lerp(layer.targetColor, spread);
      layer.tint += (layer.targetTint - layer.tint) * spread;
      if (!wanted.has(key) && layer.volume < 0.2) {
        layer.dispose();
        layers.delete(key);
      }
    });
    const stack = [...layers.values()].sort((a, b) => b.density - a.density);
    const top = stack[stack.length - 1];
    const total = stack.reduce((sum, l) => sum + l.volume, 0);
    const surface = total * dims.mlToHeight;
    const topViscosity = top?.viscosity ?? 1;
    if (top) topColor.copy(top.color);

    // ---- Slosh, ripples, whirlpool
    const damping = 1.3 + thickness(topViscosity) * 4.5;
    slosh.vx += (-95 * slosh.x - damping * slosh.vx - pull * 0.55) * dt;
    slosh.vz += (-95 * slosh.z - damping * slosh.vz) * dt;
    slosh.x = THREE.MathUtils.clamp(slosh.x + slosh.vx * dt, -0.5, 0.5);
    slosh.z = THREE.MathUtils.clamp(slosh.z + slosh.vz * dt, -0.5, 0.5);
    ripple *= Math.exp(-dt * (1.6 + thickness(topViscosity) * 2));
    vortex += ((stirTime > 0 ? 1 / (1 + thickness(topViscosity) * 0.6) : 0) - vortex) * Math.min(1, dt * 2.5);
    const boil = view.boiling ? 0.016 : 0;

    const shape = (height: number, strength: number, meniscus: number) => (x: number, z: number) => {
      const r = Math.hypot(x, z) / R;
      const d = Math.hypot(x - impact.x, z - impact.y);
      return (
        height +
        strength * (slosh.x * x + slosh.z * z) +
        strength * ripple * 0.03 * Math.cos(d * 24 - time * 15) * Math.exp(-d * 1.6) +
        strength * vortex * 0.16 * (r * r - 0.5) +
        boil * strength * Math.sin(x * 21 + time * 13) * Math.cos(z * 19 - time * 11) +
        meniscus * Math.exp((r - 1) * 16)
      );
    };
    let volume = 0;
    let below = shape(0, 0, 0);
    stack.forEach((layer, i) => {
      volume += layer.volume;
      const isTop = i === stack.length - 1;
      const above = shape(volume * dims.mlToHeight, isTop ? 1 : 0.3, isTop ? 0.03 : 0.012);
      layer.build(R * 0.995, below, above);
      below = above;
      const cloudy = i === stack.length - 1 || stack.length === 1 ? murk : 0;
      layer.mesh.material.color.copy(layer.color).lerp(murkColor, cloudy * 0.75);
      layer.mesh.material.opacity = THREE.MathUtils.clamp(0.3 + layer.tint * 0.58 + cloudy * 0.45, 0, 0.97);
      layer.mesh.renderOrder = 2 + i;
    });
    murk *= Math.exp(-dt / 5);

    // ---- Precipitate settling into mounds
    view.sediments.forEach((_, i) => {
      if (!mounds[i]) {
        const geometry = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
        const p = geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < p.count; k += 1) {
          p.setY(k, p.getY(k) * (1 + 0.16 * Math.sin(p.getX(k) * 9 + i) * Math.cos(p.getZ(k) * 11)));
        }
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.35 }));
        vessel.add(mesh);
        mounds.push({ mesh, height: 0 });
      }
    });
    let floor = 0;
    mounds.forEach((mound, i) => {
      const s = view.sediments[i];
      const goal = s && s.mmol > 0.001 ? 0.09 + 0.26 * Math.min(1, s.mmol / 3) : 0;
      const grows = goal > mound.height;
      if (s) {
        mound.mesh.material.color.set(s.colorHex);
        if (grows && goal - mound.height > 0.01 && surface > 0.1) {
          murkColor.set(s.colorHex);
          murk = Math.min(0.9, murk + dt * 1.6);
          for (let k = 0; k < 3; k += 1) {
            if (Math.random() > dt * 45) continue;
            const a = Math.random() * Math.PI * 2;
            const r = Math.sqrt(Math.random()) * R * 0.9;
            particles.add({
              motion: 'floc',
              x: Math.cos(a) * r,
              y: surface * (0.25 + 0.7 * Math.random()),
              z: Math.sin(a) * r,
              size: 0.025 + Math.random() * 0.035,
              color: murkColor,
              alpha: 0.95,
              life: 7,
            });
          }
        }
      }
      mound.height += (goal - mound.height) * (1 - Math.exp(-dt * (grows ? 0.45 : 4)));
      mound.mesh.visible = mound.height > 0.004;
      mound.mesh.position.y = floor + 0.004;
      mound.mesh.scale.set(R * 0.96, mound.height, R * 0.96);
      floor += mound.height * 0.45;
    });

    // ---- Gas, boiling, steam
    const emit = (rate: number, make: () => void) => {
      for (let n = rate * dt; n > 0; n -= 1) if (Math.random() < n) make();
    };
    const spot = (spread = 0.85) => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * R * spread;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r };
    };
    if (surface > 0.03) {
      emit(Math.min(110, view.fizz * 5), () =>
        particles.add({ motion: 'bubble', ...spot(), y: 0.05 + floor * Math.random(), size: 0.018 + Math.random() * 0.035, color: WHITE, alpha: 0.95, life: 6 })
      );
      if (view.boiling) {
        emit(190, () =>
          particles.add({ motion: 'bubble', ...spot(), y: 0.04 + Math.random() * surface * 0.5, size: 0.03 + Math.random() * 0.07, color: WHITE, alpha: 0.9, life: 6 })
        );
      }
      if (view.fizz > 5) {
        emit(Math.min(90, view.fizz * 3), () =>
          particles.add({ motion: 'foam', ...spot(0.95), y: surface + 0.02, vy: 0.05 + Math.random() * 0.08, size: 0.05 + Math.random() * 0.05, color: WHITE, alpha: 0.85, life: 1.6 })
        );
      }
      if (view.tempC > 55) {
        emit((view.tempC - 50) * 0.7, () =>
          particles.add({ motion: 'steam', ...spot(0.7), y: surface + 0.1, vx: rand(0.12), vy: 0.8 + Math.random() * 0.5, size: 0.26, color: WHITE, alpha: 0.13, life: 2.2 })
        );
      }
    }

    // ---- Bottle
    if (view.bottle.id !== bottleId) {
      // Changing bottle in mid-pour still delivers the dose that was asked for
      if (dose !== null) unsent += dose - poured;
      if (unsent > 0 && view.bottle.bench === bottleBench) onPourRef.current(unsent, bottleSource);
      bottleId = view.bottle.id;
      bottleSource = view.bottle.source;
      bottleBench = view.bottle.bench;
      closing = false;
      disposeGroup(bottle);
      bottle = createBottle(view.bottle, clip);
      scene.add(bottle);
      tilt = 0;
      dose = null;
      unsent = 0;
    }
    if (view.asked !== askedSeen) {
      // A second press while pouring adds to the first
      if (dose === null) {
        poured = 0;
        dose = 0;
      }
      dose += view.asked - askedSeen;
      askedSeen = view.asked;
      closing = false;
    }
    if (view.accident) dose = null;
    const goal = view.accident ? 0 : handTilt ?? (view.pouring || dose !== null ? 1 : 0);
    if (handTilt !== null) tilt += (goal - tilt) * Math.min(1, dt * 14);
    else tilt = THREE.MathUtils.clamp(tilt + Math.sign(goal - tilt) * Math.min(Math.abs(goal - tilt), dt * 2.4), 0, 1);

    const angle = MAX_TILT * smooth(tilt, 0.4, 1);
    const lift = smooth(tilt, 0, 0.4);
    const across = smooth(tilt, 0.12, 0.5);
    lip.set(vessel.position.x + R * 0.42, dims.baseY + dims.height + 0.3, 0);
    bottle.rotation.z = angle;
    bottle.position.set(
      THREE.MathUtils.lerp(BOTTLE_REST.x, lip.x + Math.sin(angle) * BOTTLE_HEIGHT, across),
      THREE.MathUtils.lerp(BOTTLE_REST.y, lip.y - Math.cos(angle) * BOTTLE_HEIGHT, lift),
      THREE.MathUtils.lerp(BOTTLE_REST.z, 0, across)
    );
    if (handTilt !== null || view.pouring || tilt < 0.4) closing = false;
    flow = closing || view.accident ? 0 : smooth(angle, 1.05, MAX_TILT);
    lip.set(
      bottle.position.x - Math.sin(angle) * BOTTLE_HEIGHT - Math.cos(angle) * 0.07,
      bottle.position.y + Math.cos(angle) * BOTTLE_HEIGHT - Math.sin(angle) * 0.07,
      bottle.position.z
    );
    const middle = bottle.position.y + Math.cos(angle) * 0.34 + Math.sin(angle) * 0.02;
    clip.constant = THREE.MathUtils.lerp(middle + 0.2 * Math.cos(angle), Math.max(middle, lip.y + 0.05), flow);

    // ---- Stream
    const thick = thickness(view.bottle.viscosity);
    const fall = 5.5 / (1 + thick * 0.55);
    if (flow > 0.02) push = (0.34 * flow) / (1 + thick * 1.6);
    const landing = dims.baseY + Math.max(surface, 0.01);
    const flowing = flow > 0.02 && !view.bottle.solid;
    if (flowing || streamHead === 0) source.copy(lip);
    const landAt = Math.sqrt((2 * Math.max(0.05, source.y - landing)) / fall);
    if (flowing) {
      streamHead = Math.min(landAt, streamHead + dt);
      streamTail = 0;
    } else if (streamHead > 0) {
      streamTail += dt;
      streamHead = Math.min(landAt, streamHead + dt);
      if (streamTail >= landAt) streamHead = streamTail = 0;
    }
    stream.mesh.visible = streamHead > 0.01;
    const landed = view.bottle.solid ? flow > 0.02 : flowing && streamHead >= landAt - 1e-3;
    if (stream.mesh.visible) {
      const width = (0.018 + 0.03 * Math.sqrt((Math.max(flow, 0.15) * view.bottle.rate) / 34)) * (1 + thick * 0.16);
      stream.points.forEach((p, i) => {
        const t = THREE.MathUtils.lerp(streamTail, streamHead, i / (stream.points.length - 1));
        const near = t / landAt;
        // Thick liquids fold into a coil where they land
        const coil = thick > 2.5 ? 0.035 * smooth(near, 0.82, 1) : 0;
        p.set(
          source.x - push * t + Math.cos(time * 9 + near * 46) * coil,
          source.y - 0.5 * fall * t * t,
          source.z + Math.sin(time * 9 + near * 46) * coil
        );
        stream.radii[i] = (width / Math.sqrt(1 + 2.4 * t)) * (1 + 0.1 * Math.sin(t * 40 - time * 20) * (thick > 1 ? 0 : 1));
      });
      stream.update();
      const m = stream.mesh.material;
      m.color.set(view.bottle.colorHex);
      m.opacity = 0.55 + 0.42 * view.bottle.tint;
    }

    if (landed) {
      let amount = view.bottle.rate * flow * dt;
      if (dose !== null) {
        amount = Math.min(amount, dose - poured);
        poured += amount;
        if (poured >= dose - 1e-6) {
          dose = null;
          closing = true;
        }
      }
      unsent += amount;
      impact.set(THREE.MathUtils.clamp(lip.x - push * landAt - vessel.position.x, -R * 0.7, R * 0.7), 0);
      ripple = Math.min(1.5, ripple + dt * 5 * flow);
      slosh.vx += rand(0.5) * dt * 10 * flow;
      if (view.bottle.solid) {
        emit(70 * flow, () =>
          particles.add({ motion: 'chalk', x: impact.x + rand(0.1), y: lip.y - dims.baseY, z: rand(0.1), vx: rand(0.25) - 0.1, size: 0.03 + Math.random() * 0.045, color: WHITE, alpha: 1, life: 5 })
        );
      } else if (surface > 0.05) {
        const ink = new THREE.Color(view.bottle.colorHex);
        // Only a colour that differs from what is already there shows as a swirl
        if (view.bottle.tint > 0.3) {
          emit(60 * flow, () =>
            particles.add({ motion: 'ink', x: impact.x + rand(0.05), y: surface - 0.06, z: rand(0.05), vx: rand(0.5), vy: -0.35 - Math.random() * 0.9, vz: rand(0.5), size: 0.12 + Math.random() * 0.1, color: ink, alpha: 0.42, life: 2.2 })
          );
        }
        if (thick < 1) {
          emit(16 * flow, () =>
            particles.add({ motion: 'bubble', x: impact.x + rand(0.12), y: Math.max(0.05, surface - 0.1 - Math.random() * 0.25), z: rand(0.12), size: 0.015 + Math.random() * 0.025, color: WHITE, alpha: 0.7, life: 3 })
          );
          emit(10 * flow, () =>
            particles.add({ motion: 'drop', x: impact.x, y: surface + 0.03, z: 0, vx: rand(0.6), vy: 0.8 + Math.random() * 0.7, vz: rand(0.6), size: 0.022, color: view.bottle.tint > 0.3 ? ink : WHITE, alpha: 0.8, life: 1.4 })
          );
        }
      }
    }
    if (unsent > 0 && (time - sentAt > 0.09 || dose === null)) {
      onPourRef.current(unsent, bottleSource);
      unsent = 0;
      sentAt = time;
    }

    // ---- Stirring rod, bent by each liquid's refractive index
    if (view.stirs !== stirSeen) {
      if (view.stirs > stirSeen) stirTime = 2.2;
      stirSeen = view.stirs;
    }
    stirTime = Math.max(0, stirTime - dt);
    const rodShown = stirTime > 0 || (kind === 'beaker' && total > 15 && view.accident !== 'crack');
    rodIn += ((rodShown ? 1 : 0) - rodIn) * Math.min(1, dt * 6);
    rod.mesh.visible = rodIn > 0.02;
    if (rod.mesh.visible) {
      const turning = Math.min(1, stirTime * 2);
      const spin = Math.PI + Math.sin(turning * Math.PI * 0.5) * time * 9 * (turning > 0 ? 1 : 0);
      const a = turning > 0 ? spin : Math.PI;
      const raise = (1 - rodIn) * 1.4;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      right.y = 0;
      right.normalize();
      const upper = { x: Math.cos(a) * R * 0.86, z: Math.sin(a) * R * 0.5 - 0.1, y: dims.height + 0.5 };
      const lower = { x: -Math.cos(a) * R * 0.5, z: -Math.sin(a) * R * 0.5 + 0.05, y: floor + 0.05 };
      rod.points.forEach((p, i) => {
        const t = i / (rod.points.length - 1);
        local.set(
          THREE.MathUtils.lerp(upper.x, lower.x, t),
          THREE.MathUtils.lerp(upper.y, lower.y, t) + raise,
          THREE.MathUtils.lerp(upper.z, lower.z, t)
        );
        let y = 0;
        let ior = 1;
        for (const layer of stack) {
          y += layer.volume * dims.mlToHeight;
          if (local.y < y) {
            ior = layer.ior;
            break;
          }
        }
        // The round vessel acts as a lens: what is inside looks shifted sideways
        const side = local.dot(right) * (ior - 1);
        p.copy(local).addScaledVector(right, side);
        const r = Math.hypot(p.x, p.z);
        if (ior > 1 && r > R * 0.93) p.multiply(new THREE.Vector3((R * 0.93) / r, 1, (R * 0.93) / r));
        rod.radii[i] = ior > 1 ? 0.024 * ior : 0.024;
      });
      rod.update();
      if (stirTime > 0) {
        slosh.vx += Math.cos(time * 9) * dt * 3;
        slosh.vz += Math.sin(time * 9) * dt * 3;
      }
    }

    // ---- Dropped objects: weight, buoyancy, drag
    const slabs = stack.map((l) => ({ density: l.density, height: l.volume * dims.mlToHeight }));
    objects.forEach((o, id) => {
      if (view.objects.includes(id)) return;
      disposeGroup(o.group);
      objects.delete(id);
    });
    view.objects.forEach((id) => {
      let o = objects.get(id);
      const info = getObject(id);
      if (!o) {
        const slot = ['cork', 'candle', 'brick', 'egg', 'coin'].indexOf(id);
        o = { group: createObject(id), y: dims.height + 0.6, v: 0, angle: (slot / 5) * Math.PI * 2 + 0.6 };
        objects.set(id, o);
        vessel.add(o.group);
      }
      const steps = 4;
      for (let k = 0; k < steps; k += 1) {
        const h = dt / steps;
        const fluid = fluidDensityAt(slabs, o.y, info.size);
        let y = 0;
        const around = stack.find((l) => (y += l.volume * dims.mlToHeight) > o.y + info.size / 2);
        const resist = fluid > 0 ? 3.2 + 6 * thickness(around?.viscosity ?? topViscosity) : 0.1;
        const force = THREE.MathUtils.clamp(6 * (fluid / info.density - 1), -6, 14);
        const wasOut = o.y > surface;
        o.v = (o.v + force * h) / (1 + resist * h);
        o.y += o.v * h;
        if (wasOut && o.y <= surface && o.v < -0.6) {
          ripple = 1.3;
          impact.set(Math.cos(o.angle) * R * 0.5, Math.sin(o.angle) * R * 0.5);
        }
        if (o.y < 0) {
          o.y = 0;
          o.v = o.v < -0.5 ? -o.v * 0.25 : 0;
        }
      }
      const bob = Math.abs(o.y + info.size - surface) < 0.25 ? slosh.x : 0;
      o.group.position.set(Math.cos(o.angle) * R * 0.52, o.y + info.size / 2 + bob * 0.1, Math.sin(o.angle) * R * 0.52);
      o.group.rotation.z = bob * 1.2 + (id === 'coin' ? 0 : 0.12);
    });

    // ---- Accidents
    if (view.accident !== accidentSeen) {
      if (view.accident === 'overflow' || view.accident === 'foam') {
        for (let i = 0; i < 70; i += 1) {
          const a = Math.random() * Math.PI * 2;
          particles.add({
            motion: view.accident === 'foam' ? 'foam' : 'drop',
            x: Math.cos(a) * (R + 0.06),
            y: dims.height + 0.04,
            z: Math.sin(a) * (R + 0.06),
            vx: Math.cos(a) * 0.35 * Math.random(),
            vz: Math.sin(a) * 0.35 * Math.random(),
            vy: Math.random() * 0.4,
            size: 0.04 + Math.random() * 0.05,
            color: view.accident === 'foam' ? WHITE : topColor,
            alpha: 0.9,
            life: 2.5,
          });
        }
      }
      if (view.accident) puddle.material.color.copy(view.accident === 'foam' ? WHITE : topColor);
      if (view.accident === 'crack') {
        for (let i = 0; i < 22; i += 1) {
          const a = Math.random() * Math.PI * 2;
          const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.08 + Math.random() * 0.1), createGlassMaterial(1.52, 0xe6f4ff, 0.5));
          mesh.scale.z = 0.15;
          mesh.position.set(Math.cos(a) * R, dims.baseY + Math.random() * dims.height, Math.sin(a) * R);
          mesh.renderOrder = 24;
          scene.add(mesh);
          shards.push({
            mesh,
            velocity: new THREE.Vector3(Math.cos(a) * (0.5 + Math.random()), 0.6 + Math.random(), Math.sin(a) * (0.3 + Math.random() * 0.7)),
            spin: new THREE.Vector3(rand(9), rand(9), rand(9)),
          });
        }
      }
      if (!view.accident) shards.splice(0).forEach((s) => disposeGroup(s.mesh));
      accidentSeen = view.accident;
    }
    if (view.accident === 'foam') {
      emit(120, () => {
        const a = Math.random() * Math.PI * 2;
        particles.add({ motion: 'foam', x: Math.cos(a) * R * 0.95, y: dims.height - 0.05, z: Math.sin(a) * R * 0.95, vx: Math.cos(a) * 0.3, vy: 0.25, vz: Math.sin(a) * 0.3, size: 0.07 + Math.random() * 0.05, color: WHITE, alpha: 0.9, life: 2.2 });
      });
    }
    glass.visible = view.accident !== 'crack';
    const wet = view.accident && view.accident !== 'fire' ? 1 : 0;
    const spread = puddle.material.opacity + ((wet ? 0.55 : 0) - puddle.material.opacity) * Math.min(1, dt * 2);
    puddle.material.opacity = spread;
    puddle.visible = spread > 0.01;
    puddle.scale.setScalar(0.7 + spread);
    shards.forEach((s) => {
      if (s.mesh.position.y <= TABLE_Y + 0.02 && s.velocity.y < 0) return;
      s.velocity.y -= 6 * dt;
      s.mesh.position.addScaledVector(s.velocity, dt);
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
    });

    const onFire = view.accident === 'fire';
    fires.forEach((f, i) => {
      f.visible = onFire;
      f.position.y = surface + 0.34 + (i % 2) * 0.14;
      f.material.uniforms.uTime.value = time + i * 3;
    });
    if (onFire) {
      emit(14, () =>
        particles.add({ motion: 'smoke', ...spot(0.5), y: surface + 1, vy: 0.7, size: 0.3, color: GREY, alpha: 0.25, life: 2 })
      );
    }
    burner.visible = view.heating && kind === 'beaker';
    burner.scale.set(1, 1 + 0.06 * Math.sin(time * 31) + 0.04 * Math.sin(time * 47), 1);
    fireLight.intensity = onFire ? 9 + Math.sin(time * 23) * 2 : burner.visible ? 1.2 : 0;
    fireLight.color.set(onFire ? 0xff8a3c : 0x60a5fa);
    fireLight.position.set(vessel.position.x, onFire ? dims.baseY + surface + 0.6 : 0.6, 0.5);

    particles.step(dt, { radius: R, surface, viscosity: topViscosity, floor: TABLE_Y - dims.baseY });
  };

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  // Runs only while it is on screen
  let frame = 0;
  let last = 0;
  let clock = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Short steps keep the motion stable; several per frame keep slow phones in real time
    let elapsed = Math.min(0.2, last ? (now - last) / 1000 : 0.016);
    last = now;
    while (elapsed > 1e-4) {
      const dt = Math.min(0.034, elapsed);
      clock += dt;
      step(dt, clock);
      elapsed -= dt;
    }
    controls.update();
    renderer.render(scene, camera);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting;
    if (visible === liveRef.current) return;
    liveRef.current = visible;
    cancelAnimationFrame(frame);
    last = 0;
    if (visible) frame = requestAnimationFrame(loop);
  });
  visibility.observe(container);

  return () => {
    liveRef.current = false;
    cancelAnimationFrame(frame);
    visibility.disconnect();
    resizeObserver.disconnect();
    container.removeEventListener('pointerdown', onDown, true);
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerup', onUp);
    container.removeEventListener('pointercancel', onUp);
    controls.dispose();
    disposeScene(scene);
    environment.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export default function LiquidScene3D({ view, onPour, liveRef, ariaLabel, failedText }: LiquidScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const onPourRef = useRef(onPour);
  onPourRef.current = onPour;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    try {
      return startScene(containerRef.current, viewRef, onPourRef, liveRef);
    } catch (error) {
      // No WebGL on this device: the buttons and the measurements still work
      console.warn('Liquid scene unavailable', error);
      setFailed(true);
    }
  }, [liveRef]);

  return (
    <div ref={containerRef} role="img" aria-label={ariaLabel} className="absolute inset-0 overflow-hidden">
      {failed && (
        <p className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-300">{failedText}</p>
      )}
    </div>
  );
}
