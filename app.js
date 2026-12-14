/* Oberfläche der Trainingsapp. Alle Daten bleiben im Browser (localStorage). */
(function () {
  'use strict';
  const L = window.Logik;
  const STANDARD = window.UEBUNGEN;
  let UEB = STANDARD;
  const KEY = 'trainer-karlo-v1';
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const TYP_NAME = { einstieg: 'Einstiegswoche', aufbau: 'Aufbauwoche', deload: 'Deload-Woche', spielwoche: 'Spielwoche' };
  const STATUS_NAME = { start: 'Start', steigern: 'Steigern', halten: 'Halten', senken: 'Leichter', deload: 'Deload', manuell: 'Manuell' };
  const MESSWERTE = { 'Körpergewicht': 'kg', 'Taille': 'cm', 'Hals': 'cm', 'Sprunghöhe': 'cm' };
  const WARMUP = ['Locker laufen', 'Knie-zur-Wand', 'Tiefe Kniebeuge', 'Ausfallschritt mit Drehung', 'Einbeinige Hüftbrücke',
    'Reverse Lunge', 'Mini-Band-Seitschritte', 'Wadenheben', 'Band-Außenrotation', 'Squat Jumps (halbe Kraft)', 'Block-Sprünge'];

  // ---------- Speicher ----------
  function laden() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.rows)) {
        const p = s.plan ? L.planPruefen(s.plan) : null;
        return { rows: s.rows, profil: s.profil || {}, sicherung: s.sicherung || null, plan: p && p.plan ? p.plan : null };
      }
    } catch (e) { /* kaputt oder nicht verfügbar: leer starten */ }
    return { rows: [], profil: {}, sicherung: null, plan: null };
  }
  let speicherOk = true;
  function speichern() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); speicherOk = true; } catch (e) { speicherOk = false; }
  }
  const S = laden();
  if (S.plan) UEB = S.plan;
  const heute = L.heuteIso();
  const ui = { tab: 'training', datum: heute, offen: {}, alt: {}, meldung: '', planText: '', planPruefung: null };

  // ---------- Kleine Helfer ----------
  function el(tag, attrs, ...kinder) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === false || v === null || v === undefined) return;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    kinder.flat().forEach((k) => { if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k))); });
    return e;
  }
  const zahl = (s) => { const t = String(s).trim().replace(',', '.'); return t === '' || isNaN(Number(t)) ? null : Number(t); };
  const fmt = L.fmt;
  const datumKurz = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';
  const kw = (d) => {
    const t = new Date(Date.parse(d + 'T00:00:00Z')); t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
    const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - j) / 86400000 - 3 + ((j.getUTCDay() + 6) % 7)) / 7);
  };
  const gewichtText = (cfg, g) => L.gewichtText(cfg, g);

  // ---------- Training ----------
  // Alternativen (Klimmzüge/Latzug) gelten nur, wenn beide Übungen im Plan stehen
  const paarFuer = (name) => L.ALTERNATIVEN.find((p) => p.includes(name) && p.every((n) => UEB.some((u) => u.name === n)));

  function sichtbareUebungen(tag) {
    const liste = UEB.filter((u) => u.tag === tag);
    return liste.filter((u) => {
      const paar = paarFuer(u.name);
      if (!paar) return true;
      return (ui.alt[paar[0]] || paar[0]) === u.name;
    });
  }

  function uebungKarte(cfg, datum) {
    const verlauf = L.verlaufFuer(S.rows, cfg.name);
    const emp = L.empfehlung(cfg, verlauf, datum);
    const gespeichert = S.rows.filter((r) => r.uebung === cfg.name && r.datum === datum).sort((a, b) => a.satz - b.satz);
    const id = cfg.name + datum;
    const karte = el('div', { class: 'karte' + (gespeichert.length ? ' fertig' : '') });
    const neu = () => karte.replaceWith(uebungKarte(cfg, datum));

    karte.append(el('div', { class: 'zeile spreizen' },
      el('h2', {}, cfg.name),
      el('span', { class: 'badge ' + emp.status }, STATUS_NAME[emp.status])));
    karte.append(el('div', { class: 'leise' }, 'Ziel: ', emp.wdh));
    karte.append(el('div', { class: 'gewicht' }, emp.gewicht === null ? (cfg.unterstuetzt ? 'Unterstützung wählen' : 'Startgewicht wählen') : gewichtText(cfg, emp.gewicht)));
    if (!gespeichert.length) karte.append(el('div', { class: 'leise' }, emp.hinweis));

    const paar = paarFuer(cfg.name);
    if (paar) {
      const anderes = paar.find((n) => n !== cfg.name);
      karte.append(el('button', { class: 'text', onclick: () => { ui.alt[paar[0]] = anderes === paar[0] ? paar[0] : anderes; render(); } },
        'Stattdessen: ' + anderes));
    }

    if (gespeichert.length) {
      const reps = gespeichert.map((r) => r.reps).join('/');
      karte.append(el('div', { class: 'banner blau' }, '✓ Eingetragen: ', gewichtText(cfg, gespeichert[0].gewicht), ' × ', reps));
      const nach = L.empfehlung(cfg, L.verlaufFuer(S.rows, cfg.name), L.addTage(datum, 7));
      karte.append(el('div', { class: 'leise' }, 'Nächstes Mal: ', nach.gewicht === null ? '–' : gewichtText(cfg, nach.gewicht),
        nach.status === 'deload' ? ' (Deload-Woche)' : ''));
      if (gespeichert.some((r) => L.schmerz(r.notiz))) {
        karte.append(el('div', { class: 'banner rot' },
          'Schmerz notiert: nicht steigern und Belastung anpassen. Sag es deinem Coach. Bei Knie-/Gelenkschmerz, Schwellung, Instabilität oder wenn es länger als eine Woche anhält: Arzt oder Physio.'));
      }
    }

    const offen = ui.offen[id];
    karte.append(el('button', { class: 'knopf ' + (offen ? 'leise' : ''), onclick: () => { ui.offen[id] = !offen; neu(); } },
      offen ? 'Schließen' : (gespeichert.length ? 'Bearbeiten' : 'Eintragen')));
    if (!offen) return karte;

    // ----- Eingabe -----
    const panel = el('div', {});
    const anzahl = Math.max(emp.saetze, gespeichert.length);
    const zeilen = [];
    const satzZeile = (i, alt) => {
      const g = el('input', { type: 'text', inputmode: 'decimal', placeholder: emp.gewicht === null ? 'kg' : fmt(L.anzeigeWert(cfg, emp.gewicht)), value: alt ? String(L.anzeigeWert(cfg, alt.gewicht)).replace('.', ',') : '', 'aria-label': 'Gewicht Satz ' + (i + 1) });
      const r = el('input', { type: 'text', inputmode: 'numeric', placeholder: String(cfg.wdh_max), value: alt && alt.reps !== null ? String(alt.reps) : '', 'aria-label': 'Wiederholungen Satz ' + (i + 1) });
      const p = el('select', { 'aria-label': 'RPE Satz ' + (i + 1) }, el('option', { value: '' }, 'RPE'),
        [6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((x) => el('option', { value: x, selected: alt && alt.rpe === x }, fmt(x))));
      const z = el('div', { class: 'satz' }, el('span', { class: 'nr' }, i + 1), g, r, p);
      zeilen.push({ g, r, p });
      return z;
    };
    const liste = el('div', {});
    for (let i = 0; i < anzahl; i++) liste.append(satzZeile(i, gespeichert[i]));

    const schnell = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'kg', value: emp.gewicht === null ? '' : String(L.anzeigeWert(cfg, emp.gewicht)).replace('.', ',') });
    if (cfg.unterstuetzt) panel.append(el('div', { class: 'banner blau' }, 'Maschine: Unterstützung in kg eintragen (0 = ohne Hilfe, Zusatzlast mit Minus, z. B. -2,5). Weniger Unterstützung = Fortschritt.'));
    panel.append(
      el('label', {}, cfg.unterstuetzt ? 'Schnell: Unterstützung angeben, alle Sätze wie geplant geschafft' : 'Schnell: Gewicht angeben, alle Sätze wie geplant geschafft'),
      el('div', { class: 'zeile' }, schnell,
        el('button', {
          class: 'knopf', onclick: () => {
            const g = zahl(schnell.value);
            if (g === null) { schnell.focus(); return; }
            zeilen.forEach((z) => { z.g.value = String(g).replace('.', ','); z.r.value = String(cfg.wdh_max); });
          },
        }, 'Übernehmen')),
      el('label', {}, 'Oder pro Satz: Gewicht · Wiederholungen · RPE (optional)'), liste,
      el('button', { class: 'text', onclick: () => { const i = zeilen.length; liste.append(satzZeile(i, null)); } }, '+ Satz'));
    const notiz = el('textarea', { rows: 2, placeholder: 'Notiz (z. B. Knie ok, Technik unsauber, Schmerz …)', value: (gespeichert[0] && gespeichert[0].notiz) || '' });
    const fehler = el('div', { class: 'banner rot', hidden: true });
    panel.append(el('label', {}, 'Notiz'), notiz, fehler);
    panel.append(el('button', {
      class: 'knopf voll', onclick: () => {
        const neue = []; let problem = '';
        zeilen.forEach((z) => {
          const reps = zahl(z.r.value); let g = zahl(z.g.value);
          if (reps === null && g === null) return;           // leere Zeile
          if (reps === null) { problem = 'Bei einem Satz fehlen die Wiederholungen.'; return; }
          if (g === null) { if (cfg.schritt_kg === null || emp.gewicht === 0) g = 0; else { problem = 'Bei einem Satz fehlt das Gewicht.'; return; } }
          neue.push({ datum, uebung: cfg.name, satz: neue.length + 1, gewicht: L.speicherWert(cfg, g), reps: Math.round(reps),
            rpe: z.p.value === '' ? null : Number(z.p.value), notiz: '' });
        });
        if (problem || !neue.length) { fehler.hidden = false; fehler.textContent = problem || 'Trage mindestens einen Satz ein.'; return; }
        neue[0].notiz = notiz.value.trim();
        S.rows = S.rows.filter((r) => !(r.uebung === cfg.name && r.datum === datum)).concat(neue);
        speichern(); ui.offen[id] = false; neu();
      },
    }, 'Speichern'));
    karte.append(panel);
    return karte;
  }

  function trainingAnsicht() {
    const wurzel = el('div', {});
    const typ = L.wochentyp(ui.datum);
    const mo = L.montag(ui.datum);
    wurzel.append(el('div', { class: 'zeile spreizen' },
      el('div', {}, el('h1', {}, 'Training'), el('div', { class: 'leise' }, 'KW ' + kw(mo) + ' · ' + datumKurz(mo) + '–' + datumKurz(L.addTage(mo, 6)))),
      el('span', { class: 'badge ' + (typ === 'deload' || typ === 'spielwoche' ? 'deload' : '') }, TYP_NAME[typ])));

    wurzel.append(el('div', { class: 'zeile' },
      el('button', { class: 'knopf leise', 'aria-label': 'Vorherige Woche', onclick: () => { ui.datum = L.addTage(ui.datum, -7); render(); } }, '◀'),
      el('div', { class: 'chips', style: 'flex:1' }, TAGE.map((t, i) => {
        const d = L.addTage(mo, i);
        return el('button', { class: 'chip' + (d === ui.datum ? ' aktiv' : '') + (d === heute ? ' heute' : ''), onclick: () => { ui.datum = d; render(); } },
          t, el('small', {}, datumKurz(d)));
      })),
      el('button', { class: 'knopf leise', 'aria-label': 'Nächste Woche', onclick: () => { ui.datum = L.addTage(ui.datum, 7); render(); } }, '▶')));

    if (typ === 'deload') wurzel.append(el('div', { class: 'banner gelb' }, 'Deload-Woche: Gewichte halten, etwa 40 % weniger Sätze. Die Empfehlungen sind schon angepasst.'));
    if (typ === 'spielwoche') wurzel.append(el('div', { class: 'banner gelb' }, 'Spielwoche: Beintraining am Mittwoch bewusst leicht (Gewicht halten, weniger Sätze).'));
    if (typ === 'einstieg') wurzel.append(el('div', { class: 'banner blau' }, 'Einstiegswoche: Such dir Gewichte, mit denen du sauber arbeitest. Gib einfach das Gewicht an, mit dem du die Ziel-Wiederholungen geschafft hast.'));

    const wt = L.wochentag(ui.datum);
    if ([0, 2, 3].includes(wt)) {
      const tag = ['Mo', null, 'Mi', 'Do'][wt];
      const titel = { Mo: 'Oberkörper schwer + Rumpf', Mi: 'Beine schwer + Sprung', Do: 'Oberkörper Aufbau + Prävention' }[tag];
      wurzel.append(el('div', { class: 'leise' }, TAGE[wt] + ' · ' + titel));
      sichtbareUebungen(tag).forEach((u) => wurzel.append(uebungKarte(u, ui.datum)));
    } else if ([1, 4].includes(wt)) {
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Volleyball-Training'),
        el('div', { class: 'leise' }, 'Heute kein Krafttraining. Warm-up (ca. 14 Min.):'), el('ul', { class: 'einfach' }, WARMUP.map((w) => el('li', {}, w)))));
    } else if (wt === 5) {
      const doppel = L.DOPPELSPIELWOCHEN.some((d) => L.addTage(d, 5) === ui.datum);
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, doppel ? 'Doppelspieltag' : 'Spieltag'),
        el('div', { class: 'leise' }, 'Kein Krafttraining. Warm-up:'), el('ul', { class: 'einfach' }, WARMUP.map((w) => el('li', {}, w)))));
    } else {
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Ruhetag'),
        el('div', { class: 'leise' }, 'Erholung. Wiege dich morgens und trage das Gewicht im Reiter „Verlauf“ ein. Denk an die Sicherung deiner Daten.')));
    }
    return wurzel;
  }

  // ---------- Verlauf & Sicherung ----------
  function messwertBereich(rerender) {
    const art = el('select', {}, Object.keys(MESSWERTE).map((k) => el('option', { value: k }, k + ' (' + MESSWERTE[k] + ')')));
    const wert = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Wert' });
    const datum = el('input', { type: 'date', value: heute });
    return el('div', { class: 'karte' }, el('h2', {}, 'Körperwerte eintragen'),
      el('div', { class: 'leise' }, 'Gewicht morgens nüchtern, Taille auf Höhe des Bauchnabels (entspannt, ausgeatmet), Hals unter dem Kehlkopf.'),
      el('label', {}, 'Messwert'), art, el('label', {}, 'Wert'), wert, el('label', {}, 'Datum'), datum,
      el('button', {
        class: 'knopf voll', onclick: () => {
          const w = zahl(wert.value);
          if (w === null || !datum.value) { wert.focus(); return; }
          S.rows = S.rows.filter((r) => !(r.uebung === art.value && r.datum === datum.value)).concat({ datum: datum.value, uebung: art.value, satz: 1, gewicht: w, reps: null, rpe: null, notiz: '' });
          speichern(); rerender();
        },
      }, 'Speichern'));
  }

  function wochenSchnitte(name) {
    const nach = {};
    S.rows.filter((r) => r.uebung === name).forEach((r) => { (nach[L.montag(r.datum)] = nach[L.montag(r.datum)] || []).push(r.gewicht); });
    return Object.keys(nach).sort().map((m) => ({ woche: m, wert: nach[m].reduce((a, b) => a + b, 0) / nach[m].length }));
  }

  function herunterladen(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: name.endsWith('.json') ? 'application/json' : 'text/csv;charset=utf-8' }));
    const a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ---------- Trainingsplan als Datei ----------
  function planBereich() {
    const eigen = !!S.plan;
    const feld = el('textarea', { rows: 6, placeholder: 'Plan als JSON hier einfügen …', value: ui.planText, oninput: () => { ui.planText = feld.value; ui.planPruefung = null; } });
    const aus = el('div', {});
    const setzen = (plan) => { S.plan = plan; UEB = plan || STANDARD; ui.alt = {}; ui.offen = {}; ui.planText = ''; ui.planPruefung = null; speichern(); };

    const p = ui.planPruefung;
    if (p && p.fehler.length) {
      aus.append(el('div', { class: 'banner rot' }, el('b', {}, 'Nichts übernommen. Das muss korrigiert werden:'),
        el('ul', { class: 'einfach' }, p.fehler.slice(0, 8).map((f) => el('li', {}, f))), p.fehler.length > 8 ? '… und ' + (p.fehler.length - 8) + ' weitere.' : null));
    } else if (p) {
      const a = L.planAenderungen(UEB, p.plan, S.rows);
      aus.append(el('div', { class: 'banner blau' }, el('b', {}, 'Plan ist gültig: ' + p.plan.length + ' Übungen.'),
        a.neu.length ? el('div', {}, 'Neu: ' + a.neu.join(', ')) : null,
        a.entfallen.length ? el('div', {}, 'Achtung, kommt nicht mehr vor (Einträge bleiben im Log, werden aber nicht mehr angezeigt): ' +
          a.entfallen.map((e) => e.name + ' (' + e.zeilen + ' Zeilen)').join(', ')) : null));
      aus.append(el('button', { class: 'knopf voll', onclick: () => { setzen(p.plan); ui.meldung = 'Neuer Plan aktiv: ' + p.plan.length + ' Übungen.'; render(); } }, 'Plan übernehmen'));
    }

    const kopieren = (text, ok) => {
      const zeigen = () => { ui.meldung = ''; feld.value = text; ui.planText = text; feld.focus(); feld.select(); aus.replaceChildren(el('div', { class: 'banner gelb' }, 'Kopieren nicht möglich. Der Text steht im Feld, markiere und kopiere ihn von dort.')); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => { aus.replaceChildren(el('div', { class: 'banner blau' }, ok)); }).catch(zeigen);
      else zeigen();
    };

    return el('div', { class: 'karte' }, el('h2', {}, 'Trainingsplan'),
      el('div', { class: 'leise' }, eigen ? 'Eigener Plan aktiv (' + UEB.length + ' Übungen).' : 'Standardplan aktiv (' + UEB.length + ' Übungen).'),
      el('div', { class: 'leise', style: 'margin-top:6px' }, 'Ändern ohne Programmieren: „Vorlage kopieren“, in irgendeinen Chat (auch kostenlos) einfügen, Änderungswunsch eintragen, die Antwort hier einfügen und prüfen lassen.'),
      el('button', { class: 'knopf voll', onclick: () => kopieren(L.planVorlage(UEB), 'Vorlage kopiert. Jetzt im Chat einfügen und den Änderungswunsch eintragen.') }, 'Vorlage für Chat kopieren'),
      el('button', { class: 'knopf leise voll', onclick: () => herunterladen('uebungen-' + heute + '.json', L.planAlsText(UEB) + '\n') }, 'Plan als Datei exportieren (JSON)'),
      el('label', {}, 'Neuen Plan einfügen'), feld,
      el('button', { class: 'knopf leise voll', onclick: () => { ui.planText = feld.value; ui.planPruefung = L.planPruefen(feld.value); render(); } }, 'Prüfen'),
      aus,
      eigen ? el('button', { class: 'knopf rot voll', onclick: () => { setzen(null); ui.meldung = 'Standardplan wiederhergestellt.'; render(); } }, 'Standardplan wiederherstellen') : null);
  }

  function verlaufAnsicht() {
    const wurzel = el('div', {}, el('h1', {}, 'Verlauf'));
    if (!speicherOk) wurzel.append(el('div', { class: 'banner rot' }, 'Speichern im Browser ist nicht möglich (privater Modus?). Deine Eingaben gehen verloren. Exportiere regelmäßig.'));
    if (ui.meldung) wurzel.append(el('div', { class: 'banner blau' }, ui.meldung));
    wurzel.append(messwertBereich(render));

    const gw = wochenSchnitte('Körpergewicht');
    if (gw.length) {
      const zeilen = gw.slice(-8).reverse().map((g, i, arr) => {
        const vor = arr[i + 1];
        const proz = vor ? ((g.wert / vor.wert - 1) * 100) : null;
        return el('tr', {}, el('td', {}, 'ab ' + datumKurz(g.woche)), el('td', {}, fmt(Math.round(g.wert * 10) / 10) + ' kg'),
          el('td', {}, proz === null ? '–' : (proz > 0 ? '+' : '') + fmt(Math.round(proz * 100) / 100) + ' %'));
      });
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Körpergewicht (Wochenschnitt)'),
        el('table', {}, el('tr', {}, el('th', {}, 'Woche'), el('th', {}, 'Ø'), el('th', {}, 'Änderung')), zeilen)));
    }

    const trainings = S.rows.filter((r) => UEB.some((u) => u.name === r.uebung));
    const tage = [...new Set(trainings.map((r) => r.datum))].sort().reverse().slice(0, 6);
    if (tage.length) {
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Letzte Einheiten'), tage.map((d) => {
        const nach = {};
        trainings.filter((r) => r.datum === d).forEach((r) => { (nach[r.uebung] = nach[r.uebung] || []).push(r); });
        return el('div', {}, el('b', {}, datumKurz(d)), el('ul', { class: 'einfach' }, Object.keys(nach).map((n) =>
          el('li', {}, n + ': ' + gewichtText(UEB.find((u) => u.name === n), Math.max(...nach[n].map((r) => r.gewicht))) + ' × ' + nach[n].map((r) => r.reps).join('/')))));
      })));
    }

    const datei = el('input', { type: 'file', accept: '.csv,text/csv', hidden: true, onchange: () => {
      const f = datei.files[0]; if (!f) return;
      f.text().then((t) => {
        const { rows, fehler } = L.ausCsv(t);
        const key = (r) => r.datum + '|' + r.uebung + '|' + r.satz;
        const neu = new Set(rows.map(key));
        S.rows = S.rows.filter((r) => !neu.has(key(r))).concat(rows);
        speichern();
        ui.meldung = rows.length + ' Zeilen importiert' + (fehler.length ? ', ' + fehler.length + ' ungültige übersprungen' : '') + '.';
        render();
      });
    } });
    const alter = S.sicherung ? Math.floor((Date.parse(heute) - Date.parse(S.sicherung)) / 86400000) : null;
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Sicherung'),
      el('div', { class: 'leise' }, S.sicherung ? 'Letzte Sicherung: ' + datumKurz(S.sicherung) + ' (' + alter + ' Tage her)' : 'Noch nie gesichert.'),
      (S.rows.length && (alter === null || alter > 7)) ? el('div', { class: 'banner gelb' }, 'Bitte sichern: Exportiere deine Daten einmal pro Woche.') : null,
      el('button', { class: 'knopf voll', onclick: () => { herunterladen('log-' + heute + '.csv', L.zuCsv(S.rows)); S.sicherung = heute; speichern(); render(); } }, 'Daten exportieren (CSV)'),
      el('button', { class: 'knopf leise voll', onclick: () => datei.click() }, 'CSV importieren'), datei,
      el('div', { class: 'leise', style: 'margin-top:8px' },
        'Die CSV hat dasselbe Format wie log.csv im Repository. Zum Auswerten mit dem Skript als log.csv speichern.')));

    wurzel.append(planBereich());

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'iPhone: wichtig'),
      el('div', { class: 'leise' }, 'Öffne die Seite in Safari, tippe auf „Teilen“ und dann „Zum Home-Bildschirm“. Nur so löscht iOS deine Daten nicht nach ca. 7 Tagen ohne Nutzung. Exportiere trotzdem regelmäßig.')));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Alle Daten löschen'),
      el('button', { class: 'knopf rot voll', onclick: () => {
        if (confirm('Wirklich ALLE Eingaben auf diesem Gerät löschen? Exportiere vorher, wenn du sie behalten willst.')) {
          S.rows = []; S.sicherung = null; speichern(); render();
        }
      } }, 'Alles löschen')));
    return wurzel;
  }


  // ---------- Ernährung ----------
  function letzter(name) {
    const l = S.rows.filter((r) => r.uebung === name).sort((a, b) => (a.datum < b.datum ? -1 : 1));
    return l.length ? l[l.length - 1].gewicht : null;
  }
  function wochenMitAnzahl() {
    const nach = {};
    S.rows.filter((r) => r.uebung === 'Körpergewicht').forEach((r) => { (nach[L.montag(r.datum)] = nach[L.montag(r.datum)] || []).push(r.gewicht); });
    return Object.keys(nach).sort().map((m) => ({ woche: m, wert: nach[m].reduce((a, b) => a + b, 0) / nach[m].length, n: nach[m].length }));
  }

  function ernaehrungAnsicht() {
    const wurzel = el('div', {}, el('h1', {}, 'Ernährung'));
    const p = S.profil;
    const gewicht = letzter('Körpergewicht');
    const person = { gewicht, groesse: p.groesse, alter: p.alter, schritte: p.schritte || 7000 };
    const ziel = p.ziel || 'erhalt';

    // Eingabe: einmal Alter, Größe, Gewicht – danach nur noch wiegen
    const fAlter = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Jahre', value: p.alter || '' });
    const fGroesse = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'cm', value: p.groesse || '' });
    const fGewicht = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'kg', value: gewicht === null ? '' : String(gewicht).replace('.', ',') });
    const fSchritte = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Schritte pro Tag', value: p.schritte || '' });
    const fZiel = el('select', {}, Object.keys(L.ZIELE).map((k) => el('option', { value: k, selected: k === ziel }, L.ZIELE[k].name)));
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const offen = !L.profilOk(person);
    const form = el('div', { class: 'karte' }, el('h2', {}, 'Deine Daten'),
      el('div', { class: 'leise' }, 'Einmal eintragen. Danach reicht es, dich zu wiegen (Reiter „Verlauf“).'),
      el('label', {}, 'Alter'), fAlter, el('label', {}, 'Größe (cm)'), fGroesse, el('label', {}, 'Gewicht heute (kg)'), fGewicht,
      el('label', {}, 'Schritte pro Tag (ungefähr)'), fSchritte, el('label', {}, 'Ziel'), fZiel, fehler,
      el('button', {
        class: 'knopf voll', onclick: () => {
          const neu = { alter: zahl(fAlter.value), groesse: zahl(fGroesse.value), schritte: zahl(fSchritte.value) || 7000, ziel: fZiel.value };
          const g = zahl(fGewicht.value);
          if (!L.profilOk({ gewicht: g, groesse: neu.groesse, alter: neu.alter })) {
            fehler.hidden = false; fehler.textContent = 'Bitte Alter (14–80), Größe (100–250 cm) und Gewicht (40–200 kg) angeben.'; return;
          }
          S.profil = neu;
          if (g !== letzter('Körpergewicht') ) {
            S.rows = S.rows.filter((r) => !(r.uebung === 'Körpergewicht' && r.datum === heute)).concat({ datum: heute, uebung: 'Körpergewicht', satz: 1, gewicht: g, reps: null, rpe: null, notiz: '' });
          }
          speichern(); render();
        },
      }, 'Berechnen'));

    if (offen) { wurzel.append(form); return wurzel; }

    const e = L.ernaehrung(person, ziel);
    if (heute < L.addTage(L.START, 28) && ziel !== 'erhalt') {
      wurzel.append(el('div', { class: 'banner blau' }, 'Empfehlung: Iss die ersten 4 Wochen auf Erhalt und miss Gewicht und Taille. Danach entscheiden wir, ob ein Defizit überhaupt nötig ist.'));
    }
    wurzel.append(el('div', { class: 'karte' }, el('div', { class: 'leise' }, 'Ziel: ' + e.ziel + ' · Schätzwert für ' + fmt(person.gewicht) + ' kg'),
      el('div', { class: 'gewicht' }, e.kcal + ' kcal pro Tag'),
      el('div', { class: 'zahlen', style: 'margin-top:8px' },
        el('div', { class: 'zahl' }, el('b', {}, e.protein + ' g'), 'Protein'),
        el('div', { class: 'zahl' }, el('b', {}, e.kh + ' g'), 'Kohlenhydrate'),
        el('div', { class: 'zahl' }, el('b', {}, e.fett + ' g'), 'Fett'),
        el('div', { class: 'zahl' }, el('b', {}, '≈ ' + e.ballaststoffe + ' g'), 'Ballaststoffe')),
      el('div', { class: 'leise', style: 'margin-top:8px' }, 'Wasser: ca. ' + fmt(e.wasserL) + ' Liter pro Tag. Erhaltsbedarf geschätzt: ' + e.erhalt + ' kcal (Grundumsatz ' + e.grundumsatz + ').')));

    const trend = L.kalorienAnpassung(wochenMitAnzahl(), ziel);
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Passt das? Dein Gewichtsverlauf entscheidet'),
      el('div', { class: 'leise' }, 'Die Zahlen oben sind berechnet, nicht gemessen. Dein Wochenschnitt zeigt, ob sie stimmen.'),
      el('div', { class: trend.deltaKcal === 0 ? 'banner blau' : 'banner gelb' }, trend.text)));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Beispiel-Tag'),
      e.mahlzeiten.map((m) => el('div', { style: 'margin:10px 0' }, el('div', { class: 'zeile spreizen' }, el('b', {}, m.name), el('span', { class: 'leise' }, m.zeit)),
        el('div', {}, '≈ ' + m.kcal + ' kcal · ' + m.protein + ' g Protein · ' + m.kh + ' g KH · ' + m.fett + ' g Fett'),
        el('div', { class: 'leise' }, m.beispiel)))));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'So setzt du es um'), el('ul', { class: 'einfach' },
      el('li', {}, 'Sonntag vorkochen: Reis oder Kartoffeln, Hähnchen oder Hack, Gemüse in Dosen. Das deckt Mittag und Abend.'),
      el('li', {}, 'Zwischen 13 Uhr und dem Training liegen oft über 4 Stunden. Iss davor einen Snack (Skyr, Quark, Brot mit Pute, Banane).'),
      el('li', {}, 'Pro Mahlzeit 30–50 g Protein: Eier, Skyr, Quark, Hähnchen, Pute, Thunfisch, Lachs, Rind, Linsen, Tofu.'),
      el('li', {}, 'Nach dem Training in den nächsten 2 Stunden eine richtige Mahlzeit mit Kohlenhydraten und Protein.'),
      el('li', {}, 'Kalorien nur nach 2 Wochen Gewichtsverlauf anpassen, um ca. 150–200 kcal. Nie nach einem einzelnen Tag.'),
      el('li', {}, 'Den „Rettungsring“ kannst du nicht gezielt wegtrainieren. Er geht mit mäßigem Defizit, Krafttraining, viel Protein und Schlaf. Dein Fortschritt zeigt sich an der Taille.'))));

    const taille = letzter('Taille'); const hals = letzter('Hals');
    const bf = taille && hals ? L.koerperfettNavy(taille, hals, person.groesse) : null;
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Körperfett'),
      bf !== null ? el('div', {}, el('span', { class: 'gewicht' }, '≈ ' + fmt(bf) + ' %'), el('div', { class: 'leise' }, 'Navy-Formel aus Taille und Hals, Genauigkeit etwa ±3–4 Prozentpunkte. Taugt für den Verlauf, nicht für eine genaue Zahl.'))
        : el('div', { class: 'leise' }, 'Trage im Reiter „Verlauf“ Taille und Hals ein, dann zeigt die App eine Schätzung (Navy-Formel).')));
    wurzel.append(el('details', { class: 'karte' }, el('summary', {}, 'Meine Daten ändern'), form));
    wurzel.append(el('div', { class: 'leise' }, 'Keine Ernährungsberatung und kein Ersatz für Arzt oder Ernährungsberater. Bei Essstörungen oder Vorerkrankungen bitte ärztlich abklären.'));
    return wurzel;
  }

  // ---------- Rahmen ----------
  const TABS = [['training', '🏋️', 'Training', trainingAnsicht], ['ernaehrung', '🍽️', 'Ernährung', ernaehrungAnsicht], ['verlauf', '📈', 'Verlauf', verlaufAnsicht]];
  function render() {
    const tab = TABS.find((t) => t[0] === ui.tab) || TABS[0];
    const inhalt = document.getElementById('inhalt');
    inhalt.replaceChildren(tab[3]());
    document.getElementById('nav').replaceChildren(...TABS.map((t) => el('button', {
      class: t[0] === ui.tab ? 'aktiv' : '', onclick: () => { ui.tab = t[0]; ui.meldung = ''; render(); window.scrollTo(0, 0); },
    }, el('b', {}, t[1]), t[2])));
  }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
