import assert from "node:assert/strict";
import test from "node:test";

process.env.JWT_SIGNING_KEY ??= "test-signing-key-that-is-long-enough-for-validation-and-has-more-than-64-bytes";

const { createApp } = await import("../src/app.js");

test("health endpoint reports that the API is available", async () => {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/health`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("unknown API routes return a JSON 404 response", async () => {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/unknown`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { message: "Không tìm thấy API endpoint." });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

    test("inbox endpoints require authentication", async () => {
      const server = createApp().listen(0);
      await new Promise((resolve) => server.once("listening", resolve));

      try {
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/inbox/conversations`);

        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { message: "Yêu cầu token xác thực." });
      } finally {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
    });
  }
});
