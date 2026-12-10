// Page timings (phase 13): sign in as the Xpert Marine manager and load the heaviest pages 3 times each,
// reporting the median time to the HTML response, to the load event and to network idle, plus table rows.
// Read-only. Run against a production build (next build && next start -p 3200) on a copy of the database
// filled by the perf seed (see docs/next/TEST_REPORT.md):
//   playwright-cli open about:blank && playwright-cli run-code "$(cat e2e/perf-pages.js)"
async (page) => { // eslint-disable-line @typescript-eslint/no-unused-expressions
  const BASE = "http://localhost:3200";
  const PAGES = [
    "dashboard", "owner", "invoices", "invoices?view=unpaid", "customers", "inventory", "audit",
    "finance/ageing", "finance/statements", "finance/reports", "accounting", "invoices/pi10000", "customers/pc1500",
  ];
  await page.context().clearCookies();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("xm.manager@marineos.local");
  await page.getByLabel("Password", { exact: true }).fill("Marine2026!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/c\/xpert-marine\//, { timeout: 60000 });
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const out = [];
  for (const p of PAGES) {
    const ttfb = [], load = [], idle = [];
    let rows = 0, status = 0;
    for (let i = 0; i < 4; i++) {
      const t0 = Date.now();
      const res = await page.goto(`${BASE}/c/xpert-marine/${p}`, { waitUntil: "load", timeout: 120000 });
      const t1 = Date.now();
      await page.waitForLoadState("networkidle", { timeout: 120000 });
      const t2 = Date.now();
      const nav = await page.evaluate(() => performance.getEntriesByType("navigation")[0].responseStart);
      if (i === 0) continue; // first load warms the server; not counted
      ttfb.push(Math.round(nav)); load.push(t1 - t0); idle.push(t2 - t0);
      status = res ? res.status() : 0;
      rows = await page.locator("table tbody tr").count();
    }
    out.push(`${p.padEnd(22)} status ${status}  first byte ${med(ttfb)} ms  load ${med(load)} ms  idle ${med(idle)} ms  rows ${rows}`);
  }
  return out.join("\n");
}
