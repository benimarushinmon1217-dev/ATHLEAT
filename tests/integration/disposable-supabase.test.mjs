import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fetchDisposableSupabase,
  requireDisposableServiceRole,
  requireDisposableSupabase,
} from "./disposable-supabase.mjs";

const env = {
  ATHLEAT_TEST_DISPOSABLE: "1",
  ATHLEAT_TEST_SUPABASE_URL: "http://127.0.0.1:54321",
  ATHLEAT_TEST_SUPABASE_KEY: "sb_publishable_fixture",
};
const jwt = (role) => `e30.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.fixture`;

test("requires explicit disposal opt-in and the exact local endpoint", () => {
  assert.throws(() => requireDisposableSupabase({ ...env, ATHLEAT_TEST_DISPOSABLE: "" }), /disposable/);
  assert.throws(() => requireDisposableSupabase({ ...env, ATHLEAT_TEST_SUPABASE_URL: "https://example.supabase.co" }), /exactly/);
  assert.throws(() => requireDisposableSupabase({ ...env, ATHLEAT_TEST_SUPABASE_URL: "http://127.0.0.1:54321/" }), /exactly/);
  assert.equal(requireDisposableSupabase(env).url, env.ATHLEAT_TEST_SUPABASE_URL);
});

test("rejects privileged keys before contacting any service", () => {
  for (const key of ["sb_secret_fixture", jwt("service_role"), "invalid"]) {
    assert.throws(() => requireDisposableSupabase({ ...env, ATHLEAT_TEST_SUPABASE_KEY: key }), /publishable or legacy anon/);
  }
  assert.equal(requireDisposableSupabase({ ...env, ATHLEAT_TEST_SUPABASE_KEY: jwt("anon") }).key, jwt("anon"));
});

test("requires the explicit disposal opt-in and service_role JWT for deletion verification", () => {
  assert.throws(() => requireDisposableServiceRole(env), /service_role JWT/);
  assert.throws(() => requireDisposableServiceRole({
    ...env,
    ATHLEAT_TEST_SUPABASE_SERVICE_KEY: jwt("anon"),
  }), /service_role JWT/);
  assert.throws(() => requireDisposableServiceRole({
    ...env,
    ATHLEAT_TEST_DISPOSABLE: "",
    ATHLEAT_TEST_SUPABASE_SERVICE_KEY: jwt("service_role"),
  }), /disposable/);
  assert.deepEqual(requireDisposableServiceRole({
    ...env,
    ATHLEAT_TEST_SUPABASE_SERVICE_KEY: jwt("service_role"),
  }), {
    url: env.ATHLEAT_TEST_SUPABASE_URL,
    key: env.ATHLEAT_TEST_SUPABASE_KEY,
    serviceKey: jwt("service_role"),
  });
});

test("blocks off-origin fetches and disables HTTP redirects", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  assert.throws(() => fetchDisposableSupabase("https://example.supabase.co/auth/v1"), /outside/);
  assert.equal(fetch.mock.calls.length, 0);
  await fetchDisposableSupabase("http://127.0.0.1:54321/auth/v1/health", { redirect: "follow" });
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, "error");
});
