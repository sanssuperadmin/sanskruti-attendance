// Three.js world for the 3D Campus page. createWorld() builds the scene, animates it,
// handles hover/click/keyboard/theme, and disposes itself when the canvas leaves the DOM
// (SPA navigation) so no renderer, listener, geometry or texture leaks.
import * as THREE from '../../assets/vendor/three.module.min.js';
import { OrbitControls } from '../../assets/vendor/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from '../../assets/vendor/addons/geometries/RoundedBoxGeometry.js';
import { esc } from '../ui.js';

const BAND_GREEN = 0, BAND_AMBER = 1, BAND_NONE = 2, BAND_RED = 3;
export const bandOf = (pct) => (pct == null ? BAND_NONE : pct >= 90 ? BAND_GREEN : pct >= 75 ? BAND_AMBER : BAND_RED);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = (t) => { const c = 1.70158, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Month abbreviation + percentage painted on a small canvas (no font assets needed).
function makeLabel(text, sub, theme) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 112;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = (t2) => {
    g.clearRect(0, 0, 256, 112);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 46px "Instrument Sans", system-ui, sans-serif';
    g.fillStyle = t2.ink; g.fillText(text, 128, 40);
    g.font = '500 34px "Instrument Sans", system-ui, sans-serif';
    g.fillStyle = t2.muted; g.fillText(sub, 128, 86);
    tex.needsUpdate = true;
  };
  draw(theme);
  return { texture: tex, redraw: draw };
}

