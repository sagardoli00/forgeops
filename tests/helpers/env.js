const { getTestMongoUri } = require("./db");

// Force isolated test environment before app.js invokes dotenv.config().
process.env.NODE_ENV = "test";

const testMongoUri = getTestMongoUri();
process.env.TEST_MONGO_URI = testMongoUri;
process.env.MONGO_URI = testMongoUri;

process.env.JWT_SECRET = process.env.JWT_SECRET || "forgeops-test-jwt-secret";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// Override external integration variables so developer .env values are never loaded into tests.
process.env.SMTP_HOST = "127.0.0.1";
process.env.SMTP_PORT = "2525";
process.env.SMTP_USER = "test@example.com";
process.env.SMTP_PASS = "test-smtp-password";
process.env.EMAIL_FROM = "noreply@forgeops.test";

process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-api-key";
process.env.CLOUDINARY_API_SECRET = "test-api-secret";

// Safety net: ensure real SMTP and Cloudinary SDK calls cannot happen in tests.
jest.mock("../../config/mail", () => ({
  sendMail: jest.fn().mockResolvedValue({ messageId: "test-message-id" }),
}));

jest.mock("../../config/cloudinary", () => ({
  uploader: {
    upload_stream: jest.fn((options, callback) => ({
      end: () =>
        callback(null, {
          public_id: "test-public-id",
          secure_url: "https://example.com/test-upload.jpg",
        }),
    })),
  },
}));
