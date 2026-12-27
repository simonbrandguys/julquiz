// Fyrverkerierna på tv:n: raketer som flyger upp, exploderar i färger och låter.
// Allt ljud skapas direkt i webbläsaren, det finns inga ljudfiler.

const TYPER = ["kula", "kula", "ring", "pil", "knaster", "dubbel", "hjarta"];
const MAX_GNISTOR = 5000, MAX_RAKETER = 60;

function nyans(hex) { // "#rrggbb" -> färgton 0..360
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 45;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

export function skapaFyrverkeri(duk) {
  const c = duk.getContext("2d");
  let W = 0, H = 0, skala = 1, igang = false, forra = 0;
  const raketer = [], gnistor = [], skyltar = [];
  const ljud = skapaLjud();

  function storlek() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = duk.clientWidth; H = duk.clientHeight;
    duk.width = Math.round(W * dpr); duk.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    skala = Math.max(0.6, Math.min(W, H) / 720);
    c.fillStyle = "#070b1e";
    c.fillRect(0, 0, W, H);
  }
  addEventListener("resize", storlek);
  storlek();

  /** x: 0..1 från vänster. h: 0..1 hur högt upp den smäller. farg: spelarens färg. namn: visas kort vid smällen. */
  function skjut({ x = Math.random(), h = Math.random(), farg = "#ffca3a", namn = "", typ }) {
    if (raketer.length >= MAX_RAKETER) return;
    const malX = W * (0.06 + 0.88 * Math.min(1, Math.max(0, x))), malY = H * (0.62 - 0.5 * Math.min(1, Math.max(0, h)));
    const tid = 0.85 + Math.random() * 0.35;
    raketer.push({
      x0: malX + (Math.random() - 0.5) * W * 0.12, y0: H + 10, x1: malX, y1: malY, t: 0, tid,
      ton: nyans(farg) + (Math.random() - 0.5) * 30, namn, typ: typ || TYPER[Math.floor(Math.random() * TYPER.length)],
    });
    ljud.vissla(tid, malX / W);
  }

  function gnista(x, y, vx, vy, ton, liv, stor, extra = {}) {
    if (gnistor.length < MAX_GNISTOR) gnistor.push({ x, y, vx, vy, ton, liv, max: liv, stor, tyngd: 150, broms: 1.6, ...extra });
  }

  function small(r) {
    const { x1: x, y1: y, ton, typ } = r, f = 300 * skala, n = Math.round(80 * Math.min(1.3, skala + 0.3));
    if (typ === "ring") {
      for (let i = 0; i < n; i++) { const v = (i / n) * Math.PI * 2; gnista(x, y, Math.cos(v) * f * 0.8, Math.sin(v) * f * 0.8, ton, 1.3, 2.6); }
      for (let i = 0; i < n / 3; i++) { const v = Math.random() * 6.28, s = Math.random() * f * 0.25; gnista(x, y, Math.cos(v) * s, Math.sin(v) * s, ton + 180, 0.9, 2); }
    } else if (typ === "pil") {
      for (let i = 0; i < n; i++) { const v = Math.random() * 6.28, s = (0.4 + Math.random() * 0.6) * f * 0.75; gnista(x, y, Math.cos(v) * s, Math.sin(v) * s, 45, 2.6, 2.2, { tyngd: 210, broms: 1.1, svans: true }); }
    } else if (typ === "hjarta") {
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2, hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        gnista(x, y, hx * f * 0.045, hy * f * 0.045, 345, 1.7, 2.8, { tyngd: 60, broms: 2 });
      }
    } else {
      for (let i = 0; i < n * 1.3; i++) {
        const v = Math.random() * 6.28, s = Math.sqrt(Math.random()) * f, yttre = s > f * 0.6;
        gnista(x, y, Math.cos(v) * s, Math.sin(v) * s, typ === "dubbel" && yttre ? ton + 150 : ton + (Math.random() - 0.5) * 24, 1.2 + Math.random() * 0.6, 2.6, typ === "knaster" ? { knaster: true } : {});
      }
    }
    for (let i = 0; i < 14; i++) { const v = Math.random() * 6.28, s = Math.random() * f * 0.5; gnista(x, y, Math.cos(v) * s, Math.sin(v) * s, 50, 0.35, 4, { vit: true }); } // blixten i mitten
    if (r.namn) skyltar.push({ x, y: y - 40 * skala, text: r.namn, ton, liv: 1.6 });
    ljud.small(x / W, typ === "knaster" || typ === "pil");
  }

  function bild(nu) {
    if (!igang) return;
    const dt = Math.min(0.05, (nu - forra) / 1000 || 0.016);
    forra = nu;
    steg(dt);
    requestAnimationFrame(bild);
  }

  function steg(dt) {
    // tona ut förra bildrutan i stället för att sudda: det ger svansar efter gnistorna
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "rgba(7, 11, 30, 0.2)";
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";

    for (let i = raketer.length - 1; i >= 0; i--) {
      const r = raketer[i];
      r.t += dt / r.tid;
      const k = 1 - (1 - Math.min(1, r.t)) ** 2; // saktar in mot toppen
      const x = r.x0 + (r.x1 - r.x0) * k + Math.sin(r.t * 22) * 3 * skala, y = r.y0 + (r.y1 - r.y0) * k;
      const stor = (5 - 3 * k) * skala; // krymper på vägen: den flyger inåt, bort från en
      c.fillStyle = `hsl(${r.ton}, 100%, 80%)`;
      c.beginPath(); c.arc(x, y, stor, 0, 6.28); c.fill();
      for (let j = 0; j < 2; j++) gnista(x, y + stor, (Math.random() - 0.5) * 40, 60 + Math.random() * 90, 38, 0.45, 1.8, { tyngd: 40 });
      if (r.t >= 1) { raketer.splice(i, 1); small(r); }
    }

    for (let i = gnistor.length - 1; i >= 0; i--) {
      const g = gnistor[i];
      g.liv -= dt;
      if (g.liv <= 0) { gnistor[i] = gnistor[gnistor.length - 1]; gnistor.pop(); continue; }
      const b = Math.exp(-g.broms * dt);
      g.vx *= b; g.vy = g.vy * b + g.tyngd * dt * skala;
      g.x += g.vx * dt; g.y += g.vy * dt;
      const a = g.liv / g.max;
      if (g.knaster && a < 0.45 && Math.random() < 0.5) continue; // glittrar på slutet
      c.fillStyle = g.vit ? `rgba(255, 250, 220, ${a})` : `hsla(${g.ton}, 100%, ${50 + 25 * a}%, ${Math.min(1, a * 1.6)})`;
      const s = g.stor * skala * (0.5 + 0.5 * a);
      c.fillRect(g.x - s / 2, g.y - s / 2, s, s);
    }

    c.globalCompositeOperation = "source-over";
    c.textAlign = "center";
    for (let i = skyltar.length - 1; i >= 0; i--) {
      const s = skyltar[i];
      s.liv -= dt;
      if (s.liv <= 0) { skyltar.splice(i, 1); continue; }
      c.font = `700 ${Math.round(22 * skala)}px system-ui, sans-serif`;
      c.fillStyle = `hsla(${s.ton}, 100%, 85%, ${Math.min(1, s.liv) * 0.9})`;
      c.fillText(s.text, s.x, s.y - (1.6 - s.liv) * 18 * skala);
    }
  }

  return {
    skjut,
    ljud,
    start() { if (!igang) { igang = true; forra = performance.now(); requestAnimationFrame(bild); } },
    stopp() { igang = false; },
    get antal() { return { raketer: raketer.length, gnistor: gnistor.length }; },
    /** För tester: räkna fram ett antal sekunder utan att vänta på klockan. */
    stega(sek) { for (let i = 0; i < Math.round(sek * 60); i++) steg(1 / 60); },
  };
}

