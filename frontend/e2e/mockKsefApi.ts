import { constants, generateKeyPairSync, privateDecrypt } from "node:crypto";
import type { Page } from "@playwright/test";

import type { InvoiceMetadata, InvoiceQueryFilters, SubjectType } from "../src/types";

export interface MockInvoice {
  metadata: InvoiceMetadata;
  xml: string;
}

const der = (tag: number, ...parts: Buffer[]): Buffer => {
  const body = Buffer.concat(parts);
  const length =
    body.length < 0x80
      ? Buffer.from([body.length])
      : Buffer.from([0x82, body.length >> 8, body.length & 0xff]);
  return Buffer.concat([Buffer.from([tag]), length, body]);
};

/** Certyfikat w układzie X.509 z prawdziwym kluczem RSA (bez podpisu – aplikacja czyta z niego tylko klucz). */
const createCertificate = () => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const spki = publicKey.export({ type: "spki", format: "der" });
  const empty = () => der(0x30);
  const version = der(0xa0, der(0x02, Buffer.from([2])));
  const serial = der(0x02, Buffer.from([1]));
  // version, serial, signature, issuer, validity, subject, SPKI
  const tbs = der(0x30, version, serial, empty(), empty(), empty(), empty(), spki);
  return { certificate: der(0x30, tbs).toString("base64"), privateKey };
};

export const buildInvoice = (ksefNumber: string, invoiceNumber: string, issueDate: string): MockInvoice => ({
  metadata: {
    ksefNumber,
    invoiceNumber,
    issueDate,
    invoicingDate: `${issueDate}T10:00:00Z`,
    permanentStorageDate: `${issueDate}T10:00:00Z`,
    acquisitionDate: `${issueDate}T10:00:00Z`,
    formCode: "FA",
    invoiceType: "Vat",
    currency: "PLN",
    grossAmount: 123,
    netAmount: 100,
    vatAmount: 23,
    hasAttachment: false,
    invoicingMode: "Online",
    isSelfInvoicing: false,
    invoiceHash: "",
    seller: { name: "Dostawca", nip: "5252800978" },
    buyer: { name: "Moja firma", identifier: { type: "Nip", value: "7740001454" } },
  },
  xml: `<Faktura><P_2>${invoiceNumber}</P_2></Faktura>`,
});

interface MockOptions {
  validToken: string;
  invoices: Partial<Record<SubjectType, MockInvoice[]>>;
}

/** Zaślepia całe /api (proxy + KSeF). Zwraca to, co wysłała przeglądarka. */
export const mockKsefApi = async (page: Page, { validToken, invoices }: MockOptions) => {
  const { certificate, privateKey } = createCertificate();
  const calls = {
    /** Tokeny z kolejnych prób logowania, odszyfrowane kluczem zaślepki. */
    tokens: [] as string[],
    contexts: [] as unknown[],
    queries: [] as InvoiceQueryFilters[],
    downloads: [] as string[],
    /** Wszystko, co wyszło z przeglądarki: adres, nagłówki i treść. */
    sent: [] as string[],
    unexpected: [] as string[],
  };

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const endpoint = `${request.method()} ${new URL(request.url()).pathname}`;
    calls.sent.push(JSON.stringify([request.url(), await request.allHeaders(), request.postData()]));

    switch (endpoint) {
      case "GET /api/security/certificates":
        return route.fulfill({ json: [{ certificate, usage: ["KsefTokenEncryption"] }] });

      case "POST /api/auth/challenge":
        return route.fulfill({ json: { challenge: "challenge-1", timestamp: "", timestampMs: 1700000000000 } });

      case "POST /api/auth/token": {
        const body = request.postDataJSON();
        const decrypted = privateDecrypt(
          { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
          Buffer.from(body.encryptedToken, "base64"),
        ).toString();
        calls.tokens.push(decrypted.replace(/\|1700000000000$/, ""));
        calls.contexts.push(body.contextIdentifier);
        return route.fulfill({ json: { referenceNumber: "ref-1", authenticationToken: { token: "auth-1", validUntil: "" } } });
      }

      case "GET /api/auth/status":
        return route.fulfill({
          json: {
            status:
              calls.tokens.at(-1) === validToken
                ? { code: 200, description: "Uwierzytelnianie zakończone sukcesem" }
                : {
                    code: 450,
                    description: "Uwierzytelnianie zakończone niepowodzeniem z powodu błędnego tokenu",
                    details: ["Token nie został znaleziony"],
                  },
          },
        });

      case "POST /api/auth/redeem":
        return route.fulfill({ json: { accessToken: { token: "access-1", validUntil: "" } } });

      case "POST /api/invoices/metadata": {
        const filters = request.postDataJSON() as InvoiceQueryFilters;
        calls.queries.push(filters);
        const found = invoices[filters.subjectType] ?? [];
        return route.fulfill({
          json: { hasMore: false, isTruncated: false, invoices: found.map(({ metadata }) => metadata) },
        });
      }

      case "POST /api/invoices/download": {
        const { ksefNumber } = request.postDataJSON();
        calls.downloads.push(ksefNumber);
        const invoice = Object.values(invoices).flat().find(({ metadata }) => metadata.ksefNumber === ksefNumber);
        if (invoice) return route.fulfill({ contentType: "application/xml", body: invoice.xml });
      }
    }

    calls.unexpected.push(endpoint);
    return route.fulfill({ status: 404, json: { message: `Zaślepka nie zna: ${endpoint}` } });
  });

  return calls;
};
