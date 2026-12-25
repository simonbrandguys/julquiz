// Snow time: spelregler och fysik. Ingen grafik och inget nätverk här, så att allt går att testa.
// Värddatorn kör den här och är den enda som bestämmer vad som händer.

import { BANOR, STORLEK, markhojd, paBana, platt, pyntNu, startplatser } from "./banor.js";

export const K = {
  RADIE: 9 * STORLEK, // radien på den runda banan (Rundeln) i full storlek
  STEG: 0.45, // så hög kant kan man kliva upp på utan att hoppa
  MINSKALA: 0.36, // så liten kan isen bli, som andel av full storlek
  KRYMP_START: 18, // sekunder in i rundan då isen börjar krympa
  KRYMP_FART: 0.018, // andel av full storlek per sekund
  HOPP: 8.6, // fart uppåt i ett hopp
  LUFTSTYRNING: 0.35, // hur mycket man kan styra i luften
  SPELARE: 0.55, // en spelares radie
  FART: 5.4,
  ACC: 15, // låg acceleration och lite friktion: det är halt
  FRIKTION: 1.3,
  NEDRAKNING: 2.5, // sekunder stilla innan rundan släpps loss
  PAUS: 4.5, // sekunder mellan rundor
  KNUFF_RACKVIDD: 1.9,
  KNUFF_KRAFT: 11.5,
  KNUFF_VILA: 0.8,
  TUMLAR: 0.5,
  BOLL_FART: 15,
  BOLL_KRAFT: 7.5,
  BOLL_VILA: 1.1,
  BOLL_LIV: 1.5,
  BOLL_RADIE: 0.3,
  GRAVITATION: 26,
  BOTTEN: -14, // så långt ner faller man innan man räknas som ute
  OVNING_TILLBAKA: 1.2,
  KLOT_START: 0.35, // radien på ett nyrullat snöklot
  KLOT_MAX: 2.8, // så stort kan det bli
  KLOT_VAXT: 0.11, // meter radie per rullad meter
  KLOT_TROG: 0.45, // hur mycket ett stort klot saktar ner den som rullar
  KLOT_ANTAL: 10, // högst så många klot på plattformen samtidigt
  MAX_SPELARE: 12,
};

export const DJUR = ["Anka", "Gris", "Björn", "Kanin", "Groda", "Katt"];
export const ANTAL_HATTAR = 16;
const heltal = (v, max, annars) => (Number.isInteger(v) && v >= 0 && v < max ? v : annars);
export const FARGER = [0xffd166, 0xff8fab, 0xb08968, 0xf1faee, 0x80ed99, 0xf4a261, 0xa0c4ff, 0xcdb4db, 0xe63946, 0x2ec4b6, 0xffffff, 0x9d4edd];

function narma(v, mal, steg) {
  return v < mal ? Math.min(v + steg, mal) : Math.max(v - steg, mal);
}

export class Spel {
  /**
   * @param {() => number} slump  slumptal 0..1, utbytbart i tester
   * @param {{ bana?: number, platt?: boolean }} val  bana: lås spelet till en bana (annars byts banan varje runda).
   *   platt: banorna utan höjder och pynt, för tester av grundreglerna.
   */
  constructor(slump = Math.random, val = {}) {
    this.slump = slump;
    this.last = Number.isInteger(val.bana) ? val.bana : null;
    this.banor = val.platt ? BANOR.map(platt) : BANOR;
    this.banaNr = this.last ?? 0;
    this.skala = 1; // 1 = full storlek, krymper mot MINSKALA
    this.spelare = new Map();
    this.bollar = [];
    this.klot = []; // rullade snöklot: { id, x, z, r, av: id på den som rullar eller null, rullat }
    this._klotId = 0;
    this.fas = "väntar"; // väntar (färre än två) | nedräkning | spelar | paus
    this.tid = 0;
    this.fastid = 0; // sekunder i nuvarande fas
    this.runda = 0;
    this.vinnare = null; // id på den som vann senaste rundan, eller null om ingen
    this.fallna = 0; // hur många som ramlat av under rundan
    this.handelser = []; // töms av den som läser dem
    this._nasta = 0;
  }

