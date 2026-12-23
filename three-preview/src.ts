import * as THREE from 'three';
import { createInventory } from './inventory';
import { createNavigation, footprint } from './navigation';
import type { Footprint, Point } from './navigation';
import { batchStatic } from './batching';

const loadingStage = document.querySelector<HTMLElement>('#loading-stage')!;
const loadingProgress = document.querySelector<HTMLProgressElement>('#loading-progress')!;
const loadingScreen = document.querySelector<HTMLElement>('#loading-screen')!;
const retry = document.querySelector<HTMLButtonElement>('#loading-retry')!;
retry.addEventListener('click', () => location.reload());
function stage(value: number, text: string) {
  loadingProgress.value = value;
  loadingStage.textContent = text;
}
function startupFailed(error: unknown) {
  console.error('Sanctuary startup failed', error);
  document.body.dataset.phase = 'loading';
  loadingScreen.setAttribute('aria-busy', 'false');
  loadingStage.textContent = 'The sanctuary could not awaken. Please try again.';
  retry.hidden = false;
  retry.focus({ preventScroll: true });
}
async function startScene() {
// Let the HTML loading screen paint before constructing the cavern.
await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
stage(5, 'Shaping the cavern…');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let phase: 'loading' | 'title' | 'entering' | 'playing' = 'loading';
const hud = document.querySelector<HTMLElement>('#hud')!;
const titleScreen = document.querySelector<HTMLElement>('#title-screen')!;
// Everything except the optional hero is built locally from geometry.
const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
function resizeRenderer() {
  const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2_000_000 / (width * height))));
  renderer.setSize(width, height);
}
resizeRenderer();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.23;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a1522');
scene.fog = new THREE.FogExp2('#102232', .025);
const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, .1, 110);
const target = new THREE.Vector3();
const defaultZoom = .76;
let zoom = defaultZoom, desiredZoom = defaultZoom;
camera.position.set(15 * zoom, 23 * zoom, 25 * zoom);
scene.add(new THREE.HemisphereLight('#a4c9df', '#202725', 1.5));
const moon = new THREE.DirectionalLight('#b8d5ef', 2.3);
moon.position.set(-9, 19, 7);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 65 });
moon.shadow.normalBias = .045;
moon.shadow.bias = -.0002;
moon.shadow.radius = 4;
scene.add(moon);
const centerLight = new THREE.PointLight('#82f4cf', 33, 19, 2);
centerLight.position.set(0, 2.5, 0);
scene.add(centerLight);
let seed = 714;
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const between = (a: number, b: number) => a + rand() * (b - a);
const mat = (color: string, roughness = .9) => new THREE.MeshStandardMaterial({ color, roughness });
const soil = new THREE.MeshLambertMaterial({ color: '#202d32' });
const rockMats = ['#35434b', '#42515a', '#293943', '#4c595c'].map(color => new THREE.MeshLambertMaterial({ color }));
const ivory = mat('#eadcc1', .65), red = mat('#b9332d', .52), white = mat('#fff0d6');
const green = mat('#3f6655'), stemMat = mat('#64745a');
const glow = new THREE.MeshBasicMaterial({ color: '#ceffe9' });
function mesh(geo: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = scene) {
  const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const ground = mesh(new THREE.CircleGeometry(55, 96), soil);
ground.rotation.x = -Math.PI / 2; ground.position.y = -.08;
// Scattered shale gives the floor an irregular, mineral texture.
for (let i = 0; i < 1100; i++) {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 35;
  const s = between(.025, .17);
  const stone = mesh(new THREE.DodecahedronGeometry(s, 0), rockMats[i % 4]);
  stone.castShadow = false;
  stone.position.set(Math.cos(a) * r, -.03, Math.sin(a) * r);
  stone.scale.set(1.8, .3, 1); stone.rotation.y = rand() * 6;
}
// Rock clusters make an enclosing cavern rather than a floating arena.
const rockFootprints: Footprint[] = [];
for (let i = 0; i < 95; i++) {
  const a = rand() * Math.PI * 2;
  const r = i < 65 ? between(17, 30) : between(7, 18);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.abs(x) < 5 && Math.abs(z) < 7) continue;
  for (let j = 0; j < 3; j++) {
    const size = between(.45, i < 65 ? 3.8 : 1.3);
    const rock = mesh(new THREE.DodecahedronGeometry(size, 0), rockMats[(i + j) % 4]);
    rock.position.set(x + between(-1.5, 1.5), size * .45 - .15, z + between(-1.5, 1.5));
    rock.scale.set(between(.7, 1.4), between(.6, 1.6), between(.7, 1.4));
    rock.rotation.set(rand(), rand() * 6, rand() * .4);
    rock.updateWorldMatrix(true, false);
    const vertices = rock.geometry.getAttribute('position'), projected: Point[] = [];
    for (let k = 0; k < vertices.count; k++) {
      const v = new THREE.Vector3().fromBufferAttribute(vertices, k).applyMatrix4(rock.matrixWorld);
      projected.push({ x: v.x, z: v.z });
    }
    rockFootprints.push(footprint(projected));
  }
}
const navigation = createNavigation(rockFootprints);
function line(points: THREE.Vector3[], color: string, opacity = 1) {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  scene.add(l); return l;
}
// Radial hyphae fork recursively into fine, organically meandering filaments.
function hypha(x: number, z: number, angle: number, length: number, depth: number) {
  const pts = [new THREE.Vector3(x, .015 + depth * .003, z)];
  for (let k = 1; k <= 7; k++) {
    angle += between(-.36, .36);
    x += Math.cos(angle) * length / 7; z += Math.sin(angle) * length / 7;
    pts.push(new THREE.Vector3(x, .025 + Math.sin(k) * .008, z));
    if (depth > 0 && (k === 3 || k === 6)) hypha(x, z, angle + (k === 3 ? -1 : 1) * between(.4, 1), length * .48, depth - 1);
  }
  line(pts, depth > 1 ? '#adfce0' : '#5fb8a8', .35 + depth * .17);
}
for (let i = 0; i < 25; i++) hypha(0, 0, i / 25 * Math.PI * 2, between(3.8, 7), 3);
const ring = mesh(new THREE.TorusGeometry(1.4, .018, 5, 80), glow);
ring.castShadow = false;
ring.rotation.x = Math.PI / 2; ring.position.y = .035;
// Fallen leaves: folded surfaces, a raised midrib, and etched lateral veins.
const leaves = ['#9c682d', '#bd8740', '#866035', '#a77c42'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }));
function leaf(x: number, z: number, scale: number, rotation: number) {
  const group = new THREE.Group(); group.position.set(x, .035, z); group.rotation.y = rotation; group.scale.setScalar(scale); scene.add(group);
  const vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, w = Math.sin(t * Math.PI) * .46 * (1 + .16 * Math.sin(i * 4));
    vertices.push(-w, .08 + Math.sin(t * 6) * .1, t * 2, 0, .17 * Math.sin(t * Math.PI), t * 2, w, .04 + Math.cos(t * 7) * .08, t * 2);
    if (i < 12) for (let j = 0; j < 2; j++) { const n = i * 3 + j; indices.push(n, n + 3, n + 1, n + 1, n + 3, n + 4); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  mesh(geo, leaves[Math.floor(rand() * leaves.length)], group);
  const vein = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(0, .018 + .17 * Math.sin(i / 12 * Math.PI), i / 6))), new THREE.LineBasicMaterial({ color: '#d5ac64' }));
  group.add(vein);
  for (let i = 2; i < 11; i++) for (const side of [-1, 1]) {
    const t = i / 12;
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, .03 + .17 * Math.sin(t * Math.PI), t * 2), new THREE.Vector3(side * Math.sin(t * Math.PI) * .4, .1, t * 2 + .17)]), new THREE.LineBasicMaterial({ color: '#634a2d', transparent: true, opacity: .7 })));
  }
}
for (let i = 0; i < 65; i++) { const a = rand() * 6.28, r = between(4, 23); leaf(Math.cos(a) * r, Math.sin(a) * r, between(.6, 1.7), rand() * 6.28); }
function fern(x: number, z: number, scale: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); scene.add(g);
  for (let f = 0; f < 7; f++) {
    const a = f / 7 * Math.PI * 2;
    const points: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, radius = t * 1.3, y = Math.sin(t * Math.PI * .85) * .85;
      points.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
      if (k > 0 && k < 10) for (const side of [-1, 1]) {
        const len = Math.sin(t * Math.PI) * .38;
        const p = points[k], end = new THREE.Vector3(p.x + Math.cos(a + side * 1) * len, y + .05, p.z + Math.sin(a + side * 1) * len);
        const geo = new THREE.BufferGeometry().setFromPoints([p, new THREE.Vector3((p.x + end.x) / 2 + Math.cos(a) * .09, y + .05, (p.z + end.z) / 2 + Math.sin(a) * .09), end]);
        geo.setIndex([0, 1, 2]); geo.computeVertexNormals();
        const leaflet = mesh(geo, green, g); leaflet.material = fernMaterial;
        leaflet.castShadow = false;
      }
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#648671' })));
  }
}
const fernMaterial = new THREE.MeshStandardMaterial({ color: '#47775f', side: THREE.DoubleSide, roughness: .95 });
for (let i = 0; i < 58; i++) { const a = rand() * 6.28, r = between(7, 25); fern(Math.cos(a) * r, Math.sin(a) * r, between(.65, 1.6)); }
function mushroom(size: number, parent: THREE.Object3D, spotted = true, detailShadows = true) {
  const g = new THREE.Group(); g.scale.setScalar(size); parent.add(g);
  const stalk = mesh(new THREE.CylinderGeometry(.14, .23, 1.05, 12), ivory, g); stalk.position.y = .53; stalk.rotation.z = -.06;
  const cap = mesh(new THREE.SphereGeometry(.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), red, g);
  cap.scale.y = .52; cap.position.y = 1.04;
  const underside = mesh(new THREE.CircleGeometry(.79, 32), ivory, g); underside.rotation.x = Math.PI / 2; underside.position.y = 1.045;
  const collar = mesh(new THREE.ConeGeometry(.32, .19, 16, 1, true), white, g); collar.position.y = .76;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * 6.28;
    const gill = new THREE.Mesh(new THREE.BoxGeometry(.57, .014, .012), stemMat);
    gill.position.set(Math.cos(a) * .43, 1.026, Math.sin(a) * .43); gill.rotation.y = -a; g.add(gill);
  }
  if (spotted) for (let i = 0; i < 29; i++) {
    const a = rand() * 6.28, theta = between(.12, 1.4);
    const spot = mesh(new THREE.SphereGeometry(between(.045, .09), 7, 5), white, g);
    spot.castShadow = detailShadows;
    spot.position.set(.805 * Math.sin(theta) * Math.cos(a), 1.04 + .42 * Math.cos(theta), .805 * Math.sin(theta) * Math.sin(a));
    spot.scale.y = .4; spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(theta) * Math.cos(a) * .5, Math.cos(theta), Math.sin(theta) * Math.sin(a) * .5).normalize());
  }
  return g;
}
const hero = new THREE.Group(); scene.add(hero);
const heroVisual = new THREE.Group(); hero.add(heroVisual);
const model = new URLSearchParams(location.search).get('model');
// Never construct the red hero on the default path.
if (model === 'classic') mushroom(1.22, heroVisual);
heroVisual.traverse(o => { o.castShadow = false; });
// Contact shadow stays on the floor, independent of the animated cap and baked moon shadow.
const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 64;
const shadowCtx = shadowCanvas.getContext('2d')!;
const shadowGradient = shadowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
shadowGradient.addColorStop(0, 'rgba(0,0,0,.42)');
shadowGradient.addColorStop(.4, 'rgba(0,0,0,.24)');
shadowGradient.addColorStop(1, 'rgba(0,0,0,0)');
shadowCtx.fillStyle = shadowGradient; shadowCtx.fillRect(0, 0, 64, 64);
const heroShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.35), new THREE.MeshBasicMaterial({
  map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false,
}));
heroShadow.rotation.x = -Math.PI / 2; heroShadow.position.y = -.065; hero.add(heroShadow);
const heroLamp = new THREE.PointLight('#ffc8a2', 12, 7); heroLamp.position.set(0, 2.8, 2); hero.add(heroLamp);
const heroFill = new THREE.PointLight('#c5e5ff', 8, 6); heroFill.position.set(-2, 1.6, -1); hero.add(heroFill);
async function loadHero() {
  if (model !== 'classic') {
    const url = model === '1' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? './hero.glb' : './mushroom.glb';
    const response = await fetch(url);
    if (!response.ok) throw new Error('Hero unavailable');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), new URL('.', new URL(url, location.href)).href);
    const box = new THREE.Box3().setFromObject(gltf.scene), size = box.getSize(new THREE.Vector3());
    gltf.scene.scale.setScalar(1.8 / Math.max(size.y, .001));
    box.setFromObject(gltf.scene);
    gltf.scene.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    gltf.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = false; o.receiveShadow = true; } });
    heroVisual.add(gltf.scene);
  }
}
for (let i = 0; i < 30; i++) {
  const a = rand() * 6.28, r = between(9, 23), g = new THREE.Group(); g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(g); mushroom(between(.18, .48), g, true, false);
}
batchStatic(scene, [ground, ring, hero]);
// Canvas-generated bloom sprites: no textures or fonts are fetched.
const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
const ctx = glowCanvas.getContext('2d')!;
const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, 'rgba(226,255,241,1)'); gradient.addColorStop(.1, 'rgba(194,255,225,.85)'); gradient.addColorStop(.3, 'rgba(135,242,209,.18)'); gradient.addColorStop(1, 'rgba(100,220,200,0)');
ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
const glowTexture = new THREE.CanvasTexture(glowCanvas);
function halo(size: number, parent: THREE.Object3D) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); parent.add(s); return s;
}
type Lumen = {
  group: THREE.Group; core: THREE.MeshBasicMaterial; halo: THREE.SpriteMaterial;
  pool: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  coreMesh: THREE.Mesh; sprite: THREE.Sprite;
  original: THREE.Vector3; start: THREE.Vector3; state: 'idle' | 'attracting' | 'fading' | 'gone';
  age: number; phase: number;
};
const lumens: Lumen[] = [];
const poolGeometry = new THREE.PlaneGeometry(7, 7);
const poolOpacity = .45;
const lumenPositions = navigation.place(Array.from({ length: 10 }, (_, i) => {
  const a = i / 10 * Math.PI * 2 + .22, r = i % 2 ? 10.5 : 6.8;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}));
