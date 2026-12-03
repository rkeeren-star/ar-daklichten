import * as THREE from 'three';
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js';
import { PRODUCTS, GLASS, PROFILE_COLORS, WOODS } from './catalog.js';
import { buildSkylight, disposeObject } from './skylight.js';
import { PreviewRoom } from './preview.js';

const $ = (id) => document.getElementById(id);

// ---------- huisstijl ----------
// VITE_THEME=glas123 bouwt de versie in de huisstijl van glas123.nl
const THEME = import.meta.env.VITE_THEME || 'neutraal';
if (THEME === 'glas123') {
  document.documentElement.classList.add('theme-glas123');
  const brand = document.querySelector('.brand');
  const img = new Image();
  img.alt = 'Glas123.nl';
  img.className = 'brand-logo';
  img.src = './brand/logo-glas123.png';
  img.onload = () => {
    brand.querySelector('strong').replaceWith(img);
  };
}
const fmt = (n) => String(n).replace('.', ',');

// ---------- state ----------
const state = {
  productId: PRODUCTS[0].id,
  w: PRODUCTS[0].defaultSize[0],
  d: PRODUCTS[0].defaultSize[1],
  glass: PRODUCTS[0].glass[0],
  profile: 'antraciet',
  wood: 'douglas',
  ceilingHeight: 2.6,
};
const product = () => PRODUCTS.find((p) => p.id === state.productId);
const cfg = () => {
  const p = product();
  return {
    product: p,
    w: state.w,
    d: state.d,
    glass: p.glass.includes(state.glass) ? state.glass : p.glass[0],
    profile: p.profiles && p.profiles.includes(state.profile) ? state.profile : p.profiles?.[0],
    wood: p.woods && p.woods.includes(state.wood) ? state.wood : p.woods?.[0],
  };
};

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.xr.enabled = true;
$('canvasHost').appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 200);
const preview = new PreviewRoom(renderer, camera, renderer.domElement);

// Het paneel bedekt een deel van het scherm: verschuif het beeldmidden naar het vrije deel.
function layout() {
  if (renderer.xr.isPresenting) return;
  const W = innerWidth;
  const H = innerHeight;
  camera.aspect = W / H;
  if (W >= 900) {
    const panel = 400;
    camera.aspect = (W + panel) / H;
    camera.setViewOffset(W + panel, H, panel, 0, W, H);
  } else {
    const sheet = $('sheet').offsetHeight;
    const k = Math.min(sheet, H * 0.6) * 0.7;
    camera.aspect = W / (H + k);
    camera.setViewOffset(W, H + k, 0, k, W, H);
  }
  camera.updateProjectionMatrix();
  renderer.setSize(W, H);
}
addEventListener('resize', layout);

// ---------- UI ----------
function chip(container, label, active, onClick, extra) {
  const b = document.createElement('button');
  b.type = 'button';
  if (extra) b.appendChild(extra);
  b.appendChild(document.createTextNode(label));
  if (active) b.classList.add('active');
  b.addEventListener('click', onClick);
  container.appendChild(b);
}

function renderUI() {
  const p = product();
  const c = cfg();

  const prods = $('products');
  prods.innerHTML = '';
  for (const q of PRODUCTS) {
    chip(prods, q.name, q.id === p.id, () => {
      state.productId = q.id;
      [state.w, state.d] = q.defaultSize;
      update();
    });
  }
  $('productName').textContent = p.name;
  $('productTagline').textContent = p.tagline;
  $('productLink').href = p.url;

  const sizes = $('sizes');
  sizes.innerHTML = '';
  for (const [w, d] of p.sizes) {
    chip(sizes, `${fmt(w)} × ${fmt(d)}`, w === state.w && d === state.d, () => {
      state.w = w;
      state.d = d;
      update();
    });
  }
  const custom = $('custom');
  custom.hidden = !p.custom;
  if (p.custom) {
    const cw = $('customW');
    const cd = $('customD');
    cw.min = p.custom.minW; cw.max = p.custom.maxW; cw.value = state.w;
    cd.min = p.custom.minD; cd.max = p.custom.maxD; cd.value = state.d;
  }

  const glass = $('glass');
  glass.innerHTML = '';
  for (const g of p.glass) chip(glass, GLASS[g].label, g === c.glass, () => { state.glass = g; update(); });

  $('profileGroup').hidden = !p.profiles;
  const prof = $('profiles');
  prof.innerHTML = '';
  for (const id of p.profiles || []) {
    const i = document.createElement('i');
    i.style.background = '#' + PROFILE_COLORS[id].hex.toString(16).padStart(6, '0');
    chip(prof, PROFILE_COLORS[id].label, id === c.profile, () => { state.profile = id; update(); }, i);
  }

  $('woodGroup').hidden = !p.woods || p.woods.length < 2;
  const woods = $('woods');
  woods.innerHTML = '';
  for (const id of p.woods || []) chip(woods, WOODS[id].label, id === c.wood, () => { state.wood = id; update(); });

  // compacte AR-keuzes
  fillSelect($('arProduct'), PRODUCTS.map((q) => [q.id, q.name]), p.id);
  const sizeOpts = p.sizes.map(([w, d]) => [`${w}x${d}`, `${fmt(w)} × ${fmt(d)} cm`]);
  const cur = `${state.w}x${state.d}`;
  if (!sizeOpts.some(([v]) => v === cur)) sizeOpts.unshift([cur, `${fmt(state.w)} × ${fmt(state.d)} cm (op maat)`]);
  fillSelect($('arSize'), sizeOpts, cur);
  fillSelect($('arGlass'), p.glass.map((g) => [g, GLASS[g].label]), c.glass);
}

