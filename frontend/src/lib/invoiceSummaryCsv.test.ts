import { describe, expect, it } from "vitest";

import type { InvoiceMetadata } from "../types";
import { buildSummaryCsv, csvCell, type SummaryRow } from "./invoiceSummaryCsv";

const metadata = (overrides: Partial<InvoiceMetadata> = {}): InvoiceMetadata => ({
  ksefNumber: "5555555555-20250808-9231003CA67B-BE",
  invoiceNumber: "FV/1/2025",
  issueDate: "2025-08-08",
  invoicingDate: "2025-08-08T10:15:00+02:00",
  permanentStorageDate: "2025-08-08T10:16:00+02:00",
  acquisitionDate: "2025-08-08T10:16:00+02:00",
  formCode: "FA (3)",
  invoiceType: "Vat",
  currency: "PLN",
  grossAmount: 123,
  netAmount: 100,
  vatAmount: 23,
  hasAttachment: false,
  invoicingMode: "Online",
  isSelfInvoicing: false,
  invoiceHash: "hash",
  seller: { name: "Sprzedawca sp. z o.o.", nip: "5555555555" },
  buyer: { name: "Nabywca S.A.", identifier: { type: "Nip", value: "1111111111" } },
  ...overrides,
});

const row = (overrides: Partial<InvoiceMetadata> = {}, extra: Partial<SummaryRow> = {}): SummaryRow => ({
  metadata: metadata(overrides),
  filePath: "faktura.xml",
  ...extra,
});

/** Wiersze CSV bez BOM-u i nagłówka. */
const dataLines = (csv: string): string[] => csv.replace(/^﻿/, "").split("\r\n").slice(1, -1);

describe("csvCell – CSV/formula injection", () => {
  it.each(["=CMD|' /C calc'!A0", "+1+1", "-2+3", "@SUM(A1:A2)"])("poprzedza apostrofem tekst zaczynający się od formuły: %s", (value) => {
    expect(csvCell(value).replace(/^"|"$/g, "")).toMatch(/^'/);
  });

  it.each(["\t=1+1", "\r=1+1", "  =1+1", "\tcokolwiek"])("łapie formułę po wiodących białych znakach: %j", (value) => {
    expect(csvCell(value).replace(/^"/, "")).toMatch(/^'/);
  });

  it("zostawia zwykły tekst bez zmian", () => {
    expect(csvCell("Firma Kowalski")).toBe("Firma Kowalski");
    expect(csvCell("FV/1/2025")).toBe("FV/1/2025");
  });

  it("nie zamienia ujemnej kwoty (korekty) w tekst", () => {
    expect(csvCell("-12,50")).toBe('"-12,50"');
    expect(csvCell("-12")).toBe("-12");
  });

  it("cytuje cudzysłów, średnik, przecinek i nową linię, podwajając cudzysłów", () => {
    expect(csvCell('Firma "Kowalski"')).toBe('"Firma ""Kowalski"""');
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell("a,=1+1")).toBe('"a,=1+1"');
    expect(csvCell("a\r\nb")).toBe('"a\r\nb"');
  });

  it("formuła z cudzysłowem dostaje apostrof i poprawne cytowanie", () => {
    expect(csvCell('=HYPERLINK("http://zly.pl","klik")')).toBe('"\'=HYPERLINK(""http://zly.pl"",""klik"")"');
  });
});

describe("buildSummaryCsv", () => {
  it("UTF-8 z BOM, separator średnik, CRLF", () => {
    const csv = buildSummaryCsv([row()]);
    expect(csv.startsWith("﻿Numer faktury;Numer KSeF;")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(dataLines(csv)).toEqual([
      "FV/1/2025;5555555555-20250808-9231003CA67B-BE;Podstawowa;2025-08-08;2025-08-08;5555555555;Sprzedawca sp. z o.o.;1111111111;Nabywca S.A.;\"100,00\";\"23,00\";\"123,00\";PLN;faktura.xml",
    ]);
  });

  it.each([
    ["nazwa sprzedawcy", { seller: { name: "=CMD()", nip: "5555555555" } }],
    ["nazwa nabywcy", { buyer: { name: "+48 123", identifier: { type: "None" as const } } }],
    ["numer faktury", { invoiceNumber: "@SUM(1)" }],
    ["nazwa z tabulatorem na początku", { seller: { name: "\t-1+1" } }],
    ["nazwa z nową linią przed formułą", { seller: { name: "\n=1+1" } }],
  ])("tekst od kontrahenta (%s) nie trafia do CSV jako formuła", (_label, overrides) => {
    const csv = buildSummaryCsv([row(overrides)]);
    const cells = dataLines(csv)[0].split(";");
    for (const cell of cells) {
      expect(cell.replace(/^"/, "")).not.toMatch(/^[\t\r ]*[=+\-@]/);
    }
  });

  it("zwykła nazwa kontrahenta zostaje bez apostrofu", () => {
    const csv = buildSummaryCsv([row()]);
    expect(csv).not.toContain("'");
  });

  it("nowe linie w nazwie zamienia na spacje (jeden wiersz na fakturę)", () => {
    const csv = buildSummaryCsv([row({ seller: { name: "Firma\r\nKowalski", nip: "5555555555" } })]);
    expect(dataLines(csv)).toHaveLength(1);
    expect(dataLines(csv)[0]).toContain(";Firma Kowalski;");
  });

  it("ujemne kwoty korekty zostają liczbami", () => {
    const csv = buildSummaryCsv([row({ invoiceType: "Kor", netAmount: -100, vatAmount: -23, grossAmount: -123 })]);
    expect(dataLines(csv)[0]).toContain(';Korygująca;');
    expect(dataLines(csv)[0]).toContain(';"-100,00";"-23,00";"-123,00";');
  });

  it("faktura niepobrana (brak filePath) dostaje odsyłacz do BRAKUJACE.txt", () => {
    const csv = buildSummaryCsv([row({}, { filePath: undefined })]);
    expect(dataLines(csv)[0].endsWith(";NIE POBRANO – patrz BRAKUJACE.txt")).toBe(true);
  });

  it("paczka zakup+sprzedaż: kolumna Rodzaj i sortowanie folder → data → numer (numerycznie)", () => {
    const csv = buildSummaryCsv([
      row({ invoiceNumber: "FV/10/2025", issueDate: "2025-08-02" }, { folder: "zakupy" }),
      row({ invoiceNumber: "S/1/2025", issueDate: "2025-08-01" }, { folder: "sprzedaz" }),
      row({ invoiceNumber: "FV/2/2025", issueDate: "2025-08-02" }, { folder: "zakupy" }),
      row({ invoiceNumber: "FV/9/2025", issueDate: "2025-08-01" }, { folder: "zakupy" }),
    ]);

    expect(csv.replace(/^﻿/, "").startsWith("Rodzaj;Numer faktury;")).toBe(true);
    expect(dataLines(csv).map((line) => line.split(";").slice(0, 2).join(" "))).toEqual([
      "Sprzedaż S/1/2025",
      "Zakup FV/9/2025",
      "Zakup FV/2/2025",
      "Zakup FV/10/2025",
    ]);
  });

  it("bez folderów nie ma kolumny Rodzaj", () => {
    expect(buildSummaryCsv([row()]).replace(/^﻿/, "").startsWith("Numer faktury;")).toBe(true);
  });
});
