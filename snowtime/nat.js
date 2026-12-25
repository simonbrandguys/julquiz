// Uppkopplingen mellan värddatorn och mobilerna. Samma lösning som i julquizet:
// meddelandena går via publika MQTT-servrar, så att mobilerna når värden oavsett nätverk.
// Båda servrarna används samtidigt som reserv för varandra, och dubbletter filtreras bort.
// Med ?lokal i adressen används i stället flikar i samma webbläsare, utan nätverk (för test).
const BROKERS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const kanal = (kod) => "snowtime2026-" + kod.toLowerCase();

function relay(kod, cb) {
  const klienter = [], sedda = new Set(), dec = new TextDecoder();
  let uppe = 0;
  const bas = "snowtime2026/" + kod.toLowerCase();
  function start(amnen, vidData) {
    if (typeof mqtt === "undefined") { setTimeout(() => cb.onError("Kunde inte ladda nätverksbiblioteket. Kontrollera internet."), 0); return; }
    for (const url of BROKERS) {
      const c = mqtt.connect(url, { clientId: "st_" + Math.random().toString(36).slice(2, 12), clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 20 });
      c._uppe = false;
      c.on("connect", () => { c.subscribe(amnen, { qos: 0 }, (fel) => { if (fel) return; if (!c._uppe) { c._uppe = true; uppe++; } cb.onOpen(); }); });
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
  function publish(amne, d, qos = 0) {
    d.mid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const s = JSON.stringify(d);
    for (const c of klienter) if (c.connected) c.publish(amne, s, { qos });
  }
  return { bas, start, publish };
}

/** Värden. cb: onOpen(), onError(text), onMsg(frånId, meddelande), onClose(id) när en spelare varit tyst i 15 s. */
export function vardNat(kod, cb, lokal) {
  const senast = {};
  const hort = (id) => { senast[id] = Date.now(); };
  setInterval(() => {
    const nu = Date.now();
    for (const id of Object.keys(senast)) if (nu - senast[id] > 15000) { delete senast[id]; cb.onClose(id); }
  }, 3000);
  if (lokal) {
    const bc = new BroadcastChannel(kanal(kod));
    bc.onmessage = (e) => { const d = e.data; if (d && d.to === "host") { hort(d.from); cb.onMsg(d.from, d.msg); } };
    setTimeout(cb.onOpen, 0);
    return { send(id, msg) { bc.postMessage({ to: id, msg }); }, broadcast(msg) { bc.postMessage({ to: "*", msg }); } };
  }
  const r = relay(kod, { onOpen: cb.onOpen, onDown() { cb.onError("Tappade kontakten med servern. Ansluter igen…"); }, onError: cb.onError });
  r.start([r.bas + "/up"], (d) => { if (typeof d.from !== "string" || d.from.length > 30) return; hort(d.from); cb.onMsg(d.from, d.msg); });
  return { send(id, msg) { r.publish(r.bas + "/down/" + id, { msg }, 1); }, broadcast(msg) { r.publish(r.bas + "/all", { msg }); } };
}

/** En mobil. cb: onOpen(), onError(text), onClose(), onMsg(meddelande). viktigt=true skickar säkrare men långsammare. */
export function spelarNat(kod, id, cb, lokal) {
  if (lokal) {
    const bc = new BroadcastChannel(kanal(kod));
    bc.onmessage = (e) => { const d = e.data; if (d && (d.to === id || d.to === "*")) cb.onMsg(d.msg); };
    setTimeout(cb.onOpen, 0);
    return { send(msg) { bc.postMessage({ to: "host", from: id, msg }); } };
  }
  const r = relay(kod, { onOpen: cb.onOpen, onDown: cb.onClose || (() => {}), onError: cb.onError });
  r.start([r.bas + "/down/" + id, r.bas + "/all"], (d) => cb.onMsg(d.msg));
  return { send(msg, viktigt) { r.publish(r.bas + "/up", { from: id, msg }, viktigt ? 1 : 0); } };
}

/** Testbottar: flera låtsasspelare över en enda uppkoppling. cb.onMsg får bara det som skickas till alla. */
export function botNat(kod, cb, lokal) {
  if (lokal) {
    const bc = new BroadcastChannel(kanal(kod));
    bc.onmessage = (e) => { const d = e.data; if (d && d.to === "*") cb.onMsg(d.msg); };
    setTimeout(cb.onOpen, 0);
    return { send(id, msg) { bc.postMessage({ to: "host", from: id, msg }); } };
  }
  const r = relay(kod, { onOpen: cb.onOpen, onDown() {}, onError: cb.onError });
  r.start([r.bas + "/all"], (d) => cb.onMsg(d.msg));
  return { send(id, msg) { r.publish(r.bas + "/up", { from: id, msg }); } };
}
