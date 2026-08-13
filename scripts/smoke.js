require("dotenv").config();

if (!process.env.SMOKE_EMAIL || !process.env.SMOKE_PASSWORD) {
  console.error("❌ SMOKE_EMAIL or SMOKE_PASSWORD is missing");
  process.exit(1);
}

const BASE_URL = "http://localhost:3000";

async function smokeTest() {
  try {
    // Health Check
    const healthResponse = await fetch(`${BASE_URL}/health`);

    if (!healthResponse.ok) {
      console.error("❌ Health check failed");
      process.exit(1);
    }

    // Root Route Check
    const rootResponse = await fetch(`${BASE_URL}/`);

    if (!rootResponse.ok) {
      console.error("❌ Root route failed");
      process.exit(1);
    }

    const message = await rootResponse.text();

    if (message !== "Welcome to ForgeOps") {
      console.error("❌ Unexpected root response");
      process.exit(1);
    }

    // Login Check
    const loginResponse = await fetch(`${BASE_URL}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: process.env.SMOKE_EMAIL,
        password: process.env.SMOKE_PASSWORD,
      }),
    });

    if (!loginResponse.ok) {
      console.error("❌ Login failed");
      process.exit(1);
    }

    const loginData = await loginResponse.json();

    if (!loginData.success || !loginData.accessToken) {
      console.error("❌ Invalid login response");
      process.exit(1);
    }

    const accessToken = loginData.accessToken;

    // Protected Route Check
    const profileResponse = await fetch(`${BASE_URL}/profile`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!profileResponse.ok) {
      console.error("❌ Protected route failed");
      process.exit(1);
    }

    const profileData = await profileResponse.json();

    if (!profileData.success) {
      console.error("❌ Invalid protected route response");
      process.exit(1);
    }

    console.log("✅ Health check");
    console.log("✅ Root route");
    console.log("✅ Login");
    console.log("✅ Protected route");

    console.log("");
    console.log("==================================");
    console.log("🚀 ForgeOps deployment verified");
    console.log("==================================");
  } catch (err) {
    console.error("❌ Unable to reach ForgeOps");
    console.error(err);
    process.exit(1);
  }
}

smokeTest();