function fillSelect(sel, options, value) {
  sel.innerHTML = '';
  for (const [v, label] of options) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = label;
    sel.appendChild(o);
  }
  sel.value = value;
}

function clampCustom() {
  const p = product();
  if (!p.custom) return;
  const w = Number($('customW').value);
  const d = Number($('customD').value);
  if (!w || !d) return;
  state.w = THREE.MathUtils.clamp(Math.round(w), p.custom.minW, p.custom.maxW);
  state.d = THREE.MathUtils.clamp(Math.round(d), p.custom.minD, p.custom.maxD);
  update();
}
$('customW').addEventListener('change', clampCustom);
$('customD').addEventListener('change', clampCustom);

$('arProduct').addEventListener('change', (e) => {
  const q = PRODUCTS.find((x) => x.id === e.target.value);
  state.productId = q.id;
  [state.w, state.d] = q.defaultSize;
  update();
});
$('arSize').addEventListener('change', (e) => {
  const [w, d] = e.target.value.split('x').map(Number);
  state.w = w;
  state.d = d;
  update();
});
$('arGlass').addEventListener('change', (e) => { state.glass = e.target.value; update(); });

// ---------- van kijken naar kopen ----------
function summaryRows() {
  const c = cfg();
  const p = c.product;
  const rows = [
    ['Product', p.name],
    ['Maat (gatmaat)', `${fmt(state.w)} × ${fmt(state.d)} cm`],
    ['Glas', GLASS[c.glass].label],
  ];
  if (c.profile) rows.push(['Profielkleur', PROFILE_COLORS[c.profile].label]);
  if (p.woods) rows.push(['Hout', WOODS[c.wood].label]);
  rows.push(['Plafondhoogte', fmt(state.ceilingHeight.toFixed(2)) + ' m']);
  return rows;
}

function fillDl(dl, rows) {
  dl.innerHTML = '';
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  }
}

function orderUrl() {
  const c = cfg();
  const u = new URL(c.product.url);
  u.searchParams.set('breedte', state.w);
  u.searchParams.set('diepte', state.d);
  u.searchParams.set('glas', c.glass);
  if (c.profile) u.searchParams.set('profiel', c.profile);
  if (c.product.woods) u.searchParams.set('hout', c.wood);
  u.searchParams.set('utm_source', 'ar-app');
  u.searchParams.set('utm_medium', 'configurator');
  return u.toString();
}

function renderSummary() {
  fillDl($('summaryList'), summaryRows());
  $('orderLink').href = orderUrl();
}