for (let i = 0; i < 10; i++) {
  const p = lumenPositions[i];
  const group = new THREE.Group(); group.position.set(p.x, 1, p.z); scene.add(group);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: '#ceffe9', transparent: true, depthWrite: false });
  const core = mesh(new THREE.IcosahedronGeometry(.13, 1), coreMaterial, group); core.scale.set(.75, 1.5, .75);
  core.castShadow = false;
  const aura = halo(2.6, group);
  const pool = new THREE.Mesh(poolGeometry, new THREE.MeshBasicMaterial({
    map: glowTexture, color: '#b5ffe0', transparent: true, opacity: poolOpacity,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(p.x, -.06, p.z); scene.add(pool);
  lumens.push({
    group, core: coreMaterial, halo: aura.material, coreMesh: core, sprite: aura, pool, original: group.position.clone(),
    start: group.position.clone(), state: 'idle', age: 0, phase: rand() * 6.28,
  });
}
const sporeCount = 330, sporePositions = new Float32Array(sporeCount * 3);
for (let i = 0; i < sporeCount; i++) { sporePositions[i * 3] = between(-25, 25); sporePositions[i * 3 + 1] = between(.2, 9); sporePositions[i * 3 + 2] = between(-25, 25); }
const sporeGeometry = new THREE.BufferGeometry(); sporeGeometry.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
const spores = new THREE.Points(sporeGeometry, new THREE.PointsMaterial({ size: .095, map: glowTexture, color: '#bce8d5', transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(spores);
let route: Point[] = [], routeIndex = 0;
let guideTarget: Lumen | 'home' | undefined;
let moving = false, auto = false, count = 0, completed = false, toastUntil = 0;
const keys = new Set<string>();
let previousTime = performance.now(), elapsedTime = 0;
const guide = document.querySelector<HTMLButtonElement>('#guide')!;
const objective = document.querySelector<HTMLElement>('#objective')!;
const hint = document.querySelector<HTMLElement>('#hint')!;
const toast = document.querySelector<HTMLElement>('#toast')!;
function notify(text: string) { toast.textContent = text; toast.style.opacity = '1'; toastUntil = performance.now() + 4200; }
function setAuto(value: boolean) {
  if (auto === value) return;
  guideTarget = undefined;
  auto = value; guide.classList.toggle('on', auto); guide.textContent = auto ? '✧   Guiding…' : '✧   AutoGuide';
}
function planRoute(point: Point) {
  route = navigation.route(hero.position, point); routeIndex = 0; moving = route.length > 0;
  const end = route.at(-1);
  if (end) marker.position.set(end.x, .045, end.z);
}
function updateUI() {
  inventory.setCounts({ lumen: count });
  objective.innerHTML = count < 10 ? `Gather the scattered light <b>${count} / 10</b>` : completed ? 'The sanctuary awakens <b>✧</b>' : 'Return to the mycelial heart <b>10 / 10</b>';
  hint.textContent = completed ? 'A little light goes a long way.' : count === 10 ? 'Bring your light home to the center.' : 'Ten lumens. One sleeping sanctuary.';
}
const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'];
addEventListener('keydown', e => {
  if (phase !== 'playing') return;
  if (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
  const key = e.key.toLowerCase(); if (!movementKeys.includes(key)) return;
  if (inventory.isOpen) { e.preventDefault(); return; }
  e.preventDefault();
  if (keys.has(key)) return;
  keys.add(key); setAuto(false); moving = false; marker.visible = false;
});
addEventListener('keyup', e => {
  const key = e.key.toLowerCase();
  if (keys.delete(key)) e.preventDefault();
});
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) keys.clear();
  previousTime = perfTime = performance.now();
  perfFrames = perfDraws = perfFrameMs = 0;
});
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (phase !== 'playing') return;
  const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  desiredZoom = THREE.MathUtils.clamp(desiredZoom * Math.exp(THREE.MathUtils.clamp(delta * .001, -1, 1)), .36, 1.3);
}, { passive: false });
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const marker = mesh(new THREE.RingGeometry(.29, .32, 32), new THREE.MeshBasicMaterial({ color: '#b0e5d4', transparent: true, opacity: .65, side: THREE.DoubleSide }));
marker.castShadow = false;
marker.rotation.x = -Math.PI / 2; marker.position.y = .04; marker.visible = false;
const inventory = createInventory(() => {
  keys.clear();
  if (!auto) { moving = false; marker.visible = false; }
});
for (const button of document.querySelectorAll<HTMLButtonElement>('.inventory .resource')) {
  button.title = button.querySelector('small')?.textContent ?? button.getAttribute('aria-label') ?? '';
}
canvas.addEventListener('pointerdown', e => {
  if (phase !== 'playing' || inventory.isOpen || e.button !== 0) return;
  const bounds = canvas.getBoundingClientRect();
  pointer.set((e.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (e.clientY - bounds.top) / bounds.height * 2);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObject(ground)[0];
  if (hit) { setAuto(false); planRoute(hit.point); marker.visible = moving; }
});
guide.addEventListener('click', () => { if (phase !== 'playing') return; setAuto(!auto); moving = false; marker.visible = false; });
document.querySelector('#restart')!.addEventListener('click', () => {
  if (phase !== 'playing') return;
  inventory.close(false);
  hero.position.set(0, 0, 0); count = 0; completed = false; moving = false; keys.clear(); setAuto(false); marker.visible = false;
  route = []; routeIndex = 0; guideTarget = undefined; elapsedTime = 0;
  hero.rotation.set(0, 0, 0); heroVisual.position.set(0, 0, 0); heroVisual.rotation.set(0, 0, 0); heroVisual.scale.setScalar(1);
  zoom = desiredZoom = defaultZoom;
  target.set(0, .2, 0); camera.position.set(15 * zoom, 23 * zoom, 25 * zoom); camera.lookAt(target);
  for (const l of lumens) {
    l.state = 'idle'; l.age = 0; l.group.visible = true; l.group.position.copy(l.original);
    l.coreMesh.visible = l.sprite.visible = l.pool.visible = true;
    l.pool.position.set(l.original.x, -.06, l.original.z);
    l.start.copy(l.original); l.group.rotation.set(0, 0, 0);
    l.core.opacity = l.halo.opacity = 1; l.pool.material.opacity = poolOpacity;
  }
  updateUI(); notify('A new pilgrimage begins.');
});
addEventListener('resize', () => { resizeRenderer(); camera.aspect = Math.max(1, innerWidth) / Math.max(1, innerHeight); camera.updateProjectionMatrix(); });
const move = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3();
function simulate(dt: number) {
  elapsedTime += dt;
  const t = elapsedTime;
  move.set(0, 0, 0);
  if (auto) {
    // Replan only when enabled or a target starts attraction, never every frame.
    if (guideTarget === undefined || (guideTarget !== 'home' && guideTarget.state !== 'idle')) {
      let nearest: Lumen | undefined, distance = Infinity;
      for (const l of lumens) if (l.state === 'idle') {
        const d = hero.position.distanceToSquared(l.original);
        if (d < distance) { nearest = l; distance = d; }
      }
      guideTarget = nearest ?? 'home';
      planRoute(nearest ? nearest.original : { x: 0, z: 0 });
    }
  }
  camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); right.crossVectors(forward, camera.up).normalize();
  if (keys.has('w') || keys.has('arrowup')) move.add(forward);
  if (keys.has('s') || keys.has('arrowdown')) move.sub(forward);
  if (keys.has('d') || keys.has('arrowright')) move.add(right);
  if (keys.has('a') || keys.has('arrowleft')) move.sub(right);
  if (keys.size > 0) move.normalize();
  if (keys.size === 0 && move.lengthSq() === 0 && moving) {
    while (routeIndex < route.length &&
      Math.hypot(route[routeIndex].x - hero.position.x, route[routeIndex].z - hero.position.z) < .00001) routeIndex++;
    if (routeIndex === route.length) { moving = false; marker.visible = false; }
    else {
      const next = route[routeIndex];
      move.set(next.x - hero.position.x, 0, next.z - hero.position.z);
    }
  }
  let walking = false;
  if (move.lengthSq() > 1e-12) {
    const step = Math.min(move.length(), 3.8 * dt); move.normalize();
    const next = navigation.move(hero.position, { x: move.x * step, z: move.z * step });
    walking = Math.hypot(next.x - hero.position.x, next.z - hero.position.z) > .0001;
    hero.position.set(next.x, 0, next.z);
    const angle = Math.atan2(move.x, move.z);
    hero.rotation.y += Math.atan2(Math.sin(angle - hero.rotation.y), Math.cos(angle - hero.rotation.y)) * Math.min(1, dt * 10);
  }
  heroVisual.position.y = walking ? Math.abs(Math.sin(t * 11)) * .09 : Math.sin(t * 2) * .025;
  heroVisual.rotation.z = walking ? Math.sin(t * 11) * .045 : Math.sin(t * 1.5) * .012;
  heroVisual.scale.set(1 + Math.sin(t * 2) * .008, 1 + Math.sin(t * 2) * .016, 1 + Math.sin(t * 2) * .008);
  for (const l of lumens) {
    if (l.state === 'gone') continue;
    l.group.rotation.y = ambientTime * .6 + l.phase;
    if (l.state === 'idle') {
      l.group.position.y = l.original.y + Math.sin(ambientTime * 1.7 + l.phase) * .22;
      if (Math.hypot(hero.position.x - l.group.position.x, hero.position.z - l.group.position.z) <= 2.8 &&
        navigation.segment(l.group.position, hero.position)) {
        l.state = 'attracting'; l.age = 0; l.start.copy(l.group.position);
      }
    } else if (l.state === 'attracting') {
      l.age += dt;
      const u = Math.min(1, l.age / .5);
      // Quadratic ease-in: a visible slow start, accelerating into the moving cap.
      l.group.position.set(
        THREE.MathUtils.lerp(l.start.x, hero.position.x, u * u),
        THREE.MathUtils.lerp(l.start.y, 1.45 + heroVisual.position.y, u * u),
        THREE.MathUtils.lerp(l.start.z, hero.position.z, u * u),
      );
      if (u === 1) {
        l.state = 'fading'; l.age = 0; count++; updateUI();
        notify(count === 10 ? 'All ten lumens found. Return to the heart.' : `✧  Lumen gathered · ${count} of 10`);
      }
    } else {
      l.age += dt;
      l.group.position.set(hero.position.x, 1.45 + heroVisual.position.y, hero.position.z);
      const opacity = Math.max(0, 1 - l.age / .4);
      l.core.opacity = l.halo.opacity = opacity; l.pool.material.opacity = poolOpacity * opacity;
      if (opacity === 0) { l.state = 'gone'; l.coreMesh.visible = l.sprite.visible = l.pool.visible = false; }
    }
    l.pool.position.set(l.group.position.x, -.06, l.group.position.z);
  }
  if (count === 10 && !completed && hero.position.length() < 1.65 && (!auto || (guideTarget === 'home' && !moving))) {
    completed = true; setAuto(false); moving = false; updateUI(); notify('✧  The sanctuary awakens. Welcome home, little wanderer.');
  }
  zoom = THREE.MathUtils.lerp(zoom, desiredZoom, 1 - Math.exp(-dt * 8));
  const follow = THREE.MathUtils.lerp(1, .48, THREE.MathUtils.smoothstep(zoom, .36, .76));
  target.set(hero.position.x * follow, .2, hero.position.z * follow);
  camera.position.set(target.x + 15 * zoom, 23 * zoom, target.z + 25 * zoom);
  camera.lookAt(target);
}
const perf = new URLSearchParams(location.search).get('perf') === '1' ? document.createElement('div') : undefined;
const bufferSize = new THREE.Vector2();
let perfTime = performance.now(), perfFrames = 0, perfDraws = 0, perfFrameMs = 0;
if (perf) {
  perf.style.cssText = 'position:fixed;top:6px;left:6px;z-index:10000;pointer-events:none;background:#000b;color:#ceffe9;padding:4px 6px;font:11px monospace;white-space:pre';
  hud.append(perf);
}
let ambientTime = 0, transitionTime = 0, lastTitleFrame = 0, requestedAuto = false;
const titlePosition = new THREE.Vector3(), titleTarget = new THREE.Vector3(0, .95, 0);
const entryPosition = new THREE.Vector3(), entryTarget = new THREE.Vector3();
const gameplayPosition = new THREE.Vector3(15 * defaultZoom, 23 * defaultZoom, 25 * defaultZoom);
const gameplayTarget = new THREE.Vector3(0, .2, 0);
function titleCamera() {
  const drift = reducedMotion.matches ? 0 : ambientTime;
  titlePosition.set(4.4 + Math.sin(drift * .075) * .32, 3.2 + Math.sin(drift * .09) * .09, 7.2 + Math.sin(drift * .06) * .24);
  camera.position.copy(titlePosition);
  camera.lookAt(titleTarget);
}
function ambient(dt: number) {
  if (reducedMotion.matches && phase !== 'playing') dt = 0;
  ambientTime += dt;
  const t = ambientTime;
  centerLight.intensity = (completed ? 65 : 33) + Math.sin(t * 1.3) * 4;
  for (const l of lumens) if (l.state === 'idle') {
    l.group.rotation.y = t * .6 + l.phase;
    l.group.position.y = l.original.y + Math.sin(t * 1.7 + l.phase) * .22;
  }
  for (let i = 0; i < sporeCount; i++) {
    sporePositions[i * 3] += Math.sin(t * .3 + i) * dt * .055;
    sporePositions[i * 3 + 1] += dt * (.035 + i % 5 * .012);
    if (sporePositions[i * 3 + 1] > 9) sporePositions[i * 3 + 1] = .2;
  }
  sporeGeometry.attributes.position.needsUpdate = true;
}
function enterGame(useAuto: boolean) {
  if (phase !== 'title') return;
  requestedAuto = useAuto;
  keys.clear();
  entryPosition.copy(camera.position); entryTarget.copy(titleTarget);
  transitionTime = 0;
  phase = 'entering'; document.body.dataset.phase = phase;
  titleScreen.inert = true; titleScreen.setAttribute('aria-hidden', 'true');
  (document.activeElement as HTMLElement | null)?.blur();
  previousTime = performance.now();
}
document.querySelector('#start-adventure')!.addEventListener('click', () => enterGame(false));
document.querySelector('#start-autoguide')!.addEventListener('click', () => enterGame(true));
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(), frameMs = now - previousTime;
  if (document.hidden) { previousTime = now; return; }
  if (phase === 'title' && now - lastTitleFrame < 1000 / 30) return;
  lastTitleFrame = now;
  const dt = Math.max(0, Math.min(frameMs / 1000, .2));
  previousTime = now;
  ambient(dt);
  if (phase === 'playing') {
    const steps = Math.max(1, Math.ceil(dt / .02));
    for (let i = 0; i < steps; i++) simulate(dt / steps);
    ring.scale.setScalar(1 + Math.sin(ambientTime * 1.3) * .025);
  } else if (phase === 'title') titleCamera();
  else if (phase === 'entering') {
    transitionTime += dt;
    const u = reducedMotion.matches ? 1 : Math.min(1, transitionTime / 1.3);
    const eased = u * u * (3 - 2 * u);
    camera.position.lerpVectors(entryPosition, gameplayPosition, eased);
    target.lerpVectors(entryTarget, gameplayTarget, eased);
    camera.lookAt(target);
    hud.style.opacity = String(THREE.MathUtils.smoothstep(u, .5, 1));
    if (u === 1) {
      phase = 'playing'; document.body.dataset.phase = phase;
      hud.inert = false; hud.setAttribute('aria-hidden', 'false');
      canvas.tabIndex = 0; canvas.focus({ preventScroll: true });
      elapsedTime = 0; previousTime = now;
      setAuto(requestedAuto);
      notify('Follow the wisps. Bring the light home.');
    }
  }
  if (now > toastUntil && toast.style.opacity !== '0') toast.style.opacity = '0';
  renderer.render(scene, camera);
  if (perf) {
    perfFrames++; perfDraws += renderer.info.render.calls; perfFrameMs += frameMs;
    if (now - perfTime >= 500) {
      renderer.getDrawingBufferSize(bufferSize);
      perf.textContent = `${(perfFrames * 1000 / (now - perfTime)).toFixed(0)} fps · ${(perfDraws / perfFrames).toFixed(0)} draws · ${(perfFrameMs / perfFrames).toFixed(1)} ms\n${bufferSize.x}×${bufferSize.y}`;
      perfTime = now; perfFrames = perfDraws = perfFrameMs = 0;
    }
  }
}
stage(25, model === 'classic' ? 'Preparing your wanderer…' : 'Awakening the blue mushroom…');
try {
  await loadHero();
} catch (error) {
  if (model !== '1') throw error;
  // Keep the explicit local-model debug fallback without creating a default red hero.
  const fallback = mushroom(1.22, heroVisual);
  fallback.traverse(o => { o.castShadow = false; });
}
stage(55, 'Illuminating collected wonders…');
const icons = [...document.querySelectorAll<HTMLImageElement>('.inventory img')];
let decodedIcons = 0;
await Promise.all(icons.map(async icon => {
  // Decode waits for pending loads and rejects missing or corrupt inventory icons.
  await icon.decode();
  stage(55 + (++decodedIcons / Math.max(1, icons.length)) * 20, 'Illuminating collected wonders…');
}));
stage(75, 'Warming the sanctuary light…');
titleCamera();
await renderer.compileAsync(scene, camera);
// Warm both cinematic and gameplay views, including shadow maps, behind the opaque overlay.
renderer.render(scene, camera);
camera.position.copy(gameplayPosition); camera.lookAt(gameplayTarget);
await renderer.compileAsync(scene, camera);
stage(95, 'Opening the sanctuary…');
renderer.render(scene, camera);
titleCamera();
renderer.render(scene, camera);
stage(100, 'The sanctuary is ready.');
loadingScreen.setAttribute('aria-busy', 'false');
phase = 'title'; document.body.dataset.phase = phase;
titleScreen.inert = false; titleScreen.setAttribute('aria-hidden', 'false');
previousTime = performance.now();
frame();
}
void startScene().catch(startupFailed);
