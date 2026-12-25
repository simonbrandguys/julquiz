// Banorna: isplattformar i olika former. En bana är en samling delar (cirklar, rektanglar, månghörningar)
// som tillsammans är isen, minus hål. Ovanpå isen finns höjder (plattformar man kan stå på och ramper upp)
// och pynt (granar, träd, tomtar och julklappar som står i vägen).
// Allt är mått i meter med mitten i (0, 0). På tv:n är -z bortåt (uppåt på skärmen) och +x åt höger.

/** Alla banor ritas i en grundstorlek och förstoras sedan så här mycket. */
export const STORLEK = 1.15;

const grader = (g) => (g * Math.PI) / 180;
const UPP = -Math.PI / 2, NER = Math.PI / 2, VANSTER = Math.PI, HOGER = 0; // åt vilket håll en ramp stiger

// pyntets mått: r = hur brett det står i vägen, h = hur högt (lägre än ett hopp går att hoppa över)
export const PYNT = {
  gran: { r: 0.7, h: 3.2 },
  trad: { r: 0.6, h: 3.0 },
  tomte: { r: 0.45, h: 1.15 },
  klapp: { r: 0.5, h: 0.6 },
};

function stjarna(uddar, ytter, inner) {
  const p = [];
  for (let i = 0; i < uddar * 2; i++) {
    const v = (i / (uddar * 2)) * Math.PI * 2, r = i % 2 ? inner : ytter;
    p.push([Math.sin(v) * r, -Math.cos(v) * r]);
  }
  return p;
}

const OAR = [0, 1, 2].map((i) => { const v = grader(90 + i * 120); return [Math.cos(v) * 6.4, -Math.sin(v) * 6.4 + 0.8]; });
function oar() {
  const delar = OAR.map(([x, z]) => ({ t: "c", x, z, r: 4.7 }));
  for (let i = 0; i < 3; i++) {
    const [ax, az] = OAR[i], [bx, bz] = OAR[(i + 1) % 3];
    delar.push({ t: "r", x: (ax + bx) / 2, z: (az + bz) / 2, w: Math.hypot(bx - ax, bz - az), d: 2.3, v: Math.atan2(bz - az, bx - ax) });
  }
  return delar;
}

const plat = (x, z, w, d, stil = "klapp", h = 1.2) => ({ t: "plat", x, z, w, d, h, stil });
/** En ramp med mitten i (x, z) som stiger från 0 till h i riktningen v. w = längd, d = bredd. */
const ramp = (x, z, v, w = 3.2, d = 2.2, h = 1.2) => ({ t: "ramp", x, z, w, d, h, v });
const pynt = (t, x, z) => ({ t, x, z });

