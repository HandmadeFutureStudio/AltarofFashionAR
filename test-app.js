// Altar of Fashion AR — TEST: ring countdown + floating card (video lifts off the photo and floats)
// Modes: ?mode=photo (default, the photo is the trigger) or ?mode=page (the whole page is the trigger)
// Add &debug to see which trigger is found.
import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';

const params = new URLSearchParams(location.search);
const mode = params.get('mode') === 'page' ? 'page' : 'photo';
const debug = params.has('debug');
// Smoothing: 0 = MindAR default, 1 = light, 2 = medium (default here), 3 = strong. More = steadier but laggier.
const SMOOTH = [
  { filterMinCF: 0.001, filterBeta: 1000 },
  { filterMinCF: 0.0005, filterBeta: 100 },
  { filterMinCF: 0.0001, filterBeta: 10 },
  { filterMinCF: 0.00001, filterBeta: 1 },
];
const smooth = Math.min(3, Math.max(0, parseInt(params.get('smooth') ?? '2', 10) || 0));

const $ = id => document.getElementById(id);
const hintEl = $('hint'), dbgEl = $('debug'), msgEl = $('msg');
if (debug) dbgEl.style.display = 'block';
const steps = [];
const log = t => { if (!debug) return; steps.push(`${((performance.now())/1000).toFixed(1)}s ${t}`); dbgEl.textContent = `${mode}\n` + steps.slice(-8).join('\n'); };
if (debug) {
  dbgEl.style.whiteSpace = 'pre-wrap';
  window.addEventListener('error', e => log('ERROR ' + (e.message || e.type) + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
  window.addEventListener('unhandledrejection', e => log('REJECT ' + (e.reason && (e.reason.message || e.reason.name) || e.reason)));
  log('script loaded · ' + navigator.userAgent.replace(/^.*?\(/, '(').slice(0, 70));
}
const showMsg = t => { msgEl.textContent = t; msgEl.style.display = 'flex'; };

const cfg = await (await fetch('config.json')).json();
log('config loaded: ' + cfg.targets.length + ' targets');
const targets = cfg.targets;

// Start downloading the triggers file right away, while the visitor reads the welcome screen.
const mindUrl = mode === 'page' ? cfg.mindPage : cfg.mindPhoto;
let mindProgress = 0; // 0 → 1
const mindBlobUrl = (async () => {
  const r = await fetch(mindUrl);
  if (!r.ok) throw new Error('triggers file ' + r.status);
  const total = +r.headers.get('content-length') || cfg.mindBytes || 0; // GitHub may hide the size, so config.json carries it
  if (!r.body || !total) { const b = await r.blob(); mindProgress = 1; return URL.createObjectURL(b); }
  const reader = r.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    mindProgress = Math.min(1, got / total);
  }
  mindProgress = 1;
  log('triggers downloaded');
  return URL.createObjectURL(new Blob(chunks));
})();
mindBlobUrl.catch(() => {});

// The countdown: 8 → 1, one beat per designer. Paced loosely to the real loading; each beat lasts at least 1.1 s (the first 2.2 s).
const DESIGNERS = ['Paris Choy', 'Terris Ricks', 'Justin Morales', 'Dav1 Task', 'Juliane Roberts-Hansen', 'Zoë Strange', 'Annmarie Bustamante', 'Calixta Lehman'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function cameraLive() {
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (!done) { done = true; obs.disconnect(); setTimeout(resolve, 250); } };
    const watch = v => { if (v.readyState >= 2 && !v.paused) finish(); else v.addEventListener('playing', finish, { once: true }); };
    const obs = new MutationObserver(() => $('container').querySelectorAll('video').forEach(watch));
    obs.observe($('container'), { childList: true, subtree: true });
    $('container').querySelectorAll('video').forEach(watch);
    setTimeout(finish, 15000); // never wait forever
  });
}
async function countdown(started) {
  let isStarted = false, failed = false;
  started.then(() => { isStarted = true; }, () => { failed = true; });
  const cd = $('countdown'), num = $('cdNum'), name = $('cdName'), ring = $('cdRing'), RING = 2 * Math.PI * 88;
  cd.classList.add('show');
  // Hold on "Loading 8 designers" until the camera is actually live, so no pop-up covers the first name.
  num.textContent = ''; name.textContent = '';
  // Camera permission is already granted before this runs, so the countdown plays while the triggers download.
  log('countdown begins');
  const progress = () => 0.85 * mindProgress + (isStarted ? 0.15 : 0);
  for (let n = 8; n >= 1; n--) {
    const i = 8 - n;
    num.textContent = n; name.textContent = DESIGNERS[i];
    for (const el of [num, name]) { el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat'); }
    ring.style.strokeDashoffset = RING * (1 - (i + 1) / 8);
    await sleep(n === 8 ? 2200 : 1100); // the first name lingers so no designer is missed
    const need = n === 1 ? 1 : (i + 1) / 8;
    if (progress() < need) num.classList.add('hold');
    while (progress() < need && !failed) await sleep(100);
    num.classList.remove('hold');
    if (failed) { cd.remove(); return; }
  }
  num.classList.add('word'); num.textContent = 'Lights up'; name.textContent = '';
  const wrap = $('cdRingWrap'); $('cdLabel').style.opacity = 0;
  wrap.classList.add('bright');            // the ring brightens like stage lights warming up…
  await sleep(1000);
  wrap.classList.add('flare'); cd.classList.add('out'); // …then flares outward as the camera fades in
  await sleep(1000);
  cd.remove();
}

// One hidden video element per portal (and an optional separate sound file).
const videos = targets.map(t => {
  if (!t.video) return null;
  const v = document.createElement('video');
  v.className = 'src';
  v.src = t.video;
  v.loop = false; // TEST: play once, then the card fades away
  v.addEventListener('ended', () => { if (floating && floating.v === v) dismiss(); });
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.muted = !t.videoHasSound;
  // Load each video only when its photo is found, so opening the page doesn't download every portal.
  v.preload = t.videoHasSound ? 'auto' : 'none';
  document.body.appendChild(v);
  return v;
});
const sounds = targets.map(t => {
  if (!t.sound) return null;
  const a = new Audio(t.sound);
  a.loop = true;
  a.preload = 'auto';
  return a;
});

// The Begin tap unlocks the camera and the sound for the whole visit.
$('beginBtn').addEventListener('click', async () => {
  for (const m of [...videos, ...sounds]) {
    if (!m || (m.tagName === 'VIDEO' && m.muted)) continue; // muted videos need no unlock
    const p = m.play();
    if (p) p.then(() => m.pause()).catch(() => {});
  }
  $('begin').remove();
  log('Begin tapped');
  // Ask for the camera first, so the permission pop-up comes before the countdown, not on top of it.
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    s.getTracks().forEach(t => t.stop());
    log('camera allowed');
  } catch (err) {
    log('CAMERA DENIED: ' + (err && (err.name + ' ' + err.message)));
    showMsg('The camera could not start. Please allow camera access and open this page in Safari or Chrome.');
    return;
  }
  const watchdog = setTimeout(() => log('still waiting after 20 s'), 20000);
  const started = start();
  countdown(started);
  started.then(() => clearTimeout(watchdog)).catch(err => {
    console.error(err);
    log('START FAILED: ' + (err && (err.name + ' ' + err.message)));
    showMsg('The camera could not start. Please allow camera access and open this page in Safari or Chrome.');
  });
}, { once: true });

