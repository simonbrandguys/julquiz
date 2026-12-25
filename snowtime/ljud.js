// Ljudet på tv:n: effekter och julmusik. Allt skapas direkt i webbläsaren, det finns inga ljudfiler.
// Musiken är ett potpurri på tre gamla julsånger som är fria att använda:
// Jingle Bells, Deck the Halls och We Wish You a Merry Christmas.

const HALVTON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "C5", "F#4" -> frekvens i hertz. */
export function frekvens(not) {
  const m = /^([A-G])(#?)(\d)$/.exec(not);
  if (!m) return 0;
  const n = HALVTON[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12; // midinummer
  return 440 * Math.pow(2, (n - 69) / 12);
}

// En melodi skrivs som "not:slag not:slag …". Slag utelämnat betyder ett slag. "-" är paus.
const LATAR = [
  {
    namn: "Jingle Bells", takt: 4, upptakt: 0,
    mel: "E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5 D5 E5:4 F5 F5 F5 F5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 " +
      "E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5 D5 E5:4 F5 F5 F5 F5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4",
    ack: "C C C C F C D G C C C C F C G C",
  },
  {
    namn: "Deck the Halls", takt: 4, upptakt: 0,
    mel: "G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 " +
      "G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 " +
      "D5:1.5 E5:.5 F5 D5 E5:1.5 F5:.5 G5 D5 E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 B5 A5 G5:2 " +
      "G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5 D5 C5:2",
    ack: "C C G C C C G C G C D G C C F C",
  },
  {
    namn: "We Wish You a Merry Christmas", takt: 3, upptakt: 1,
    mel: "G4 C5 C5:.5 D5:.5 C5:.5 B4:.5 A4 A4 A4 D5 D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 G4 E5 E5:.5 F5:.5 E5:.5 D5:.5 C5 A4 G4:.5 G4:.5 A4 D5 B4 C5:2 " +
      "G4 C5 C5:.5 D5:.5 C5:.5 B4:.5 A4 A4 A4 D5 D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 G4 E5 E5:.5 F5:.5 E5:.5 D5:.5 C5 A4 G4:.5 G4:.5 A4 D5 B4 C5:2",
    ack: "C F D G E A G C C F D G E A G C",
  },
];
const BAS = { C: "C3", D: "D3", E: "E3", F: "F3", G: "G2", A: "A2", B: "B2" };

/** Gör om låtarna till en lista med toner i tur och ordning: { t: slag från början, slag, f, rost }. */
export function byggMusik() {
  const toner = [];
  let start = 0;
  for (const lat of LATAR) {
    let t = start;
    for (const ord of lat.mel.trim().split(/\s+/)) {
      const [not, slag = "1"] = ord.split(":"), langd = Number(slag);
      if (not !== "-") toner.push({ t, slag: langd, f: frekvens(not), rost: "mel" });
      t += langd;
    }
    const slut = t;
    // bas: grundton på ettan, kvint på övriga slag
    let bt = start + lat.upptakt;
    for (const a of lat.ack.split(" ")) {
      const grund = frekvens(BAS[a]);
      for (let s = 0; s < lat.takt && bt + s < slut; s++) toner.push({ t: bt + s, slag: 1, f: s === 0 ? grund : grund * 1.5, rost: "bas" });
      bt += lat.takt;
    }
    start = Math.ceil(slut);
  }
  toner.sort((a, b) => a.t - b.t);
  return { toner, slag: start };
}

export function skapaLjud() {
  let ac = null, ut = null, effekter = null, musikUt = null, brusBuffert = null;
  let musikPa = true, ljudPa = true, klocka = null;
  const TEMPO = 0.31; // sekunder per slag
  const musik = byggMusik();
  let nastaIndex = 0, varvStart = 0;

  function starta() {
    if (ac) { ac.resume?.(); return true; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    ut = ac.createGain(); ut.gain.value = 0.9; ut.connect(ac.destination);
    effekter = ac.createGain(); effekter.gain.value = 0.55; effekter.connect(ut);
    musikUt = ac.createGain(); musikUt.gain.value = 0.2; musikUt.connect(ut);
    brusBuffert = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = brusBuffert.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    varvStart = ac.currentTime + 0.15;
    klocka = setInterval(schema, 80);
    return true;
  }

  function ton(till, typ, f0, f1, t0, langd, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = typ;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + langd);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + langd);
    o.connect(g).connect(till);
    o.start(t0);
    o.stop(t0 + langd + 0.03);
  }
  function brus(till, filtertyp, f0, f1, t0, langd, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = brusBuffert;
    s.loop = true;
    f.type = filtertyp;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + langd);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + langd);
    s.connect(f).connect(g).connect(till);
    s.start(t0, Math.random() * 0.5);
    s.stop(t0 + langd + 0.03);
  }

  // ---------- musik ----------
  function schema() {
    if (!ac || ac.state !== "running") return;
    const fram = ac.currentTime + 0.25;
    for (;;) {
      if (nastaIndex >= musik.toner.length) { nastaIndex = 0; varvStart += musik.slag * TEMPO; }
      const n = musik.toner[nastaIndex], t0 = varvStart + n.t * TEMPO;
      if (t0 > fram) break;
      nastaIndex++;
      if (!musikPa || t0 < ac.currentTime - 0.05) continue;
      if (n.rost === "mel") { // klockspel: grundton och en överton som klingar av
        const langd = Math.min(1.1, n.slag * TEMPO + 0.35);
        ton(musikUt, "sine", n.f, n.f, t0, langd, 0.5);
        ton(musikUt, "sine", n.f * 3, n.f * 3, t0, langd * 0.35, 0.12);
        ton(musikUt, "triangle", n.f, n.f, t0, 0.12, 0.18);
      } else {
        ton(musikUt, "triangle", n.f, n.f, t0, 0.24, 0.55);
        brus(musikUt, "highpass", 6500, 6500, t0, 0.07, 0.16); // bjällror på varje slag
        brus(musikUt, "highpass", 7500, 7500, t0 + TEMPO / 2, 0.04, 0.07);
      }
    }
    // om fliken legat i bakgrunden har klockan sprungit ifrån: börja om från nu
    if (varvStart + musik.toner[nastaIndex].t * TEMPO < ac.currentTime - 2) { varvStart = ac.currentTime + 0.1; nastaIndex = 0; }
  }

  // ---------- effekter ----------
  const E = {
    knuff: (t) => { brus(effekter, "bandpass", 1400, 350, t, 0.14, 0.5); ton(effekter, "sine", 170, 70, t, 0.12, 0.5); },
    traffKnuff: (t) => { ton(effekter, "square", 260, 80, t, 0.16, 0.35); brus(effekter, "lowpass", 900, 900, t, 0.06, 0.5); },
    kast: (t) => { brus(effekter, "highpass", 1200, 4200, t, 0.13, 0.3); ton(effekter, "sine", 480, 980, t, 0.1, 0.2); },
    traffBoll: (t) => { brus(effekter, "lowpass", 2400, 500, t, 0.2, 0.7); ton(effekter, "sine", 210, 60, t, 0.14, 0.5); },
    plask: (t) => brus(effekter, "lowpass", 900, 300, t, 0.14, 0.4),
    hopp: (t) => { ton(effekter, "triangle", 290, 640, t, 0.17, 0.4); ton(effekter, "sine", 580, 1280, t, 0.12, 0.12); },
    landa: (t) => { ton(effekter, "sine", 130, 55, t, 0.08, 0.35); brus(effekter, "lowpass", 500, 500, t, 0.04, 0.15); },
    fall: (t) => ton(effekter, "sine", 1250, 160, t, 0.85, 0.3),
    ute: (t) => { brus(effekter, "lowpass", 1100, 250, t, 0.4, 0.5); ton(effekter, "sine", 110, 40, t, 0.3, 0.4); },
    klot: (t) => { brus(effekter, "bandpass", 500, 260, t, 0.22, 0.5); brus(effekter, "bandpass", 420, 220, t + 0.12, 0.2, 0.4); },
    klotfall: (t) => { ton(effekter, "sawtooth", 110, 38, t, 0.6, 0.3); ton(effekter, "sine", 900, 140, t, 0.7, 0.2); },
    krymper: (t) => { for (let i = 0; i < 3; i++) { ton(effekter, "square", 880, 880, t + i * 0.22, 0.1, 0.18); ton(effekter, "square", 660, 660, t + i * 0.22 + 0.11, 0.1, 0.18); } },
    kom: (t) => { ton(effekter, "triangle", 520, 520, t, 0.09, 0.35); ton(effekter, "triangle", 780, 780, t + 0.09, 0.14, 0.35); },
    gick: (t) => { ton(effekter, "triangle", 520, 520, t, 0.09, 0.3); ton(effekter, "triangle", 330, 330, t + 0.09, 0.16, 0.3); },
    tick: (t) => ton(effekter, "square", 440, 440, t, 0.11, 0.25),
    kor: (t) => { ton(effekter, "square", 880, 880, t, 0.4, 0.28); ton(effekter, "square", 1320, 1320, t, 0.4, 0.14); },
    vinst: (t) => { [523, 659, 784, 1047].forEach((f, i) => ton(effekter, "square", f, f, t + i * 0.11, 0.16, 0.25)); [523, 659, 784, 1047].forEach((f) => ton(effekter, "triangle", f, f, t + 0.46, 0.7, 0.22)); },
    oavgjort: (t) => [392, 370, 349, 330].forEach((f, i) => ton(effekter, "sawtooth", f, i === 3 ? f * 0.9 : f, t + i * 0.28, i === 3 ? 0.7 : 0.26, 0.18)),
  };

  return {
    starta,
    get igang() { return !!ac && ac.state === "running"; },
    /** Spelar en effekt. Okända namn struntas i. */
    spela(namn) {
      if (!ac || !ljudPa || ac.state !== "running" || !E[namn]) return;
      E[namn](ac.currentTime + 0.005);
    },
    musik(pa) { musikPa = pa; return musikPa; },
    ljud(pa) { ljudPa = pa; return ljudPa; },
    get musikPa() { return musikPa; },
    get ljudPa() { return ljudPa; },
    effektnamn: Object.keys(E),
  };
}
