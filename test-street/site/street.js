import * as THREE from 'three';

const LOTS = 12, WIDTH = 9, DEPTH = 9, FLOOR = 3, ROAD = 6;
const info = document.getElementById('info');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe0ea');
scene.fog = new THREE.Fog('#cfe0ea', 70, 160);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);

scene.add(new THREE.HemisphereLight('#ffffff', '#9a9184', 2));
const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-12, 45, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 });
scene.add(sun);

const materials = new Map();
const paint = (color) => {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  return materials.get(color);
};
function box(parent, color, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Text is drawn on a canvas, so a name can never become part of the page.
function sign(text, background, color, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.round(512 * h / w);
  const c = canvas.getContext('2d');
  c.fillStyle = background; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `600 ${canvas.height * 0.62}px system-ui, sans-serif`;
  c.fillText(text, 256, canvas.height / 2, 480);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
}

// The outline is drawn facing the street, then stretched back over the depth of the plot.
function roof(parent, points, color, y) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false }), paint(color));
  mesh.position.set(0, y, -DEPTH / 2);
  mesh.castShadow = true;
  parent.add(mesh);
}

function plot(lot) {
  const left = lot % 2 === 1, group = new THREE.Group();
  group.position.set((left ? -1 : 1) * (ROAD + DEPTH / 2), 0, (Math.ceil(lot / 2) - 3.5) * -WIDTH);
  group.rotation.y = left ? Math.PI / 2 : -Math.PI / 2;
  group.userData.lot = lot;
  scene.add(group);
  return group;
}

function building(b) {
  const g = plot(b.lot), front = DEPTH / 2, height = b.floors * FLOOR;
  g.userData.text = `Plot ${b.lot}, built by ${b.author}`;
  box(g, b.wall, WIDTH - 0.1, height, DEPTH, 0, height / 2, 0);
  box(g, '#d8d0c0', WIDTH, 0.25, DEPTH + 0.5, 0, height, 0);
  for (let floor = 1; floor < b.floors; floor++) {
    const y = floor * FLOOR + 1.5;
    for (const x of [-2.8, 0, 2.8]) {
      box(g, '#40505c', 1.1, 1.8, 0.1, x, y, front);
      for (const side of [-0.85, 0.85]) box(g, b.shutters, 0.5, 1.9, 0.14, x + side, y, front + 0.03);
    }
    if (b.balconies) {
      box(g, '#d8d0c0', WIDTH - 0.8, 0.14, 0.8, 0, y - 1.15, front + 0.4);
      box(g, '#2b2d30', WIDTH - 0.8, 0.06, 0.06, 0, y - 0.25, front + 0.76);
      for (let x = -4; x <= 4; x += 0.4) box(g, '#2b2d30', 0.04, 0.85, 0.04, x, y - 0.66, front + 0.76);
    }
  }
  if (b.shop) {
    box(g, b.shop.color, WIDTH - 0.6, 2.7, 0.2, 0, 1.35, front);
    box(g, '#40505c', 4.6, 1.6, 0.12, -1.3, 1.1, front + 0.1);
    const name = sign(b.shop.name, b.shop.color, '#ffffff', 7.6, 0.65);
    name.position.set(0, 2.33, front + 0.13);
    g.add(name);
  }
  box(g, b.door, 1.3, 2, 0.16, 2.8, 1, front + 0.08);
  const h = WIDTH / 2;
  if (b.roof === 'gable') roof(g, [[-h, 0], [h, 0], [0, 3]], '#9c4f38', height + 0.1);
  if (b.roof === 'mansard') roof(g, [[-h, 0], [h, 0], [h - 1, 2.6], [1 - h, 2.6]], '#5b6670', height + 0.1);
}

function freePlot(lot) {
  const g = plot(lot);
  g.userData.text = `Plot ${lot} is free`;
  box(g, '#a8b58c', WIDTH - 0.5, 0.12, DEPTH - 0.5, 0, 0.12, 0);
  const post = sign(`Plot ${lot}`, '#ffffff', '#111214', 3, 0.9);
  post.position.set(0, 1.5, DEPTH / 2 - 0.5);
  box(g, '#8a7458', 0.12, 1.5, 0.12, 0, 0.75, DEPTH / 2 - 0.6);
  g.add(post);
}

box(scene, '#b9b4aa', 200, 0.1, 200, 0, -0.1, 0);
box(scene, '#6b6e72', ROAD * 1.3, 0.1, 200, 0, 0, 0);
for (const x of [-1, 1]) box(scene, '#d3cec4', 2, 0.24, 200, x * 5, 0, 0);

const list = await (await fetch('/buildings')).json();
const byLot = new Map(list.map((b) => [b.lot, b]));
for (let lot = 1; lot <= LOTS; lot++) byLot.has(lot) ? building(byLot.get(lot)) : freePlot(lot);
const summary = `${list.length} of ${LOTS} plots built. Drag to look around, scroll to move closer.`;
info.textContent = summary;

let turn = 0.22, tilt = 0.3, distance = 60;
const draw = () => {
  camera.position.set(Math.sin(turn) * Math.cos(tilt) * distance, 4 + Math.sin(tilt) * distance, Math.cos(turn) * Math.cos(tilt) * distance);
  camera.lookAt(0, 5, 0);
  renderer.render(scene, camera);
};
const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  draw();
};
const ray = new THREE.Raycaster();
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) {
    turn -= e.movementX * 0.005;
    tilt = Math.min(1.3, Math.max(0.02, tilt + e.movementY * 0.004));
    return draw();
  }
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  info.textContent = ray.intersectObjects(scene.children)[0]?.object.parent.userData.text ?? summary;
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  distance = Math.min(80, Math.max(12, distance * (1 + e.deltaY * 0.001)));
  draw();
}, { passive: false });
addEventListener('resize', resize);
resize();
