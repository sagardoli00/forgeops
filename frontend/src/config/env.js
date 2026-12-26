const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";
const normalizedBaseUrl = rawBaseUrl.replace(/\/+$/, "");

const parsedTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS);
const apiTimeoutMs =
  Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 15000;

export const env = Object.freeze({
  apiBaseUrl: normalizedBaseUrl,
  apiTimeoutMs,
});