  get bana() {
    return this.banor[this.banaNr];
  }

  /** Den runda banans radie just nu. Finns kvar för tester och enkla jämförelser. */
  get radie() {
    return K.RADIE * this.skala;
  }

  pa(x, z) {
    return paBana(this.bana, this.skala, x, z);
  }

  /** Markens höjd över isen i punkten: 0 på isen, mer på plattformar och ramper. */
  mark(x, z) {
    return markhojd(this.bana, this.skala, x, z);
  }

  // ---------- spelare kommer och går ----------

  /** val: { djur, hatt } som spelaren valt på mobilen. Saknas de får man något i tur och ordning. */
  gaMed(id, namn, val = {}) {
    const gammal = this.spelare.get(id);
    if (gammal) {
      if (namn) gammal.namn = namn;
      gammal.djur = heltal(val.djur, DJUR.length, gammal.djur);
      gammal.hatt = heltal(val.hatt, ANTAL_HATTAR, gammal.hatt);
      return gammal;
    }
    if (this.spelare.size >= K.MAX_SPELARE) return null;
    const nr = this._nasta++;
    const p = {
      id, namn: namn || DJUR[nr % DJUR.length], farg: FARGER[nr % FARGER.length],
      djur: heltal(val.djur, DJUR.length, nr % DJUR.length), hatt: heltal(val.hatt, ANTAL_HATTAR, nr % ANTAL_HATTAR),
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, riktning: 0, luft: false,
      // inne = på plattformen, faller = på väg ner, ute = väntar på nästa runda, väntar = gick med mitt i en runda
      status: "väntar", poang: 0, tumlarTill: 0, knuffKlar: 0, bollKlar: 0, tillbaka: 0,
      in: { x: 0, z: 0, r: false }, knuffN: null, bollN: null, hoppN: null, vill: { knuff: false, boll: false, hopp: false },
      klot: null, // snöklotet spelaren rullar just nu
    };
    this.spelare.set(id, p);
    if (this.fas === "väntar") this._stallUt(p);
    this.handelser.push({ typ: "kom", id });
    if (this.fas === "nedräkning") this._stallUpp(); // rundan har inte släppts loss än: den nya får vara med
    this._kollaStart();
    return p;
  }

  lamna(id) {
    const p = this.spelare.get(id);
    if (p) this._slapp(p);
    if (!this.spelare.delete(id)) return;
    this.handelser.push({ typ: "gick", id });
    if (this.vinnare === id) this.vinnare = null;
  }

  /**
   * Det mobilen skickar. x, z: spakens läge (-1..1). k, s: räknare som ökar med ett
   * för varje tryck på knuff respektive snöboll, så att inget tryck tappas eller dubblas.
   * h: räknare för hopp, på samma sätt. r: sant så länge rulla-knappen hålls inne.
   */
  inmatning(id, m) {
    const p = this.spelare.get(id);
    if (!p || !m) return;
    let x = Number(m.x), z = Number(m.z);
    if (!Number.isFinite(x)) x = 0;
    if (!Number.isFinite(z)) z = 0;
    const l = Math.hypot(x, z);
    if (l > 1) { x /= l; z /= l; }
    p.in.x = x;
    p.in.z = z;
    if ("r" in m) p.in.r = !!m.r;
    if (Number.isInteger(m.k)) {
      if (p.knuffN !== null && m.k !== p.knuffN) p.vill.knuff = true;
      p.knuffN = m.k;
    }
    if (Number.isInteger(m.s)) {
      if (p.bollN !== null && m.s !== p.bollN) p.vill.boll = true;
      p.bollN = m.s;
    }
    if (Number.isInteger(m.h)) {
      if (p.hoppN !== null && m.h !== p.hoppN) p.vill.hopp = true;
      p.hoppN = m.h;
    }
  }

  inne() {
    return [...this.spelare.values()].filter((p) => p.status === "inne");
  }

  // ---------- rundor ----------

  _stallUt(p) {
    const [x, z] = startplatser(this.bana, this.skala, 1, this.slump)[0];
    Object.assign(p, { x, z, y: 0, vx: 0, vy: 0, vz: 0, luft: false, status: "inne", tumlarTill: 0 });
  }

