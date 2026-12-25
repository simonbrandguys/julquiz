// Testbottar: låtsasspelare som går med i ett spel, så att man kan prova utan en massa mobiler.
// Öppnas med ?spela=KOD&bots=4. Bottarna ser inte tv:n, så värden skickar var alla står.
import { BANOR, markhojd, paBana, pyntNu } from "./banor.js";
import { botNat } from "./nat.js";

const NAMN = ["Bosse", "Majken", "Sune", "Gullan", "Roffe", "Bettan", "Kent", "Doris", "Lasse", "Siv", "Åke"];

export function startaBotar(app, { kod, lokal, antal }) {
  app.innerHTML = `<div class="mitt"><h1>Testbottar</h1><div class="kort"><b>${antal} bottar · kod ${kod}</b><span class="svag" id="lage">Ansluter…</span><span class="svag">Låt den här fliken vara öppen.</span></div></div>`;
  const lage = document.getElementById("lage");
  const botar = Array.from({ length: antal }, (_, i) => ({
    id: "bot" + Math.random().toString(36).slice(2, 9), namn: NAMN[i % NAMN.length], djur: Math.floor(Math.random() * 6), hatt: Math.floor(Math.random() * 16), n: 0, k: 0, s: 0, h: 0, r: false, rullaTill: 0, mal: null, bytMal: 0, med: false,
  }));
  let varld = null, oppen = false;
  const nat = botNat(kod, {
    onOpen() { oppen = true; lage.textContent = "Anslutna"; },
    onError(t) { lage.textContent = t; },
    onMsg(m) { if (m && m.t === "pos") varld = m; },
  }, lokal);

  setInterval(() => { if (oppen) for (const b of botar) if (!b.med) nat.send(b.id, { t: "hej", namn: b.namn, bot: true, djur: b.djur, hatt: b.hatt }); }, 1500);

  setInterval(() => {
    if (!oppen || !varld) return;
    const t = performance.now() / 1000;
    for (const b of botar) {
      const jag = varld.p.find((p) => p[0] === b.id);
      b.med = !!jag;
      if (!jag) continue;
      const [, x, z, inne] = jag;
      let fx = 0, fz = 0;
      const bana = BANOR[varld.b] || BANOR[0];
      const pynt = pyntNu(bana, varld.s), minHojd = markhojd(bana, varld.s, x, z);
      // framkomligt: is under fötterna, ingen vägg (ramper går bra) och inget pynt i vägen
      const isHar = (px, pz) => paBana(bana, varld.s, px, pz) && markhojd(bana, varld.s, px, pz) - minHojd <= 0.9 && !pynt.some((h) => Math.hypot(h.x - px, h.z - pz) < h.r + 0.5);
      if (inne && varld.f !== "nedräkning") {
        const andra = varld.p.filter((p) => p[0] !== b.id && p[3]).sort((p, q) => Math.hypot(p[1] - x, p[2] - z) - Math.hypot(q[1] - x, q[2] - z));
        if (t < b.rullaTill) { fx = -z; fz = x; b.r = true; } // rullar ett klot en stund, runt mitten
        else if (andra.length) {
          const [, ax, az] = andra[0], d = Math.hypot(ax - x, az - z);
          fx = ax - x; fz = az - z; b.r = false;
          if (d < 1.7 && Math.random() < 0.2) b.k++;
          else if (d > 2.5 && d < 9 && Math.random() < 0.03) b.s++;
          if (Math.random() < 0.004) b.rullaTill = t + 2 + Math.random() * 4;
          if (Math.random() < 0.006) b.h++;
        } else {
          if (t > b.bytMal || !b.mal) { const v = Math.random() * 6.28, r = Math.random() * 6; b.mal = { x: Math.sin(v) * r, z: Math.cos(v) * r }; b.bytMal = t + 2 + Math.random() * 3; }
          fx = b.mal.x - x; fz = b.mal.z - z; b.r = false;
        }
        // gå aldrig mot en kant eller ett hål: välj den riktning närmast den önskade där det finns is en bit fram
        const vill = Math.atan2(fx, fz);
        let bast = null;
        for (let i = 0; i < 16 && bast === null; i++) {
          for (const tecken of i ? [1, -1] : [1]) {
            const v = vill + tecken * i * (Math.PI / 16) * 2;
            if (isHar(x + Math.sin(v) * 1.0, z + Math.cos(v) * 1.0) && isHar(x + Math.sin(v) * 2.0, z + Math.cos(v) * 2.0)) { bast = v; break; }
          }
        }
        if (bast === null) { fx = 0; fz = 0; } else { fx = Math.sin(bast); fz = Math.cos(bast); }
      } else b.r = false;
      const l = Math.hypot(fx, fz) || 1;
      nat.send(b.id, { t: "in", n: ++b.n, x: Math.round((fx / l) * 100) / 100, z: Math.round((fz / l) * 100) / 100, k: b.k, s: b.s, h: b.h, r: b.r ? 1 : 0 });
    }
  }, 100);
}
