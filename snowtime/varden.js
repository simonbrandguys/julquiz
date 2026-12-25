// Värdskärmen: kör spelet, ritar det på tv:n och pratar med mobilerna.
import * as THREE from "./lib/three.module.min.js";
import { BANOR, storlek as banstorlek } from "./banor.js";
import { byggDjur, namnskylt } from "./djur.js";
import { skapaLjud } from "./ljud.js";
import { byggHojd, byggPynt, byggStjarnhimmel } from "./pynt3d.js";
import { vardNat } from "./nat.js";
import { K, Spel } from "./sim.js";

const DT = 1 / 60;
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
function slumpKod() { const s = "ABCDEFGHJKLMNPRSTUVXYZ"; let c = ""; for (let i = 0; i < 4; i++) c += s[Math.floor(Math.random() * s.length)]; return c; }

export function startaVard(app, { lokal, bas }) {
  const param = new URLSearchParams(location.search);
  // samma kod om sidan laddas om, så att mobilerna hittar tillbaka. ?ny ger en ny kod.
  let kod = null;
  try { kod = param.has("ny") ? null : sessionStorage.getItem("snowtime-kod"); } catch (e) {}
  if (!kod) { kod = slumpKod(); try { sessionStorage.setItem("snowtime-kod", kod); } catch (e) {} }
  const lank = bas + "?spela=" + kod + (lokal ? "&lokal=1" : "");

  // ?bana=3 låser spelet till en bana (för test). Annars byts banan varje runda.
  const spel = new Spel(Math.random, param.has("bana") ? { bana: Number(param.get("bana")) } : {});
  const botar = new Set();
  const senasteN = new Map(); // senaste inmatningens löpnummer per spelare, så att gamla meddelanden kastas

  document.body.classList.add("vard");
  app.innerHTML = `<div id="hud">
      <div id="titel">SNOW TIME</div>
      <div id="besked"></div>
      <div id="stort"></div>
      <div id="tavla"></div>
      <div id="anslut"><div class="qr"></div></div>
      <div id="natfel"></div>
      <div id="ljudknappar"><button id="musikknapp">Musik på</button><button id="ljudknapp">Ljud på</button></div>
      <div id="ljudstart"><div><b>Tryck var som helst för att sätta igång ljudet</b></div></div>
    </div>`;
  const $ = (s) => app.querySelector(s);
  try { const qr = qrcode(0, "M"); qr.addData(lank); qr.make(); $(".qr").innerHTML = qr.createSvgTag({ cellSize: 8, margin: 1, scalable: true }); } catch (e) { $("#anslut").style.display = "none"; }

  // ---------- nätverk ----------
  const natfel = $("#natfel");
  const nat = vardNat(kod, {
    onOpen() { natfel.style.display = "none"; },
    onError(text) { natfel.textContent = text; natfel.style.display = "block"; },
    onClose(id) { spel.lamna(id); botar.delete(id); senasteN.delete(id); skickat.delete(id); },
    onMsg(id, m) {
      if (!m || typeof m !== "object") return;
      if (m.t === "hej") {
        const namn = String(m.namn || "").replace(/\s+/g, " ").trim().slice(0, 12);
        const p = spel.gaMed(id, namn, { djur: m.djur, hatt: m.hatt });
        if (!p) { nat.send(id, { t: "fullt" }); return; }
        if (m.bot) botar.add(id);
        senasteN.delete(id); // en mobil som anslutit på nytt börjar om sin numrering
        skickat.delete(id); // svara alltid på ett hej, även om inget ändrats
      } else if (m.t === "in") {
        const n = Number(m.n) || 0, forr = senasteN.get(id) || 0;
        if (n <= forr && forr - n < 1000) return; // äldre än det vi redan fått
        senasteN.set(id, n);
        spel.inmatning(id, { x: m.x, z: m.z, k: m.k, s: m.s, h: m.h, r: !!m.r });
      }
    },
  }, lokal);

  // varje mobil får veta sitt eget läge när det ändras
  const skickat = new Map();
  setInterval(() => {
    for (const p of spel.spelare.values()) {
      const m = { t: "du", farg: p.farg, djur: p.djur, hatt: p.hatt, poang: p.poang, status: p.status, fas: spel.fas, vann: spel.fas === "paus" && spel.vinnare === p.id };
      const s = JSON.stringify(m);
      if (skickat.get(p.id) !== s) { skickat.set(p.id, s); nat.send(p.id, m); }
    }
  }, 150);
  // testbottar ser inte tv:n, så de får veta var alla står
  setInterval(() => {
    if (!botar.size) return;
    nat.broadcast({
      t: "pos", b: spel.banaNr, s: Math.round(spel.skala * 100) / 100, f: spel.fas,
      p: [...spel.spelare.values()].map((p) => [p.id, Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, p.status === "inne" ? 1 : 0]),
    });
  }, 200);

  // ---------- scen ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  app.prepend(renderer.domElement);
  const scen = new THREE.Scene();
  scen.background = new THREE.Color(0x0b1d3a);
  scen.fog = new THREE.Fog(0x0b1d3a, 48, 120);
  const kamera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  scen.add(new THREE.HemisphereLight(0xdfefff, 0x35507a, 1.7));
  const sol = new THREE.DirectionalLight(0xffffff, 1.5);
  sol.position.set(8, 22, 10);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 60 });
  scen.add(sol);

  // banan: varje del av formen blir en isbit med snö ovanpå. Hela banan skalas när isen krymper.
  const snoMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const isMat = new THREE.MeshLambertMaterial({ color: 0x8ecae6 });
  const isFarg = new THREE.Color(0x8ecae6), varning = new THREE.Color(0xe63946);
  let plattform = null, ritadBana = -1;
  function byggBana(bana) {
    const g = new THREE.Group();
    for (const d of bana.delar) {
      const f = new THREE.Shape(); // formen ritas i ett plan där y = -z i världen
      if (d.t === "c") f.absarc(d.x, -d.z, d.r, 0, Math.PI * 2, false);
      else {
        const c = Math.cos(d.v || 0), s = Math.sin(d.v || 0);
        const horn = d.t === "p" ? d.p : [[-d.w / 2, -d.d / 2], [d.w / 2, -d.d / 2], [d.w / 2, d.d / 2], [-d.w / 2, d.d / 2]].map(([lx, lz]) => [d.x + lx * c - lz * s, d.z + lx * s + lz * c]);
        horn.forEach(([x, z], i) => (i ? f.lineTo(x, -z) : f.moveTo(x, -z)));
        f.closePath();
      }
      for (const h of bana.hal) { const p = new THREE.Path(); p.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true); f.holes.push(p); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 2.6, bevelEnabled: false, curveSegments: 40 }), [snoMat, isMat]);
      m.rotation.x = -Math.PI / 2;
      m.position.y = -2.6;
      m.receiveShadow = true;
      g.add(m);
    }
    bana.hojder.forEach((h, i) => g.add(byggHojd(h, i + spel.banaNr))); // plattformar och ramper krymper med isen
    return g;
  }
  // pyntet behåller sin storlek när isen krymper, så det ligger i en egen grupp och flyttas bara inåt
  let pyntGrupp = null;
  function visaBana() {
    if (ritadBana === spel.banaNr) return;
    for (const g of [plattform, pyntGrupp]) if (g) { scen.remove(g); g.traverse((o) => { if (o.geometry && !o.geometry.userData.delad) o.geometry.dispose(); }); }
    plattform = byggBana(spel.bana);
    pyntGrupp = new THREE.Group();
    spel.bana.pynt.forEach((p, i) => { const m = byggPynt(p, i + spel.banaNr); m.userData.plats = p; pyntGrupp.add(m); });
    scen.add(plattform, pyntGrupp);
    ritadBana = spel.banaNr;
  }
  const himmel = byggStjarnhimmel();
  scen.add(himmel.grupp);
  const hav = new THREE.Mesh(new THREE.CircleGeometry(120, 48), new THREE.MeshLambertMaterial({ color: 0x12305e }));
  hav.rotation.x = -Math.PI / 2;
  hav.position.y = K.BOTTEN - 1;
  scen.add(hav);

  // snöfall
  const FLINGOR = 500, fl = new Float32Array(FLINGOR * 3);
  for (let i = 0; i < FLINGOR; i++) { fl[i * 3] = (Math.random() - 0.5) * 50; fl[i * 3 + 1] = Math.random() * 26 - 6; fl[i * 3 + 2] = (Math.random() - 0.5) * 40; }
  const flGeo = new THREE.BufferGeometry();
  flGeo.setAttribute("position", new THREE.BufferAttribute(fl, 3));
  scen.add(new THREE.Points(flGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.8 })));

  const figurer = new Map(); // id -> { grupp, kropp, namn }
  const bollMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const bollGeo = new THREE.SphereGeometry(K.BOLL_RADIE, 12, 8);
  const klotGeo = new THREE.IcosahedronGeometry(1, 2);
  const klotMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff, flatShading: true });
  let bollNat = [];
  const klotNat = new Map(); // klotets id -> mesh
  const puffar = []; // små snömoln vid träffar

  function puff(x, y, z, stor) {
    const m = new THREE.Mesh(bollGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    m.position.set(x, y, z);
    m.userData = { liv: 0.35, stor };
    scen.add(m);
    puffar.push(m);
  }

  function storlek() {
    renderer.setSize(innerWidth, innerHeight);
    kamera.aspect = innerWidth / innerHeight;
    // hela plattformen ska synas även på smala skärmar
    const bak = Math.max(1, 1.78 / kamera.aspect);
    kamera.position.set(0, 31 * bak, 26 * bak);
    kamera.lookAt(0, 0, 1.3);
    kamera.updateProjectionMatrix();
  }
  addEventListener("resize", storlek);
  storlek();

  // ---------- text på skärmen ----------
  const besked = $("#besked"), stort = $("#stort"), tavla = $("#tavla");
  function text(t) { const e = document.createElement("span"); e.textContent = t; return e.innerHTML; }
  function ritaHud() {
    const alla = spel.tavla();
    tavla.innerHTML = `<div class="rubrik">Poäng</div>` + (alla.length
      ? alla.map((p) => `<div class="rad ${p.status === "inne" ? "" : "ute"}"><span class="prick" style="background:${hex(p.farg)}"></span><span class="namn">${text(p.namn)}</span><span class="poang">${p.poang}</span></div>`).join("")
      : `<div class="rad" style="opacity:.7">Ingen har gått med än</div>`);
    const kvar = spel.inne().length;
    if (spel.fas === "väntar") {
      besked.textContent = alla.length ? "Övning. Rundan börjar när en till går med." : "Väntar på spelare";
      forraSiffra = 0;
      stort.innerHTML = "";
    } else if (spel.fas === "nedräkning") {
      besked.textContent = `Runda ${spel.runda} · ${spel.bana.namn}`;
      const siffra = Math.max(1, Math.ceil(K.NEDRAKNING - spel.fastid));
      stort.innerHTML = `${siffra}<small>${text(spel.bana.namn)}</small>`;
      if (siffra !== forraSiffra) { forraSiffra = siffra; ljud.spela("tick"); }
    } else if (spel.fas === "spelar") {
      const krymper = spel.fastid > K.KRYMP_START && spel.skala > K.MINSKALA;
      besked.textContent = `${spel.bana.namn} · ${kvar} kvar` + (krymper ? " · Isen krymper!" : "");
      stort.innerHTML = spel.fastid < 0.8 ? "KÖR!" : "";
      if (forraSiffra) { forraSiffra = 0; ljud.spela("kor"); }
    } else {
      const v = spel.vinnare && spel.spelare.get(spel.vinnare);
      besked.textContent = `Runda ${spel.runda} är slut`;
      stort.innerHTML = v ? `${text(v.namn)} vann!<small>Sist kvar på isen</small>` : `Ingen vann<small>Alla ramlade av</small>`;
    }
  }
  let forraSiffra = 0;
  setInterval(ritaHud, 120);

  // ---------- ljud ----------
  // webbläsaren släpper inte fram ljud förrän någon har tryckt på sidan
  const ljud = skapaLjud();
  const ljudstart = $("#ljudstart"), musikknapp = $("#musikknapp"), ljudknapp = $("#ljudknapp");
  function forstaTryck() {
    if (ljud.starta()) ljudstart.style.display = "none";
    removeEventListener("pointerdown", forstaTryck);
    removeEventListener("keydown", forstaTryck);
  }
  addEventListener("pointerdown", forstaTryck);
  addEventListener("keydown", forstaTryck);
  musikknapp.onclick = () => { musikknapp.textContent = ljud.musik(!ljud.musikPa) ? "Musik på" : "Musik av"; };
  ljudknapp.onclick = () => { ljudknapp.textContent = ljud.ljud(!ljud.ljudPa) ? "Ljud på" : "Ljud av"; };
  const LJUD = { knuff: "knuff", kast: "kast", plask: "plask", hopp: "hopp", landa: "landa", fall: "fall", ute: "ute", klot: "klot", klotfall: "klotfall", krymper: "krymper", kom: "kom", gick: "gick", vinst: "vinst", oavgjort: "oavgjort" };

  // ---------- huvudloopen ----------
  let ack = 0, forra = performance.now(), nu = 0;
  function bild(tid) {
    const dt = Math.min(0.1, (tid - forra) / 1000);
    forra = tid;
    ack += dt;
    while (ack >= DT) { spel.steg(DT); ack -= DT; }
    rita(dt);
    requestAnimationFrame(bild);
  }

  function rita(dt) {
    nu += dt;
    for (const h of spel.handelser) {
      if (h.typ === "träff") ljud.spela(h.med === "boll" ? "traffBoll" : "traffKnuff");
      else if (LJUD[h.typ]) ljud.spela(LJUD[h.typ]);
      if (h.typ === "träff" && h.med === "boll") for (let i = 0; i < 5; i++) puff(h.x + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, h.z + (Math.random() - 0.5) * 0.6, 1.5);
      if (h.typ === "plask") for (let i = 0; i < 4; i++) puff(h.x + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.6, h.z + (Math.random() - 0.5) * 0.5, 1.2);
      if (h.typ === "klotfall") for (let i = 0; i < 8; i++) puff(h.x + (Math.random() - 0.5) * h.r, Math.random() * h.r, h.z + (Math.random() - 0.5) * h.r, 2 + h.r);
    }
    spel.handelser.length = 0;

    visaBana();
    plattform.scale.set(spel.skala, 1, spel.skala);
    for (const m of pyntGrupp.children) m.position.set(m.userData.plats.x * spel.skala, 0, m.userData.plats.z * spel.skala);
    himmel.ror(nu);
    const krymper = spel.fas === "spelar" && spel.fastid > K.KRYMP_START && spel.skala > K.MINSKALA;
    isMat.color.copy(isFarg).lerp(varning, krymper ? 0.5 + 0.5 * Math.sin(nu * 8) : 0); // kanten blinkar rött när isen krymper

    // spelare
    const mjuk = 1 - Math.exp(-22 * dt);
    for (const p of spel.spelare.values()) {
      let f = figurer.get(p.id);
      const utseende = p.namn + "/" + p.djur + "/" + p.hatt;
      if (!f || f.utseende !== utseende) {
        if (f) scen.remove(f.grupp);
        const grupp = new THREE.Group(), kropp = byggDjur(p.djur, p.farg, p.hatt);
        kropp.scale.setScalar(1.5);
        grupp.add(kropp, namnskylt(p.namn, p.farg));
        scen.add(grupp);
        f = { grupp, kropp, utseende };
        figurer.set(p.id, f);
      }
      const syns = p.status === "inne" || p.status === "faller";
      f.grupp.visible = syns;
      if (!syns) continue;
      f.grupp.position.set(p.x, p.y, p.z);
      let d = p.riktning - f.grupp.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.grupp.rotation.y += d * mjuk;
      const fart = Math.hypot(p.vx, p.vz);
      if (p.status === "faller") {
        f.kropp.rotation.x += dt * 9;
        f.kropp.rotation.z += dt * 5;
      } else if (spel.tid < p.tumlarTill) {
        f.kropp.rotation.x -= dt * 14;
        f.kropp.position.y = 0.45;
        f.kropp.rotation.z = 0;
      } else {
        f.kropp.rotation.x *= 1 - mjuk;
        f.kropp.position.y = spel.fas === "paus" && spel.vinnare === p.id ? Math.abs(Math.sin(nu * 7)) * 0.7 : 0; // vinnaren hoppar
        f.kropp.rotation.z = fart > 1 ? Math.sin(nu * 14) * 0.14 : 0;
      }
    }
    for (const [id, f] of figurer) if (!spel.spelare.has(id)) { scen.remove(f.grupp); figurer.delete(id); }

    // kastade snöbollar
    while (bollNat.length < spel.bollar.length) { const m = new THREE.Mesh(bollGeo, bollMat); m.castShadow = true; scen.add(m); bollNat.push(m); }
    bollNat.forEach((m, i) => {
      const b = spel.bollar[i];
      m.visible = !!b;
      if (b) m.position.set(b.x, b.y, b.z);
    });

    // rullade snöklot
    for (const k of spel.klot) {
      let m = klotNat.get(k.id);
      if (!m) { m = new THREE.Mesh(klotGeo, klotMat); m.castShadow = m.receiveShadow = true; scen.add(m); klotNat.set(k.id, m); }
      m.position.set(k.x, k.r * 0.92, k.z);
      m.scale.setScalar(k.r);
      m.rotation.x = k.rullat / Math.max(0.3, k.r);
      m.rotation.z = k.id * 1.7;
    }
    for (const [id, m] of klotNat) if (!spel.klot.some((k) => k.id === id)) { scen.remove(m); klotNat.delete(id); }

    for (let i = puffar.length - 1; i >= 0; i--) {
      const m = puffar[i];
      m.userData.liv -= dt;
      m.scale.addScalar(dt * 4 * m.userData.stor);
      m.material.opacity = Math.max(0, m.userData.liv / 0.35) * 0.9;
      if (m.userData.liv <= 0) { scen.remove(m); m.material.dispose(); puffar.splice(i, 1); }
    }

    const pos = flGeo.attributes.position;
    for (let i = 0; i < FLINGOR; i++) {
      let y = pos.getY(i) - dt * (1.2 + (i % 5) * 0.25);
      if (y < -6) y = 20;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(nu * 0.6 + i) * dt * 0.25);
    }
    pos.needsUpdate = true;

    renderer.render(scen, kamera);
  }

  // krok för automatiska tester: stega spelet och rita en bild utan att vänta på klockan
  window.snowtime = { spel, kod, ljud, steg(sek) { for (let i = 0; i < Math.round(sek / DT); i++) spel.steg(DT); rita(Math.min(sek, 0.05)); ritaHud(); } };
  if (!param.has("stilla")) requestAnimationFrame(bild);
}
