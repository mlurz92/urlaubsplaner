/*
 * Cloudflare Pages Function: gemeinsamer Planungsstand im KV-Namespace „radplan-urlaub-kv“.
 *
 *   GET /api/state  → { exists, rev, vid, updatedAt, updatedBy, data }
 *   PUT /api/state  ← { baseRev, baseVid, data, device }
 *                   → 200 { rev, vid, updatedAt }       gespeichert
 *                   → 409 { rev, vid, updatedAt, updatedBy, data }  Stand wurde zwischenzeitlich geändert
 *                                                       (Client führt zusammen und sendet erneut)
 *
 * vid ist eine eindeutige Kennung je gespeicherter Version. Da KV-Lesezugriffe an anderen
 * Cloudflare-Standorten bis zu ~60 s veraltet sein können, erkennt der Client darüber auch den Fall,
 * dass zwei Standorte dieselbe Revisionsnummer vergeben haben, und führt die Stände zusammen.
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
    const conflict = cur && (cur.vid && body.baseVid ? body.baseVid !== cur.vid : Number(body.baseRev) !== rev);
    if (conflict) return json({ exists: true, ...cur }, 409);
    // Ohne vorhandenen Stand nie einen leeren Plan als Ausgangsstand anlegen lassen, wenn der Client
    // bereits eine Version kannte (veraltete „nicht vorhanden“-Antwort eines anderen Standorts)
    if (!cur && Number(body.baseRev) > 0) return json({ error: 'Stand vorübergehend nicht lesbar, bitte erneut versuchen' }, 503);

    const next = {
      rev: rev + 1,
      vid: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      updatedBy: String(body.device || '').slice(0, 40) || 'Gerät',
      data: body.data
    };
    const value = JSON.stringify(next);
    await store.put(KEY, value);

    // Tagessicherung (einmal je Tag, erster Stand des Tages vor der Änderung bzw. neuer Stand)
    const day = `backup:${next.updatedAt.slice(0, 10)}`;
    if (!(await store.get(day))) await store.put(day, cur ? JSON.stringify(cur) : value, { expirationTtl: BACKUP_TTL });

    return json({ rev: next.rev, vid: next.vid, updatedAt: next.updatedAt });
  }

  return new Response(null, { status: 405, headers: { allow: 'GET, PUT' } });
}