function openQuote() {
  fillDl($('quoteSummary'), summaryRows());
  $('quoteFormView').hidden = false;
  $('quoteDoneView').hidden = true;
  $('quoteError').hidden = true;
  $('quoteModal').hidden = false;
}
$('quoteButton').addEventListener('click', openQuote);
$('quoteClose').addEventListener('click', () => { $('quoteModal').hidden = true; });
$('quoteDone').addEventListener('click', () => { $('quoteModal').hidden = true; });
$('quoteModal').addEventListener('click', (e) => { if (e.target === $('quoteModal')) $('quoteModal').hidden = true; });
$('quoteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const naam = String(f.get('naam') || '').trim();
  const email = String(f.get('email') || '').trim();
  const postcode = String(f.get('postcode') || '').trim();
  const err = $('quoteError');
  if (!naam || !postcode || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    err.textContent = 'Vul je naam, een geldig e-mailadres en je postcode in.';
    err.hidden = false;
    return;
  }
  // Hier komt later de koppeling met glas123 (e-mail, CRM of webshop-API).
  const aanvraag = { ...Object.fromEntries(f.entries()), configuratie: Object.fromEntries(summaryRows()), bron: 'ar-app' };
  console.info('Offerteaanvraag (demo, niet verstuurd):', aanvraag);
  $('quoteDoneText').textContent = `${naam.split(' ')[0]}, we hebben je aanvraag voor de ${cfg().product.name} (${fmt(state.w)} × ${fmt(state.d)} cm) ontvangen. Je hoort snel van ons.`;
  $('quoteFormView').hidden = true;
  $('quoteDoneView').hidden = false;
  e.target.reset();
});

function update() {
  renderUI();
  renderSummary();
  preview.setSkylight(cfg());
  if (ar.session) ar.rebuild();
}

