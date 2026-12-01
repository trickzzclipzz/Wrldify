export async function onRequest(context) {
  const { request, env } = context;
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, no-cache, must-revalidate",
    "access-control-allow-origin": "*"
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  let kv = null;
  if (env && typeof env === "object") {
    for (const k of Object.keys(env)) {
      const v = env[k];
      if (v && typeof v.get === "function" && typeof v.put === "function") {
        kv = v;
        break;
      }
    }
  }

  const BASE_OFFSET = Number(env && env.VISIT_OFFSET) || 0;
  const KEY = "wrldify_total_visits";

  try {
    let rawCount = 0;
    if (kv) {
      const stored = await kv.get(KEY);
      rawCount = stored ? parseInt(stored, 10) || 0 : 0;
      if (request.method === "POST") {
        rawCount += 1;
        await kv.put(KEY, String(rawCount));
      }
    } else {
      const cache = caches.default;
      const cacheKey = new Request("https://wrldify-internal.local/visits-counter");
      const cached = await cache.match(cacheKey);
      if (cached) {
        const data = await cached.json().catch(() => ({ count: 0 }));
        rawCount = Number(data.count) || 0;
      }
      if (request.method === "POST") {
        rawCount += 1;
        await cache.put(
          cacheKey,
          new Response(JSON.stringify({ count: rawCount }), {
            headers: {
              "content-type": "application/json",
              "cache-control": "public, max-age=31536000"
            }
          })
        );
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        visits: BASE_OFFSET + rawCount,
        persistent: !!kv
      }),
      { status: 200, headers }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, visits: BASE_OFFSET, error: String(err) }),
      { status: 200, headers }
    );
  }
}
