// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the names over the other cars. They are text of the page over the picture, not part of it, so they are
// as sharp as the screen can show them, however few pixels the picture has. makeCar() (world.js) keeps the name in
// group.userData.tag; render() calls drawNames() for every picture.

const NAME_UP = 2.5, NAME_FAR = 170, NAME_NEAR = 18; // metres: over the road, the furthest you see one, and where it is large
const nameBox = document.createElement("div"), nameTags = new Map(), nameAt = new V3(), nameSeen = [];
nameBox.id = "names"; nameBox.setAttribute("aria-hidden", "true"); // (the places are in the HUD and the result)
renderer.domElement.after(nameBox); // over the picture and under everything else
function drawNames() {
  nameSeen.length = 0; camera.updateMatrixWorld();
  for (const g of scene.children) {
    if (!g.visible || !g.userData.tag) continue;
    nameAt.copy(g.position); nameAt.y += NAME_UP; const far = nameAt.distanceTo(camera.position);
    // it fades with the fog and towards the furthest
    const clear = Math.min(1, (NAME_FAR - far) / 30, scene.fog ? (scene.fog.far - far) / Math.max(1, scene.fog.far - scene.fog.near) * 1.5 : 1);
    nameAt.project(camera); if (clear < 0.05 || nameAt.z > 1 || Math.abs(nameAt.x) > 1.1 || Math.abs(nameAt.y) > 1.1) continue;
    nameSeen.push({ g, far, clear, x: (nameAt.x + 1) / 2 * innerWidth, y: (1 - nameAt.y) / 2 * innerHeight });
  }
  nameSeen.sort((a, b) => a.far - b.far); // the nearest keeps its place; one that would cover it goes above it
  const taken = [], snap = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
  for (const n of nameSeen) {
    let e = nameTags.get(n.g);
    if (!e) { e = { el: nameBox.appendChild(document.createElement("b")), near: null }; e.el.textContent = n.g.userData.tag; nameTags.set(n.g, e); }
    const near = n.far < NAME_NEAR + (e.near ? 3 : 0);
    if (near !== e.near) { e.near = near; e.el.className = near ? "near" : ""; e.w = e.el.offsetWidth; e.h = e.el.offsetHeight; }
    let y = n.y - e.h; const x = n.x - e.w / 2;
    for (let i = 0; i < taken.length; i++) { const o = taken[i]; if (x < o.x + o.w + 2 && o.x < x + e.w + 2 && y < o.y + o.h && o.y < y + e.h) { y = o.y - e.h - 2; i = -1; } }
    taken.push({ x, y, w: e.w, h: e.h });
    e.el.style.transform = `translate(${snap(x)}px, ${snap(y)}px)`; e.el.style.opacity = n.clear.toFixed(2); e.on = true;
  }
  for (const [g, e] of nameTags) { if (!e.on) { e.el.remove(); nameTags.delete(g); } e.on = false; } // gone, hidden or out of sight
}
// @license-end
