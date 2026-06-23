/**
 * HTTP client for the fwbg-agents service (port 8421).
 *
 * Mirrors fwbg-api.ts but targets fwbg-agents. Configurable via
 * FWBG_AGENTS_API_URL; defaults to http://localhost:8421.
 */

const FWBG_AGENTS_API_URL =
  process.env.FWBG_AGENTS_API_URL || "http://localhost:8421";

const DEFAULT_TIMEOUT = 60_000;

export async function fwbgAgentsFetch<T>(
  path: string,
  options?: RequestInit & { timeout?: number },
): Promise<T> {
  const url = `${FWBG_AGENTS_API_URL}${path}`;
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const body = await res.text();
      throw createError({
        statusCode: res.status,
        statusMessage: body || res.statusText,
      });
    }

    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timer);
  }
}
