import { SUBJECT_FOLDERS, type DownloadScope } from "./downloadScope";
import type { DateType, SubjectType } from "../types";

/** Dane potrzebne do dokończenia częściowej paczki, odczytane z jej manifest.json. */
export interface ResumeData {
  scope: DownloadScope;
  ksefNumbers: string[];
}

const SUBJECT_TYPES = Object.keys(SUBJECT_FOLDERS);
const DATE_TYPES: readonly string[] = ["Issue", "Invoicing", "PermanentStorage"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isDate = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));

const parseScope = (filters: unknown, format: unknown): DownloadScope | null => {
  if (!isRecord(filters)) return null;
  const { subjectTypes, dateType, dateFrom, dateTo } = filters;
  if (
    !Array.isArray(subjectTypes) ||
    subjectTypes.length === 0 ||
    !subjectTypes.every((subject) => SUBJECT_TYPES.includes(subject)) ||
    !DATE_TYPES.includes(dateType as string) ||
    !isDate(dateFrom) ||
    !isDate(dateTo) ||
    (format !== "xml" && format !== "pdf")
  ) {
    return null;
  }
  return { subjectTypes: subjectTypes as SubjectType[], dateType: dateType as DateType, dateFrom, dateTo, format };
};

/** Czyta manifest częściowej paczki. Rzuca błąd z komunikatem dla użytkownika, gdy nie ma czego dokończyć. */
export const parseResumeManifest = (json: string): ResumeData => {
  let manifest: unknown;
  try {
    manifest = JSON.parse(json);
  } catch {
    manifest = null;
  }
  if (!isRecord(manifest) || !Array.isArray(manifest.invoices)) {
    throw new Error("To nie jest paczka z KSeFast. Wybierz plik ZIP pobrany z tej strony.");
  }

  const missing: unknown[] = Array.isArray(manifest.missingInvoices) ? manifest.missingInvoices : [];
  const ksefNumbers = missing
    .map((invoice) => (isRecord(invoice) ? invoice.ksefNumber : undefined))
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  if (ksefNumbers.length === 0) {
    throw new Error("Ta paczka jest kompletna – nie brakuje w niej żadnej faktury.");
  }

  const scope = parseScope(manifest.filters, manifest.format);
  if (!scope) {
    throw new Error(
      "Ta paczka pochodzi ze starszej wersji KSeFast i nie da się jej dokończyć. Pobierz miesiąc od nowa.",
    );
  }
  return { scope, ksefNumbers };
};
