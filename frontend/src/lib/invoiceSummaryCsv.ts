import type { InvoiceMetadata } from "../types";

/**
 * Zestawienie faktur jako CSV dla polskiego Excela: UTF-8 z BOM, separator „;”, przecinek dziesiętny,
 * CRLF. Otwiera się dwuklikiem bez kreatora importu.
 */

export const SUMMARY_FILE_NAME = "zestawienie.csv";

export interface SummaryRow {
  metadata: InvoiceMetadata;
  /** Folder w paczce (`zakupy`/`sprzedaz`), gdy pobrano obie strony naraz. */
  folder?: string;
  /** Ścieżka pliku faktury w paczce; brak = faktura niepobrana (np. limit KSeF). */
  filePath?: string;
}

const INVOICE_TYPES: Record<string, string> = {
  Vat: "Podstawowa",
  Zal: "Zaliczkowa",
  Kor: "Korygująca",
  Roz: "Rozliczeniowa",
  Upr: "Uproszczona",
  KorZal: "Korygująca zaliczkową",
  KorRoz: "Korygująca rozliczeniową",
  VatPef: "PEF podstawowa",
  VatPefSp: "PEF specjalizowana",
  KorPef: "PEF korygująca",
  VatRr: "RR podstawowa",
  KorVatRr: "RR korygująca",
};

const FOLDER_LABELS: Record<string, string> = { zakupy: "Zakup", sprzedaz: "Sprzedaż" };

const safeText = (value: string | null | undefined): string => (value ?? "").replace(/\r?\n/g, " ").trim();

const amount = (value: number | null | undefined): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(2).replace(".", ",") : "";

const dateOnly = (value: string | null | undefined): string => (value ?? "").slice(0, 10);

const buyerId = ({ identifier }: InvoiceMetadata["buyer"]): string => {
  if (!identifier || identifier.type === "None") return "";
  const value = identifier.value ?? "";
  return identifier.type === "Nip" ? value : `${identifier.type === "VatUe" ? "VAT UE" : "Inny"}: ${value}`;
};

/** Komórka, którą Excel potraktowałby jak formułę (także po wiodących spacjach albo tabulatorze). */
const FORMULA_START = /^[\s]*[=+\-@]|^[\t\r]/;
/** Kwota z przecinkiem dziesiętnym: ujemna (korekta) ma zostać liczbą, a nie tekstem. */
const PLAIN_NUMBER = /^-?\d+(,\d+)?$/;

/**
 * Każda kolumna przechodzi tędy. Tekst od kontrahenta (nazwa, numer faktury, nazwa pliku) mógłby być
 * formułą (CSV injection): poprzedzamy go apostrofem, który Excel ukrywa w komórce. Cytujemy też
 * przecinki: Excel z separatorem „,” rozciąłby komórkę, a kawałek po przecinku mógłby być formułą.
 */
export const csvCell = (value: string): string => {
  const text = FORMULA_START.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;
  return /[";,\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const buildSummaryCsv = (rows: SummaryRow[]): string => {
  const withFolders = rows.some((row) => row.folder);
  const header = [
    ...(withFolders ? ["Rodzaj"] : []),
    "Numer faktury",
    "Numer KSeF",
    "Typ faktury",
    "Data wystawienia",
    "Data przyjęcia w KSeF",
    "NIP sprzedawcy",
    "Sprzedawca",
    "Identyfikator nabywcy",
    "Nabywca",
    "Netto",
    "VAT",
    "Brutto",
    "Waluta",
    "Plik w paczce",
  ];

  const sorted = [...rows].sort(
    (a, b) =>
      (a.folder ?? "").localeCompare(b.folder ?? "") ||
      a.metadata.issueDate.localeCompare(b.metadata.issueDate) ||
      a.metadata.invoiceNumber.localeCompare(b.metadata.invoiceNumber, "pl", { numeric: true }),
  );

  const lines = sorted.map(({ metadata, folder, filePath }) => [
    ...(withFolders ? [FOLDER_LABELS[folder ?? ""] ?? folder ?? ""] : []),
    safeText(metadata.invoiceNumber),
    metadata.ksefNumber,
    INVOICE_TYPES[metadata.invoiceType] ?? metadata.invoiceType ?? "",
    dateOnly(metadata.issueDate),
    dateOnly(metadata.invoicingDate),
    metadata.seller?.nip ?? "",
    safeText(metadata.seller?.name),
    safeText(buyerId(metadata.buyer)),
    safeText(metadata.buyer?.name),
    amount(metadata.netAmount),
    amount(metadata.vatAmount),
    amount(metadata.grossAmount),
    metadata.currency ?? "",
    filePath ?? "NIE POBRANO – patrz BRAKUJACE.txt",
  ]);

  return "﻿" + [header, ...lines].map((cells) => cells.map(csvCell).join(";")).join("\r\n") + "\r\n";
};
