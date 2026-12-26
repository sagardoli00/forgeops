/**
 * In-memory access token store.
 * Access tokens are intentionally kept out of localStorage/sessionStorage
 * to mitigate token exfiltration via XSS.
 */
let currentAccessToken = null;

export function getAccessToken() {
  return currentAccessToken;
}

export function setAccessToken(token) {
  currentAccessToken = typeof token === "string" && token.length > 0 ? token : null;
}

export function clearAccessToken() {
  currentAccessToken = null;
}
