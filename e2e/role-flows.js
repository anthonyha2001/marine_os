// Role flows (D-075): sign in as each Xpert Marine role and check the pages it may and may not open.
// Read-only (nothing is saved). Needs the dev server on :3100, the local demo database and the
// playwright-cli tool:   playwright-cli open about:blank && playwright-cli run-code "$(cat e2e/role-flows.js)"
async (page) => { // eslint-disable-line @typescript-eslint/no-unused-expressions
  const BASE = "http://localhost:3100";
  const PASSWORD = "Marine2026!";
  const PAGE_OF = {
    dashboard: "dashboard", inventory: "inventory", purchases: "purchases", suppliers: "suppliers", workshop: "workshop",
    offers: "offers", customers: "customers", marketing: "marketing", invoices: "invoices", accounting: "finance/ageing",
    payroll: "payroll", settings: "settings", team: "team", audit: "audit",
  };
  const ROLES = {
    "xm.manager": Object.keys(PAGE_OF),
    "xm.accountant": ["dashboard", "purchases", "suppliers", "offers", "customers", "invoices", "accounting", "payroll", "workshop"],
    "xm.stock": ["dashboard", "inventory", "purchases", "suppliers", "workshop"],
    "xm.worker": ["dashboard", "workshop"],
    "xm.marketing": ["dashboard", "offers", "customers", "marketing"],
    "xm.cashier": ["dashboard"],
  };
  const failures = [];
  const report = [];
  for (const [who, allowed] of Object.entries(ROLES)) {
    await page.context().clearCookies();
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill(`${who}@marineos.local`);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/c\/xpert-marine\//, { timeout: 30000 }).catch(() => failures.push(`${who}: sign-in did not reach the company`));
    let ok = 0;
    for (const [mod, path] of Object.entries(PAGE_OF)) {
      const res = await page.goto(`${BASE}/c/xpert-marine/${path}`, { waitUntil: "networkidle", timeout: 60000 });
      // The refusal is a redirect sent from inside the streamed page: wait for it, then check.
      const forbidden = page.url().includes("/forbidden") || (await page.getByText("You don't have access to this page").count()) > 0;
      const should = allowed.includes(mod);
      if (should && (forbidden || !res || res.status() >= 400)) failures.push(`${who}: should open ${path} (status ${res && res.status()}, ${page.url()})`);
      else if (!should && !forbidden) failures.push(`${who}: should NOT open ${path}`);
      else ok++;
    }
    report.push(`${who}: ${ok}/${Object.keys(PAGE_OF).length} pages as expected`);
  }
  await page.context().clearCookies();
  return JSON.stringify({ report, failures }, null, 1);
}
