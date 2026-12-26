import { httpClient } from "./httpClient";

export const healthApi = {
  check(options = {}) {
    return httpClient.get("/health", {
      ...options,
      skipAuthRefresh: true,
      includeAuthHeader: false,
      timeoutMs: options.timeoutMs ?? 5000,
    });
  },
};
