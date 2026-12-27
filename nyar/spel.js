// Nyårsspelet: regler och flöde. Ingen grafik och inget nätverk här, så att allt går att testa.
// Värddatorn kör det här och är den enda som bestämmer vad som händer. Tillståndet G är ren data
// (inga klasser), så att det kan sparas i webbläsaren och överleva att sidan laddas om.
//
// Faserna i tur och ordning:
//   lobby    alla går med och skjuter fyrverkerier
//   skriv    alla skriver sitt mål för 2027
//   rita     alla ritar någon annans mål, utan att veta vems det är
//   gissa    teckningarna visas en i taget och alla gissar vems mål det är
//   topp     de tre som gissade flest rätt
//   avsloja  varje teckning visas med vems målet var och vad det stod
//   par      alla får en person att hålla koll på under året

export const MIN_SPELARE = 3;
export const MAX_SPELARE = 40;
export const MAX_MAL = 220; // tecken i ett mål
export const MAX_NAMN = 14;
export const TID_RITA = 90; // sekunder
export const ANTAL_FARGER = 10; // färger i ritblocket
export const FARGER = ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#c77dff", "#ff924c", "#52e3c2", "#ff70a6", "#f9f871", "#9bf6ff", "#b9fbc0", "#ffadad"];

export function nyttSpel() {
  return {
    fas: "lobby",
    spelare: {}, // id -> { id, namn, farg, nr, askadare, borta }
    antal: 0,
    mal: {}, // id -> text
    klara: {}, // id -> true
    deltagare: [], // de som lämnade in ett mål och är med i resten av spelet
    uppdrag: {}, // ritarens id -> id på den vars mål ska ritas
    ritStart: 0, // klockslag (ms) då ritandet började
    teckningar: {}, // målägarens id -> { av: ritarens id, streck }
    ko: [], // målägare i den ordning teckningarna visas
    nu: 0, // vilken teckning som visas
    gissningar: {}, // målägarens id -> { gissarens id -> gissat id }
    par: {}, // bevakarens id -> id på den som ska bevakas
  };
}

// ---------- hjälpare ----------

export function stadaText(t, max) {
  return String(t ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max).trim();
}

export function blanda(lista, slump = Math.random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(slump() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Parar ihop alla i listan med någon annan i listan: ingen får sig själv, och alla blir valda exakt en gång.
 * Alla hamnar i en enda ring (A får B, B får C, … sista får A), i slumpad ordning.
 */
export function ring(lista, slump = Math.random) {
  const a = blanda(lista, slump), ut = {};
  if (a.length < 2) return ut;
  a.forEach((id, i) => { ut[id] = a[(i + 1) % a.length]; });
  return ut;
}

/** Tar emot streck från en mobil och släpper bara igenom det som ser ut som en teckning av rimlig storlek. */
export function rensaStreck(input) {
  const ut = [];
  let totalt = 0;
  if (!Array.isArray(input)) return ut;
  for (const s of input.slice(0, 500)) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2 || s.p.length % 2) continue;
    const p = s.p.slice(0, 4000).map((v) => Math.max(-50, Math.min(1400, Math.round(Number(v) || 0))));
    totalt += p.length;
    if (totalt > 20000) break;
    const c = Number(s.c) | 0, w = Number(s.w) | 0;
    ut.push({ e: s.e ? 1 : 0, c: c >= 0 && c < ANTAL_FARGER ? c : 0, w: w >= 0 && w <= 2 ? w : 1, p });
  }
  return ut;
}

const aktiva = (G) => Object.values(G.spelare).filter((p) => !p.askadare);
const namn = (G, id) => (G.spelare[id] ? G.spelare[id].namn : "?");

// ---------- lobby ----------

export function gaMed(G, id, onskatNamn) {
  const n = stadaText(onskatNamn, MAX_NAMN).replace(/\n/g, " ");
  let p = G.spelare[id];
  if (p) {
    p.borta = false;
    if (n && G.fas === "lobby") p.namn = n; // efter start står namnet fast, det syns i gissningarna
    return p;
  }
  if (!n || Object.keys(G.spelare).length >= MAX_SPELARE) return null;
  const nr = G.antal++;
  p = G.spelare[id] = { id, namn: n, farg: FARGER[nr % FARGER.length], nr, askadare: G.fas !== "lobby", borta: false };
  return p; // den som kommer efter start får titta på och skjuta fyrverkerier
}

/** Före start kan en spelare tas bort helt. Efter start markeras hen bara som borta. */
export function lamna(G, id) {
  const p = G.spelare[id];
  if (!p) return;
  if (G.fas === "lobby") delete G.spelare[id];
  else p.borta = true;
}

