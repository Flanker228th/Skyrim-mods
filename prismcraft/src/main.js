import * as THREE from 'three';
import { World } from './world.js';
import { Player } from './player.js';
import { buildAtlas } from './textures.js';
import { BLOCKS, BLOCK_BY_ID, HOTBAR } from './blocks.js';
import { ReactionSystem } from './reactions.js';
import { Audio } from './audio.js';
import { Hand } from './hand.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 300);
scene.add(camera); // needed so camera-attached children (the hand) get rendered

const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
sunLight.position.set(30, 60, 10);
scene.add(sunLight);
const ambient = new THREE.HemisphereLight(0xbcd7ff, 0x2a2036, 0.65);
scene.add(ambient);

scene.fog = new THREE.FogExp2(0x9fc9ff, 0.012);

const atlas = buildAtlas(BLOCKS);
const world = new World(scene, atlas);
world.generate();

const audio = new Audio();
const reactions = new ReactionSystem(scene, world, audio);
const player = new Player(camera, world, world.spawnPoint);
const hand = new Hand(camera);

// ---- Sky dome (Flux Cycle) ----------------------------------------------
// Gradient sky + drifting procedural clouds (fbm noise) + a soft sun glow,
// all computed in-shader so no cloud texture assets are needed.
const skyGeo = new THREE.SphereGeometry(250, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x3f7fe0) },
    bottomColor: { value: new THREE.Color(0xdff1ff) },
    sunColor: { value: new THREE.Color(0xffffff) },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    time: { value: 0 },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    varying vec3 vWorldPos;
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform vec3 sunColor;
    uniform vec3 sunDirection;
    uniform float time;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 5; i++) {
        v += amp * noise(p);
        p *= 2.03;
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(bottomColor, topColor, h);

      float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);
      float glow = pow(sunDot, 8.0) * 0.5 + pow(sunDot, 200.0) * 3.0;
      col += sunColor * glow;

      float denom = max(dir.y * 0.6 + 0.18, 0.05);
      vec2 cloudUv = dir.xz / denom * 0.6 + vec2(time * 0.008, time * 0.003);
      float c1 = fbm(cloudUv * 1.4);
      float c2 = fbm(cloudUv * 1.4 + 3.7);
      float clouds = smoothstep(0.55, 0.82, c1 * 0.7 + c2 * 0.3);
      float horizonFade = smoothstep(-0.02, 0.3, dir.y);
      vec3 cloudColor = mix(vec3(1.0, 0.98, 0.95), topColor * 0.5 + vec3(0.5), 0.35);
      col = mix(col, cloudColor, clouds * horizonFade * 0.8);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(skyGeo, skyMat);
sky.renderOrder = -1;
scene.add(sky);

const FLUX_CYCLE_SECONDS = 150;
const fluxPhases = [
  { top: 0x3f7fe0, bottom: 0xdff1ff, sun: 0xffffff, fog: 0x9fc9ff, name: 'Verdant Noon' },
  { top: 0xff9d5c, bottom: 0xffe1b0, sun: 0xffcf9e, fog: 0xffcf9e, name: 'Ember Dusk' },
  { top: 0x1c1440, bottom: 0x4a2f6b, sun: 0x8ea2ff, fog: 0x241b40, name: 'Aether Night' },
  { top: 0x6fd0ff, bottom: 0xd7f6ff, sun: 0xdaf6ff, fog: 0xbdeaff, name: 'Frost Dawn' },
];

