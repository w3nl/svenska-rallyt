// @ts-check
// How the game looks (js/look.js): textured materials and smooth shapes, and that the picture quality changes nothing
// in the race itself.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

const open = async (page, quality) => {
  await seed(page, { settings: { quality } });
  await page.goto("/");
  await page.waitForFunction(() => typeof me !== "undefined" && !!me);
};

test("the world is made of textured materials and smooth shapes, not of flat facets", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    let flat = 0, plain = 0, textured = 0;
    scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { if (o.material.flatShading) flat++; if ("LK_TEX" in o.material.defines) textured++; else plain++; } });
    // the corners of a face of the car's body look different ways: light runs over it smoothly
    const g = me.body.children.filter((c) => c.isMesh).sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0].geometry, N = g.attributes.normal;
    let curved = 0; for (let i = 0; i < N.count; i += 3) if (N.getX(i) !== N.getX(i + 1) || N.getY(i) !== N.getY(i + 1)) curved++;
    render(1, 1 / 60); // every shader compiles (noErrors)
    return { flat, plain, textured, curved: curved / (N.count / 3) };
  });
  expect(r.flat).toBe(0);
  expect(r.textured).toBeGreaterThan(20);
  expect(r.curved).toBeGreaterThan(0.3);
  noErrors(page);
});

test("the picture quality changes how it looks, never where anything stands", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    const out = {};
    for (const key of ["smaland", "gotland"]) for (const q of ["low", "high"]) {
      SETTINGS.quality = q; buildWorld(key);
      out[key + q] = JSON.stringify(obstacles.map((o) => [o.kind, o.x, o.z, o.r, o.hx, o.hz, o.rot]));
    }
    return out;
  });
  expect(r.smalandlow.length).toBeGreaterThan(1000);
  expect(r.smalandhigh).toBe(r.smalandlow);
  expect(r.gotlandhigh).toBe(r.gotlandlow);
  noErrors(page);
});

test("a tree is drawn once: with its branches near the camera, simpler further away", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    const drawn = () => { let full = 0, simple = 0, both = 0; for (const c of life.trees) { const f = c.full.some((m) => m.visible), g = c.simple.some((m) => m.visible); if (f) full++; if (g) simple++; if (f && g) both++; } return { full, simple, both }; };
    const s = S[0]; stepTrees(s.x, s.z); const near = drawn();
    stepTrees(s.x + 1e5, s.z); return { near, away: drawn() };
  });
  expect(r.near.full).toBeGreaterThan(0);
  expect(r.near.simple).toBeGreaterThan(r.near.full);
  expect(r.near.both).toBe(0);
  expect(r.away).toEqual({ full: 0, simple: 0, both: 0 });
  noErrors(page);
});
