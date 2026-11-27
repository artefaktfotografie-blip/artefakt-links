// Lehrer-Ansicht: Lernstand ansehen, Texte und Aufnahmen korrigieren.
'use strict';
(function () {
  const I = window.INHALT;
  const app = document.getElementById('app');
  const KEY = 'c2-lehrer-token';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmt = (ms) => { const d = new Date(ms); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
  const fmtD = (s) => { const [y, m, d] = s.split('-'); return `${Number(d)}.${Number(m)}.${y}`; };
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const aufgaben = {}; I.grammatik.forEach((t) => t.aufgaben.forEach((a) => { aufgaben[a.id] = { ...a, thema: t.titel }; }));
  const token = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

  async function api(method, url, body) {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { localStorage.removeItem(KEY); login(); throw new Error('abgemeldet'); }
    if (!r.ok) throw new Error(d.fehler || 'Fehler');
    return d;
  }

  function login() {
    app.innerHTML = `<div class="center"><div class="card narrow"><h1>Lehrer-Ansicht</h1>
      <form id="lf" class="stack"><label class="fld"><span>Benutzername</span><input id="lu" autocapitalize="none" autocomplete="username" required></label>
      <label class="fld"><span>Passwort</span><input id="lp" type="password" autocomplete="current-password" required></label><p class="err" id="le" hidden></p>
      <button class="btn primary big">Anmelden</button></form></div></div>`;
    document.getElementById('lf').onsubmit = async (e) => {
      e.preventDefault();
      const le = document.getElementById('le');
      const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ benutzer: document.getElementById('lu').value, passwort: document.getElementById('lp').value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { le.textContent = d.fehler || 'Anmeldung fehlgeschlagen.'; le.hidden = false; return; }
      if (d.rolle !== 'teacher') { le.textContent = 'Das ist nicht das Lehrer-Konto.'; le.hidden = false; return; }
      localStorage.setItem(KEY, d.token); laden();
    };
  }

  // Fehlerzeilen: "falsch => richtig | Regel"
  function parseFehler(txt) {
    return txt.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [teil, regel] = l.split('|');
      const [falsch, richtig] = (teil || '').split('=>');
      return { falsch: (falsch || '').trim(), richtig: (richtig || '').trim(), regel: (regel || '').trim() };
    }).filter((f) => f.falsch && f.richtig);
  }
  function feedbackForm(zu, art) {
    return `<form class="stack fbform" data-zu="${esc(zu)}" data-art="${art}">
      <label class="fld"><span>Kommentar an die Schülerin</span><textarea rows="4" name="k" required></textarea></label>
      <label class="fld"><span>Bewertung (optional, z. B. „gut“, „C2 erreicht“, „14/20“)</span><input name="n"></label>
      <label class="fld"><span>Fehler fürs Fehlerbuch – eine Zeile pro Fehler: <code>falsch =&gt; richtig | Regel</code></span>
        <textarea rows="5" name="f" placeholder="Wegen dem Regen => Wegen des Regens | wegen + Genitiv in der Schriftsprache"></textarea></label>
      <button class="btn primary">Korrektur senden</button><p class="small muted fbmsg"></p></form>`;
  }

  async function laden() {
    app.innerHTML = '<p style="padding:24px">Wird geladen …</p>';
    let st, fb, au;
    try {
      [st, fb, au] = await Promise.all([api('GET', '/api/lernstand'), api('GET', '/api/feedback'), api('GET', '/api/aufnahmen')]);
    } catch (e) { if (e.message !== 'abgemeldet') app.innerHTML = `<div class="main"><p class="err">Laden fehlgeschlagen: ${esc(e.message)}</p></div>`; return; }
    const S = st.lernstand; const feedback = fb.feedback || []; const aufnahmen = au.aufnahmen || [];
    if (!S || !S.profil) { app.innerHTML = `<div class="main"><h1>Noch kein Lernstand</h1><p class="muted">Tasha hat sich noch nicht angemeldet oder den Lernvertrag noch nicht abgeschlossen.</p><button class="btn" id="nl">Neu laden</button></div>`; document.getElementById('nl').onclick = laden; return; }
    const p = S.profil;
    const heute = dstr(new Date());
    const tage = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); tage.push(dstr(d)); }
    const maxMin = Math.max(p.minuten * 1.25, ...tage.map((d) => (S.tage[d] ? S.tage[d].sek / 60 : 0)));
    const woche = tage.slice(-7).map((d) => S.tage[d]).filter(Boolean);
    const minWoche = Math.round(woche.reduce((s, t) => s + t.sek, 0) / 60);
    const serie = S.serie.aktuell + (S.tage[heute] && S.tage[heute].erfuellt ? 1 : 0);
    const gram = I.grammatik.map((t) => { let r = 0, f = 0; t.aufgaben.forEach((a) => { const g = S.grammatik[a.id]; if (g) { r += g.r; f += g.f; } }); return { t: t.titel, q: r + f ? Math.round((r / (r + f)) * 100) : null, n: r + f }; });
    const offen = (S.fehlerbuch || []).filter((f) => !f.erledigt);
    const rbs = Object.entries(S.rueckblicke || {}).sort().reverse().slice(0, 3);
    const fbZu = (id) => feedback.filter((f) => f.zu === id);
    const zuletzt = S.serverZeit ? fmt(S.serverZeit) : '–';
    const mod = I.module[0]; const ms = S.module && S.module[mod.id];

    app.innerHTML = `<header class="top"><div class="brand">C2 <span>Lehrer-Ansicht</span></div><div class="topinfo"><span class="sync">zuletzt gesichert: ${zuletzt}</span><button class="btn" id="reload">Neu laden</button><button class="btn" id="out">Abmelden</button></div></header>
    <main class="main" style="max-width:980px;padding-bottom:48px">
      <h1>${esc(p.name)}</h1>
      <p class="muted">${p.ziel === 'pruefung' ? 'Ziel: Goethe-Zertifikat C2' : 'Ziel: C2-Niveau'}${p.pruefung ? ` · Prüfung am ${fmtD(p.pruefung)}` : ''} · ${p.minuten} Min an ${p.lerntage.map((i) => TAGE[i]).join(', ')} um ${esc(p.uhrzeit)} · Strenger Coach: ${p.streng ? 'ja' : 'nein'}</p>
      <div class="stats3">
        <div><b>${serie}</b><span>Tage Serie (Rekord ${Math.max(S.serie.beste, serie)})</span></div>
        <div><b>${minWoche} Min</b><span>letzte 7 Tage (Ziel ca. ${p.minuten * p.lerntage.length})</span></div>
        <div><b>${offen.length}</b><span>offene Fehler im Fehlerbuch</span></div>
      </div>
      <div class="card"><h3>Lernminuten, letzte 14 Tage</h3>
        <div class="chart">${tage.map((d) => { const t = S.tage[d]; const mn = t ? Math.round(t.sek / 60) : 0; const cls = t && t.erfuellt ? 'ok' : t && t.joker ? 'joker' : t && t.verpasst ? 'miss' : '';
          return `<div class="col"><div class="bw"><div class="barv ${cls}" style="height:${Math.max(2, (mn / maxMin) * 100)}%" title="${fmtD(d)}: ${mn} Min"></div></div><span>${TAGE[(new Date(d + 'T12:00').getDay() + 6) % 7]}</span></div>`; }).join('')}<div class="plotarea"><div class="goal" style="bottom:${(p.minuten / maxMin) * 100}%"><span>Ziel</span></div></div></div>
        <p class="legend small"><span class="lg ok"></span>Ziel erreicht <span class="lg joker"></span>Joker <span class="lg miss"></span>verpasst <span class="lg"></span>gelernt</p></div>

      <div class="card"><h3>Grammatik</h3>${gram.map((g) => `<div class="meter"><span>${esc(g.t)}</span><div class="mbar"><div style="width:${g.q || 0}%"></div></div><span class="num">${g.q === null ? '–' : g.q + ' % (' + g.n + ')'}</span></div>`).join('')}
        <div class="meter"><span>${esc(mod.titel)}</span><div class="mbar"><div style="width:${ms ? ['lesen', 'stil', 'hoeren', 'sprechen', 'schreiben'].filter((k) => ms[k] && ms[k].fertig).length * 20 : 0}%"></div></div><span class="num">${ms ? ['lesen', 'stil', 'hoeren', 'sprechen', 'schreiben'].filter((k) => ms[k] && ms[k].fertig).length : 0}/5</span></div></div>

      <h2 class="sec">Texte</h2>
      ${(S.texte || []).length ? S.texte.slice().reverse().map((t) => `<div class="card stack"><h3>${esc(t.titel)}</h3><p class="muted small">abgegeben am ${fmt(t.abgegeben)} · ${t.woerter} Wörter${t.verspaetet ? ' · <b class="err">verspätet</b>' : ''}</p>
        <div class="reading" style="white-space:pre-wrap">${esc(t.text)}</div>
        ${fbZu(t.id).map((f) => `<div class="card note"><p class="small muted">Korrigiert am ${fmt(f.zeit)}${f.note ? ' · ' + esc(f.note) : ''} · ${f.fehler.length} Fehler</p><p>${esc(f.kommentar)}</p></div>`).join('')}
        ${feedbackForm(t.id, 'text')}</div>`).join('') : '<p class="muted">Noch kein Text abgegeben.</p>'}

      <h2 class="sec">Tests</h2>
      ${(S.tests || []).length ? S.tests.slice().reverse().map((r) => {
        const gesendet = feedback.find((f) => f.art === 'test' && f.zu === r.rid);
        const offen = r.items.filter((it) => it.status === 'offen');
        const note = r.endgueltig ? r.note.toFixed(1) : (gesendet ? 'bewertet, wird übernommen' : 'offen');
        return `<div class="card stack"><div class="row"><div class="rmain"><b>${esc(r.titel)}</b><span class="muted small">${fmt(r.datum)} · ${Math.round(r.dauerSek / 60)} Min · ${r.punkte}${r.offen ? ' (+' + r.offen + ' offen)' : ''} / ${r.max} Punkte</span></div><span class="nb ${r.endgueltig ? (r.note >= 4 ? 'gut' : 'ungen') : 'offen'}">${note}</span></div>
          ${offen.length && !gesendet ? `<form class="stack testform" data-rid="${esc(r.rid)}"><p class="small muted">Bitte bewerten (Note = 1 + 5 × Punkte / ${r.max}):</p>
            ${offen.map((it) => `<div class="card stack"><p class="q">${esc(it.frage)}${it.vorgabe ? ' <span class="vorgabe">' + esc(it.vorgabe) + '</span>' : ''}</p>
              ${it.typ === 'sprechen' ? `<button type="button" class="btn" data-a="${esc(it.aufnahmeId)}">Aufnahme anhören</button>` : `<div class="reading" style="white-space:pre-wrap">${esc(it.antwortText)}</div>`}
              ${it.typ === 'umform' ? `<p class="small muted">Musterlösung: ${esc(it.loesung)}</p>` : ''}${it.kriterien ? `<p class="small muted">Kriterien: ${esc(it.kriterien)}${it.woerter ? ' · ' + it.woerter + ' Wörter' : ''}</p>` : ''}
              <label class="fld"><span>Punkte (0–${it.max})</span><input type="number" min="0" max="${it.max}" step="0.5" name="${esc(it.id)}" required></label></div>`).join('')}
            <label class="fld"><span>Kommentar</span><textarea rows="3" name="kommentar"></textarea></label>
            <button class="btn primary">Bewertung senden</button><p class="small muted tmsg"></p></form>` : ''}
          ${gesendet && !r.endgueltig ? '<p class="small muted">Die Bewertung wird übernommen, sobald die App der Schülerin das nächste Mal online ist.</p>' : ''}</div>`;
      }).join('') : '<p class="muted">Noch keine Tests geschrieben.</p>'}

      <h2 class="sec">Sprachaufnahmen</h2>
      ${aufnahmen.length ? aufnahmen.slice().reverse().map((a) => `<div class="card stack"><div class="row"><div class="rmain"><b>${esc(a.titel)}</b><span class="muted small">${fmt(a.zeit)} · ${Math.floor(a.sekunden / 60)}:${pad(a.sekunden % 60)} Min</span></div><button class="btn" data-a="${a.id}">Anhören</button></div>
        ${fbZu(a.id).map((f) => `<div class="card note"><p class="small muted">Feedback vom ${fmt(f.zeit)}</p><p>${esc(f.kommentar)}</p></div>`).join('')}
        ${feedbackForm(a.id, 'aufnahme')}</div>`).join('') : '<p class="muted">Noch keine Aufnahmen.</p>'}

      <h2 class="sec">Selbst als „gleichwertig“ bewertet – bitte prüfen</h2>
      <div class="card">${(S.selbstbewertet || []).slice(-15).reverse().map((x) => { const a = aufgaben[x.aufgabeId]; return a ? `<div class="row"><div class="rmain"><span class="small muted">${fmtD(x.datum)} · ${esc(a.thema)}</span><span>${esc(a.satz)}</span><b>${esc(x.antwort)}</b><span class="small muted">Muster: ${esc((a.loesungen || a.antworten || [])[0])}</span></div></div>` : ''; }).join('') || '<p class="muted">Keine.</p>'}</div>

      <h2 class="sec">Wochenrückblicke</h2>
      ${rbs.length ? rbs.map(([w, r]) => `<div class="card"><h3>${esc(w.replace('-W', ', Woche '))}</h3><p><b>Gut:</b> ${esc(r.gut)}</p><p><b>Schlecht:</b> ${esc(r.schlecht)}</p><p><b>Anders:</b> ${esc(r.anders)}</p></div>`).join('') : '<p class="muted">Noch keine.</p>'}

      <h2 class="sec">Im Wörterbuch nachgeschlagen</h2>
      <div class="card">${(() => {
        const n = {}; (S.nachgeschlagen || []).forEach((x) => { const k = x.q.toLowerCase(); n[k] = n[k] || { q: x.q, c: 0, z: 0 }; n[k].c++; n[k].z = Math.max(n[k].z, x.zeit); });
        const list = Object.values(n).sort((x, y) => y.z - x.z).slice(0, 40);
        return list.length ? `<p class="small muted">Mehrfach nachgeschlagene Wörter sind gute Kandidaten für Übungen und Korrekturen.</p><div class="chips">${list.map((x) => `<span class="chipw ${x.c > 1 ? 'oft' : ''}">${esc(x.q)}${x.c > 1 ? ' ×' + x.c : ''}</span>`).join('')}</div>` : '<p class="muted">Noch nichts nachgeschlagen.</p>';
      })()}</div>

      <h2 class="sec">Offene Fehler</h2>
      <div class="card">${offen.slice(0, 15).map((f) => `<div class="row"><div class="rmain"><span>${esc(f.art === 'aufgabe' && aufgaben[f.aufgabeId] ? aufgaben[f.aufgabeId].satz : f.falsch + ' → ' + f.richtig)}</span><span class="small muted">${esc(f.quelle)} · ${f.richtigInFolge}/3</span></div></div>`).join('') || '<p class="muted">Keine.</p>'}</div>

      <h2 class="sec">Verlauf</h2>
      <div class="card"><div class="list">${(S.verlauf || []).slice(-25).reverse().map((v) => `<div class="row"><span class="muted small">${fmt(v.zeit)}</span><span>${esc(v.text)}</span></div>`).join('')}</div></div>
    </main>`;

    document.getElementById('reload').onclick = laden;
    document.getElementById('out').onclick = () => { localStorage.removeItem(KEY); login(); };
    app.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
      b.disabled = true;
      const r = await fetch('/api/aufnahmen/' + b.dataset.a, { headers: { Authorization: 'Bearer ' + token() } });
      const el = document.createElement('audio'); el.controls = true; el.src = URL.createObjectURL(await r.blob()); b.replaceWith(el); el.play().catch(() => {});
    });
    app.querySelectorAll('.testform').forEach((f) => f.onsubmit = async (e) => {
      e.preventDefault();
      const bewertung = {}; f.querySelectorAll('input[type=number]').forEach((i) => { bewertung[i.name] = Number(i.value); });
      try { await api('POST', '/api/feedback', { art: 'test', zu: f.dataset.rid, bewertung, kommentar: f.kommentar.value }); f.querySelector('.tmsg').textContent = 'Gesendet.'; setTimeout(laden, 1000); }
      catch (err) { f.querySelector('.tmsg').textContent = 'Senden fehlgeschlagen: ' + err.message; }
    });
    app.querySelectorAll('.fbform').forEach((f) => f.onsubmit = async (e) => {
      e.preventDefault();
      const msg = f.querySelector('.fbmsg');
      try {
        const fehler = parseFehler(f.f.value);
        await api('POST', '/api/feedback', { zu: f.dataset.zu, art: f.dataset.art, kommentar: f.k.value, note: f.n.value, fehler });
        msg.textContent = `Gesendet. ${fehler.length} Fehler gehen ins Fehlerbuch der Schülerin.`;
        setTimeout(laden, 1200);
      } catch (err) { msg.textContent = 'Senden fehlgeschlagen: ' + err.message; }
    });
  }

  token() ? laden() : login();
})();
