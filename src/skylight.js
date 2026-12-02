import * as THREE from 'three';
import { PROFILE_COLORS, WOODS } from './catalog.js';

// Lokaal assenstelsel van een daklicht:
//   oorsprong = midden van de opening in het plafond
//   +Y        = omhoog, het dak in
//   X / Z     = breedte / diepte van de opening
// Alles in meters.

const PLASTER = 0xf3f1ec;
const SHAFT_PLASTER = 0.30; // gestukte dagkant (dakconstructie)
const WOOD_BAND = 0.14; // houten kozijn / opstand bij lichtstraten
const FLAT_UPSTAND = 0.45; // opstand bij platdakraam (gestukt)

const texCache = new Map();

function woodTexture(woodId) {
  const key = 'wood:' + woodId;
  if (texCache.has(key)) return texCache.get(key);
  const wood = WOODS[woodId];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = wood.base;
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const y = rnd() * 256;
    g.strokeStyle = wood.grain;
    g.globalAlpha = 0.08 + rnd() * 0.22;
    g.lineWidth = 0.5 + rnd() * 2.5;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x / 40 + i) * 3 * rnd());
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}

function skyTexture() {
  if (texCache.has('sky')) return texCache.get('sky');
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  // bovenste helft = hemel (zenit bovenaan, horizon in het midden)
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2f6fc4');
  grad.addColorStop(0.55, '#5f9be0');
  grad.addColorStop(1, '#cfe4f5');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 34; i++) {
    const cx = rnd() * 1024;
    const cy = 30 + rnd() * 420;
    const r = 30 + rnd() * 70;
    for (let k = 0; k < 6; k++) {
      const x = cx + (rnd() - 0.5) * r * 1.6;
      const y = cy + (rnd() - 0.5) * r * 0.5;
      const rr = r * (0.4 + rnd() * 0.6);
      const rg = g.createRadialGradient(x, y, 0, x, y, rr);
      rg.addColorStop(0, 'rgba(255,255,255,0.85)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(x, y, rr * 1.6, rr, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('sky', t);
  return t;
}

function glassMaterial(type, usdz) {
  const side = usdz ? THREE.FrontSide : THREE.DoubleSide;
  if (type === 'mat') {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff, transparent: true, opacity: 0.9, roughness: 0.9,
      emissive: 0xf4f6f8, emissiveIntensity: 0.55, side, depthWrite: false,
    });
  }
  if (type === 'zonwerend') {
    return new THREE.MeshStandardMaterial({
      color: 0x5d7684, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.4,
      side, depthWrite: false,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xd8ecf4, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1,
    side, depthWrite: false,
  });
}

// Wand van de schacht, met de zichtbare kant naar binnen gericht.
function shaftWalls(w, d, y0, h, material) {
  const g = new THREE.Group();
  const mk = (width, rotY, x, z) => {
    const geo = new THREE.PlaneGeometry(width, h);
    const m = new THREE.Mesh(geo, material);
    m.rotation.y = rotY;
    m.position.set(x, y0 + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  mk(w, 0, 0, -d / 2);
  mk(w, Math.PI, 0, d / 2);
  mk(d, Math.PI / 2, -w / 2, 0);
  mk(d, -Math.PI / 2, w / 2, 0);
  return g;
}

function rectRing(outerW, outerD, innerW, innerD) {
  const s = new THREE.Shape();
  s.moveTo(-outerW / 2, -outerD / 2);
  s.lineTo(outerW / 2, -outerD / 2);
  s.lineTo(outerW / 2, outerD / 2);
  s.lineTo(-outerW / 2, outerD / 2);
  s.closePath();
  const h = new THREE.Path();
  h.moveTo(-innerW / 2, -innerD / 2);
  h.lineTo(-innerW / 2, innerD / 2);
  h.lineTo(innerW / 2, innerD / 2);
  h.lineTo(innerW / 2, -innerD / 2);
  h.closePath();
  s.holes.push(h);
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(Math.PI / 2); // normaal wijst naar beneden (naar de kijker)
  return geo;
}

// Glasvlakken van de kap, als lijst van polygonen (Vector3), basis op hoogte b.
function roofPolygons(shape, w, d, b, pitchDeg) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const t = Math.tan((pitchDeg * Math.PI) / 180);
  if (shape === 'flat') {
    return { polys: [[V(-w / 2, b, -d / 2), V(w / 2, b, -d / 2), V(w / 2, b, d / 2), V(-w / 2, b, d / 2)]], rafters: [], top: b };
  }
  if (shape === 'lessenaar') {
    const y1 = b + d * t;
    const polys = [
      [V(-w / 2, b, -d / 2), V(w / 2, b, -d / 2), V(w / 2, y1, d / 2), V(-w / 2, y1, d / 2)],
      [V(-w / 2, b, -d / 2), V(-w / 2, b, d / 2), V(-w / 2, y1, d / 2)],
      [V(w / 2, b, -d / 2), V(w / 2, b, d / 2), V(w / 2, y1, d / 2)],
      [V(-w / 2, b, d / 2), V(w / 2, b, d / 2), V(w / 2, y1, d / 2), V(-w / 2, y1, d / 2)],
    ];
    const rafters = [];
    const n = Math.max(1, Math.round(w / 0.9));
    for (let i = 1; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      rafters.push([V(x, b, -d / 2), V(x, y1, d / 2)]);
    }
    return { polys, rafters, top: y1 };
  }
  // zadel en schild: nok langs de lange as. We rekenen in (L, S) en draaien zo nodig.
  const swap = d > w;
  const L = swap ? d : w;
  const S = swap ? w : d;
  const h = (S / 2) * t;
  const r = shape === 'schild' ? Math.max(0, (L - S) / 2) : L / 2;
  const P = (x, y, z) => (swap ? V(z, y, x) : V(x, y, z));
  const polys = [
    [P(-L / 2, b, -S / 2), P(L / 2, b, -S / 2), P(r, b + h, 0), P(-r, b + h, 0)],
    [P(-L / 2, b, S / 2), P(-r, b + h, 0), P(r, b + h, 0), P(L / 2, b, S / 2)],
    [P(-L / 2, b, -S / 2), P(-r, b + h, 0), P(-L / 2, b, S / 2)],
    [P(L / 2, b, -S / 2), P(r, b + h, 0), P(L / 2, b, S / 2)],
  ];
  const rafters = [];
  if (r > 0.05) {
    rafters.push([P(-r, b + h, 0), P(r, b + h, 0)]); // nok
    const n = Math.max(1, Math.round((2 * r) / 0.9));
    for (let i = 1; i < n; i++) {
      const x = -r + (2 * r * i) / n;
      rafters.push([P(x, b, -S / 2), P(x, b + h, 0)]);
      rafters.push([P(x, b, S / 2), P(x, b + h, 0)]);
    }
  }
  return { polys, rafters, top: b + h };
}

function polysToGeometry(polys, inside) {
  const pos = [];
  const tmp = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const poly of polys) {
    for (let i = 1; i < poly.length - 1; i++) {
      let a = poly[0], b2 = poly[i], c = poly[i + 1];
      n.subVectors(b2, a).cross(tmp.subVectors(c, a));
      if (n.lengthSq() < 1e-10) continue;
      const centroid = new THREE.Vector3().add(a).add(b2).add(c).multiplyScalar(1 / 3);
      if (n.dot(tmp.subVectors(inside, centroid)) < 0) [b2, c] = [c, b2];
      pos.push(a.x, a.y, a.z, b2.x, b2.y, b2.z, c.x, c.y, c.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function bar(p1, p2, thickness, material) {
  const len = p1.distanceTo(p2);
  const m = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, len + thickness), material);
  m.position.copy(p1).add(p2).multiplyScalar(0.5);
  m.lookAt(p2);
  m.castShadow = true;
  return m;
}

/**
 * Bouwt een daklicht-model.
 * cfg: { product, w, d (cm), glass, profile, wood }
 * opts:
 *   mode: 'ar'      -> onzichtbare "occluder" verbergt alles buiten de opening
 *         'preview' -> occluder is zichtbaar als plafond van de kamer
 *         'usdz'    -> voor iPhone Quick Look: geen occluder, enkelzijdige materialen
 *   ceilingSize: grootte van het plafondvlak (preview) in meters
 *   floorOffset: (usdz) hoogte van het plafond boven de vloer
 */
export function buildSkylight(cfg, opts = {}) {
  const { product } = cfg;
  const mode = opts.mode || 'ar';
  if (mode === 'usdz') return buildQuickLookSkylight(cfg, opts);
  const usdz = false;
  const w = cfg.w / 100;
  const d = cfg.d / 100;

  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  if (usdz) g.position.y = opts.floorOffset ?? 2.6;

  const plaster = new THREE.MeshStandardMaterial({ color: PLASTER, roughness: 0.95 });

  // 1. Plafond rond de opening: occluder (AR) of zichtbaar plafond (preview)
  if (mode !== 'usdz') {
    const size = mode === 'preview' ? opts.ceilingSize || 4.5 : 400;
    const ceilMat = mode === 'preview'
      ? new THREE.MeshStandardMaterial({ color: PLASTER, roughness: 0.95, shadowSide: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ colorWrite: false });
    const ceiling = new THREE.Mesh(rectRing(size, size, w, d), ceilMat);
    ceiling.renderOrder = -10;
    ceiling.castShadow = mode === 'preview';
    ceiling.receiveShadow = mode === 'preview';
    ceiling.name = 'ceiling';
    g.add(ceiling);
  }

  // 2. Afwerkrand (dagkant-hoek) net onder het plafond
  const trim = new THREE.Mesh(rectRing(w + 0.04, d + 0.04, w, d), plaster);
  trim.position.y = -0.004;
  g.add(trim);

  // 3. Schacht en kozijn
  let base;
  let profileMat = null;
  if (product.shape === 'flat') {
    g.add(shaftWalls(w, d, 0, FLAT_UPSTAND, plaster));
    base = FLAT_UPSTAND;
  } else {
    g.add(shaftWalls(w, d, 0, SHAFT_PLASTER, plaster));
    const tex = woodTexture(cfg.wood || product.woods[0]).clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.max(w, d) / 0.6), 1);
    const woodMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    g.add(shaftWalls(w, d, SHAFT_PLASTER, WOOD_BAND, woodMat));
    base = SHAFT_PLASTER + WOOD_BAND;
    profileMat = new THREE.MeshStandardMaterial({
      color: PROFILE_COLORS[cfg.profile || product.profiles[0]].hex, roughness: 0.45, metalness: 0.5,
    });
  }

  // 4. Glas
  const { polys, rafters, top } = roofPolygons(product.shape, w, d, base, product.pitch);
  const inside = new THREE.Vector3(0, base - 1, 0);
  const glass = new THREE.Mesh(polysToGeometry(polys, inside), glassMaterial(cfg.glass, usdz));
  glass.renderOrder = 5;
  g.add(glass);

  if (product.shape === 'flat') {
    // zwart geëmailleerde rand: van binnen zie je ~2,5 cm aan de rand van de opening
    const enamel = new THREE.Mesh(
      rectRing(w, d, Math.max(0.05, w - 0.05), Math.max(0.05, d - 0.05)),
      new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.3 })
    );
    enamel.position.y = base - 0.002;
    g.add(enamel);
  } else {
    const edges = [];
    for (const poly of polys) {
      for (let i = 0; i < poly.length; i++) edges.push([poly[i], poly[(i + 1) % poly.length]]);
    }
    for (const [a, b2] of [...edges, ...rafters]) {
      if (a.distanceTo(b2) < 0.01) continue;
      g.add(bar(a, b2, 0.05, profileMat));
    }
  }

  // 5. Hemel
  if (usdz) {
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.02, d * 1.02).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: skyTexture(), roughness: 1 })
    );
    sky.position.y = top + 0.03;
    g.add(sky);
    // markering op de vloer, zodat Quick Look het model op de vloer zet
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.2, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })
    );
    ring.position.y = 0.002;
    root.add(ring);
  } else {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, toneMapped: false })
    );
    sky.renderOrder = -5;
    sky.name = 'sky';
    g.add(sky);
  }

  root.userData = { w, d, top };
  return root;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map && !texCacheHas(m.map)) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function texCacheHas(t) {
  for (const v of texCache.values()) if (v === t) return true;
  return false;
}