export function kanStarta(G) {
  return G.fas === "lobby" && aktiva(G).length >= MIN_SPELARE;
}

export function starta(G) {
  if (!kanStarta(G)) return false;
  G.fas = "skriv";
  return true;
}

// ---------- skriv ----------

export function lamnaMal(G, id, text) {
  const p = G.spelare[id], t = stadaText(text, MAX_MAL);
  if (G.fas !== "skriv" || !p || p.askadare || !t) return false;
  G.mal[id] = t;
  G.klara[id] = true;
  return true;
}

/** Ångra "klar" för att kunna ändra. Går bara så länge spelet inte gått vidare. */
export function andraMal(G, id) {
  if (G.fas !== "skriv" || !G.klara[id]) return false;
  delete G.klara[id];
  return true;
}

export function skrivlage(G) {
  const alla = aktiva(G);
  const vantarPa = alla.filter((p) => !G.klara[p.id] && !p.borta);
  const klara = alla.filter((p) => G.klara[p.id]);
  return { klara: klara.length, totalt: klara.length + vantarPa.length, vantarPa: vantarPa.map((p) => p.id), allaKlara: vantarPa.length === 0 && klara.length >= MIN_SPELARE };
}

// ---------- rita ----------

/** Går vidare till ritandet. De som inte lämnat något mål är inte med i resten. tid: klockslag i ms. */
export function tillRita(G, tid, slump = Math.random) {
  if (G.fas !== "skriv") return false;
  const med = aktiva(G).filter((p) => G.klara[p.id]).map((p) => p.id);
  if (med.length < MIN_SPELARE) return false;
  G.deltagare = med;
  for (const p of aktiva(G)) if (!G.klara[p.id]) p.askadare = true;
  G.uppdrag = ring(med, slump);
  G.teckningar = {};
  G.ritStart = tid;
  G.fas = "rita";
  return true;
}

export function lamnaTeckning(G, id, streck) {
  const agare = G.uppdrag[id];
  if (G.fas !== "rita" || !agare) return false;
  G.teckningar[agare] = { av: id, streck: rensaStreck(streck) };
  return true;
}

export function ritlage(G, tid) {
  const ritare = Object.keys(G.uppdrag);
  const inne = ritare.filter((id) => G.teckningar[G.uppdrag[id]]);
  return { inne: inne.length, totalt: ritare.length, kvar: Math.max(0, TID_RITA - (tid - G.ritStart) / 1000), saknas: ritare.filter((id) => !inne.includes(id)), allaInne: inne.length === ritare.length };
}

// ---------- gissa ----------

export function tillGissa(G, slump = Math.random) {
  if (G.fas !== "rita") return false;
  // tomma teckningar går inte att gissa på, men målen kommer ändå med i avslöjandet
  G.ko = blanda(G.deltagare.filter((a) => G.teckningar[a] && G.teckningar[a].streck.some((s) => !s.e)), slump);
  G.nu = 0;
  G.gissningar = {};
  G.fas = G.ko.length ? "gissa" : "topp";
  return true;
}

/** Vilka som ska gissa på den teckning som visas: alla deltagare utom den som målet tillhör. */
export function gissare(G) {
  const agare = G.ko[G.nu];
  return G.deltagare.filter((id) => id !== agare);
}

export function gissa(G, id, vem) {
  const agare = G.ko[G.nu];
  if (G.fas !== "gissa" || !gissare(G).includes(id) || vem === id || !G.deltagare.includes(vem)) return false;
  (G.gissningar[agare] ||= {})[id] = vem; // går att ändra tills nästa teckning visas
  return true;
}

export function gissningslage(G) {
  const agare = G.ko[G.nu], g = G.gissningar[agare] || {};
  const ska = gissare(G).filter((id) => !G.spelare[id].borta || g[id]);
  const har = ska.filter((id) => g[id]);
  return { nr: G.nu + 1, av: G.ko.length, har: har.length, ska: ska.length, alla: ska.length > 0 && har.length === ska.length };
}

export function nastaGissning(G) {
  if (G.fas !== "gissa") return false;
  G.nu++;
  if (G.nu >= G.ko.length) { G.fas = "topp"; G.nu = 0; }
  return true;
}

// ---------- topp ----------

export function poang(G) {
  const ut = {};
  for (const id of G.deltagare) ut[id] = 0;
  for (const [agare, g] of Object.entries(G.gissningar)) for (const [id, vem] of Object.entries(g)) if (vem === agare && id in ut) ut[id]++;
  return ut;
}

