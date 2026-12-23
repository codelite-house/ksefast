import express, { NextFunction, Request, Response } from "express";
import rateLimit, { type Options as RateLimitOptions } from "express-rate-limit";
import { pathToFileURL } from "url";
import log from "./logger.js";
import { UsageMetrics } from "./metrics.js";

const KSEF_BASE_URLS: Record<string, string> = {
  demo: "https://api-test.ksef.mf.gov.pl/v2",
  prod: "https://api.ksef.mf.gov.pl/v2",
};

const CORS_ALLOW_METHODS = "GET, POST, OPTIONS";
const CORS_ALLOW_HEADERS = "Content-Type, Authorization";

function resolveAllowedOrigin(requestOrigin: string | undefined): string | null {
  const raw = process.env.KSEF_ALLOWED_ORIGINS?.trim();
  if (!raw) {
    // No allowlist configured: allow all only in non-production to avoid blocking
    // local dev; in production, block cross-origin requests rather than exposing
    // KSeF proxy to arbitrary domains.
    return process.env.NODE_ENV === "production" ? null : "*";
  }
  const allowed = raw.split(",").map((o) => o.trim()).filter(Boolean);
  if (requestOrigin && allowed.includes(requestOrigin)) return requestOrigin;
  return null;
}

export interface AppOptions {
  contactFormRateLimit?: Partial<RateLimitOptions>;
  /** Limit for the endpoints forwarded to KSeF; tests lower it. */
  ksefProxyRateLimit?: Partial<RateLimitOptions>;
  /**
   * Reverse proxies in front of this process, counted from it. Default 2 (TRUST_PROXY_HOPS overrides):
   * ingress -> frontend nginx -> this API, so the real client is two hops away. Too low and every
   * visitor shares one rate-limit bucket (the proxy's address); too high and a client can forge its
   * own address with X-Forwarded-For.
   */
  trustProxyHops?: number;
  /** Liczniki użycia; testy podają własną instancję, żeby czytać wartości. */
  metrics?: UsageMetrics;
}

type ContactMessageType = "ContactForm" | "ProblemReport";

interface M2MTokenCache {
  token: string;
  expiresAt: number;
}

let m2mTokenCache: M2MTokenCache | null = null;

async function getM2MToken(): Promise<string> {
  if (m2mTokenCache && Date.now() < m2mTokenCache.expiresAt - 30_000) {
    return m2mTokenCache.token;
  }

  const authority         = process.env.ZITADEL_AUTHORITY?.trim();
  const internalAuthority = process.env.ZITADEL_INTERNAL_AUTHORITY?.trim();
  const clientId          = process.env.ZITADEL_CLIENT_ID?.trim();
  const clientSecret      = process.env.ZITADEL_CLIENT_SECRET?.trim();
  const projectId         = process.env.CONTACT_SERVICE_PROJECT_ID?.trim();

  log.info('M2M token request', {
    authority: authority ?? null,
    internalAuthority: internalAuthority ?? null,
    clientId: clientId ?? null,
    secretSet: !!clientSecret,
  });

  if (!authority || !clientId || !clientSecret) {
    throw new Error("Missing ZITADEL_AUTHORITY, ZITADEL_CLIENT_ID or ZITADEL_CLIENT_SECRET");
  }
  if (!projectId) {
    throw new Error("Missing CONTACT_SERVICE_PROJECT_ID");
  }

  // Use internal cluster URL to avoid hairpin NAT (K3s/Flannel doesn't route
  // external IPs back to cluster services). Zitadel's virtual-host routing must still see the
  // external hostname. A custom `Host` header does NOT work here: Node's built-in fetch (undici)
  // silently drops it, so Zitadel saw the internal service name and answered 404 "Instance not
  // found". x-zitadel-instance-host / x-forwarded-host are not filtered by fetch and are honoured
  // by Zitadel for instance resolution.
  const tokenBase = internalAuthority ?? authority;
  const extraHeaders: Record<string, string> = internalAuthority
    ? (() => {
        const externalHost = new URL(authority).hostname;
        return { "x-zitadel-instance-host": externalHost, "x-forwarded-host": externalHost };
      })()
    : {};

  const response = await fetch(`${tokenBase}/oauth/v2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString("base64")}`,
      ...extraHeaders,
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: `openid urn:zitadel:iam:org:project:id:${projectId}:aud`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    log.error('M2M token fetch failed', { status: response.status });
    throw new Error(`Zitadel token fetch failed (${response.status}): ${body}`);
  }

  const data = await response.json() as { access_token: string; expires_in: number };
  m2mTokenCache = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return m2mTokenCache.token;
}

