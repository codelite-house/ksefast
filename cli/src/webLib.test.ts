import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { guides } from "../../frontend/src/content/guides";
import { buildArchiveFileName, describeScope } from "../../frontend/src/lib/downloadScope";
import { parseInlineLinks } from "../../frontend/src/lib/inlineLinks";
import { parseResumeManifest } from "../../frontend/src/lib/resumeManifest";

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
