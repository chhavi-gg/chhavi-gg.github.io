// Three ideas, each in five steps. Every object has one place per step and glides to it.
import * as THREE from 'three';

const RED = '#d92323', INK = '#101b33', BLUE = '#1b5fd9', PAPER = '#eef0f4', SOFT = '#c5ccd6';
const STORIES = [
  { name: 'How AR finds your floor', turn: 0.42, link: ['Build it yourself', 'https://github.com/chhavi-gg/webxr-lessons'], build: ar, steps: [
    ['The camera looks', 'Your phone sees only a flat picture of the room. It doesn’t know what is near or far.'],
    ['It picks points', 'It looks for spots that are easy to find again, such as corners and marks on the wood.'],
    ['You move a little', 'Near points shift more than far ones. From that, the phone works out where each point is.'],
    ['It finds a flat area', 'Many points at the same height must be the floor. Now there is a surface to put things on.'],
    ['The chair stands there', 'Your tap becomes a line from the phone to the floor. The chair goes where they meet, and stays.']] },
  { name: 'How an AI agent works', turn: 0.3, middle: 0.35, link: ['Build one in Python', 'https://github.com/chhavi-gg/ten-agent-projects'], build: agent, steps: [
    ['You give it a goal', '“Find me a train to Pune for Friday.” The goal goes to the model.'],
    ['The model picks a tool', 'It can’t open a timetable itself. It writes down which tool it needs, and with which words.'],
    ['Your code runs the tool', 'The model only asks. Your program decides if that is allowed, and does the work.'],
    ['The result comes back', 'The model reads it. Not enough? Then it picks the next tool, and the loop goes round again.'],
    ['It stops and answers', 'When the goal is met, it writes the answer. A good agent also has a limit on how often it may try.']] },
  { name: 'How AI answers from your notes', turn: 0.16, link: ['Learn it in 12 steps', '/python-for-ai-step-by-step/'], build: notes, steps: [
    ['Cut the notes up', 'A long document becomes small pieces, each about one thing.'],
    ['Give each piece a place', 'A model turns every piece into numbers. Pieces with a similar meaning land close together.'],
    ['The question lands there too', '“When do you close?” becomes numbers the same way, so it gets a place among the notes.'],
    ['Take the nearest ones', 'The closest pieces are the best guess. The rest stay behind.'],
    ['Answer from those', 'The model gets the question and only these pieces, so you can check where the answer came from.']] }
];

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let story = 0, step = 0, things = [], ask = () => {}, build = () => {};

// --- The words ---
STORIES.forEach((s, i) => {
  const button = document.createElement('button');
  button.textContent = s.name;
  button.onclick = () => { story = i; step = 0; build(); show(); };
  $('which').append(button);
});
function show() {
  const s = STORIES[story];
  [...$('which').children].forEach((b, i) => b.setAttribute('aria-pressed', i === story));
  $('steps').replaceChildren(...s.steps.map(([title, text], i) => {
    const li = document.createElement('li'), b = document.createElement('button'), p = document.createElement('p');
    b.textContent = title;
    b.onclick = () => { step = i; show(); $('steps').children[i].firstChild.focus(); };
    p.textContent = text;
    if (i === step) b.setAttribute('aria-current', 'step');
    li.append(b, p);
    return li;
  }));
  const end = step === s.steps.length - 1;
  $('forward').textContent = end ? (story === STORIES.length - 1 ? 'Back to the first one' : 'Next idea') : 'Next step';
  $('more').textContent = s.link[0];
  $('more').href = s.link[1];
  ask();
}
$('forward').onclick = () => {
  if (++step >= STORIES[story].steps.length) { step = 0; story = (story + 1) % STORIES.length; build(); }
  show();
};

