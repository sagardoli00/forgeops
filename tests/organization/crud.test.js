const request = require("supertest");
const mongoose = require("mongoose");

jest.mock("../../services/emailService");

const app = require("../../app");
const Organization = require("../../models/organization");
const Membership = require("../../models/membership");
const Invitation = require("../../models/invitation");
const { loginUser } = require("../helpers/loginHelper");

require("../helpers/setup");

async function createOrganization(accessToken, overrides = {}) {
  const payload = {
    name: "ForgeOps",
    description: "Engineering Platform",
    ...overrides,
  };

  const res = await request(app)
    .post("/organizations")
    .set("Authorization", `Bearer ${accessToken}`)
    .send(payload);

  return { res, organization: res.body.organization, payload };
}

async function addMemberToOrganization({
  ownerToken,
  organizationId,
  email,
  role = "Member",
}) {
  await request(app)
    .post(`/organizations/${organizationId}/invite`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({ email, role });

  const invitation = await Invitation.findOne({
    organization: organizationId,
    email,
  });

  const memberLogin = await loginUser({ email });

  await request(app)
    .post("/organizations/accept-invitation")
    .set("Authorization", `Bearer ${memberLogin.accessToken}`)
    .send({ token: invitation.token });

  return memberLogin;
}

describe("GET /organizations", () => {
  test("should return only active organizations for the authenticated user", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { accessToken: otherToken } = await loginUser({
      email: "other@test.com",
    });

    const { organization: ownerOrg } = await createOrganization(ownerToken, {
      name: "Owner Org",
    });
    await createOrganization(otherToken, {
      name: "Other Org",
    });

    const pendingOrg = await Organization.create({
      name: "Pending Org",
      slug: "pending-org",
      description: "Not yet active",
      createdBy: (await Membership.findOne({ organization: ownerOrg._id })).user,
    });
    const ownerMembership = await Membership.findOne({
      organization: ownerOrg._id,
    });
    await Membership.create({
      user: ownerMembership.user,
      organization: pendingOrg._id,
      role: "Member",
      status: "Pending",
    });

    const res = await request(app)
      .get("/organizations")
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organizations).toHaveLength(1);
    expect(res.body.organizations[0]._id).toBe(ownerOrg._id);
    expect(res.body.organizations[0].role).toBe("Owner");
    expect(res.body.organizations[0].membershipId).toBe(
      ownerMembership._id.toString()
    );
  });

  test("should return an empty array when user has no organizations", async () => {
    const { accessToken } = await loginUser({ email: "lonely@test.com" });

    const res = await request(app)
      .get("/organizations")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organizations).toEqual([]);
  });

  test("should reject unauthenticated requests", async () => {
    const res = await request(app).get("/organizations");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe("GET /organizations/:organizationId", () => {
  test("should return organization details with role for a member", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken, {
      name: "Core Team",
      description: "Platform core",
    });
    const { accessToken: memberToken } = await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "member@test.com",
      role: "Member",
    });

    const res = await request(app)
      .get(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organization._id).toBe(organization._id);
    expect(res.body.organization.name).toBe("Core Team");
    expect(res.body.organization.role).toBe("Member");
    expect(res.body.organization.membershipId).toBeDefined();
  });

  test("should reject non-members with 403", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: outsiderToken } = await loginUser({
      email: "outsider@test.com",
    });

    const res = await request(app)
      .get(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test("should return 404 when organization does not exist", async () => {
    const { accessToken } = await loginUser({ email: "owner@test.com" });
    const missingId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .get(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test("should return 400 for an invalid organization id", async () => {
    const { accessToken } = await loginUser({ email: "owner@test.com" });

    const res = await request(app)
      .get("/organizations/not-a-valid-id")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("should reject unauthenticated requests", async () => {
    const id = new mongoose.Types.ObjectId();
    const res = await request(app).get(`/organizations/${id}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe("PATCH /organizations/:organizationId", () => {
  test("should allow owner to update name, slug, and description", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken, {
      name: "Initial Org",
      description: "Initial description",
    });

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Renamed Org!",
        description: "Updated description",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organization.name).toBe("Renamed Org!");
    expect(res.body.organization.slug).toBe("renamed-org");
    expect(res.body.organization.description).toBe("Updated description");
    expect(res.body.organization.role).toBe("Owner");
  });

  test("should allow admin to update organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: adminToken } = await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "admin@test.com",
      role: "Admin",
    });

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Updated by admin" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organization.description).toBe("Updated by admin");
    expect(res.body.organization.role).toBe("Admin");
  });

  test("should allow keeping the organization's own name without 409 conflict", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken, {
      name: "Stable Name",
    });

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Stable Name", description: "Same name update" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.organization.slug).toBe("stable-name");
  });

  test("should reject duplicate slug conflicts with 409", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    await createOrganization(ownerToken, { name: "Existing Org" });
    const { organization: secondOrg } = await createOrganization(ownerToken, {
      name: "Second Org",
    });

    const res = await request(app)
      .patch(`/organizations/${secondOrg._id}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Existing Org" });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Organization slug already exists");
  });

  test("should forbid regular members from updating organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: memberToken } = await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "member@test.com",
      role: "Member",
    });

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ name: "Unauthorized Change" });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);

    const persisted = await Organization.findById(organization._id);
    expect(persisted.name).toBe("ForgeOps");
  });

  test("should forbid non-members from updating organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: outsiderToken } = await loginUser({
      email: "outsider@test.com",
    });

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${outsiderToken}`)
      .send({ name: "Hijacked Org" });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test("should reject invalid organization name with 400", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);

    const res = await request(app)
      .patch(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "AB" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("should reject invalid organization id with 400", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });

    const res = await request(app)
      .patch("/organizations/invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Valid Name" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("should return 404 when updating a non-existent organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const missingId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .patch(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Valid Name" });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test("should reject unauthenticated requests", async () => {
    const id = new mongoose.Types.ObjectId();
    const res = await request(app)
      .patch(`/organizations/${id}`)
      .send({ name: "Valid Name" });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe("DELETE /organizations/:organizationId", () => {
  test("should allow owner to delete organization and cascade memberships and invitations", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);

    await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "member@test.com",
      role: "Member",
    });

    await request(app)
      .post(`/organizations/${organization._id}/invite`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ email: "pending@test.com", role: "Member" });

    const res = await request(app)
      .delete(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    expect(await Organization.findById(organization._id)).toBeNull();
    expect(await Membership.find({ organization: organization._id })).toEqual(
      []
    );
    expect(await Invitation.find({ organization: organization._id })).toEqual(
      []
    );
  });

  test("should forbid admin from deleting organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: adminToken } = await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "admin@test.com",
      role: "Admin",
    });

    const res = await request(app)
      .delete(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(await Organization.findById(organization._id)).not.toBeNull();
  });

  test("should forbid member and non-member from deleting organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const { organization } = await createOrganization(ownerToken);
    const { accessToken: memberToken } = await addMemberToOrganization({
      ownerToken,
      organizationId: organization._id,
      email: "member@test.com",
      role: "Member",
    });
    const { accessToken: outsiderToken } = await loginUser({
      email: "outsider@test.com",
    });

    const memberRes = await request(app)
      .delete(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(memberRes.status).toBe(403);
    expect(memberRes.body.success).toBe(false);

    const outsiderRes = await request(app)
      .delete(`/organizations/${organization._id}`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderRes.status).toBe(403);
    expect(outsiderRes.body.success).toBe(false);

    expect(await Organization.findById(organization._id)).not.toBeNull();
  });

  test("should return 400 for an invalid organization id", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });

    const res = await request(app)
      .delete("/organizations/invalid-id")
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("should return 404 when deleting a non-existent organization", async () => {
    const { accessToken: ownerToken } = await loginUser({
      email: "owner@test.com",
    });
    const missingId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .delete(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test("should reject unauthenticated requests", async () => {
    const id = new mongoose.Types.ObjectId();
    const res = await request(app).delete(`/organizations/${id}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