export function createWorld(canvas, data, opts = {}) {
  const container = canvas.parentElement;
  const ac = new AbortController();
  const on = (el, ev, fn, o) => el.addEventListener(ev, fn, { signal: ac.signal, ...o });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let theme = opts.theme;
  let disposed = false;
  const onDispose = [];

  // --- renderer / scene / camera / controls --------------------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(theme.bg), 17, 38);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 8.6, 21.5);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.35, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 7; controls.maxDistance = 27;
  controls.minPolarAngle = 0.3; controls.maxPolarAngle = 1.42;
  controls.rotateSpeed = 0.85; controls.zoomSpeed = 0.8;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.55;

  // --- lights ---------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x1a1b3a, 0.9);
  const key = new THREE.DirectionalLight(0xffffff, 1.15); key.position.set(6, 10, 5);
  const rim = new THREE.DirectionalLight(0x3b6ff5, 0.55); rim.position.set(-7, 4, -7);
  const glow = new THREE.PointLight(0xd9f245, 26, 18, 2); glow.position.set(0, 2.7, -3.6);
  scene.add(hemi, key, rim, glow);

  const root = new THREE.Group(); scene.add(root);
  const bandColor = (b, t) => [t.green, t.orange, t.muted, t.red][b];

  // --- stage: podium, polar grid, edge ring ---------------------------------
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.4, 0.16, 72),
    new THREE.MeshStandardMaterial({ color: theme.surface, roughness: 0.9, metalness: 0.05 }));
  podium.position.y = -0.08; root.add(podium);
  const makeGrid = (t) => {
    const g = new THREE.PolarGridHelper(8.2, 16, 6, 96, new THREE.Color(t.line), new THREE.Color(t.line));
    g.position.y = 0.002; g.material.transparent = true; g.material.opacity = 0.5; g.material.depthWrite = false;
    return g;
  };
  let grid = makeGrid(theme); root.add(grid);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.018, 8, 128),
    new THREE.MeshBasicMaterial({ color: theme.line, transparent: true, opacity: 0.9 }));
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.004; root.add(edge);

  // --- month columns (one rounded bar per month, height = attendance %) ------
  const months = data.months || [];
  const barGeo = new THREE.RoundedBoxGeometry(0.74, 1, 0.74, 3, 0.06);
  const barMeshes = [], labelTiles = [];
  months.forEach((m, i) => {
    const band = bandOf(m.pct);
    const col = new THREE.Color(bandColor(band, theme));
    const bar = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.18, emissive: col, emissiveIntensity: 0.16 }));
    const h = m.pct == null ? 0.22 : 0.28 + (m.pct / 100) * 3.05;
    const x = (i - (months.length - 1) / 2) * 1.12;
    bar.position.set(x, reduce ? h / 2 : 0.01, 0);
    bar.scale.y = reduce ? h : 0.02;
    bar.userData = { kind: 'month', i, h, m };
    root.add(bar); barMeshes.push(bar);
    const { texture, redraw } = makeLabel(m.short, m.pct == null ? 'no data' : Math.round(m.pct) + '%', theme);
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.5), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
    tile.rotation.x = -Math.PI / 2; tile.position.set(x, 0.012, 1.02);
    tile.userData = { redraw };
    root.add(tile); labelTiles.push(tile);
  });

  // --- school crystal at the back -------------------------------------------
  const crystal = new THREE.Group();
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), new THREE.MeshBasicMaterial({ color: theme.lime, wireframe: true, transparent: true, opacity: 0.75 }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshStandardMaterial({ color: theme.navy, emissive: theme.blue, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.5 }));
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.014, 8, 96), new THREE.MeshBasicMaterial({ color: theme.lime, transparent: true, opacity: 0.4 }));
  ring1.rotation.x = Math.PI / 2.3;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.01, 8, 96), new THREE.MeshBasicMaterial({ color: theme.blue, transparent: true, opacity: 0.35 }));
  ring2.rotation.x = Math.PI / 1.7; ring2.rotation.y = 0.6;
  crystal.add(wire, core, ring1, ring2);
  crystal.position.set(0, 2.7, -3.6);
  root.add(crystal);

  // --- teacher orbit: one instanced sphere per teacher -----------------------
  const staff = (data.staff || []).slice(0, 220);
  const staffGroup = new THREE.Group(); root.add(staffGroup);
  let staffMesh = null;
  if (staff.length) {
    staffMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 }), staff.length);
    const dummy0 = new THREE.Object3D();
    staff.forEach((s, i) => {
      const ring = i % 3, r = 4.8 + ring * 1.3, a = i * 2.399963 + ring * 0.9;
      const y = s.pct == null ? 0.28 : 0.4 + (s.pct / 100) * 2.3;
      s._pos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      s._band = bandOf(s.pct);
      dummy0.position.copy(s._pos); dummy0.scale.setScalar(reduce ? 1 : 0.001); dummy0.updateMatrix();
      staffMesh.setMatrixAt(i, dummy0.matrix);
      staffMesh.setColorAt(i, new THREE.Color(bandColor(s._band, theme)));
    });
    staffMesh.instanceMatrix.needsUpdate = true;
    if (staffMesh.instanceColor) staffMesh.instanceColor.needsUpdate = true;
    staffMesh.userData = { kind: 'staff' };
    staffGroup.add(staffMesh);
  }

  // --- drifting dust particles -----------------------------------------------
  const P = 240, ppos = new Float32Array(P * 3);
  for (let i = 0; i < P; i++) { ppos[i * 3] = (Math.random() * 2 - 1) * 10; ppos[i * 3 + 1] = Math.random() * 7.5; ppos[i * 3 + 2] = (Math.random() * 2 - 1) * 7; }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const particles = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: theme.lime, size: 0.05, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(particles);

  // --- camera views / fly-to --------------------------------------------------
  const VIEWS = {
    overview: { p: new THREE.Vector3(0, 8.4, 15.6), t: new THREE.Vector3(0, 1.35, 0) },
    top: { p: new THREE.Vector3(0.01, 20.5, 0.01), t: new THREE.Vector3(0, 0, 0) },
    front: { p: new THREE.Vector3(0, 2.8, 18), t: new THREE.Vector3(0, 1.6, 0) },
  };
  let flying = null;
  const flyTo = (v) => { flying = { p0: camera.position.clone(), p1: VIEWS[v].p.clone(), t0: controls.target.clone(), t1: VIEWS[v].t.clone(), k: 0 }; };

  // --- tooltip + screen-reader live region -------------------------------------
  const tip = document.createElement('div'); tip.className = 'c3d-tip'; tip.hidden = true; container.appendChild(tip);
  const live = document.createElement('div'); live.className = 'c3d-live'; live.setAttribute('aria-live', 'polite'); container.appendChild(live);

  // --- picking ------------------------------------------------------------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pointer = { inside: false, down: false, downX: 0, downY: 0, cx: 0, cy: 0 };
  const pickables = staffMesh ? [...barMeshes, staffMesh] : barMeshes;
  let hovered = null; // {kind, index}
  const hoverKey = (h) => (h ? h.kind + ':' + h.index : '');

  const monthTip = (m) => `<b>${esc(m.label)}</b>${m.closed ? ' <span class="c3d-lock">closed</span>' : ''}
    <span class="c3d-big">${m.pct == null ? 'No data yet' : m.pct.toFixed(1) + '%'}</span>
    ${m.pct != null ? `<span class="muted">${m.n} teachers · ${m.school_days} school days</span><span class="muted">L ${m.L} · BL ${m.BL} · HD ${m.HD} · AA ${m.AA}</span>` : ''}
    <span class="c3d-go">Open report →</span>`;
  const staffTip = (s) => `<b>${esc(s.name)}</b><br><span class="muted">${esc(s.designation || 'Staff')}</span>
    <span class="c3d-big">${s.pct == null ? 'No data yet' : s.pct.toFixed(1) + '%'}</span>
    ${s.pct != null ? `<span class="muted">${Math.round(s.act)} / ${s.days} days present</span>` : ''}
    <span class="c3d-go">Open profile →</span>`;

  function setHover(h) {
    if (hoverKey(h) === hoverKey(hovered)) return;
    // clear previous
    if (hovered) {
      if (hovered.kind === 'month') { const b = barMeshes[hovered.index]; b.material.emissiveIntensity = 0.16; b.scale.x = b.scale.z = 1; }
      else if (staffMesh) { setStaffScale(hovered.index, 1); }
    }
    hovered = h;
    if (h) {
      if (h.kind === 'month') { const b = barMeshes[h.index]; b.material.emissiveIntensity = 0.6; b.scale.x = b.scale.z = 1.08; tip.innerHTML = monthTip(b.userData.m); }
      else if (staffMesh) { setStaffScale(h.index, 2.1); tip.innerHTML = staffTip(staff[h.index]); }
      tip.hidden = false;
      canvas.style.cursor = 'pointer';
      const m = h.kind === 'month' ? months[h.index] : null, s = h.kind === 'staff' ? staff[h.index] : null;
      live.textContent = m ? `${m.label} attendance ${m.pct == null ? 'no data' : m.pct.toFixed(1) + '%'}` : s ? `${s.name}, ${s.designation || 'staff'}, yearly attendance ${s.pct == null ? 'no data' : s.pct.toFixed(1) + '%'}` : '';
    } else {
      tip.hidden = true; canvas.style.cursor = ''; live.textContent = '';
    }
  }

  const dummy = new THREE.Object3D();
  function setStaffScale(i, s) {
    dummy.position.copy(staff[i]._pos); dummy.scale.setScalar(s); dummy.updateMatrix();
    staffMesh.setMatrixAt(i, dummy.matrix); staffMesh.instanceMatrix.needsUpdate = true;
  }

  function activate(h) {
    if (h.kind === 'month') opts.onMonth?.(months[h.index].key);
    else if (h.kind === 'staff') opts.onStaff?.(staff[h.index].id);
  }

  on(canvas, 'pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.cx = e.clientX; pointer.cy = e.clientY;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointer.inside = true;
  });
  on(canvas, 'pointerleave', () => { pointer.inside = false; setHover(null); });
  on(canvas, 'pointerdown', (e) => { pointer.down = true; pointer.downX = e.clientX; pointer.downY = e.clientY; });
  on(canvas, 'pointerup', (e) => {
    if (!pointer.down) return; pointer.down = false;
    if (Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 7) return; // it was a drag
    if (hovered) activate(hovered);
  });

  // keyboard orbit when the canvas is focused
  on(canvas, 'keydown', (e) => {
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    let used = true;
    if (e.key === 'ArrowLeft') sph.theta -= 0.15;
    else if (e.key === 'ArrowRight') sph.theta += 0.15;
    else if (e.key === 'ArrowUp') sph.phi = Math.max(controls.minPolarAngle, sph.phi - 0.1);
    else if (e.key === 'ArrowDown') sph.phi = Math.min(controls.maxPolarAngle, sph.phi + 0.1);
    else if (e.key === '+' || e.key === '=') sph.radius = Math.max(controls.minDistance, sph.radius * 0.9);
    else if (e.key === '-') sph.radius = Math.min(controls.maxDistance, sph.radius * 1.1);
    else if (e.key.toLowerCase() === 'r') flyTo('overview');
    else used = false;
    if (used) { e.preventDefault(); camera.position.copy(new THREE.Vector3().setFromSpherical(sph).add(controls.target)); controls.update(); }
  });

  // spin: pause while the user drags, resume shortly after
  let spinOn = !reduce, userHold = false, resumeAt = 0;
  controls.addEventListener('start', () => { userHold = true; controls.autoRotate = false; }, { signal: ac.signal });
  controls.addEventListener('end', () => { resumeAt = clock.elapsedTime + 4; }, { signal: ac.signal });

  // --- theme -------------------------------------------------------------------
  function setTheme(t2) {
    theme = t2;
    scene.fog.color.set(t2.bg);
    podium.material.color.set(t2.surface);
    edge.material.color.set(t2.line);
    particles.material.color.set(t2.lime);
    hemi.groundColor.set(t2.navy);
    root.remove(grid); grid.geometry.dispose(); grid.material.dispose();
    grid = makeGrid(t2); root.add(grid);
    labelTiles.forEach((tl) => tl.userData.redraw(t2));
    barMeshes.forEach((b) => { const col = new THREE.Color(bandColor(bandOf(b.userData.m.pct), t2)); b.material.color.copy(col); b.material.emissive.copy(col); });
    if (staffMesh) {
      staff.forEach((s, i) => { if (s._band === BAND_NONE) staffMesh.setColorAt(i, new THREE.Color(t2.muted)); });
      if (staffMesh.instanceColor) staffMesh.instanceColor.needsUpdate = true;
    }
  }
  function setSpin(b) { spinOn = b && !reduce; controls.autoRotate = spinOn && !userHold; return spinOn; }

  // --- resize -------------------------------------------------------------------
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  // --- animation loop --------------------------------------------------------------
  const clock = new THREE.Clock();
  let raf = 0;
  function tick() {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    if (!canvas.isConnected) return dispose(); // SPA navigated away
    const delta = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // intro: bars grow, teachers pop in, camera settles (skipped for reduced motion)
    const p = clamp01(t / 1.15);
    if (!reduce) {
      barMeshes.forEach((b, i) => {
        const k = easeBack(clamp01(p * 1.5 - i * 0.05));
        b.scale.y = Math.max(0.02, b.userData.h * k);
        b.position.y = b.scale.y / 2;
      });
      if (staffMesh) {
        const done = p >= 1, hovIdx = hovered?.kind === 'staff' ? hovered.index : -1;
        staff.forEach((s, i) => {
          if (i === hovIdx) return; // hovered teacher keeps its highlight scale
          const k = done ? 1 : easeOut(clamp01(p * 1.3 - 0.2 - i * 0.004));
          dummy.position.copy(s._pos); dummy.scale.setScalar(Math.max(0.001, k)); dummy.updateMatrix();
          staffMesh.setMatrixAt(i, dummy.matrix);
        });
        staffMesh.instanceMatrix.needsUpdate = true;
      }
    }

    crystal.rotation.y += 0.3 * delta;
    wire.rotation.x += 0.12 * delta;
    ring1.rotation.z += 0.15 * delta;
    ring2.rotation.z -= 0.12 * delta;
    glow.intensity = reduce ? 26 : 26 + Math.sin(t * 1.5) * 5;
    if (!reduce) staffGroup.rotation.y += 0.05 * delta;
    if (!reduce) {
      const arr = pgeo.attributes.position.array;
      for (let i = 0; i < P; i++) { arr[i * 3 + 1] += delta * 0.14; if (arr[i * 3 + 1] > 7.5) arr[i * 3 + 1] = 0; }
      pgeo.attributes.position.needsUpdate = true;
    }

    if (flying) {
      flying.k += delta / 0.9;
      const k = easeInOut(clamp01(flying.k));
      camera.position.lerpVectors(flying.p0, flying.p1, k);
      controls.target.lerpVectors(flying.t0, flying.t1, k);
      if (flying.k >= 1) flying = null;
    }
    if (resumeAt && t > resumeAt) { userHold = false; resumeAt = 0; controls.autoRotate = spinOn; }

    // hover pick (once per frame, throttled by nature of the loop)
    if (pointer.inside) {
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(pickables, false);
      let h = null;
      if (hits.length) {
        const o = hits[0].object;
        if (o === staffMesh) h = { kind: 'staff', index: hits[0].instanceId };
        else h = { kind: 'month', index: o.userData.i };
      }
      setHover(h);
      if (hovered) { // keep tooltip under the pointer, flipped near edges
        const cr = container.getBoundingClientRect();
        let x = pointer.cx - cr.left + 14, y = pointer.cy - cr.top + 14;
        tip.style.left = '0px'; tip.style.top = '0px'; tip.hidden = false;
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        if (x + tw > cr.width - 8) x = pointer.cx - cr.left - tw - 12;
        if (y + th > cr.height - 8) y = pointer.cy - cr.top - th - 12;
        tip.style.transform = `translate(${x}px, ${y}px)`;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  // --- dispose ----------------------------------------------------------------------
  function dispose() {
    if (disposed) return; disposed = true;
    cancelAnimationFrame(raf);
    ac.abort(); ro.disconnect();
    controls.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => { if (mm.map) mm.map.dispose(); mm.dispose(); });
    });
    renderer.dispose();
    tip.remove(); live.remove();
    onDispose.forEach((fn) => { try { fn(); } catch {} });
  }
  const mo = new MutationObserver(() => { if (!canvas.isConnected) dispose(); });
  mo.observe(container, { childList: true });

  tick();
  return { setTheme, setSpin, flyTo: (v) => VIEWS[v] && flyTo(v), dispose, onDispose: (fn) => onDispose.push(fn) };
}
