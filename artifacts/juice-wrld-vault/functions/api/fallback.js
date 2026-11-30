export async function onRequest(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') || '').trim();
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=300'
  };
  if (!q) {
    return new Response(JSON.stringify({ ok: false, results: [] }), { status: 400, headers });
  }

  const results = [];

  // 1. Query Audius discovery API server-side
  try {
    const aRes = await fetch(
      'https://api.audius.co/v1/tracks/search?query=' + encodeURIComponent('Juice WRLD ' + q) + '&app_name=wrldify',
      { cf: { cacheTtl: 300 } }
    );
    if (aRes.ok) {
      const aJson = await aRes.json();
      for (const t of (aJson.data || []).slice(0, 12)) {
        if (!t || !t.id || t.is_streamable === false) continue;
        results.push({
          id: 'audius_' + t.id,
          name: t.title || q,
          title: t.title || q,
          era: { name: 'Backup Stream (Audius)' },
          category: 'Backup Vault',
          duration: t.duration || 0,
          stream_url: 'https://api.audius.co/v1/tracks/' + t.id + '/stream?app_name=wrldify',
          cover: (t.artwork && (t.artwork['480x480'] || t.artwork['150x150'])) || ''
        });
      }
    }
  } catch (e) {}

  // 2. Query juicewrldvault.com server-side (bypasses browser CORS)
  try {
    const vRes = await fetch(
      'https://juicewrldvault.com/api/songs?search=' + encodeURIComponent(q),
      {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
        cf: { cacheTtl: 300 }
      }
    );
    if (vRes.ok) {
      const vJson = await vRes.json();
      const list = Array.isArray(vJson) ? vJson : (vJson.results || vJson.songs || vJson.data || []);
      for (const s of list.slice(0, 12)) {
        const sUrl = s.audio_url || s.stream_url || s.file_url || s.url || '';
        results.push({
          id: 'vault_' + (s.id || Math.random().toString(36).slice(2, 8)),
          name: s.name || s.title || q,
          title: s.name || s.title || q,
          era: { name: (s.era && s.era.name) || s.era || 'Juice WRLD Vault' },
          category: s.category || 'Vault Backup',
          stream_url: sUrl
        });
      }
    }
  } catch (e) {}

  return new Response(JSON.stringify({ ok: true, count: results.length, results }), { status: 200, headers });
}