/** Alla deltagare, bäst först. Vid lika poäng delar man placering. */
export function resultat(G) {
  const p = poang(G);
  const lista = G.deltagare.map((id) => ({ id, namn: namn(G, id), farg: G.spelare[id].farg, poang: p[id] })).sort((a, b) => b.poang - a.poang || a.namn.localeCompare(b.namn, "sv"));
  lista.forEach((r, i) => { r.plats = i > 0 && lista[i - 1].poang === r.poang ? lista[i - 1].plats : i + 1; });
  return lista;
}

// ---------- avslöja ----------

/** Ordningen i avslöjandet: först teckningarna som visades, sedan mål som aldrig blev ritade. */
export function avslojningsko(G) {
  return [...G.ko, ...G.deltagare.filter((id) => !G.ko.includes(id))];
}

export function tillAvsloja(G) {
  if (G.fas !== "topp") return false;
  G.fas = "avsloja";
  G.nu = 0;
  return true;
}

export function avslojande(G) {
  const ko = avslojningsko(G), agare = ko[G.nu], t = G.teckningar[agare], g = G.gissningar[agare] || {};
  return {
    nr: G.nu + 1, av: ko.length, agare, agareNamn: namn(G, agare), mal: G.mal[agare] || "",
    streck: t ? t.streck : [], ritare: t ? namn(G, t.av) : null,
    ratt: Object.keys(g).filter((id) => g[id] === agare).map((id) => namn(G, id)),
    gissade: Object.keys(g).length,
  };
}

export function nastaAvsloja(G, slump = Math.random) {
  if (G.fas !== "avsloja") return false;
  G.nu++;
  if (G.nu >= avslojningsko(G).length) {
    G.par = ring(G.deltagare, slump);
    G.fas = "par";
    G.nu = 0;
  }
  return true;
}

export function parlista(G) {
  return G.deltagare.filter((id) => G.par[id]).map((id) => ({ bevakare: namn(G, id), bevakad: namn(G, G.par[id]), farg: G.spelare[id].farg }));
}

// ---------- vad en mobil ska visa ----------

/** Får spelaren skjuta fyrverkerier just nu? I lobbyn, när man skrivit klart, i slutet, och alltid som åskådare. */
export function kanSkjuta(G, id) {
  const p = G.spelare[id];
  if (!p) return false;
  return G.fas === "lobby" || G.fas === "par" || p.askadare || (G.fas === "skriv" && !!G.klara[id]);
}

/** Det enda en mobil får veta. Inget här avslöjar vems mål man ritar, eller vad andra skrivit, förrän det är dags. */
export function vy(G, id, tid) {
  const p = G.spelare[id];
  if (!p) return null;
  const v = { fas: G.fas, namn: p.namn, farg: p.farg, skjut: kanSkjuta(G, id) };
  if (p.askadare && G.fas !== "lobby") return { ...v, askadare: true };
  if (G.fas === "lobby") {
    v.antal = aktiva(G).length;
    v.minst = MIN_SPELARE;
  } else if (G.fas === "skriv") {
    const l = skrivlage(G);
    Object.assign(v, { klar: !!G.klara[id], text: G.mal[id] || "", klara: l.klara, totalt: l.totalt });
  } else if (G.fas === "rita") {
    const agare = G.uppdrag[id];
    Object.assign(v, { mal: G.mal[agare] || "", kvar: Math.round(ritlage(G, tid).kvar), inlamnad: !!G.teckningar[agare] });
  } else if (G.fas === "gissa") {
    const agare = G.ko[G.nu];
    Object.assign(v, {
      nr: G.nu + 1, av: G.ko.length, egen: agare === id,
      val: G.deltagare.filter((x) => x !== id).map((x) => ({ id: x, namn: namn(G, x) })).sort((a, b) => a.namn.localeCompare(b.namn, "sv")),
      gissat: (G.gissningar[agare] || {})[id] || null,
    });
  } else if (G.fas === "topp") {
    const r = resultat(G), jag = r.find((x) => x.id === id);
    Object.assign(v, { plats: jag.plats, poang: jag.poang, av: G.ko.filter((a) => a !== id).length }); // ens eget mål gick inte att gissa på
  } else if (G.fas === "avsloja") {
    const a = avslojande(G), g = (G.gissningar[a.agare] || {})[id];
    Object.assign(v, { nr: a.nr, av: a.av, agareNamn: a.agareNamn, mal: a.mal, egen: a.agare === id, ratt: g ? g === a.agare : null });
  } else if (G.fas === "par") {
    const vem = G.par[id];
    Object.assign(v, { vem: namn(G, vem), mal: G.mal[vem] || "" });
  }
  return v;
}
