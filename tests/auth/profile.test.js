const request = require("supertest");

jest.mock("../../services/emailService");

const app = require("../../app");
const User = require("../../models/user");
const { loginUser } = require("../helpers/loginHelper");

require("../helpers/setup");

describe("GET /profile", () => {
  test("should return the authenticated user's profile", async () => {
    const { accessToken, userData } = await loginUser();

    const dbUser = await User.findOne({
      email: userData.email,
    });

    const res = await request(app)
      .get("/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.id).toBe(dbUser._id.toString());
    expect(res.body.user).toEqual({
      id: dbUser._id.toString(),
      name: userData.name,
      email: userData.email,
      isVerified: true,
      profileImage: {
        publicId: null,
        url: null,
      },
    });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.refreshTokens).toBeUndefined();
    expect(res.body.user.verificationToken).toBeUndefined();
    expect(res.body.user.passwordResetToken).toBeUndefined();
  });

  test("should return updated profile image metadata when present", async () => {
    const { accessToken, user } = await loginUser({
      email: "avatar@test.com",
    });

    user.profileImage = {
      publicId: "forgeops/profile-images/avatar-1",
      url: "https://example.com/avatar-1.jpg",
    };
    await user.save();

    const res = await request(app)
      .get("/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.profileImage).toEqual({
      publicId: "forgeops/profile-images/avatar-1",
      url: "https://example.com/avatar-1.jpg",
    });
  });

  test("should return 404 when the authenticated user no longer exists", async () => {
    const { accessToken, user } = await loginUser({
      email: "deleted@test.com",
    });

    await User.findByIdAndDelete(user._id);

    const res = await request(app)
      .get("/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("User not found");
  });

  test("should reject request without an access token", async () => {
    const res = await request(app)
      .get("/profile");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Access Denied");
  });

  test("should reject an invalid access token", async () => {
    const res = await request(app)
      .get("/profile")
      .set("Authorization", "Bearer invalid-token");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Invalid Token");
  });
});