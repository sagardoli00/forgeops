import { httpClient } from "./httpClient";

export const organizationApi = {
  list(options = {}) {
    return httpClient.get("/organizations", options);
  },

  getById(organizationId, options = {}) {
    return httpClient.get(
      `/organizations/${encodeURIComponent(organizationId)}`,
      options
    );
  },

  create(payload) {
    return httpClient.post("/organizations", payload);
  },

  update(organizationId, payload) {
    return httpClient.patch(
      `/organizations/${encodeURIComponent(organizationId)}`,
      payload
    );
  },

  remove(organizationId) {
    return httpClient.delete(
      `/organizations/${encodeURIComponent(organizationId)}`
    );
  },

  getMembers(organizationId, options = {}) {
    return httpClient.get(
      `/organizations/${encodeURIComponent(organizationId)}/members`,
      options
    );
  },

  inviteMember(organizationId, payload) {
    return httpClient.post(
      `/organizations/${encodeURIComponent(organizationId)}/invite`,
      payload
    );
  },

  acceptInvitation(token) {
    return httpClient.post("/organizations/accept-invitation", { token });
  },

  rejectInvitation(token) {
    return httpClient.post("/organizations/reject-invitation", { token });
  },

  changeMemberRole(organizationId, memberId, role) {
    return httpClient.patch(
      `/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(memberId)}/role`,
      { role }
    );
  },

  removeMember(organizationId, memberId) {
    return httpClient.delete(
      `/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(memberId)}`
    );
  },
};
