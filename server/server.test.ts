import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { AddressInfo } from "node:net";
import { UsageMetrics } from "./metrics";
import { createApp } from "./server";

const originalFetch = globalThis.fetch;
const originalBearer = process.env.CONTACT_SERVICE_BEARER_TOKEN;
const originalContactServiceUrl = process.env.CONTACT_SERVICE_URL;
const originalAllowedOrigins = process.env.KSEF_ALLOWED_ORIGINS;
const originalNodeEnv = process.env.NODE_ENV;

beforeEach(() => {
  delete process.env.CONTACT_SERVICE_BEARER_TOKEN;
  delete process.env.ZITADEL_AUTHORITY;
  delete process.env.ZITADEL_CLIENT_ID;
  delete process.env.ZITADEL_CLIENT_SECRET;
  delete process.env.KSEF_ALLOWED_ORIGINS;
  delete process.env.NODE_ENV;
  process.env.CONTACT_SERVICE_URL = "http://contact-service.example/contact";
});

after(() => {
  globalThis.fetch = originalFetch;

  if (originalBearer === undefined) {
    delete process.env.CONTACT_SERVICE_BEARER_TOKEN;
  } else {
    process.env.CONTACT_SERVICE_BEARER_TOKEN = originalBearer;
  }

  if (originalContactServiceUrl === undefined) {
    delete process.env.CONTACT_SERVICE_URL;
  } else {
    process.env.CONTACT_SERVICE_URL = originalContactServiceUrl;
  }

  if (originalAllowedOrigins === undefined) {
    delete process.env.KSEF_ALLOWED_ORIGINS;
  } else {
    process.env.KSEF_ALLOWED_ORIGINS = originalAllowedOrigins;
  }

  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }
});

test("POST /api/contact/messages forwards payload to contact service", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "test-bearer-token";

  const app = createApp();
  let capturedRequest: Request | undefined;

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);

    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }

    capturedRequest = request;
    return new Response(JSON.stringify({ id: "abc-123", publicToken: "internal", siteId: "site-1" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane Doe",
        email: "jane@example.com",
        message: "Need help with KSeF sync",
        messageType: "ProblemReport",
        source: "ksefast-web",
        additionalProperties: {
          tenantId: "tenant-1",
          invoiceNumber: "FV/123",
        },
      }),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { id: "abc-123" }, "only the id leaves the proxy");

    assert.ok(capturedRequest);
    assert.equal(capturedRequest.url, "http://contact-service.example/contact");
    assert.equal(capturedRequest.method, "POST");
    assert.equal(capturedRequest.headers.get("authorization"), "Bearer test-bearer-token");

    const forwardedBody = await capturedRequest.json();
    assert.deepEqual(forwardedBody, {
      name: "Jane Doe",
      email: "jane@example.com",
      message: "Need help with KSeF sync",
      source: "ksefast",
      additionalProperties: {
        tenantId: "tenant-1",
        invoiceNumber: "FV/123",
        messageType: "ProblemReport",
        clientSource: "ksefast-web",
      },
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
});

test("POST /api/contact/messages uses bearer token when configured", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "jwt-token-123";

  const app = createApp();
  let capturedRequest: Request | undefined;

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);

    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }

    capturedRequest = request;
    return new Response(JSON.stringify({ submissionId: "jwt-abc-123" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "John Doe",
        email: "john@example.com",
        message: "Need support",
        messageType: "ContactForm",
        source: "ksefast-web",
        additionalProperties: {
          plan: "pro",
        },
      }),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), {}, "fields other than id are not passed through");

    assert.ok(capturedRequest);
    assert.equal(capturedRequest.headers.get("authorization"), "Bearer jwt-token-123");

    const forwardedBody = await capturedRequest.json();
    assert.deepEqual(forwardedBody, {
      name: "John Doe",
      email: "john@example.com",
      message: "Need support",
      source: "ksefast",
      additionalProperties: {
        plan: "pro",
        messageType: "ContactForm",
        clientSource: "ksefast-web",
      },
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
});

test("POST /api/contact/messages returns 500 when credentials are missing", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice@example.com",
        message: "Hello",
        messageType: "ContactForm",
        source: "ksefast-web",
        additionalProperties: {
          tenantId: "tenant-2",
        },
      }),
    });

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      message: "Contact form is temporarily unavailable. Please try again later.",
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
});

