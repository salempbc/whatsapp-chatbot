// Unit/integration tests may use localhost fixtures, never live church/provider services.
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    return Promise.resolve(new Response(JSON.stringify({ error: "Provider disabled during automated testing" }), { status: 503, headers: { "content-type": "application/json" } }));
  }
  return realFetch(input, init);
};
