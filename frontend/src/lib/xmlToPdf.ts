import JSZip from "jszip";
import { generateInvoice } from "@akmf/ksef-fe-invoice-converter";

import { buildKsefQrUrl } from "./buildKsefQrUrl";

/**
 * Konwerter plików XML faktur (FA) na PDF – w całości w przeglądarce, bez tokena i serwera.
 * Moduł ładowany dynamicznie (generator MF jest ciężki), patrz XmlToPdfConverter.
 */

export const MAX_XML_FILE_BYTES = 5 * 1024 * 1024;

/** Numer KSeF: NIP-RRRRMMDD-część techniczna-suma kontrolna, np. 5555555555-20250808-9231003CA67B-BE. */
const KSEF_NUMBER_PATTERN = /(\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2})/i;

export interface ConvertedPdf {
  fileName: string;
  blob: Blob;
  /** Czy PDF ma numer KSeF i kod QR (numer znaleziony w nazwie pliku). */
  withKsefNumber: boolean;
}

const tagValue = (xml: string, tag: string): string | undefined =>
  new RegExp(`<(?:\\w+:)?${tag}>\\s*([^<]+?)\\s*</(?:\\w+:)?${tag}>`).exec(xml)?.[1];

/** NIP sprzedawcy: pierwszy NIP wewnątrz Podmiot1. */
const sellerNip = (xml: string): string | undefined => {
  const podmiot1 = /<(?:\w+:)?Podmiot1>([\s\S]*?)<\/(?:\w+:)?Podmiot1>/.exec(xml)?.[1];
  return podmiot1 ? tagValue(podmiot1, "NIP") : undefined;
};

const pdfFileName = (xmlName: string) => `${xmlName.replace(/\.xml$/i, "") || "faktura"}.pdf`;

export const convertXmlToPdf = async (file: File): Promise<ConvertedPdf> => {
  if (file.size > MAX_XML_FILE_BYTES) {
    throw new Error("Plik jest większy niż 5 MB – to raczej nie jest pojedyncza faktura.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const xml = new TextDecoder("utf-8").decode(bytes);
  if (!/<(?:\w+:)?Faktura[\s>]/.test(xml)) {
    throw new Error("To nie jest faktura ustrukturyzowana KSeF (brak elementu Faktura).");
  }

  const ksefNumber = KSEF_NUMBER_PATTERN.exec(file.name)?.[1].toUpperCase();
  const nip = sellerNip(xml);
  const issueDate = tagValue(xml, "P_1");

  // Kod QR (KOD I) liczymy z oryginalnych bajtów pliku – tylko gdy znamy numer KSeF, bo bez niego
  // plik może być szkicem spoza KSeF, a QR sugerowałby, że faktura jest w systemie.
  let qrCode: string | undefined;
  if (ksefNumber && nip && issueDate && /^\d{4}-\d{2}-\d{2}$/.test(issueDate)) {
    qrCode = await buildKsefQrUrl(bytes, nip, issueDate);
  }

  let blob: Blob;
  try {
    const xmlFile = new File([bytes], file.name, { type: "text/xml" });
    const acDate = ksefNumber ? ksefNumber.replace(/^\d{10}-(\d{4})(\d{2})(\d{2})-.*$/, "$3.$2.$1") : undefined;
    blob = await generateInvoice(xmlFile, { nrKSeF: ksefNumber ?? "", acDate, qrCode }, "blob");
  } catch {
    throw new Error("Nie udało się odczytać faktury. Sprawdź, czy to plik XML faktury z KSeF (FA(2) lub FA(3)).");
  }

  return { fileName: pdfFileName(file.name), blob, withKsefNumber: !!ksefNumber };
};

/** Kilka PDF-ów w jednym ZIP; powtarzające się nazwy dostają sufiks. */
export const zipPdfs = async (pdfs: ConvertedPdf[]): Promise<Blob> => {
  const zip = new JSZip();
  const used = new Map<string, number>();
  for (const pdf of pdfs) {
    const count = used.get(pdf.fileName) ?? 0;
    used.set(pdf.fileName, count + 1);
    const name = count === 0 ? pdf.fileName : pdf.fileName.replace(/\.pdf$/, `_${count + 1}.pdf`);
    zip.file(name, pdf.blob);
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
};
