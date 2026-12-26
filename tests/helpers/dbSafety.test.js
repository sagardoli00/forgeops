const {
  DEFAULT_TEST_MONGO_URI,
  extractDatabaseName,
  isSafeTestDatabaseName,
  validateTestMongoUri,
  getTestMongoUri,
  assertSafeTestDatabase,
} = require("./db");

describe("Test database safety guards", () => {
  test("extractDatabaseName parses local, query, and replica-set URIs", () => {
    expect(extractDatabaseName("mongodb://127.0.0.1:27017/forgeops_test")).toBe(
      "forgeops_test"
    );
    expect(
      extractDatabaseName(
        "mongodb://user:pass@host1:27017,host2:27017/forgeops_ci_test?replicaSet=rs0"
      )
    ).toBe("forgeops_ci_test");
    expect(extractDatabaseName("mongodb+srv://cluster.example.net/")).toBe("");
  });

  test("isSafeTestDatabaseName accepts explicit test DB names only", () => {
    expect(isSafeTestDatabaseName("forgeops_test")).toBe(true);
    expect(isSafeTestDatabaseName("forgeops-test")).toBe(true);
    expect(isSafeTestDatabaseName("test_forgeops")).toBe(true);
    expect(isSafeTestDatabaseName("forgeops_ci_test")).toBe(true);

    expect(isSafeTestDatabaseName("")).toBe(false);
    expect(isSafeTestDatabaseName("test")).toBe(false);
    expect(isSafeTestDatabaseName("admin")).toBe(false);
    expect(isSafeTestDatabaseName("local")).toBe(false);
    expect(isSafeTestDatabaseName("config")).toBe(false);
    expect(isSafeTestDatabaseName("forgeops")).toBe(false);
    expect(isSafeTestDatabaseName("production")).toBe(false);
    expect(isSafeTestDatabaseName("latest")).toBe(false);
  });

  test("validateTestMongoUri rejects remote mongodb+srv clusters and unsafe DB names", () => {
    expect(() =>
      validateTestMongoUri("mongodb+srv://example.mongodb.net/forgeops_test")
    ).toThrow(/remote mongodb\+srv/);

    expect(() =>
      validateTestMongoUri("mongodb://127.0.0.1:27017/forgeops")
    ).toThrow(/unsafe database name/);

    expect(() =>
      validateTestMongoUri("mongodb://127.0.0.1:27017/test")
    ).toThrow(/unsafe database name/);

    expect(() =>
      validateTestMongoUri("mongodb://127.0.0.1:27017/")
    ).toThrow(/unsafe database name/);

    expect(
      validateTestMongoUri("mongodb://127.0.0.1:27017/forgeops_test")
    ).toBe("mongodb://127.0.0.1:27017/forgeops_test");
  });

  test("assertSafeTestDatabase rejects non-test NODE_ENV, closed connections, and unsafe DB names", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      expect(() =>
        assertSafeTestDatabase({ readyState: 1, name: "forgeops_test" })
      ).toThrow(/outside test environment/);

      process.env.NODE_ENV = "test";
      expect(() =>
        assertSafeTestDatabase({ readyState: 0, name: "forgeops_test" })
      ).toThrow(/not open/);

      expect(() =>
        assertSafeTestDatabase({ readyState: 1, name: "forgeops" })
      ).toThrow(/unsafe database/);

      expect(() =>
        assertSafeTestDatabase({ readyState: 1, name: "test" })
      ).toThrow(/unsafe database/);

      expect(() =>
        assertSafeTestDatabase({ readyState: 1, name: "forgeops_test" })
      ).not.toThrow();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  test("getTestMongoUri fails on explicitly empty TEST_MONGO_URI and unsafe CI MONGO_URI", () => {
    const originalTestUri = process.env.TEST_MONGO_URI;
    const originalMongoUri = process.env.MONGO_URI;
    const originalCi = process.env.CI;

    try {
      process.env.TEST_MONGO_URI = "";
      expect(() => getTestMongoUri()).toThrow(/empty/);

      delete process.env.TEST_MONGO_URI;
      process.env.CI = "true";
      process.env.MONGO_URI = "mongodb://127.0.0.1:27017/forgeops";
      expect(() => getTestMongoUri()).toThrow(/unsafe database name/);

      process.env.MONGO_URI = "mongodb://127.0.0.1:27017/forgeops_ci_test";
      expect(getTestMongoUri()).toBe("mongodb://127.0.0.1:27017/forgeops_ci_test");

      delete process.env.CI;
      process.env.MONGO_URI = "mongodb+srv://cluster.example.net/";
      expect(getTestMongoUri()).toBe(DEFAULT_TEST_MONGO_URI);
    } finally {
      if (originalTestUri === undefined) {
        delete process.env.TEST_MONGO_URI;
      } else {
        process.env.TEST_MONGO_URI = originalTestUri;
      }
      if (originalMongoUri === undefined) {
        delete process.env.MONGO_URI;
      } else {
        process.env.MONGO_URI = originalMongoUri;
      }
      if (originalCi === undefined) {
        delete process.env.CI;
      } else {
        process.env.CI = originalCi;
      }
    }
  });
});
