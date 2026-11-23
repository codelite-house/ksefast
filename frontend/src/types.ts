export type EnvironmentName = "demo" | "prod";

// AuthenticationContextIdentifierType z OpenAPI spec KSeF v2
export type ContextIdentifierType =
  | "Nip"
  | "InternalId"
  | "NipVatUe"
  | "PeppolId";

// InvoiceQuerySubjectType z OpenAPI spec KSeF v2
export type SubjectType =
  | "Subject1"
  | "Subject2"
  | "Subject3"
  | "SubjectAuthorized";

/** Wybór w formularzu: jedna rola z KSeF albo zakupy i sprzedaż razem w jednej paczce. */
export type SubjectChoice = SubjectType | "Both";

/** Faktury zakupu (Subject2) i sprzedaży (Subject1) – kolejność = kolejność pobierania. */
export const BOTH_SUBJECT_TYPES: readonly SubjectType[] = ["Subject2", "Subject1"];

// InvoiceQueryDateType z OpenAPI spec KSeF v2
export type DateType = "Issue" | "Invoicing" | "PermanentStorage";

export type DownloadFormat = "xml" | "pdf";

export interface DownloadInvoicesRequest {
  environment: EnvironmentName;
  token: string;
  contextType: ContextIdentifierType;
  contextValue: string;
  /** Jedna rola albo kilka – wtedy faktury trafiają do jednego ZIP-a, każda rola w osobnym folderze. */
  subjectTypes: SubjectType[];
  dateType: DateType;
  dateFrom: string;
  dateTo: string;
  format: DownloadFormat;
  /** Dociągnięcie brakujących: pobierz tylko faktury o tych numerach KSeF. */
  onlyKsefNumbers?: string[];
}

// Odpowiada schematowi PublicKeyCertificate z OpenAPI spec KSeF v2 (/security/public-key-certificates)
export interface PublicCertificateInfo {
  certificate: string;
  validFrom?: string;
  validTo?: string;
  usage?: string[];
}

// Odpowiada AuthenticationChallengeResponse z OpenAPI spec KSeF v2 (POST /auth/challenge)
export interface KsefChallengeResponse {
  challenge: string;
  timestamp: string;
  timestampMs: number;
}

// Body dla POST /auth/ksef-token (przez proxy POST /auth/token)
// Odpowiada InitTokenAuthenticationRequest z OpenAPI spec KSeF v2
export interface InitTokenAuthRequest {
  challenge: string;
  contextIdentifier: {
    type: ContextIdentifierType;
    value: string;
  };
  encryptedToken: string;
  authorizationPolicy: null;
}

// Odpowiada AuthenticationInitResponse z OpenAPI spec KSeF v2 (POST /auth/ksef-token)
export interface KsefInitAuthResponse {
  referenceNumber: string;
  authenticationToken: {
    token: string;
    validUntil: string;
  };
}

// Odpowiada AuthenticationOperationStatusResponse z OpenAPI spec KSeF v2 (GET /auth/{referenceNumber})
export interface KsefOperationStatus {
  code: number;
  description: string;
  details?: string[];
}

export interface KsefAuthStatusResponse {
  status: KsefOperationStatus;
  isTokenRedeemed?: boolean | null;
}

// Odpowiada AuthenticationTokensResponse z OpenAPI spec KSeF v2 (POST /auth/token/redeem).
// Proxy nie przekazuje refreshToken do przeglądarki (aplikacja go nie używa).
export interface KsefTokensResponse {
  accessToken: {
    token: string;
    validUntil: string;
  };
  refreshToken?: {
    token: string;
    validUntil: string;
  };
}

// Filtry dla POST /invoices/query/metadata (przez proxy POST /invoices/metadata)
// Odpowiada InvoiceQueryFilters + InvoiceQueryDateRange z OpenAPI spec KSeF v2
export interface InvoiceQueryFilters {
  subjectType: SubjectType;
  dateRange: {
    dateType: DateType;
    from: string;
    to: string;
  };
}

// Odpowiada InvoiceMetadata z OpenAPI spec KSeF v2
export interface InvoiceMetadata {
  ksefNumber: string;
  invoiceNumber: string;
  issueDate: string;
  invoicingDate: string;
  permanentStorageDate: string;
  acquisitionDate: string;
  formCode: string;
  invoiceType: string;
  currency: string;
  grossAmount: number;
  netAmount: number;
  vatAmount: number;
  hasAttachment: boolean;
  invoicingMode: string;
  isSelfInvoicing: boolean;
  invoiceHash: string;
  seller: {
    name?: string;
    nip?: string;
  };
  /** Nabywca – w API KSeF v2 z identyfikatorem (NIP, VAT UE, inny albo brak), nie samym NIP-em. */
  buyer: {
    name?: string | null;
    identifier: {
      type: "Nip" | "VatUe" | "Other" | "None";
      value?: string | null;
    };
  };
}

// Odpowiada odpowiedzi POST /invoices/query/metadata z OpenAPI spec KSeF v2
export interface QueryInvoicesResponse {
  hasMore: boolean;
  isTruncated: boolean;
  permanentStorageHwmDate?: string | null;
  invoices: InvoiceMetadata[];
}

export interface DownloadedInvoice {
  metadata: InvoiceMetadata;
  xml: string;
}

export type DownloadPhase = "auth" | "metadata" | "download" | "archive";

export interface DownloadProgress {
  phase: DownloadPhase;
  message: string;
  current?: number;
  total?: number;
  /** Pauza po limicie KSeF: znacznik czasu (ms), kiedy pobieranie ruszy dalej. */
  resumeAt?: number;
}

export type ContactMessageType = "ContactForm" | "ProblemReport";

export interface ContactSubmissionRequest {
  name: string;
  email: string;
  message: string;
  messageType: ContactMessageType;
  source?: string;
  additionalProperties?: Record<string, unknown>;
}
