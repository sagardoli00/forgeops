const mongoose = require("mongoose");

const DEFAULT_TEST_MONGO_URI = "mongodb://127.0.0.1:27017/forgeops_test";
const FORBIDDEN_DB_NAMES = new Set(["test", "admin", "local", "config"]);
const TEST_DB_NAME_PATTERN = /(?:^|[_-])test(?:[_-]|$)/i;

function extractDatabaseName(uri) {
  if (typeof uri !== "string" || uri.trim() === "") {
    return "";
  }

  const withoutQuery = uri.split("?")[0];
  const schemeEnd = withoutQuery.indexOf("://");
  if (schemeEnd === -1) {
    return "";
  }

  const afterScheme = withoutQuery.slice(schemeEnd + 3);
  const slashIndex = afterScheme.indexOf("/");
  if (slashIndex === -1) {
    return "";
  }

  const rawPath = afterScheme.slice(slashIndex + 1).trim();
  return decodeURIComponent(rawPath.split("/")[0] || "");
}

function isSafeTestDatabaseName(dbName) {
  if (typeof dbName !== "string") {
    return false;
  }

  const normalized = dbName.trim().toLowerCase();
  if (!normalized || FORBIDDEN_DB_NAMES.has(normalized)) {
    return false;
  }

  return TEST_DB_NAME_PATTERN.test(normalized);
}

function validateTestMongoUri(uri) {
  if (typeof uri !== "string" || uri.trim() === "") {
    throw new Error("Refusing to run tests: test MongoDB URI is empty.");
  }

  const trimmed = uri.trim();
  if (!trimmed.startsWith("mongodb://") && !trimmed.startsWith("mongodb+srv://")) {
    throw new Error("Refusing to run tests: test MongoDB URI must use mongodb:// or mongodb+srv://.");
  }

  if (trimmed.startsWith("mongodb+srv://") && process.env.ALLOW_REMOTE_TEST_DB !== "true") {
    throw new Error(
      "Refusing to run tests against a remote mongodb+srv:// cluster. " +
        "Use a local or CI MongoDB test URI (e.g. mongodb://127.0.0.1:27017/forgeops_test)."
    );
  }

  const dbName = extractDatabaseName(trimmed);
  if (!isSafeTestDatabaseName(dbName)) {
    throw new Error(
      `Refusing to run tests against unsafe database name "${dbName || "(default)"}". ` +
        'Use a dedicated test database name such as "forgeops_test" (bare "test" is rejected).'
    );
  }

  return trimmed;
}

function getTestMongoUri() {
  const hasExplicitTestUri = Object.prototype.hasOwnProperty.call(
    process.env,
    "TEST_MONGO_URI"
  );
  const candidate = hasExplicitTestUri
    ? process.env.TEST_MONGO_URI
    : process.env.CI && Object.prototype.hasOwnProperty.call(process.env, "MONGO_URI")
      ? process.env.MONGO_URI
      : DEFAULT_TEST_MONGO_URI;

  return validateTestMongoUri(candidate);
}

function assertSafeTestDatabase(connection = mongoose.connection) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      `Refusing destructive database cleanup outside test environment (NODE_ENV="${process.env.NODE_ENV}").`
    );
  }

  if (!connection || connection.readyState !== 1) {
    throw new Error("Refusing destructive database cleanup: database connection is not open.");
  }

  const dbName = connection.name || "";
  if (!isSafeTestDatabaseName(dbName)) {
    throw new Error(
      `Refusing destructive database cleanup on unsafe database "${dbName || "(empty)"}". ` +
        'Database name must explicitly identify a test database (e.g. "forgeops_test", bare "test" is rejected).'
    );
  }
}

async function clearDatabase() {
  assertSafeTestDatabase(mongoose.connection);

  const collections = mongoose.connection.collections;

  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}

module.exports = {
  DEFAULT_TEST_MONGO_URI,
  extractDatabaseName,
  isSafeTestDatabaseName,
  validateTestMongoUri,
  getTestMongoUri,
  assertSafeTestDatabase,
  clearDatabase,
};