const ease = t => 1 - Math.pow(1 - t, 3);

// Floating card: after the iris opens on the photo, the video lifts off the page and floats, steady,
// until another photo replaces it. No tap needed to get back to scanning.
let floating = null; // { i, v }
const ZOOM = 1.3, CLIP = ((1 - 1 / ZOOM) / 2 * 100).toFixed(2) + '%'; // gentle zoom for runway reels
function retire(v) { v.classList.add('gone'); setTimeout(() => { if (!floating || floating.v !== v) { v.pause(); v.className = 'src'; v.removeAttribute('style'); } }, 450); }
function dismiss() { const v = floating.v; floating = null; retire(v); setHint(false); log('video ended'); }
const setHint = another => { $('hintText').textContent = another ? 'Aim at another photo with' : 'Find a photo with'; hintEl.style.opacity = 1; };
function screenRect(plane, camera) {
  const r = $('container').getBoundingClientRect(), xs = [], ys = [];
  plane.updateWorldMatrix(true, false);
  for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) {
    const p = new THREE.Vector3(x, y, 0).applyMatrix4(plane.matrixWorld).project(camera);
    xs.push(r.left + (p.x + 1) / 2 * r.width); ys.push(r.top + (1 - p.y) / 2 * r.height);
  }
  const l = Math.min(...xs), t = Math.min(...ys);
  return { l, t, w: Math.max(...xs) - l, h: Math.max(...ys) - t };
}
function cardTarget(v) {
  const va = v.videoWidth && v.videoHeight ? v.videoHeight / v.videoWidth : 16 / 9;
  const maxW = innerWidth * 0.94, maxH = innerHeight * 0.80;
  let w = maxW, h = w * va; if (h > maxH) { h = maxH; w = h / va; }
  return { l: (innerWidth - w) / 2, t: (innerHeight - h) / 2 - innerHeight * 0.03, w, h };
}
const place = (v, b) => Object.assign(v.style, { left: b.l + 'px', top: b.t + 'px', width: b.w + 'px', height: b.h + 'px' });
function liftOff(i, v, from) {
  if (floating && floating.i === i) return;
  if (floating) retire(floating.v);
  floating = { i, v };
  const zoom = targets[i].fit === 'contain'; // runway reels
  v.className = 'card'; v.style.transition = 'none'; place(v, from); v.style.borderRadius = '2px';
  if (zoom) { v.style.transform = 'scale(1)'; v.style.clipPath = 'inset(0% round 2px)'; }
  void v.offsetWidth;
  v.style.transition = ''; v.style.borderRadius = '';
  place(v, cardTarget(v));
  if (zoom) { v.style.transform = `scale(${ZOOM})`; v.style.clipPath = `inset(${CLIP} round 11px)`; }
  v.play().catch(() => {});
  setHint(true);
  log('floating ' + targets[i].name);
}