const RITADE = [
  {
    namn: "Rundeln", delar: [{ t: "c", x: 0, z: 0, r: 9 }], hal: [],
    hojder: [plat(0, 0, 3.2, 3.2), ramp(-3.2, 0, HOGER)],
    pynt: [pynt("gran", 5.4, -5.4), pynt("gran", -5.4, -5.4), pynt("tomte", 5, 5.4), pynt("klapp", -5.4, 5), pynt("klapp", -6.4, 3.9), pynt("trad", 0, -7.2)],
  },
  {
    namn: "Munken", delar: [{ t: "c", x: 0, z: 0, r: 10 }], hal: [{ x: 0, z: 0, r: 3.4 }],
    hojder: [plat(0, -6.7, 3, 2.2, "is"), ramp(-3.1, -6.7, HOGER), plat(0, 6.7, 3, 2.2, "klapp"), ramp(3.1, 6.7, VANSTER)],
    pynt: [pynt("gran", -7.2, 0.4), pynt("tomte", 7.2, -0.4), pynt("klapp", 5.4, -5), pynt("klapp", -5.4, 5), pynt("trad", 6.2, 4.6), pynt("gran", -6, -5)],
  },
  {
    namn: "Fyrkanten", delar: [{ t: "r", x: 0, z: 0, w: 16.5, d: 16.5, v: 0 }], hal: [],
    hojder: [plat(0, 0, 4, 4, "hus"), ramp(0, 3.6, UPP, 3.2, 2.4)],
    pynt: [pynt("gran", -6.6, -6.6), pynt("gran", 6.6, -6.6), pynt("trad", -6.6, 6.6), pynt("tomte", 6.4, 6.2), pynt("klapp", -3.6, -5.8), pynt("klapp", 4.4, 5), pynt("klapp", 5.6, 0)],
  },
  {
    namn: "Korset", delar: [{ t: "r", x: 0, z: 0, w: 20, d: 6.6, v: 0 }, { t: "r", x: 0, z: 0, w: 6.6, d: 20, v: 0 }], hal: [],
    hojder: [plat(0, 0, 3.4, 3.4, "is"), ramp(-3.3, 0, HOGER), ramp(3.3, 0, VANSTER)],
    pynt: [pynt("gran", 0, -8.6), pynt("tomte", 0, 8.4), pynt("klapp", -8.6, 1.8), pynt("klapp", 8.6, -1.8), pynt("trad", -2.2, -4.6), pynt("gran", 2.2, 4.6)],
  },
  {
    namn: "Stjärnan", delar: [{ t: "p", p: stjarna(5, 10.5, 5) }], hal: [],
    hojder: [plat(0, 0, 3.2, 3.2), ramp(0, -3.2, NER)],
    pynt: [pynt("gran", -3.4, -2.6), pynt("gran", 3.4, -2.6), pynt("klapp", -3, 3.4), pynt("tomte", 3, 3.4), pynt("klapp", 0, 3.7)],
  },
  {
    namn: "Schweizerosten", delar: [{ t: "c", x: 0, z: 0, r: 10.5 }],
    hal: [{ x: -4.6, z: -3.2, r: 1.9, fast: true }, { x: 4.4, z: -3.8, r: 1.6, fast: true }, { x: 0.4, z: 1.2, r: 1.5, fast: true }, { x: -4.2, z: 5, r: 1.7, fast: true }, { x: 5, z: 4.4, r: 2.0, fast: true }],
    hojder: [plat(0, -6.6, 3.2, 2.4), ramp(-3.2, -6.6, HOGER), plat(0.4, 6.6, 3, 2.4, "is")],
    pynt: [pynt("gran", 8, 0.2), pynt("gran", -8, 0.6), pynt("tomte", 1.4, -2.4), pynt("klapp", 7, -6), pynt("klapp", -7.2, -5.8), pynt("trad", 4.6, 8)],
  },
  {
    namn: "Hanteln", delar: [{ t: "c", x: -6.6, z: 0, r: 5.2 }, { t: "c", x: 6.6, z: 0, r: 5.2 }, { t: "r", x: 0, z: 0, w: 8, d: 2.8, v: 0 }], hal: [],
    hojder: [plat(-6.6, 0, 2.8, 2.8), ramp(-6.6, 2.9, UPP, 3, 2), plat(6.6, 0, 2.8, 2.8, "is"), ramp(6.6, -2.9, NER, 3, 2)],
    pynt: [pynt("gran", -9.8, -1.6), pynt("gran", 9.8, 1.6), pynt("klapp", -5, -3.5), pynt("klapp", 5, 3.5), pynt("tomte", -3.6, 3), pynt("trad", 3.6, -3)],
  },
  {
    namn: "Julgranen",
    delar: [{
      t: "p",
      p: [[0, -10], [3.4, -5.4], [2, -5.4], [5.4, -0.8], [3.2, -0.8], [7.4, 4.6], [1.7, 4.6], [1.7, 8.6], [-1.7, 8.6], [-1.7, 4.6], [-7.4, 4.6], [-3.2, -0.8], [-5.4, -0.8], [-2, -5.4], [-3.4, -5.4]],
    }],
    hal: [],
    hojder: [plat(0.4, 2.7, 3.2, 2.2), ramp(-2.8, 2.7, HOGER, 3.2, 2)],
    pynt: [pynt("tomte", 0, -3), pynt("klapp", 4.6, 3.5), pynt("klapp", 3.3, 0.4), pynt("klapp", 0, 7.2), pynt("klapp", -2.2, -1.8)],
  },
  {
    namn: "Snöflingan",
    delar: [{ t: "c", x: 0, z: 0, r: 3.6 }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: 0 }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: grader(60) }, { t: "r", x: 0, z: 0, w: 21, d: 3.6, v: grader(120) }],
    hal: [],
    hojder: [plat(0, 0, 3, 3, "is"), ramp(-3.1, 0, HOGER), ramp(3.1, 0, VANSTER)],
    pynt: [pynt("gran", 4.5, -7.8), pynt("gran", -4.5, -7.8), pynt("tomte", -4.5, 7.8), pynt("klapp", 4.5, 7.8), pynt("klapp", 9.2, 0), pynt("klapp", -9.2, 0)],
  },
  {
    namn: "Öarna", delar: oar(), hal: [],
    hojder: [plat(OAR[0][0], OAR[0][1] - 0.8, 2.6, 2.6), ramp(OAR[0][0], OAR[0][1] + 1.9, UPP, 2.8, 2), plat(OAR[1][0], OAR[1][1], 2.6, 2.6, "is")],
    pynt: [pynt("gran", OAR[2][0] + 1.4, OAR[2][1] + 1.6), pynt("tomte", OAR[2][0] - 1.4, OAR[2][1] - 1.6), pynt("klapp", -2.4, -7.4), pynt("gran", 2.6, -7.4), pynt("klapp", OAR[1][0] - 2.4, OAR[1][1] + 1.6), pynt("trad", OAR[2][0] + 0.6, OAR[2][1] - 2.2)],
  },
];

