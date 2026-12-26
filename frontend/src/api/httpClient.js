import { env } from "../config/env";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../auth/tokenStore";

export class ApiError extends Error {
  constructor({
    status,
    message,
    fieldErrors = {},
    requestId = null,
    data = null,
  }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.requestId = requestId;
    this.data = data;
    this.isUnauthorized = status === 401;
    this.isForbidden = status === 403;
    this.isNotFound = status === 404;
    this.isConflict = status === 409;
    this.isRateLimited = status === 429;
  }
}

export class TransportError extends Error {
  constructor({ kind, message, cause }) {
    super(message);
    this.name = "TransportError";
    this.kind = kind; // "timeout" | "aborted" | "network" | "parse"
    this.cause = cause;
  }
}

export function isAbortError(error) {
  return error instanceof TransportError && error.kind === "aborted";
}

export function getErrorMessage(error, fallback = "An unexpected error occurred.") {
  if (!error) return fallback;
  if (error instanceof ApiError || error instanceof TransportError) {
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

let sessionInvalidatedHandler = null;
let refreshPromise = null;

export function registerSessionInvalidatedHandler(handler) {
  sessionInvalidatedHandler = typeof handler === "function" ? handler : null;
  return () => {
    if (sessionInvalidatedHandler === handler) {
      sessionInvalidatedHandler = null;
    }
  };
}

function notifySessionInvalidated() {
  clearAccessToken();
  if (sessionInvalidatedHandler) {
    sessionInvalidatedHandler();
  }
}

function buildUrl(path, query) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const base = `${env.apiBaseUrl}${cleanPath}`;
  if (!query) return base;

  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function normalizeValidationErrors(errors) {
  const fieldErrors = {};
  let firstMessage = null;

  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (item && typeof item === "object") {
        const key = item.path || item.param || "_form";
        const msg = item.msg || item.message;
        if (msg) {
          if (!fieldErrors[key]) {
            fieldErrors[key] = msg;
          }
          if (!firstMessage) {
            firstMessage = msg;
          }
        }
      }
    }
  } else if (errors && typeof errors === "object") {
    for (const [key, msg] of Object.entries(errors)) {
      if (typeof msg === "string" && msg) {
        fieldErrors[key] = msg;
        if (!firstMessage) {
          firstMessage = msg;
        }
      }
    }
  }

  return { fieldErrors, firstMessage };
}

function sanitizeServerMessage(status, data) {
  if (status >= 500) {
    if (status === 503 && data?.status === "unhealthy") {
      return "Service is temporarily unavailable.";
    }
    return "The server encountered an internal error. Please try again shortly.";
  }
  return data?.message || null;
}

async function parseResponseBody(response) {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  if (!text) return null;

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch (cause) {
      throw new TransportError({
        kind: "parse",
        message: "Received an invalid response format from the server.",
        cause,
      });
    }
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function createLinkedController(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const cleanup = () => {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  };

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup,
  };
}

/**
 * Coordinates concurrent token refresh calls into a single in-flight request.
 * Prevents refresh storms when multiple parallel requests receive 401.
 */
export async function refreshAccessToken() {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const response = await executeRawRequest("/refresh", {
      method: "POST",
      skipAuthRefresh: true,
      includeAuthHeader: false,
    });

    const token = response?.accessToken;
    if (!token) {
      throw new TransportError({
        kind: "parse",
        message: "Refresh response did not contain an access token.",
      });
    }

    setAccessToken(token);
    return token;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function executeRawRequest(
  path,
  {
    method = "GET",
    body,
    query,
    headers = {},
    signal,
    timeoutMs = env.apiTimeoutMs,
    includeAuthHeader = true,
    skipAuthRefresh = false,
    _hasRetried = false,
  } = {}
) {
  const url = buildUrl(path, query);
  const requestHeaders = new Headers(headers);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  if (!isFormData && body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (includeAuthHeader) {
    const token = getAccessToken();
    if (token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  const linked = createLinkedController(signal, timeoutMs);
  let response;

  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? body
          : JSON.stringify(body),
      credentials: "include",
      signal: linked.signal,
    });
  } catch (error) {
    linked.cleanup();

    if (error?.name === "AbortError") {
      if (linked.didTimeout()) {
        throw new TransportError({
          kind: "timeout",
          message: "The request timed out. Please check your connection and try again.",
          cause: error,
        });
      }
      throw new TransportError({
        kind: "aborted",
        message: "Request was cancelled.",
        cause: error,
      });
    }

    throw new TransportError({
      kind: "network",
      message: "Unable to reach the ForgeOps server. Verify the backend is running and reachable.",
      cause: error,
    });
  }

  linked.cleanup();

  const requestId = response.headers.get("X-Request-ID");
  const data = await parseResponseBody(response);

  if (response.status === 401 && !skipAuthRefresh && !_hasRetried) {
    try {
      await refreshAccessToken();
    } catch (refreshError) {
      if (refreshError instanceof ApiError && (refreshError.status === 401 || refreshError.status === 404)) {
        notifySessionInvalidated();
      }
      throw refreshError;
    }

    return executeRawRequest(path, {
      method,
      body,
      query,
      headers,
      signal,
      timeoutMs,
      includeAuthHeader,
      skipAuthRefresh,
      _hasRetried: true,
    });
  }

  if (!response.ok) {
    if (response.status === 401 && _hasRetried) {
      notifySessionInvalidated();
    }

    const { fieldErrors, firstMessage } = normalizeValidationErrors(
      data && typeof data === "object" ? data.errors : null
    );
    const serverMsg =
      data && typeof data === "object"
        ? sanitizeServerMessage(response.status, data)
        : null;

    const message =
      serverMsg ||
      firstMessage ||
      (response.status === 429
        ? "Too many requests. Please wait and try again."
        : `Request failed with status ${response.status}.`);

    throw new ApiError({
      status: response.status,
      message,
      fieldErrors,
      requestId,
      data: response.status >= 500 ? null : data,
    });
  }

  return data;
}

export const httpClient = {
  get: (path, options = {}) =>
    executeRawRequest(path, { ...options, method: "GET" }),
  post: (path, body, options = {}) =>
    executeRawRequest(path, { ...options, method: "POST", body }),
  put: (path, body, options = {}) =>
    executeRawRequest(path, { ...options, method: "PUT", body }),
  patch: (path, body, options = {}) =>
    executeRawRequest(path, { ...options, method: "PATCH", body }),
  delete: (path, options = {}) =>
    executeRawRequest(path, { ...options, method: "DELETE" }),
};
