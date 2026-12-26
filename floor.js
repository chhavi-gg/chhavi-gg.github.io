// A floor you can place things on, like AR on a phone: aim, tap, and a project stands up there.
import * as THREE from 'three';

const PROJECTS = [
  ['AR Portal Worlds', 'portal', '/ar-portal-worlds/'],
  ['Cyberattack Globe', 'globe', '/cyber-attack-globe/'],
  ['Glasses Try-On', 'glasses', '/glasses-try-on-ar/'],
  ['Furniture in AR', 'furniture', '/ar-furniture-configurator/'],
  ['Physics Game', 'physics', '/xr-physics-sandbox/'],
  ['Agent Memory Lab', 'memory', '/agent-memory-lab/'],
  ['Prompt Injection Lab', 'injection', '/prompt-injection-lab/'],
];
const RED = 0xd92323, PAGE = 0xf5f6f8, W = 1.7, H = 1.2;
const box = document.querySelector('#floor'), canvas = box.querySelector('canvas');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { box.classList.add('none'); }
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAGE);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 60);
  let queued = false, onScreen = true, last = 0;

  // The dots. Those near the target light up, and each placement sends out a ripple.
  const spots = [];
  for (let x = -14; x <= 14; x += .28) for (let z = -13; z <= 5; z += .28) spots.push(x, 0, z);
  const dots = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { aim: { value: new THREE.Vector2() }, from: { value: new THREE.Vector2() }, age: { value: 9 }, scale: { value: 1 } },
    vertexShader: `uniform vec2 aim, from; uniform float age, scale; varying float glow, fade;
      void main() {
        vec3 p = position;
        float ring = exp(-pow((distance(p.xz, from) - age * 3.2) * 2.2, 2.)) * exp(-age * 1.3);
        p.y += ring * .32;
        glow = max(smoothstep(1.5, .2, distance(p.xz, aim)), ring * 1.6);
        vec4 v = modelViewMatrix * vec4(p, 1.);
        fade = smoothstep(17., 6., -v.z);
        gl_Position = projectionMatrix * v;
        gl_PointSize = scale * (16. + glow * 16.) / -v.z;
      }`,
    fragmentShader: `varying float glow, fade;
      void main() {
        if (length(gl_PointCoord - .5) > .5) discard;
        gl_FragColor = vec4(mix(vec3(.76), vec3(.85, .137, .137), min(glow, 1.)), fade);
      }`,
  });
  const floor = new THREE.BufferGeometry();
  floor.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const points = new THREE.Points(floor, dots);
  points.frustumCulled = false;
  scene.add(points);

  // The target: four corners, as in an AR viewer.
  const target = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: RED });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const across = new THREE.Mesh(new THREE.BoxGeometry(.26, .012, .045), red), along = new THREE.Mesh(new THREE.BoxGeometry(.045, .012, .26), red);
    across.position.set(x * (.45 - .107), 0, z * .45);
    along.position.set(x * .45, 0, z * (.45 - .107));
    target.add(across, along);
  }
  scene.add(target);

  const cards = PROJECTS.map(([title, image, link]) => {
    const face = document.createElement('canvas');
    face.width = 1020; face.height = 720;
    const texture = new THREE.CanvasTexture(face), pen = face.getContext('2d'), picture = new Image();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const draw = () => {
      pen.fillStyle = '#fff'; pen.fillRect(0, 0, 1020, 720);
      if (picture.complete && picture.naturalWidth) pen.drawImage(picture, 14, 14, 992, 558);
      pen.fillStyle = '#101b33'; pen.font = '700 74px Plus Jakarta Sans, sans-serif'; pen.textBaseline = 'middle';
      pen.fillText(title, 40, 650, 940);
      texture.needsUpdate = true; ask();
    };
    picture.onload = draw; picture.src = `img/${image}.jpg`;
    document.fonts.load('700 74px Plus Jakarta Sans').then(draw);
    draw();
    const card = new THREE.Group(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
    mesh.position.y = H / 2 + .05;
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(W + .09, H + .09), red);
    edge.position.set(0, H / 2 + .05, -.012); edge.visible = false;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(W, .02, .06), red);
    card.add(mesh, edge, foot);
    card.visible = false;
    Object.assign(card.userData, { link, edge, mesh, grow: 0 });
    mesh.userData.card = card;
    scene.add(card);
    return card;
  });

  let turn = 0, hover = null, touched = false;
  function place(x, z) {
    const card = cards[turn++ % cards.length];
    card.position.set(x, 0, z);
    card.rotation.y = -x * .07;
    card.visible = true;
    card.userData.grow = calm ? 1 : 0;
    dots.uniforms.from.value.set(x, z);
    dots.uniforms.age.value = calm ? 9 : 0;
    ask();
  }

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), mouse = new THREE.Vector2(), lean = new THREE.Vector2();
  function look(event) {
    const area = canvas.getBoundingClientRect();
    mouse.set((event.clientX - area.left) / area.width * 2 - 1, 1 - (event.clientY - area.top) / area.height * 2);
    ray.setFromCamera(mouse, camera);
    const found = ray.intersectObjects(cards.filter(card => card.visible).map(card => card.userData.mesh))[0];
    hover = found ? found.object.userData.card : null;
    for (const card of cards) card.userData.edge.visible = card === hover;
    const onFloor = !hover && ray.ray.intersectPlane(ground, hit) && hit.z > -7 && Math.abs(hit.x) < 8;
    if (onFloor) { hit.z = Math.min(hit.z, 1.5); target.position.set(hit.x, .02, hit.z); }
    canvas.style.cursor = hover ? 'pointer' : 'crosshair';
    ask();
    return onFloor;
  }
  canvas.addEventListener('pointermove', event => { touched = true; look(event); if (event.pointerType === 'mouse') lean.copy(mouse); });
  canvas.addEventListener('click', event => {
    touched = true;
    const onFloor = look(event);
    if (hover) location.href = hover.userData.link;
    else if (onFloor) place(target.position.x, target.position.z);
  });

  function resize() {
    const { clientWidth: w, clientHeight: h } = box;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dots.uniforms.scale.value = renderer.getPixelRatio() * h / 640;
    ask();
  }
  new ResizeObserver(resize).observe(box);

  // Draw only while something is moving and the floor is on screen.
  function ask() { if (!queued && onScreen) { queued = true; requestAnimationFrame(frame); } }
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; ask(); }).observe(box);
  function frame(now) {
    queued = false;
    const step = Math.min((now - last) / 1000, .05); last = now;
    let busy = false;
    const far = 5.1 + Math.max(0, 1.5 - camera.aspect) * 2.4, goalX = calm ? 0 : lean.x * .9, goalY = 1.75 + (calm ? 0 : lean.y * .35);
    camera.position.x += (goalX - camera.position.x) * Math.min(1, step * 4);
    camera.position.y += (goalY - camera.position.y) * Math.min(1, step * 4);
    camera.position.z = far;
    camera.lookAt(0, .62, 0);
    if (Math.abs(goalX - camera.position.x) + Math.abs(goalY - camera.position.y) > .002) busy = true;
    dots.uniforms.age.value += step;
    if (dots.uniforms.age.value < 3.5) busy = true;
    dots.uniforms.aim.value.set(target.position.x, target.position.z);
    for (const card of cards) if (card.visible && card.userData.grow < 1) {
      card.userData.grow = Math.min(1, card.userData.grow + step * 2);
      busy = true;
    }
    for (const card of cards) card.scale.y = 1 - (1 - card.userData.grow) ** 3 || .001;
    renderer.render(scene, camera);
    if (busy) ask();
  }
  camera.position.set(0, 1.75, 5.1);
  resize();

  // Place three by itself, so the floor isn't empty. It stops as soon as a visitor takes over.
  const first = [[-2.05, -.5], [2.05, -.7], [0, .45]];
  const next = () => {
    if (touched || !first.length) return;
    const [x, z] = first.shift(), narrow = camera.aspect < 1 ? .45 : 1;
    target.position.set(x * narrow, .02, narrow < 1 ? z * 2.2 : z);
    place(target.position.x, target.position.z);
    if (calm) next(); else setTimeout(next, 900);
  };
  if (calm) next(); else setTimeout(next, 500);
  if (matchMedia('(pointer: coarse)').matches) document.querySelector('#hint').textContent = 'Tap the floor to place a project. Tap a project to open it.';
}
