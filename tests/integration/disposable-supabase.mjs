const localUrl = "http://127.0.0.1:54321";

function isPublicKey(key) {
  if (typeof key !== "string") return false;
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) return true;
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"))?.role === "anon";
  } catch {
    return false;
  }
}

function isServiceRoleKey(key) {
  if (typeof key !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"))?.role === "service_role";
  } catch {
    return false;
  }
}

export function requireDisposableSupabase(env = process.env) {
  if (env.ATHLEAT_TEST_DISPOSABLE !== "1") {
    throw new Error("Set ATHLEAT_TEST_DISPOSABLE=1 after confirming the test stack is disposable.");
  }
  if (env.ATHLEAT_TEST_SUPABASE_URL !== localUrl) {
    throw new Error("Set ATHLEAT_TEST_SUPABASE_URL to http://127.0.0.1:54321 exactly.");
  }
  const key = env.ATHLEAT_TEST_SUPABASE_KEY;
  if (!isPublicKey(key)) {
    throw new Error("Supply the disposable stack's publishable or legacy anon key.");
  }
  return { url: localUrl, key };
}

export function requireDisposableServiceRole(env = process.env) {
  const { url, key } = requireDisposableSupabase(env);
  const serviceKey = env.ATHLEAT_TEST_SUPABASE_SERVICE_KEY;
  if (!isServiceRoleKey(serviceKey)) {
    throw new Error("Supply the loopback disposable stack's service_role JWT for deletion lifecycle verification.");
  }
  return { url, key, serviceKey };
}

export function fetchDisposableSupabase(input, options = {}) {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url ?? input);
  if (url.origin !== localUrl || url.username || url.password) {
    throw new Error("Disposable verification refused a request outside the local Supabase origin.");
  }
  const deadline = AbortSignal.timeout(10_000);
  const parent = options.signal ?? request?.signal;
  return fetch(input, {
    ...options,
    redirect: "error",
    signal: parent ? AbortSignal.any([parent, deadline]) : deadline,
  });
}
