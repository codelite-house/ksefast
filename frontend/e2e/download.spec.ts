import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";

import { buildInvoice, mockKsefApi } from "./mockKsefApi";

const TOKEN = "20261201-EC-POPRAWNY|nip-7740001454|sekret";
const NIP = "7740001454";

const PURCHASES = [
  buildInvoice("5252800978-20261105-AAAAAAAAAAAA-01", "FV-11-A", "2026-11-05"),
  buildInvoice("5252800978-20261120-BBBBBBBBBBBB-02", "FV-11-B", "2026-11-20"),
];
const SALES = [buildInvoice("7740001454-20261110-CCCCCCCCCCCC-03", "SPRZEDAZ-1", "2026-11-10")];

const setup = async (page: Page) => {
  // Stała data: lista miesięcy w formularzu liczy się od „dziś”.
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00+01:00"));
  return mockKsefApi(page, { validToken: TOKEN, invoices: { Subject1: SALES, Subject2: PURCHASES } });
};

const tokenField = (page: Page) => page.getByLabel(/^Token KSeF/);
const submitButton = (page: Page) => page.getByRole("button", { name: "Pobierz paczkę ZIP z fakturami" });
const successHeading = (page: Page) => page.getByRole("heading", { name: "Gotowe! Pobrano 2 faktury" });

test("faktury kosztowe za listopad: od poradnika do paczki ZIP", async ({ page }) => {
  const calls = await setup(page);

  await page.goto("/faktury-zakupowe-ksef");
  await page.getByRole("main").getByRole("link", { name: "Pobierz faktury", exact: true }).click();
  await expect(page).toHaveURL(/\/#pobierz$/);

  await tokenField(page).fill(TOKEN);
  await page.getByLabel(/^NIP firmy/).fill(NIP);
  await page.getByRole("radio", { name: "Listopad 2026" }).click();
  await page.getByRole("radio", { name: /^XML ZIP/ }).click();
  // Rodzaju faktur celowo nie wybieramy: domyślny mają być zakupy, potwierdzone przed pobraniem.
  await expect(page.getByText("Faktury zakupu · Listopad 2026 · XML")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await submitButton(page).click();
  const download = await downloadPromise;
  await expect(successHeading(page)).toBeVisible();

  // Do KSeF poszło właściwe zapytanie, a token wyłącznie zaszyfrowany.
  expect(calls.unexpected).toEqual([]);
  expect(calls.tokens).toEqual([TOKEN]);
  expect(calls.sent.filter((request) => request.includes("sekret"))).toEqual([]);
  expect(calls.contexts).toEqual([{ type: "Nip", value: NIP }]);
  expect(calls.queries).toEqual([
    {
      subjectType: "Subject2",
      dateRange: { dateType: "Invoicing", from: "2026-10-31T23:00:00.000Z", to: "2026-11-30T22:59:59.000Z" },
    },
  ]);
  expect(calls.downloads).toEqual(PURCHASES.map(({ metadata }) => metadata.ksefNumber));

  // Paczka.
  expect(download.suggestedFilename()).toBe("ksefast-zakupy-2026-11-xml.zip");
  const zip = await JSZip.loadAsync(await readFile(await download.path()));
  const invoiceFile = ({ metadata }: (typeof PURCHASES)[number]) =>
    `${metadata.invoiceNumber}__${metadata.ksefNumber}.xml`;
  expect(Object.keys(zip.files).sort()).toEqual(
    [...PURCHASES.map(invoiceFile), "manifest.json", "zestawienie.csv"].sort(),
  );
  for (const invoice of PURCHASES) {
    expect(await zip.file(invoiceFile(invoice))!.async("string")).toBe(invoice.xml);
  }
  const csv = await zip.file("zestawienie.csv")!.async("string");
  expect(csv).toContain("FV-11-A");
  expect(csv).toContain("FV-11-B");
});

test("odrzucony token: komunikat po polsku, po poprawce pobranie się udaje", async ({ page }) => {
  const calls = await setup(page);

  await page.goto("/");
  await tokenField(page).fill("zly-token");
  await page.getByLabel(/^NIP firmy/).fill(NIP);
  await submitButton(page).click();

  const alert = page.getByRole("alert").filter({ hasText: "Nie udało się pobrać faktur" });
  await expect(alert).toContainText("Logowanie do KSeF nie powiodło się");
  await expect(alert).toContainText("Token nie został znaleziony");
  expect(calls.queries).toEqual([]);
  // Nic nie trzeba wpisywać od nowa poza tokenem.
  await expect(page.getByLabel(/^NIP firmy/)).toHaveValue(NIP);

  await tokenField(page).fill(TOKEN);
  // Stary błąd dotyczył poprzedniego tokena: znika przy poprawce, jeszcze przed ponownym wysłaniem.
  await expect(alert).toHaveCount(0);
  const downloadPromise = page.waitForEvent("download");
  await submitButton(page).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("ksefast-zakupy-2026-11-xml.zip");
  await expect(successHeading(page)).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(calls.tokens).toEqual(["zly-token", TOKEN]);
  expect(calls.unexpected).toEqual([]);
});

test("zgoda przy pobieraniu prowadzi do warunków powierzenia w regulaminie", async ({ page }) => {
  await page.goto("/#pobierz");
  await page.getByRole("link", { name: "warunkami powierzenia danych z faktur" }).click();

  await expect(page).toHaveURL(/\/regulamin#powierzenie$/);
  await expect(page.getByRole("heading", { level: 1, name: "Regulamin" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^6\. Powierzenie przetwarzania danych/ })).toBeInViewport();
});
