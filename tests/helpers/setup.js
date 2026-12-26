const mongoose = require("mongoose");
const {
  getTestMongoUri,
  assertSafeTestDatabase,
  clearDatabase,
} = require("./db");

beforeAll(async () => {
  const testMongoUri = getTestMongoUri();

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(testMongoUri);
  }

  assertSafeTestDatabase(mongoose.connection);
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
});
