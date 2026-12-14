import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveStep, UsageMetrics } from "./metrics";

test("resolveStep maps funnel routes and ignores everything else", () => {
  assert.equal(resolveStep("POST", "/api/auth/challenge", {}), "auth_challenge");
  assert.equal(resolveStep("POST", "/api/auth/token", {}), "auth_token");
  assert.equal(resolveStep("POST", "/api/auth/redeem", {}), "auth_redeem");
  assert.equal(resolveStep("POST", "/api/invoices/download", {}), "invoice_download");
  assert.equal(resolveStep("GET", "/api/invoices/download", {}), null, "the old GET route is gone");
  assert.equal(resolveStep("POST", "/api/contact/messages", {}), "contact_message");
  assert.equal(resolveStep("OPTIONS", "/api/auth/challenge", {}), null, "CORS preflight is not a step");
  assert.equal(resolveStep("GET", "/api/security/certificates", {}), null);
  assert.equal(resolveStep("GET", "/metrics", {}), null);
});

test("resolveStep counts only the first page of an invoice query", () => {
  assert.equal(resolveStep("POST", "/api/invoices/metadata", {}), "invoice_query");
  assert.equal(resolveStep("POST", "/api/invoices/metadata", { pageOffset: "0" }), "invoice_query");
  assert.equal(resolveStep("POST", "/api/invoices/metadata", { pageOffset: "1" }), null);
});

test("render outputs Prometheus counters labelled only by step and status", () => {
  const metrics = new UsageMetrics();
  metrics.record("auth_redeem", 200);
  metrics.record("auth_redeem", 200);
  metrics.record("auth_token", 401);

  const text = metrics.render();
  assert.match(text, /# TYPE ksefast_requests_total counter/);
  assert.match(text, /^ksefast_requests_total\{step="auth_redeem",status="200"\} 2$/m);
  assert.match(text, /^ksefast_requests_total\{step="auth_token",status="401"\} 1$/m);
  assert.match(text, /^ksefast_process_start_time_seconds \d+$/m);
  for (const line of text.split("\n").filter((l) => l.startsWith("ksefast_requests_total"))) {
    assert.match(line, /^ksefast_requests_total\{step="[a-z_]+",status="\d{3}"\} \d+$/, `unexpected labels: ${line}`);
  }
});
