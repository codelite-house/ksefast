import type { DownloadedInvoice } from "../types";

export const sanitizeFilePart = (value: string): string =>
  value
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "_")
    .slice(0, 80);

/**
 * Nazwa PDF-a z konwertera, z nazwy pliku XML. File.name pochodzi od użytkownika: bez sanityzacji
 * `\` i `..` trafiłyby do ścieżek w ZIP-ie.
 */
export const pdfFileName = (xmlName: string): string =>
  `${sanitizeFilePart(xmlName.replace(/\.xml$/i, "")).replace(/^\.+/, "") || "faktura"}.pdf`;

/**
 * Czemu plik wrzucony do konwertera nie jest fakturą KSeF – osobny komunikat dla PDF-a, pliku spoza XML
 * i obcego XML-a (np. UPO, JPK). null = wygląda na fakturę.
 */
export const describeNonInvoice = (text: string): string | null => {
  const start = text.replace(/^﻿/, "").trimStart();
  if (start.startsWith("%PDF")) {
    return "To już jest PDF. Konwerter zamienia na PDF pliki XML faktur z KSeF.";
  }
  if (!start.startsWith("<")) {
    return "To nie jest plik XML. Wybierz plik .xml faktury pobrany z KSeF.";
  }
  if (!/<(?:\w+:)?Faktura[\s>]/.test(text)) {
    return "To plik XML, ale nie faktura KSeF (np. UPO albo JPK). Wybierz XML samej faktury.";
  }
  return null;
};

/** Nazwa pliku faktury: `<numer faktury>__<numer KSeF>.<rozszerzenie>`. */
export const buildInvoiceFileName = (
  invoice: Pick<DownloadedInvoice, "metadata">,
  extension: string,
): string => {
  const invoiceNumber = sanitizeFilePart(
    invoice.metadata.invoiceNumber || invoice.metadata.ksefNumber,
  );
  const ksefNumber = sanitizeFilePart(invoice.metadata.ksefNumber);
  return `${invoiceNumber}__${ksefNumber}.${extension}`;
};
