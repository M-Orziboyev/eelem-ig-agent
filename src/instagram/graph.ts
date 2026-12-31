import { config } from "../config.js";

export class GraphApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: number,
    public subcode?: number,
    public fbtraceId?: string,
  ) {
    super(message);
    this.name = "GraphApiError";
  }

  /** Rate limit / vaqtinchalik xatolar — qayta urinish mumkin. */
  get retryable(): boolean {
    if (this.status === 429 || this.status >= 500) return true;
    // 1,2: vaqtinchalik; 4,17,32,613: rate limit; 9007: media hali tayyor emas
    return [1, 2, 4, 17, 32, 613, 9007].includes(this.code ?? -1);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function graph<T = any>(
  method: "GET" | "POST" | "DELETE",
  pathOrUrl: string,
  params: Record<string, string | number | undefined> = {},
  opts: { retries?: number; token?: string } = {},
): Promise<T> {
  const retries = opts.retries ?? 4;
  const base = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `https://graph.facebook.com/${config.GRAPH_API_VERSION}/${pathOrUrl.replace(/^\//, "")}`;

  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) body.set(k, String(v));
  const token = opts.token ?? config.IG_ACCESS_TOKEN;
  if (token && !body.has("access_token")) body.set("access_token", token);

  for (let attempt = 0; ; attempt++) {
    const url = method === "GET" ? `${base}?${body}` : base;
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        body: method === "GET" ? undefined : body,
        signal: AbortSignal.timeout(60_000),
      });
    } catch (e) {
      if (attempt < retries) {
        await sleep(backoff(attempt));
        continue;
      }
      throw e;
    }

    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (res.ok && !json.error) return json as T;

    const e = json.error ?? {};
    const err = new GraphApiError(
      e.error_user_msg || e.message || `HTTP ${res.status}`,
      res.status,
      e.code,
      e.error_subcode,
      e.fbtrace_id,
    );
    if (err.retryable && attempt < retries) {
      await sleep(backoff(attempt));
      continue;
    }
    throw err;
  }
}

function backoff(attempt: number): number {
  return Math.min(60_000, 2_000 * 2 ** attempt) + Math.floor(Math.random() * 1000);
}
