/*
 * Cloudflare Pages Function: gemeinsamer Planungsstand im KV-Namespace „radplan-urlaub-kv“.
 *
 *   GET /api/state  → { exists, rev, updatedAt, updatedBy, data }
 *   PUT /api/state  ← { baseRev, data, device }
 *                   → 200 { rev, updatedAt }            gespeichert
 *                   → 409 { rev, updatedAt, updatedBy, data }  Stand wurde zwischenzeitlich geändert
 *                                                       (Client führt zusammen und sendet erneut)
 *
 * Bindung: KV-Namespace radplan-urlaub-kv (ID 0c419981440840cf85177b0a9236d5a9),
 * Variablenname „radplan-urlaub-kv“ (Cloudflare Pages → Einstellungen → Bindungen).
 * Optional: Umgebungsvariable/Secret SYNC_TOKEN – dann nur Zugriff mit passendem Header X-Sync-Token.
 */

const KEY = 'state';
const MAX_BYTES = 5 * 1024 * 1024;
const BACKUP_TTL = 60 * 60 * 24 * 90; // Tagessicherungen 90 Tage aufbewahren

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });

function kv(env) {
  return env['radplan-urlaub-kv'] || env.radplan_urlaub_kv || env.RADPLAN_URLAUB_KV || null;
}

function authorized(request, env) {
  if (!env.SYNC_TOKEN) return true;
  const given = request.headers.get('x-sync-token') || '';
  const want = String(env.SYNC_TOKEN);
  if (given.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= given.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

const validData = (d) =>
  d && typeof d === 'object' && !Array.isArray(d) && Array.isArray(d.employees) && Array.isArray(d.absences);

export async function onRequest({ request, env }) {
  const store = kv(env);
  if (!store) return json({ error: 'KV-Bindung „radplan-urlaub-kv“ fehlt' }, 503);
  if (!authorized(request, env)) return json({ error: 'Zugangsschlüssel fehlt oder ist falsch' }, 401);

  if (request.method === 'GET') {
    const cur = await store.get(KEY, { type: 'json' });
    return json(cur ? { exists: true, ...cur } : { exists: false, rev: 0 });
  }

  if (request.method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_BYTES) return json({ error: 'Datenstand zu groß' }, 413);
    let body;
    try {
      body = JSON.parse(text);
    } catch (e) {
      return json({ error: 'Ungültiges JSON' }, 400);
    }
    if (!validData(body.data)) return json({ error: 'Ungültiger Datenstand' }, 422);

    const cur = await store.get(KEY, { type: 'json' });
    const rev = cur ? cur.rev : 0;
    if (cur && Number(body.baseRev) !== rev) return json({ exists: true, ...cur }, 409);

    const next = {
      rev: rev + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: String(body.device || '').slice(0, 40) || 'Gerät',
      data: body.data
    };
    const value = JSON.stringify(next);
    await store.put(KEY, value);

    // Tagessicherung (einmal je Tag, erster Stand des Tages vor der Änderung bzw. neuer Stand)
    const day = `backup:${next.updatedAt.slice(0, 10)}`;
    if (!(await store.get(day))) await store.put(day, cur ? JSON.stringify(cur) : value, { expirationTtl: BACKUP_TTL });

    return json({ rev: next.rev, updatedAt: next.updatedAt });
  }

  return new Response(null, { status: 405, headers: { allow: 'GET, PUT' } });
}
