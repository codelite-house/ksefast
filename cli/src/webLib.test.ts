import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { guides } from "../../frontend/src/content/guides";
import { buildArchiveFileName, describeScope } from "../../frontend/src/lib/downloadScope";
import { parseInlineLinks } from "../../frontend/src/lib/inlineLinks";
import { parseResumeManifest } from "../../frontend/src/lib/resumeManifest";
import { describeNonInvoice, pdfFileName } from "../../frontend/src/lib/invoiceFileName";
import { buildSummaryCsv, csvCell } from "../../frontend/src/lib/invoiceSummaryCsv";
import type { InvoiceMetadata } from "../../frontend/src/types";

describe("CSV: neutralizacja formuł w każdej kolumnie", () => {
  test("formuły dostają apostrof, także po spacji i tabulatorze", () => {
    assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
    assert.equal(csvCell("  +1+1"), "'  +1+1");
    assert.equal(csvCell("\t=1"), "'\t=1");
    assert.equal(csvCell("zwykły tekst"), "zwykły tekst");
  });

  test("ujemna kwota zostaje liczbą", () => {
    assert.equal(csvCell("-12,50"), '"-12,50"');
    assert.equal(csvCell("-12"), "-12");
  });

  test("przecinki, średniki i cudzysłowy są cytowane", () => {
    assert.equal(csvCell("a,=1"), '"a,=1"');
    assert.equal(csvCell('a;"b"'), '"a;""b"""');
  });

  test("kolumna „Plik w paczce” też jest neutralizowana", () => {
    const metadata = {
      invoiceNumber: "FV/1",
      ksefNumber: "5265877635-20261001-0100A0B1C2D3-4E",
      invoiceType: "Vat",
      issueDate: "2026-10-01",
      invoicingDate: "2026-10-01T10:00:00Z",
      seller: { nip: "5265877635", name: "Firma" },
      buyer: { identifier: { type: "None" }, name: "Nabywca" },
      netAmount: -100,
      vatAmount: -23,
      grossAmount: -123,
      currency: "PLN",
    } as unknown as InvoiceMetadata;
    const csv = buildSummaryCsv([{ metadata, filePath: "=cmd|' /C calc'!A0" }]);
    const row = csv.split("\r\n")[1];
    assert.ok(row.endsWith(";'=cmd|' /C calc'!A0"), row);
    assert.ok(row.includes(";\"-100,00\";\"-23,00\";\"-123,00\";"), row);
  });
});

describe("konwerter: nazwa PDF-a z nazwy pliku XML", () => {
  test("bez separatorów ścieżek i kropek na początku", () => {
    assert.equal(pdfFileName("faktura.xml"), "faktura.pdf");
    assert.equal(pdfFileName("..\\..\\evil.xml"), "-..-evil.pdf");
    assert.equal(pdfFileName("../x.XML"), "-x.pdf");
    assert.equal(pdfFileName("..xml"), "faktura.pdf");
    assert.equal(pdfFileName(".xml"), "faktura.pdf");
  });

  test("osobny komunikat dla PDF-a, pliku spoza XML i obcego XML-a", () => {
    assert.match(describeNonInvoice("%PDF-1.7\n...") ?? "", /już jest PDF/);
    assert.match(describeNonInvoice("Nazwa;NIP\n") ?? "", /nie jest plik XML/);
    assert.match(describeNonInvoice('﻿<?xml version="1.0"?><Potwierdzenie/>') ?? "", /nie faktura KSeF/);
    assert.equal(describeNonInvoice('<?xml version="1.0"?><tns:Faktura xmlns:tns="x"></tns:Faktura>'), null);
  });
});

const dateFrom = new Date(2026, 10, 1).toISOString();
const dateTo = new Date(2026, 10, 30).toISOString();

describe("zakres pobierania", () => {
  test("nazwa pliku i opis zawierają rodzaj faktur i miesiąc", () => {
    const scope = { subjectTypes: ["Subject2" as const], dateFrom, format: "pdf" as const };
    assert.equal(buildArchiveFileName(scope), "ksefast-zakupy-2026-11-pdf.zip");
    assert.equal(describeScope(scope), "Faktury zakupu · Listopad 2026");
  });

  test("zakupy i sprzedaż razem, paczka częściowa", () => {
    const scope = { subjectTypes: ["Subject2" as const, "Subject1" as const], dateFrom, format: "xml" as const };
    assert.equal(buildArchiveFileName(scope, "-czesciowa"), "ksefast-zakupy-sprzedaz-2026-11-xml-czesciowa.zip");
    assert.equal(describeScope(scope), "Faktury zakupu i sprzedaży · Listopad 2026");
  });
});

describe("parseResumeManifest", () => {
  const manifest = {
    format: "pdf",
    filters: { subjectTypes: ["Subject2"], dateType: "Invoicing", dateFrom, dateTo },
    invoices: [],
    missingInvoices: [{ ksefNumber: "A" }, { ksefNumber: "B" }],
  };
  const parse = (value: unknown) => parseResumeManifest(JSON.stringify(value));

  test("odtwarza filtry i listę brakujących", () => {
    assert.deepEqual(parse(manifest), {
      scope: { subjectTypes: ["Subject2"], dateType: "Invoicing", dateFrom, dateTo, format: "pdf" },
      ksefNumbers: ["A", "B"],
    });
  });

  test("kompletna paczka", () => {
    assert.throws(() => parse({ ...manifest, missingInvoices: undefined }), /kompletna/);
  });

  test("paczka ze starszej wersji (bez filtrów) albo z błędnymi filtrami", () => {
    assert.throws(() => parse({ ...manifest, filters: undefined }), /starszej wersji/);
    assert.throws(() => parse({ ...manifest, filters: { ...manifest.filters, subjectTypes: ["toString"] } }), /starszej wersji/);
    assert.throws(() => parse({ ...manifest, filters: { ...manifest.filters, dateFrom: "x" } }), /starszej wersji/);
  });

  test("obcy plik", () => {
    assert.throws(() => parseResumeManifest("nie json"), /nie jest paczka/);
    assert.throws(() => parse({}), /nie jest paczka/);
  });
});

describe("linki w poradnikach", () => {
  test("dzieli tekst na fragmenty", () => {
    assert.deepEqual(parseInlineLinks("Otwórz [X](/x) i [Y](https://y.pl)."), [
      { text: "Otwórz " },
      { text: "X", href: "/x" },
      { text: " i " },
      { text: "Y", href: "https://y.pl" },
      { text: "." },
    ]);
  });

  test("nie tworzy linków o innych schematach", () => {
    assert.deepEqual(parseInlineLinks("[X](javascript:alert)"), [{ text: "[X](javascript:alert)" }]);
  });

  test("linki wewnętrzne w poradnikach prowadzą do istniejących stron", () => {
    const paths = new Set(["/#pobierz", ...guides.map((guide) => `/${guide.slug}`)]);
    const hrefs = guides
      .flatMap((guide) => guide.sections)
      .flatMap((s) => [...(s.paragraphs ?? []), ...(s.steps ?? []), ...(s.bullets ?? [])])
      .flatMap(parseInlineLinks)
      .flatMap(({ href }) => (href?.startsWith("/") ? [href] : []));
    assert.ok(hrefs.length > 5);
    for (const href of hrefs) assert.ok(paths.has(href), href);
  });
});
