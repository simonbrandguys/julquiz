// Mobilen: visar det värden säger att den ska visa, och skickar tillbaka det spelaren gör.
import { skapaLas, spelarNat } from "./nat.js";
import { FARGER, FARGNAMN, TJOCKLEK, ritblock } from "./rita.js";

const MAX_MAL = 220, MAX_NAMN = 14, TID_RITA = 90;
const minne = {
  las(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  spara(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  bort(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const genitiv = (n) => (/[sxz]$/i.test(n) ? n : n + "s");

export async function startaMobil(app, { kod, nyckel, lokal }) {
  // ?test=a i adressen ger en egen spelare per flik, så att flera "mobiler" kan testas i samma webbläsare
  const flik = new URLSearchParams(location.search).get("test") || "";
  kod = kod + flik; // används bara i namnen på det som sparas nedan
  const spelkod = kod.slice(0, 4);
  // samma mobil och samma spelkod: man är samma spelare även om sidan laddas om
  let id = minne.las("nyar-id-" + kod);
  if (!id) { id = "m" + Math.random().toString(36).slice(2, 12); minne.spara("nyar-id-" + kod, id); }
  let namn = minne.las("nyar-namn" + flik) || "";
  let ritSlut = 0;
  let nat = null, ansluten = false, V = null, skarm = "", stada = null;

  function namnruta(fel = "") {
    skarm = "namn";
    app.innerHTML = `<div class="mitt"><h1>Gott nytt år!</h1><div class="ruta"><b>Vad heter du?</b>
      <input id="namn" type="text" maxlength="${MAX_NAMN}" placeholder="Ditt namn" autocomplete="off" autocapitalize="words" enterkeyhint="done">
      <button class="knapp" id="ga">Gå med</button>${fel ? `<span style="color:#ffb4b4">${esc(fel)}</span>` : ""}</div></div>`;
    const ruta = app.querySelector("#namn");
    ruta.value = namn;
    const ga = () => {
      const n = ruta.value.replace(/\s+/g, " ").trim().slice(0, MAX_NAMN);
      if (!n) return;
      namn = n;
      minne.spara("nyar-namn" + flik, namn);
      ruta.blur();
      app.innerHTML = `<div class="mitt"><div class="svag">Ansluter…</div></div>`;
      skarm = "";
      anslut();
    };
    app.querySelector("#ga").onclick = ga;
    ruta.addEventListener("keydown", (e) => { if (e.key === "Enter") ga(); });
  }

  const las = await skapaLas(nyckel).catch(() => null);
  if (!las) { app.innerHTML = `<div class="mitt"><div class="ruta">QR-koden gick inte att läsa. Skanna den igen från skärmen.</div></div>`; return; }

  const skicka = (m, snabbt) => nat && nat.send(m, snabbt);
  const hej = () => skicka({ t: "hej", namn });
  function anslut() {
    if (nat) { hej(); return; }
    nat = spelarNat(spelkod, id, las, {
      onOpen() { ansluten = true; hej(); },
      onClose() { ansluten = false; },
      onError() {},
      onMsg(m) {
        if (!m) return;
        if (m.t === "vy") { V = m.v; visa(); }
        else if (m.t === "nej") namnruta(m.text || "Det gick inte att gå med.");
      },
    }, lokal);
    setInterval(() => { if (ansluten) (V ? skicka({ t: "puls" }, true) : hej()); }, 4000);
  }

  // ---------- gemensamma delar ----------

  const topp = (lage = "") => `<div class="topp"><span class="prick" style="background:${V.farg}"></span><span class="namn">${esc(V.namn)}</span><span class="lage">${esc(lage)}</span></div>`;
  const sattLage = (t) => { const e = app.querySelector(".topp .lage"); if (e) e.textContent = t; };

  /** Avfyrningsytan: tryck eller svep uppåt. Var man trycker avgör var raketen hamnar på tv:n, och ett långt svep ger en hög raket. */
  function ramp(text) {
    const r = document.createElement("div");
    r.className = "ramp";
    r.innerHTML = `<div class="tips">${text}</div>`;
    let start = null, senast = 0;
    r.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY }; try { r.setPointerCapture(e.pointerId); } catch (x) {} });
    r.addEventListener("pointerup", (e) => {
      if (!start) return;
      const ruta = r.getBoundingClientRect(), drag = start.y - e.clientY, nu = Date.now();
      const x = Math.min(1, Math.max(0, (start.x - ruta.left) / ruta.width));
      const h = drag > 25 ? Math.min(1, drag / (ruta.height * 0.8)) : 0.35 + Math.random() * 0.6;
      start = null;
      if (nu - senast < 220) return; // högst några raketer i sekunden
      senast = nu;
      skicka({ t: "fyr", x: Math.round(x * 100) / 100, h: Math.round(h * 100) / 100 }, true);
      const i = document.createElement("i");
      i.style.left = x * 100 + "%";
      i.style.bottom = "8px";
      r.append(i);
      setTimeout(() => i.remove(), 500);
      navigator.vibrate?.(12);
    });
    r.addEventListener("pointercancel", () => { start = null; });
    return r;
  }

  function byt(nyckel, html, rullar) {
    stada?.();
    stada = null;
    skarm = nyckel;
    document.activeElement?.blur?.();
    app.innerHTML = `<div class="skarm${rullar ? " rullar" : ""}">${html}</div>`;
    for (const ms of [0, 200, 600]) setTimeout(() => { if (!document.querySelector("textarea:focus")) scrollTo(0, 0); window.matSkarm?.(); }, ms);
    return app.querySelector(".skarm");
  }

  // ---------- skärmarna ----------

  function visa() {
    if (skarm === "namn" || !V) return;
    if (V.askadare) return visaRamp("ask", "Spelet har redan börjat", "Du kan ändå skjuta fyrverkerier. Tryck eller svep uppåt!");
    ({ lobby: visaLobby, skriv: visaSkriv, rita: visaRita, gissa: visaGissa, topp: visaTopp, avsloja: visaAvsloja, par: visaPar })[V.fas]?.();
  }

  function visaRamp(nyckel, lage, tips) {
    if (skarm !== nyckel) byt(nyckel, topp(lage)).append(ramp(tips));
    sattLage(lage);
  }

  function visaLobby() {
    const lage = V.antal < V.minst ? `${V.antal} är med · minst ${V.minst} behövs` : `${V.antal} är med · väntar på start`;
    visaRamp("lobby", lage, "Du är med!<br>Tryck eller svep uppåt för att skjuta fyrverkerier på skärmen.");
  }

  function visaSkriv() {
    const lage = `${V.klara} av ${V.totalt} klara`;
    if (!V.klar) {
      if (skarm !== "skriv") {
        const s = byt("skriv", `${topp(lage)}
          <div class="rubrik">Skriv ett nyårslöfte eller ett mål du har för 2027</div>
          <div class="papper brev"><h2>Under 2027 vill jag…</h2><textarea maxlength="${MAX_MAL}" placeholder="…"></textarea><span class="antal"></span></div>
          <button class="knapp" id="klar">Klar</button>`);
        const ruta = s.querySelector("textarea"), knapp = s.querySelector("#klar"), antal = s.querySelector(".antal");
        ruta.value = minne.las("nyar-utkast-" + kod) ?? V.text ?? "";
        const andrad = () => { knapp.disabled = !ruta.value.trim(); antal.textContent = `${ruta.value.length}/${MAX_MAL}`; minne.spara("nyar-utkast-" + kod, ruta.value); };
        ruta.addEventListener("input", andrad);
        andrad();
        knapp.onclick = () => { if (ruta.value.trim()) { ruta.blur(); skicka({ t: "mal", text: ruta.value }); knapp.disabled = true; knapp.textContent = "Skickar…"; } };
      }
    } else if (skarm !== "klar") {
      const s = byt("klar", `${topp(lage)}
        <div class="papper litetbrev"><h2>Under 2027 vill jag…</h2><div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(V.text)}</div></div>
        <div class="rad"><button class="knapp tyst" id="andra">Ändra</button></div>
        <div class="rubrik">Inlämnat! Skjut fyrverkerier medan du väntar på de andra.</div>`);
      s.append(ramp("Tryck eller svep uppåt"));
      s.querySelector("#andra").onclick = () => skicka({ t: "andra" });
    }
    sattLage(lage);
  }

  function visaRita() {
    if (V.inlamnad) {
      if (skarm !== "ritat") byt("ritat", `${topp()}<div class="stor"><b>Inlämnad!</b><div>Titta på skärmen.</div></div>`);
      return;
    }
    // värden kan korta tiden (om ritandet avslutas i förtid): följ värdens klocka om den skiljer sig mycket
    const nySlut = Date.now() + V.kvar * 1000;
    if (skarm !== "rita" || Math.abs(nySlut - ritSlut) > 2500) ritSlut = nySlut;
    if (skarm === "rita") return;
    const s = byt("rita", `${topp("1:30")}
      <div class="uppdrag"><small>Rita det här målet. Du har en och en halv minut.</small>${esc(V.mal)}</div>
      <div class="tid"><i></i></div>
      <div class="ritplats"></div>
      <div class="farger">${FARGER.map((f, i) => `<button data-f="${i}" style="background:${f}" aria-label="${FARGNAMN[i]}"></button>`).join("")}</div>
      <div class="verktyg">
        ${TJOCKLEK.map((t, i) => `<button data-t="${i}" aria-label="${["Tunn", "Mellan", "Tjock"][i]} penna"><span class="punkt" style="width:${5 + i * 6}px;height:${5 + i * 6}px"></span></button>`).join("")}
        <button id="sudd">Sudd</button><button id="angra">Ångra</button><button id="rensa">Rensa</button><button id="klar" class="klar">Klar</button>
      </div>`);
    const sparat = "nyar-streck-" + kod;
    let gamla = [];
    try { const g = JSON.parse(minne.las(sparat) || "null"); if (g && g.mal === V.mal) gamla = g.streck; } catch (e) {}
    const block = ritblock(s.querySelector(".ritplats"), gamla);
    block.penna(0);
    const markera = () => {
      const v = block.val;
      s.querySelectorAll(".farger button").forEach((b) => b.classList.toggle("vald", v.verktyg === 0 && Number(b.dataset.f) === v.farg));
      s.querySelectorAll(".verktyg button[data-t]").forEach((b) => b.classList.toggle("vald", Number(b.dataset.t) === v.tjock));
      s.querySelector("#sudd").classList.toggle("vald", v.verktyg === 1);
    };
    s.querySelectorAll(".farger button").forEach((b) => (b.onclick = () => { block.penna(Number(b.dataset.f)); markera(); }));
    s.querySelectorAll(".verktyg button[data-t]").forEach((b) => (b.onclick = () => { block.tjocklek(Number(b.dataset.t)); markera(); }));
    s.querySelector("#sudd").onclick = () => { block.sudd(); markera(); };
    s.querySelector("#angra").onclick = () => block.angra();
    s.querySelector("#rensa").onclick = () => block.rensa();
    markera();
    setTimeout(() => block.passa(), 250); // när skärmen har satt sig

    const mal = V.mal, stapel = s.querySelector(".tid i");
    let skickad = 0;
    const lamnaIn = () => {
      block.las();
      skickad++;
      skicka({ t: "bild", streck: block.streck });
      s.querySelector(".verktyg").innerHTML = `<button disabled>Skickar teckningen…</button>`;
    };
    s.querySelector("#klar").onclick = lamnaIn;
    const klocka = setInterval(() => {
      const kvar = ritSlut - Date.now();
      stapel.style.width = Math.max(0, Math.min(100, (kvar / (TID_RITA * 1000)) * 100)) + "%";
      const sek = Math.max(0, Math.ceil(kvar / 1000));
      sattLage(`${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, "0")}`);
      if (!skickad) minne.spara(sparat, JSON.stringify({ mal, streck: block.streck }));
      if (kvar <= 0 && !skickad) lamnaIn();
      else if (skickad && skickad < 4 && kvar < -3000 * skickad) lamnaIn(); // kom den inte fram? försök igen
    }, 250);
    stada = () => {
      clearInterval(klocka);
      if (!skickad) skicka({ t: "bild", streck: block.streck }); // tiden tog slut hos värden först
      block.stang();
      minne.bort(sparat);
    };
  }

  function visaGissa() {
    const nyckel = "gissa:" + V.nr + ":" + V.egen;
    const lage = `Teckning ${V.nr} av ${V.av}`;
    if (V.egen) {
      if (skarm !== nyckel) byt(nyckel, `${topp(lage)}<div class="stor"><b>Det här är ditt eget mål!</b><div>Håll masken och låt de andra gissa.</div></div>`);
      return;
    }
    if (skarm !== nyckel) {
      const s = byt(nyckel, `${topp(lage)}<div class="rubrik">Vems mål är det som är ritat?</div>
        <div class="namnval">${V.val.map((x) => `<button data-id="${esc(x.id)}">${esc(x.namn)}</button>`).join("")}</div>
        <div class="svag" style="text-align:center;font-size:.9rem">Du kan ändra dig tills nästa teckning visas.</div>`);
      s.querySelectorAll(".namnval button").forEach((b) => (b.onclick = () => {
        skicka({ t: "gissa", vem: b.dataset.id });
        s.querySelectorAll(".namnval button").forEach((x) => x.classList.toggle("vald", x === b)); // visas direkt, värden bekräftar strax
        navigator.vibrate?.(12);
      }));
    }
    if (V.gissat) app.querySelectorAll(".namnval button").forEach((b) => b.classList.toggle("vald", b.dataset.id === V.gissat));
  }

  function visaTopp() {
    if (skarm === "topp") return;
    byt("topp", `${topp()}<div class="stor"><div>Du gissade rätt på</div><b>${V.poang} av ${V.av}</b><div>Plats ${V.plats}</div></div>`);
  }

  function visaAvsloja() {
    const nyckel = "avsloja:" + V.nr;
    if (skarm === nyckel) return;
    const dom = V.egen ? "Det var ditt mål!" : V.ratt === true ? "Du gissade rätt!" : V.ratt === false ? "Du gissade fel." : "";
    byt(nyckel, `${topp(`${V.nr} av ${V.av}`)}<div class="stor"><div>${esc(genitiv(V.agareNamn))} mål</div>
      <div class="papper" style="width:100%;text-align:left;transform:rotate(-.8deg);white-space:pre-wrap;overflow-wrap:anywhere"><h2>Under 2027 vill jag…</h2>${esc(V.mal)}</div><b>${dom}</b></div>`, true);
  }

  function visaPar() {
    if (skarm === "par") return;
    minne.bort("nyar-utkast-" + kod);
    const s = byt("par", `${topp("Gott nytt år!")}
      <div class="papper" style="flex:none;transform:rotate(-.8deg);max-height:48%;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"><h2>Under 2027 håller jag koll på ${esc(V.vem)}</h2>Målet: ${esc(V.mal)}</div>
      <div class="rubrik">Se till att det blir av! Och skjut gärna lite till.</div>`);
    s.append(ramp("Tryck eller svep uppåt"));
  }

  if (namn) anslut(); else namnruta();
}