// --- Helpers for the scenes ---
let world;
const solid = (shape, color, see = 1) => new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, roughness: 0.65, transparent: see < 1, opacity: see, depthWrite: see === 1 }));
const cube = (w, h, d, color, see) => {
  const m = solid(new THREE.BoxGeometry(w, h, d), color, see);
  if (color !== INK && Math.min(w, h, d) > 0.015) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: INK })));
  return m;
};
// places: for each step [x, y, z, size], or 0 for "not here". A missing step means "as before".
function put(object, ...places) {
  let last = 0;
  const full = [0, 1, 2, 3, 4].map((i) => (last = places[i] === undefined ? last : places[i]));
  const first = full.find(Boolean);
  const goals = full.map((p, i) => { const at = p || full.slice(0, i).reverse().find(Boolean) || first; return { at: new THREE.Vector3(...at), size: p ? p[3] ?? 1 : 0.0001 }; });
  object.position.copy(goals[0].at);
  object.scale.setScalar(goals[0].size);
  world.add(object);
  things.push({ object, goals });
  return object;
}
function words(text, size = 0.3) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  const font = '700 64px Plus Jakarta Sans, system-ui, sans-serif';
  pen.font = font;
  canvas.width = pen.measureText(text).width + 60;
  canvas.height = 100;
  pen.font = font;
  pen.fillStyle = INK;
  pen.textBaseline = 'middle';
  pen.fillText(text, 30, 54);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  const holder = new THREE.Group();
  sprite.scale.set((size * canvas.width) / 100, size, 1);
  holder.add(sprite);
  return holder;
}
function rod(a, b, color, thick = 0.015) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), holder = new THREE.Group();
  const m = solid(new THREE.CylinderGeometry(thick, thick, from.distanceTo(to), 8), color);
  m.position.copy(to).sub(from).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  holder.add(m);
  return { holder, from: a };
}
const line = (a, b, color, ...on) => { const r = rod(a, b, color); put(r.holder, ...on.map((yes) => (yes ? [...r.from, 1] : 0))); };

// --- Story 1 ---
function ar() {
  put(cube(5, 0.1, 3.6, PAPER), [0, -0.05, 0, 1]);
  put(cube(5, 2.4, 0.1, PAPER), [0, 1.2, -1.8, 1]);
  put(cube(1.5, 1, 0.06, SOFT), [-1.1, 1.45, -1.72, 1]);
  put(cube(0.9, 0.62, 0.62, SOFT), [1.7, 0.31, -1.3, 1]);
  const phone = new THREE.Group(), glass = cube(0.42, 0.78, 0.02, RED);
  glass.position.z = 0.03;
  phone.add(cube(0.5, 0.95, 0.06, INK), glass);
  phone.rotation.set(-0.35, 0.15, 0);
  put(phone, [-0.7, 1.35, 1.9, 1], [-0.7, 1.35, 1.9, 1], [0.9, 1.35, 1.9, 1], [0.1, 1.35, 1.9, 1], [0.1, 1.35, 1.9, 1]);
  const ball = new THREE.SphereGeometry(0.055, 16, 12);
  const floor = [[-1.9, 0.6], [-1.2, -0.7], [-0.4, 0.2], [0.3, -0.9], [0.6, 0.7], [1.3, 0.1], [2, 0.9], [-1.6, 1.3], [0.1, 1.3]];
  for (const [x, z] of floor) put(solid(ball, BLUE), 0, [x, 0.05, z, 1]);
  for (const [x, y, z] of [[-1.85, 1.95, -1.68], [-0.35, 1.95, -1.68], [-0.35, 0.95, -1.68], [1.25, 0.62, -0.99], [2.15, 0.62, -0.99]]) put(solid(ball, INK), 0, [x, y, z, 1]);
  for (const i of [2, 4, 5]) {
    const [x, z] = floor[i];
    line([-0.7, 1.35, 1.85], [x, 0.05, z], '#8f958b', 0, 0, 1, 0, 0);
    line([0.9, 1.35, 1.85], [x, 0.05, z], BLUE, 0, 0, 1, 0, 0);
  }
  const sheet = cube(4.5, 0.02, 2.5, RED, 0.75);
  put(sheet, 0, 0, 0, [0, 0.02, 0.25, 1]);
  line([0.1, 1.35, 1.85], [0.3, 0.05, 0.1], INK, 0, 0, 0, 0, 1);
  const chair = new THREE.Group(), add = (w, h, d, x, y, z) => { const m = cube(w, h, d, BLUE); m.position.set(x, y, z); chair.add(m); };
  add(0.72, 0.09, 0.7, 0, 0.5, 0);
  add(0.72, 0.75, 0.09, 0, 0.92, -0.31);
  for (const x of [-0.3, 0.3]) for (const z of [-0.29, 0.29]) add(0.07, 0.48, 0.07, x, 0.24, z);
  chair.rotation.y = -0.4;
  put(chair, 0, 0, 0, 0, [0.3, 0.03, 0.1, 1.15]);
}