  _valjBana() {
    if (this.last !== null) return this.last;
    let nr = this.banaNr;
    while (BANOR.length > 1 && nr === this.banaNr) nr = Math.floor(this.slump() * BANOR.length);
    return nr;
  }

  _kollaStart() {
    if (this.fas === "väntar" && this.spelare.size >= 2) this._nyRunda();
  }

  _nyRunda() {
    this.runda++;
    this.banaNr = this._valjBana();
    this._stallUpp();
    this.handelser.push({ typ: "runda", nr: this.runda });
  }

  /** Alla spelare utspridda på banan i full storlek, och nedräkningen börjar om. */
  _stallUpp() {
    this.skala = 1;
    this.bollar = [];
    this.klot = [];
    this.fallna = 0;
    this.vinnare = null;
    const alla = [...this.spelare.values()];
    const platser = startplatser(this.bana, 1, alla.length, this.slump);
    alla.forEach((p, i) => {
      const [x, z] = platser[i];
      Object.assign(p, {
        x, z, y: 0, vx: 0, vy: 0, vz: 0, luft: false,
        riktning: Math.atan2(-x, -z), status: "inne", tumlarTill: 0, knuffKlar: 0, bollKlar: 0, klot: null,
      });
      p.vill.knuff = p.vill.boll = p.vill.hopp = false;
    });
    this._fas("nedräkning");
  }

  _fas(namn) {
    this.fas = namn;
    this.fastid = 0;
  }

  _avgor() {
    const kvar = this.inne();
    if (kvar.length > 1) return;
    // poäng bara om någon faktiskt ramlade av: att alla andra lämnar spelet ger ingen seger
    if (kvar.length === 1 && this.fallna > 0) {
      kvar[0].poang++;
      this.vinnare = kvar[0].id;
      this.handelser.push({ typ: "vinst", id: kvar[0].id });
    } else {
      this.vinnare = null;
      this.handelser.push({ typ: "oavgjort" });
    }
    this._fas("paus");
  }

  // ---------- ett steg framåt ----------

  steg(dt) {
    this.tid += dt;
    this.fastid += dt;

    if (this.fas === "nedräkning" && this.fastid >= K.NEDRAKNING) this._fas("spelar");
    if (this.fas === "paus" && this.fastid >= K.PAUS) {
      if (this.spelare.size >= 2) this._nyRunda();
      else {
        this._fas("väntar");
        this.skala = 1;
        for (const p of this.spelare.values()) this._stallUt(p);
      }
    }
    if (this.fas === "spelar" && this.spelare.size < 2 && this.fallna === 0) {
      this._fas("väntar"); // de andra lämnade: tillbaka till övning utan poäng
      this.skala = 1;
    }
    if (this.fas === "spelar" && this.fastid > K.KRYMP_START && this.skala > K.MINSKALA) {
      if (this.skala === 1) this.handelser.push({ typ: "krymper" });
      this.skala = Math.max(K.MINSKALA, this.skala - K.KRYMP_FART * dt);
    }

    const stilla = this.fas === "nedräkning";
    for (const p of this.spelare.values()) {
      if (p.status === "inne") this._ror(p, dt, stilla);
      else if (p.status === "faller") this._faller(p, dt);
      else if (p.status === "ute" && this.fas === "väntar" && this.tid >= p.tillbaka) this._stallUt(p);
      else if (p.status === "väntar" && this.fas === "väntar") this._stallUt(p);
    }
    this._krockar();
    if (!stilla) {
      this._knuffarOchKast();
      this._rulla(dt);
      this._bollar(dt);
    }
    this._klotKrockar();
    for (const p of this.spelare.values()) {
      if (p.status === "inne" && !p.luft && !this.pa(p.x, p.z)) { // den som är i luften faller inte förrän den landar
        p.status = "faller";
        this._slapp(p);
        if (this.fas === "spelar") this.fallna++;
        this.handelser.push({ typ: "fall", id: p.id });
      }
    }
    for (const k of this.klot) {
      if (!this.pa(k.x, k.z)) {
        k.borta = true; // klotet rullade över kanten
        const p = k.av && this.spelare.get(k.av);
        if (p) p.klot = null;
        this.handelser.push({ typ: "klotfall", x: k.x, z: k.z, r: k.r });
      }
    }
    this.klot = this.klot.filter((k) => !k.borta);
    if (this.fas === "spelar") this._avgor();
  }

