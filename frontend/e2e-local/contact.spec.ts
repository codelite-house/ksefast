import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const CONTACT_ADMIN = "http://contact-admin.localhost";

/** Hasła losuje lokalnie env.py z repo infrastructure; można je też podać w zmiennych środowiskowych. */
const adminCredentials = () => {
  const login = process.env.CLH_ADMIN_LOGIN ?? "admin@codelitehouse.com";
  if (process.env.CLH_ADMIN_PASSWORD) return { login, password: process.env.CLH_ADMIN_PASSWORD };

  const secrets = execFileSync(
    "wsl",
    ["-u", "root", "-e", "cat", "/var/lib/codelitehouse-local/secrets.json"],
    { encoding: "utf8" },
  );
  const password = JSON.parse(secrets)["terraform.TF_VAR_super_admin_initial_password"];
  if (!password) throw new Error("Brak hasła administratora. Ustaw CLH_ADMIN_PASSWORD.");
  return { login, password: password as string };
};

const loginToContactAdmin = async (page: Page) => {
  const { login, password } = adminCredentials();
  await page.goto(CONTACT_ADMIN);
  await page.getByRole("button", { name: "Tylko niezbędne" }).click();
  await page.getByRole("button", { name: "Zaloguj się" }).first().click();

  await expect(page).toHaveURL(/^http:\/\/login\.localhost\//);
  await page.getByLabel(/^Email/).fill(login);
  await page.getByLabel(/^Hasło/).fill(password);

  // Nagłówki panelu przydadzą się do skasowania wiadomości po teście. Administrator platformy bez
  // X-Tenant-Override dostaje 403, a pierwsze żądania panelu jeszcze go nie mają.
  const apiRequest = page.waitForRequest((request) => {
    const headers = request.headers();
    return request.url().startsWith(`${CONTACT_ADMIN}/api/v1/messages`) && "x-tenant-override" in headers;
  });
  await page.getByRole("button", { name: /^zaloguj się$/i }).click();
  const headers = (await apiRequest).headers();
  return { authorization: headers["authorization"], "x-tenant-override": headers["x-tenant-override"] };
};

/** Przez fetch w przeglądarce: Node na Windows nie rozwiązuje nazw *.localhost. */
const deleteMessage = (page: Page, id: string, headers: Record<string, string>) =>
  page.evaluate(
    async ({ id, headers }) => (await fetch(`/api/v1/messages/${id}`, { method: "DELETE", headers })).status,
    { id, headers },
  );

test("wiadomość z formularza KSeFast widać w contact-admin", async ({ page }) => {
  const marker = `e2e-${Date.now()}`;

  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Kontakt" }).click();
  const form = page.locator("#kontakt");
  await form.getByLabel(/^Imię i nazwisko/).fill("Jan E2E");
  // Domena przechwytywana przez Mailpit, więc autoodpowiedź nie wyjdzie na zewnątrz.
  await form.getByLabel(/^Adres e-mail/).fill(`${marker}@e2e.local`);
  await form.getByLabel(/^Wiadomość/).fill(`Zgłoszenie ${marker}`);

  const submitted = page.waitForResponse((response) => response.url().endsWith("/api/contact/messages"));
  await form.getByRole("button", { name: "Wyślij wiadomość" }).click();
  const response = await submitted;
  expect(response.status(), "status odpowiedzi proxy (429 oznacza limit 5 wiadomości na 15 minut)").toBe(201);
  await expect(form.getByText("Twoja wiadomość została wysłana")).toBeVisible();
  const { id } = await response.json();

  const headers = await loginToContactAdmin(page);
  try {
    await page.getByPlaceholder(/^Szukaj po nazwisku/).fill(marker);
    const rows = page.getByRole("row").filter({ hasText: marker });
    await expect(rows).toHaveCount(1);
    await expect(rows.getByRole("cell", { name: "ksefast Contact" })).toBeVisible();
    await expect(rows.getByRole("cell", { name: "Jan E2E" })).toBeVisible();
    await expect(rows.getByRole("cell", { name: `${marker}@e2e.local` })).toBeVisible();

    await rows.getByRole("cell", { name: "Jan E2E" }).click();
    await expect(page.getByText(`Zgłoszenie ${marker}`)).toBeVisible();
  } finally {
    expect.soft(await deleteMessage(page, id, headers), "sprzątanie po teście").toBe(204);
  }
});
