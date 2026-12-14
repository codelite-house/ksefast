import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateInvoice } from "@akmf/ksef-fe-invoice-converter";

import { convertXmlToPdf, MAX_XML_FILE_BYTES } from "./xmlToPdf";

// Generator MF jest ciężki i przeglądarkowy – tu sprawdzamy tylko, z czym go wołamy.
vi.mock("@akmf/ksef-fe-invoice-converter", () => ({ generateInvoice: vi.fn() }));

const generateInvoiceMock = vi.mocked(generateInvoice);
const pdfBlob = new Blob(["%PDF-1.7"], { type: "application/pdf" });

const KSEF_NUMBER = "5555555555-20250808-9231003CA67B-BE";
const SELLER_NIP = "5555555555";
const BUYER_NIP = "1111111111";

const invoiceXml = ({ issueDate = "2025-08-08", sellerNip = SELLER_NIP, prefix = "" } = {}) => {
  const t = (name: string, body: string) => `<${prefix}${name}>${body}</${prefix}${name}>`;
  const ns = prefix ? ` xmlns:${prefix.slice(0, -1)}="http://crd.gov.pl/wzor/2025/06/25/13775/"` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<${prefix}Faktura${ns}>` +
    t("Podmiot1", t("DaneIdentyfikacyjne", (sellerNip ? t("NIP", sellerNip) : "") + t("Nazwa", "Sprzedawca"))) +
    t("Podmiot2", t("DaneIdentyfikacyjne", t("NIP", BUYER_NIP) + t("Nazwa", "Nabywca"))) +
    t("Fa", t("P_1", issueDate) + t("P_2", "FV/1/2025")) +
    `</${prefix}Faktura>`
  );
};

const xmlFile = (content: string, name = `${KSEF_NUMBER}.xml`) => new File([content], name, { type: "text/xml" });

const lastCallOptions = () => generateInvoiceMock.mock.calls.at(-1)![1];

beforeEach(() => {
  generateInvoiceMock.mockReset();
  generateInvoiceMock.mockResolvedValue(pdfBlob as never);
});

describe("convertXmlToPdf – kod QR tylko dla faktury z numerem KSeF", () => {
  it("numer KSeF w nazwie + NIP sprzedawcy + data P_1 → numer KSeF, data przyjęcia i QR", async () => {
    const result = await convertXmlToPdf(xmlFile(invoiceXml()));

    expect(result).toMatchObject({ fileName: `${KSEF_NUMBER}.pdf`, blob: pdfBlob, withKsefNumber: true });
    expect(lastCallOptions()).toMatchObject({ nrKSeF: KSEF_NUMBER, acDate: "08.08.2025" });
    expect(lastCallOptions().qrCode).toMatch(
      new RegExp(`^https://qr\\.ksef\\.mf\\.gov\\.pl/invoice/${SELLER_NIP}/08-08-2025/[A-Za-z0-9_-]+$`),
    );
  });

  it("QR bierze NIP sprzedawcy (Podmiot1), nie nabywcy, także przy prefiksie przestrzeni nazw", async () => {
    await convertXmlToPdf(xmlFile(invoiceXml({ prefix: "tns:" })));

    expect(lastCallOptions().qrCode).toContain(`/invoice/${SELLER_NIP}/`);
    expect(lastCallOptions().qrCode).not.toContain(BUYER_NIP);
  });

  it("numer KSeF pisany małymi literami w nazwie pliku jest normalizowany", async () => {
    const result = await convertXmlToPdf(xmlFile(invoiceXml(), `pobrane_${KSEF_NUMBER.toLowerCase()}.xml`));

    expect(result.withKsefNumber).toBe(true);
    expect(lastCallOptions().nrKSeF).toBe(KSEF_NUMBER);
    expect(lastCallOptions().qrCode).toBeDefined();
  });

  it("bez numeru KSeF w nazwie pliku → brak QR, mimo NIP-u i daty w treści", async () => {
    const result = await convertXmlToPdf(xmlFile(invoiceXml(), "szkic-faktury.xml"));

    expect(result).toMatchObject({ fileName: "szkic-faktury.pdf", withKsefNumber: false });
    expect(lastCallOptions()).toEqual({ nrKSeF: "", acDate: undefined, qrCode: undefined });
  });

  it.each(["2025-08-08T10:00:00", "08.08.2025", "20250808"])("P_1 w innym formacie (%s) → brak QR", async (issueDate) => {
    const result = await convertXmlToPdf(xmlFile(invoiceXml({ issueDate })));

    expect(result.withKsefNumber).toBe(true);
    expect(lastCallOptions().nrKSeF).toBe(KSEF_NUMBER);
    expect(lastCallOptions().qrCode).toBeUndefined();
  });

  it("brak NIP-u sprzedawcy → brak QR (nie bierze NIP-u nabywcy)", async () => {
    await convertXmlToPdf(xmlFile(invoiceXml({ sellerNip: "" })));

    expect(lastCallOptions().qrCode).toBeUndefined();
  });
});

describe("convertXmlToPdf – odrzucanie plików", () => {
  it("plik większy niż 5 MB → błąd przed parsowaniem i generowaniem", async () => {
    const file = new File([new Uint8Array(MAX_XML_FILE_BYTES + 1)], `${KSEF_NUMBER}.xml`);
    const arrayBuffer = vi.spyOn(file, "arrayBuffer");

    await expect(convertXmlToPdf(file)).rejects.toThrow("większy niż 5 MB");
    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(generateInvoiceMock).not.toHaveBeenCalled();
  });

  it("plik dokładnie 5 MB nie jest odrzucany za rozmiar", async () => {
    const xml = invoiceXml();
    const file = xmlFile(xml + " ".repeat(MAX_XML_FILE_BYTES - new TextEncoder().encode(xml).length));
    expect(file.size).toBe(MAX_XML_FILE_BYTES);

    await expect(convertXmlToPdf(file)).resolves.toMatchObject({ withKsefNumber: true });
  });

  it.each([
    ["XML bez elementu Faktura (UPO)", `<?xml version="1.0"?><Potwierdzenie><NumerKSeF>${KSEF_NUMBER}</NumerKSeF></Potwierdzenie>`, "nie faktura KSeF"],
    ["PDF", "%PDF-1.7 ...", "już jest PDF"],
    ["plik tekstowy", "to nie jest xml", "nie jest plik XML"],
  ])("%s → czytelny błąd, generator nie jest wołany", async (_label, content, message) => {
    await expect(convertXmlToPdf(xmlFile(content))).rejects.toThrow(message);
    expect(generateInvoiceMock).not.toHaveBeenCalled();
  });

  it("wyjątek generatora (nieobsługiwany XML) → komunikat po polsku, nie surowy błąd biblioteki", async () => {
    generateInvoiceMock.mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'P_15')"));

    // toThrow(Error) porównuje cały komunikat – surowy tekst biblioteki by go nie przeszedł.
    await expect(convertXmlToPdf(xmlFile(invoiceXml()))).rejects.toThrow(
      new Error("Nie udało się odczytać faktury. Sprawdź, czy to plik XML faktury z KSeF (FA(2) lub FA(3))."),
    );
  });
});
