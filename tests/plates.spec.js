// The number plates (plateText(), regNo(), lampGlow() in js/world.js, myPlate() in js/garage.js) and the glow of the lamps
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); await inMenu(page); });
test.afterEach(async ({ page }) => noErrors(page));

test("every car has a readable plate at the front and the rear, facing outwards and clear of the car", async ({ page }) => {
  expect(await page.evaluate(() => {
    const bad = [], numbers = new Set();
    for (const def of CARS) {
      const car = makeCar(def), plates = car.body.children.filter((m) => m.name === "plate"); car.group.updateMatrixWorld(true);
      const no = regNo(def.name); numbers.add(no); if (!(def.year >= 2019 ? /^[A-Z]{3} \d\d[A-Z]$/ : /^[A-Z]{3} \d{3}$/).test(no) || no !== regNo(def.name)) bad.push(def.name + ": number " + no);
      const all = []; car.group.traverse((o) => { if (o.isMesh && !car.grime.includes(o) && o.visible) all.push(o); });
      for (const dir of [1, -1]) {
        const p = plates.filter((m) => m.position.z * dir > 0); if (p.length !== 1 || p[0].material.map.name !== no) { bad.push(def.name + ": " + p.length + " at " + dir); continue; }
        // what you see first, looking from outside at the middle and at both ends of the text, is the plate itself
        for (const x of [-0.18, 0, 0.18]) { const at = p[0].localToWorld(new V3(x, 0, 0.0195)), from = new V3(at.x, at.y, at.z + dir * 3), hit = new THREE.Raycaster(from, new V3(0, 0, -dir)).intersectObjects(all, false)[0]; if (!hit || hit.object !== p[0]) bad.push(def.name + ": hidden at " + dir + " x " + x); }
      }
      disposeTree(car.group);
    }
    if (numbers.size !== CARS.length) bad.push("two cars with the same number");
    return bad;
  })).toEqual([]);
});

test("a text of your own goes on the plate, stays, and only letters and digits count", async ({ page }) => {
  await page.click("#garageBtn"); await page.click('[data-tab="look"]');
  const plate = page.locator("#plate"), own = () => page.evaluate(() => me.body.children.filter((m) => m.name === "plate").map((m) => m.material.map.name));
  const no = await page.evaluate(() => regNo(CARS[carI].name)); expect(await own()).toEqual([no, no]); await expect(plate).toHaveAttribute("placeholder", no);
  await plate.fill("åk <b>!"); await plate.press("Enter"); await expect(plate).toHaveValue("ÅK B"); expect(await own()).toEqual(["ÅK B", "ÅK B"]);
  expect(await page.evaluate(() => myHello().pl)).toBe("ÅK B");
  await page.reload(); await inMenu(page); expect(await own()).toEqual(["ÅK B", "ÅK B"]);
  await page.click("#garageBtn"); await page.click('[data-tab="look"]'); await plate.fill(""); await plate.press("Enter"); expect(await own()).toEqual([no, no]);
});

test("the opponents have their name on the plate, long ones cut, and odd texts do no harm", async ({ page }) => {
  const r = await page.evaluate(() => {
    const on = (label, plate) => { const c = makeCar(plate ? { ...CARS[0], plate } : CARS[0], label), n = c.body.children.find((m) => m.name === "plate").material.map.name; disposeTree(c.group); return n; };
    return { name: on("Gustav"), long: on("Maximiliaan de Grote"), mine: on("Gustav", "HEJ"), emoji: on("🚗🚗") === regNo(CARS[0].name), odd: [null, undefined, {}, 12].map((v) => typeof plateText(v)) };
  });
  expect(r).toEqual({ name: "GUSTAV", long: "MAXIMILIAA", mine: "HEJ", emoji: true, odd: ["string", "string", "string", "string"] });
});

test("burning lamps glow: white in front, red behind, nothing by day or when they are broken", async ({ page }) => {
  const r = await page.evaluate(() => {
    const car = makeCar(CARS.find((c) => c.name === "Säl")), g = car.group.getObjectByName("glow"), cam = new THREE.PerspectiveCamera(); car.group.updateMatrixWorld(true);
    const look = (x, z, lit) => { car.lampM.emissiveIntensity = lit ? 3 : 0.12; cam.position.set(x, 1, z); cam.updateMatrixWorld(true); g.onBeforeRender(renderer, { fog: null }, cam); const d = g.geometry.drawRange, c = g.material.color; return { from: d.start, n: d.count, red: c.r > c.g * 3 }; };
    const out = { front: look(0, 12, 1), rear: look(0, -12, 1), side: look(12, 0, 1).n, day: look(0, 12, 0).n };
    for (const m of car.group.userData.beams.head) m.userData.m0 = m.material; out.broken = look(0, 12, 1).n;
    const p = g.geometry.attributes.position; out.places = [0, 1, 2, 3].map((i) => [Math.sign(p.getX(i)), Math.sign(p.getZ(i))]); return out;
  });
  expect(r).toEqual({ front: { from: 0, n: 2, red: false }, rear: { from: 2, n: 2, red: true }, side: 0, day: 0, broken: 0, places: [[-1, 1], [1, 1], [-1, -1], [1, -1]] });
});
