import { httpClient } from "./httpClient";

export const projectApi = {
  list(query = {}, options = {}) {
    return httpClient.get("/projects", { ...options, query });
  },

  getById(id, options = {}) {
    return httpClient.get(`/projects/${encodeURIComponent(id)}`, options);
  },

  create(payload) {
    return httpClient.post("/projects", payload);
  },

  update(id, payload) {
    return httpClient.put(`/projects/${encodeURIComponent(id)}`, payload);
  },

  remove(id) {
    return httpClient.delete(`/projects/${encodeURIComponent(id)}`);
  },

  uploadDocument(id, file) {
    const formData = new FormData();
    formData.append("document", file);
    return httpClient.post(
      `/projects/${encodeURIComponent(id)}/documents`,
      formData
    );
  },
};