test("POST /api/contact/messages returns 400 when required fields are missing", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;

    const missingName = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.com", message: "Hi", messageType: "ContactForm" }),
    });
    assert.equal(missingName.status, 400);
    assert.deepEqual(await missingName.json(), { message: "name, email and message are required" });

    const missingEmail = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Bob", message: "Hi", messageType: "ContactForm" }),
    });
    assert.equal(missingEmail.status, 400);
    assert.deepEqual(await missingEmail.json(), { message: "name, email and message are required" });

    const missingMessage = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Bob", email: "b@c.com", messageType: "ContactForm" }),
    });
    assert.equal(missingMessage.status, 400);
    assert.deepEqual(await missingMessage.json(), { message: "name, email and message are required" });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
});

test("POST /api/contact/messages returns 400 for invalid messageType", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Eve",
        email: "eve@example.com",
        message: "Hack attempt",
        messageType: "InvalidType",
      }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      message: "messageType must be ContactForm or ProblemReport",
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
});

// ── Kontrakt POST /contact ──────────────────────────────────────────────────

// Pola rekordu ContactFormRequest z contact-service
// (src/ContactService.API/Controllers/ContactController.cs). Zmiana tam = zmiana tutaj.
const CONTACT_FORM_REQUEST_FIELDS = ["name", "email", "message", "source", "messageType", "additionalProperties"];

async function submitContactForm(upstream: () => Response, extra: Record<string, unknown> = {}) {
  let capturedBody: Record<string, unknown> | undefined;

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    capturedBody = await req.json() as Record<string, unknown>;
    return upstream();
  }) as typeof fetch;

  const server = createApp().listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "A", email: "a@b.com", message: "hi", messageType: "ContactForm", ...extra }),
    });
    return { status: response.status, body: await response.json() as Record<string, unknown>, forwarded: capturedBody };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const stored = () =>
  new Response(JSON.stringify({ id: "x" }), { status: 201, headers: { "Content-Type": "application/json" } });

test("contact: forwards only fields known to ContactFormRequest, with the fixed source", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";

  const result = await submitContactForm(stored, { source: "anything-from-browser" });

  assert.ok(result.forwarded);
  for (const field of Object.keys(result.forwarded)) {
    assert.ok(CONTACT_FORM_REQUEST_FIELDS.includes(field), `unknown field: ${field}`);
  }
  for (const field of ["name", "email", "message", "source"]) {
    assert.ok(result.forwarded[field], `required field missing: ${field}`);
  }
  // contact-service wybiera witrynę po dokładnym `source`; `messageType` ma tam typ int.
  assert.equal(result.forwarded["source"], "ksefast");
  assert.ok(!("messageType" in result.forwarded), "string messageType would fail model binding");
});

test("contact: 202 (message dropped) is not reported as success", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";

  const result = await submitContactForm(
    () => new Response(JSON.stringify({ warning: "No platform site configured" }), {
      status: 202,
      headers: { "Content-Type": "application/json" },
    }),
  );

  assert.equal(result.status, 502);
  assert.deepEqual(result.body, { message: "Contact form is temporarily unavailable. Please try again later." });
});

test("contact: without CONTACT_SERVICE_URL nothing is sent and the form reports an error", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  delete process.env.CONTACT_SERVICE_URL;

  const result = await submitContactForm(stored);

  assert.equal(result.status, 500);
  assert.equal(result.forwarded, undefined);
});

// ── CORS tests (869efmtc3) ──────────────────────────────────────────────────

