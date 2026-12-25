// Mobilens kontroll: spak till vänster, knappar till höger. Mobilen visar inget av själva spelet,
// den skickar bara vad spelaren vill göra till värddatorn.
import { spelarNat } from "./nat.js";

const NAMN_MAX = 12;
const minne = {
  las(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  spara(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  tal(k) { const v = this.las(k); return v === null || v === "" || !Number.isInteger(Number(v)) ? null : Number(v); },
};
const hex = (n) => "#" + n.toString(16).padStart(6, "0");

export function startaMobil(app, { kod, lokal }) {
  // samma mobil och samma spelkod: man är samma spelare även om sidan laddas om
  let id = minne.las("snowtime-id-" + kod);
  if (!id) { id = "c" + Math.random().toString(36).slice(2, 12); minne.spara("snowtime-id-" + kod, id); }
  let namn = minne.las("snowtime-namn") || "";
  let djur = minne.tal("snowtime-djur"), hatt = minne.tal("snowtime-hatt");

  // uppkopplingen skapas en gång och lever kvar när man byter mellan kontrollen och gubbvalet
  let nat = null, ansluten = false, jag = null;
  let vidLage = () => {}, vidText = () => {};
  const hej = () => nat && nat.send({ t: "hej", namn, djur, hatt }, true);
  function anslut() {
    if (nat) return;
    nat = spelarNat(kod, id, {
      onOpen() { ansluten = true; hej(); },
      onClose() { ansluten = false; vidText("Tappade kontakten. Ansluter igen…"); },
      onError(text) { vidText(text); },
      onMsg(m) {
        if (!m) return;
        if (m.t === "du") { const forr = jag; jag = m; vidLage(m, forr); }
        else if (m.t === "fullt") vidText("Spelet är fullt.");
      },
    }, lokal);
    setInterval(() => { if (ansluten && !jag) hej(); }, 2500);
  }

  function namnruta() {
    app.innerHTML = `<div class="mitt"><h1>SNOW TIME</h1><div class="kort"><b>Vad heter du?</b>
      <input id="namn" type="text" maxlength="${NAMN_MAX}" placeholder="Ditt namn" autocomplete="off" autocapitalize="words" enterkeyhint="done">
      <button class="knapp" id="ga">Vidare</button><span class="svag">Spelkod ${kod}</span></div></div>`;
    const ruta = document.getElementById("namn");
    ruta.value = namn;
    const ga = () => {
      namn = ruta.value.replace(/\s+/g, " ").trim().slice(0, NAMN_MAX);
      if (!namn) return;
      minne.spara("snowtime-namn", namn);
      ruta.blur(); // stäng tangentbordet innan nästa skärm ritas
      valj();
    };
    document.getElementById("ga").onclick = ga;
    ruta.addEventListener("keydown", (e) => { if (e.key === "Enter") ga(); });
  }

  async function valj() {
    vidLage = vidText = () => {};
    const { visaValj } = await import("./valj.js");
    visaValj(app, { djur, hatt, farg: jag ? jag.farg : null }, (val) => {
      djur = val.djur;
      hatt = val.hatt;
      minne.spara("snowtime-djur", String(djur));
      minne.spara("snowtime-hatt", String(hatt));
      kontroll();
    });
  }

  function kontroll() {
    app.innerHTML = `<div id="kontroll">
      <div id="topp">
        <div class="vem"><span class="prick"></span><span class="namn"></span><span class="poang"></span><button id="byt">Byt gubbe</button></div>
        <div class="lage">Ansluter…</div>
      </div>
      <div id="ytor">
        <div id="spakyta"><div class="tips">Dra här för att gå</div><div id="spak"><i></i></div></div>
        <div id="knappar">
          <button id="knuff">Knuffa</button>
          <button id="boll">Snöboll</button>
          <button id="hopp">Hoppa</button>
          <button id="rulla">Rulla<small>håll inne</small></button>
        </div>
      </div></div>`;
    const $ = (s) => app.querySelector(s);
    const rot = $("#kontroll"), lage = $(".lage");
    // efter att man skrivit sitt namn kan sidan ligga kvar förskjuten bakom tangentbordet: tillbaka högst upp
    document.activeElement?.blur?.();
    for (const ms of [0, 150, 600]) setTimeout(() => { scrollTo(0, 0); window.matSkarm?.(); }, ms);
    $(".namn").textContent = namn;

    const ut = { x: 0, z: 0, k: 0, s: 0, h: 0, r: false };
    let n = Number(minne.las("snowtime-n-" + kod)) || 0, andrad = true, senastSkickat = 0;

    vidText = (t) => { lage.textContent = t; };
    vidLage = (m, forr) => {
      $(".prick").style.background = hex(m.farg);
      $(".poang").textContent = m.poang + " p";
      rot.classList.toggle("ute", m.status !== "inne");
      lage.textContent = {
        inne: m.fas === "väntar" ? "Övning: väntar på fler spelare" : m.fas === "nedräkning" ? "Gör dig redo!" : m.fas === "paus" ? (m.vann ? "Du vann rundan!" : "Rundan är slut") : "Knuffa ner de andra!",
        faller: "Aaaah!",
        ute: m.fas === "väntar" ? "Du ramlade av" : "Du är ute. Ny runda strax.",
        väntar: "Du kommer med i nästa runda",
      }[m.status] || "";
      if (forr && forr.status === "inne" && m.status === "faller") navigator.vibrate?.([80, 40, 160]);
      if (m.vann && !(forr && forr.vann)) navigator.vibrate?.([60, 60, 60, 60, 200]);
    };
    anslut();
    if (ansluten) hej(); // skickar namn, djur och hatt på nytt om man just bytt
    if (jag) vidLage(jag, jag);

    function skicka(viktigt) {
      if (!ansluten) return;
      nat.send({ t: "in", n: ++n, x: Math.round(ut.x * 100) / 100, z: Math.round(ut.z * 100) / 100, k: ut.k, s: ut.s, h: ut.h, r: ut.r ? 1 : 0 }, viktigt);
      andrad = false;
      senastSkickat = performance.now();
      if (n % 50 === 0) minne.spara("snowtime-n-" + kod, String(n + 100)); // så att numreringen fortsätter uppåt efter en omladdning
    }
    // spakens läge skickas högst 15 gånger i sekunden, och ett livstecken var halv sekund
    const inKlocka = setInterval(() => {
      const nu = performance.now();
      if ((andrad && nu - senastSkickat > 66) || nu - senastSkickat > 500) skicka(false);
    }, 33);

    // ---- spaken ----
    const yta = $("#spakyta"), spak = $("#spak"), knopp = spak.firstElementChild;
    let finger = null, start = null;
    const RACK = 55;
    yta.addEventListener("pointerdown", (e) => {
      if (finger !== null) return;
      finger = e.pointerId;
      yta.setPointerCapture(finger);
      const r = yta.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY };
      spak.style.display = "block";
      spak.style.left = e.clientX - r.left + "px";
      spak.style.top = e.clientY - r.top + "px";
      $(".tips").style.display = "none";
      vaken();
    });
    yta.addEventListener("pointermove", (e) => {
      if (e.pointerId !== finger) return;
      let dx = (e.clientX - start.x) / RACK, dy = (e.clientY - start.y) / RACK;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      ut.x = dx; // uppåt på mobilen är bortåt på tv:n
      ut.z = dy;
      andrad = true;
      knopp.style.transform = `translate(${dx * RACK}px, ${dy * RACK}px)`;
    });
    const slapp = (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      ut.x = ut.z = 0;
      spak.style.display = "none";
      knopp.style.transform = "";
      skicka(true); // att man släppt får inte tappas, annars fortsätter gubben gå
    };
    yta.addEventListener("pointerup", slapp);
    yta.addEventListener("pointercancel", slapp);

    // ---- knapparna ----
    function tryck(sel, ner, upp) {
      const b = $(sel);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add("nere"); ner(); vaken(); });
      const s = () => { b.classList.remove("nere"); upp?.(); };
      b.addEventListener("pointerup", s);
      b.addEventListener("pointercancel", s);
    }
    tryck("#knuff", () => { ut.k++; skicka(true); navigator.vibrate?.(15); });
    tryck("#boll", () => { ut.s++; skicka(true); navigator.vibrate?.(15); });
    tryck("#hopp", () => { ut.h++; skicka(true); navigator.vibrate?.(15); });
    tryck("#rulla", () => { ut.r = true; skicka(true); }, () => { ut.r = false; skicka(true); });
    $("#byt").addEventListener("click", () => {
      ut.x = ut.z = 0; ut.r = false;
      skicka(true);
      clearInterval(inKlocka);
      minne.spara("snowtime-n-" + kod, String(n + 100));
      valj();
    });

    // håll skärmen tänd medan man spelar
    let las = null;
    async function vaken() { if (!las && navigator.wakeLock) { try { las = await navigator.wakeLock.request("screen"); las.addEventListener("release", () => (las = null)); } catch (e) {} } }
  }

  document.addEventListener("contextmenu", (e) => e.preventDefault());
  if (!namn) namnruta();
  else if (djur === null || hatt === null) valj();
  else kontroll();
}
