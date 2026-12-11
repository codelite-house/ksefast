import { formatMonth } from "./monthLabels";
import type { DateType, DownloadFormat, SubjectType } from "../types";

/** Filtry, którymi wybrano faktury do paczki (bez NIP-u i tokena). */
export interface DownloadScope {
  subjectTypes: SubjectType[];
  dateType: DateType;
  dateFrom: string;
  dateTo: string;
  format: DownloadFormat;
}

/** Foldery w paczce, gdy pobieramy kilka ról naraz – i człony nazwy pliku ZIP. */
export const SUBJECT_FOLDERS: Record<SubjectType, string> = {
  Subject1: "sprzedaz",
  Subject2: "zakupy",
  Subject3: "podmiot3",
  SubjectAuthorized: "upowazniony",
};

/** Dopełniacz, pasuje do „faktur(y) …”. */
export const SUBJECT_LABELS: Record<SubjectType, string> = {
  Subject1: "sprzedaży",
  Subject2: "zakupu",
  Subject3: "podmiotu 3",
  SubjectAuthorized: "podmiotu upoważnionego",
};

/** Np. „zakupu” albo „zakupu i sprzedaży”. */
export const describeSubjects = (subjectTypes: readonly SubjectType[]): string =>
  subjectTypes.map((subject) => SUBJECT_LABELS[subject]).join(" i ");

/** Np. „Faktury zakupu · Listopad 2026”. */
export const describeScope = (scope: Pick<DownloadScope, "subjectTypes" | "dateFrom">): string =>
  `Faktury ${describeSubjects(scope.subjectTypes)} · ${formatMonth(new Date(scope.dateFrom))}`;

/** Np. `ksefast-zakupy-2026-11-pdf.zip` – miesiąc faktur, nie dzień pobrania. */
export const buildArchiveFileName = (
  scope: Pick<DownloadScope, "subjectTypes" | "dateFrom" | "format">,
  suffix = "",
): string => {
  const date = new Date(scope.dateFrom);
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  const subjects = scope.subjectTypes.map((subject) => SUBJECT_FOLDERS[subject]).join("-");
  return `ksefast-${subjects}-${month}-${scope.format}${suffix}.zip`;
};
