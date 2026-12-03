import type { NextFunction, Request, Response } from "express";

/**
 * Anonimowe liczniki użycia w formacie Prometheusa (GET /metrics, scrapowane z wnętrza klastra).
 *
 * Liczymy tylko krok i kod odpowiedzi – bez IP, NIP-u, tokena, numeru KSeF i identyfikatora sesji.
 * Nic nie jest zapisywane ani odczytywane z urządzenia użytkownika ponad żądania, które i tak są
 * potrzebne do pobrania faktur, więc liczniki nie wymagają zgody (ani cookies, ani danych osobowych).
 *
 * Lejek: auth_challenge (kliknął „Pobierz”) → auth_token (wysłał token) → auth_redeem (zalogowany do KSeF)
 *        → invoice_query (lista faktur) → invoice_download (pobrana faktura). Osobno: contact_message.
 */

export type Step =
  | "auth_challenge"
  | "auth_token"
  | "auth_redeem"
  | "invoice_query"
  | "invoice_download"
  | "contact_message";

const ROUTES: Record<string, Step> = {
  "POST /api/auth/challenge": "auth_challenge",
  "POST /api/auth/token": "auth_token",
  "POST /api/auth/redeem": "auth_redeem",
  "POST /api/invoices/metadata": "invoice_query",
  "POST /api/invoices/download": "invoice_download",
  "GET /api/invoices/download": "invoice_download",
  "POST /api/contact/messages": "contact_message",
};

/** Krok lejka dla żądania albo null, gdy żądanie nie jest liczone. */
export function resolveStep(method: string, path: string, query: Request["query"]): Step | null {
  const step = ROUTES[`${method} ${path}`] ?? null;
  // Lista faktur jest stronicowana – liczymy jedno zapytanie (pierwszą stronę), nie każdą stronę.
  if (step === "invoice_query" && Number(query.pageOffset ?? "0") !== 0) return null;
  return step;
}

export class UsageMetrics {
  private readonly counts = new Map<string, number>();
  private readonly startedAt = Math.floor(Date.now() / 1000);

  record(step: Step, status: number): void {
    const key = `${step}|${status}`;
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }

  count(step: Step, status: number): number {
    return this.counts.get(`${step}|${status}`) ?? 0;
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const step = resolveStep(req.method, req.path, req.query);
      if (step) res.on("finish", () => this.record(step, res.statusCode));
      next();
    };
  }

  render(): string {
    const lines = [
      "# HELP ksefast_requests_total KSeFast funnel steps by response status (anonymous, no identifiers).",
      "# TYPE ksefast_requests_total counter",
    ];
    for (const [key, value] of [...this.counts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const [step, status] = key.split("|");
      lines.push(`ksefast_requests_total{step="${step}",status="${status}"} ${value}`);
    }
    lines.push(
      "# HELP ksefast_process_start_time_seconds Start time of the process (counters reset on restart).",
      "# TYPE ksefast_process_start_time_seconds gauge",
      `ksefast_process_start_time_seconds ${this.startedAt}`,
    );
    return `${lines.join("\n")}\n`;
  }
}
