// Det som står på banorna: plattformar att gå upp på, ramper, och julpynt.
import * as THREE from "./lib/three.module.min.js";

const M = (farg, extra = {}) => new THREE.MeshLambertMaterial({ color: farg, ...extra });
const VIT = M(0xffffff), GULD = M(0xffc300), BRUN = M(0x7f5539), GRON = M(0x2d6a4f), MORKGRON = M(0x1b4332), ROD = M(0xd62828);
const PAPPER = [0xd62828, 0x2a9d8f, 0x7b2cbf, 0x1d6fd1, 0xe85d04];

function del(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const lada = (w, h, d, mat, x, y, z) => del(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const kon = (r, h, mat, x, y, z, seg = 14) => del(new THREE.ConeGeometry(r, h, seg), mat, x, y, z);
const cyl = (r1, r2, h, mat, x, y, z) => del(new THREE.CylinderGeometry(r1, r2, h, 14), mat, x, y, z);
const klot = (r, mat, x, y, z) => del(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z);

let stjarnGeo = null;
export function stjarna(storlek = 0.3, mat = GULD) {
  if (!stjarnGeo) {
    const f = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const v = (i / 10) * Math.PI * 2, r = i % 2 ? 0.42 : 1;
      i ? f.lineTo(Math.sin(v) * r, Math.cos(v) * r) : f.moveTo(Math.sin(v) * r, Math.cos(v) * r);
    }
    f.closePath();
    stjarnGeo = new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: false });
    stjarnGeo.translate(0, 0, -0.15);
    stjarnGeo.userData.delad = true; // samma form används av alla stjärnor och får inte kastas när banan byts
  }
  const m = new THREE.Mesh(stjarnGeo, mat);
  m.scale.setScalar(storlek);
  return m;
}

/** En plattform eller ramp, med mitten i origo så att den kan flyttas och skalas med banan. nr varierar färgerna. */
export function byggHojd(h, nr = 0) {
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.z);
  if (h.t === "ramp") {
    const f = new THREE.Shape();
    f.moveTo(-h.w / 2, 0);
    f.lineTo(h.w / 2, 0);
    f.lineTo(h.w / 2, h.h);
    f.closePath();
    const geo = new THREE.ExtrudeGeometry(f, { depth: h.d, bevelEnabled: false });
    geo.translate(0, 0, -h.d / 2);
    const m = new THREE.Mesh(geo, M(0xdcecff));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    // räcken av snö längs kanterna, så att rampen syns uppifrån
    for (const s of [-1, 1]) {
      const kant = lada(Math.hypot(h.w, h.h), 0.12, 0.14, VIT, 0, h.h / 2 + 0.06, s * (h.d / 2 - 0.07));
      kant.rotation.z = Math.atan2(h.h, h.w);
      g.add(kant);
    }
    g.rotation.y = -h.v; // rampen stiger i riktningen v
    return g;
  }
  if (h.stil === "is") {
    g.add(lada(h.w, h.h - 0.1, h.d, M(0x4ea8de), 0, (h.h - 0.1) / 2, 0));
    g.add(lada(h.w - 0.5, 0.06, h.d - 0.5, VIT, 0, h.h - 0.02, 0)); // lite snö ovanpå
  } else if (h.stil === "hus") {
    const kaka = M(0x9c6644);
    g.add(lada(h.w, h.h, h.d, kaka, 0, h.h / 2, 0));
    g.add(lada(h.w + 0.14, 0.14, h.d + 0.14, VIT, 0, h.h - 0.05, 0)); // tak av glasyr, strax över väggarna så att ytorna inte flimrar
    g.add(lada(0.7, 0.85, 0.06, M(0x5e3023), -h.w * 0.22, 0.43, h.d / 2 + 0.02)); // dörr
    for (const x of [h.w * 0.16, h.w * 0.34]) g.add(lada(0.42, 0.42, 0.06, M(0xffe066), x, 0.7, h.d / 2 + 0.02)); // fönster
    for (const x of [-h.w * 0.3, 0, h.w * 0.3]) g.add(klot(0.11, [ROD, GRON, GULD][Math.round(x + 9) % 3], x, h.h - 0.16, h.d / 2 + 0.03)); // godisknappar
  } else {
    // en stor julklapp med band
    g.add(lada(h.w, h.h, h.d, M(PAPPER[nr % PAPPER.length]), 0, h.h / 2, 0));
    g.add(lada(h.w + 0.04, h.h + 0.03, h.d * 0.16, GULD, 0, h.h / 2, 0));
    g.add(lada(h.w * 0.16, h.h + 0.03, h.d + 0.04, GULD, 0, h.h / 2, 0));
  }
  return g;
}

