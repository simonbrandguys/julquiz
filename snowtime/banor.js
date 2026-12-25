// Banorna: isplattformar i olika former. En bana är en samling delar (cirklar, rektanglar, månghörningar)
// som tillsammans är isen, minus hål. Allt är mått i meter med mitten i (0, 0).
// På tv:n är -z bortåt (uppåt på skärmen) och +x åt höger.

const grader = (g) => (g * Math.PI) / 180;

function stjarna(uddar, ytter, inner) {
  const p = [];
  for (let i = 0; i < uddar * 2; i++) {
    const v = (i / (uddar * 2)) * Math.PI * 2, r = i % 2 ? inner : ytter;
    p.push([Math.sin(v) * r, -Math.cos(v) * r]);
  }
  return p;
}

function oar() {
  const delar = [], mitt = [];
  for (let i = 0; i < 3; i++) {
    const v = grader(90 + i * 120);
    mitt.push([Math.cos(v) * 6.4, -Math.sin(v) * 6.4 + 0.8]);
  }
  for (const [x, z] of mitt) delar.push({ t: "c", x, z, r: 4.7 });
  for (let i = 0; i < 3; i++) {
    const [ax, az] = mitt[i], [bx, bz] = mitt[(i + 1) % 3];
    delar.push({ t: "r", x: (ax + bx) / 2, z: (az + bz) / 2, w: Math.hypot(bx - ax, bz - az), d: 2.3, v: Math.atan2(bz - az, bx - ax) });
  }
  return delar;
}

export const BANOR = [
  { namn: "Rundeln", delar: [{ t: "c", x: 0, z: 0, r: 9 }], hal: [] },
  { namn: "Munken", delar: [{ t: "c", x: 0, z: 0, r: 10 }], hal: [{ x: 0, z: 0, r: 3.4 }] },
  { namn: "Fyrkanten", delar: [{ t: "r", x: 0, z: 0, w: 16.5, d: 16.5, v: 0 }], hal: [] },
  { namn: "Korset", delar: [{ t: "r", x: 0, z: 0, w: 20, d: 6.6, v: 0 }, { t: "r", x: 0, z: 0, w: 6.6, d: 20, v: 0 }], hal: [] },
  { namn: "Stjärnan", delar: [{ t: "p", p: stjarna(5, 10.5, 5) }], hal: [] },
  {
    namn: "Schweizerosten",
    delar: [{ t: "c", x: 0, z: 0, r: 10.5 }],
    hal: [{ x: -4.6, z: -3.2, r: 1.9 }, { x: 4.4, z: -3.8, r: 1.6 }, { x: 0.4, z: 1.2, r: 1.5 }, { x: -4.2, z: 5, r: 1.7 }, { x: 5, z: 4.4, r: 2.0 }],
  },
  { namn: "Hanteln", delar: [{ t: "c", x: -6.6, z: 0, r: 5.2 }, { t: "c", x: 6.6, z: 0, r: 5.2 }, { t: "r", x: 0, z: 0, w: 8, d: 2.8, v: 0 }], hal: [] },
  {
    namn: "Julgranen",
    delar: [{
      t: "p",
      p: [[0, -10], [3.4, -5.4], [2, -5.4], [5.4, -0.8], [3.2, -0.8], [7.4, 4.6], [1.7, 4.6], [1.7, 8.6], [-1.7, 8.6], [-1.7, 4.6], [-7.4, 4.6], [-3.2, -0.8], [-5.4, -0.8], [-2, -5.4], [-3.4, -5.4]],
    }],
    hal: [],
  },
  {
    namn: "Snöflingan",
    delar: [{ t: "c", x: 0, z: 0, r: 3.6 }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: 0 }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: grader(60) }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: grader(120) }],
    hal: [],
  },
  { namn: "Öarna", delar: oar(), hal: [] },
];

function iDel(d, x, z) {
  if (d.t === "c") return Math.hypot(x - d.x, z - d.z) <= d.r;
  if (d.t === "r") {
    const c = Math.cos(-d.v), s = Math.sin(-d.v), dx = x - d.x, dz = z - d.z;
    return Math.abs(dx * c - dz * s) <= d.w / 2 && Math.abs(dx * s + dz * c) <= d.d / 2;
  }
  let inne = false;
  for (let i = 0, j = d.p.length - 1; i < d.p.length; j = i++) {
    const [xi, zi] = d.p[i], [xj, zj] = d.p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inne = !inne;
  }
  return inne;
}

/** Står punkten på isen? skala krymper banan mot mitten (1 = full storlek). */
export function paBana(bana, skala, x, z) {
  const px = x / skala, pz = z / skala;
  if (bana.hal.some((h) => Math.hypot(px - h.x, pz - h.z) < h.r)) return false;
  return bana.delar.some((d) => iDel(d, px, pz));
}

/** Står punkten på isen med minst marg meter till närmaste kant eller hål? */
export function sakerPunkt(bana, skala, x, z, marg) {
  if (!paBana(bana, skala, x, z)) return false;
  for (let i = 0; i < 8; i++) {
    const v = (i / 8) * Math.PI * 2;
    if (!paBana(bana, skala, x + Math.sin(v) * marg, z + Math.cos(v) * marg)) return false;
  }
  return true;
}

/** Banans yttermått, för att slumpa punkter och rikta kameran. */
export function storlek(bana) {
  let r = 0;
  for (const d of bana.delar) {
    if (d.t === "c") r = Math.max(r, Math.hypot(d.x, d.z) + d.r);
    else if (d.t === "r") r = Math.max(r, Math.hypot(d.x, d.z) + Math.hypot(d.w, d.d) / 2);
    else for (const [x, z] of d.p) r = Math.max(r, Math.hypot(x, z));
  }
  return r;
}

/** antal punkter på isen, så långt från varandra som möjligt. slump: funktion som ger 0..1. */
export function startplatser(bana, skala, antal, slump, marg = 1.3) {
  const r = storlek(bana) * skala, valda = [];
  const kandidat = () => {
    for (let i = 0; i < 400; i++) {
      const x = (slump() * 2 - 1) * r, z = (slump() * 2 - 1) * r;
      if (sakerPunkt(bana, skala, x, z, i < 300 ? marg : marg * 0.5)) return [x, z];
    }
    return [0, 0];
  };
  for (let n = 0; n < antal; n++) {
    let bast = null, bastD = -1;
    for (let k = 0; k < 24; k++) {
      const c = kandidat();
      const d = valda.length ? Math.min(...valda.map(([x, z]) => Math.hypot(x - c[0], z - c[1]))) : slump();
      if (d > bastD) { bast = c; bastD = d; }
    }
    valda.push(bast);
  }
  return valda;
}
