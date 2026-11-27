// C2-Lernapp – App-Logik (ohne Zusatzbibliotheken).
'use strict';

(function () {
  const I = window.INHALT;
  const $ = (sel, el = document) => el.querySelector(sel);
  const app = $('#app');
  const STORE = 'c2-lernstand';
  const TOKEN = 'c2-token';

  // ---------- Hilfen ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dstr(new Date());
  const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
  const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
  const weekday = (s) => (parseD(s).getDay() + 6) % 7; // 0 = Montag
  function isoWeek(s) {
    const d = parseD(s); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const w1 = new Date(d.getFullYear(), 0, 4);
    const n = 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
    return `${d.getFullYear()}-W${pad(n)}`;
  }
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const TAGE_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const fmtDate = (s) => { const d = parseD(s); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
  const norm = (s) => String(s || '').toLowerCase().replace(/[„“”"'‚‘’«»]/g, '').replace(/[.,!?;:()–—-]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const alleAufgaben = {};
  I.grammatik.forEach((t) => t.aufgaben.forEach((a) => { alleAufgaben[a.id] = { ...a, thema: t.id, themaTitel: t.titel }; }));
  const modulById = Object.fromEntries(I.module.map((m) => [m.id, m]));
  const alleKarten = {};
  I.module.forEach((m) => m.wortschatz.forEach((k) => { alleKarten[k.id] = { ...k, modul: m.id }; }));

  // ---------- Zustand ----------
  function neuerStand() {
    return {
      version: 1, geaendert: 0, profil: null,
      tage: {}, serie: { aktuell: 0, beste: 0, geprueftBis: null },
      jokerWochen: {}, karten: {}, eigeneKarten: {}, grammatik: {}, fehlerbuch: [], nachgeschlagen: [], tests: [], laufenderTest: null,
      module: {}, texte: [], rueckblicke: {}, feedbackGesehen: [], selbstbewertet: [], plan: {}, verlauf: [],
    };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(STORE)) || neuerStand(); } catch { S = neuerStand(); }
  S = Object.assign(neuerStand(), S);

  let saveTimer = null;
  function save(sofort) {
    S.geaendert = Date.now();
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { console.warn(e); }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(sync.push, sofort ? 0 : 2500);
  }
  const P = () => S.profil;
  const streng = () => !!(S.profil && S.profil.streng);
  const tag = (d = today()) => (S.tage[d] = S.tage[d] || { sek: 0, pflicht: false, erfuellt: false, nachholMin: 0 });

  // ---------- Synchronisierung mit dem NAS ----------
  const sync = {
    status: 'aus', letzte: null,
    token() { try { return localStorage.getItem(TOKEN); } catch { return null; } },
    async req(method, url, body, headers = {}) {
      const t = sync.token();
      const res = await fetch(url, {
        method, body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
        headers: { ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...(t ? { Authorization: 'Bearer ' + t } : {}), ...headers },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { sync.status = 'abgemeldet'; }
      return { ok: res.ok, status: res.status, data };
    },
    async pull() {
      if (!sync.token()) return;
      try {
        const r = await sync.req('GET', '/api/lernstand');
        if (!r.ok) { if (r.status !== 401) sync.status = 'fehler'; return; }
        const srv = r.data.lernstand;
        if (srv && (srv.geaendert || 0) > (S.geaendert || 0)) {
          S = Object.assign(neuerStand(), srv);
          try { localStorage.setItem(STORE, JSON.stringify(S)); } catch {}
        }
        const f = await sync.req('GET', '/api/feedback');
        if (f.ok) uebernehmeFeedback(f.data.feedback || []);
        sync.status = 'ok'; sync.letzte = Date.now();
      } catch { sync.status = 'offline'; }
    },
    async push() {
      if (!sync.token()) return;
      try {
        const r = await sync.req('PUT', '/api/lernstand', { lernstand: S });
        if (r.status === 409 && r.data.lernstand) { S = Object.assign(neuerStand(), r.data.lernstand); localStorage.setItem(STORE, JSON.stringify(S)); render(); }
        sync.status = r.ok ? 'ok' : (r.status === 401 ? 'abgemeldet' : 'fehler');
        if (r.ok) sync.letzte = Date.now();
      } catch { sync.status = 'offline'; }
      renderSyncBadge();
    },
  };
  window.addEventListener('online', () => sync.push());

  function uebernehmeFeedback(list) {
    let neu = 0;
    list.forEach((fb) => {
      if (S.feedbackGesehen.includes(fb.id)) return;
      S.feedbackGesehen.push(fb.id);
      if (fb.art === 'test') { uebernehmeTestBewertung(fb); S.neuesFeedback = (S.neuesFeedback || []).concat([fb]); neu++; return; }
      (fb.fehler || []).forEach((f) => S.fehlerbuch.push({ id: uid(), art: 'frei', falsch: f.falsch, richtig: f.richtig, regel: f.regel, quelle: 'Korrektur', richtigInFolge: 0, faellig: today(), erledigt: false }));
      S.neuesFeedback = (S.neuesFeedback || []).concat([fb]);
      neu++;
    });
    if (neu) save();
  }

  // ---------- Lernzeit messen ----------
  let letzteAktion = Date.now();
  ['pointerdown', 'keydown', 'scroll', 'input'].forEach((e) => document.addEventListener(e, () => { letzteAktion = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (!S.profil || document.hidden || Date.now() - letzteAktion > 90000) return;
    const t = tag(); t.sek += 5;
    if (pruefeTag()) { render(); alertBox('Tagesziel erreicht. Gut gemacht.'); return; }
    if (t.sek % 60 === 0) { save(); renderTimer(); }
  }, 5000);

  // ---------- Tagesplan und Pflicht ----------
  const NEUE_KARTEN_PRO_TAG = 6, MAX_WDH = 20, GRAMMATIK_PRO_TAG = 5, FEHLER_PRO_TAG = 5;
  function zielMinuten(d = today()) { return (P() ? P().minuten : 30) + (tag(d).nachholMin || 0); }
  function istLerntag(d) { return P() && P().lerntage.includes(weekday(d)); }

  function faelligeKarten() {
    const d = today();
    return Object.entries(S.karten).filter(([, k]) => k.faellig && k.faellig <= d).map(([id]) => id);
  }
  function kartenInfo(id) { return alleKarten[id] || S.eigeneKarten[id]; }

  function planFuerHeute() {
    const d = today();
    if (S.plan.datum === d) return S.plan;
    // Neue Karten einführen
    const neue = Object.entries(S.karten).filter(([, k]) => !k.faellig && !k.eingefuehrt).map(([id]) => id).slice(0, NEUE_KARTEN_PRO_TAG);
    neue.forEach((id) => { S.karten[id].faellig = d; S.karten[id].eingefuehrt = d; });
    // Grammatik: zuerst nie geübte, dann schwache Aufgaben, Themen gemischt
    const stat = (id) => S.grammatik[id] || { r: 0, f: 0 };
    const offen = Object.keys(alleAufgaben).filter((id) => !S.fehlerbuch.some((f) => !f.erledigt && f.aufgabeId === id));
    const sortiert = shuffle(offen).sort((a, b) => {
      const sa = stat(a), sb = stat(b);
      const na = sa.r + sa.f === 0 ? -1 : sa.r / (sa.r + sa.f), nb = sb.r + sb.f === 0 ? -1 : sb.r / (sb.r + sb.f);
      return na - nb;
    });
    const gewaehlt = []; const themen = new Set();
    for (const id of sortiert) { if (gewaehlt.length >= GRAMMATIK_PRO_TAG) break; if (!themen.has(alleAufgaben[id].thema)) { gewaehlt.push(id); themen.add(alleAufgaben[id].thema); } }
    for (const id of sortiert) { if (gewaehlt.length >= GRAMMATIK_PRO_TAG) break; if (!gewaehlt.includes(id)) gewaehlt.push(id); }
    S.plan = { datum: d, grammatik: gewaehlt, grammatikErledigt: [], kartenErledigt: [] };
    save();
    return S.plan;
  }
  function pflichtStand() {
    const plan = planFuerHeute();
    const karten = faelligeKarten().slice(0, MAX_WDH);
    const fehler = S.fehlerbuch.filter((f) => !f.erledigt && f.faellig <= today()).slice(0, FEHLER_PRO_TAG);
    const gramOffen = plan.grammatik.filter((id) => !plan.grammatikErledigt.includes(id));
    return { karten, fehler, gramOffen, plan, fertig: karten.length === 0 && fehler.length === 0 && gramOffen.length === 0 };
  }
  function pruefeTag() {
    const t = tag();
    const ps = pflichtStand();
    const vorher = t.erfuellt;
    t.pflicht = ps.fertig;
    t.erfuellt = ps.fertig && t.sek >= zielMinuten() * 60;
    if (t.erfuellt && !vorher) { verlauf('Tagesziel erreicht'); save(true); return true; }
    return false;
  }

  // Vergangene Tage auswerten: Serie, Joker, Nachholpflicht.
  function werteVergangeneTageAus() {
    if (!P()) return;
    const d = today();
    let von = S.serie.geprueftBis ? addDays(S.serie.geprueftBis, 1) : P().start;
    const bis = addDays(d, -1);
    let geaendert = false;
    while (von <= bis) {
      const t = S.tage[von];
      if (t && t.erfuellt) { S.serie.aktuell++; }
      else if (istLerntag(von)) {
        const w = isoWeek(von);
        if (!S.jokerWochen[w]) { S.jokerWochen[w] = von; tag(von).joker = true; verlauf(`Joker eingesetzt für ${fmtDate(von)}`); }
        else {
          if (S.serie.aktuell > 0) verlauf(`Serie von ${S.serie.aktuell} Tagen gerissen (${fmtDate(von)})`);
          S.serie.aktuell = 0;
          if (von === bis && streng()) { tag(d).nachholMin = Math.min(20, (tag(d).nachholMin || 0) + 10); }
          tag(von).verpasst = true;
        }
      }
      S.serie.beste = Math.max(S.serie.beste, S.serie.aktuell);
      S.serie.geprueftBis = von; von = addDays(von, 1); geaendert = true;
    }
    if (geaendert) save();
  }
  const serieHeute = () => S.serie.aktuell + (tag().erfuellt ? 1 : 0);
  function verlauf(text) { S.verlauf.push({ zeit: Date.now(), text }); if (S.verlauf.length > 300) S.verlauf.shift(); }

  // Wochenrückblick: Für die vergangene Woche Pflicht, bevor es weitergeht.
  function rueckblickFaellig() {
    if (!P()) return null;
    const vorwoche = isoWeek(addDays(today(), -7));
    if (S.rueckblicke[vorwoche]) return null;
    const startWoche = isoWeek(P().start);
    if (vorwoche < startWoche) return null;
    return vorwoche;
  }

  // ---------- Coach ----------
  function coach() {
    const p = P(); const t = tag(); const ps = pflichtStand(); const min = Math.floor(t.sek / 60);
    const name = esc(p.name);
    const lern = istLerntag(today());
    const gestern = S.tage[addDays(today(), -1)];
    const h = new Date().getHours();
    const msgs = [];
    if (S.neuesFeedback && S.neuesFeedback.length) msgs.push(`Du hast neue Korrekturen bekommen. Die Fehler stehen jetzt in deinem Fehlerbuch.`);
    if (p.start === today() && min < 2) {
      msgs.push(`Willkommen, ${name}. Dein Vertrag gilt ab heute. Beginne mit den Wortschatz-Karten – danach Grammatik und Fehlerbuch.`);
      return msgs;
    }
    if (streng()) {
      if (gestern && gestern.verpasst) msgs.push(`${name}, gestern hast du dein Tagesziel nicht erreicht und keinen Joker mehr gehabt. Heute holst du ${t.nachholMin} Minuten zusätzlich nach.`);
      else if (gestern && gestern.joker) msgs.push(`Gestern hast du deinen Joker für diese Woche verbraucht. Ab jetzt zählt jeder Lerntag.`);
      if (t.erfuellt) msgs.push(`Tagesziel erreicht. ${serieHeute()} ${serieHeute() === 1 ? 'Tag' : 'Tage'} in Folge. So wird C2 erreichbar.`);
      else if (!lern) msgs.push(`Heute ist kein fester Lerntag. Wer trotzdem lernt, baut Vorsprung auf.`);
      else if (min === 0 && h >= 12) msgs.push(`Es ist ${h} Uhr und du hast heute noch nicht gelernt. Du hast versprochen: „${esc(p.versprechen || 'Ich lerne jeden Lerntag.')}“`);
      else if (!ps.fertig) msgs.push(`Erst die Pflicht, dann die Kür. Noch offen: ${ps.karten.length} Karten, ${ps.gramOffen.length} Grammatik, ${ps.fehler.length} Fehlerbuch.`);
      else msgs.push(`Pflicht erledigt. Noch ${Math.max(0, zielMinuten() - min)} Minuten bis zum Tagesziel – nimm dir das Themenmodul vor.`);
    } else {
      if (t.erfuellt) msgs.push(`Super, Tagesziel geschafft! Serie: ${serieHeute()} Tage.`);
      else if (!ps.fertig) msgs.push(`Schön, dass du da bist. Fang mit den Karten an, das dauert nur ein paar Minuten.`);
      else msgs.push(`Die Pflicht ist erledigt. Lust auf das Themenmodul?`);
    }
    return msgs;
  }

  // ---------- Navigation ----------
  const NAV = [
    ['heute', 'Heute'], ['modul', 'Thema'], ['grammatik', 'Grammatik'], ['fehlerbuch', 'Fehlerbuch'], ['tests', 'Tests'], ['status', 'Lernstand'], ['vertrag', 'Vertrag'],
  ];
  function route() { return (location.hash || '#heute').slice(1).split('/'); }
  window.addEventListener('hashchange', render);

  function shell(inner, aktiv) {
    const t = tag(); const min = Math.floor(t.sek / 60);
    return `
      <header class="top">
        <div class="brand">C2 <span>Lernapp</span></div>
        <div class="topinfo">
          <span class="pill ${t.erfuellt ? 'ok' : ''}" id="timer">${min} / ${zielMinuten()} Min</span>
          <span class="pill flame" title="Lernserie">${serieHeute()} ${serieHeute() === 1 ? 'Tag' : 'Tage'}</span>
          <button type="button" class="btn small wbbtn" id="wbopen">Nachschlagen</button>
          <span class="sync" id="sync"></span>
        </div>
      </header>
      <main class="main">${inner}</main>
      <nav class="nav">${NAV.map(([id, l]) => `<a href="#${id}" class="${aktiv === id ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  }
  function renderTimer() {
    const el = $('#timer'); if (!el) return;
    const t = tag(); el.textContent = `${Math.floor(t.sek / 60)} / ${zielMinuten()} Min`; el.classList.toggle('ok', t.erfuellt);
  }
  function renderSyncBadge() {
    const el = $('#sync'); if (!el) return;
    const map = { ok: ['gesichert', 'ok'], offline: ['offline', 'warn'], fehler: ['Fehler beim Sichern', 'warn'], abgemeldet: ['abgemeldet', 'warn'], aus: ['nur lokal', ''] };
    const [txt, cls] = map[sync.status] || map.aus;
    el.textContent = txt; el.className = 'sync ' + cls;
    if (sync.status === 'abgemeldet') { el.innerHTML = `<a href="#login">neu anmelden</a>`; }
  }

  // ---------- Ansichten ----------
  async function viewEinrichtung() {
    app.innerHTML = `
      <div class="center">
        <div class="card narrow">
          <p class="eyebrow">Erster Start</p>
          <h1>App einrichten</h1>
          <p class="muted">Lege die zwei Zugänge fest. Das geht nur ein einziges Mal; danach ist diese Seite gesperrt. Notiere dir die Passwörter.</p>
          <form id="ef" class="stack">
            <label class="fld"><span>Benutzername der Schülerin</span><input id="es" value="tasha" autocapitalize="none" required></label>
            <label class="fld"><span>Passwort der Schülerin (mind. 8 Zeichen)</span><input id="esp" type="password" autocomplete="new-password" minlength="8" required></label>
            <label class="fld"><span>Benutzername Lehrer</span><input id="el" value="lehrer" autocapitalize="none" required></label>
            <label class="fld"><span>Passwort Lehrer (mind. 8 Zeichen, anders als das der Schülerin)</span><input id="elp" type="password" autocomplete="new-password" minlength="8" required></label>
            <p class="err" id="ee" hidden></p>
            <button class="btn primary big">Einrichten</button>
          </form>
        </div>
      </div>`;
    $('#ef').onsubmit = async (e) => {
      e.preventDefault(); const er = $('#ee'); er.hidden = true;
      const r = await fetch('/api/einrichtung', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schuelerName: $('#es').value, schuelerPasswort: $('#esp').value, lehrerName: $('#el').value, lehrerPasswort: $('#elp').value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { er.textContent = d.fehler || 'Einrichtung fehlgeschlagen.'; er.hidden = false; return; }
      alertBox('Eingerichtet. Melde dich jetzt an.'); viewLogin(true);
    };
  }
  function viewLogin(nachEinrichtung) {
    if (!nachEinrichtung) {
      fetch('/api/einrichtung').then((r) => r.json()).then((d) => { if (d.offen) viewEinrichtung(); }).catch(() => {});
    }
    app.innerHTML = `
      <div class="center">
        <div class="card narrow">
          <h1>Willkommen</h1>
          <p class="muted">Melde dich mit den Zugangsdaten an, die du bekommen hast. Dein Lernstand wird dann sicher auf dem Server gespeichert.</p>
          <form id="lf" class="stack">
            <label class="fld"><span>Benutzername</span><input id="lu" autocomplete="username" autocapitalize="none" required></label>
            <label class="fld"><span>Passwort</span><input id="lp" type="password" autocomplete="current-password" required></label>
            <p class="err" id="le" hidden></p>
            <button class="btn primary big">Anmelden</button>
          </form>
          <button class="link" id="lo">Ohne Anmeldung ausprobieren (nichts wird gesichert)</button>
        </div>
      </div>`;
    $('#lf').onsubmit = async (e) => {
      e.preventDefault();
      const er = $('#le'); er.hidden = true;
      try {
        const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ benutzer: $('#lu').value, passwort: $('#lp').value }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { er.textContent = d.fehler || 'Anmeldung fehlgeschlagen.'; er.hidden = false; return; }
        if (d.rolle === 'teacher') { er.textContent = 'Das ist das Lehrer-Konto. Bitte öffne /lehrer/.'; er.hidden = false; return; }
        localStorage.setItem(TOKEN, d.token);
        await sync.pull();
        location.hash = '#heute'; render();
      } catch { er.textContent = 'Der Server ist nicht erreichbar. Bist du online?'; er.hidden = false; }
    };
    $('#lo').onclick = () => { try { localStorage.setItem(TOKEN + '-lokal', '1'); } catch {} location.hash = '#heute'; render(); };
  }

  function viewVertragErstellen() {
    const p = P() || {};
    app.innerHTML = `
      <main class="main solo">
        <div class="card">
          <p class="eyebrow">Schritt 1 von 1</p>
          <h1>Dein Lernvertrag</h1>
          <p class="muted">Du legst selbst fest, wie du lernst. Die App hält dich an dein Wort. Sei realistisch: Ein kleines Ziel, das du jeden Tag schaffst, bringt mehr als ein großes, das du nach zwei Wochen aufgibst.</p>
          <form id="vf" class="stack">
            <label class="fld"><span>Dein Vorname</span><input id="vname" required value="${esc(p.name || '')}"></label>
            <label class="fld"><span>Mein Ziel</span>
              <select id="vziel">
                <option value="pruefung" ${p.ziel === 'pruefung' ? 'selected' : ''}>Goethe-Zertifikat C2 bestehen</option>
                <option value="niveau" ${p.ziel === 'niveau' ? 'selected' : ''}>C2-Niveau erreichen (ohne Prüfung)</option>
              </select></label>
            <label class="fld"><span>Prüfungstermin (falls bekannt)</span><input id="vdatum" type="date" value="${esc(p.pruefung || '')}"></label>
            <label class="fld"><span>Minuten pro Lerntag</span>
              <select id="vmin">${[15, 20, 30, 45, 60, 90].map((m) => `<option ${Number(p.minuten || 30) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
            <fieldset class="fld"><legend>Meine festen Lerntage</legend>
              <div class="days">${TAGE.map((t, i) => `<label class="chk"><input type="checkbox" name="vtag" value="${i}" ${(p.lerntage || [0, 1, 2, 3, 4]).includes(i) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
            <label class="fld"><span>Uhrzeit, zu der ich lerne</span><input id="vzeit" type="time" value="${esc(p.uhrzeit || '19:00')}"></label>
            <label class="fld"><span>Mein Versprechen an mich selbst</span><input id="vvers" placeholder="z. B. Ich lerne jeden Abend, bevor ich mein Handy für anderes nutze." value="${esc(p.versprechen || '')}" required></label>
            <label class="fld"><span>Wenn ich mein Ziel nicht schaffe, dann …</span><input id="vkons" placeholder="z. B. kein Streaming, bis ich nachgeholt habe" value="${esc(p.konsequenz || '')}"></label>
            <label class="fld"><span>Meine Belohnung nach 30 Tagen Serie</span><input id="vbel" placeholder="z. B. Konzertkarte" value="${esc(p.belohnung || '')}"></label>
            <label class="chk wide"><input type="checkbox" id="vstreng" ${p.streng !== false ? 'checked' : ''}><span><b>Strenger Coach.</b> Die App sagt mir klar, wenn ich nachlasse, sperrt das Themenmodul bis zur erledigten Pflicht und lässt mich verpasste Zeit nachholen.</span></label>
            <label class="fld"><span>Unterschrift: Tippe deinen Namen</span><input id="vsig" required value="${esc(p.unterschrift || '')}"></label>
            <button class="btn primary big">Vertrag abschließen</button>
          </form>
        </div>
      </main>`;
    $('#vf').onsubmit = (e) => {
      e.preventDefault();
      const lerntage = [...document.querySelectorAll('input[name=vtag]:checked')].map((x) => Number(x.value));
      if (!lerntage.length) { alertBox('Wähle mindestens einen Lerntag.'); return; }
      const neu = !S.profil;
      S.profil = {
        ...(S.profil || {}),
        name: $('#vname').value.trim(), ziel: $('#vziel').value, pruefung: $('#vdatum').value, minuten: Number($('#vmin').value),
        lerntage, uhrzeit: $('#vzeit').value, versprechen: $('#vvers').value.trim(), konsequenz: $('#vkons').value.trim(),
        belohnung: $('#vbel').value.trim(), streng: $('#vstreng').checked, unterschrift: $('#vsig').value.trim(),
        start: (S.profil && S.profil.start) || today(), vertragDatum: today(),
      };
      verlauf(neu ? 'Lernvertrag abgeschlossen' : `Lernvertrag geändert (${S.profil.minuten} Min, ${S.profil.lerntage.length} Lerntage)`);
      if (neu) starteModul(I.module[0].id);
      S.serie.geprueftBis = addDays(today(), -1);
      save(true);
      location.hash = '#heute'; render();
    };
  }
  function alertBox(msg) {
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d);
    setTimeout(() => d.remove(), 3500);
  }

  function starteModul(id) {
    const m = modulById[id];
    if (!S.module[id]) {
      S.module[id] = { start: today(), lesen: { antworten: {}, bewertung: {}, rf: {} }, stil: {}, hoeren: { text: '' }, sprechen: {}, schreiben: { text: '' } };
      m.wortschatz.forEach((k) => { if (!S.karten[k.id]) S.karten[k.id] = { ef: 2.5, intervall: 0, wdh: 0, faellig: null }; });
      verlauf(`Themenmodul gestartet: ${m.titel}`);
    }
  }

  function viewRueckblick(woche) {
    app.innerHTML = shell(`
      <div class="card">
        <p class="eyebrow">Wochenrückblick ${esc(woche.replace('-W', ', Woche '))}</p>
        <h1>Bevor die neue Woche startet</h1>
        <p class="muted">Drei Fragen, ehrlich beantwortet. Das ist der Teil, der deine Selbstdisziplin wirklich wachsen lässt.</p>
        ${wochenZahlen(woche)}
        <form id="rf" class="stack">
          <label class="fld"><span>Was lief diese Woche gut?</span><textarea id="r1" rows="3" required></textarea></label>
          <label class="fld"><span>Was lief schlecht, und warum?</span><textarea id="r2" rows="3" required></textarea></label>
          <label class="fld"><span>Was mache ich nächste Woche konkret anders?</span><textarea id="r3" rows="3" required></textarea></label>
          <button class="btn primary big">Rückblick speichern</button>
        </form>
      </div>`, 'heute');
    $('#rf').onsubmit = (e) => {
      e.preventDefault();
      const vals = ['#r1', '#r2', '#r3'].map((s) => $(s).value.trim());
      if (streng() && vals.some((v) => words(v) < 5)) { alertBox('Mindestens fünf Wörter pro Antwort. Auf Deutsch, bitte.'); return; }
      S.rueckblicke[woche] = { gut: vals[0], schlecht: vals[1], anders: vals[2], zeit: Date.now() };
      verlauf(`Wochenrückblick ${woche} geschrieben`);
      save(true); render();
    };
  }
  function wochenZahlen(woche) {
    const tage = Object.entries(S.tage).filter(([d]) => isoWeek(d) === woche);
    const min = Math.round(tage.reduce((s, [, t]) => s + t.sek, 0) / 60);
    const erf = tage.filter(([, t]) => t.erfuellt).length;
    return `<div class="stats3"><div><b>${min}</b><span>Minuten gelernt</span></div><div><b>${erf}</b><span>Tagesziele erreicht</span></div><div><b>${P().lerntage.length}</b><span>geplante Lerntage</span></div></div>`;
  }

  function viewHeute() {
    const rb = rueckblickFaellig();
    if (rb) return viewRueckblick(rb);
    const ps = pflichtStand(); const t = tag(); const min = Math.floor(t.sek / 60); const ziel = zielMinuten();
    const pct = Math.min(100, Math.round((t.sek / 60 / ziel) * 100));
    const coachMsgs = coach();
    const mid = I.module[0].id; const mst = S.module[mid];
    const tageBis = P().pruefung ? diffDays(today(), P().pruefung) : null;
    const fb = S.neuesFeedback || [];
    const sonntag = weekday(today()) === 6 && !S.rueckblicke[isoWeek(today())];
    app.innerHTML = shell(`
      <section class="hero">
        <p class="eyebrow">${TAGE_LANG[weekday(today())]}, ${fmtDate(today())}${istLerntag(today()) ? ' · Lerntag' : ''}</p>
        <h1>${t.erfuellt ? 'Tagesziel erreicht.' : `Heute: ${ziel} Minuten`}</h1>
        <div class="coach">${coachMsgs.map((m) => `<p>${m}</p>`).join('')}</div>
        <div class="bar"><div style="width:${pct}%"></div></div>
        <p class="muted small">${min} von ${ziel} Minuten${t.nachholMin ? ` (inkl. ${t.nachholMin} Min Nachholen)` : ''} · Gezählt wird nur aktive Zeit in der App.</p>
      </section>

      <h2 class="sec">Pflicht</h2>
      <div class="tasks">
        ${taskCard('#karten', 'Wortschatz-Karten', ps.karten.length ? `${ps.karten.length} fällig` : 'erledigt', !ps.karten.length)}
        ${taskCard('#training', 'Grammatik', ps.gramOffen.length ? `${ps.gramOffen.length} von ${ps.plan.grammatik.length} offen` : 'erledigt', !ps.gramOffen.length)}
        ${taskCard('#fehlerwdh', 'Fehlerbuch', ps.fehler.length ? `${ps.fehler.length} fällig` : 'erledigt', !ps.fehler.length)}
      </div>

      <h2 class="sec">Kür ${!ps.fertig && streng() ? '<span class="lock">gesperrt bis zur Pflicht</span>' : ''}</h2>
      <div class="tasks">
        ${taskCard('#modul', I.module[0].titel, `${modulFortschritt(mid)} von 5 Schritten`, modulFortschritt(mid) === 5, !ps.fertig && streng())}
        ${taskCard('#grammatik', 'Freies Grammatiktraining', 'alle 6 Themen', false, !ps.fertig && streng())}
      </div>

      ${S.laufenderTest ? `<div class="card note"><h3>Ein Test läuft</h3><p>Die Zeit läuft weiter.</p><a class="btn primary" href="#test/${esc(S.laufenderTest.testId)}">Zum Test</a></div>` : ''}
      ${fb.length ? `<div class="card note"><h3>Neue Korrekturen</h3>${fb.map((f) => f.art === 'test' ? `<div class="fb"><p class="muted small">${fmtDate(dstr(new Date(f.zeit)))} · Test bewertet</p><p>${esc(f.kommentar || 'Dein Test wurde bewertet.')}</p><a href="#ergebnis/${esc(f.zu)}">Ergebnis ansehen</a></div>` : `<div class="fb"><p class="muted small">${fmtDate(dstr(new Date(f.zeit)))} · ${esc(f.art === 'aufnahme' ? 'Sprachaufnahme' : 'Text')}${f.note ? ' · Bewertung: ' + esc(f.note) : ''}</p><p>${esc(f.kommentar).replace(/\n/g, '<br>')}</p>${f.fehler.length ? `<p class="small">${f.fehler.length === 1 ? 'Ein Fehler wurde' : f.fehler.length + ' Fehler wurden'} in dein Fehlerbuch übernommen.</p>` : ''}</div>`).join('')}<button class="btn" id="fbok">Gelesen</button></div>` : ''}
      ${sonntag ? `<div class="card note"><h3>Sonntag: Zeit für deinen Wochenrückblick</h3><p>Du kannst ihn heute schreiben oder spätestens morgen, bevor die neue Woche startet.</p><button class="btn" id="rbjetzt">Jetzt schreiben</button></div>` : ''}
      ${tageBis !== null && tageBis >= 0 ? `<p class="countdown"><b>${tageBis}</b> Tage bis zur Prüfung</p>` : ''}
    `, 'heute');
    const fbok = $('#fbok'); if (fbok) fbok.onclick = () => { S.neuesFeedback = []; save(); render(); };
    const rbj = $('#rbjetzt'); if (rbj) rbj.onclick = () => viewRueckblick(isoWeek(today()));
    document.querySelectorAll('a.task.locked').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); alertBox('Erst die Pflicht, dann die Kür.'); }));
    void mst;
  }
  function taskCard(href, titel, sub, done, locked) {
    return `<a href="${href}" class="task ${done ? 'done' : ''} ${locked ? 'locked' : ''}"><span class="tick" aria-hidden="true">${done ? '✓' : ''}</span><span class="tt"><b>${esc(titel)}</b><span>${esc(sub)}</span></span><span class="go" aria-hidden="true">›</span></a>`;
  }

  // ----- Karten (verteilte Wiederholung, SM-2-Variante) -----
  function viewKarten() {
    const ps = pflichtStand();
    const id = ps.karten[0];
    if (!id) {
      app.innerHTML = shell(`<div class="card center-text"><h1>Keine Karten fällig</h1><p class="muted">Morgen kommen neue dazu. Eigene Karten kannst du im Themenmodul beim Hören anlegen.</p><a class="btn primary" href="#heute">Zurück zu Heute</a></div>`, 'heute');
      return;
    }
    const k = kartenInfo(id);
    const st = S.karten[id];
    app.innerHTML = shell(`
      <p class="eyebrow">Wortschatz · noch ${ps.karten.length} fällig${st.wdh === 0 ? ' · neu' : ''}</p>
      <div class="card flash">
        <p class="reg">${esc(k.register || 'eigene Karte')}</p>
        <h1 class="term">${esc(k.vorne)}</h1>
        <form id="kf" class="stack">
          <label class="fld"><span>Was bedeutet das? Erkläre es oder bilde einen eigenen Satz.</span><textarea id="ka" rows="2" ${streng() ? 'required' : ''}></textarea></label>
          <button class="btn primary">Auflösung zeigen</button>
        </form>
        <div id="kb" hidden>
          <p class="answer">${esc(k.hinten)}</p>
          ${k.beispiel ? `<p class="example">„${esc(k.beispiel)}“</p>` : ''}
          <p class="muted small">Wie gut wusstest du es?</p>
          <div class="rate">
            <button class="btn" data-q="1">Nicht gewusst</button>
            <button class="btn" data-q="3">Mit Mühe</button>
            <button class="btn" data-q="4">Gewusst</button>
            <button class="btn" data-q="5">Sofort</button>
          </div>
        </div>
      </div>`, 'heute');
    $('#kf').onsubmit = (e) => {
      e.preventDefault();
      if (streng() && words($('#ka').value) < 2) { alertBox('Schreib mindestens zwei Wörter. Aktiv erinnern wirkt, raten nicht.'); return; }
      $('#kf').hidden = true; $('#kb').hidden = false;
    };
    $('#kb').querySelectorAll('button').forEach((b) => b.onclick = () => { bewerteKarte(id, Number(b.dataset.q)); render(); });
  }
  function bewerteKarte(id, q) {
    const k = S.karten[id];
    if (q < 3) { k.intervall = 0; k.faellig = today(); k.wdh = 0; k.fehler = (k.fehler || 0) + 1;
      // ans Ende der heutigen Warteschlange
      const tmp = S.karten[id]; delete S.karten[id]; S.karten[id] = tmp;
    } else {
      k.wdh += 1;
      k.intervall = k.wdh === 1 ? 1 : k.wdh === 2 ? 3 : Math.round(k.intervall * k.ef);
      k.ef = Math.max(1.3, k.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      k.faellig = addDays(today(), k.intervall);
    }
    k.zuletzt = today();
    pruefeTag(); save();
  }

  // ----- Aufgaben (Grammatik und Fehlerbuch) -----
  function aufgabeHTML(a) {
    if (a.typ === 'wahl') {
      return `<p class="q">${esc(a.satz)}</p><div class="opts">${a.optionen.map((o, i) => `<button type="button" class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
    }
    if (a.typ === 'luecke') {
      return `<p class="q">${esc(a.satz).replace('___', '<span class="gap">…</span>')}</p><label class="fld"><span>Deine Antwort für die Lücke</span><input id="ain" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button class="btn primary">Prüfen</button>`;
    }
    return `<p class="q">${esc(a.satz)}</p><p class="vorgabe">Verwende: <b>${esc(a.vorgabe)}</b></p><label class="fld"><span>Dein umformulierter Satz</span><textarea id="ain" rows="2" spellcheck="false"></textarea></label><button class="btn primary">Prüfen</button>`;
  }
  // Bindet eine Aufgabe an das Formular; ruft fertig(ergebnis) mit 'richtig' | 'falsch' | 'selbst' auf.
  function bindeAufgabe(a, form, fertig) {
    const out = document.createElement('div'); out.className = 'result'; form.after(out);
    const zeige = (ok, extra = '') => {
      out.innerHTML = `<p class="verdict ${ok ? 'ok' : 'bad'}">${ok ? 'Richtig.' : 'Nicht richtig.'}</p>${extra}<p class="expl">${esc(a.erklaerung)}</p>`;
    };
    if (a.typ === 'wahl') {
      form.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
        const i = Number(b.dataset.i); const ok = i === a.richtig;
        form.querySelectorAll('.opt').forEach((x, j) => { x.disabled = true; if (j === a.richtig) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
        zeige(ok); weiterKnopf(out, () => fertig(ok ? 'richtig' : 'falsch', a.optionen[i]));
      });
      return;
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      const val = $('#ain', form).value.trim();
      if (!val) { alertBox('Erst antworten, dann prüfen.'); return; }
      form.querySelector('button').disabled = true; $('#ain', form).readOnly = true;
      const liste = a.typ === 'luecke' ? a.antworten : a.loesungen;
      const ok = liste.some((l) => norm(l) === norm(val));
      if (ok) { zeige(true, a.typ === 'umform' ? `<p class="muster">Musterlösung: ${esc(a.loesungen[0])}</p>` : ''); weiterKnopf(out, () => fertig('richtig', val)); return; }
      if (a.typ === 'luecke') { zeige(false, `<p class="muster">Richtig wäre: <b>${esc(liste.join(' / '))}</b></p>`); weiterKnopf(out, () => fertig('falsch', val)); return; }
      out.innerHTML = `<p class="verdict maybe">Nicht identisch mit der Musterlösung.</p><p class="muster">Musterlösung: ${esc(a.loesungen.join(' — oder — '))}</p><p class="expl">${esc(a.erklaerung)}</p>
        <p class="small muted">Vergleiche ehrlich. Wenn du „gleichwertig“ wählst, sieht dein Lehrer deine Antwort und prüft sie.</p>
        <div class="rate"><button class="btn" data-r="falsch">Meine Lösung war falsch</button><button class="btn" data-r="selbst">Meine Lösung ist gleichwertig</button></div>`;
      out.querySelectorAll('button').forEach((b) => b.onclick = () => fertig(b.dataset.r, val));
    };
  }
  function weiterKnopf(out, fn) {
    const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = 'Weiter'; b.onclick = fn; out.appendChild(b); b.focus();
  }
  function zaehleAufgabe(a, ergebnis, antwort) {
    const g = S.grammatik[a.id] = S.grammatik[a.id] || { r: 0, f: 0 };
    if (ergebnis === 'falsch') {
      g.f++;
      if (!S.fehlerbuch.some((f) => !f.erledigt && f.aufgabeId === a.id)) {
        S.fehlerbuch.push({ id: uid(), art: 'aufgabe', aufgabeId: a.id, falsch: antwort, quelle: a.themaTitel, richtigInFolge: 0, faellig: addDays(today(), 1), erledigt: false });
      }
    } else g.r++;
    if (ergebnis === 'selbst') S.selbstbewertet.push({ aufgabeId: a.id, antwort, datum: today() });
    g.zuletzt = today();
  }

  function viewTraining() {
    const ps = pflichtStand();
    const id = ps.gramOffen[0];
    if (!id) {
      app.innerHTML = shell(`<div class="card center-text"><h1>Grammatik für heute erledigt</h1><p class="muted">Fehler, die du gemacht hast, kommen morgen im Fehlerbuch wieder.</p><a class="btn primary" href="#heute">Zurück zu Heute</a></div>`, 'heute');
      return;
    }
    const a = alleAufgaben[id];
    app.innerHTML = shell(`
      <p class="eyebrow">Grammatik · ${esc(a.themaTitel)} · Aufgabe ${ps.plan.grammatik.length - ps.gramOffen.length + 1} von ${ps.plan.grammatik.length}</p>
      <div class="card"><form id="af" class="stack">${aufgabeHTML(a)}</form></div>`, 'heute');
    bindeAufgabe(a, $('#af'), (erg, antwort) => {
      zaehleAufgabe(a, erg, antwort);
      S.plan.grammatikErledigt.push(id);
      pruefeTag(); save(); render();
    });
    const inp = $('#ain'); if (inp) inp.focus();
  }

  function viewFehlerWdh() {
    const ps = pflichtStand();
    const f = ps.fehler[0];
    if (!f) {
      app.innerHTML = shell(`<div class="card center-text"><h1>Fehlerbuch für heute erledigt</h1><a class="btn primary" href="#heute">Zurück zu Heute</a></div>`, 'heute');
      return;
    }
    const fertig = (ok, antwort) => {
      if (ok) { f.richtigInFolge++; f.faellig = addDays(today(), [1, 3, 7][Math.min(2, f.richtigInFolge - 1)]); if (f.richtigInFolge >= 3) { f.erledigt = true; verlauf('Fehler aus dem Fehlerbuch dreimal richtig: erledigt'); } }
      else { f.richtigInFolge = 0; f.faellig = addDays(today(), 1); f.letzteFalsch = antwort; }
      pruefeTag(); save(); render();
    };
    const kopf = `<p class="eyebrow">Fehlerbuch · noch ${ps.fehler.length} fällig · ${f.richtigInFolge} von 3 richtig in Folge</p>`;
    if (f.art === 'aufgabe') {
      const a = alleAufgaben[f.aufgabeId];
      app.innerHTML = shell(`${kopf}<div class="card"><p class="muted small">Früher falsch beantwortet${f.falsch ? `: „${esc(f.falsch)}“` : ''}</p><form id="af" class="stack">${aufgabeHTML(a)}</form></div>`, 'fehlerbuch');
      bindeAufgabe(a, $('#af'), (erg, antwort) => { if (erg === 'selbst') S.selbstbewertet.push({ aufgabeId: a.id, antwort, datum: today() }); fertig(erg !== 'falsch', antwort); });
      return;
    }
    app.innerHTML = shell(`${kopf}
      <div class="card">
        <p class="muted small">Aus: ${esc(f.quelle)}</p>
        <p class="q">So stand es in deinem Text: <span class="strike">${esc(f.falsch)}</span></p>
        ${f.regel ? `<p class="expl">${esc(f.regel)}</p>` : ''}
        <form id="ff" class="stack"><label class="fld"><span>Schreib die richtige Version</span><textarea id="fin" rows="2"></textarea></label><button class="btn primary">Prüfen</button></form>
        <div id="fo"></div>
      </div>`, 'fehlerbuch');
    $('#ff').onsubmit = (e) => {
      e.preventDefault();
      const v = $('#fin').value.trim(); if (!v) return;
      const ok = norm(v) === norm(f.richtig);
      $('#ff').querySelector('button').disabled = true;
      $('#fo').innerHTML = `<p class="verdict ${ok ? 'ok' : 'bad'}">${ok ? 'Richtig.' : 'Nicht ganz.'}</p><p class="muster">Korrektur: ${esc(f.richtig)}</p>`;
      if (ok) weiterKnopf($('#fo'), () => fertig(true, v));
      else {
        const box = document.createElement('div'); box.className = 'rate';
        box.innerHTML = `<button class="btn" data-r="0">Ich übe es weiter</button><button class="btn" data-r="1">Nur ein Tippfehler</button>`;
        $('#fo').appendChild(box);
        box.querySelectorAll('button').forEach((b) => b.onclick = () => fertig(b.dataset.r === '1', v));
      }
    };
  }

  function viewFehlerbuch() {
    const offen = S.fehlerbuch.filter((f) => !f.erledigt);
    const erledigt = S.fehlerbuch.filter((f) => f.erledigt).length;
    app.innerHTML = shell(`
      <h1>Fehlerbuch</h1>
      <p class="muted">Jeder Fehler kommt so lange wieder, bis du ihn dreimal hintereinander richtig machst. ${erledigt} Fehler hast du schon besiegt.</p>
      <div class="card">
        <h3>Eigenen Fehler eintragen</h3>
        <form id="ef" class="grid2">
          <label class="fld"><span>Falsch</span><input id="e1" required></label>
          <label class="fld"><span>Richtig</span><input id="e2" required></label>
          <label class="fld full"><span>Regel (optional)</span><input id="e3"></label>
          <button class="btn">Eintragen</button>
        </form>
      </div>
      <div class="list">${offen.length ? offen.map((f) => {
        const a = f.art === 'aufgabe' ? alleAufgaben[f.aufgabeId] : null;
        return `<div class="row"><div class="rmain"><b>${esc(a ? a.satz : f.falsch)}</b><span class="muted small">${esc(f.quelle)} · fällig ${f.faellig <= today() ? 'heute' : fmtDate(f.faellig)} · ${f.richtigInFolge}/3</span></div></div>`;
      }).join('') : '<p class="muted">Keine offenen Fehler. Das bleibt nicht lange so – und das ist gut so.</p>'}</div>`, 'fehlerbuch');
    $('#ef').onsubmit = (e) => {
      e.preventDefault();
      S.fehlerbuch.push({ id: uid(), art: 'frei', falsch: $('#e1').value.trim(), richtig: $('#e2').value.trim(), regel: $('#e3').value.trim(), quelle: 'selbst eingetragen', richtigInFolge: 0, faellig: addDays(today(), 1), erledigt: false });
      save(); render();
    };
  }

  // ----- Grammatik frei -----
  function quote(id) {
    const t = I.grammatik.find((x) => x.id === id);
    let r = 0, f = 0; t.aufgaben.forEach((a) => { const g = S.grammatik[a.id]; if (g) { r += g.r; f += g.f; } });
    return { r, f, q: r + f ? Math.round((r / (r + f)) * 100) : null, geuebt: t.aufgaben.filter((a) => S.grammatik[a.id]).length, n: t.aufgaben.length };
  }
  function gesperrt() { return streng() && !pflichtStand().fertig; }
  function sperrHinweis() {
    app.innerHTML = shell(`<div class="card center-text"><h1>Erst die Pflicht, dann die Kür.</h1><p class="muted">Erledige zuerst Karten, Grammatik und Fehlerbuch für heute. Danach ist dieser Bereich offen.</p><a class="btn primary" href="#heute">Zur Pflicht</a></div>`, '');
  }
  function viewGrammatik(themaId) {
    if (gesperrt()) return sperrHinweis();
    if (!themaId) {
      app.innerHTML = shell(`<h1>Grammatik</h1><p class="muted">Die sechs Grammatikthemen aus dem Programm Treffpunkt C2.</p>
        <div class="tasks">${I.grammatik.map((t) => { const q = quote(t.id); return `<a href="#grammatik/${t.id}" class="task"><span class="tick">${q.q === null ? '' : q.q + '%'}</span><span class="tt"><b>${esc(t.titel)}</b><span>${esc(t.kurz)} · ${q.geuebt}/${q.n} geübt</span></span><span class="go">›</span></a>`; }).join('')}</div>`, 'grammatik');
      return;
    }
    const t = I.grammatik.find((x) => x.id === themaId);
    const a = shuffle(t.aufgaben)[0];
    app.innerHTML = shell(`<p class="eyebrow"><a href="#grammatik">Grammatik</a> · ${esc(t.titel)}</p><div class="card"><form id="af" class="stack">${aufgabeHTML({ ...a, themaTitel: t.titel })}</form></div>`, 'grammatik');
    bindeAufgabe(a, $('#af'), (erg, antwort) => { zaehleAufgabe({ ...a, themaTitel: t.titel }, erg, antwort); save(); render(); });
  }

  // ----- Themenmodul -----
  function modulFortschritt(id) {
    const m = S.module[id]; if (!m) return 0;
    return ['lesen', 'stil', 'hoeren', 'sprechen', 'schreiben'].filter((k) => m[k] && m[k].fertig).length;
  }
  function viewModul(schritt) {
    if (gesperrt()) return sperrHinweis();
    const m = I.module[0]; starteModul(m.id); const st = S.module[m.id];
    if (!schritt) {
      const abgabe = addDays(st.start, m.schreiben.tageBisAbgabe);
      const schritte = [
        ['lesen', 'Lesen', `„${m.lesen.titel}“ · 5 Fragen, 4 Aussagen`],
        ['stil', 'Stil', 'Hochsprache, Umgangssprache, Modewörter'],
        ['hoeren', 'Hören', `Hörjournal · mind. ${m.hoeren.minWoerter} Wörter + 5 eigene Karten`],
        ['sprechen', 'Sprechen', `Vortrag aufnehmen · mind. ${m.sprechen.minSekunden / 60} Minuten`],
        ['schreiben', 'Schreiben', `Erörterung ${m.schreiben.minWoerter}–${m.schreiben.maxWoerter} Wörter · Abgabe bis ${fmtDate(abgabe)}`],
      ];
      app.innerHTML = shell(`
        <p class="eyebrow">Themenmodul 1 von ${I.module.length + I.geplanteModule.length}</p>
        <h1>${esc(m.titel)}</h1>
        <p class="lead">${esc(m.einleitung)}</p>
        <div class="tasks">${schritte.map(([k, l, s]) => taskCard('#modul/' + k, l, s, st[k] && st[k].fertig)).join('')}</div>
        <p class="muted small">Die ${m.wortschatz.length} Wortschatzkarten dieses Moduls kommen nach und nach in deine täglichen Karten.</p>
        <h2 class="sec">Als Nächstes</h2>
        <p class="muted">${I.geplanteModule.map(esc).join(' · ')}</p>`, 'modul');
      return;
    }
    const back = `<p class="eyebrow"><a href="#modul">${esc(m.titel)}</a> · ${esc({ lesen: 'Lesen', stil: 'Stil', hoeren: 'Hören', sprechen: 'Sprechen', schreiben: 'Schreiben' }[schritt])}</p>`;
    if (schritt === 'lesen') return viewLesen(m, st, back);
    if (schritt === 'stil') return viewStil(m, st, back);
    if (schritt === 'hoeren') return viewHoeren(m, st, back);
    if (schritt === 'sprechen') return viewSprechen(m, st, back);
    if (schritt === 'schreiben') return viewSchreiben(m, st, back);
  }

  function viewLesen(m, st, back) {
    const L = m.lesen; const s = st.lesen;
    app.innerHTML = shell(`${back}
      <article class="card reading"><h1>${esc(L.titel)}</h1>${L.text.map((p) => `<p>${esc(p)}</p>`).join('')}</article>
      <h2 class="sec">Richtig oder falsch?</h2>
      <div class="card stack">${L.richtigFalsch.map((r) => {
        const a = s.rf[r.id];
        return `<div class="rf" data-id="${r.id}"><p>${esc(r.aussage)}</p>${a === undefined ? `<div class="rate"><button class="btn" data-v="1">richtig</button><button class="btn" data-v="0">falsch</button></div>` : `<p class="verdict ${a === r.richtig ? 'ok' : 'bad'}">${a === r.richtig ? 'Stimmt.' : 'Leider nein.'} <span class="expl">${esc(r.erklaerung)}</span></p>`}</div>`;
      }).join('')}</div>
      <h2 class="sec">Fragen zum Text</h2>
      <p class="muted small">Antworte in ganzen Sätzen und mit eigenen Worten (mindestens 12 Wörter). Erst dann siehst du die Musterlösung.</p>
      ${L.fragen.map((f, i) => {
        const ant = s.antworten[f.id]; const bew = s.bewertung[f.id];
        return `<div class="card stack" data-f="${f.id}"><p class="q">${i + 1}. ${esc(f.frage)}</p>
          ${ant ? `<p class="mine">${esc(ant)}</p><p class="muster">Musterlösung: ${esc(f.muster)}</p>${bew ? `<p class="small muted">Deine Einschätzung: ${esc(bew)}</p>` : `<div class="rate"><button class="btn" data-b="passt">Passt</button><button class="btn" data-b="teilweise">Teilweise</button><button class="btn" data-b="daneben">Daneben</button></div>`}`
          : `<textarea rows="3"></textarea><button class="btn primary">Antwort speichern</button>`}</div>`;
      }).join('')}
      ${s.fertig ? '<p class="verdict ok">Lesen ist erledigt.</p>' : ''}`, 'modul');
    app.querySelectorAll('.rf').forEach((el) => el.querySelectorAll('button').forEach((b) => b.onclick = () => { s.rf[el.dataset.id] = b.dataset.v === '1'; checkLesen(); }));
    app.querySelectorAll('[data-f]').forEach((el) => {
      const id = el.dataset.f; const ta = $('textarea', el);
      if (ta) $('button', el).onclick = () => { if (words(ta.value) < 12) { alertBox('Mindestens 12 Wörter. Ganze Sätze, eigene Worte.'); return; } s.antworten[id] = ta.value.trim(); checkLesen(); };
      el.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { s.bewertung[id] = b.dataset.b; checkLesen(); });
    });
    function checkLesen() {
      const alle = L.fragen.every((f) => s.bewertung[f.id]) && L.richtigFalsch.every((r) => s.rf[r.id] !== undefined);
      if (alle && !s.fertig) { s.fertig = true; verlauf(`${m.titel}: Lesen erledigt`); }
      save(); render();
    }
  }

  function viewStil(m, st, back) {
    const ST = m.stil; const s = st.stil; s.antw = s.antw || {};
    app.innerHTML = shell(`${back}<h1>Register erkennen</h1><p class="muted">${esc(ST.anleitung)}</p>
      <div class="stack">${ST.saetze.map((x, i) => {
        const a = s.antw[i];
        return `<div class="card" data-i="${i}"><p class="q">„${esc(x.s)}“</p>${a === undefined
          ? `<div class="rate">${ST.kategorien.map((k, j) => `<button class="btn" data-k="${j}">${esc(k)}</button>`).join('')}</div>`
          : `<p class="verdict ${a === x.k ? 'ok' : 'bad'}">${a === x.k ? 'Richtig' : 'Falsch'}: ${esc(ST.kategorien[x.k])}</p>`}</div>`;
      }).join('')}</div>${s.fertig ? '<p class="verdict ok">Stil ist erledigt.</p>' : ''}`, 'modul');
    app.querySelectorAll('[data-i]').forEach((el) => el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
      s.antw[el.dataset.i] = Number(b.dataset.k);
      if (ST.saetze.every((_, i) => s.antw[i] !== undefined) && !s.fertig) { s.fertig = true; verlauf(`${m.titel}: Stil erledigt`); }
      save(); render();
    }));
  }

  function viewHoeren(m, st, back) {
    const H = m.hoeren; const s = st.hoeren; s.karten = s.karten || [];
    app.innerHTML = shell(`${back}<h1>Hörjournal</h1><p>${esc(H.anleitung)}</p>
      <div class="links">${H.quellen.map((q) => `<a class="btn" href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)} ↗</a>`).join('')}</div>
      <div class="card stack">
        <label class="fld"><span>Titel des Beitrags und Sender</span><input id="ht" value="${esc(s.titel || '')}"></label>
        <label class="fld"><span>Deine Zusammenfassung aus dem Gedächtnis</span><textarea id="hx" rows="8">${esc(s.text || '')}</textarea></label>
        <p class="small muted"><span id="hw">${words(s.text)}</span> / ${H.minWoerter} Wörter</p>
      </div>
      <div class="card stack"><h3>Neue Ausdrücke (${s.karten.length} / 5)</h3>
        ${s.karten.map((id) => { const k = S.eigeneKarten[id]; return k ? `<p><b>${esc(k.vorne)}</b> – ${esc(k.hinten)}</p>` : ''; }).join('')}
        <form id="hk" class="grid2"><label class="fld"><span>Ausdruck</span><input id="hk1" required></label><label class="fld"><span>Bedeutung</span><input id="hk2" required></label><label class="fld full"><span>Satz aus dem Beitrag (optional)</span><input id="hk3"></label><button class="btn">Als Karte speichern</button></form>
      </div>
      ${s.fertig ? '<p class="verdict ok">Hören ist erledigt.</p>' : '<button class="btn primary big" id="hfertig">Hörjournal abschließen</button>'}`, 'modul');
    const hx = $('#hx');
    hx.oninput = () => { s.text = hx.value; $('#hw').textContent = words(hx.value); save(); };
    $('#ht').oninput = (e) => { s.titel = e.target.value; save(); };
    $('#hk').onsubmit = (e) => {
      e.preventDefault();
      const id = 'eig-' + uid();
      S.eigeneKarten[id] = { vorne: $('#hk1').value.trim(), hinten: $('#hk2').value.trim(), beispiel: $('#hk3').value.trim(), register: 'eigene Karte' };
      S.karten[id] = { ef: 2.5, intervall: 0, wdh: 0, faellig: addDays(today(), 1), eingefuehrt: today() };
      s.karten.push(id); save(); render();
    };
    const hf = $('#hfertig');
    if (hf) hf.onclick = () => {
      if (words(s.text) < H.minWoerter) { alertBox(`Noch ${H.minWoerter - words(s.text)} Wörter bis zum Minimum.`); return; }
      if (s.karten.length < 5) { alertBox(`Noch ${5 - s.karten.length} neue Ausdrücke als Karte speichern.`); return; }
      s.fertig = true; verlauf(`${m.titel}: Hörjournal erledigt`); save(true); render();
    };
  }

  // ----- Sprechen: Aufnahme -----
  let rec = null;
  function viewSprechen(m, st, back) {
    const SP = m.sprechen; const s = st.sprechen;
    app.innerHTML = shell(`${back}<h1>Sprechen</h1><div class="card"><p class="q">${esc(SP.aufgabe)}</p>
      <p class="muted small">Tipp: Notiere dir vorher drei Stichpunkte, aber lies nicht ab.</p>
      <div class="recbox"><button class="btn primary big" id="rb">Aufnahme starten</button><span class="rectime" id="rt">0:00</span></div>
      <p class="small muted" id="rs"></p></div>
      ${s.fertig ? `<p class="verdict ok">Sprechen ist erledigt. Deine Aufnahme wurde gespeichert${s.hochgeladen ? ' und an deinen Lehrer geschickt' : ''}.</p>` : ''}
      <h2 class="sec">Deine Aufnahmen</h2><div id="al" class="list"><p class="muted small">Wird geladen …</p></div>`, 'modul');
    ladeAufnahmen();
    $('#rb').onclick = async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { $('#rs').textContent = 'Dieses Gerät oder dieser Browser kann hier nicht aufnehmen. Öffne die App über https in Chrome.'; return; }
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { $('#rs').textContent = 'Kein Zugriff auf das Mikrofon. Erlaube es in den Browser-Einstellungen.'; return; }
      const typ = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const chunks = []; rec = new MediaRecorder(stream, typ ? { mimeType: typ } : {});
      const t0 = Date.now(); let iv;
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstart = () => { $('#rb').textContent = 'Aufnahme beenden'; $('#rb').classList.add('rec'); iv = setInterval(() => { const sec = Math.floor((Date.now() - t0) / 1000); $('#rt').textContent = `${Math.floor(sec / 60)}:${pad(sec % 60)}`; letzteAktion = Date.now(); }, 500); };
      rec.onstop = async () => {
        clearInterval(iv); stream.getTracks().forEach((t) => t.stop());
        const sec = Math.round((Date.now() - t0) / 1000);
        const blob = new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] });
        $('#rb').textContent = 'Neue Aufnahme starten'; $('#rb').classList.remove('rec');
        if (sec < SP.minSekunden && streng()) { $('#rs').textContent = `Nur ${sec} Sekunden. Gefordert sind mindestens ${SP.minSekunden / 60} Minuten. Versuch es noch einmal.`; return; }
        $('#rs').textContent = 'Wird hochgeladen …';
        try {
          if (!sync.token()) throw new Error('lokal');
          const r = await sync.req('POST', `/api/aufnahmen?aufgabe=${encodeURIComponent(m.id + ':sprechen')}&titel=${encodeURIComponent(m.titel)}&sekunden=${sec}`, blob, { 'Content-Type': blob.type });
          if (!r.ok) throw new Error(r.data.fehler || 'Fehler');
          s.hochgeladen = true; $('#rs').textContent = `Gespeichert (${sec} Sekunden).`;
        } catch (e) { $('#rs').textContent = e.message === 'lokal' ? 'Ohne Anmeldung kann die Aufnahme nicht gespeichert werden.' : 'Hochladen fehlgeschlagen: ' + e.message + '. Prüfe die Internetverbindung.'; }
        if (sec >= SP.minSekunden || !streng()) { if (!s.fertig) verlauf(`${m.titel}: Sprechaufnahme (${sec} s)`); s.fertig = true; s.sekunden = sec; }
        save(true); setTimeout(render, 1200);
      };
      rec.start(1000);
    };
  }
  async function ladeAufnahmen() {
    const el = $('#al'); if (!el) return;
    if (!sync.token()) { el.innerHTML = '<p class="muted small">Aufnahmen werden nur mit Anmeldung gespeichert.</p>'; return; }
    try {
      const r = await sync.req('GET', '/api/aufnahmen');
      const list = (r.data.aufnahmen || []).slice().reverse();
      if (!list.length) { el.innerHTML = '<p class="muted small">Noch keine Aufnahmen. Hör dir die erste in einem Monat noch einmal an – du wirst den Unterschied hören.</p>'; return; }
      el.innerHTML = list.map((a) => `<div class="row"><div class="rmain"><b>${esc(a.titel)}</b><span class="muted small">${fmtDate(dstr(new Date(a.zeit)))} · ${Math.floor(a.sekunden / 60)}:${pad(a.sekunden % 60)}</span></div><button class="btn" data-a="${a.id}">Anhören</button></div>`).join('');
      el.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
        b.disabled = true;
        const res = await fetch('/api/aufnahmen/' + b.dataset.a, { headers: { Authorization: 'Bearer ' + sync.token() } });
        const url = URL.createObjectURL(await res.blob());
        const au = document.createElement('audio'); au.controls = true; au.src = url; b.replaceWith(au); au.play().catch(() => {});
      });
    } catch { el.innerHTML = '<p class="muted small">Aufnahmen sind nur online verfügbar.</p>'; }
  }

  function viewSchreiben(m, st, back) {
    const W = m.schreiben; const s = st.schreiben;
    const abgabe = addDays(st.start, W.tageBisAbgabe); const rest = diffDays(today(), abgabe);
    const abgegeben = S.texte.find((t) => t.modul === m.id);
    app.innerHTML = shell(`${back}<h1>Schreiben</h1>
      <div class="card"><p class="q">${esc(W.aufgabe)}</p>
      <p class="${rest < 0 && !abgegeben ? 'verdict bad' : 'muted small'}">${abgegeben ? `Abgegeben am ${fmtDate(dstr(new Date(abgegeben.abgegeben)))}` : rest < 0 ? `Abgabe überfällig seit ${-rest} ${-rest === 1 ? 'Tag' : 'Tagen'}.` : `Abgabe bis ${fmtDate(abgabe)} (noch ${rest} ${rest === 1 ? 'Tag' : 'Tage'})`}</p></div>
      <div class="card stack"><textarea id="sx" rows="18" ${abgegeben ? 'readonly' : ''} placeholder="Dein Text …">${esc(abgegeben ? abgegeben.text : s.text)}</textarea>
      <p class="small muted"><span id="sw">${words(abgegeben ? abgegeben.text : s.text)}</span> Wörter (${W.minWoerter}–${W.maxWoerter}) · Der Entwurf wird automatisch gespeichert.</p>
      ${abgegeben ? '' : '<button class="btn primary big" id="sab">Text abgeben</button>'}</div>
      ${abgegeben && abgegeben.feedback ? '' : ''}`, 'modul');
    const sx = $('#sx');
    if (!abgegeben) {
      sx.oninput = () => { s.text = sx.value; $('#sw').textContent = words(sx.value); save(); };
      $('#sab').onclick = () => {
        const n = words(s.text);
        if (n < W.minWoerter) { alertBox(`Noch ${W.minWoerter - n} Wörter bis zum Minimum.`); return; }
        if (n > W.maxWoerter) { alertBox(`${n - W.maxWoerter} Wörter zu viel. Kürzen gehört zum Schreiben.`); return; }
        S.texte.push({ id: uid(), modul: m.id, titel: m.titel + ': Erörterung', text: s.text, woerter: n, abgegeben: Date.now(), verspaetet: rest < 0 });
        s.fertig = true; verlauf(`${m.titel}: Text abgegeben (${n} Wörter)`); save(true); render();
      };
    }
  }

  // ----- Lernstand -----
  function viewStatus() {
    const tage = []; for (let i = 13; i >= 0; i--) tage.push(addDays(today(), -i));
    const maxMin = Math.max(P().minuten * 1.25, ...tage.map((d) => (S.tage[d] ? S.tage[d].sek / 60 : 0)));
    const gesamt = Math.round(Object.values(S.tage).reduce((s, t) => s + t.sek, 0) / 60);
    const kartenSitzen = Object.values(S.karten).filter((k) => k.intervall >= 7).length;
    const kartenGesamt = Object.keys(S.karten).length;
    const tageBis = P().pruefung ? diffDays(today(), P().pruefung) : null;
    app.innerHTML = shell(`<h1>Lernstand</h1>
      <div class="stats3">
        <div><b>${serieHeute()}</b><span>Tage Serie (Rekord ${Math.max(S.serie.beste, serieHeute())})</span></div>
        <div><b>${Math.floor(gesamt / 60)} h ${gesamt % 60} min</b><span>gesamt gelernt</span></div>
        <div><b>${tageBis !== null && tageBis >= 0 ? tageBis : '–'}</b><span>Tage bis zur Prüfung</span></div>
      </div>
      <div class="card"><h3>Die letzten 14 Tage</h3>
        <div class="chart" role="img" aria-label="Lernminuten der letzten 14 Tage">${tage.map((d) => {
          const t = S.tage[d]; const mn = t ? Math.round(t.sek / 60) : 0;
          const cls = t && t.erfuellt ? 'ok' : t && t.joker ? 'joker' : t && t.verpasst ? 'miss' : '';
          return `<div class="col"><div class="bw"><div class="barv ${cls}" style="height:${Math.max(2, (mn / maxMin) * 100)}%" title="${fmtDate(d)}: ${mn} Min"></div></div><span>${TAGE[weekday(d)]}</span></div>`;
        }).join('')}<div class="plotarea"><div class="goal" style="bottom:${(P().minuten / maxMin) * 100}%"><span>Ziel</span></div></div></div>
        <p class="legend small"><span class="lg ok"></span>Ziel erreicht <span class="lg joker"></span>Joker <span class="lg miss"></span>verpasst <span class="lg"></span>gelernt</p>
      </div>
      <div class="card"><h3>Grammatik</h3>${I.grammatik.map((t) => { const q = quote(t.id); return `<div class="meter"><span>${esc(t.titel)}</span><div class="mbar"><div style="width:${q.q || 0}%"></div></div><span class="num">${q.q === null ? '–' : q.q + ' %'}</span></div>`; }).join('')}</div>
      <div class="card"><h3>Wortschatz und Fehler</h3>
        <div class="meter"><span>Karten, die sitzen</span><div class="mbar"><div style="width:${kartenGesamt ? (kartenSitzen / kartenGesamt) * 100 : 0}%"></div></div><span class="num">${kartenSitzen}/${kartenGesamt}</span></div>
        <div class="meter"><span>Fehlerbuch erledigt</span><div class="mbar"><div style="width:${S.fehlerbuch.length ? (S.fehlerbuch.filter((f) => f.erledigt).length / S.fehlerbuch.length) * 100 : 0}%"></div></div><span class="num">${S.fehlerbuch.filter((f) => f.erledigt).length}/${S.fehlerbuch.length}</span></div>
        <div class="meter"><span>${esc(I.module[0].titel)}</span><div class="mbar"><div style="width:${modulFortschritt(I.module[0].id) * 20}%"></div></div><span class="num">${modulFortschritt(I.module[0].id)}/5</span></div>
      </div>
      <div class="card"><h3>Verlauf</h3><div class="list">${S.verlauf.slice(-12).reverse().map((v) => `<div class="row"><span class="muted small">${fmtDate(dstr(new Date(v.zeit)))}</span><span>${esc(v.text)}</span></div>`).join('') || '<p class="muted">Noch nichts.</p>'}</div></div>`, 'status');
  }

  // ----- Vertrag und Einstellungen -----
  function viewVertrag() {
    const p = P();
    app.innerHTML = shell(`<h1>Mein Lernvertrag</h1>
      <div class="card contract">
        <p>Ich, <b>${esc(p.name)}</b>, will ${p.ziel === 'pruefung' ? 'das <b>Goethe-Zertifikat C2</b> bestehen' : 'das <b>C2-Niveau</b> erreichen'}${p.pruefung ? ` – Prüfung am <b>${fmtDate(p.pruefung)}</b>` : ''}.</p>
        <p>Ich lerne an jedem <b>${p.lerntage.map((i) => TAGE_LANG[i]).join(', ')}</b> um <b>${esc(p.uhrzeit)} Uhr</b> mindestens <b>${p.minuten} Minuten</b>.</p>
        <p>Mein Versprechen: „${esc(p.versprechen)}“</p>
        ${p.konsequenz ? `<p>Wenn ich mein Ziel nicht schaffe: ${esc(p.konsequenz)}.</p>` : ''}
        ${p.belohnung ? `<p>Nach 30 Tagen Serie belohne ich mich mit: ${esc(p.belohnung)}.</p>` : ''}
        <p class="sig">${esc(p.unterschrift)}<span>unterschrieben am ${fmtDate(p.vertragDatum)}</span></p>
      </div>
      <div class="card stack"><h3>Erinnerungen im Kalender</h3>
        <p class="muted">Lade eine Kalenderdatei mit deinen Lernzeiten herunter und öffne sie. Dein Samsung-Kalender übernimmt die Termine und erinnert dich zuverlässig – auch wenn die App geschlossen ist.</p>
        <button class="btn primary" id="ics">Lernzeiten in den Kalender</button></div>
      <div class="card stack"><h3>Vertrag ändern</h3><p class="muted small">Änderungen werden im Verlauf festgehalten und sind für deinen Lehrer sichtbar.</p><button class="btn" id="vedit">Vertrag bearbeiten</button></div>
      <div class="card stack"><h3>Konto</h3><p class="muted small">${sync.token() ? 'Angemeldet. Dein Lernstand wird auf dem Server gesichert.' : 'Nicht angemeldet. Dein Lernstand liegt nur auf diesem Gerät.'}</p>
      ${sync.token() ? '<button class="btn" id="logout">Abmelden</button>' : '<a class="btn" href="#login">Anmelden</a>'}</div>`, 'vertrag');
    $('#ics').onclick = icsHerunterladen;
    $('#vedit').onclick = () => viewVertragErstellen();
    const lo = $('#logout'); if (lo) lo.onclick = () => { localStorage.removeItem(TOKEN); sync.status = 'aus'; render(); };
  }
  function icsHerunterladen() {
    const p = P(); const [hh, mm] = p.uhrzeit.split(':').map(Number);
    const days = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
    let start = today(); while (!p.lerntage.includes(weekday(start))) start = addDays(start, 1);
    const ds = start.replace(/-/g, '');
    const endMin = hh * 60 + mm + p.minuten;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//C2-Lernapp//DE', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', `UID:c2-lernzeit-${Date.now()}@c2-lernapp`, `DTSTAMP:${stamp}`,
      `DTSTART:${ds}T${pad(hh)}${pad(mm)}00`, `DTEND:${ds}T${pad(Math.floor(endMin / 60) % 24)}${pad(endMin % 60)}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${p.lerntage.map((i) => days[i]).join(',')}`,
      'SUMMARY:Deutsch C2 lernen', `DESCRIPTION:${p.minuten} Minuten. ${p.versprechen.replace(/[,;\\]/g, ' ')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Zeit für Deutsch C2', 'TRIGGER:-PT10M', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Jetzt anfangen', 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'c2-lernzeiten.ics'; document.body.appendChild(a); a.click(); a.remove();
    verlauf('Lernzeiten in den Kalender exportiert'); save();
  }



  // ---------- Tests mit Schweizer Noten ----------
  const T = window.TESTS || { liste: [], grammatikTest: {} };
  const rund1 = (x) => Math.round(x * 10) / 10;
  const chNote = (p, m) => (m > 0 ? rund1(1 + (5 * p) / m) : null);
  const halbe = (n) => Math.round(n * 2) / 2;
  const notenText = (n) => (n === null ? '–' : n.toFixed(1));
  function testDef(id, extra) {
    const fest = T.liste.find((t) => t.id === id);
    if (fest) return fest;
    const m = id.match(/^kt-gram-(.+)$/);
    if (!m) return null;
    const thema = I.grammatik.find((t) => t.id === m[1]); if (!thema) return null;
    const ueb = (extra || []).map((x) => alleAufgaben[x]).filter(Boolean);
    return { id, art: 'kapitel', niveau: 'C2', titel: 'Kapiteltest Grammatik: ' + thema.titel, minuten: 15,
      teile: [{ titel: thema.titel, anleitung: 'Löse alle Aufgaben. Es gibt keine Rückmeldung bis zur Abgabe.', aufgaben: [...(T.grammatikTest[thema.id] || []), ...ueb] }] };
  }
  function alleTests() {
    const g = I.grammatik.filter((t) => T.grammatikTest[t.id]).map((t) => ({ id: 'kt-gram-' + t.id, art: 'kapitel', niveau: 'C2', titel: 'Kapiteltest Grammatik: ' + t.titel, minuten: 15 }));
    return [...T.liste.filter((t) => t.art === 'kapitel'), ...g, ...T.liste.filter((t) => t.art === 'gesamt')];
  }
  const maxPunkte = (a) => (a.typ === 'umform' ? 2 : a.typ === 'schreiben' || a.typ === 'sprechen' ? a.punkte : 1);
  function testStarten(id) {
    const extra = id.startsWith('kt-gram-') ? shuffle(I.grammatik.find((t) => 'kt-gram-' + t.id === id).aufgaben).slice(0, 3).map((a) => a.id) : [];
    S.laufenderTest = { testId: id, start: Date.now(), antworten: {}, teil: 0, extra, rid: uid() };
    verlauf('Test gestartet: ' + testDef(id, extra).titel); save(true);
  }
  function testAuswerten() {
    const L = S.laufenderTest; const def = testDef(L.testId, L.extra);
    const items = [];
    def.teile.forEach((teil, ti) => teil.aufgaben.forEach((a) => {
      const ant = L.antworten[a.id]; const max = maxPunkte(a);
      const it = { id: a.id, teil: ti, typ: a.typ, frage: a.satz || a.aussage || a.aufgabe, vorgabe: a.vorgabe || '', antwort: ant, max, punkte: 0, status: 'auto', erklaerung: a.erklaerung || '', kriterien: a.kriterien || '' };
      if (a.typ === 'wahl') { it.loesung = a.optionen[a.richtig]; it.antwortText = ant === undefined ? '' : a.optionen[ant]; it.punkte = ant === a.richtig ? 1 : 0; }
      else if (a.typ === 'rf') { it.loesung = a.richtig ? 'richtig' : 'falsch'; it.antwortText = ant === undefined ? '' : (ant ? 'richtig' : 'falsch'); it.punkte = ant === a.richtig ? 1 : 0; }
      else if (a.typ === 'luecke') { it.loesung = a.antworten.join(' / '); it.antwortText = ant || ''; it.punkte = a.antworten.some((x) => norm(x) === norm(ant)) ? 1 : 0; }
      else if (a.typ === 'umform') {
        it.loesung = a.loesungen[0]; it.antwortText = ant || '';
        if (a.loesungen.some((x) => norm(x) === norm(ant))) it.punkte = 2;
        else if (ant && ant.trim()) it.status = 'offen';
      } else if (a.typ === 'schreiben') { it.antwortText = ant || ''; it.woerter = words(ant); if (it.woerter >= 30) it.status = 'offen'; }
      else if (a.typ === 'sprechen') { it.antwortText = ant ? `Aufnahme (${ant.sekunden} s)` : ''; it.aufnahmeId = ant && ant.id; if (ant && ant.id) it.status = 'offen'; }
      it.korrekt = it.status === 'auto' ? it.punkte === it.max : null;
      items.push(it);
    }));
    const res = { rid: L.rid, testId: def.id, titel: def.titel, niveau: def.niveau, art: def.art, datum: Date.now(), dauerSek: Math.round((Date.now() - L.start) / 1000), teile: def.teile.map((t) => t.titel), items };
    berechneTest(res);
    S.tests = (S.tests || []).concat([res]);
    S.laufenderTest = null;
    verlauf(`Test abgegeben: ${def.titel} – ${res.endgueltig ? 'Note ' + notenText(res.note) : 'Teile werden noch bewertet'}`);
    // Falsche Grammatik-Aufgaben aus der Übung ins Fehlerbuch
    items.filter((it) => it.status === 'auto' && !it.korrekt && alleAufgaben[it.id] && !S.fehlerbuch.some((f) => !f.erledigt && f.aufgabeId === it.id))
      .forEach((it) => S.fehlerbuch.push({ id: uid(), art: 'aufgabe', aufgabeId: it.id, falsch: it.antwortText, quelle: 'Test', richtigInFolge: 0, faellig: addDays(today(), 1), erledigt: false }));
    items.filter((it) => it.status === 'auto' && !it.korrekt && !alleAufgaben[it.id] && (it.typ === 'luecke' || it.typ === 'umform'))
      .forEach((it) => S.fehlerbuch.push({ id: uid(), art: 'frei', falsch: (it.frage || '').replace('___', '…') + (it.antwortText ? ` → „${it.antwortText}“` : ''), richtig: it.typ === 'luecke' ? it.loesung.split(' / ')[0] : it.loesung, regel: it.erklaerung, quelle: 'Test: ' + def.titel, richtigInFolge: 0, faellig: addDays(today(), 1), erledigt: false }));
    save(true);
    return res;
  }
  function berechneTest(res) {
    res.punkte = res.items.reduce((s, it) => s + (it.status === 'offen' ? 0 : it.punkte), 0);
    res.max = res.items.reduce((s, it) => s + it.max, 0);
    res.offen = res.items.filter((it) => it.status === 'offen').reduce((s, it) => s + it.max, 0);
    res.endgueltig = res.offen === 0;
    res.note = res.endgueltig ? chNote(res.punkte, res.max) : null;
    const autoMax = res.items.filter((it) => it.status === 'auto').reduce((s, it) => s + it.max, 0);
    const autoP = res.items.filter((it) => it.status === 'auto').reduce((s, it) => s + it.punkte, 0);
    res.noteAuto = chNote(autoP, autoMax);
  }
  function uebernehmeTestBewertung(fb) {
    const res = (S.tests || []).find((r) => r.rid === fb.zu); if (!res || !fb.bewertung) return;
    res.items.forEach((it) => { if (fb.bewertung[it.id] !== undefined) { it.punkte = Math.max(0, Math.min(it.max, Number(fb.bewertung[it.id]) || 0)); it.status = 'bewertet'; it.korrekt = it.punkte === it.max; } });
    res.kommentar = fb.kommentar; berechneTest(res);
    if (res.endgueltig) verlauf(`Test bewertet: ${res.titel} – Note ${notenText(res.note)}`);
  }
  function noteBadge(n) { return n === null ? '<span class="nb offen">offen</span>' : `<span class="nb ${n >= 4 ? 'gut' : 'ungen'}">${notenText(n)}</span>`; }

  function viewTests() {
    const liste = alleTests(); const res = (S.tests || []).slice().reverse();
    const best = (id) => { const r = res.filter((x) => x.testId === id && x.endgueltig); return r.length ? Math.max(...r.map((x) => x.note)) : null; };
    const zeile = (t) => `<a href="#test/${t.id}" class="task"><span class="tick">${best(t.id) === null ? '' : notenText(best(t.id))}</span><span class="tt"><b>${esc(t.titel)}</b><span>${t.niveau} · ${t.minuten} Minuten${best(t.id) !== null ? ' · beste Note ' + notenText(best(t.id)) : ''}</span></span><span class="go">›</span></a>`;
    app.innerHTML = shell(`<h1>Tests</h1>
      <p class="muted">Bewertet wird nach Schweizer Notensystem: Note = 1 + 5 × Punkte / Maximum. Ab 4.0 ist ein Test genügend – das entspricht 60 % der Punkte, wie bei den Goethe-Prüfungen. Während eines Tests ist das Wörterbuch gesperrt.</p>
      ${S.laufenderTest ? `<div class="card note"><h3>Ein Test läuft</h3><a class="btn primary" href="#test/${esc(S.laufenderTest.testId)}">Weiter</a></div>` : ''}
      <h2 class="sec">Kapiteltests</h2><div class="tasks">${liste.filter((t) => t.art === 'kapitel').map(zeile).join('')}</div>
      <h2 class="sec">Gesamttests (Probeprüfungen)</h2><div class="tasks">${liste.filter((t) => t.art === 'gesamt').map(zeile).join('')}</div>
      <h2 class="sec">Meine Ergebnisse</h2>
      <div class="card">${res.length ? `<div class="list">${res.map((r) => `<a class="row rowlink" href="#ergebnis/${r.rid}"><div class="rmain"><b>${esc(r.titel)}</b><span class="muted small">${fmtDate(dstr(new Date(r.datum)))} · ${r.punkte}${r.offen ? ' (+' + r.offen + ' offen)' : ''} / ${r.max} Punkte</span></div>${noteBadge(r.note)}</a>`).join('')}</div>` : '<p class="muted">Noch keine Tests geschrieben.</p>'}</div>`, 'tests');
  }

  let testTimer = null;
  function viewTest(id) {
    clearInterval(testTimer);
    const L = S.laufenderTest;
    if (L && L.testId !== id) { location.hash = '#test/' + L.testId; return; }
    const def = testDef(id, L && L.extra);
    if (!def) { location.hash = '#tests'; return; }
    if (!L) {
      const n = def.teile.reduce((s, t) => s + t.aufgaben.length, 0) || '';
      app.innerHTML = shell(`<p class="eyebrow"><a href="#tests">Tests</a></p><h1>${esc(def.titel)}</h1>
        <div class="card stack"><p><b>${def.minuten} Minuten</b> · ${def.teile.length} ${def.teile.length === 1 ? 'Teil' : 'Teile'}${n ? ' · ' + n + ' Aufgaben' : ''}</p>
        <ul class="rules"><li>Die Zeit läuft ab dem Start, auch wenn du die App schliesst.</li><li>Das Wörterbuch ist während des Tests gesperrt.</li><li>Du bekommst erst nach der Abgabe Rückmeldung.</li><li>Schreib- und Sprechteile bewertet dein Lehrer; dann steht die Endnote fest.</li><li>Ist die Zeit um, wird automatisch abgegeben.</li></ul>
        <div><button class="btn primary big" id="tstart">Test starten</button></div></div>`, 'tests');
      $('#tstart').onclick = () => { testStarten(id); render(); };
      return;
    }
    const teil = def.teile[L.teil]; const ende = L.start + def.minuten * 60000;
    const offenZahl = def.teile.reduce((s, t) => s + t.aufgaben.filter((a) => L.antworten[a.id] === undefined || L.antworten[a.id] === '').length, 0);
    app.innerHTML = shell(`
      <div class="testbar"><b>${esc(def.titel)}</b><span class="countdown2" id="tcd"></span></div>
      <div class="teiltabs">${def.teile.map((t, i) => `<button type="button" class="tab ${i === L.teil ? 'on' : ''}" data-t="${i}">${i + 1}. ${esc(t.titel)}</button>`).join('')}</div>
      <div class="card stack"><h2>${esc(teil.titel)}</h2><p class="muted">${esc(teil.anleitung || '')}</p>
        ${teil.text ? `<article class="reading">${teil.text.map((p) => `<p>${esc(p)}</p>`).join('')}</article>` : ''}
      </div>
      ${teil.aufgaben.map((a, i) => `<div class="card stack titem" data-id="${a.id}"><p class="small muted">Aufgabe ${i + 1} · ${maxPunkte(a)} ${maxPunkte(a) === 1 ? 'Punkt' : 'Punkte'}</p>${testFeld(a, L.antworten[a.id])}</div>`).join('')}
      <div class="testnav">
        ${L.teil > 0 ? '<button class="btn" id="tprev">Zurück</button>' : '<span></span>'}
        ${L.teil < def.teile.length - 1 ? '<button class="btn primary" id="tnext">Nächster Teil</button>' : '<button class="btn primary" id="tab">Test abgeben</button>'}
      </div>
      <div id="tconfirm" class="card note" hidden><p><b>Wirklich abgeben?</b> ${offenZahl ? `${offenZahl} ${offenZahl === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} noch unbeantwortet.` : 'Alle Aufgaben sind beantwortet.'}</p><div class="rate"><button class="btn" id="tno">Weiter bearbeiten</button><button class="btn primary" id="tyes">Ja, abgeben</button></div></div>`, 'tests');
    const tick = () => {
      const rest = Math.max(0, Math.round((ende - Date.now()) / 1000));
      const el = $('#tcd'); if (el) { el.textContent = `${Math.floor(rest / 60)}:${pad(rest % 60)}`; el.classList.toggle('knapp', rest < 300); }
      if (rest <= 0) { clearInterval(testTimer); const r = testAuswerten(); alertBox('Die Zeit ist um. Der Test wurde abgegeben.'); location.hash = '#ergebnis/' + r.rid; }
    };
    tick(); testTimer = setInterval(tick, 1000);
    app.querySelectorAll('.tab').forEach((b) => b.onclick = () => { L.teil = Number(b.dataset.t); save(); render(); });
    const go = (d) => { L.teil += d; save(); render(); };
    if ($('#tprev')) $('#tprev').onclick = () => go(-1);
    if ($('#tnext')) $('#tnext').onclick = () => go(1);
    if ($('#tab')) $('#tab').onclick = () => { $('#tconfirm').hidden = false; $('#tconfirm').scrollIntoView({ block: 'center' }); };
    $('#tno').onclick = () => { $('#tconfirm').hidden = true; };
    $('#tyes').onclick = () => { clearInterval(testTimer); const r = testAuswerten(); location.hash = '#ergebnis/' + r.rid; };
    app.querySelectorAll('.titem').forEach((el) => bindeTestFeld(el, def.teile[L.teil].aufgaben.find((a) => a.id === el.dataset.id), def));
  }
  function testFeld(a, ant) {
    if (a.typ === 'wahl') return `<p class="q">${esc(a.satz)}</p><div class="opts">${a.optionen.map((o, i) => `<label class="optr"><input type="radio" name="r-${a.id}" value="${i}" ${ant === i ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
    if (a.typ === 'rf') return `<p class="q">${esc(a.aussage)}</p><div class="rate">${[['1', 'richtig'], ['0', 'falsch']].map(([v, l]) => `<label class="optr inline"><input type="radio" name="r-${a.id}" value="${v}" ${ant === (v === '1') ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    if (a.typ === 'luecke') return `<p class="q">${esc(a.satz).replace('___', '<span class="gap">…</span>')}</p><input class="tin" value="${esc(ant || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Antwort">`;
    if (a.typ === 'umform') return `<p class="q">${esc(a.satz)}</p><p class="vorgabe">Verwende: <b>${esc(a.vorgabe)}</b></p><textarea class="tin" rows="2" spellcheck="false" aria-label="Umformulierter Satz">${esc(ant || '')}</textarea>`;
    if (a.typ === 'schreiben') return `<p class="q">${esc(a.aufgabe)}</p><p class="small muted">Bewertung: ${esc(a.kriterien)}</p><textarea class="tin" rows="14" spellcheck="false" aria-label="Dein Text">${esc(ant || '')}</textarea><p class="small muted"><span class="wc">${words(ant)}</span> Wörter (${a.minWoerter}–${a.maxWoerter})</p>`;
    if (a.typ === 'sprechen') return `<p class="q">${esc(a.aufgabe)}</p><p class="small muted">Bewertung: ${esc(a.kriterien)} · mindestens ${Math.round(a.minSekunden / 60)} Minuten</p>
      <div class="recbox"><button type="button" class="btn primary trec">${ant ? 'Neu aufnehmen' : 'Aufnahme starten'}</button><span class="rectime">0:00</span></div><p class="small muted trs">${ant ? `Aufnahme gespeichert (${ant.sekunden} s).` : ''}</p>`;
    return '';
  }
  function bindeTestFeld(el, a, def) {
    const L = S.laufenderTest; const set = (v) => { L.antworten[a.id] = v; save(); };
    el.querySelectorAll('input[type=radio]').forEach((r) => r.onchange = () => set(a.typ === 'rf' ? r.value === '1' : Number(r.value)));
    const tin = $('.tin', el);
    if (tin) tin.oninput = () => { set(tin.value); const wc = $('.wc', el); if (wc) wc.textContent = words(tin.value); };
    const rb = $('.trec', el);
    if (rb) rb.onclick = () => aufnehmen(rb, $('.rectime', el), $('.trs', el), { kurs: 'test', aufgabe: `test:${L.rid}:${a.id}`, titel: def.titel + ' – Sprechen', min: a.minSekunden }, (meta) => set({ id: meta.id, sekunden: meta.sekunden }));
  }
  // Allgemeine Aufnahme-Funktion (für Tests)
  let rec2 = null;
  async function aufnehmen(btn, timeEl, msgEl, opt, fertig) {
    if (rec2 && rec2.state === 'recording') { rec2.stop(); return; }
    if (!sync.token()) { msgEl.textContent = 'Aufnahmen brauchen die Anmeldung beim Server.'; return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { msgEl.textContent = 'Aufnehmen geht nur über https in Chrome oder Samsung Internet.'; return; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { msgEl.textContent = 'Kein Zugriff auf das Mikrofon. Bitte im Browser erlauben.'; return; }
    const typ = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const chunks = []; rec2 = new MediaRecorder(stream, typ ? { mimeType: typ } : {}); const t0 = Date.now(); let iv;
    rec2.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec2.onstart = () => { btn.textContent = 'Aufnahme beenden'; btn.classList.add('rec'); iv = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); timeEl.textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`; letzteAktion = Date.now(); }, 500); };
    rec2.onstop = async () => {
      clearInterval(iv); stream.getTracks().forEach((t) => t.stop()); btn.classList.remove('rec'); btn.textContent = 'Neu aufnehmen';
      const sec = Math.round((Date.now() - t0) / 1000);
      if (sec < opt.min) msgEl.textContent = `Hinweis: nur ${sec} Sekunden, verlangt sind ${opt.min}. Du kannst neu aufnehmen.`;
      const blob = new Blob(chunks, { type: (rec2.mimeType || 'audio/webm').split(';')[0] });
      try {
        const r = await sync.req('POST', `/api/aufnahmen?aufgabe=${encodeURIComponent(opt.aufgabe)}&titel=${encodeURIComponent(opt.titel)}&sekunden=${sec}`, blob, { 'Content-Type': blob.type });
        if (!r.ok) throw new Error(r.data.fehler || 'Fehler');
        fertig(r.data.aufnahme); msgEl.textContent = (sec < opt.min ? msgEl.textContent + ' ' : '') + `Gespeichert (${sec} s).`;
      } catch (e) { msgEl.textContent = 'Hochladen fehlgeschlagen: ' + e.message; }
    };
    rec2.start(1000);
  }

  function viewErgebnis(rid) {
    const r = (S.tests || []).find((x) => x.rid === rid); if (!r) { location.hash = '#tests'; return; }
    const proTeil = r.teile.map((t, i) => { const its = r.items.filter((it) => it.teil === i); return { t, p: its.reduce((s, it) => s + (it.status === 'offen' ? 0 : it.punkte), 0), m: its.reduce((s, it) => s + it.max, 0), offen: its.some((it) => it.status === 'offen') }; });
    app.innerHTML = shell(`<p class="eyebrow"><a href="#tests">Tests</a> · ${fmtDate(dstr(new Date(r.datum)))}</p><h1>${esc(r.titel)}</h1>
      <div class="stats3">
        <div><b>${r.endgueltig ? notenText(r.note) : '…'}</b><span>${r.endgueltig ? (r.note >= 4 ? 'Note – genügend' : 'Note – ungenügend') : 'Endnote folgt nach Bewertung'}${r.endgueltig ? ' · gerundet ' + halbe(r.note).toFixed(1) : ''}</span></div>
        <div><b>${r.punkte} / ${r.max}</b><span>Punkte${r.offen ? ` · ${r.offen} Punkte noch offen` : ''}</span></div>
        <div><b>${notenText(r.noteAuto)}</b><span>Note der automatisch korrigierten Teile</span></div>
      </div>
      ${r.kommentar ? `<div class="card note"><h3>Kommentar deines Lehrers</h3><p>${esc(r.kommentar).replace(/\n/g, '<br>')}</p></div>` : ''}
      <div class="card"><h3>Teile</h3>${proTeil.map((x) => `<div class="meter"><span>${esc(x.t)}</span><div class="mbar"><div style="width:${x.m ? (x.p / x.m) * 100 : 0}%"></div></div><span class="num">${x.offen ? 'offen' : x.p + '/' + x.m}</span></div>`).join('')}</div>
      <h2 class="sec">Auswertung</h2>
      ${r.items.map((it, i) => `<div class="card stack small-gap"><p class="small muted">${i + 1}. ${esc(r.teile[it.teil])} · ${it.status === 'offen' ? 'wird bewertet' : it.punkte + ' / ' + it.max + ' Punkte'}</p>
        <p class="q">${esc(it.frage || '')}${it.vorgabe ? ` <span class="vorgabe">${esc(it.vorgabe)}</span>` : ''}</p>
        ${it.typ === 'schreiben' ? `<p class="small muted">${it.woerter} Wörter</p>` : `<p class="mine">Deine Antwort: ${esc(it.antwortText || '– keine –')}</p>`}
        ${it.loesung && !it.korrekt ? `<p class="muster">Lösung: ${esc(it.loesung)}</p>` : ''}
        ${it.korrekt === true ? '<p class="verdict ok">Richtig.</p>' : it.korrekt === false && it.status !== 'offen' ? `<p class="expl">${esc(it.erklaerung)}</p>` : ''}</div>`).join('')}
      <p><a class="btn" href="#tests">Zurück zu den Tests</a></p>`, 'tests');
  }

  // ---------- Wörterbuch (Deutsch ↔ Englisch) ----------
  const wbPanel = document.createElement('div');
  wbPanel.id = 'wb'; wbPanel.className = 'wbpanel'; wbPanel.hidden = true;
  wbPanel.setAttribute('role', 'dialog'); wbPanel.setAttribute('aria-label', 'Wörterbuch');
  wbPanel.innerHTML = `
    <div class="wbhead"><h2>Wörterbuch</h2><button type="button" class="btn" id="wbclose">Schließen</button></div>
    <form id="wbf" class="wbform"><input id="wbq" placeholder="Wort auf Deutsch oder Englisch" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="btn primary">Suchen</button></form>
    <div id="wbr" class="wbres"><p class="muted small">Gib ein deutsches oder englisches Wort ein. Du kannst auch im Lesetext ein Wort markieren.</p></div>`;
  document.body.appendChild(wbPanel);
  const ohneZusatz = (s) => String(s || '').replace(/\{[^}]*\}|\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\b(etw|jdm|jdn|jds|sich)\b\.?/g, ' ').replace(/\s+/g, ' ').trim();
  const dudenUrl = (w) => 'https://www.duden.de/suchen/dudenonline/' + encodeURIComponent(ohneZusatz(w));
  const dwdsUrl = (w) => 'https://www.dwds.de/wb/' + encodeURIComponent(ohneZusatz(w));
  const leoUrl = (w) => 'https://dict.leo.org/englisch-deutsch/' + encodeURIComponent(w);
  function oeffneWb(q) {
    wbPanel.hidden = false; document.body.classList.add('wbopen');
    const inp = $('#wbq'); if (q) { inp.value = q; sucheWb(q); } inp.focus();
  }
  function schliesseWb() { wbPanel.hidden = true; document.body.classList.remove('wbopen'); }
  $('#wbclose').onclick = schliesseWb;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wbPanel.hidden) schliesseWb(); });
  $('#wbf').onsubmit = (e) => { e.preventDefault(); const q = $('#wbq').value.trim(); if (q) sucheWb(q); };
  document.addEventListener('click', (e) => { if (e.target.closest('#wbopen')) { if (S.laufenderTest) { alertBox('Während eines Tests ist das Wörterbuch gesperrt.'); return; } oeffneWb(); } });
  let wbTreffer = [];
  async function sucheWb(q) {
    const out = $('#wbr');
    const links = `<div class="wblinks"><a href="${dudenUrl(q)}" target="_blank" rel="noopener">Duden ↗</a><a href="${dwdsUrl(q)}" target="_blank" rel="noopener">DWDS ↗</a><a href="${leoUrl(q)}" target="_blank" rel="noopener">LEO ↗</a></div>`;
    out.innerHTML = '<p class="muted small">Suche …</p>';
    S.nachgeschlagen = S.nachgeschlagen || [];
    S.nachgeschlagen.push({ q, zeit: Date.now() }); if (S.nachgeschlagen.length > 300) S.nachgeschlagen.shift(); save();
    if (!sync.token()) { out.innerHTML = `<p class="muted small">Das eingebaute Wörterbuch braucht die Anmeldung beim Server. Hier kannst du online nachschlagen:</p>${links}`; return; }
    try {
      const r = await sync.req('GET', '/api/woerterbuch?q=' + encodeURIComponent(q));
      if (!r.ok) throw new Error(r.data.fehler || 'Fehler');
      const d = r.data; wbTreffer = [];
      const zeile = (x) => { const i = wbTreffer.push(x) - 1; return `<li><div class="wbw"><b>${esc(x.de)}</b> <span class="muted small">${esc(x.info)}</span></div><div class="wbe">${esc(x.en)}</div>
        <div class="wbact"><button type="button" class="btn small" data-karte="${i}">Als Karte</button><a href="${dudenUrl(x.de)}" target="_blank" rel="noopener">Duden ↗</a></div></li>`; };
      const block = (titel, liste) => liste.length ? `<h3>${titel}</h3><ul class="wblist">${liste.map(zeile).join('')}</ul>` : '';
      const html = block('Deutsch → Englisch', d.deutsch) + block('Englisch → Deutsch', d.englisch);
      out.innerHTML = (html || `<p>Kein Eintrag für „${esc(q)}“. Schau im Duden oder DWDS nach – dort findest du auch gebeugte Formen.</p>`) + `<p class="muted small">Erklärungen, Beispiele und Synonyme auf Deutsch:</p>${links}<p class="muted small">Wörterbuch: ${esc(d.quelle)}</p>`;
      out.querySelectorAll('[data-karte]').forEach((b) => b.onclick = () => {
        const x = wbTreffer[Number(b.dataset.karte)];
        const vorne = ohneZusatz(x.de) + (/\{[mfn]\}/.test(x.info) ? ` (${{ '{m}': 'der', '{f}': 'die', '{n}': 'das' }[x.info.match(/\{[mfn]\}/)[0]]})` : '');
        if (Object.values(S.eigeneKarten).some((k) => k.vorne === vorne)) { alertBox('Diese Karte hast du schon.'); return; }
        const id = 'wb-' + uid();
        S.eigeneKarten[id] = { vorne, hinten: x.en, beispiel: '', register: 'aus dem Wörterbuch' };
        S.karten[id] = { ef: 2.5, intervall: 0, wdh: 0, faellig: addDays(today(), 1), eingefuehrt: today() };
        verlauf(`Wörterbuch-Karte: ${vorne}`); save();
        b.textContent = 'Gespeichert'; b.disabled = true;
      });
    } catch (e) {
      out.innerHTML = `<p class="muted small">Das Wörterbuch ist gerade nicht erreichbar (${esc(e.message)}). Online nachschlagen:</p>${links}`;
    }
  }
  // Wort in einem Text markieren → Knopf zum Nachschlagen
  const selChip = document.createElement('button');
  selChip.type = 'button'; selChip.className = 'selchip'; selChip.hidden = true; document.body.appendChild(selChip);
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection(); const txt = sel ? sel.toString().trim() : '';
    const node = sel && sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    const imText = node && node.closest && node.closest('.reading, .q, .example, .answer, .mine, .muster, .expl, .contract');
    if (txt && txt.length >= 2 && txt.length <= 60 && imText && wbPanel.hidden && !S.laufenderTest) { selChip.textContent = `„${txt}“ nachschlagen`; selChip.dataset.q = txt; selChip.hidden = false; }
    else selChip.hidden = true;
  });
  selChip.addEventListener('click', () => { selChip.hidden = true; oeffneWb(selChip.dataset.q.replace(/[.,;:!?„“"()]/g, '')); });

  // ---------- Render ----------
  function render() {
    const [r, sub] = route();
    const lokal = (() => { try { return localStorage.getItem(TOKEN + '-lokal') === '1'; } catch { return false; } })();
    if (r === 'login' || (!sync.token() && !lokal)) return viewLogin();
    if (!S.profil) return viewVertragErstellen();
    werteVergangeneTageAus();
    pruefeTag();
    ({ heute: viewHeute, karten: viewKarten, training: viewTraining, fehlerwdh: viewFehlerWdh, fehlerbuch: viewFehlerbuch,
      grammatik: () => viewGrammatik(sub), modul: () => viewModul(sub), status: viewStatus, vertrag: viewVertrag, tests: viewTests, test: () => viewTest(sub), ergebnis: () => viewErgebnis(sub) }[r] || viewHeute)();
    if (r !== 'test') clearInterval(testTimer);
    renderSyncBadge();
    window.scrollTo(0, 0);
  }

  (async () => {
    render();
    await sync.pull();
    render();
  })();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
})();
