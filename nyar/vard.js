// Värdskärmen: kör spelet, visar det på tv:n och pratar med mobilerna.
import { skapaFyrverkeri } from "./fyrverkeri.js";
import { nyNyckel, skapaLas, vardNat } from "./nat.js";
import { teckning } from "./rita.js";
import * as S from "./spel.js";

const SPARAT = "nyar-vard";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const genitiv = (n) => (/[sxz]$/i.test(n) ? n : n + "s");
function slumpKod() { const s = "ABCDEFGHJKLMNPRSTUVXYZ"; let c = ""; for (let i = 0; i < 4; i++) c += s[Math.floor(Math.random() * s.length)]; return c; }
const STEG = { lobby: "", skriv: "Steg 1 av 5 · Skriv", rita: "Steg 2 av 5 · Rita", gissa: "Steg 3 av 5 · Gissa", topp: "Steg 4 av 5 · Resultat", avsloja: "Steg 4 av 5 · Avslöjande", par: "Steg 5 av 5 · Håll koll" };

export async function startaVard(app, { lokal, bas }) {
  document.body.classList.add("vard");
  const param = new URLSearchParams(location.search);

  // spelet sparas i webbläsaren efter varje ändring, så att det överlever att sidan laddas om mitt i
  let sparat = null;
  try { sparat = param.has("ny") ? null : JSON.parse(localStorage.getItem(SPARAT) || "null"); } catch (e) {}
  let kod = sparat?.kod || slumpKod(), nyckel = sparat?.nyckel || nyNyckel(), G = sparat?.G || S.nyttSpel();
  let sparaSnart = null;
  const spara = () => { clearTimeout(sparaSnart); sparaSnart = setTimeout(() => { try { localStorage.setItem(SPARAT, JSON.stringify({ kod, nyckel, G })); } catch (e) {} }, 150); };
  spara();
  const lank = `${bas}?spela=${kod}${lokal ? "&lokal=1" : ""}#k=${nyckel}`;
  const las = await skapaLas(nyckel);

  app.innerHTML = `<canvas id="himmel"></canvas>
    <div id="vard"><header><h1>Nyårslöftet 2027</h1><span class="steg"></span><span class="hoger"><button id="ljud">Ljud på</button><button id="nytt">Nytt spel</button></span></header>
    <div id="scen"></div><footer></footer></div><div id="natfel"></div><div id="ljudtips">Tryck var som helst för att sätta igång ljudet</div>`;
  const $ = (s) => app.querySelector(s);
  const scen = $("#scen"), fot = $("footer"), stegtext = $(".steg"), natfel = $("#natfel");
  const fyr = skapaFyrverkeri($("#himmel"));
  fyr.start();
  let qrSvg = "";
  try { const q = qrcode(0, "M"); q.addData(lank); q.make(); qrSvg = q.createSvgTag({ cellSize: 8, margin: 1, scalable: true }); } catch (e) {}

  // ---------- ljud ----------
  const forstaTryck = () => { if (fyr.ljud.starta()) $("#ljudtips").style.display = "none"; removeEventListener("pointerdown", forstaTryck); removeEventListener("keydown", forstaTryck); };
  addEventListener("pointerdown", forstaTryck);
  addEventListener("keydown", forstaTryck);
  $("#ljud").onclick = (e) => { e.target.textContent = fyr.ljud.av(fyr.ljud.pa) ? "Ljud på" : "Ljud av"; };
  $("#nytt").onclick = () => {
    if (G.fas !== "lobby" && !confirm("Börja om från början? Alla mål och teckningar försvinner.")) return;
    try { localStorage.removeItem(SPARAT); } catch (e) {}
    location.href = bas + "?host=1&ny=1" + (lokal ? "&lokal=1" : "");
  };

  // ---------- nätverk ----------
  const senastFyr = {}, skickat = new Map();
  const nat = vardNat(kod, las, {
    onOpen() { natfel.style.display = "none"; },
    onError(text) { natfel.textContent = text; natfel.style.display = "block"; },
    onClose(id) { if (G.spelare[id]) { S.lamna(G, id); andrat(); } },
    onMsg(id, m) {
      if (!m || typeof m !== "object") return;
      if (m.t === "hej") {
        const p = S.gaMed(G, id, m.namn);
        if (!p) { nat.send(id, { t: "nej", text: Object.keys(G.spelare).length >= S.MAX_SPELARE ? "Spelet är fullt." : "Skriv ett namn." }); return; }
        skickat.delete(id); // svara alltid på ett hej
        return andrat();
      }
      const p = G.spelare[id];
      if (!p) return;
      if (p.borta) { p.borta = false; andrat(); }
      if (m.t === "fyr") {
        const nu = Date.now();
        if (!S.kanSkjuta(G, id) || nu - (senastFyr[id] || 0) < 180) return;
        senastFyr[id] = nu;
        fyr.skjut({ x: Number(m.x) || 0, h: Number(m.h) || 0, farg: p.farg, namn: p.namn });
      } else if (m.t === "mal") { if (S.lamnaMal(G, id, m.text)) andrat(); }
      else if (m.t === "andra") { if (S.andraMal(G, id)) andrat(); }
      else if (m.t === "bild") { if (S.lamnaTeckning(G, id, m.streck)) andrat(); }
      else if (m.t === "gissa") { if (S.gissa(G, id, m.vem)) andrat(); }
    },
  }, lokal);

  // varje mobil får veta sitt eget läge när det ändras. Klockan under ritandet räknar mobilen själv.
  function skickaVyer() {
    const nu = Date.now();
    for (const id of Object.keys(G.spelare)) {
      const v = S.vy(G, id, nu), jamfor = JSON.stringify({ ...v, kvar: v.kvar > 0 ? Math.ceil(v.kvar / 20) : 0 }); // klockan stäms av var tjugonde sekund och när tiden är ute
      if (skickat.get(id) !== jamfor) { skickat.set(id, jamfor); nat.send(id, { t: "vy", v }); }
    }
  }

  // ---------- spelets gång ----------
  let vidareVid = 0; // klockslag då spelet går vidare av sig själv, eller 0
  function andrat() { spara(); rita(); skickaVyer(); }

  const HANDLING = {
    lobby: () => S.starta(G),
    skriv: () => S.tillRita(G, Date.now()),
    rita: () => {
      const l = S.ritlage(G, Date.now());
      if (l.allaInne || l.kvar <= 0) return S.tillGissa(G);
      G.ritStart = Date.now() - S.TID_RITA * 1000; // "Avsluta nu": tiden är ute, mobilerna lämnar in det de har och spelet går vidare strax
      return true;
    },
    gissa: () => S.nastaGissning(G),
    topp: () => S.tillAvsloja(G),
    avsloja: () => S.nastaAvsloja(G),
  };
  function vidare() {
    vidareVid = 0;
    if (HANDLING[G.fas]?.()) andrat();
  }
  addEventListener("keydown", (e) => {
    if ((e.code === "Space" || e.code === "Enter" || e.code === "ArrowRight") && !e.repeat) { const k = fot.querySelector(".knapp:not(.tyst):not(:disabled)"); if (k) { e.preventDefault(); k.click(); } }
  });

  // Sådant som går av sig självt: vidare när alla är klara, när tiden är ute och när alla gissat.
  setInterval(() => {
    const nu = Date.now();
    let villVidare = 0;
    if (G.fas === "skriv" && S.skrivlage(G).allaKlara) villVidare = 5000; // fem sekunders betänketid: den som ångrar sig hinner trycka på Ändra
    else if (G.fas === "rita") { const l = S.ritlage(G, nu); if (l.allaInne) villVidare = 1500; else if (l.kvar <= 0) villVidare = 4000; } // vänta lite på de sista teckningarna
    else if (G.fas === "gissa" && S.gissningslage(G).alla) villVidare = 2500;
    if (!villVidare) vidareVid = 0;
    else if (!vidareVid) vidareVid = nu + villVidare;
    else if (nu >= vidareVid) vidare();
    uppdatera(nu);
    skickaVyer();
    // lite fyrverkerier av sig själv i lobbyn och i slutet, så att himlen aldrig är tom
    if ((G.fas === "lobby" || G.fas === "par") && Math.random() < (G.fas === "par" ? 0.16 : 0.035)) fyr.skjut({ farg: S.FARGER[Math.floor(Math.random() * S.FARGER.length)] });
  }, 250);

  // ---------- det som visas ----------
  const chip = (p, klass = "") => `<span class="${klass}${p.borta ? " borta" : ""}" style="background:${p.farg}">${esc(p.namn)}</span>`;
  const spelare = () => Object.values(G.spelare).filter((p) => !p.askadare).sort((a, b) => a.nr - b.nr);
  let ritat = "";

  /** Bygger om skärmen när spelet bytt läge. Det som ändras ofta (klockor, antal) sköts av uppdatera(). */
  function rita() {
    const nyckel = [G.fas, G.nu, Object.values(G.spelare).map((p) => p.namn + p.borta + p.askadare + !!G.klara[p.id]).join(), Object.keys(G.teckningar).length].join("|");
    if (nyckel === ritat) return;
    ritat = nyckel;
    stegtext.textContent = STEG[G.fas];
    const litenQr = `<div class="qr liten">${qrSvg}</div>`;
    if (G.fas === "lobby") {
      const alla = spelare();
      scen.innerHTML = `<div style="text-align:center"><div class="qr">${qrSvg}</div><div class="mellantext" style="margin-top:1vw">Skanna för att vara med</div></div>
        <div class="panel" style="min-width:34vw"><h2>${alla.length ? `${alla.length} är med` : "Väntar på de första…"}</h2><div class="namnmoln">${alla.map((p) => chip(p)).join("")}</div>
        <div class="svag" style="font-size:1.3vw;margin-top:1.2vw">Skjut fyrverkerier från mobilen medan ni väntar!</div></div>`;
      fot.innerHTML = `<button class="knapp" id="ga" ${S.kanStarta(G) ? "" : "disabled"}>Starta</button><span class="info">${S.kanStarta(G) ? "" : `Minst ${S.MIN_SPELARE} spelare behövs`}</span>`;
    } else if (G.fas === "skriv") {
      scen.innerHTML = `<div class="papper vpapper"><h2>Under 2027 vill jag…</h2>Skriv ett nyårslöfte eller ett mål du har för 2027.\n\nSkriv på mobilen. Ingen brådska!</div>
        <div class="panel" style="min-width:30vw"><h2 id="rakna"></h2><div class="namnmoln">${spelare().map((p) => chip(p, G.klara[p.id] ? "" : "vantar")).join("")}</div>
        <div class="svag" style="font-size:1.2vw;margin-top:1.2vw">Ifyllt namn = klar. De som är klara får skjuta fyrverkerier.</div></div>${litenQr}`;
      fot.innerHTML = `<span class="info" id="vidareinfo"></span><button class="knapp tyst" id="ga">Gå vidare utan de som inte är klara</button>`;
    } else if (G.fas === "rita") {
      scen.innerHTML = `<div style="text-align:center"><div class="stortext">Rita målet du fick!</div><div class="mellantext">Du har fått någon annans mål. Vems det är får du inte veta.</div><div class="klocka" id="klocka"></div><div class="mellantext" id="rakna"></div></div>`;
      fot.innerHTML = `<button class="knapp tyst" id="ga">Avsluta ritandet nu</button>`;
    } else if (G.fas === "gissa") {
      scen.innerHTML = `<div class="teckning" id="bild"></div><div style="max-width:34vw;text-align:center"><div class="stortext">Vems mål är det här?</div>
        <div class="mellantext" style="margin-top:1vw">Gissa på mobilen vem målet tillhör.<br>Inte vem som ritade!</div><div class="mellantext" id="rakna" style="margin-top:2vw;font-weight:700"></div></div>`;
      $("#bild").append(teckning(G.teckningar[G.ko[G.nu]].streck, 900));
      fot.innerHTML = `<span class="info">Teckning ${G.nu + 1} av ${G.ko.length}</span><button class="knapp" id="ga">${G.nu + 1 < G.ko.length ? "Nästa teckning" : "Visa resultatet"}</button>`;
    } else if (G.fas === "topp") {
      const r = S.resultat(G), tre = r.filter((x) => x.plats <= 3).slice(0, 6), max = Math.max(1, r[0].poang);
      scen.innerHTML = `<div style="text-align:center"><div class="stortext" style="margin-bottom:2vw">Bäst på att gissa</div>
        <div class="pall">${tre.map((x) => `<div style="background:${x.farg};height:${10 + 16 * (x.poang / max)}vw"><b>${x.poang}</b><small>rätt</small>${esc(x.namn)}</div>`).join("")}</div></div>`;
      fot.innerHTML = `<button class="knapp" id="ga">Visa vems målen var</button>`;
    } else if (G.fas === "avsloja") {
      const a = S.avslojande(G);
      scen.innerHTML = `${a.streck.length ? `<div class="teckning" id="bild"></div>` : ""}
        <div style="display:flex;flex-direction:column;gap:1.4vw;align-items:center">
          <div class="papper vpapper"><h2>Under 2027 vill jag…</h2>${esc(a.mal)}\n<div class="fran">— ${esc(a.agareNamn)}</div></div>
          <div class="mellantext">${a.ritare ? `Ritat av ${esc(a.ritare)}. ` : "Ingen hann rita det här målet. "}${a.gissade ? (a.ratt.length ? `Rätt gissat av ${esc(a.ratt.join(", "))}.` : "Ingen gissade rätt!") : ""}</div>
        </div>`;
      if (a.streck.length) $("#bild").append(teckning(a.streck, 900));
      fot.innerHTML = `<span class="info">${a.nr} av ${a.av}</span><button class="knapp" id="ga">${a.nr < a.av ? "Nästa" : "Vem håller koll på vem?"}</button>`;
    } else {
      const par = S.parlista(G);
      scen.innerHTML = `<div style="text-align:center"><div class="stortext">Gott nytt år!</div><div class="mellantext" style="margin:.6vw 0 1.6vw">Under 2027 håller ni koll på varandra:</div>
        <div class="panel"><div class="parlista${par.length > 12 ? " manga" : ""}">${par.map((x) => `<div><b style="background:${x.farg}">${esc(x.bevakare)}</b><i>håller koll på</i>${esc(x.bevakad)}</div>`).join("")}</div></div></div>`;
      fot.innerHTML = `<span class="info">Målet och personen står på din mobil. Skjut på!</span>`;
    }
    const ga = $("#ga");
    if (ga) ga.onclick = vidare;
    uppdatera(Date.now());
  }

  function uppdatera(nu) {
    const rakna = $("#rakna");
    const kvarSek = vidareVid ? Math.max(0, Math.ceil((vidareVid - nu) / 1000)) : 0;
    if (G.fas === "skriv") {
      const l = S.skrivlage(G);
      if (rakna) rakna.textContent = `${l.klara} av ${l.totalt} är klara`;
      const info = $("#vidareinfo"), ga = $("#ga");
      if (info) info.textContent = l.allaKlara ? `Alla är klara! Går vidare om ${kvarSek}…` : "";
      if (ga) ga.style.display = !l.allaKlara && l.klara >= S.MIN_SPELARE ? "" : "none";
    } else if (G.fas === "rita") {
      const l = S.ritlage(G, nu), k = $("#klocka"), sek = Math.ceil(l.kvar);
      if (k) k.textContent = `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, "0")}`;
      if (rakna) rakna.textContent = l.kvar <= 0 ? "Tiden är ute! Samlar in teckningarna…" : `${l.inne} av ${l.totalt} har lämnat in`;
    } else if (G.fas === "gissa") {
      const l = S.gissningslage(G);
      if (rakna) rakna.textContent = l.alla ? "Alla har gissat!" : `${l.har} av ${l.ska} har gissat`;
    }
  }

  rita();
  skickaVyer();
  // krok för automatiska tester
  window.nyar = { get G() { return G; }, kod, lank, fyr, vidare, S };
}
