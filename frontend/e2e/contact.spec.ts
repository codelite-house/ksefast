import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { STUB_PORT } from "./ports";

const STUB_URL = `http://127.0.0.1:${STUB_PORT}`;
const MESSAGE = "Nie mogę pobrać faktur za listopad.";

const resetStub = (request: APIRequestContext, dropMessages = false) =>
  request.post(`${STUB_URL}/e2e/reset`, { data: { dropMessages } });

const received = async (request: APIRequestContext) => (await request.get(`${STUB_URL}/e2e/received`)).json();

const contact = (page: Page) => {
  const section = page.locator("#kontakt");
  return {
    name: section.getByLabel(/^Imię i nazwisko/),
    email: section.getByLabel(/^Adres e-mail/),
    message: section.getByLabel(/^Wiadomość/),
    submit: section.getByRole("button", { name: "Wyślij wiadomość" }),
    success: section.getByText("Twoja wiadomość została wysłana"),
    error: section.getByText("Nie udało się wysłać wiadomości"),
  };
};

const openAndFill = async (page: Page, email = "jan@example.com") => {
  await page.goto("/");
  // Tak trafia tu użytkownik: link „Kontakt” w nagłówku.
  await page.getByRole("banner").getByRole("link", { name: "Kontakt" }).click();
  const form = contact(page);
  await expect(form.name).toBeInViewport();
  await form.name.fill("Jan Testowy");
  await form.email.fill(email);
  await form.message.fill(MESSAGE);
  return form;
};

test("wiadomość dociera do contact-service", async ({ page, request }) => {
  await resetStub(request);
  const form = await openAndFill(page);

  await form.submit.click();

  await expect(form.success).toBeVisible();
  await expect(form.error).toHaveCount(0);
  await expect(form.message).toHaveValue("");
  expect(await received(request)).toEqual([
    {
      name: "Jan Testowy",
      email: "jan@example.com",
      message: MESSAGE,
      source: "ksefast",
      additionalProperties: { page: "/", messageType: "ProblemReport", clientSource: "ksefast-web" },
    },
  ]);
});

test("wiadomość wyrzucona przez contact-service (202) to błąd, a treść zostaje w polach", async ({ page, request }) => {
  await resetStub(request, true);
  const form = await openAndFill(page);

  await form.submit.click();

  await expect(form.error).toBeVisible();
  await expect(form.success).toHaveCount(0);
  await expect(form.name).toHaveValue("Jan Testowy");
  await expect(form.email).toHaveValue("jan@example.com");
  await expect(form.message).toHaveValue(MESSAGE);
  expect(await received(request)).toHaveLength(1);
});

test("błędny e-mail: komunikat przy polu i nic nie jest wysyłane", async ({ page, request }) => {
  await resetStub(request);
  const apiCalls: string[] = [];
  page.on("request", (sent) => {
    if (sent.url().includes("/api/contact/")) apiCalls.push(sent.url());
  });
  const form = await openAndFill(page, "jan-bez-malpy");

  await form.submit.click();

  // Dymek rysuje przeglądarka (walidacja HTML), więc sprawdzamy jej stan i fokus na polu.
  await expect(form.email).toBeFocused();
  expect(await form.email.evaluate((input: HTMLInputElement) => input.validationMessage)).not.toBe("");
  expect(apiCalls).toEqual([]);

  // Po poprawce ten sam formularz wysyła się normalnie: to walidacja go zatrzymała, nie coś innego.
  await form.email.fill("jan@example.com");
  await form.submit.click();
  await expect(form.success).toBeVisible();
  expect(apiCalls).toHaveLength(1);
});