/**
 * Versie voor iPhone Quick Look. Quick Look kan het echte plafond niet "wegsnijden"
 * (geen occlusie), dus alles wat boven het plafond uitsteekt zou zichtbaar blijven.
 * Daarom: een ondiepe, schuin uitlopende dagkant (wordt naar boven smaller), met
 * het glas en de lucht vlak daarboven. Van onderaf blijft alles binnen de opening.
 */
function buildQuickLookSkylight(cfg, opts) {
  const { product } = cfg;
  const w = cfg.w / 100;
  const d = cfg.d / 100;
  const S = 0.12; // uitloop van de dagkant aan elke kant
  const H = 0.15; // diepte van de dagkant
  const W2 = w + 2 * S;
  const D2 = d + 2 * S;

  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.y = opts.floorOffset ?? 2.6;
  root.add(g);

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const plaster = std({ color: PLASTER });

  // afwerkrand op plafondhoogte
  g.add(new THREE.Mesh(rectRing(W2 + 0.04, D2 + 0.04, W2, D2), plaster));

  // schuine dagkant
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const b = [V(-W2 / 2, 0, -D2 / 2), V(W2 / 2, 0, -D2 / 2), V(W2 / 2, 0, D2 / 2), V(-W2 / 2, 0, D2 / 2)];
  const t = [V(-w / 2, H, -d / 2), V(w / 2, H, -d / 2), V(w / 2, H, d / 2), V(-w / 2, H, d / 2)];
  const walls = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    walls.push([b[i], b[j], t[j], t[i]]);
  }
  g.add(new THREE.Mesh(polysToGeometry(walls, V(0, -1, 0)), plaster));

  // lucht, iets boven de bovenkant, net zo groot als de opening
  const skyTex = skyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2),
    std({ color: 0xffffff, map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, roughness: 1 })
  );
  sky.position.y = H + 0.012;
  g.add(sky);

  // glas (helder glas laten we weg: dan zie je de lucht het best)
  if (cfg.glass === 'mat') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2),
      std({ color: 0xf6f7f8, emissive: 0xd9dcdf, roughness: 0.8 }));
    m.position.y = H + 0.008;
    g.add(m);
  } else if (cfg.glass === 'zonwerend') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2),
      std({ color: 0x4f6672, transparent: true, opacity: 0.4, roughness: 0.1 }));
    m.position.y = H + 0.008;
    g.add(m);
  }

  // kozijn en profielen, plat in het vlak van het glas
  if (product.shape === 'flat') {
    const enamel = new THREE.Mesh(rectRing(w, d, w - 0.05, d - 0.05), std({ color: 0x0b0b0c, roughness: 0.3 }));
    enamel.position.y = H + 0.004;
    g.add(enamel);
  } else {
    const tex = woodTexture(cfg.wood || product.woods[0]);
    const frame = new THREE.Mesh(rectRing(w, d, w - 0.1, d - 0.1), std({ map: tex, roughness: 0.7 }));
    frame.position.y = H + 0.002;
    g.add(frame);
    const profile = std({ color: PROFILE_COLORS[cfg.profile || product.profiles[0]].hex, roughness: 0.45, metalness: 0.5 });
    const { polys, rafters } = roofPolygons(product.shape, w - 0.1, d - 0.1, H + 0.006, 0);
    const edges = [];
    for (const poly of polys) for (let i = 0; i < poly.length; i++) edges.push([poly[i], poly[(i + 1) % poly.length]]);
    for (const [a, c] of [...edges, ...rafters]) {
      if (a.distanceTo(c) < 0.01) continue;
      const m = bar(a, c, 0.035, profile);
      m.scale.y = 0.15; // plat profiel
      g.add(m);
    }
  }

  // markering op de vloer, zodat Quick Look het model op de vloer zet
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.2, 48).rotateX(-Math.PI / 2), std({ color: 0xffffff }));
  ring.position.y = 0.002;
  root.add(ring);

  root.userData = { w, d, top: H };
  return root;
}