// ---------- ljud ----------

function skapaLjud() {
  let ac = null, ut = null, brus = null, pa = true;
  const senaste = []; // tidpunkter för de senaste smällarna, så att inte hundra låter på en gång

  function starta() {
    if (ac) { ac.resume?.(); return true; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    const tak = ac.createDynamicsCompressor(); // håller nere volymen när många smäller samtidigt
    tak.threshold.value = -14; tak.ratio.value = 8;
    ut = ac.createGain(); ut.gain.value = 0.8;
    ut.connect(tak).connect(ac.destination);
    brus = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = brus.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function sida(x) { // ljudet kommer från samma håll som raketen
    if (!ac.createStereoPanner) return ut;
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, (x - 0.5) * 1.6));
    p.connect(ut);
    return p;
  }
  function brusljud(till, typ, f0, f1, t0, langd, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = brus; s.loop = true;
    f.type = typ; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + langd);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + langd);
    s.connect(f).connect(g).connect(till);
    s.start(t0, Math.random()); s.stop(t0 + langd + 0.05);
  }

  return {
    starta,
    get igang() { return !!ac && ac.state === "running"; },
    av(tyst) { pa = !tyst; return pa; },
    get pa() { return pa; },
    /** Raketens vissling på väg upp: en ton som stiger, med lite väsande. */
    vissla(langd, x) {
      if (!ac || !pa || ac.state !== "running") return;
      const t = ac.currentTime, till = sida(x), o = ac.createOscillator(), g = ac.createGain(), start = 500 + Math.random() * 300;
      o.type = "sine";
      o.frequency.setValueAtTime(start, t);
      o.frequency.exponentialRampToValueAtTime(start * 3.2, t + langd);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + langd);
      o.connect(g).connect(till);
      o.start(t); o.stop(t + langd + 0.05);
      brusljud(till, "bandpass", 2500, 6000, t, langd, 0.03);
    },
    /** Smällen: ett dovt muller, en duns, och knaster efteråt för vissa sorter. */
    small(x, knastrar) {
      if (!ac || !pa || ac.state !== "running") return;
      const t = ac.currentTime;
      while (senaste.length && t - senaste[0] > 0.25) senaste.shift();
      if (senaste.length >= 5) return;
      senaste.push(t);
      const till = sida(x), o = ac.createOscillator(), g = ac.createGain();
      brusljud(till, "lowpass", 1400 + Math.random() * 800, 90, t, 0.7 + Math.random() * 0.3, 0.55);
      o.type = "sine"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(till); o.start(t); o.stop(t + 0.45);
      const antal = knastrar ? 26 : 7;
      for (let i = 0; i < antal; i++) brusljud(till, "highpass", 3500, 7000, t + 0.25 + Math.random() * (knastrar ? 1.1 : 0.5), 0.03, knastrar ? 0.14 : 0.07);
    },
  };
}
