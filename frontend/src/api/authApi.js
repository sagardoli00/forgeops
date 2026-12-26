import { httpClient, refreshAccessToken } from "./httpClient";

const PUBLIC_AUTH_OPTIONS = {
  skipAuthRefresh: true,
  includeAuthHeader: false,
};

export const authApi = {
  register(payload) {
    return httpClient.post("/register", payload, PUBLIC_AUTH_OPTIONS);
  },

  verifyEmail(payload) {
    return httpClient.post("/verify-email", payload, PUBLIC_AUTH_OPTIONS);
  },

  forgotPassword(payload) {
    return httpClient.post("/forgot-password", payload, PUBLIC_AUTH_OPTIONS);
  },

  resetPassword(payload) {
    return httpClient.post("/reset-password", payload, PUBLIC_AUTH_OPTIONS);
  },

  login(payload) {
    return httpClient.post("/login", payload, PUBLIC_AUTH_OPTIONS);
  },

  refresh() {
    return refreshAccessToken();
  },

  logout() {
    return httpClient.post("/logout", undefined, PUBLIC_AUTH_OPTIONS);
  },

  logoutAll() {
    return httpClient.post("/logout-all", undefined, PUBLIC_AUTH_OPTIONS);
  },

  getProfile(options = {}) {
    return httpClient.get("/profile", options);
  },

  uploadProfileImage(file) {
    const formData = new FormData();
    formData.append("profileImage", file);
    return httpClient.patch("/profile-image", formData);
  },
};
