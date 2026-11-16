/* Нить сценария: одна красная нить с петлями. В hero спутана, в сцене расплетается по скроллу.
   Three.js (3D) -> если нет WebGL, тот же расчёт рисуется 2D-путём в SVG. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('thread');
const svg = document.getElementById('threadSvg');
const svgPath = document.getElementById('threadPath');
const heroEl = document.getElementById('hero');
const sceneEl = document.getElementById('scene');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const inOut = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* ---------- геометрия нити, длина = 1 ---------- */
const N = 220, U = 9 * Math.PI;
const PX = new Float32Array(N), PY = new Float32Array(N), PZ = new Float32Array(N);
function buildCurve(e, t) {
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    const u = s * U + t * .4 * e;
    const R = (.035 + .075 * (.5 + .5 * Math.sin(s * 9 + 1.3))) * e;
    PX[i] = (s - .5) + R * Math.sin(u);
    PY[i] = R * Math.cos(u) + e * (.15 * Math.sin(s * 5.2 + .8) + .06 * Math.sin(s * 11 + 2));
    PZ[i] = e * (.1 * Math.sin(u * .7 + 1) + .09 * Math.sin(s * 7));
  }
}

/* ---------- состояние от скролла ---------- */
let mx = 0, my = 0, cmx = 0, cmy = 0;
addEventListener('pointermove', ev => { mx = ev.clientX / innerWidth * 2 - 1; my = ev.clientY / innerHeight * 2 - 1; }, { passive: true });

function sceneProgress() {
  if (typeof window.__sceneP === 'number') return window.__sceneP;
  const r = sceneEl.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
}

function layout(W, H, staticMode) {
  const mobile = W < 900;
  if (staticMode) {
    return { cx: mobile ? W * .5 : W * .745, cy: mobile ? 215 : H * .5, w: mobile ? W * .84 : W * .4, e: .72, alpha: 1, rz: mobile ? 0 : -.18 };
  }
  const sy = scrollY, vh = H;
  const hr = heroEl.getBoundingClientRect(), heroH = hr.height;
  const k = smooth(clamp((sy - heroH * .25) / (heroH * .75)));
  const hx = mobile ? W * .5 : W * .745, hy = mobile ? hr.top + 215 : hr.top + hr.height * .5;
  const sx = mobile ? W * .5 : W * .26, sy2 = mobile ? vh * .22 : vh * .42;
  const w = mobile ? W * .84 : W * .42;
  const sp = sceneProgress();
  const e = 1 - inOut(sp);
  const sr = sceneEl.getBoundingClientRect();
  const vHero = 1 - smooth(clamp((sy - heroH * .25) / (heroH * .45)));
  const enter = smooth(clamp((vh * .85 - sr.top) / (vh * .55)));
  const exit = smooth(clamp((sr.bottom - vh * .25) / (vh * .45)));
  return {
    cx: hx + (sx - hx) * k, cy: hy + (sy2 - hy) * k, w,
    e, alpha: Math.max(vHero, enter * exit),
    rz: (mobile ? 0 : -.18) * (1 - k) + (mobile ? 0 : -.05) * k
  };
}

/* ---------- 3D ---------- */
let THREE = null, renderer = null;
try { THREE = await import('three'); } catch (err) { THREE = null; }
if (THREE) {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (err) { renderer = null; }
}

const staticMode = reduce;
let W = innerWidth, H = innerHeight;
if (staticMode) { heroEl.style.position = 'relative'; heroEl.insertBefore(svg, heroEl.firstChild); heroEl.insertBefore(canvas, heroEl.firstChild); canvas.classList.add('thread--static'); svg.classList.add('thread--static'); }
const size = () => {
  if (staticMode) { const r = heroEl.getBoundingClientRect(); W = r.width; H = r.height; }
  else { W = innerWidth; H = innerHeight; }
};