function updateFluxCycle(t) {
  const cyclePos = (t % FLUX_CYCLE_SECONDS) / FLUX_CYCLE_SECONDS * fluxPhases.length;
  const i = Math.floor(cyclePos);
  const f = cyclePos - i;
  const a = fluxPhases[i % fluxPhases.length];
  const b = fluxPhases[(i + 1) % fluxPhases.length];
  const top = new THREE.Color(a.top).lerp(new THREE.Color(b.top), f);
  const bottom = new THREE.Color(a.bottom).lerp(new THREE.Color(b.bottom), f);
  const sun = new THREE.Color(a.sun).lerp(new THREE.Color(b.sun), f);
  const fog = new THREE.Color(a.fog).lerp(new THREE.Color(b.fog), f);
  skyMat.uniforms.topColor.value.copy(top);
  skyMat.uniforms.bottomColor.value.copy(bottom);
  skyMat.uniforms.sunColor.value.copy(sun);
  skyMat.uniforms.time.value = t;
  sunLight.color.copy(sun);
  scene.fog.color.copy(fog);
  const angle = (t % FLUX_CYCLE_SECONDS) / FLUX_CYCLE_SECONDS * Math.PI * 2;
  const sunPos = new THREE.Vector3(Math.cos(angle) * 60, Math.sin(angle) * 60 + 20, 20);
  sunLight.position.copy(sunPos);
  skyMat.uniforms.sunDirection.value.copy(sunPos).normalize();
  return a.name;
}

// ---- Input --------------------------------------------------------------
const input = { forward: false, back: false, left: false, right: false, jump: false };
let selectedIndex = 0;

window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': input.forward = true; break;
    case 'KeyS': input.back = true; break;
    case 'KeyA': input.left = true; break;
    case 'KeyD': input.right = true; break;
    case 'Space': input.jump = true; break;
    case 'ShiftLeft': case 'ShiftRight': player.sprint = true; break;
    default:
      if (e.code.startsWith('Digit')) {
        const n = parseInt(e.code.replace('Digit', ''), 10);
        if (n >= 1 && n <= HOTBAR.length) selectHotbar(n - 1);
      }
  }
});
window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': input.forward = false; break;
    case 'KeyS': input.back = false; break;
    case 'KeyA': input.left = false; break;
    case 'KeyD': input.right = false; break;
    case 'Space': input.jump = false; break;
    case 'ShiftLeft': case 'ShiftRight': player.sprint = false; break;
  }
});
window.addEventListener('wheel', (e) => {
  const dir = e.deltaY > 0 ? 1 : -1;
  selectHotbar((selectedIndex + dir + HOTBAR.length) % HOTBAR.length);
});

canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock();
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch));
});

canvas.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) return;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const hit = world.raycast(camera.position, dir, 7);
  if (!hit) return;

  if (e.button === 0) {
    const [x, y, z] = hit.hit;
    world.set(x, y, z, 0);
    audio.playBreak();
    hand.swing();
  } else if (e.button === 2) {
    const [x, y, z] = hit.place;
    if (world.isSolid(x, y, z)) return;
    const def = HOTBAR[selectedIndex];
    world.set(x, y, z, def.id);
    audio.playPlace();
    reactions.checkPlacement(x, y, z, def.element);
    hand.swing();
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Hotbar UI ------------------------------------------------------------
const hotbarEl = document.getElementById('hotbar');
HOTBAR.forEach((def, i) => {
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.setProperty('--tint', def.color);
  slot.textContent = i + 1;
  slot.title = def.name;
  slot.addEventListener('click', () => selectHotbar(i));
  hotbarEl.appendChild(slot);
});
function selectHotbar(i) {
  selectedIndex = i;
  [...hotbarEl.children].forEach((el, idx) => el.classList.toggle('active', idx === i));
  document.getElementById('blockName').textContent = HOTBAR[i].name;
  hand.setHeldColor(HOTBAR[i].color);
}
selectHotbar(0);

const phaseLabel = document.getElementById('phaseLabel');
const hintEl = document.getElementById('hint');
setTimeout(() => hintEl.classList.add('fade'), 9000);

// ---- Main loop ------------------------------------------------------------
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  player.resetFrameFlags();
  reactions.update(player);
  player.update(dt, input);
  world.update();

  const moving = (input.forward || input.back || input.left || input.right) && player.onGround;
  hand.update(dt, moving);

  const phaseName = updateFluxCycle(now / 1000);
  phaseLabel.textContent = `${phaseName} · Flux Zones: ${reactions.activeZoneCount()}`;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
