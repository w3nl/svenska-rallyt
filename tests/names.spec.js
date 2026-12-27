// The names over the other cars (js/names.js): text over the picture, sharp however few pixels the picture has.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test("every opponent has its name over its own car, none over another, and none is left behind", async ({ page }) => {
  await seed(page, { settings: { quality: "low", rivalCount: 7 } });
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; ensureWorld(); setPace(0.5); startRace(true); run(60 * 4);
    const look = () => { for (let i = 0; i < 60; i++) render(1, 1 / 60); return [...document.querySelectorAll("#names b")].map((b) => { const q = b.getBoundingClientRect(); return { name: b.textContent, x: q.left + q.width / 2, l: q.left, r: q.right, t: q.top, b: q.bottom, size: parseFloat(getComputedStyle(b).fontSize) }; }); };
    const out = { grid: look(), want: RIVALS.filter((q) => { const v = q.mesh.group.position.clone(); v.y += NAME_UP; v.project(camera); return v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; }).map((q) => q.name) }; // who is in the picture, now that the camera stands behind the car
    out.at = Object.fromEntries(RIVALS.map((q) => { const v = q.mesh.group.position.clone(); v.y += NAME_UP; v.project(camera); return [q.name, (v.x + 1) / 2 * innerWidth]; }));
    // all in one spot: stacked, still readable
    const s = S[(st.idx + 12) % M]; for (const q of RIVALS) q.mesh.group.position.set(s.x, s.y, s.z); drawNames(); out.pile = [...document.querySelectorAll("#names b")].map((b) => { const q = b.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; });
    RIVALS[0].mesh.group.visible = false; drawNames(); out.hidden = nameBox.children.length; toMenu(); render(1, 1 / 60); out.menu = nameBox.children.length; return out;
  });
  expect(r.want.length).toBeGreaterThan(4);
  expect(r.grid.map((q) => q.name).sort()).toEqual(r.want.sort());
  for (const q of r.grid) { expect(Math.abs(q.x - r.at[q.name])).toBeLessThan(2); expect(q.size).toBeGreaterThanOrEqual(11); }
  for (const list of [r.grid, r.pile]) for (const a of list) for (const b of list) if (a !== b) expect(a.l < b.r && b.l < a.r && a.t < b.b - 0.5 && b.t < a.b - 0.5).toBe(false);
  expect(r.pile.length).toBe(7); expect(r.hidden).toBe(6); expect(r.menu).toBe(0);
  noErrors(page);
});

test("a name in the mist fades with its car, and one behind you is not there", async ({ page }) => {
  await seed(page, { settings: { quality: "low", rivalCount: 1 } });
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; ensureWorld(); setPace(0.5); startRace(true); run(60 * 4); render(1, 1 / 60);
    const g = RIVALS[0].mesh.group, d = camera.getWorldDirection(new V3()), put = (m) => { g.position.copy(camera.position).addScaledVector(d, m); g.position.y -= NAME_UP; drawNames(); const b = nameBox.firstChild; return b ? +b.style.opacity : 0; };
    const out = { near: put(20), back: put(-20) }; scene.fog = new THREE.Fog(0, 10, 60); out.mist = put(45); out.gone = put(62); return out;
  });
  expect(r.near).toBe(1); expect(r.back).toBe(0); expect(r.mist).toBeGreaterThan(0.2); expect(r.mist).toBeLessThan(0.7); expect(r.gone).toBe(0);
  noErrors(page);
});
