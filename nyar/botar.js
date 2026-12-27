// Låtsasspelare som spelar med av sig själva, så att man kan prova hela spelet utan en massa mobiler.
// Öppnas med adressen i QR-koden plus &bots=5 före #.
import { skapaLas, spelarNat } from "./nat.js";

const NAMN = ["Bosse", "Majken", "Sune", "Gullan", "Roffe", "Bettan", "Kent", "Doris", "Lasse", "Siv", "Åke", "Ulla", "Göran", "Inger", "Leif", "Berit"];
const MAL = [
  "springa ett maraton utan att gå", "lära mig spela dragspel", "sluta äta godis på vardagar", "läsa en bok i månaden", "åka till Japan",
  "skaffa en hund", "lära mig baka surdegsbröd", "ringa mamma varje söndag", "cykla till jobbet hela året", "bada i havet varje månad",
  "bygga en bastu", "lära mig italienska", "gå upp klockan sex", "odla egna tomater", "ta körkort för motorcykel", "sova åtta timmar varje natt",
];

function klotter() { // en slumpad teckning: några ringar och streck
  const streck = [];
  for (let i = 0; i < 4 + Math.floor(Math.random() * 5); i++) {
    const cx = 200 + Math.random() * 600, cy = 250 + Math.random() * 800, r = 60 + Math.random() * 220, p = [];
    if (Math.random() < 0.6) for (let v = 0; v <= 6.4; v += 0.3) p.push(Math.round(cx + Math.cos(v) * r), Math.round(cy + Math.sin(v) * r * (0.6 + Math.random() * 0.1)));
    else for (let k = 0; k < 6; k++) p.push(Math.round(cx + (Math.random() - 0.5) * 2 * r), Math.round(cy + (Math.random() - 0.5) * 2 * r));
    streck.push({ e: 0, c: Math.floor(Math.random() * 10), w: Math.floor(Math.random() * 3), p });
  }
  return streck;
}

export async function startaBotar(app, { kod, nyckel, lokal, antal }) {
  if (!lokal) antal = Math.min(antal, 8); // varje bot har en egen uppkoppling, så inte för många över nätet
  app.innerHTML = `<div class="mitt"><h1>Testbottar</h1><div class="ruta"><b>${antal} bottar · kod ${kod}</b><span class="svag" id="lage">Ansluter…</span><span class="svag">Låt den här fliken vara öppen.</span></div></div>`;
  const lage = app.querySelector("#lage");
  const las = await skapaLas(nyckel);
  const start = Math.floor(Math.random() * NAMN.length);
  for (let i = 0; i < antal; i++) {
    const id = "bot" + Math.random().toString(36).slice(2, 9), namn = NAMN[(start + i) % NAMN.length];
    let V = null, gjort = "";
    const nat = spelarNat(kod, id, las, {
      onOpen() { nat.send({ t: "hej", namn }); lage.textContent = "Anslutna"; },
      onError(t) { lage.textContent = t; },
      onMsg(m) { if (m.t === "vy") V = m.v; },
    }, lokal);
    const snart = (nyckel, ms, gor) => { if (gjort === nyckel) return; gjort = nyckel; setTimeout(gor, ms); };
    setInterval(() => {
      if (!V) { nat.send({ t: "hej", namn }); return; }
      if (V.skjut && Math.random() < 0.3) nat.send({ t: "fyr", x: Math.random(), h: Math.random() }, true);
      else nat.send({ t: "puls" }, true);
      if (V.askadare) return;
      if (V.fas === "skriv" && !V.klar) snart("skriv", 1500 + Math.random() * 6000, () => nat.send({ t: "mal", text: MAL[Math.floor(Math.random() * MAL.length)] }));
      else if (V.fas === "rita" && !V.inlamnad) snart("rita", 2500 + Math.random() * 8000, () => nat.send({ t: "bild", streck: klotter() }));
      else if (V.fas === "gissa" && !V.egen && !V.gissat) snart("gissa" + V.nr, 800 + Math.random() * 3500, () => nat.send({ t: "gissa", vem: V.val[Math.floor(Math.random() * V.val.length)].id }));
    }, 1000);
  }
}
