// Mobilen: välj djur och hatt, med en snurrande förhandsvisning.
import * as THREE from "./lib/three.module.min.js";
import { DJURNAMN, HATTAR, byggDjur } from "./djur.js";

export function visaValj(app, start, klar) {
  let djur = start.djur ?? Math.floor(Math.random() * DJURNAMN.length);
  let hatt = start.hatt ?? Math.floor(Math.random() * HATTAR.length);
  const farg = start.farg ?? 0x80ed99;

  app.innerHTML = `<div class="valj">
      <canvas id="prov"></canvas>
      <div class="val">
        <b>Välj din gubbe</b>
        <div class="rad"><button data-v="djur" data-d="-1" aria-label="Föregående djur">‹</button><span id="djurnamn"></span><button data-v="djur" data-d="1" aria-label="Nästa djur">›</button></div>
        <div class="rad"><button data-v="hatt" data-d="-1" aria-label="Föregående hatt">‹</button><span id="hattnamn"></span><button data-v="hatt" data-d="1" aria-label="Nästa hatt">›</button></div>
        <div class="rad"><button class="knapp tyst" id="slumpa">Slumpa</button><button class="knapp" id="klar">Klar</button></div>
      </div></div>`;
  const duk = app.querySelector("#prov");
  const renderer = new THREE.WebGLRenderer({ canvas: duk, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scen = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  kamera.position.set(0, 1.7, 5.2);
  kamera.lookAt(0, 1.0, 0);
  scen.add(new THREE.HemisphereLight(0xffffff, 0x54688c, 1.9));
  const ljus = new THREE.DirectionalLight(0xffffff, 1.4);
  ljus.position.set(3, 6, 5);
  scen.add(ljus);
  const golv = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 40), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  golv.position.y = -0.05;
  scen.add(golv);

  let figur = null, vinkel = 0.5, aktiv = true;
  function bygg() {
    if (figur) scen.remove(figur);
    figur = byggDjur(djur, farg, hatt);
    scen.add(figur);
    app.querySelector("#djurnamn").textContent = DJURNAMN[djur];
    app.querySelector("#hattnamn").textContent = HATTAR[hatt];
  }
  function storlek() {
    const s = duk.clientWidth;
    if (s) renderer.setSize(s, s, false);
  }
  function bild() {
    if (!aktiv) return;
    vinkel += 0.012;
    figur.rotation.y = vinkel;
    renderer.render(scen, kamera);
    requestAnimationFrame(bild);
  }
  addEventListener("resize", storlek);
  app.querySelectorAll("button[data-v]").forEach((b) => b.addEventListener("click", () => {
    const d = Number(b.dataset.d);
    if (b.dataset.v === "djur") djur = (djur + d + DJURNAMN.length) % DJURNAMN.length;
    else hatt = (hatt + d + HATTAR.length) % HATTAR.length;
    bygg();
  }));
  app.querySelector("#slumpa").onclick = () => { djur = Math.floor(Math.random() * DJURNAMN.length); hatt = Math.floor(Math.random() * HATTAR.length); bygg(); };
  app.querySelector("#klar").onclick = () => {
    aktiv = false;
    removeEventListener("resize", storlek);
    renderer.dispose();
    renderer.forceContextLoss();
    klar({ djur, hatt });
  };
  bygg();
  storlek();
  bild();
  // för automatiska tester
  window.snowtimeValj = { rita() { figur.rotation.y = 0.5; renderer.render(scen, kamera); } };
}