interface ContactMessageBody {
  name?: string;
  email?: string;
  message?: string;
  source?: string;
  messageType?: ContactMessageType;
  additionalProperties?: Record<string, unknown>;
}

function setCors(res: Response, req: Request): void {
  const origin = resolveAllowedOrigin(req.headers.origin);
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", CORS_ALLOW_METHODS);
  res.setHeader("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
  res.setHeader("Access-Control-Expose-Headers", "Retry-After");
  if (origin && origin !== "*") res.setHeader("Vary", "Origin");
}

function resolveBase(): string {
  const env = process.env.KSEF_ENV?.trim() ?? "demo";
  return KSEF_BASE_URLS[env] ?? KSEF_BASE_URLS.demo;
}

// Witrynę w contact-admin contact-service wybiera po DOKŁADNEJ wartości `source`
// (Platform__Apps__N__Source). Przy nieznanej odpowiada 202 i wyrzuca wiadomość.
const CONTACT_SOURCE = "ksefast";

// Bez domyślnego adresu: niewłaściwy endpoint ma inny kontrakt, a domyślny adres publiczny
// wysyłałby wiadomości z lokalnego uruchomienia na produkcję.
function resolveContactServiceUrl(): string {
  const url = process.env.CONTACT_SERVICE_URL?.trim();
  if (!url) throw new Error("Missing CONTACT_SERVICE_URL");
  return url;
}

async function buildContactServiceHeaders(): Promise<Record<string, string>> {
  const bearer = process.env.CONTACT_SERVICE_BEARER_TOKEN?.trim();
  if (bearer) {
    return {
      Authorization: bearer.startsWith("Bearer ") ? bearer : `Bearer ${bearer}`,
      "Content-Type": "application/json",
    };
  }

  const token = await getM2MToken();
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

function stripRefreshToken(body: unknown): unknown {
  if (typeof body !== "object" || body === null) return body;
  const { refreshToken: _refreshToken, ...rest } = body as Record<string, unknown>;
  return rest;
}

async function proxy(
  ksefUrl: string,
  init: RequestInit,
  res: Response,
  transformJson?: (body: unknown) => unknown,
): Promise<void> {
  const upstream = await fetch(ksefUrl, { ...init, signal: AbortSignal.timeout(30_000) });
  const ct = upstream.headers.get("content-type") ?? "";

  if (!upstream.ok) {
    // Przy 429 KSeF mówi, ile sekund czekać – bez tego przeglądarka nie wie, kiedy ponowić pobieranie.
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) res.setHeader("Retry-After", retryAfter);
    const body = ct.includes("application/json")
      ? await upstream.json()
      : await upstream.text();
    const msg =
      typeof body === "object" && body !== null
        ? ((body as Record<string, string>).exceptionDescription ??
          (body as Record<string, string>).message ??
          "KSeF upstream error")
        : String(body);
    res.status(upstream.status).json({ status: upstream.status, message: msg });
    return;
  }

  if (ct.includes("application/json")) {
    const body: unknown = await upstream.json();
    res.status(200).json(transformJson ? transformJson(body) : body);
    return;
  }

  res
    .status(200)
    .setHeader("Content-Type", ct || "text/plain")
    .send(await upstream.text());
}

export function createApp(options?: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  // Without this req.ip is the nginx pod for everyone, and the contact form limiter (5 per 15 min)
  // would count all visitors together (869fkeutm).
  const trustProxyHops = options?.trustProxyHops ?? Number.parseInt(process.env.TRUST_PROXY_HOPS ?? "2", 10);
  if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) app.set("trust proxy", trustProxyHops);
  app.use(express.json());

  // Anonimowe liczniki lejka (metrics.ts). /metrics nie jest pod /api/, więc nginx go nie wystawia –
  // czyta go tylko Prometheus z wnętrza klastra.
  const metrics = options?.metrics ?? new UsageMetrics();
  app.use(metrics.middleware());
  app.get("/metrics", (_req, res) => {
    res.type("text/plain; version=0.0.4").send(metrics.render());
  });

  // CORS preflight
  app.options("*", (req, res) => {
    setCors(res, req);
    res.status(200).end();
  });

  // The proxy forwards to KSeF without asking who calls, so one client must not be able to hammer MF
  // through it and get this server's address blocked there. Far above what a download needs (KSeF
  // itself allows 16 invoices a minute), because a whole office can share one address.
  app.use(
    ["/api/security", "/api/auth", "/api/invoices"],
    rateLimit({
      windowMs: 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res, _next, limiter) => {
        setCors(res, req);
        res.status(limiter.statusCode).json({ message: "Too many requests, please try again later." });
      },
      ...options?.ksefProxyRateLimit,
    }),
  );

  // GET /api/security/certificates  →  GET /security/public-key-certificates
  app.get("/api/security/certificates", async (req, res) => {
    setCors(res, req);
    try {
      await proxy(
        `${resolveBase()}/security/public-key-certificates`,
        {},
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // POST /api/auth/challenge  →  POST /auth/challenge
  app.post("/api/auth/challenge", async (req, res) => {
    setCors(res, req);
    try {
      await proxy(
        `${resolveBase()}/auth/challenge`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(req.body),
        },
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // POST /api/auth/token  →  POST /auth/ksef-token
  app.post("/api/auth/token", async (req, res) => {
    setCors(res, req);
    try {
      await proxy(
        `${resolveBase()}/auth/ksef-token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(req.body),
        },
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // GET /api/auth/status  →  GET /auth/{referenceNumber}
  app.get("/api/auth/status", async (req, res) => {
    setCors(res, req);
    const { referenceNumber } = req.query;
    if (!referenceNumber) {
      res.status(400).json({ message: "referenceNumber is required" });
      return;
    }
    const auth = req.headers.authorization ?? "";
    if (!auth) {
      res.status(401).json({ message: "Authorization is required" });
      return;
    }
    try {
      await proxy(
        `${resolveBase()}/auth/${encodeURIComponent(referenceNumber as string)}`,
        { headers: { Authorization: auth } },
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // POST /api/auth/redeem  →  POST /auth/token/redeem
  app.post("/api/auth/redeem", async (req, res) => {
    setCors(res, req);
    const auth = req.headers.authorization ?? "";
    if (!auth) {
      res.status(401).json({ message: "Authorization is required" });
      return;
    }
    try {
      // Przeglądarka używa tylko accessToken – refreshToken (ważny dłużej) nie wychodzi poza proxy.
      await proxy(
        `${resolveBase()}/auth/token/redeem`,
        { method: "POST", headers: { Authorization: auth } },
        res,
        stripRefreshToken,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // POST /api/invoices/metadata  →  POST /invoices/query/metadata
  app.post("/api/invoices/metadata", async (req, res) => {
    setCors(res, req);
    const auth = req.headers.authorization ?? "";
    if (!auth) {
      res.status(401).json({ message: "Authorization is required" });
      return;
    }
    // Validate pagination params to prevent injection and OOM (869eghj91).
    const rawOffset = Number(req.query.pageOffset ?? "0");
    const rawSize   = Number(req.query.pageSize   ?? "50");
    if (!Number.isInteger(rawOffset) || rawOffset < 0) {
      res.status(400).json({ message: "pageOffset must be a non-negative integer" });
      return;
    }
    if (!Number.isInteger(rawSize) || rawSize < 1 || rawSize > 100) {
      res.status(400).json({ message: "pageSize must be an integer between 1 and 100" });
      return;
    }
    const pageOffset = rawOffset;
    const pageSize   = rawSize;
    try {
      await proxy(
        `${resolveBase()}/invoices/query/metadata?sortOrder=Asc&pageOffset=${pageOffset}&pageSize=${pageSize}`,
        {
          method: "POST",
          headers: { Authorization: auth, "Content-Type": "application/json" },
          body: JSON.stringify(req.body),
        },
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  // POST /api/invoices/download {ksefNumber}  →  GET /invoices/ksef/{ksefNumber}
  // Numer KSeF (zawiera NIP sprzedawcy) idzie w treści żądania, żeby nie trafiał do logów dostępowych
  // nginx/ingress. Dawny GET z ?ksefNumber= został usunięty.
  app.post("/api/invoices/download", async (req, res) => {
    setCors(res, req);
    const ksefNumber: unknown = req.body?.ksefNumber;
    if (!ksefNumber || typeof ksefNumber !== "string") {
      res.status(400).json({ message: "ksefNumber is required" });
      return;
    }
    const auth = req.headers.authorization ?? "";
    if (!auth) {
      res.status(401).json({ message: "Authorization is required" });
      return;
    }
    try {
      await proxy(
        `${resolveBase()}/invoices/ksef/${encodeURIComponent(ksefNumber)}`,
        { headers: { Authorization: auth } },
        res,
      );
    } catch (e) {
      res.status(500).json({ message: (e as Error).message });
    }
  });

  const contactFormLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests, please try again later." },
    ...options?.contactFormRateLimit,
  });

  // POST /api/contact/messages  -> POST Contact Service /contact (M2M, ContactFormRequest)
  app.post("/api/contact/messages", contactFormLimiter, async (req, res) => {
    setCors(res, req);

    const body = (req.body ?? {}) as ContactMessageBody;
    if (!body.name?.trim() || !body.email?.trim() || !body.message?.trim()) {
      res.status(400).json({
        message: "name, email and message are required",
      });
      return;
    }

    if (body.messageType !== "ContactForm" && body.messageType !== "ProblemReport") {
      res.status(400).json({
        message: "messageType must be ContactForm or ProblemReport",
      });
      return;
    }

    try {
      const contactServiceUrl = resolveContactServiceUrl();
      const headers = await buildContactServiceHeaders();
      const upstream = await fetch(contactServiceUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: body.name.trim(),
          email: body.email.trim(),
          message: body.message.trim(),
          source: CONTACT_SOURCE,
          // `messageType` w ContactFormRequest to liczba i nie jest zapisywany, więc typ
          // zgłoszenia (i `source` z przeglądarki) idą w additionalProperties.
          additionalProperties: {
            ...body.additionalProperties,
            messageType: body.messageType,
            ...(body.source?.trim() ? { clientSource: body.source.trim() } : {}),
          },
        }),
        signal: AbortSignal.timeout(10_000),
      });

      const ct = upstream.headers.get("content-type") ?? "";
      const payload = ct.includes("application/json")
        ? await upstream.json()
        : await upstream.text();

      if (!upstream.ok) {
        log.warn('Contact service rejected message', { status: upstream.status });
        res.status(upstream.status).json(
          typeof payload === "object" && payload !== null
            ? payload
            : { message: String(payload || "Contact service error") },
        );
        return;
      }

      // Tylko 201 oznacza zapisaną wiadomość. 202 z `warning` = contact-service ją wyrzucił.
      if (upstream.status !== 201) {
        log.error('Contact message not stored', { status: upstream.status, payload });
        res.status(502).json({
          message: "Contact form is temporarily unavailable. Please try again later.",
        });
        return;
      }

      // Przeglądarka dostaje tylko potwierdzenie i id wiadomości (sprząta po nim lokalny test e2e).
      // Reszta odpowiedzi contact-service (publicToken, siteId…) to dane wewnętrzne.
      const id = typeof payload === "object" && payload !== null ? (payload as { id?: unknown }).id : undefined;
      res.status(201).json(typeof id === "string" ? { id } : {});
    } catch (e) {
      log.error('Contact form proxy error', { error: (e as Error).message });
      res.status(500).json({
        message: "Contact form is temporarily unavailable. Please try again later.",
      });
    }
  });

  // Zepsuty JSON, za duże body i każdy inny niezłapany błąd: krótka odpowiedź JSON. Domyślny handler
  // Expressa poza NODE_ENV=production oddaje HTML ze stack trace'em (ścieżki, wersje node_modules).
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    setCors(res, req);
    const httpError = err as { status?: unknown; statusCode?: unknown; type?: unknown };
    const status = Number(httpError.status ?? httpError.statusCode);
    if (status === 413) {
      res.status(413).json({ message: "Request body too large" });
      return;
    }
    if (status >= 400 && status < 500) {
      res.status(400).json({ message: "Invalid request body" });
      return;
    }
    log.error('Unhandled request error', { error: (err as Error)?.message ?? String(err) });
    res.status(500).json({ message: "Internal server error" });
  });

  return app;
}

export const app = createApp();

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = Number(process.env.PORT ?? 3001);
  log.info('KSeFast proxy starting', {
    port: PORT,
    zitadelAuthority: process.env.ZITADEL_AUTHORITY ?? null,
    zitadelClientId: process.env.ZITADEL_CLIENT_ID?.trim() ?? null,
    contactServiceUrl: process.env.CONTACT_SERVICE_URL ?? '(not set - contact form disabled)',
  });
  app.listen(PORT, "0.0.0.0", () => {
    log.info('KSeFast proxy listening', { port: PORT });
  });
}