/** Ett pynt med foten i origo. nr varierar färgerna. */
export function byggPynt(p, nr = 0) {
  const g = new THREE.Group();
  if (p.t === "gran") {
    g.add(cyl(0.16, 0.2, 0.5, BRUN, 0, 0.25, 0));
    [[0.95, 1.25, 1.0], [0.75, 1.05, 1.75], [0.55, 0.95, 2.45]].forEach(([r, h, y], i) => {
      g.add(kon(r, h, i % 2 ? GRON : MORKGRON, 0, y, 0));
      g.add(kon(r * 0.6, h * 0.5, VIT, 0, y + h * 0.27, 0)); // snö på grenarna
    });
    const kulor = [ROD, GULD, M(0x3a86ff)];
    for (let i = 0; i < 7; i++) { const v = i * 2.4 + nr, y = 0.75 + i * 0.26, r = 0.92 - i * 0.11; g.add(klot(0.08, kulor[i % 3], Math.sin(v) * r * 0.8, y, Math.cos(v) * r * 0.8)); }
    const topp = stjarna(0.28);
    topp.position.y = 3.15;
    g.add(topp);
  } else if (p.t === "trad") {
    g.add(cyl(0.13, 0.2, 1.7, BRUN, 0, 0.85, 0));
    for (const [x, y, z, r] of [[0, 2.3, 0, 0.7], [-0.5, 1.9, 0.2, 0.5], [0.5, 1.95, -0.15, 0.52], [0.1, 1.8, 0.5, 0.42], [-0.1, 2.75, -0.1, 0.45]]) g.add(klot(r, VIT, x, y, z));
  } else if (p.t === "tomte") {
    g.add(kon(0.42, 0.75, M(0x6c757d), 0, 0.37, 0)); // kroppen
    const skagg = klot(0.3, VIT, 0, 0.55, 0.16);
    skagg.scale.set(1, 1.15, 0.8);
    g.add(skagg);
    g.add(klot(0.1, M(0xf2c6a0), 0, 0.72, 0.36)); // näsan
    g.add(kon(0.36, 0.85, ROD, 0, 1.12, 0));
    g.add(klot(0.07, VIT, 0, 1.56, 0));
    g.rotation.y = nr * 1.9;
  } else {
    const farg = M(PAPPER[(nr + 1) % PAPPER.length]);
    g.add(lada(0.8, 0.6, 0.8, farg, 0, 0.3, 0));
    g.add(lada(0.83, 0.62, 0.14, GULD, 0, 0.3, 0));
    g.add(lada(0.14, 0.62, 0.83, GULD, 0, 0.3, 0));
    g.add(klot(0.11, GULD, -0.1, 0.68, 0), klot(0.11, GULD, 0.1, 0.68, 0));
    g.rotation.y = nr * 0.7;
  }
  return g;
}

/** Stjärnor som svävar runt banan. Returnerar gruppen och en funktion som rör dem. */
export function byggStjarnhimmel(antal = 18) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false });
  const alla = [];
  for (let i = 0; i < antal; i++) {
    const s = stjarna(0.35 + (i % 4) * 0.12, mat);
    const v = (i / antal) * Math.PI * 2 + (i % 3) * 0.2, r = 17.5 + (i % 5) * 1.7;
    s.position.set(Math.sin(v) * r * 1.25, 1 + (i * 37) % 9, Math.cos(v) * r - 3);
    s.userData = { y: s.position.y, fas: i * 1.3 };
    g.add(s);
    alla.push(s);
  }
  return {
    grupp: g,
    ror(tid) { for (const s of alla) { s.rotation.y = tid * 0.8 + s.userData.fas; s.position.y = s.userData.y + Math.sin(tid * 0.9 + s.userData.fas) * 0.4; } },
  };
}
