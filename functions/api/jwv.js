export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Content-Type",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const action = url.searchParams.get("action") || "search";

  try {
    if (action === "stream") {
      const id = (url.searchParams.get("id") || "").trim();
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        return new Response(JSON.stringify({ error: "Invalid track id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const upstreamHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://juicewrldvault.com/",
      };
      const range = request.headers.get("Range");
      if (range) upstreamHeaders["Range"] = range;

      const upstream = await fetch(
        "https://juicewrldvault.com/api/download-song?id=" + encodeURIComponent(id),
        { headers: upstreamHeaders }
      );

      if (!upstream.ok && upstream.status !== 206) {
        return new Response(JSON.stringify({ error: "Upstream stream error", status: upstream.status }), {
          status: upstream.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const outHeaders = new Headers(corsHeaders);
      outHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "audio/mpeg");
      outHeaders.set("Accept-Ranges", upstream.headers.get("Accept-Ranges") || "bytes");
      outHeaders.set("Cache-Control", "public, max-age=3600");
      const cl = upstream.headers.get("Content-Length");
      if (cl) outHeaders.set("Content-Length", cl);
      const cr = upstream.headers.get("Content-Range");
      if (cr) outHeaders.set("Content-Range", cr);

      return new Response(upstream.body, {
        status: upstream.status,
        headers: outHeaders,
      });
    }

    const q = url.searchParams.get("q") || "";
    const page = url.searchParams.get("page") || "1";
    const upstreamUrl =
      "https://juicewrldvault.com/api/search/songs?q=" +
      encodeURIComponent(q) +
      "&page=" +
      encodeURIComponent(page);

    const upstream = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json",
        "Referer": "https://juicewrldvault.com/",
      },
    });

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Proxy failure", detail: String(err) }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}
