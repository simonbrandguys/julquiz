// Karaktärerna: samma djur som i Whatagame-lobbyn, byggda av enkla former, med lite för stor rumpa.
import * as THREE from "./lib/three.module.min.js";

const SVART = new THREE.MeshLambertMaterial({ color: 0x1b1b1b });

function klot(r, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
function kon(r, h, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function cyl(rTopp, rBotten, h, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTopp, rBotten, h, 20), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function lada(w, h, dj, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dj), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function ring(r, tjock, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tjock, 8, 24), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const M = (farg) => new THREE.MeshLambertMaterial({ color: farg });

export const DJURNAMN = ["Anka", "Gris", "Björn", "Kanin", "Groda", "Katt"];
export const HATTAR = [
  "Tomteluva", "Cylinderhatt", "Cowboyhatt", "Krona", "Kockmössa", "Vikingahjälm", "Partyhatt", "Propellerkeps",
  "Pirathatt", "Blomkruka", "Kastrull", "Trafikkon", "Sombrero", "Toppluva", "Trollkarlshatt", "Gloria",
];

/** En hatt, byggd så att y = 0 är hjässan. */
export function byggHatt(nr, hojd = 1.34) {
  const h = new THREE.Group();
  h.position.set(0, hojd, 0.16);
  const vit = M(0xffffff), svart = M(0x222222), guld = M(0xffc300), rod = M(0xd62828);
  switch (nr) {
    case 0: { // tomteluva
      h.add(kon(0.2, 0.42, rod, 0, 0.2, 0).rotateZ(-0.25), klot(0.07, vit, 0.1, 0.42, 0), ring(0.2, 0.055, vit, 0, 0, 0));
      break;
    }
    case 1: // cylinderhatt
      h.add(cyl(0.36, 0.36, 0.04, svart, 0, 0, 0), cyl(0.22, 0.22, 0.38, svart, 0, 0.2, 0), cyl(0.225, 0.225, 0.07, rod, 0, 0.06, 0));
      break;
    case 2: { // cowboyhatt
      const brun = M(0x8d5524);
      h.add(cyl(0.44, 0.44, 0.04, brun, 0, 0, 0), cyl(0.16, 0.23, 0.27, brun, 0, 0.14, 0), cyl(0.235, 0.235, 0.05, svart, 0, 0.04, 0));
      const upp1 = ring(0.44, 0.03, brun, 0, 0.02, 0);
      h.add(upp1);
      break;
    }
    case 3: { // krona
      h.add(cyl(0.23, 0.21, 0.14, guld, 0, 0.06, 0));
      for (let i = 0; i < 6; i++) {
        const v = (i / 6) * Math.PI * 2;
        h.add(kon(0.06, 0.16, guld, Math.sin(v) * 0.2, 0.2, Math.cos(v) * 0.2), klot(0.03, i % 2 ? rod : M(0x3a86ff), Math.sin(v) * 0.225, 0.07, Math.cos(v) * 0.225));
      }
      break;
    }
    case 4: // kockmössa
      h.add(cyl(0.2, 0.2, 0.22, vit, 0, 0.1, 0), klot(0.28, vit, 0, 0.34, 0, 1, 0.65, 1));
      break;
    case 5: { // vikingahjälm
      const stal = M(0x8d99ae);
      h.add(klot(0.31, stal, 0, -0.06, 0, 1, 0.75, 1), ring(0.3, 0.035, guld, 0, -0.04, 0));
      h.add(kon(0.07, 0.34, vit, -0.33, 0.14, 0).rotateZ(0.6), kon(0.07, 0.34, vit, 0.33, 0.14, 0).rotateZ(-0.6));
      break;
    }
    case 6: { // partyhatt
      h.add(kon(0.2, 0.52, M(0xff006e), 0, 0.26, 0), klot(0.065, guld, 0, 0.54, 0));
      for (let i = 0; i < 5; i++) { const v = i * 1.9, y = 0.08 + i * 0.08, r = 0.19 * (1 - y / 0.52); h.add(klot(0.03, i % 2 ? guld : M(0x3a86ff), Math.sin(v) * r, y, Math.cos(v) * r)); }
      break;
    }
    case 7: { // propellerkeps
      h.add(klot(0.31, M(0x3a86ff), 0, -0.07, 0, 1, 0.7, 1), cyl(0.2, 0.2, 0.03, rod, 0, 0.0, 0.26), cyl(0.015, 0.015, 0.14, svart, 0, 0.2, 0));
      h.add(lada(0.46, 0.02, 0.07, guld, 0, 0.27, 0), lada(0.07, 0.02, 0.46, rod, 0, 0.275, 0));
      break;
    }
    case 8: // pirathatt
      h.add(klot(0.34, svart, 0, 0.06, 0, 1.35, 0.55, 0.75), klot(0.07, vit, 0, 0.1, 0.25), lada(0.2, 0.03, 0.02, vit, 0, 0.0, 0.27));
      break;
    case 9: { // blomkruka
      h.add(cyl(0.22, 0.15, 0.26, M(0xb5651d), 0, 0.13, 0), cyl(0.24, 0.24, 0.05, M(0x9c5518), 0, 0.26, 0), cyl(0.02, 0.02, 0.3, M(0x2d6a4f), 0, 0.42, 0));
      for (let i = 0; i < 5; i++) { const v = (i / 5) * Math.PI * 2; h.add(klot(0.07, M(0xff70a6), Math.sin(v) * 0.1, 0.6, Math.cos(v) * 0.1)); }
      h.add(klot(0.07, guld, 0, 0.62, 0));
      break;
    }
    case 10: { // kastrull
      const stal = M(0x9aa5b1);
      h.add(cyl(0.25, 0.25, 0.22, stal, 0, 0.1, 0), cyl(0.03, 0.03, 0.36, svart, 0.4, 0.17, 0).rotateZ(Math.PI / 2));
      break;
    }
    case 11: { // trafikkon
      const orange = M(0xff6b00);
      h.add(lada(0.5, 0.04, 0.5, orange, 0, 0, 0), kon(0.2, 0.58, orange, 0, 0.3, 0), cyl(0.105, 0.14, 0.09, vit, 0, 0.26, 0));
      break;
    }
    case 12: { // sombrero
      const halm = M(0xe9c46a);
      h.add(cyl(0.6, 0.6, 0.035, halm, 0, 0, 0), ring(0.6, 0.045, rod, 0, 0.02, 0), cyl(0.09, 0.23, 0.34, halm, 0, 0.17, 0), cyl(0.2, 0.235, 0.06, M(0x2a9d8f), 0, 0.05, 0));
      break;
    }
    case 13: // toppluva
      h.add(klot(0.31, M(0x2a9d8f), 0, -0.04, 0, 1, 0.85, 1), ring(0.3, 0.06, vit, 0, -0.04, 0), klot(0.11, vit, 0, 0.27, 0));
      break;
    case 14: { // trollkarlshatt
      const lila = M(0x5a189a);
      h.add(cyl(0.38, 0.38, 0.035, lila, 0, 0, 0), kon(0.23, 0.7, lila, 0.03, 0.35, 0).rotateZ(-0.1), cyl(0.235, 0.235, 0.05, guld, 0, 0.04, 0));
      h.add(klot(0.035, guld, 0.1, 0.3, 0.14), klot(0.03, guld, -0.08, 0.2, 0.17), klot(0.025, guld, 0.02, 0.45, 0.1));
      break;
    }
    default: { // gloria
      const g = ring(0.24, 0.035, new THREE.MeshBasicMaterial({ color: 0xffe066 }), 0, 0.26, 0);
      g.castShadow = false;
      h.add(g);
    }
  }
  return h;
}

/** 0 anka, 1 gris, 2 björn, 3 kanin, 4 groda, 5 katt. Djuret tittar mot +z. */
export function byggDjur(djur, farg, hatt = 0) {
  const g = new THREE.Group();
  const kropp = new THREE.MeshLambertMaterial({ color: farg });
  const mork = new THREE.MeshLambertMaterial({ color: new THREE.Color(farg).multiplyScalar(0.72) });
  const ljus = new THREE.MeshLambertMaterial({ color: 0xfff3e0 });
  const orange = new THREE.MeshLambertMaterial({ color: 0xff9f1c });
  const rosa = new THREE.MeshLambertMaterial({ color: 0xffafcc });

  g.add(klot(0.42, kropp, 0, 0.55, 0.05, 1, 0.95, 1));
  g.add(klot(0.46, kropp, 0, 0.5, -0.3, 1.15, 1, 1)); // rumpan
  g.add(klot(0.3, ljus, 0, 0.55, 0.3, 0.9, 0.9, 0.5)); // magen
  g.add(klot(0.31, kropp, 0, 1.08, 0.18));
  g.add(klot(0.05, SVART, -0.12, 1.15, 0.45));
  g.add(klot(0.05, SVART, 0.12, 1.15, 0.45));
  g.add(klot(0.13, mork, -0.2, 0.1, 0.1, 1, 0.6, 1.4));
  g.add(klot(0.13, mork, 0.2, 0.1, 0.1, 1, 0.6, 1.4));

  if (djur === 0) {
    g.add(klot(0.13, orange, 0, 1.02, 0.47, 1.3, 0.5, 1.2));
    g.add(kon(0.1, 0.25, kropp, 0, 0.75, -0.75).rotateX(-1.9));
  } else if (djur === 1) {
    g.add(klot(0.12, rosa, 0, 1.03, 0.46, 1.1, 0.9, 0.7));
    g.add(kon(0.1, 0.18, rosa, -0.2, 1.38, 0.12));
    g.add(kon(0.1, 0.18, rosa, 0.2, 1.38, 0.12));
    g.add(klot(0.07, rosa, 0, 0.7, -0.78));
  } else if (djur === 2) {
    g.add(klot(0.11, mork, -0.24, 1.33, 0.12));
    g.add(klot(0.11, mork, 0.24, 1.33, 0.12));
    g.add(klot(0.12, ljus, 0, 1.02, 0.44, 1, 0.8, 0.7));
    g.add(klot(0.045, SVART, 0, 1.06, 0.53));
    g.add(klot(0.1, mork, 0, 0.65, -0.78));
  } else if (djur === 3) {
    g.add(klot(0.09, kropp, -0.13, 1.6, 0.1, 1, 3.2, 0.7));
    g.add(klot(0.09, kropp, 0.13, 1.6, 0.1, 1, 3.2, 0.7));
    g.add(klot(0.04, rosa, 0, 1.05, 0.48));
    g.add(klot(0.16, ljus, 0, 0.62, -0.78));
  } else if (djur === 4) {
    g.add(klot(0.12, kropp, -0.17, 1.36, 0.25));
    g.add(klot(0.12, kropp, 0.17, 1.36, 0.25));
    g.add(klot(0.06, SVART, -0.17, 1.38, 0.34));
    g.add(klot(0.06, SVART, 0.17, 1.38, 0.34));
  } else {
    g.add(kon(0.11, 0.22, kropp, -0.19, 1.4, 0.12));
    g.add(kon(0.11, 0.22, kropp, 0.19, 1.4, 0.12));
    g.add(klot(0.04, rosa, 0, 1.05, 0.48));
    g.add(klot(0.07, mork, 0, 0.9, -0.85, 1, 4, 1));
  }
  if (hatt !== null && hatt !== undefined) g.add(byggHatt(hatt, djur === 3 ? 1.38 : 1.34));
  return g;
}

export function namnskylt(text, farg) {
  const duk = document.createElement("canvas");
  duk.width = 320;
  duk.height = 72;
  const c = duk.getContext("2d");
  c.font = "700 40px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const b = Math.min(300, c.measureText(text).width + 36);
  c.fillStyle = "#" + new THREE.Color(farg).multiplyScalar(0.45).getHexString();
  c.beginPath();
  c.roundRect(160 - b / 2, 8, b, 56, 28);
  c.fill();
  c.fillStyle = "#fff";
  c.fillText(text, 160, 38, 280);
  const skylt = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(duk), depthTest: false, fog: false }));
  skylt.scale.set(3.4, 0.765, 1);
  skylt.position.y = 2.9;
  skylt.renderOrder = 10;
  return skylt;
}
