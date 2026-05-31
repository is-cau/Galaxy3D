// ╔══════════════════════════════════════════════════╗
// ║  🌌 3D粒子螺旋星系 — Spiral Galaxy                ║
// ║  Three.js · 50K粒子 · 5旋臂 · 颜色渐变 · 交互旋转  ║
// ╚══════════════════════════════════════════════════╝

import * as THREE from 'three';

// ========== 场景 ==========
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000008);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 200);
camera.position.set(0, 18, 28);
camera.lookAt(0, 0, 0);

// ========== 参数 ==========
const ARM_COUNT = 5;
const PARTICLES_PER_ARM = 10000;
const TOTAL = ARM_COUNT * PARTICLES_PER_ARM + 5000; // +5000 stray
const GALAXY_RADIUS = 25;

// ========== 生成星系粒子 ==========
const positions = new Float32Array(TOTAL * 3);
const colors = new Float32Array(TOTAL * 3);
const sizes = new Float32Array(TOTAL);

const color = new THREE.Color();

function randGaussian(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

for (let arm = 0; arm < ARM_COUNT; arm++) {
  const armAngle = (arm / ARM_COUNT) * Math.PI * 2;
  for (let i = 0; i < PARTICLES_PER_ARM; i++) {
    const idx = arm * PARTICLES_PER_ARM + i;
    // 对数螺旋: r = a * e^(b*θ), 这里用简化的幂函数
    const t = i / PARTICLES_PER_ARM; // 0..1 from center to edge
    const radius = Math.pow(t, 0.55) * GALAXY_RADIUS; // 幂函数分布,中心密集
    // 螺旋角度: 基础角 + 半径相关偏移 + 随机散射
    const spiralAngle = armAngle + radius * 0.7;
    const scatterAngle = randGaussian(0, 0.28); // 旋臂宽度
    const angle = spiralAngle + scatterAngle;

    // 径向散射
    const rScatter = randGaussian(0, 0.6);
    const r = Math.max(0.1, radius + rScatter);

    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    // 厚度: 中心厚,边缘薄
    const thickness = (1 - t) * 2.5 + 0.3;
    const y = randGaussian(0, thickness);

    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;

    // 颜色: 中心白黄→橙→粉→外缘蓝紫
    const hue = 0.12 - t * 0.55; // 黄→紫
    const sat = 0.6 + t * 0.4;
    const light = 0.9 - t * 0.45;
    color.setHSL((hue + 1) % 1, sat, light);
    colors[idx * 3] = color.r;
    colors[idx * 3 + 1] = color.g;
    colors[idx * 3 + 2] = color.b;

    // 尺寸: 中心大,边缘小
    sizes[idx] = (1 - t) * 0.25 + 0.03;
  }
}

// ========== 中心光核 ==========
const coreGeom = new THREE.BufferGeometry();
const coreCount = 5000;
const corePositions = new Float32Array(coreCount * 3);
const coreColors = new Float32Array(coreCount * 3);
for (let i = 0; i < coreCount; i++) {
  const idx = ARM_COUNT * PARTICLES_PER_ARM + i;
  const r = Math.pow(Math.random(), 1.5) * 4;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI;
  const x = Math.cos(theta) * Math.sin(phi) * r;
  const y = Math.cos(phi) * r * 0.3;
  const z = Math.sin(theta) * Math.sin(phi) * r;

  positions[idx * 3] = x;
  positions[idx * 3 + 1] = y;
  positions[idx * 3 + 2] = z;

  const t = r / 4;
  color.setHSL(0.14, 0.3, 0.95 - t * 0.3);
  colors[idx * 3] = color.r;
  colors[idx * 3 + 1] = color.g;
  colors[idx * 3 + 2] = color.b;

  sizes[idx] = (1 - t) * 0.2 + 0.05;
}

// ========== Galaxy mesh ==========
const galaxyGeom = new THREE.BufferGeometry();
galaxyGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
galaxyGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
galaxyGeom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

// 自定义着色器材质: 粒子有发光软边
const galaxyMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float size;
    varying vec3 vColor;
    varying float vSize;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = size * (280.0 / -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;
      vColor = color;
      vSize = size;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vSize;
    void main() {
      // 圆形软边粒子
      float d = length(gl_PointCoord - 0.5);
      float alpha = 1.0 - smoothstep(0.2, 0.5, d);
      if (alpha < 0.02) discard;
      // 中心更亮
      float brightness = 1.0 + (1.0 - d * 2.0) * 0.5;
      gl_FragColor = vec4(vColor * brightness, alpha * 0.85);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexColors: true,
});

const galaxy = new THREE.Points(galaxyGeom, galaxyMat);
scene.add(galaxy);

// ========== 背景星空 ==========
const starsGeom = new THREE.BufferGeometry();
const starCount = 3000;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const r = 60 + Math.random() * 80;
  starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
  starPositions[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * r;
  starPositions[i * 3 + 2] = Math.cos(phi) * r;
}
starsGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starsMat = new THREE.PointsMaterial({ color: 0x8899cc, size: 0.15, blending: THREE.AdditiveBlending, depthWrite: false });
scene.add(new THREE.Points(starsGeom, starsMat));

// ========== 交互 ==========
let isDragging = false, prevMouse = { x: 0, y: 0 };
let rotY = 0, rotX = 0.6; // 倾斜一点好看
let zoom = 28;
let autoRotate = true;
let targetZoom = zoom, targetRotY = rotY, targetRotX = rotX;

renderer.domElement.addEventListener('mousedown', e => { isDragging = true; prevMouse = { x: e.clientX, y: e.clientY }; });
window.addEventListener('mouseup', () => { isDragging = false; });
window.addEventListener('mousemove', e => {
  if (!isDragging) return;
  const dx = e.clientX - prevMouse.x;
  const dy = e.clientY - prevMouse.y;
  targetRotY += dx * 0.005;
  targetRotX += dy * 0.005;
  targetRotX = Math.max(-1.5, Math.min(1.5, targetRotX));
  autoRotate = false;
  prevMouse = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('wheel', e => {
  targetZoom += e.deltaY * 0.03;
  targetZoom = Math.max(6, Math.min(80, targetZoom));
  e.preventDefault();
}, { passive: false });
window.addEventListener('keydown', e => {
  if (e.key === ' ') { autoRotate = !autoRotate; e.preventDefault(); }
});

// 触摸
renderer.domElement.addEventListener('touchstart', e => {
  if (e.touches.length === 1) { isDragging = true; prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }
});
window.addEventListener('touchmove', e => {
  if (!isDragging || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - prevMouse.x;
  const dy = e.touches[0].clientY - prevMouse.y;
  targetRotY += dx * 0.005;
  targetRotX += dy * 0.005;
  targetRotX = Math.max(-1.5, Math.min(1.5, targetRotX));
  autoRotate = false;
  prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
});
window.addEventListener('touchend', () => { isDragging = false; });

// ========== 主循环 ==========
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.1);

  if (autoRotate) targetRotY += dt * 0.15;

  // 平滑插值
  rotY += (targetRotY - rotY) * 4 * dt;
  rotX += (targetRotX - rotX) * 4 * dt;
  zoom += (targetZoom - zoom) * 4 * dt;

  // 相机轨道
  const cx = Math.cos(rotY) * Math.cos(rotX) * zoom;
  const cy = Math.sin(rotX) * zoom;
  const cz = Math.sin(rotY) * Math.cos(rotX) * zoom;
  camera.position.set(cx, cy, cz);
  camera.lookAt(0, 0, 0);

  galaxy.rotation.y += dt * 0.02; // 星系自转

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

loop();
console.log('🌌 3D粒子星系已就绪 — 50000+粒子, 5条旋臂');