// --- Story 2 ---
function agent() {
  put(cube(6.6, 0.1, 3.8, PAPER), [0.2, -0.05, 0, 1]);
  put(cube(1.3, 1, 1.3, INK), [0, 0.5, 0, 1]);
  put(cube(1.34, 0.1, 1.34, RED), [0, 1.05, 0, 1], [0, 1.05, 0, 1.12], [0, 1.05, 0, 1], [0, 1.05, 0, 1.12], [0, 1.05, 0, 1]);
  put(words('Model'), [0, 1.6, 0, 1]);
  put(cube(0.9, 0.5, 0.9, SOFT), [-2.5, 0.25, 0.3, 1]);
  put(words('You'), [-2.5, 0.85, 0.3, 1]);
  const tools = [['Search', -1.4], ['Timetable', 0], ['Calendar', 1.4]];
  tools.forEach(([name, z], i) => {
    put(cube(0.62, 0.42, 0.62, i === 1 ? BLUE : SOFT), [1.85, 0.21, z, 1], [1.85, 0.21, z, 1], [1.85, 0.21, z, i === 1 ? 1.2 : 1], [1.85, 0.21, z, 1]);
    put(words(name, 0.25), [2.75, 0.25, z, 1]);
  });
  line([-2.05, 0.06, 0.3], [-0.65, 0.06, 0.1], INK, 1);
  for (const [, z] of tools) line([0.65, 0.06, z * 0.25], [1.55, 0.06, z], INK, 1);
  // The message that travels.
  put(solid(new THREE.SphereGeometry(0.17, 32, 24), RED), [-1.3, 0.3, 0.2, 1], [0.9, 0.3, 0, 1], [1.85, 0.95, 0, 0.9], [0.9, 0.3, 0, 1], [-1.3, 0.3, 0.2, 1.2]);
  const gate = new THREE.Group();
  for (const z of [-0.35, 0.35]) { const post = cube(0.08, 0.8, 0.08, INK); post.position.set(0, 0.4, z); gate.add(post); }
  const bar = cube(0.08, 0.08, 0.78, INK);
  bar.position.y = 0.8;
  gate.add(bar);
  put(gate, 0, 0, [1.12, 0, 0, 1], [1.12, 0, 0, 1], 0);
  put(words('Your code checks', 0.24), 0, 0, [1.7, 1.75, 0, 1], 0, 0);
  const loop = solid(new THREE.TorusGeometry(0.95, 0.035, 12, 80, 5), INK);
  loop.rotation.set(-Math.PI / 2, 0, 0.6);
  put(loop, 0, 0, 0, [0, 0.03, 0, 1.15], 0);
  put(words('Answer', 0.26), 0, 0, 0, 0, [-1.3, 0.7, 0.2, 1]);
}

