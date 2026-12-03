export interface RetryOptions {
  /** Per-attempt timeout. */
  timeoutMs?: number;
  attempts?: number;
}

const retryable = (status: number) => status === 408 || status === 429 || status >= 500;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * fetch() with a per-attempt timeout, retrying network errors, timeouts, 408, 429 and 5xx with
 * exponential backoff. Other responses (404 included) are returned as-is.
 */
export function fetchWithRetry(url: string, init: RequestInit = {}, options: RetryOptions = {}): Promise<Response> {
  const { timeoutMs = 30_000, attempts = 4 } = options;
  const attempt = (n: number): Promise<Response> =>
    fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }).then(
      (res) => (retryable(res.status) && n < attempts ? retry(n, `HTTP ${res.status}`) : res),
      (err: unknown) => {
        if (n >= attempts) throw err;
        return retry(n, err instanceof Error ? err.message : String(err));
      },
    );
  const retry = (n: number, reason: string) => {
    const delay = 1000 * 2 ** (n - 1);
    console.warn(`${url}: ${reason}, retrying in ${delay / 1000}s (${n}/${attempts - 1})`);
    return sleep(delay).then(() => attempt(n + 1));
  };
  return attempt(1);
}