if (renderer) {
  svg.hidden = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const FOV = 30, D = 12;
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 60);
  camera.position.z = D;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d3ce, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-3, 4, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe3da, .7); rim.position.set(4, -2, 3); scene.add(rim);

  const RAD = 10, SEG = N;
  const positions = new Float32Array(SEG * (RAD + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(positions.length), 3));
  const idx = [];
  for (let i = 0; i < SEG - 1; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xc93b25, roughness: .42, metalness: 0 });
  const tube = new THREE.Mesh(geo, mat);
  tube.frustumCulled = false;
  const group = new THREE.Group();
  group.add(tube);
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const startBall = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: 0x15232b, roughness: .5 }));
  const endBall = new THREE.Mesh(sphereGeo, mat);
  group.add(startBall, endBall);
  scene.add(group);

  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3();
  function updateTube(r) {
    Nn.set(0, 0, 1);
    for (let i = 0; i < SEG; i++) {
      const a = Math.max(0, i - 1), b = Math.min(SEG - 1, i + 1);
      T.set(PX[b] - PX[a], PY[b] - PY[a], PZ[b] - PZ[a]).normalize();
      Nn.addScaledVector(T, -Nn.dot(T));
      if (Nn.lengthSq() < 1e-6) Nn.set(0, 1, 0).addScaledVector(T, -T.y);
      Nn.normalize();
      B.crossVectors(T, Nn);
      for (let j = 0; j <= RAD; j++) {
        const ang = j / RAD * Math.PI * 2, c = Math.cos(ang) * r, s = Math.sin(ang) * r;
        const o = (i * (RAD + 1) + j) * 3;
        positions[o] = PX[i] + Nn.x * c + B.x * s;
        positions[o + 1] = PY[i] + Nn.y * c + B.y * s;
        positions[o + 2] = PZ[i] + Nn.z * c + B.z * s;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    startBall.position.set(PX[0], PY[0], PZ[0]); startBall.scale.setScalar(r * 1.9);
    endBall.position.set(PX[SEG - 1], PY[SEG - 1], PZ[SEG - 1]); endBall.scale.setScalar(r);
  }

  const draw = time => {
    size();
    const L = layout(W, H, staticMode);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    canvas.style.opacity = L.alpha.toFixed(3);
    if (L.alpha < .01) return;
    const wpp = 2 * Math.tan(FOV * Math.PI / 360) * D / H;
    buildCurve(L.e, staticMode ? 0 : time);
    updateTube(W < 900 ? .016 : .012);
    cmx += (mx - cmx) * .05; cmy += (my - cmy) * .05;
    group.scale.setScalar(L.w * wpp);
    group.position.set((L.cx - W / 2) * wpp, -(L.cy - H / 2) * wpp, 0);
    group.rotation.set(.5 + (staticMode ? 0 : cmy * .18), (staticMode ? .2 : .18 * Math.sin(time * .25) + cmx * .3), L.rz);
    renderer.render(scene, camera);
  };
  const loop = ms => { if (!document.hidden) draw(ms / 1000); requestAnimationFrame(loop); };
  if (staticMode) { draw(0); addEventListener('resize', () => draw(0)); addEventListener('load', () => draw(0)); }
  else requestAnimationFrame(loop);
} else {
  /* без WebGL: тот же расчёт, плоская линия в SVG */
  canvas.hidden = true; svg.hidden = false;
  const draw = time => {
    size();
    const L = layout(W, H, staticMode);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.opacity = L.alpha.toFixed(3);
    svgPath.setAttribute('stroke-width', W < 900 ? 6 : 9);
    buildCurve(L.e, staticMode ? 0 : time);
    const cr = Math.cos(L.rz), sr = Math.sin(L.rz);
    let d = '';
    for (let i = 0; i < N; i++) {
      const x = PX[i] * L.w, y = -PY[i] * L.w;
      d += (i ? 'L' : 'M') + (L.cx + x * cr - y * sr).toFixed(1) + ' ' + (L.cy + x * sr + y * cr).toFixed(1);
    }
    svgPath.setAttribute('d', d);
  };
  const loop = ms => { if (!document.hidden) draw(ms / 1000); requestAnimationFrame(loop); };
  if (staticMode) { draw(0); addEventListener('resize', () => draw(0)); }
  else requestAnimationFrame(loop);
}