async function start() {
  const mindar = new MindARThree({
    container: $('container'),
    imageTargetSrc: await mindBlobUrl,
    maxTrack: 1,
    missTolerance: 2, // let go of a photo after ~2 missed camera frames (default 5), so page turns drop the portal quickly
    ...SMOOTH[smooth],
    uiScanning: 'no',
    uiLoading: 'no', // our own countdown covers the loading
  });
  log('smoothing ' + smooth + ' · MindAR created, loading ' + (mode === 'page' ? cfg.mindPage : cfg.mindPhoto));
  const { renderer, scene, camera } = mindar;
  const portals = targets.map((t, i) => buildPortal(mindar, t, i));

  log('starting camera + loading triggers');
  await mindar.start();
  log('camera running, triggers loaded');
  hintEl.style.opacity = 1;
  log('looking');

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta();
    portals.forEach(p => p && p.update(dt));
    renderer.render(scene, camera);
  });
}

// Where the photo sits inside the anchor. MindAR's anchor is 1 unit wide (the trigger's width),
// centred on the trigger, y up.
function photoFrame(t) {
  if (mode === 'photo' || !t.pageBox) return { cx: 0, cy: 0, w: 1, h: t.photoAspect };
  const b = t.pageBox, A = cfg.pageAspect;
  return { cx: b.x + b.w / 2 - 0.5, cy: (0.5 - (b.y + b.h / 2)) * A, w: b.w, h: b.h * A };
}

