// Ritblocket på mobilen och visningen av teckningar på tv:n.
// Ritytan är 1000 x 1333 enheter (3:4), samma som i julquizet.
// Ett streck: { e: 0 penna | 1 sudd, c: färgens nummer, w: tjocklek 0-2, p: [x, y, x, y, ...] }

export const FARGER = ["#1c1c1c", "#7a4a21", "#d62839", "#f77f00", "#f2c21b", "#2c8a3d", "#1f6fd1", "#7b3fc4", "#ff70a6", "#8d99ae"];
export const FARGNAMN = ["Svart", "Brun", "Röd", "Orange", "Gul", "Grön", "Blå", "Lila", "Rosa", "Grå"];
export const TJOCKLEK = [7, 15, 32];
const SUDD = [26, 55, 100];

function malaStreck(ctx, s, k) {
  const p = s.p;
  ctx.globalCompositeOperation = s.e ? "destination-out" : "source-over";
  ctx.strokeStyle = FARGER[s.c] || FARGER[0];
  ctx.lineWidth = (s.e ? SUDD : TJOCKLEK)[s.w ?? 1] * k;
  ctx.beginPath();
  ctx.moveTo(p[0] * k, p[1] * k);
  if (p.length === 2) ctx.lineTo(p[0] * k + 0.01, p[1] * k);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * k, p[i + 1] * k);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}

/** En färdig bild av en teckning, W bildpunkter bred, på papper. */
export function teckning(streck, W) {
  const lager = document.createElement("canvas");
  lager.width = W; lager.height = Math.round(W * 1.333);
  const l = lager.getContext("2d");
  l.lineCap = l.lineJoin = "round";
  for (const s of streck) malaStreck(l, s, W / 1000);
  const ut = document.createElement("canvas");
  ut.width = lager.width; ut.height = lager.height;
  const c = ut.getContext("2d");
  c.fillStyle = "#fffdf5";
  c.fillRect(0, 0, ut.width, ut.height);
  c.drawImage(lager, 0, 0); // suddet tar bara bort streck, inte papperet
  return ut;
}

/**
 * Ritblocket. plats: elementet som blocket ska fylla. Returnerar streck och verktyg.
 * Varje punkt avrundas, och punkter som ligger nästan på samma ställe hoppas över, så att teckningen blir liten att skicka.
 */
export function ritblock(plats, borjan = []) {
  const duk = document.createElement("canvas");
  duk.className = "ritduk";
  plats.append(duk);
  const streck = borjan.slice();
  let verktyg = 0, farg = 0, tjock = 1, ctx = null, k = 1, nu = null, last = false;

  function passa() {
    const w = Math.max(120, Math.floor(Math.min(plats.clientWidth, plats.clientHeight * 0.75)));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    duk.style.width = w + "px"; duk.style.height = Math.round(w * 1.333) + "px";
    duk.width = Math.round(w * dpr); duk.height = Math.round(w * 1.333 * dpr);
    ctx = duk.getContext("2d");
    ctx.lineCap = ctx.lineJoin = "round";
    k = duk.width / 1000;
    for (const s of streck) malaStreck(ctx, s, k);
  }
  const plats_ = (e) => { const r = duk.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.width) * 1000)]; };
  duk.addEventListener("pointerdown", (e) => {
    if (last) return;
    e.preventDefault();
    try { duk.setPointerCapture(e.pointerId); } catch (x) {}
    const [x, y] = plats_(e);
    nu = { e: verktyg, c: farg, w: tjock, p: [x, y] };
    streck.push(nu);
    malaStreck(ctx, nu, k);
  });
  duk.addEventListener("pointermove", (e) => {
    if (!nu) return;
    const [x, y] = plats_(e), p = nu.p, n = p.length;
    if (Math.abs(x - p[n - 2]) + Math.abs(y - p[n - 1]) < 6 || n >= 3990) return;
    malaStreck(ctx, { e: nu.e, c: nu.c, w: nu.w, p: [p[n - 2], p[n - 1], x, y] }, k);
    p.push(x, y);
  });
  const slut = () => { nu = null; };
  duk.addEventListener("pointerup", slut);
  duk.addEventListener("pointercancel", slut);
  addEventListener("resize", passa);
  passa();

  return {
    streck,
    passa,
    penna(f) { verktyg = 0; farg = f; },
    sudd() { verktyg = 1; },
    tjocklek(t) { tjock = t; },
    get val() { return { verktyg, farg, tjock }; },
    angra() { streck.pop(); passa(); },
    rensa() { streck.length = 0; passa(); },
    las() { last = true; nu = null; },
    stang() { removeEventListener("resize", passa); },
  };
}