test("does not expose x-powered-by", async () => {
  const app = createApp();
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await originalFetch(`http://127.0.0.1:${port}/api/contact/messages`, { method: "OPTIONS" });
    assert.equal(res.headers.get("x-powered-by"), null);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("CORS: no allowlist, non-production — returns wildcard origin", async () => {
  // NODE_ENV not set (dev mode), no KSEF_ALLOWED_ORIGINS
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  const app = createApp();
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("CORS: no allowlist, production — does NOT return origin header", async () => {
  process.env.NODE_ENV = "production";
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  const app = createApp();
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(res.headers.get("access-control-allow-origin"), null,
      "production with no allowlist must not set ACAO header");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("CORS: allowlisted origin is reflected", async () => {
  process.env.NODE_ENV = "production";
  process.env.KSEF_ALLOWED_ORIGINS = "https://app.example.com,https://other.example.com";
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  const app = createApp();
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "OPTIONS",
      headers: { Origin: "https://app.example.com" },
    });
    assert.equal(res.headers.get("access-control-allow-origin"), "https://app.example.com");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("CORS: non-allowlisted origin is rejected", async () => {
  process.env.NODE_ENV = "production";
  process.env.KSEF_ALLOWED_ORIGINS = "https://app.example.com";
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({}), { status: 201, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  const app = createApp();
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(res.headers.get("access-control-allow-origin"), null,
      "unknown origin must not be reflected");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

// ── /api/invoices/metadata — pageOffset/pageSize validation (869eghj91) ──────

async function startServer() {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "tok";
  const app = createApp();
  const server = app.listen(0);
  const port = (server.address() as AddressInfo).port;
  const close = () => new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  return { port, close };
}

test("POST /api/invoices/metadata — rejects negative pageOffset", async () => {
  const { port, close } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/metadata?pageOffset=-1`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json() as { message: string };
    assert.ok(body.message.includes("pageOffset"));
  } finally {
    await close();
  }
});

test("POST /api/invoices/metadata — rejects non-integer pageOffset", async () => {
  const { port, close } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/metadata?pageOffset=abc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json() as { message: string };
    assert.ok(body.message.includes("pageOffset"));
  } finally {
    await close();
  }
});

test("POST /api/invoices/metadata — rejects pageSize > 100", async () => {
  const { port, close } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/metadata?pageSize=1000`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json() as { message: string };
    assert.ok(body.message.includes("pageSize"));
  } finally {
    await close();
  }
});

test("POST /api/invoices/metadata — rejects pageSize < 1", async () => {
  const { port, close } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/metadata?pageSize=0`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json() as { message: string };
    assert.ok(body.message.includes("pageSize"));
  } finally {
    await close();
  }
});

// ── Rate limit tests (869efmtfd) ─────────────────────────────────────────────

test("POST /api/contact/messages returns 429 after rate limit is exceeded", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "test-token";

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ submissionId: "rl-test" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  // Low limit: max 2 per window so we can hit it quickly in tests
  const app = createApp({ contactFormRateLimit: { windowMs: 60_000, max: 2 } });
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const payload = JSON.stringify({
      name: "Flood Bot",
      email: "bot@example.com",
      message: "Hello",
      messageType: "ContactForm",
    });
    const headers = { "Content-Type": "application/json" };

    const r1 = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, { method: "POST", headers, body: payload });
    assert.equal(r1.status, 201, "1st request should succeed");

    const r2 = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, { method: "POST", headers, body: payload });
    assert.equal(r2.status, 201, "2nd request should succeed");

    const r3 = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, { method: "POST", headers, body: payload });
    assert.equal(r3.status, 429, "3rd request must be rate-limited");

    const body = await r3.json() as { message: string };
    assert.equal(body.message, "Too many requests, please try again later.");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

// 869fkeutm: behind ingress -> nginx the socket peer is the nginx pod. The limiter has to count the
// visitor the proxies saw (X-Forwarded-For: <client>, <ingress>), not the pod, and a forged leftmost
// entry must not buy a fresh allowance.
test("POST /api/contact/messages: rate limit counts each client behind the proxies separately", async () => {
  process.env.CONTACT_SERVICE_BEARER_TOKEN = "test-token";

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ submissionId: "xff-test" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const app = createApp({ contactFormRateLimit: { windowMs: 60_000, max: 1 }, trustProxyHops: 2 });
  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const body = JSON.stringify({ name: "A", email: "a@example.com", message: "Hi", messageType: "ContactForm" });
    const post = (xff: string) =>
      fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": xff },
        body,
      });

    assert.equal((await post("203.0.113.1, 10.0.0.9")).status, 201, "first visitor");
    assert.equal((await post("203.0.113.2, 10.0.0.9")).status, 201, "a different visitor has their own allowance");
    assert.equal((await post("203.0.113.1, 10.0.0.9")).status, 429, "the first visitor is limited");
    assert.equal(
      (await post("198.51.100.77, 203.0.113.1, 10.0.0.9")).status,
      429,
      "an address forged to the left of the real one buys nothing",
    );
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

// ── Proxy status passthrough tests (869ehyef7) ───────────────────────────────

test("proxy: passes through KSeF 401 status code (not hardcoded 400)", async () => {
  const app = createApp();
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ message: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/challenge`, { method: "POST" });
    assert.equal(res.status, 401, "KSeF 401 must be forwarded as 401, not remapped to 400");
    const body = await res.json() as { status: number };
    assert.equal(body.status, 401);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("proxy: passes through KSeF 429 status code (not hardcoded 400)", async () => {
  const app = createApp();
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ message: "Rate limit exceeded" }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/challenge`, { method: "POST" });
    assert.equal(res.status, 429, "KSeF 429 must be forwarded as 429, not remapped to 400");
    const body = await res.json() as { status: number };
    assert.equal(body.status, 429);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("proxy: passes through KSeF 500 status code (not hardcoded 400)", async () => {
  const app = createApp();
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ message: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/challenge`, { method: "POST" });
    assert.equal(res.status, 500, "KSeF 500 must be forwarded as 500, not remapped to 400");
    const body = await res.json() as { status: number };
    assert.equal(body.status, 500);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("proxy: forwards KSeF Retry-After on 429 so the browser knows when to retry", async () => {
  const app = createApp();
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(JSON.stringify({ status: { code: 429, description: "Too Many Requests" } }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "42" },
    });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/download`, {
      method: "POST",
      headers: { Authorization: "Bearer access", "Content-Type": "application/json" },
      body: JSON.stringify({ ksefNumber: "X" }),
    });
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("retry-after"), "42");
    assert.match(res.headers.get("access-control-expose-headers") ?? "", /Retry-After/);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("POST /api/invoices/download: ksefNumber from the body goes to the KSeF path, not the query", async () => {
  const app = createApp();
  let upstreamUrl = "";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    upstreamUrl = req.url;
    return new Response("<Faktura/>", { status: 200, headers: { "Content-Type": "application/xml" } });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/invoices/download`, {
      method: "POST",
      headers: { Authorization: "Bearer access", "Content-Type": "application/json" },
      body: JSON.stringify({ ksefNumber: "5265877635-20261001-0100A0B1C2D3-4E" }),
    });
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "<Faktura/>");
    assert.match(upstreamUrl, /\/invoices\/ksef\/5265877635-20261001-0100A0B1C2D3-4E$/);

    const missing = await fetch(`http://127.0.0.1:${port}/api/invoices/download`, {
      method: "POST",
      headers: { Authorization: "Bearer access", "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(missing.status, 400);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("GET /api/invoices/download with ?ksefNumber= no longer exists", async () => {
  const { port, close } = await startServer();
  try {
    const res = await originalFetch(`http://127.0.0.1:${port}/api/invoices/download?ksefNumber=X`, {
      headers: { Authorization: "Bearer access" },
    });
    assert.equal(res.status, 404);
  } finally {
    await close();
  }
});

test("malformed or oversized JSON returns a short JSON error without a stack trace", async () => {
  const { port, close } = await startServer();
  try {
    const malformed = await originalFetch(`http://127.0.0.1:${port}/api/auth/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    assert.equal(malformed.status, 400);
    assert.match(malformed.headers.get("content-type") ?? "", /application\/json/);
    const malformedText = await malformed.text();
    assert.deepEqual(JSON.parse(malformedText), { message: "Invalid request body" });
    assert.doesNotMatch(malformedText, /node_modules|at /);

    const oversized = await originalFetch(`http://127.0.0.1:${port}/api/auth/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pad: "x".repeat(200_000) }),
    });
    assert.equal(oversized.status, 413);
    assert.deepEqual(await oversized.json(), { message: "Request body too large" });
  } finally {
    await close();
  }
});

test("POST /api/auth/redeem: does not pass the refresh token to the browser", async () => {
  const app = createApp();
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    return new Response(
      JSON.stringify({
        accessToken: { token: "ACCESS", validUntil: "2026-11-04T12:00:00Z" },
        refreshToken: { token: "REFRESH", validUntil: "2026-11-11T12:00:00Z" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/redeem`, {
      method: "POST",
      headers: { Authorization: "Bearer auth" },
    });
    assert.equal(res.status, 200);
    const body = await res.json() as Record<string, unknown>;
    assert.deepEqual(body.accessToken, { token: "ACCESS", validUntil: "2026-11-04T12:00:00Z" });
    assert.equal("refreshToken" in body, false, "refresh token must stay out of the browser");
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

test("metrics: funnel requests are counted by step and status, /metrics exposes them", async () => {
  const metrics = new UsageMetrics();
  const app = createApp({ metrics });
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const req = new Request(input, init);
    if (req.url.includes("127.0.0.1") || req.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }
    const status = req.url.includes("/auth/ksef-token") ? 401 : 200;
    return new Response(JSON.stringify({ ok: true }), { status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  const server = app.listen(0);
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const auth = { Authorization: "Bearer x", "Content-Type": "application/json" };
    await fetch(`${base}/api/auth/challenge`, { method: "POST", headers: auth, body: "{}" });
    await fetch(`${base}/api/auth/token`, { method: "POST", headers: auth, body: "{}" });
    await fetch(`${base}/api/auth/redeem`, { method: "POST", headers: auth });
    await fetch(`${base}/api/invoices/metadata?pageOffset=0&pageSize=50`, { method: "POST", headers: auth, body: "{}" });
    await fetch(`${base}/api/invoices/metadata?pageOffset=1&pageSize=50`, { method: "POST", headers: auth, body: "{}" });
    await fetch(`${base}/api/invoices/download`, { method: "POST", headers: auth, body: JSON.stringify({ ksefNumber: "1" }) });
    await fetch(`${base}/api/invoices/download`, { method: "POST", headers: auth, body: JSON.stringify({ ksefNumber: "2" }) });

    assert.equal(metrics.count("auth_challenge", 200), 1);
    assert.equal(metrics.count("auth_token", 401), 1, "a rejected token is counted with its status");
    assert.equal(metrics.count("auth_redeem", 200), 1);
    assert.equal(metrics.count("invoice_query", 200), 1, "only the first page of a query counts");
    assert.equal(metrics.count("invoice_download", 200), 2);

    const res = await fetch(`${base}/metrics`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/plain/);
    assert.match(await res.text(), /ksefast_requests_total\{step="invoice_download",status="200"\} 2/);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});

// Regression: Node's fetch drops a custom `Host` header, so the internal Zitadel call must identify
// the external host with headers that survive (otherwise Zitadel answers 404 "Instance not found"
// and the contact form shows "temporarily unavailable"). Keep this test LAST: it fills the
// module-level M2M token cache, which would hide the "missing credentials" tests above.
test("POST /api/contact/messages: M2M token request carries the external Zitadel host in headers fetch keeps", async () => {
  process.env.ZITADEL_AUTHORITY = "https://auth.example.com";
  process.env.ZITADEL_INTERNAL_AUTHORITY = "http://zitadel.internal:8080";
  process.env.ZITADEL_CLIENT_ID = "ksefast-backend";
  process.env.ZITADEL_CLIENT_SECRET = "secret";
  process.env.CONTACT_SERVICE_PROJECT_ID = "123";

  const app = createApp();
  let tokenRequest: Request | undefined;

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);

    if (request.url.includes("127.0.0.1") || request.url.includes("localhost")) {
      return originalFetch(input as RequestInfo, init);
    }

    if (request.url === "http://zitadel.internal:8080/oauth/v2/token") {
      tokenRequest = request;
      return new Response(JSON.stringify({ access_token: "m2m-token", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ id: "abc-123", publicToken: "internal", siteId: "site-1" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const server = app.listen(0);

  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/contact/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane Doe",
        email: "jane@example.com",
        message: "Zitadel host routing",
        messageType: "ContactForm",
      }),
    });

    assert.equal(response.status, 201);
    assert.ok(tokenRequest, "the M2M token request should have been made to the internal authority");
    assert.equal(tokenRequest.headers.get("x-zitadel-instance-host"), "auth.example.com");
    assert.equal(tokenRequest.headers.get("x-forwarded-host"), "auth.example.com");
  } finally {
    delete process.env.ZITADEL_INTERNAL_AUTHORITY;
    delete process.env.CONTACT_SERVICE_PROJECT_ID;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

// 869fkeuu0: the KSeF endpoints forward anything upstream, so one client gets a bounded number of calls.
test("KSeF proxy endpoints share a per-client limit; the contact form keeps its own", async () => {
  const app = createApp({ ksefProxyRateLimit: { windowMs: 60_000, max: 2 } });
  const server = app.listen(0);

  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // Both are refused before anything is sent to KSeF (400 / 401), and still count.
    assert.equal((await originalFetch(`${base}/api/auth/status`)).status, 400);
    assert.equal((await originalFetch(`${base}/api/invoices/download`, { method: "POST" })).status, 400);

    const limited = await originalFetch(`${base}/api/auth/status`);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get("retry-after")) > 0, "the browser is told when to retry");
    assert.ok((await limited.json() as { message: string }).message);

    assert.equal((await originalFetch(`${base}/api/contact/messages`, { method: "POST" })).status, 400);
  } finally {
    await new Promise<void>((r, j) => server.close((e) => e ? j(e) : r()));
  }
});
