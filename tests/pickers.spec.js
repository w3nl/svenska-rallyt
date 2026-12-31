// The menu's two boxes: which road (above) and which car (below) are told apart at a glance.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors } = require("./helpers");

test("the track and the car each have a box of their own with a heading, and nothing in them is cut off", async ({ page }) => {
  await seed(page); await inMenu(page);
  for (const [lang, road, car] of [["nl", "Baan", "Auto"], ["en", "Track", "Car"], ["sv", "Bana", "Bil"]]) {
    await page.evaluate((l) => setLang(l), lang);
    await expect(page.locator("#lKind")).toContainText(road); await expect(page.locator("#cKind")).toContainText(car);
    const a = await page.evaluate(() => {
      const box = (id) => $(id.replace("#", "")).getBoundingClientRect(), L = box("#levels"), K = box("carPick"), holds = (o, id) => { const q = box(id); return q.top >= o.top && q.bottom <= o.bottom && q.left >= o.left && q.right <= o.right; };
      const cut = [], fits = (id, what) => { const el = $(id); if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) cut.push(what + ": " + el.textContent); };
      const line = $("lDesc").textContent, desc = $("cDesc").textContent, spec = $("spec").textContent;
      for (const c of CARS) { $("cDesc").textContent = tx(c.desc); fits("cDesc", c.name); }
      for (const k in LEVELS) { const v = LEVELS[k]; $("lDesc").textContent = SEASONS[v.season].icon + " " + t(v.season) + (v.time && v.time !== "dag" ? " · " + t(v.time) : "") + " · " + tx(v.desc); fits("lDesc", k); }
      const jump = [box("#levels").height === L.height, box("carPick").height === K.height];
      $("lDesc").textContent = line; $("cDesc").textContent = desc; $("spec").textContent = spec;
      return { apart: K.top > L.bottom, road: ["lKind", "lName", "lDesc", "lLen", "lMedals", "lWind", "lPrev", "lNext"].every((id) => holds(L, id)), car: ["cKind", "cName", "cDesc", "spec", "prev", "next"].every((id) => holds(K, id)), jump, cut };
    });
    expect(a, lang).toEqual({ apart: true, road: true, car: true, jump: [true, true], cut: [] });
  }
  await page.locator("#togetherBtn").click(); await expect(page.locator("#hostLevel #lKind")).toBeVisible(); await expect(page.locator("#cKind")).toBeHidden(); // hosting: only the track
  await page.keyboard.press("Escape"); await page.locator("#garageBtn").click(); await expect(page.locator("#garagePanel .pick em")).toContainText("Bil");
  noErrors(page);
});
