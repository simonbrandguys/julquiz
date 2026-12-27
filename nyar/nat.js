// Uppkopplingen mellan värddatorn och mobilerna. Samma lösning som i julquizet:
// meddelandena går via publika MQTT-servrar, så att mobilerna når värden oavsett nätverk.
// Båda servrarna används samtidigt som reserv för varandra, och dubbletter filtreras bort.
//
// Eftersom nyårsmålen är personliga krypteras allt innan det skickas. Nyckeln skapas på värddatorn
// och följer med i QR-koden (efter # i adressen, den delen skickas aldrig till någon server).
// Servrarna ser alltså bara oläslig text.
//
// Med ?lokal i adressen används i stället flikar i samma webbläsare, utan nätverk (för test).
const BROKERS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const kanal = (kod) => "nyar2027-" + kod.toLowerCase();

// ---------- kryptering ----------

const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fran64 = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function nyNyckel() {
  return b64(crypto.getRandomValues(new Uint8Array(16)));
}

/** Ett lås som gör om meddelanden till oläslig text och tillbaka. Fel nyckel eller manipulerad text ger null. */
export async function skapaLas(nyckel) {
  const k = await crypto.subtle.importKey("raw", fran64(nyckel), "AES-GCM", false, ["encrypt", "decrypt"]);
  const kod = new TextEncoder(), avkod = new TextDecoder();
  return {
    async las(meddelande) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const hemligt = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, kod.encode(JSON.stringify(meddelande))));
      const allt = new Uint8Array(12 + hemligt.length);
      allt.set(iv);
      allt.set(hemligt, 12);
      let s = "";
      for (let i = 0; i < allt.length; i += 8192) s += String.fromCharCode(...allt.subarray(i, i + 8192)); // i bitar, stora teckningar får annars inte plats
      return btoa(s);
    },
    async upp(text) {
      try {
        const allt = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
        const klart = await crypto.subtle.decrypt({ name: "AES-GCM", iv: allt.subarray(0, 12) }, k, allt.subarray(12));
        return JSON.parse(avkod.decode(klart));
      } catch (e) {
        return null;
      }
    },
  };
}

/** Kör saker i tur och ordning även när de tar olika lång tid, så att meddelanden inte byter plats. */
function ko() {
  let sist = Promise.resolve();
  return (jobb) => { sist = sist.then(jobb, jobb).catch(() => {}); return sist; };
}

// ---------- transport ----------

function relay(kod, cb) {
  const klienter = [], sedda = new Set(), dec = new TextDecoder();
  let uppe = 0;
  const bas = "nyar2027/" + kod.toLowerCase();
  function start(amnen, vidData) {
    if (typeof mqtt === "undefined") { setTimeout(() => cb.onError("Kunde inte ladda nätverksbiblioteket. Kontrollera internet."), 0); return; }
    for (const url of BROKERS) {
      const c = mqtt.connect(url, { clientId: "ny_" + Math.random().toString(36).slice(2, 12), clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 20 });
      c._uppe = false;
      c.on("connect", () => { c.subscribe(amnen, { qos: 1 }, (fel) => { if (fel) return; if (!c._uppe) { c._uppe = true; uppe++; } cb.onOpen(); }); });
      c.on("close", () => { if (c._uppe) { c._uppe = false; uppe--; if (uppe === 0) cb.onDown(); } });
      c.on("message", (amne, data) => {
        let d; try { d = JSON.parse(dec.decode(data)); } catch (e) { return; }
        if (!d || typeof d.mid !== "string" || sedda.has(d.mid)) return;
        sedda.add(d.mid); if (sedda.size > 8000) sedda.clear();
        vidData(d);
      });
      c.on("error", () => {});
      klienter.push(c);
    }
    setTimeout(() => { if (uppe === 0) cb.onError("Ingen kontakt med servern. Kontrollera internet."); }, 9000);
  }
  function publish(amne, d, qos = 1) {
    d.mid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const s = JSON.stringify(d);
    for (const c of klienter) if (c.connected) c.publish(amne, s, { qos });
  }
  return { bas, start, publish };
}

/** Värden. cb: onOpen(), onError(text), onMsg(frånId, meddelande), onClose(id) när en mobil varit tyst i 25 s. */
export function vardNat(kod, las, cb, lokal) {
  const senast = {}, ut = ko(), inn = ko();
  setInterval(() => {
    const nu = Date.now();
    for (const id of Object.keys(senast)) if (nu - senast[id] > 25000) { delete senast[id]; cb.onClose(id); }
  }, 3000);
  const taEmot = (fran, hemligt) => inn(async () => {
    if (typeof fran !== "string" || fran.length > 30 || typeof hemligt !== "string") return;
    const m = await las.upp(hemligt);
    if (!m) return; // fel nyckel: inte en av våra mobiler
    senast[fran] = Date.now();
    cb.onMsg(fran, m);
  });
  if (lokal) {
    const bc = new BroadcastChannel(kanal(kod));
    bc.onmessage = (e) => { const d = e.data; if (d && d.to === "host") taEmot(d.from, d.d); };
    setTimeout(cb.onOpen, 0);
    return {
      send(id, m) { ut(async () => bc.postMessage({ to: id, d: await las.las(m) })); },
      broadcast(m) { ut(async () => bc.postMessage({ to: "*", d: await las.las(m) })); },
    };
  }
  const r = relay(kod, { onOpen: cb.onOpen, onDown() { cb.onError("Tappade kontakten med servern. Ansluter igen…"); }, onError: cb.onError });
  r.start([r.bas + "/up"], (d) => taEmot(d.from, d.d));
  return {
    send(id, m) { ut(async () => r.publish(r.bas + "/down/" + id, { d: await las.las(m) })); },
    broadcast(m) { ut(async () => r.publish(r.bas + "/all", { d: await las.las(m) })); },
  };
}

/** En mobil. cb: onOpen(), onError(text), onClose(), onMsg(meddelande). snabbt=true för sådant som får tappas (fyrverkerier). */
export function spelarNat(kod, id, las, cb, lokal) {
  const ut = ko(), inn = ko();
  const taEmot = (hemligt) => inn(async () => { const m = typeof hemligt === "string" ? await las.upp(hemligt) : null; if (m) cb.onMsg(m); });
  if (lokal) {
    const bc = new BroadcastChannel(kanal(kod));
    bc.onmessage = (e) => { const d = e.data; if (d && (d.to === id || d.to === "*")) taEmot(d.d); };
    setTimeout(cb.onOpen, 0);
    return { send(m) { ut(async () => bc.postMessage({ to: "host", from: id, d: await las.las(m) })); } };
  }
  const r = relay(kod, { onOpen: cb.onOpen, onDown: cb.onClose || (() => {}), onError: cb.onError });
  r.start([r.bas + "/down/" + id, r.bas + "/all"], (d) => taEmot(d.d));
  return { send(m, snabbt) { ut(async () => r.publish(r.bas + "/up", { from: id, d: await las.las(m) }, snabbt ? 0 : 1)); } };
}
