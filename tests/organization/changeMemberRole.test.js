const request = require("supertest");

jest.mock("../../services/emailService");

const app = require("../../app");
const Invitation = require("../../models/invitation");
const Membership = require("../../models/membership");

const { loginUser } = require("../helpers/loginHelper");

require("../helpers/setup");

test("owner should change member role", async () => {
    // Owner
    const { accessToken: ownerToken } = await loginUser();

    const createRes = await request(app)
        .post("/organizations")
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
            name: "ForgeOps",
            description: "Engineering Platform"
        });

    const organizationId = createRes.body.organization._id;

    // Invite member
    await request(app)
        .post(`/organizations/${organizationId}/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
            email: "member@test.com",
            role: "Member"
        });

    const invitation = await Invitation.findOne({
        email: "member@test.com"
    });

    // Member accepts invitation
    const { accessToken: memberToken, user: memberUser } = await loginUser({
        email: "member@test.com"
    });

    await request(app)
        .post("/organizations/accept-invitation")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
            token: invitation.token
        });

    const membership = await Membership.findOne({
        organization: organizationId,
        user: memberUser._id
    }).populate("user");

    expect(membership.role).toBe("Member");

    const res = await request(app)
        .patch(`/organizations/${organizationId}/members/${membership._id}/role`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
            role: "Admin"
        });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updatedMembership = await Membership.findById(membership._id);

    expect(updatedMembership.role).toBe("Admin");

    const ownerMembership = await Membership.findOne({
        organization: organizationId,
        role: "Owner"
    });
    expect(ownerMembership).not.toBeNull();
    expect(ownerMembership._id.toString()).not.toBe(membership._id.toString());
});