// --- Story 3 ---
function notes() {
  put(cube(6, 0.1, 3.8, PAPER), [0, -0.05, 0, 1]);
  const ideas = [['Opening hours', -2.2, 0.55, 0.7], ['Closed on Monday', -0.85, 0.85, 0.2], ['Last entry', -2.1, 1.75, -0.5], ['Ticket prices', 1.1, 0.5, 1.1], ['Student price', 2.2, 0.7, 0.5], ['The old map', 1.5, 2.05, -0.6], ['Who built it', 0.6, 1.9, -1.2], ['Parking', 2.7, 1.45, -0.9]];
  ideas.forEach(([name, x, y, z], i) => {
    const near = i < 3, card = new THREE.Group(), color = '#ffffff';
    card.add(cube(0.72, 0.46, 0.05, color));
    for (const k of [0, 1, 2]) { const row = cube(k === 2 ? 0.3 : 0.5, 0.035, 0.01, INK); row.position.set(k === 2 ? -0.1 : 0, 0.11 - k * 0.11, 0.03); card.add(row); }
    const frame = cube(0.8, 0.54, 0.03, RED);
    put(card, [-1.2 + (i % 4) * 0.8, 1.45 - Math.floor(i / 4) * 0.62, 0, 1], [x, y, z, 0.8], [x, y, z, 0.8], [x, y, z, near ? 1 : 0.6], near ? [-0.85 + i * 0.85, 0.42, 1.1, 1] : [x, y, z, 0.35]);
    if (near) put(frame, 0, 0, 0, [x, y, z - 0.03, 1], [-0.85 + i * 0.85, 0.42, 1.07, 1]);
    put(words(name, 0.2), 0, [x, y - 0.32, z, 1], [x, y - 0.32, z, 1], near ? [x, y - 0.4, z, 1] : 0, 0);
    if (near) line([-1.55, 1.2, 0.2], [x, y, z], INK, 0, 0, 0, 1, 0);
  });
  put(solid(new THREE.SphereGeometry(0.14, 32, 24), BLUE), 0, 0, [-1.55, 1.2, 0.2, 1], [-1.55, 1.2, 0.2, 1], [-1.9, 0.4, 1.1, 1]);
  put(words('When do you close?', 0.24), 0, 0, [-1.3, 2.4, 0.05, 1], [-1.3, 2.4, 0.05, 1], [-1.9, 0.8, 1.1, 0.9]);
  put(cube(0.9, 0.9, 0.9, INK), 0, 0, 0, 0, [0, 0.45, -0.1, 1]);
  put(cube(0.94, 0.1, 0.94, RED), 0, 0, 0, 0, [0, 0.95, -0.1, 1]);
  put(words('At 18. Last entry at 17.', 0.3), 0, 0, 0, 0, [0, 1.75, -0.1, 1]);
}

// --- Drawing ---
const box = $('scene'), canvas = box.querySelector('canvas');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { box.classList.add('none'); }
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60), sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(3, 6, 5);
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9cdc4', 2.1), sun);
  let queued = false, seen = false, last = 0;
  const lean = new THREE.Vector2(), now2 = new THREE.Vector2();
  ask = () => { if (!queued && seen) { queued = true; requestAnimationFrame(frame); } };
  build = () => {
    world?.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    world?.removeFromParent();
    things = [];
    world = new THREE.Group();
    scene.add(world);
    STORIES[story].build();
  };
  function frame(now) {
    queued = false;
    const seconds = Math.min((now - last) / 1000, 0.05), part = calm ? 1 : 1 - Math.exp(-5 * seconds);
    last = now;
    let busy = false;
    for (const { object, goals } of things) {
      const goal = goals[step];
      object.position.lerp(goal.at, part);
      object.scale.setScalar(object.scale.x + (goal.size - object.scale.x) * part);
      object.visible = object.scale.x > 0.01;
      if (object.position.distanceTo(goal.at) > 0.002 || Math.abs(object.scale.x - goal.size) > 0.002) busy = true;
    }
    now2.lerp(lean, calm ? 1 : part * 0.6);
    if (now2.distanceTo(lean) > 0.003) busy = true;
    const far = 9.2 * Math.max(1, 1.45 / camera.aspect), angle = STORIES[story].turn + now2.x * 0.35;
    camera.position.set(Math.sin(angle) * far * 0.9, far * (0.4 + now2.y * 0.08), Math.cos(angle) * far * 0.9);
    camera.lookAt(STORIES[story].middle ?? 0, 0.72, 0);
    renderer.render(scene, camera);
    if (busy) ask();
  }
  box.addEventListener('pointermove', (e) => {
    if (calm || e.pointerType !== 'mouse') return;
    const r = box.getBoundingClientRect();
    lean.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ask();
  });
  new ResizeObserver(() => {
    renderer.setSize(box.clientWidth, box.clientHeight, false);
    camera.aspect = box.clientWidth / box.clientHeight;
    camera.updateProjectionMatrix();
    ask();
  }).observe(box);
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; ask(); }).observe(box);
  build();
  document.fonts.load('700 64px Plus Jakarta Sans').then(() => { build(); ask(); }); // draw the labels again with the right letters
}
show();