// ---------- AR (WebXR, Android/Chrome) ----------
const ar = {
  session: null,
  hitSource: null,
  refSpace: null,
  scene: new THREE.Scene(),
  anchor: new THREE.Group(), // pose van het daklicht
  model: null,
  reticle: null,
  guide: null,
  placed: false,
  yaw: 0,
  kind: null, // 'ceiling' | 'floor' | 'wall'
  floorPoint: null,

  init() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f80, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 0.8);
    dl.position.set(0.5, -1, 0.3);
    this.scene.add(dl);
    this.scene.add(this.anchor);
    this.anchor.visible = false;
    this.anchor.matrixAutoUpdate = false;

    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.12, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.9 })
    );
    this.reticle.renderOrder = 20;
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    const gGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
    this.guide = new THREE.Line(gGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.06, gapSize: 0.04, depthTest: false }));
    this.guide.renderOrder = 20;
    this.guide.visible = false;
    this.scene.add(this.guide);
  },

  rebuild() {
    if (this.model) {
      this.anchor.remove(this.model);
      disposeObject(this.model);
    }
    this.model = buildSkylight(cfg(), { mode: 'ar' });
    this.anchor.add(this.model);
  },

  async start() {
    const overlay = $('arOverlay');
    overlay.hidden = false;
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['dom-overlay', 'local-floor'],
        domOverlay: { root: overlay },
      });
    } catch (e) {
      overlay.hidden = true;
      alert('AR kon niet worden gestart: ' + e.message);
      return;
    }
    this.session = session;
    this.placed = false;
    this.yaw = 0;
    $('arPlace').textContent = 'Plaats hier';
    setStatus('Beweeg je telefoon langzaam en richt op het plafond waar het daklicht moet komen.');
    document.body.classList.add('ar-active');
    $('app').style.visibility = 'hidden';

    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    this.refSpace = renderer.xr.getReferenceSpace();
    const viewer = await session.requestReferenceSpace('viewer');
    this.hitSource = await session.requestHitTestSource({ space: viewer });
    this.rebuild();

    session.addEventListener('select', () => {
      if (!this.placed && this.kind) this.togglePlace();
    });
    session.addEventListener('end', () => this.onEnd());
  },

  onEnd() {
    this.hitSource = null;
    this.session = null;
    this.anchor.visible = false;
    this.reticle.visible = false;
    this.guide.visible = false;
    $('arOverlay').hidden = true;
    $('app').style.visibility = '';
    document.body.classList.remove('ar-active');
    layout();
  },

  togglePlace() {
    this.placed = !this.placed;
    $('arPlace').textContent = this.placed ? 'Verplaats' : 'Plaats hier';
    if (this.placed) {
      this.reticle.visible = false;
      setStatus(this.kind === 'floor'
        ? 'Geplaatst. Stel de plafondhoogte in zodat het daklicht precies in je plafond valt.'
        : 'Geplaatst. Kijk omhoog en loop eronder door. Draai met ⟲ ⟳.');
    }
  },

  _m: new THREE.Matrix4(),
  _pos: new THREE.Vector3(),
  _n: new THREE.Vector3(),
  _up: new THREE.Vector3(),
  _fwd: new THREE.Vector3(),
  _x: new THREE.Vector3(),
  _q: new THREE.Quaternion(),

  // Pose van het daklicht berekenen uit positie + "omhoog" (het dak in) + kijkrichting
  setAnchorPose(pos, up) {
    const xrCam = renderer.xr.getCamera();
    xrCam.getWorldDirection(this._fwd);
    // vooruit = kijkrichting geprojecteerd op het vlak loodrecht op "up"
    this._fwd.addScaledVector(up, -this._fwd.dot(up));
    if (this._fwd.lengthSq() < 1e-4) this._fwd.set(0, 0, -1).addScaledVector(up, -up.z);
    this._fwd.normalize();
    this._x.crossVectors(up, this._fwd).normalize();
    const z = new THREE.Vector3().crossVectors(this._x, up).normalize();
    this._m.makeBasis(this._x, up, z);
    this._q.setFromAxisAngle(up, this.yaw);
    this._m.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(this._q));
    this._m.setPosition(pos);
    this.anchor.matrix.copy(this._m);
    this.anchor.matrixWorldNeedsUpdate = true;
    this.anchor.visible = true;
  },

  frame(frame) {
    if (!this.hitSource) return;
    if (this.placed) {
      if (this.kind === 'floor' && this.floorPoint) {
        // hoogte live aanpassen
        const pos = this.floorPoint.clone();
        pos.y += state.ceilingHeight;
        this._m.copy(this.anchor.matrix).setPosition(pos);
        this.anchor.matrix.copy(this._m);
        this.anchor.matrixWorldNeedsUpdate = true;
      }
      return;
    }
    const hits = frame.getHitTestResults(this.hitSource);
    if (!hits.length) {
      this.reticle.visible = false;
      this.guide.visible = false;
      if (!this.kind) setStatus('Zoeken naar een oppervlak… Beweeg je telefoon langzaam heen en weer.');
      return;
    }
    const pose = hits[0].getPose(this.refSpace);
    this._m.fromArray(pose.transform.matrix);
    this._pos.setFromMatrixPosition(this._m);
    this._n.set(0, 1, 0).transformDirection(this._m); // normaal van het gevonden vlak

    this.reticle.matrix.copy(this._m);
    this.reticle.visible = true;

    let kind;
    if (this._n.y < -0.6) kind = 'ceiling';
    else if (this._n.y > 0.6) kind = 'floor';
    else kind = 'wall';
    this.kind = kind;

    $('arHeightRow').hidden = kind !== 'floor';

    if (kind === 'floor') {
      this.floorPoint = this._pos.clone();
      const top = this._pos.clone();
      top.y += state.ceilingHeight;
      this._up.set(0, 1, 0);
      this.setAnchorPose(top, this._up);
      this.guide.position.copy(this._pos);
      this.guide.scale.set(1, state.ceilingHeight, 1);
      this.guide.computeLineDistances();
      this.guide.visible = true;
      setStatus(`Vloer gevonden. Het daklicht komt ${fmt(state.ceilingHeight.toFixed(2))} m hierboven. Tik op "Plaats hier".`);
    } else {
      this.floorPoint = null;
      this.guide.visible = false;
      this._up.copy(this._n).negate();
      this.setAnchorPose(this._pos, this._up);
      setStatus(kind === 'ceiling'
        ? 'Plafond gevonden. Tik op "Plaats hier" om het daklicht vast te zetten.'
        : 'Schuin vlak of wand gevonden. Tik op "Plaats hier" om vast te zetten.');
    }
  },
};
ar.init();

function setStatus(t) {
  const el = $('arStatus');
  if (el.textContent !== t) el.textContent = t;
}

