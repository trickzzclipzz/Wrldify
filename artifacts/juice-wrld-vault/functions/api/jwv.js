function extractRscLyrics(html) {
  if (!html) return "";
  const markers = ['\\"lyrics\\":\\"', '"lyrics":"'];
  for (const marker of markers) {
    let idx = 0;
    while ((idx = html.indexOf(marker, idx)) !== -1) {
      const start = idx + marker.length;
      let i = start;
      let escaped = false;
      while (i < html.length) {
        const ch = html[i];
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          break;
        }
        i++;
      }
      const rawSlice = html.slice(start, i);
      idx = i + 1;
      if (!rawSlice || rawSlice === "null") continue;
      try {
        let decoded = JSON.parse('"' + rawSlice + '"');
        if (marker.startsWith('\\"') && typeof decoded === "string") {
          decoded = decoded
            .replace(/\\r\\n/g, "\n")
            .replace(/\\n/g, "\n")
            .replace(/\\r/g, "\n")
            .replace(/\\t/g, "\t")
            .replace(/\\"/g, '"')
            .replace(/\\\\/g, "\\");
        }
        const cleaned = String(decoded || "").trim();
        if (cleaned.length > 10) return cleaned;
      } catch (e) {
        const fallback = rawSlice
          .replace(/\\\\r\\\\n/g, "\n")
          .replace(/\\\\n/g, "\n")
          .replace(/\\r\\n/g, "\n")
          .replace(/\\n/g, "\n")
          .replace(/\\"/g, '"')
          .trim();
        if (fallback.length > 10) return fallback;
      }
    }
  }
  return "";
}

async function fetchLrcLib(rawTitle) {
  const cleanTitle = String(rawTitle || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanTitle) return { plain: "", synced: "" };

  const urls = [
    "https://lrclib.net/api/search?track_name=" + encodeURIComponent(cleanTitle) + "&artist_name=Juice%20WRLD",
    "https://lrclib.net/api/search?q=" + encodeURIComponent("Juice WRLD " + cleanTitle),
  ];

  for (const u of urls) {
    try {
      const res = await fetch(u, {
        headers: {
          "User-Agent": "Wrldify/1.0 (https://wrldify.pages.dev)",
          "Accept": "application/json",
        },
      });
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list) || !list.length) continue;
      const withSync = list.find((item) => item && item.syncedLyrics && item.syncedLyrics.trim());
      const best = withSync || list.find((item) => item && item.plainLyrics && item.plainLyrics.trim());
      if (best) {
        return {
          plain: String(best.plainLyrics || "").trim(),
          synced: String(best.syncedLyrics || "").trim(),
        };
      }
    } catch (e) {}
  }
  return { plain: "", synced: "" };
}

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
    if (action === "lyrics") {
      const id = (url.searchParams.get("id") || "").trim();
      const title = (url.searchParams.get("title") || "").trim();

      const jwvPromise = (id && /^[a-zA-Z0-9_-]+$/.test(id))
        ? fetch("https://juicewrldvault.com/song/" + encodeURIComponent(id), {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              "Referer": "https://juicewrldvault.com/",
            },
          })
            .then((r) => (r.ok ? r.text() : ""))
            .then((html) => extractRscLyrics(html))
            .catch(() => "")
        : Promise.resolve("");

      const lrcPromise = fetchLrcLib(title);
      const [jwvLyrics, lrc] = await Promise.all([jwvPromise, lrcPromise]);

      let lyrics = jwvLyrics || lrc.plain || "";
      let synced_lyrics = lrc.synced || "";

      if (!synced_lyrics && /\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/.test(lyrics)) {
        synced_lyrics = lyrics;
      }

      return new Response(JSON.stringify({ lyrics, synced_lyrics }), {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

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