function forstora(b, f) {
  const del = (d) => (d.t === "c" ? { ...d, x: d.x * f, z: d.z * f, r: d.r * f } : d.t === "r" ? { ...d, x: d.x * f, z: d.z * f, w: d.w * f, d: d.d * f } : { ...d, p: d.p.map(([x, z]) => [x * f, z * f]) });
  return {
    namn: b.namn,
    delar: b.delar.map(del),
    hal: b.hal.map((h) => ({ x: h.x * f, z: h.z * f, r: h.fast ? h.r : h.r * f })), // "fast": hål som ska gå att hoppa över behåller sin storlek
    hojder: b.hojder.map((h) => ({ ...h, x: h.x * f, z: h.z * f, w: h.w * f, d: h.d * f })), // höjden över isen ändras inte
    pynt: b.pynt.map((p) => ({ ...p, x: p.x * f, z: p.z * f, ...PYNT[p.t] })),
  };
}

export const BANOR = RITADE.map((b) => forstora(b, STORLEK));

/** Samma bana utan höjder och pynt. Används i tester av grundreglerna. */
export function platt(bana) {
  return { ...bana, hojder: [], pynt: [] };
}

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

/** Hur högt över isen marken ligger i punkten: 0 på isen, mer på plattformar och ramper. */
export function markhojd(bana, skala, x, z) {
  const px = x / skala, pz = z / skala;
  let hojd = 0;
  for (const h of bana.hojder) {
    if (h.t === "plat") {
      if (Math.abs(px - h.x) <= h.w / 2 && Math.abs(pz - h.z) <= h.d / 2) hojd = Math.max(hojd, h.h);
    } else {
      const c = Math.cos(-h.v), s = Math.sin(-h.v), dx = px - h.x, dz = pz - h.z;
      const langs = dx * c - dz * s, tvars = dx * s + dz * c;
      if (Math.abs(langs) <= h.w / 2 && Math.abs(tvars) <= h.d / 2) hojd = Math.max(hojd, (h.h * (langs + h.w / 2)) / h.w);
    }
  }
  return hojd;
}

/** Pyntet på banan med sina platser just nu (det följer med när isen krymper). */
export function pyntNu(bana, skala) {
  return bana.pynt.map((p) => ({ ...p, x: p.x * skala, z: p.z * skala }));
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

/** Är punkten fri att stå på: på isen i marknivå, och inte i eller intill pynt? */
export function friPunkt(bana, skala, x, z, marg) {
  if (!sakerPunkt(bana, skala, x, z, marg)) return false;
  for (let i = 0; i < 8; i++) {
    const v = (i / 8) * Math.PI * 2;
    if (markhojd(bana, skala, x + Math.sin(v) * 0.7, z + Math.cos(v) * 0.7) > 0) return false;
  }
  return markhojd(bana, skala, x, z) === 0 && !pyntNu(bana, skala).some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.9);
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

/** antal fria punkter på isen, så långt från varandra som möjligt. slump: funktion som ger 0..1. */
export function startplatser(bana, skala, antal, slump, marg = 1.3) {
  const r = storlek(bana) * skala, valda = [];
  const kandidat = () => {
    for (let i = 0; i < 600; i++) {
      const x = (slump() * 2 - 1) * r, z = (slump() * 2 - 1) * r;
      if (friPunkt(bana, skala, x, z, i < 450 ? marg : marg * 0.5)) return [x, z];
    }
    return null;
  };
  for (let n = 0; n < antal; n++) {
    let bast = null, bastD = -1;
    for (let k = 0; k < 24; k++) {
      const c = kandidat();
      if (!c) continue;
      const d = valda.length ? Math.min(...valda.map(([x, z]) => Math.hypot(x - c[0], z - c[1]))) : slump();
      if (d > bastD) { bast = c; bastD = d; }
    }
    valda.push(bast || [0, 0]);
  }
  return valda;
}