  // ---------- snöklot ----------

  /** Spelaren tappar greppet. Klotet står kvar där det är tills någon annan börjar rulla det. */
  _slapp(p) {
    if (p.klot) {
      p.klot.av = null;
      p.klot = null;
    }
  }

  _rulla(dt) {
    for (const p of this.spelare.values()) {
      const kan = p.status === "inne" && this.tid >= p.tumlarTill && !p.luft && p.y < 0.3; // klot rullas bara nere på isen
      if (!kan || !p.in.r) {
        this._slapp(p);
        continue;
      }
      const rx = Math.sin(p.riktning), rz = Math.cos(p.riktning);
      if (!p.klot) {
        // ta över ett klot som står framför, annars börja på ett nytt
        let bast = null, bastD = Infinity;
        for (const k of this.klot) {
          if (k.av) continue;
          const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz);
          if (d > K.SPELARE + k.r + 0.6 || (dx * rx + dz * rz) / (d || 1) < 0.3) continue;
          if (d < bastD) { bast = k; bastD = d; }
        }
        if (!bast && this.klot.length < K.KLOT_ANTAL) {
          bast = { id: ++this._klotId, x: p.x, z: p.z, r: K.KLOT_START, av: null, rullat: 0 };
          this.klot.push(bast);
          this.handelser.push({ typ: "klot", id: p.id });
        }
        if (!bast) continue;
        bast.av = p.id;
        p.klot = bast;
      }
      const k = p.klot;
      const strack = Math.hypot(p.vx, p.vz) * dt;
      k.rullat += strack;
      k.r = Math.min(K.KLOT_MAX, k.r + strack * K.KLOT_VAXT);
      k.x = p.x + rx * (K.SPELARE + k.r + 0.05);
      k.z = p.z + rz * (K.SPELARE + k.r + 0.05);
    }
  }

  _klotKrockar() {
    // ett klot som rullas kan inte gå igenom ett annat: den som rullar hålls tillbaka
    for (const k of this.klot) {
      const p = k.av && this.spelare.get(k.av);
      if (!p) continue;
      for (const o of this.klot) {
        if (o === k) continue;
        const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz), minst = k.r + o.r;
        if (d >= minst) continue;
        const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0, flytt = minst - d;
        k.x += ux * flytt; k.z += uz * flytt;
        p.x += ux * flytt; p.z += uz * flytt;
        const in_ = p.vx * ux + p.vz * uz;
        if (in_ < 0) { p.vx -= ux * in_; p.vz -= uz * in_; }
      }
    }
    // pynt och plattformar stoppar ett klot som rullas
    const pynt = pyntNu(this.bana, this.skala);
    for (const k of this.klot) {
      const p = k.av && this.spelare.get(k.av);
      if (!p) continue;
      for (const h of pynt) {
        const dx = k.x - h.x, dz = k.z - h.z, d = Math.hypot(dx, dz), minst = k.r + h.r;
        if (d >= minst) continue;
        const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0, flytt = minst - d;
        k.x += ux * flytt; k.z += uz * flytt;
        p.x += ux * flytt; p.z += uz * flytt;
        const in_ = p.vx * ux + p.vz * uz;
        if (in_ < 0) { p.vx -= ux * in_; p.vz -= uz * in_; }
      }
      const rx = Math.sin(p.riktning), rz = Math.cos(p.riktning);
      for (let i = 0; i < 8 && this.mark(k.x + rx * k.r * 0.6, k.z + rz * k.r * 0.6) > K.STEG; i++) {
        k.x -= rx * 0.12; k.z -= rz * 0.12;
        p.x -= rx * 0.12; p.z -= rz * 0.12;
        p.vx = p.vz = 0;
      }
    }
    // pynt står i vägen för spelare, om de inte är högre upp än pyntet
    for (const h of pynt) {
      for (const q of this.inne()) {
        if (q.y > h.h * 0.6) continue; // lågt pynt går att hoppa över
        const dx = q.x - h.x, dz = q.z - h.z, d = Math.hypot(dx, dz), minst = h.r + K.SPELARE;
        if (d >= minst) continue;
        const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0;
        q.x += ux * (minst - d);
        q.z += uz * (minst - d);
        const in_ = q.vx * ux + q.vz * uz;
        if (in_ < 0) { q.vx -= ux * in_ * 1.3; q.vz -= uz * in_ * 1.3; } // en liten studs
      }
    }
    // klot är hinder: spelare kommer inte igenom, och ett klot som rullas föser undan dem
    for (const k of this.klot) {
      const rullare = k.av && this.spelare.get(k.av);
      for (const q of this.inne()) {
        if (q === rullare || q.y > k.r * 1.7) continue; // små klot går att hoppa över
        const dx = q.x - k.x, dz = q.z - k.z, d = Math.hypot(dx, dz), minst = k.r + K.SPELARE;
        if (d >= minst) continue;
        const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0;
        q.x += ux * (minst - d);
        q.z += uz * (minst - d);
        const klotFart = rullare ? rullare.vx * ux + rullare.vz * uz : 0;
        const egen = q.vx * ux + q.vz * uz;
        if (egen < klotFart) { q.vx += ux * (klotFart - egen); q.vz += uz * (klotFart - egen); }
      }
    }
  }

  _ror(p, dt, stilla) {
    const styr = !stilla && this.tid >= p.tumlarTill;
    let mark = this.mark(p.x, p.z);
    if (p.y < mark) p.y = mark; // isen krympte in en plattform under spelaren: hamna ovanpå
    const ix = styr ? p.in.x : 0, iz = styr ? p.in.z : 0;
    if (p.vill.hopp) {
      p.vill.hopp = false;
      if (styr && !p.luft && !p.klot) {
        p.vy = K.HOPP;
        p.luft = true;
        this.handelser.push({ typ: "hopp", id: p.id });
      }
    }
    if (Math.hypot(ix, iz) > 0.15) {
      const fart = K.FART / (1 + (p.klot ? p.klot.r * K.KLOT_TROG : 0)); // ett stort klot är tungt
      const acc = K.ACC * (p.luft ? K.LUFTSTYRNING : 1) * dt;
      p.vx = narma(p.vx, ix * fart, acc);
      p.vz = narma(p.vz, iz * fart, acc);
      p.riktning = Math.atan2(ix, iz);
    } else if (!p.luft) {
      const k = Math.exp(-K.FRIKTION * dt);
      p.vx *= k;
      p.vz *= k;
    }
    // vågrätt, en axel i taget, så att man glider längs väggar i stället för att fastna
    const nyX = p.x + p.vx * dt;
    if (this.mark(nyX, p.z) - p.y > K.STEG) p.vx = 0; // en kant som är för hög att kliva upp på
    else p.x = nyX;
    const nyZ = p.z + p.vz * dt;
    if (this.mark(p.x, nyZ) - p.y > K.STEG) p.vz = 0;
    else p.z = nyZ;
    // lodrätt: följ marken, eller fall om man hoppat eller klivit ut över en kant
    mark = this.mark(p.x, p.z);
    if (!p.luft && p.y - mark > K.STEG) p.luft = true;
    if (p.luft) {
      p.vy -= K.GRAVITATION * dt;
      p.y += p.vy * dt;
      if (p.y <= mark && p.vy <= 0) {
        p.y = mark;
        p.vy = 0;
        p.luft = false;
        this.handelser.push({ typ: "landa", id: p.id });
      }
    } else p.y = mark; // går upp och ner för ramper
  }

  _faller(p, dt) {
    p.vy -= K.GRAVITATION * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.y < K.BOTTEN) {
      p.status = "ute";
      p.tillbaka = this.tid + K.OVNING_TILLBAKA;
      this.handelser.push({ typ: "ute", id: p.id });
    }
  }

  _krockar() {
    const alla = this.inne();
    for (let i = 0; i < alla.length; i++) {
      for (let j = i + 1; j < alla.length; j++) {
        const a = alla[i], b = alla[j];
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), minst = K.SPELARE * 2;
        if (d >= minst || Math.abs(a.y - b.y) > 0.9) continue; // den som hoppar över någon krockar inte
        const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0;
        const flytt = (minst - d) / 2;
        a.x -= ux * flytt; a.z -= uz * flytt;
        b.x += ux * flytt; b.z += uz * flytt;
        // studs: den som kommer i fart knuffar till den andra
        const rel = (b.vx - a.vx) * ux + (b.vz - a.vz) * uz;
        if (rel < 0) {
          const imp = -rel * 0.9;
          a.vx -= ux * imp; a.vz -= uz * imp;
          b.vx += ux * imp; b.vz += uz * imp;
        }
      }
    }
  }

  _knuffarOchKast() {
    for (const p of this.spelare.values()) {
      const { knuff, boll } = p.vill;
      p.vill.knuff = p.vill.boll = false;
      if (p.status !== "inne" || this.tid < p.tumlarTill) continue;
      const rx = Math.sin(p.riktning), rz = Math.cos(p.riktning);
      if (knuff && this.tid >= p.knuffKlar) {
        p.knuffKlar = this.tid + K.KNUFF_VILA;
        this.handelser.push({ typ: "knuff", id: p.id });
        for (const q of this.inne()) {
          if (q === p || Math.abs(q.y - p.y) > 0.9) continue; // den som är högt upp i ett hopp, eller en våning upp, går inte att knuffa
          const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
          if (d > K.KNUFF_RACKVIDD) continue;
          const ux = d > 1e-6 ? dx / d : rx, uz = d > 1e-6 ? dz / d : rz;
          if (ux * rx + uz * rz < 0.2) continue; // bara den som står framför
          q.vx = ux * K.KNUFF_KRAFT;
          q.vz = uz * K.KNUFF_KRAFT;
          q.tumlarTill = this.tid + K.TUMLAR;
          this._slapp(q);
          this.handelser.push({ typ: "träff", id: q.id, av: p.id, med: "knuff" });
        }
      }
      if (boll && !p.klot && this.tid >= p.bollKlar) {
        p.bollKlar = this.tid + K.BOLL_VILA;
        this.bollar.push({ av: p.id, x: p.x + rx * 0.8, y: p.y + 0.85, z: p.z + rz * 0.8, vx: rx * K.BOLL_FART, vz: rz * K.BOLL_FART, liv: K.BOLL_LIV });
        this.handelser.push({ typ: "kast", id: p.id });
      }
    }
  }

  _bollar(dt) {
    const pynt = pyntNu(this.bana, this.skala);
    for (const b of this.bollar) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.liv -= dt;
      const iVagen = this.klot.some((k) => b.y < k.r * 2 && Math.hypot(k.x - b.x, k.z - b.z) < k.r + K.BOLL_RADIE)
        || pynt.some((h) => b.y < h.h && Math.hypot(h.x - b.x, h.z - b.z) < h.r + K.BOLL_RADIE)
        || this.mark(b.x, b.z) > b.y;
      if (iVagen) {
        b.liv = 0; // klot, pynt och plattformar fungerar som skydd
        this.handelser.push({ typ: "plask", x: b.x, z: b.z });
        continue;
      }
      for (const q of this.inne()) {
        if (q.id === b.av || Math.abs(q.y + 0.7 - b.y) > 0.9 || Math.hypot(q.x - b.x, q.z - b.z) > K.SPELARE + K.BOLL_RADIE) continue; // bollen går under den som hoppar, och förbi den som står en våning upp
        const l = Math.hypot(b.vx, b.vz) || 1;
        q.vx += (b.vx / l) * K.BOLL_KRAFT;
        q.vz += (b.vz / l) * K.BOLL_KRAFT;
        q.tumlarTill = Math.max(q.tumlarTill, this.tid + 0.3);
        this._slapp(q);
        b.liv = 0;
        this.handelser.push({ typ: "träff", id: q.id, av: b.av, med: "boll", x: b.x, z: b.z });
        break;
      }
    }
    this.bollar = this.bollar.filter((b) => b.liv > 0);
  }

  /** Poängtavlan, bäst först. */
  tavla() {
    return [...this.spelare.values()].sort((a, b) => b.poang - a.poang || a.namn.localeCompare(b.namn, "sv"));
  }
}
