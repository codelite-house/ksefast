/**
 * Backend dla testu formularza kontaktowego: prawdziwe proxy (server/server.ts) i zaślepka Zitadel
 * oraz contact-service. Uruchamia go frontend/playwright.config.ts przez tsx.
 */
import http from "node:http";

import { createApp } from "../server.js";

const API_PORT = Number(process.env.E2E_API_PORT);
const STUB_PORT = Number(process.env.E2E_STUB_PORT);

const CLIENT_ID = "e2e-client";
const CLIENT_SECRET = "e2e-secret";
const ACCESS_TOKEN = "e2e-access-token";
const STUB_URL = `http://127.0.0.1:${STUB_PORT}`;

Object.assign(process.env, {
  ZITADEL_AUTHORITY: STUB_URL,
  ZITADEL_CLIENT_ID: CLIENT_ID,
  ZITADEL_CLIENT_SECRET: CLIENT_SECRET,
  CONTACT_SERVICE_PROJECT_ID: "e2e-project",
  CONTACT_SERVICE_URL: `${STUB_URL}/contact`,
});
// Adres lub token z powłoki dewelopera nie może wysłać wiadomości poza zaślepkę.
delete process.env.ZITADEL_INTERNAL_AUTHORITY;
delete process.env.CONTACT_SERVICE_BEARER_TOKEN;

let received: unknown[] = [];
let dropMessages = false;

/** Zachowuje się jak POST /contact w contact-service: 401 bez tokena, 400 bez pól, 202 = wiadomość wyrzucona. */
const handleContact = (authorization: string | undefined, body: Record<string, unknown>): [number, unknown] => {
  if (authorization !== `Bearer ${ACCESS_TOKEN}`) return [401, {}];
  received.push(body);
  const valid = ["name", "email", "message", "source"].every((field) => typeof body[field] === "string");
  if (!valid) return [400, { title: "One or more validation errors occurred." }];
  if (dropMessages || body.source !== "ksefast") return [202, { warning: "No platform site configured." }];
  return [201, { id: "message-1" }];
};

const stub = http.createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const reply = (status: number, payload: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(payload));
  };

  switch (`${req.method} ${req.url}`) {
    case "POST /oauth/v2/token": {
      const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
      return req.headers.authorization === `Basic ${basic}`
        ? reply(200, { access_token: ACCESS_TOKEN, expires_in: 3600 })
        : reply(401, { error: "invalid_client" });
    }
    case "POST /contact":
      return reply(...handleContact(req.headers.authorization, JSON.parse(body)));

    // Sterowanie z testu.
    case "POST /e2e/reset":
      received = [];
      dropMessages = JSON.parse(body).dropMessages;
      return reply(200, {});
    case "GET /e2e/received":
      return reply(200, received);
  }
  return reply(404, {});
});

stub.listen(STUB_PORT, "127.0.0.1", () => {
  // Limit 5 wiadomości na 15 minut blokowałby kolejne testy.
  createApp({ contactFormRateLimit: { limit: 1000 } }).listen(API_PORT, "127.0.0.1");
});