// UI in de overlay mag geen "select" (plaatsing) triggeren
for (const el of document.querySelectorAll('#arOverlay .ar-bottom, #arOverlay .ar-top')) {
  el.addEventListener('beforexrselect', (e) => e.preventDefault());
}
$('arClose').addEventListener('click', () => ar.session && ar.session.end());
$('arQuote').addEventListener('click', async () => {
  if (ar.session) await ar.session.end();
  openQuote();
});
$('arPlace').addEventListener('click', () => ar.togglePlace());
$('arRotL').addEventListener('click', () => rotate(Math.PI / 12));
$('arRotR').addEventListener('click', () => rotate(-Math.PI / 12));
function setCeiling(h, { rebuildPreview = true } = {}) {
  h = THREE.MathUtils.clamp(Math.round(h * 20) / 20, 2.0, 4.0);
  state.ceilingHeight = h;
  const txt = fmt(h.toFixed(2)) + ' m';
  $('arHeightVal').textContent = txt;
  $('ceilVal').textContent = txt;
  $('arHeight').value = h;
  $('ceilH').value = h;
  for (const el of document.querySelectorAll('.ceil-text')) el.textContent = txt;
  {
    const note = $('arNote');
    if (note.dataset.ql) note.textContent = `Richt je camera bij het starten eerst op de vloer. Het daklicht verschijnt dan op ${txt} hoogte.`;
  }
  renderSummary();
  if (rebuildPreview && preview.ceilingHeight !== h) {
    preview.ceilingHeight = h;
    preview.roomGroup.clear();
    preview.setSkylight(cfg());
  }
}
$('arHeight').addEventListener('input', (e) => setCeiling(Number(e.target.value), { rebuildPreview: false }));
$('ceilH').addEventListener('input', (e) => setCeiling(Number(e.target.value)));
$('ceilDown').addEventListener('click', () => setCeiling(state.ceilingHeight - 0.05));
$('ceilUp').addEventListener('click', () => setCeiling(state.ceilingHeight + 0.05));

function rotate(delta) {
  ar.yaw += delta;
  if (ar.placed) {
    // draai om de eigen "omhoog"-as
    const m = ar.anchor.matrix;
    const pos = new THREE.Vector3().setFromMatrixPosition(m);
    const up = new THREE.Vector3().setFromMatrixColumn(m, 1).normalize();
    const r = new THREE.Matrix4().makeRotationAxis(up, delta);
    m.setPosition(0, 0, 0).premultiply(r).setPosition(pos);
    ar.anchor.matrixWorldNeedsUpdate = true;
  }
}

// ---------- iPhone: AR Quick Look ----------
const isQuickLook = (() => {
  const a = document.createElement('a');
  return a.relList && a.relList.supports && a.relList.supports('ar');
})();

async function exportUsdz() {
  const model = buildSkylight(cfg(), { mode: 'usdz', floorOffset: state.ceilingHeight });
  model.updateMatrixWorld(true);
  const data = await new USDZExporter().parseAsync(model, {
    quickLookCompatible: true,
    ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } },
  });
  disposeObject(model);
  return data;
}

async function openQuickLook() {
  const btn = $('arButton');
  btn.disabled = true;
  btn.textContent = 'AR-model maken…';
  try {
    const data = await exportUsdz();
    const url = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
    const a = document.createElement('a');
    a.rel = 'ar';
    a.href = url + '#allowsContentScaling=0';
    a.appendChild(document.createElement('img'));
    a.click();
  } catch (e) {
    alert('Kon het AR-model niet maken: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Bekijk bij jou thuis (AR)';
  }
}

// ---------- start ----------
async function setupArButton() {
  const btn = $('arButton');
  const note = $('arNote');
  let webxr = false;
  if (navigator.xr) {
    try { webxr = await navigator.xr.isSessionSupported('immersive-ar'); } catch { webxr = false; }
  }
  if (webxr) {
    note.textContent = 'Richt je camera op het plafond. Lukt dat niet, richt dan op de vloer recht onder de plek.';
    btn.onclick = () => ar.start();
  } else if (isQuickLook) {
    note.dataset.ql = '1';
    note.textContent = `Richt je camera bij het starten eerst op de vloer. Het daklicht verschijnt dan op ${fmt(state.ceilingHeight.toFixed(2))} m hoogte.`;
    btn.onclick = () => { $('qlTip').hidden = false; };
    $('qlCancel').onclick = () => { $('qlTip').hidden = true; };
    $('qlGo').onclick = () => { $('qlTip').hidden = true; openQuickLook(); };
  } else {
    btn.disabled = true;
    note.textContent = 'AR werkt op een telefoon: Chrome op Android of Safari op iPhone. Hierboven zie je een 3D-voorbeeld.';
  }
}

update();
layout();
setupArButton();

renderer.setAnimationLoop((t, frame) => {
  if (renderer.xr.isPresenting) {
    if (frame) ar.frame(frame);
    renderer.render(ar.scene, camera);
  } else {
    preview.update();
    renderer.render(preview.scene, camera);
  }
});

// voor debuggen
window.__daklicht = { state, update, preview, THREE, exportUsdz, buildSkylight, cfg };
