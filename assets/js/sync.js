/*
 * Automatische Speicherung in Cloudflare KV (Namespace „radplan-urlaub-kv“) und
 * geräteübergreifender Abgleich – ohne Anmeldung, ohne Konfiguration.
 *
 * Server: functions/api/state.js (Cloudflare Pages Function), Endpunkt /api/state.
 * Aktiv, sobald die App über Cloudflare Pages mit KV-Bindung ausgeliefert wird; sonst (lokale Datei,
 * GitHub Pages, Intranet-Server) bleibt sie still und arbeitet rein lokal im Browser.
 *
 * Ablauf: Jede Datenänderung wird nach kurzer Pause übertragen. Der Server führt eine Revisionsnummer;
 * hat ein anderes Gerät zwischenzeitlich gespeichert, liefert er 409 mit dem aktuellen Stand, und die
 * Änderungen werden je Eintrag zusammengeführt und erneut gesendet. Änderungen anderer Geräte werden
 * beim Öffnen, beim Zurückkehren in den Tab und alle 20 Sekunden abgeholt.
 */
(function (UP) {
  'use strict';

  const API = 'api/state';
  const BASE_STORE = 'urlaubsplaner.kv.base.v1';
  const DEVICE_STORE = 'urlaubsplaner.sync.device';
  const TOKEN_STORE = 'urlaubsplaner.kv.token';
  const COLLECTIONS = ['employees', 'absences', 'types', 'groups'];
  const POLL_MS = 20000;
  const DEBOUNCE_MS = 700;

  /* ------------------------------------------------------------- Helfer */

  /** JSON mit sortierten Schlüsseln – für reihenfolgeunabhängige Vergleiche */
  const stable = (v) =>
    Array.isArray(v)
      ? `[${v.map(stable).join(',')}]`
      : v && typeof v === 'object'
        ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
        : JSON.stringify(v);
  const same = (a, b) => stable(a) === stable(b);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ls = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch (e) {
        /* Speicher voll/gesperrt – Abgleich funktioniert bis zum Neuladen */
      }
    },
    del(k) {
      try {
        localStorage.removeItem(k);
      } catch (e) {
        /* */
      }
    }
  };

  function defaultDeviceName() {
    const ua = navigator.userAgent;
    const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Gerät';
    const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    return `${os} · ${br}`;
  }

  /**
   * Überträgt die lokalen Änderungen (lokal gegenüber base) auf den Serverstand (remote).
   * Je Eintrag: lokal geändert/neu → lokaler Stand; lokal gelöscht → entfernt; sonst Serverstand.
   * Einstellungen werden je Feld zusammengeführt.
   */
  function merge(remote, local, base) {
    const out = clone(remote);
    COLLECTIONS.forEach((k) => {
      const b = new Map((base[k] || []).map((x) => [x.id, x]));
      const l = new Map((local[k] || []).map((x) => [x.id, x]));
      let list = (out[k] || []).filter((x) => !(b.has(x.id) && !l.has(x.id)));
      l.forEach((item, id) => {
        if (b.has(id) && same(b.get(id), item)) return;
        const i = list.findIndex((x) => x.id === id);
        if (i >= 0) list[i] = item;
        else list.push(item);
      });
      const order = (arr) => (arr || []).map((x) => x.id).join('|');
      if (order(local[k]) !== order(base[k])) {
        const pos = new Map((local[k] || []).map((x, i) => [x.id, i]));
        const p = (x) => (pos.has(x.id) ? pos.get(x.id) : Infinity);
        list = list.map((x, i) => [x, i]).sort((a, c) => p(a[0]) - p(c[0]) || a[1] - c[1]).map((x) => x[0]);
      }
      out[k] = list;
    });
    out.settings = { ...(remote.settings || {}) };
    Object.keys(local.settings || {}).forEach((key) => {
      if (!same(local.settings[key], (base.settings || {})[key])) out.settings[key] = local.settings[key];
    });
    return out;
  }

  /**
   * Erstabgleich eines Geräts mit eigenem Datenstand: Mitarbeitende werden über den Namen den
   * gemeinsamen Datensätzen zugeordnet (IDs werden je Gerät zufällig erzeugt), damit keine Dubletten
   * entstehen. Danach werden Einträge des Geräts ergänzt, die im gemeinsamen Stand fehlen.
   */
  function adoptInto(remote, local) {
    const l = clone(local);
    const byName = new Map((remote.employees || []).map((e) => [String(e.name).trim().toLowerCase(), e.id]));
    const map = new Map();
    l.employees.forEach((e) => {
      const rid = byName.get(String(e.name).trim().toLowerCase());
      if (rid && rid !== e.id) map.set(e.id, rid);
    });
    const remoteEmp = new Set((remote.employees || []).map((e) => e.id));
    l.employees = l.employees.filter((e) => !map.has(e.id) && !remoteEmp.has(e.id));
    l.absences = l.absences.map((a) => (map.has(a.employeeId) ? { ...a, employeeId: map.get(a.employeeId) } : a));
    const out = clone(remote);
    out.employees = [...out.employees, ...l.employees];
    const ids = new Set(out.absences.map((a) => a.id));
    l.absences.forEach((a) => !ids.has(a.id) && out.absences.push(a));
    return out;
  }

  /* ------------------------------------------------------------ Modul */

  const sync = (UP.sync = {
    merge,
    state: 'off',
    lastSync: null,
    base: null, // { rev, data } – zuletzt mit dem Server abgeglichener Stand
    ready: false,
    applying: false,
    busy: false,
    again: false,

    get device() {
      return ls.get(DEVICE_STORE) || defaultDeviceName();
    },
    set device(v) {
      ls.set(DEVICE_STORE, String(v || '').trim().slice(0, 40) || defaultDeviceName());
    },
    get token() {
      return ls.get(TOKEN_STORE) || '';
    },

    async init() {
      this.btn = document.getElementById('btn-sync');
      if (!/^https?:$/.test(location.protocol)) return;

      // Zugangsschlüssel aus Link (#key=…) übernehmen, falls auf dem Server SYNC_TOKEN gesetzt ist
      const m = location.hash.match(/(?:^#|&)key=([^&]+)/);
      if (m) {
        ls.set(TOKEN_STORE, decodeURIComponent(m[1]));
        history.replaceState(null, '', location.pathname + location.search);
      }
      try {
        const b = JSON.parse(ls.get(BASE_STORE));
        this.base = b && typeof b.rev === 'number' && b.data ? { vid: null, prev: null, ...b } : null;
      } catch (e) {
        this.base = null;
      }

      UP.store.subscribe((kind) => {
        if (kind === 'data' && !this.applying && this.ready) this.schedule();
      });
      window.addEventListener('online', () => this.ready && this.pull());
      window.addEventListener('focus', () => this.ready && this.pull());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.ready) this.pull();
        // Beim Verlassen ausstehende Änderungen sofort senden
        if (document.visibilityState === 'hidden' && this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
          this.push();
        }
      });
      setInterval(() => document.visibilityState === 'visible' && this.ready && !this.busy && this.pull(), POLL_MS);

      this.connect();
    },

    async request(method, body) {
      const headers = { accept: 'application/json' };
      if (body) headers['content-type'] = 'application/json';
      if (this.token) headers['x-sync-token'] = this.token;
      const res = await fetch(API, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: method === 'PUT' && JSON.stringify(body).length < 60000 });
      const ct = res.headers.get('content-type') || '';
      const json = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      return { status: res.status, json };
    },

    /**
     * Zuletzt mit dem Server abgeglichener Stand. prev = Stand vor dem eigenen letzten Speichern –
     * damit lässt sich eine eigene Änderung erneut einspielen, falls ein anderer Cloudflare-Standort
     * sie wegen veralteter KV-Daten überschrieben hat.
     */
    saveBase(rev, vid, data, prev = null) {
      this.base = { rev, vid: vid || null, data: clone(data), prev: prev ? clone(prev) : null };
      this.lastSync = new Date();
      ls.set(BASE_STORE, JSON.stringify(this.base));
    },
    /** Serverstand entspricht genau der bekannten Version */
    isBase(cur) {
      return cur.rev === this.base.rev && (cur.vid || null) === (this.base.vid || null);
    },
    /** Serverstand ist älter (veralteter KV-Cache eines anderen Standorts) – ignorieren */
    isStale(cur) {
      return cur.rev < this.base.rev;
    },
    /**
     * Neueren bzw. abweichenden Serverstand mit dem lokalen Stand vereinen.
     * Liefert den zu übernehmenden Stand; eigene, noch nicht gespeicherte oder überschriebene
     * Änderungen bleiben erhalten.
     */
    combine(cur) {
      const S = UP.store;
      const remote = S.normalize(cur.data);
      const local = clone(S.data);
      let next;
      if (cur.rev === this.base.rev && this.base.prev) {
        // gleiche Revision, andere Version: eigene letzte Speicherung wurde überschrieben → erneut einspielen
        next = S.normalize(merge(remote, local, this.base.prev));
      } else if (same(local, this.base.data)) {
        next = remote;
      } else {
        next = S.normalize(merge(remote, local, this.base.data));
      }
      this.saveBase(cur.rev, cur.vid, remote);
      return { remote, next };
    },
    /** Zu einem Jahr mit Einträgen wechseln, wenn das angezeigte Jahr leer ist */
    showPlannedYear(force) {
      const S = UP.store;
      const y = S.prefs.year;
      const years = new Set();
      S.data.absences.forEach((a) => {
        for (let k = +String(a.start).slice(0, 4); k <= +String(a.end).slice(0, 4); k++) years.add(k);
      });
      if (!years.size || years.has(y)) return;
      const sorted = [...years].sort((a, b) => Math.abs(a - y) - Math.abs(b - y) || b - a);
      const target = sorted[0];
      const n = S.data.absences.filter((a) => +String(a.start).slice(0, 4) <= target && +String(a.end).slice(0, 4) >= target).length;
      if (force) {
        UP.app.setYear(target);
        UP.ui.toast(`Gemeinsamer Plan geladen – ${n} Einträge in ${target}`, { type: 'ok' });
      } else {
        UP.ui.toast(`${y} enthält keine Einträge, ${target} enthält ${n}.`, { actions: [{ label: `Zu ${target} wechseln`, fn: () => UP.app.setYear(target) }], timeout: 9000 });
      }
    },

    setState(s, err) {
      if (err) console.warn('[Cloud]', err);
      this.state = s;
      const LABELS = {
        sync: 'Wird abgeglichen …',
        pending: 'Änderungen werden gespeichert …',
        ok: 'In der Cloud gespeichert und synchronisiert',
        offline: 'Offline – Änderungen werden später gespeichert',
        auth: 'Zugangsschlüssel erforderlich – klicken',
        error: 'Fehler – Details in der Browser-Konsole'
      };
      if (this.btn) {
        this.btn.hidden = s === 'off';
        this.btn.dataset.sync = s;
        this.btn.title = `Cloud-Speicherung: ${LABELS[s] || ''}`;
      }
      if (this.onState) this.onState();
    },

    failed(e) {
      this.setState(navigator.onLine ? 'error' : 'offline', e);
      clearTimeout(this.retry);
      this.retry = setTimeout(() => (this.ready ? this.push() : this.connect()), 15000);
    },

    apply(data) {
      if (same(data, UP.store.data)) return;
      this.applying = true;
      try {
        UP.store.applyRemote(data);
      } finally {
        this.applying = false;
      }
    },

    /** Erstverbindung: Serverstand laden und mit dem lokalen Stand abgleichen */
    async connect() {
      if (!this.btnBound && this.btn) {
        this.btn.addEventListener('click', () => this.dialog());
        this.btnBound = true;
      }
      let r;
      try {
        r = await this.request('GET');
      } catch (e) {
        // Netzwerkfehler: nur anzeigen, wenn bereits früher synchronisiert wurde
        if (this.base) this.failed(e);
        else this.retryConnect();
        return;
      }
      if (r.status === 401) return this.setState('auth');
      if (!r.json || r.status === 404 || r.status === 405) return this.setState('off'); // kein Cloudflare-Backend
      if (r.status !== 200) return this.failed(new Error(`HTTP ${r.status}: ${r.json.error || ''}`));

      const S = UP.store;
      const cur = r.json;
      this.setState('sync');
      let adopted = false;
      if (!cur.exists) {
        // Erstes Gerät: lokalen Stand als gemeinsamen Ausgangsstand speichern (leere Pläne erst bei der
        // ersten Änderung, damit nie ein leerer Stand einen vorhandenen überschreibt)
        this.base = { rev: 0, vid: null, data: S.data.absences.length ? {} : clone(S.data), prev: null };
      } else if (!this.base) {
        // Neues Gerät: gemeinsamen Stand übernehmen
        const remote = S.normalize(cur.data);
        let next = remote;
        if (S.data.absences.length && !same(remote, S.data)) {
          const replace = await UP.ui.confirmDialog({
            title: 'Gemeinsamen Planungsstand laden',
            message: `In der Cloud liegen ${remote.absences.length} Einträge, in diesem Browser ${S.data.absences.length}. „Übernehmen“ ersetzt den Stand dieses Browsers, „Zusammenführen“ ergänzt fehlende Einträge dieses Browsers im gemeinsamen Stand.`,
            confirm: 'Übernehmen',
            cancel: 'Zusammenführen'
          });
          if (!replace) next = S.normalize(adoptInto(remote, S.data));
        }
        this.saveBase(cur.rev, cur.vid, remote);
        this.apply(next);
        adopted = true;
      } else if (!this.isStale(cur) && !this.isBase(cur)) {
        // Bekanntes Gerät: Serverstand übernehmen, eigene (Offline-)Änderungen erhalten
        this.apply(this.combine(cur).next);
      }
      this.ready = true;
      this.showPlannedYear(adopted);
      if (!same(S.data, this.base.data)) await this.push();
      else this.setState('ok');
    },
    retryConnect() {
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.connect(), 30000);
    },

    schedule() {
      clearTimeout(this.timer);
      this.setState('pending');
      this.timer = setTimeout(() => {
        this.timer = null;
        this.push();
      }, DEBOUNCE_MS);
    },

    /** Lokalen Stand speichern; bei zwischenzeitlicher Änderung zusammenführen und erneut senden */
    async push() {
      if (!this.ready || !this.base) return;
      if (this.busy) {
        this.again = true;
        return;
      }
      this.busy = true;
      this.setState('pending');
      const S = UP.store;
      try {
        for (let i = 0; i < 5; i++) {
          const local = clone(S.data);
          if (same(local, this.base.data)) break;
          const prev = this.base.data;
          const r = await this.request('PUT', { baseRev: this.base.rev, baseVid: this.base.vid, data: local, device: this.device });
          if (r.status === 200 && r.json) {
            this.saveBase(r.json.rev, r.json.vid, local, prev);
            if (!this.again && same(S.data, local)) break;
            this.again = false;
            continue;
          }
          if (r.status === 409 && r.json) {
            const remote = S.normalize(r.json.data);
            const merged = S.normalize(merge(remote, local, this.base.data));
            const base = this.base.data;
            this.saveBase(r.json.rev, r.json.vid, remote);
            // während der Übertragung entstandene Änderungen erhalten
            this.apply(same(S.data, local) ? merged : S.normalize(merge(merged, clone(S.data), local)));
            if (r.json.updatedBy && r.json.updatedBy !== this.device && !same(remote, base)) UP.ui.toast(`Änderungen von ${r.json.updatedBy} übernommen`);
            continue;
          }
          if (r.status === 401) return this.setState('auth');
          if (r.status === 503 && i < 4) {
            await new Promise((res) => setTimeout(res, 3000));
            continue;
          }
          throw new Error(`HTTP ${r.status}: ${(r.json && r.json.error) || ''}`);
        }
        this.setState('ok');
      } catch (e) {
        this.failed(e);
      } finally {
        this.busy = false;
        if (this.again) {
          this.again = false;
          this.schedule();
        }
      }
    },

    /** Änderungen anderer Geräte abholen */
    async pull() {
      if (this.busy || this.timer) return;
      try {
        const r = await this.request('GET');
        if (r.status === 401) return this.setState('auth');
        if (r.status !== 200 || !r.json) throw new Error(`HTTP ${r.status}`);
        const cur = r.json;
        if (!cur.exists || this.isStale(cur) || this.isBase(cur)) {
          if (this.state !== 'pending') this.setState('ok');
          this.lastSync = new Date();
          return;
        }
        const S = UP.store;
        const { remote, next } = this.combine(cur);
        this.apply(next);
        if (cur.updatedBy && cur.updatedBy !== this.device) UP.ui.toast(`Aktualisiert von ${cur.updatedBy}`);
        if (!same(S.data, remote)) return this.push(); // eigene Änderungen zusätzlich speichern
        this.setState('ok');
      } catch (e) {
        this.failed(e);
      }
    },

    /* --------------------------------------------------------- Dialog */
    dialog() {
      const { esc, icon, $, openDialog, toast } = UP.ui;
      const fmtTime = (d) => (d ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '–');
      let dlg;
      const body = () => {
        const states = { ok: ['ok', 'Gespeichert'], pending: ['warn', 'Speichert …'], sync: ['warn', 'Gleicht ab …'], offline: ['danger', 'Offline'], error: ['danger', 'Fehler'], auth: ['danger', 'Schlüssel nötig'] };
        const [cls, label] = states[this.state] || ['', this.state];
        return `<p class="lead-text">Der Planungsstand wird automatisch in Cloudflare KV gespeichert. Jedes Gerät, das diese Adresse öffnet, sieht denselben Stand; Änderungen anderer Geräte erscheinen nach wenigen Sekunden.</p>
          <div class="sync-status"><span class="badge ${cls}">${label}</span><span>Letzter Abgleich: ${fmtTime(this.lastSync)}</span>${this.base ? `<span>Version ${this.base.rev}</span>` : ''}</div>
          <div class="form-grid" style="margin-top:14px">
            <div class="field span-2"><label for="sync-dev">Name dieses Geräts</label><input class="input" id="sync-dev" value="${esc(this.device)}" maxlength="40"><span class="hint">erscheint auf anderen Geräten bei „Aktualisiert von …“</span></div>
            ${this.state === 'auth' || this.token ? `<div class="field span-2"><label for="sync-key">Zugangsschlüssel</label><div class="inline"><input class="input" id="sync-key" type="password" value="${esc(this.token)}" autocomplete="off" style="flex:1"><button class="btn primary" data-key>Speichern</button></div><span class="hint">nur nötig, wenn auf dem Server SYNC_TOKEN gesetzt ist</span></div>` : ''}
          </div>`;
      };
      const footer = () => `<div class="spacer"></div><button class="btn" data-now>${icon('redo', 'sm')}Jetzt abgleichen</button><button class="btn primary" data-close>Fertig</button>`;
      const render = () => {
        if (!dlg || !dlg.el.isConnected) return;
        $('.dlg-body', dlg.el).innerHTML = body();
        $('.dlg-foot', dlg.el).innerHTML = footer();
      };
      dlg = openDialog({
        title: 'Cloud-Speicherung',
        subtitle: 'Planungsstand auf allen Geräten aktuell',
        body: body(),
        footer: footer(),
        onClose: () => (this.onState = null),
        init: (el) => {
          this.onState = () => {
            const a = document.activeElement;
            if (!(a && (a.id === 'sync-dev' || a.id === 'sync-key'))) render();
          };
          el.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.hasAttribute('data-now')) this.ready ? (same(UP.store.data, this.base.data) ? this.pull() : this.push()) : this.connect();
            if (b.hasAttribute('data-key')) {
              const v = $('#sync-key', el).value.trim();
              v ? ls.set(TOKEN_STORE, v) : ls.del(TOKEN_STORE);
              toast('Zugangsschlüssel gespeichert', { type: 'ok' });
              this.ready ? this.push() : this.connect();
            }
          });
          el.addEventListener('change', (e) => {
            if (e.target.id === 'sync-dev') this.device = e.target.value;
          });
        }
      });
    }
  });

  // Nach der App-Initialisierung starten (app.js registriert seinen Listener vorher)
  document.addEventListener('DOMContentLoaded', () => sync.init());
})(window.UP = window.UP || {});