function buildPortal(mindar, t, i) {
  const anchor = mindar.addAnchor(i);
  const f = photoFrame(t);
  const root = new THREE.Group();
  root.position.set(f.cx, f.cy, 0);
  // The portal lives in its own holder that follows the anchor with extra smoothing on rotation,
  // and ignores sudden tilt jumps (curved pages near the spine).
  const holder = new THREE.Group();
  holder.matrixAutoUpdate = false;
  holder.visible = false;
  mindar.scene.add(holder);
  holder.add(root);
  const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
  const sp = new THREE.Vector3(), sq = new THREE.Quaternion();
  let synced = false, jumps = 0;
  const follow = () => {
    if (!anchor.group.visible) { holder.visible = false; synced = false; return; }
    anchor.group.matrix.decompose(tp, tq, ts);
    if (!synced) { sp.copy(tp); sq.copy(tq); synced = true; jumps = 0; }
    else {
      if (sq.angleTo(tq) > 0.6 && jumps < 3) { jumps++; }        // a sudden >35° tilt: wait to see if it's real
      else { jumps = 0; sq.slerp(tq, 0.3); sp.lerp(tp, 0.6); }   // rotation smoothed more than position
    }
    holder.matrix.compose(sp, sq, ts);
    holder.visible = true;
  };

  // Portal hint: four brackets that snap onto the photo's corners.
  const bracketMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false });
  const L = 0.14 * f.w, T = 0.012 * f.w;
  const brackets = [];
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(L, T), bracketMat);
    a.position.set(-sx * L / 2, 0, 0);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(T, L), bracketMat);
    b.position.set(0, -sy * L / 2, 0);
    g.add(a, b);
    g.userData.home = new THREE.Vector3(sx * (f.w / 2 + 0.02 * f.w), sy * (f.h / 2 + 0.02 * f.w), 0.002);
    g.userData.dir = new THREE.Vector3(sx, sy, 0);
    root.add(g);
    brackets.push(g);
  }

  // The video portal: fits the photo's width, centred on it, opening like an iris.
  const v = videos[i];
  let mat = null, plane = null;
  if (v) {
    const tex = new THREE.VideoTexture(v);
    mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: { map: { value: tex }, progress: { value: 0 }, aspect: { value: f.h / f.w }, uvScale: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D map; uniform float progress; uniform float aspect; uniform vec2 uvScale; varying vec2 vUv;
        void main(){
          vec2 p = vUv - 0.5; p.y *= aspect;
          float r = length(p);
          float edge = progress * 0.5 * sqrt(1.0 + aspect * aspect) + 0.001;
          float a = 1.0 - smoothstep(edge - 0.015, edge, r);
          float rim = (1.0 - progress) * smoothstep(edge - 0.04, edge - 0.015, r) * a;
          vec3 c = texture2D(map, 0.5 + (vUv - 0.5) * uvScale).rgb;
          gl_FragColor = vec4(mix(c, vec3(1.0), rim * 0.8), a);
        }`,
    });
    plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    plane.position.z = 0.001;
    // Fill the photo's frame exactly (like CSS object-fit: cover). Trimmed on screen only; the file is untouched.
    const fit = () => {
      const va = v.videoHeight && v.videoWidth ? v.videoHeight / v.videoWidth : 16 / 9;
      const fa = f.h / f.w;
      if (t.fit === 'contain') {
        // Whole video inside the photo (runway reels): no trimming, the photo shows around it.
        const w = va > fa ? f.h / va : f.w, h = va > fa ? f.h : f.w * va;
        plane.scale.set(w, h, 1);
        mat.uniforms.uvScale.value.set(1, 1);
        mat.uniforms.aspect.value = h / w;
      } else {
        plane.scale.set(f.w, f.h, 1);
        if (va > fa) mat.uniforms.uvScale.value.set(1, fa / va);
        else mat.uniforms.uvScale.value.set(va / fa, 1);
      }
    };
    fit();
    v.addEventListener('loadedmetadata', fit);
    root.add(plane);
  }

  let state = 'closed', time = 0, irisT = 0, openT = 0;
  const reset3D = () => { time = 0; irisT = 0; openT = 0; if (mat) mat.uniforms.progress.value = 0; bracketMat.opacity = 0; };
  const lift = () => { liftOff(i, v, screenRect(plane, mindar.camera)); state = 'closed'; reset3D(); };
  anchor.onTargetFound = () => {
    if (floating && floating.i === i) return; // this photo's video is already floating
    state = 'opening'; time = 0; irisT = 0;
    hintEl.style.opacity = 0;
    log(`found ${t.name}`);
    if (v) { v.currentTime = 0; v.play().catch(() => {}); }
    if (sounds[i]) sounds[i].play().catch(() => {});
  };
  anchor.onTargetLost = () => {
    // Lost mid-opening (page turn, phone lifted): lift off right away if the video has started.
    if ((state === 'opening' || state === 'open') && v && irisT > 0) { lift(); return; }
    state = 'closed'; reset3D();
    if (v && !(floating && floating.i === i)) v.pause();
    if (sounds[i]) sounds[i].pause();
    setHint(!!floating);
    log('looking');
  };

  return {
    update(dt) {
      follow();
      if (state !== 'opening' && state !== 'open') return;
      time += dt;
      // 0 – 0.35 s: brackets fly in from outside and snap to the corners.
      const s = ease(Math.min(time / 0.35, 1));
      bracketMat.opacity = s;
      for (const g of brackets) {
        g.position.copy(g.userData.home).addScaledVector(g.userData.dir, (1 - s) * 0.25 * f.w);
      }
      // 0.3 – 1.2 s: the portal opens from the centre.
      // The iris waits for the video's first frame, so it never opens onto black.
      if (time > 0.3 && (!v || v.readyState >= 2)) irisT += dt;
      if (mat) mat.uniforms.progress.value = ease(Math.min(irisT / 0.9, 1));
      if (irisT > 0.9 && state === 'opening') { state = 'open'; openT = 0; }
      if (state === 'open') { openT += dt; if (openT > 0.5 && v) lift(); } // a moment on the page, then it floats
    },
  };
}
