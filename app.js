/* Oberfläche der Trainingsapp. Alle Daten bleiben im Browser (localStorage). */
(function () {
  'use strict';
  const L = window.Logik;
  let UEB = []; // Plan kommt aus dem Profil (Import); ohne Plan ist die Liste leer
  const KEY = 'trainer-karlo-v1';
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const TYP_NAME = { einstieg: 'Einstiegswoche', aufbau: 'Aufbauwoche', deload: 'Deload-Woche', spielwoche: 'Spielwoche' };
  const STATUS_NAME = { start: 'Start', steigern: 'Steigern', halten: 'Halten', senken: 'Leichter', deload: 'Deload', manuell: 'Manuell' };
  const MESSWERTE = { 'Körpergewicht': 'kg', 'Taille': 'cm', 'Hals': 'cm', 'Hüfte': 'cm', 'Sprunghöhe': 'cm' };
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  // Schlichte Linien-Symbole (24 × 24), Farbe kommt vom Reiter
  const ICONS = {
    training: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    fussball: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.500 2.500-1.300 4H9.800l-1.300-4zM12 3v5M15.500 10.500l5-1.500M14.200 14.500l3 4M9.800 14.500l-3 4M8.500 10.500l-5-1.500"/>',
    laufen: '<circle cx="14.500" cy="4.500" r="1.800"/><path d="M12 8l-3 3 3 2.500V19M12 8l3.500 2 2.500-1M9 11l-3.500 4M12 13.500l3.500 2 1.500 4.500"/>',
    radfahren: '<circle cx="6" cy="16" r="3.500"/><circle cx="18" cy="16" r="3.500"/><path d="M6 16l4-7h5l3 7M10 9l3.500 7M8.500 6.500H11"/>',
    reiten: '<g transform="rotate(180 12 12)"><path d="M5 20.500C2.500 10 5.500 3 12 3s9.500 7 7 17.500h-4.500c1-6 .5-11-2.500-11s-3.500 5-2.500 11z"/><circle cx="6.300" cy="10" r=".5"/><circle cx="17.700" cy="10" r=".5"/><circle cx="5.800" cy="15" r=".5"/><circle cx="18.200" cy="15" r=".5"/></g>',
    sport: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
    einstellungen: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    volleyball: '<circle cx="12" cy="12" r="9"/><path d="M12 3c2 3 2.5 6.5 0 9-2.5 2.5-6.5 3-9 2M12 12c3.5-1 6.5 0 9 3M12 12c-1 4-3 6.5-6 8"/>',
    verlauf: '<path d="M3 20h18M4 16l5-5 4 3 7-8"/>',
    ernaehrung: '<circle cx="12" cy="12" r="5.500"/><path d="M3 3v5.500a1.500 1.500 0 0 0 3 0V3M4.500 3v18M21 21V3c-2 1.500-3 4-3 7h3"/>',
  };
  /** Löschknopf mit zwei Tipps statt Systemdialog (confirm wird in eingebetteten Seiten und manchen Handy-Browsern blockiert) */
  function doppeltipp(klasse, text, scharfText, aktion, attrs) {
    let scharf = false; let timer = null;
    const k = el('button', Object.assign({ class: klasse }, attrs || {}), text);
    k.addEventListener('click', () => {
      if (!scharf) { scharf = true; k.textContent = scharfText; timer = setTimeout(() => { scharf = false; k.textContent = text; }, 5000); return; }
      clearTimeout(timer); scharf = false; k.textContent = text; aktion();
    });
    return k;
  }
  function icon(name) {
    const s = document.createElement('span');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
    return s;
  }

  // ---------- Speicher ----------
  let speicherOk = true; let speicherGrund = ''; let ladeHinweis = '';
  const leererStand = () => ({ haptik: true, rows: [], zurueckgestellt: [], profil: {}, sicherung: null, plan: null, einstellungen: null, spielplan: {}, einschraenkungen: [], ausdauerplan: {}, ausgefallen: {}, eingerichtet: false });
  /** Kopie von unlesbarem Speicherinhalt, damit der erste Speichervorgang ihn nicht überschreibt */
  function defektSichern(roh) {
    try { localStorage.setItem(KEY + '-defekt', roh); } catch (e) { /* egal */ }
    ladeHinweis = 'Die gespeicherten Daten waren nicht lesbar. Die App startet leer. Der alte Inhalt bleibt als Kopie im Browser erhalten (Schlüssel „' + KEY + '-defekt“).';
  }
  function laden() {
    let roh = null;
    try { roh = localStorage.getItem(KEY); } catch (e) { return leererStand(); }   // Speicher gesperrt: leer starten (Warnung kommt beim Speichern)
    if (roh === null || roh === '' || roh.trim() === 'null') return leererStand();
    let s = null;
    try { s = JSON.parse(roh); } catch (e) { defektSichern(roh); return leererStand(); }
    if (!s || typeof s !== 'object' || !Array.isArray(s.rows)) { defektSichern(roh); return leererStand(); }
    const t = L.zeilenTrennen(s.rows);   // Unbrauchbare Zeilen (falsches Datum, Texte statt Zahlen) nicht benutzen, aber behalten
    const zurueck = (Array.isArray(s.zurueckgestellt) ? s.zurueckgestellt : []).concat(t.schlecht);
    const p = Array.isArray(s.plan) && s.plan.length ? L.planPruefen(s.plan) : null;
    if (p && !p.plan) {   // Plan verletzt die Regeln (z. B. reservierter Name): nicht laden, aber Kopie behalten und sagen, warum
      try { localStorage.setItem(KEY + '-plan-defekt', JSON.stringify(s.plan)); } catch (e) { /* egal */ }
      ladeHinweis = (ladeHinweis ? ladeHinweis + ' ' : '') + 'Dein gespeicherter Trainingsplan ist ungültig (' + p.fehler[0] + ') und wurde nicht geladen. Eine Kopie bleibt im Browser erhalten. Importiere den Plan neu im Reiter Verlauf.';
    }
    const einschr = Array.isArray(s.einschraenkungen) ? s.einschraenkungen.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6).map((x) => x.slice(0, 160)) : [];
    const ap = {};
    if (s.ausdauerplan && typeof s.ausdauerplan === 'object') Object.keys(s.ausdauerplan).forEach((id) => {
      if (!L.SPORTARTEN[id] || L.SPORTARTEN[id].typ !== 'ausdauer') return;
      const r = L.ausdauerPlanPruefen(id, s.ausdauerplan[id]);
      if (r.plan) ap[id] = r.plan; else ladeHinweis = (ladeHinweis ? ladeHinweis + ' ' : '') + 'Dein gespeicherter Plan für ' + L.SPORTARTEN[id].name + ' ist ungültig (' + r.fehler[0] + ') und wurde nicht geladen. Importiere ihn neu.';
    });
    const aus = {};   // ausgefallene Trainings je Mannschaftssportart: nur gültige Datumsangaben, höchstens 60 je Sportart
    if (s.ausgefallen && typeof s.ausgefallen === 'object' && !Array.isArray(s.ausgefallen)) Object.keys(s.ausgefallen).forEach((id) => {
      if (!L.SPORTARTEN[id] || L.SPORTARTEN[id].typ !== 'mannschaft' || !Array.isArray(s.ausgefallen[id])) return;
      aus[id] = s.ausgefallen[id].filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-60);
    });
    // Wer schon Daten gespeichert hat, sieht den Einrichtungsbildschirm nicht noch einmal
    const alt = s.eingerichtet === true || t.gut.length > 0 || zurueck.length > 0 || !!s.einstellungen || !!s.plan;
    return { haptik: s.haptik !== false, rows: t.gut, zurueckgestellt: zurueck, profil: s.profil && typeof s.profil === 'object' ? s.profil : {}, sicherung: s.sicherung || null,
      plan: Array.isArray(s.plan) ? (s.plan.length ? (p && p.plan ? p.plan : null) : []) : null,
      einstellungen: s.einstellungen || null, spielplan: s.spielplan && typeof s.spielplan === 'object' ? s.spielplan : {}, einschraenkungen: einschr, ausdauerplan: ap, ausgefallen: aus, eingerichtet: alt };
  }
  /** Warnung ganz oben im aktuellen Reiter: Speichern gescheitert oder Hinweis vom Laden */
  function speicherBanner() {
    const inhalt = document.getElementById('inhalt'); if (!inhalt) return;
    let b = document.getElementById('speicherwarnung');
    const text = !speicherOk
      ? 'Achtung: Das Speichern hat nicht geklappt (' + speicherGrund + '). Deine letzten Eingaben gehen verloren, sobald du die App schließt. Exportiere deine Daten im Reiter Verlauf.'
      : ladeHinweis;
    if (!text) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'speicherwarnung'; b.setAttribute('role', 'alert'); inhalt.prepend(b); }
    b.className = 'banner ' + (speicherOk ? 'gelb' : 'rot'); b.textContent = text;
  }
  /** Schreibt alles in den Browserspeicher. -> true, wenn es geklappt hat; sonst erscheint die Warnung in jedem Reiter */
  function speichern() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); speicherOk = true; speicherGrund = ''; ladeHinweis = ''; }
    catch (e) {
      speicherOk = false;
      speicherGrund = e && e.name === 'QuotaExceededError' ? 'der Speicher des Browsers ist voll' : 'der Browser erlaubt hier kein Speichern, z. B. im privaten Modus';
    }
    speicherBanner();
    return speicherOk;
  }
  // Gleich beim Start prüfen, ob Speichern überhaupt geht (privater Modus), damit die Warnung nicht erst nach dem ersten Eintrag kommt
  try { localStorage.setItem(KEY + '-probe', '1'); localStorage.removeItem(KEY + '-probe'); }
  catch (e) { speicherOk = false; speicherGrund = e && e.name === 'QuotaExceededError' ? 'der Speicher des Browsers ist voll' : 'der Browser erlaubt hier kein Speichern, z. B. im privaten Modus'; }
  const S = laden();
  // ---------- Haptik ----------
  // Vibration gibt es nur, wo der Browser sie kann (Android). Safari auf dem iPhone kann es nicht:
  // dort bleibt es bei der sichtbaren Rückmeldung (Eindrücken, Aufleuchten) aus dem Stylesheet.
  const kannVibrieren = typeof navigator.vibrate === 'function';
  document.addEventListener('touchstart', () => {}, { passive: true }); // damit :active auf dem iPhone sofort greift
  function haptik(art) {
    if (S.haptik === false || !kannVibrieren) return;
    try { navigator.vibrate(L.haptikMuster(art)); } catch (e) { /* egal */ }
  }
  if (S.plan) UEB = S.plan;
  L.setzeEinstellungen(S.einstellungen);
  const heute = L.heuteIso();
  // Krafttage kommen aus den Einstellungen (Standard Mo, Mi, Do); Volleyball-Tage ebenso (Standard Di, Fr)
  const kraftWT = () => L.kraftTageIdx();
  const spiele = () => L.SPORT_IDS.filter((id) => L.SPORTARTEN[id].typ === 'mannschaft' && L.einstellungen().module[id]).flatMap((id) => S.spielplan[id] || []);
  const naechsterKrafttag = (d) => { const t = kraftWT(); if (!t.length) return d; while (!t.includes(L.wochentag(d))) d = L.addTage(d, 1); return d; };
  const ersterReiter = () => L.reiterIds()[0];
  const ui = { planModus: false, uebEdit: null, tab: ersterReiter(), datum: naechsterKrafttag(heute), offen: {}, auf: {}, alt: {}, meldung: '', planText: '', planPruefung: null, planOffen: false, monat: heute.slice(0, 7), verlaufUebung: null, zeitraum: { modus: 'alles', ref: null }, uebungenOffen: false, mArt: 'Training', sport: null, planNeu: {}, planVersatz: {}, ausdauerEdit: {}, ausdauerAlle: {}, ausfall: null };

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
  const zahl = (s) => { const r = L.leseZahl(s); return r.wert === undefined ? null : r.wert; };   // null = leer oder keine Zahl
  /** Vor dem Speichern prüfen: Fehler blockieren, Warnungen brauchen ein zweites Tippen auf „Trotzdem speichern“.
      Gibt eine Funktion zurück: (fehlerListe, warnListe) -> true, wenn gespeichert werden darf. */
  function torFuer(box, knopf, normalText) {
    let bestaetigt = '';
    return (fehlerListe, warnListe) => {
      const zeige = (klasse, text) => { box.hidden = false; box.className = 'banner ' + klasse; box.textContent = text; };
      if (fehlerListe.length) { bestaetigt = ''; knopf.textContent = normalText; zeige('rot', fehlerListe.join(' ')); return false; }
      const w = warnListe.join(' ');
      if (w && bestaetigt !== w) { bestaetigt = w; knopf.textContent = 'Trotzdem speichern'; zeige('gelb', w + ' Stimmt das? Dann tippe auf „Trotzdem speichern“.'); return false; }
      box.hidden = true; return true;
    };
  }
  const fmt = L.fmt;
  const datumKurz = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';
  const datumMitJahr = (d) => datumKurz(d) + (d.slice(0, 4) === heute.slice(0, 4) ? '' : d.slice(0, 4));   // Jahr nur, wenn es nicht das laufende ist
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
    const karte = el('div', { class: 'karte uebung' + (gespeichert.length ? ' fertig' : '') });
    const neu = () => { karte.replaceWith(uebungKarte(cfg, datum)); fortschrittNeu(); };
    const mitHoehe = L.hatHoehe(cfg);
    const hoeheLetzte = mitHoehe ? L.letzteHoehe(S.rows, cfg.name, L.addTage(datum, -1)) : undefined;
    const koerper = cfg.schritt_kg === null; // Körpergewichtsübung ohne kg-Steigerung (Dead Bug, Box Jumps, Drop-Landings)

    // Eingetragene Übung: standardmäßig eine Zeile mit Name und Ergebnis, Antippen klappt die Karte auf
    const zu = gespeichert.length && !ui.offen[id] && !ui.auf[id];
    const ergebnis = gespeichert.length
      ? (koerper ? gespeichert.map((r) => r.reps).join('/') + ' Wdh.' + (mitHoehe && gespeichert[0].gewicht > 0 ? ' · ' + fmt(gespeichert[0].gewicht) + ' cm' : '') : gewichtText(cfg, gespeichert[0].gewicht) + ' × ' + gespeichert.map((r) => r.reps).join('/')) : '';
    const kopf = gespeichert.length && !ui.offen[id]
      ? el('button', { class: 'kopf', 'aria-expanded': String(!zu), onclick: () => { ui.auf[id] = !ui.auf[id]; neu(); } },
        el('h2', {}, cfg.name), el('span', { class: 'ergebnis' }, speicherOk ? '✓ ' : '⚠ nicht gespeichert · ', ergebnis, el('span', { class: 'pfeil' }, zu ? '▾' : '▴')))
      : el('div', { class: 'zeile spreizen' }, el('h2', {}, cfg.name),
        koerper && emp.status !== 'deload' ? null : el('span', { class: 'badge ' + emp.status }, STATUS_NAME[emp.status]));
    karte.append(kopf);
    if (zu) {
      if (gespeichert.some((r) => L.schmerz(r.notiz))) karte.append(el('div', { class: 'banner rot' }, 'Schmerz notiert: nicht steigern, Belastung anpassen. Karte antippen für den ganzen Hinweis.'));
      return karte;
    }
    const paar = paarFuer(cfg.name);
    const anderes = paar ? paar.find((n) => n !== cfg.name) : null;
    const tauschKnopf = paar ? el('button', { class: 'tausch', onclick: () => { ui.alt[paar[0]] = anderes === paar[0] ? paar[0] : anderes; render(); } }, '⇄ ' + anderes) : null;
    if (koerper) {
      // Zahl zuerst: Sätze × Wiederholungen, „Körpergewicht“ nur als kleines Etikett
      karte.append(el('div', { class: 'gewicht' }, emp.wdh), el('div', { class: 'zeile spreizen' }, el('div', { class: 'leise' }, hoeheLetzte !== undefined ? (hoeheLetzte ? 'Zuletzt ' + fmt(hoeheLetzte) + ' cm' : 'Körpergewicht · Höhe beim Eintragen') : 'Körpergewicht'), tauschKnopf));
    } else {
      karte.append(el('div', { class: 'gewicht' }, emp.gewicht === null ? (cfg.unterstuetzt ? 'Unterstützung wählen' : 'Startgewicht wählen') : gewichtText(cfg, emp.gewicht)),
        el('div', { class: 'zeile spreizen' }, el('div', { class: 'leise' }, 'Ziel: ', emp.wdh), tauschKnopf));
      if (!gespeichert.length && emp.status !== 'start') karte.append(el('div', { class: 'leise' }, emp.kurz || emp.hinweis));
    }

    if (gespeichert.length) {
      if (!koerper) {
        const nach = L.empfehlung(cfg, L.verlaufFuer(S.rows, cfg.name), L.addTage(datum, 7));
        karte.append(el('div', { class: 'leise' }, 'Nächstes Mal: ', nach.gewicht === null ? '–' : gewichtText(cfg, nach.gewicht),
          nach.status === 'deload' ? ' (Deload-Woche)' : ''));
      }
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
      const g = koerper ? null : el('input', { type: 'text', inputmode: 'decimal', placeholder: emp.gewicht === null ? 'kg' : fmt(L.anzeigeWert(cfg, emp.gewicht)), value: alt ? String(L.anzeigeWert(cfg, alt.gewicht)).replace('.', ',') : '', 'aria-label': 'Gewicht Satz ' + (i + 1) });
      const r = el('input', { type: 'text', inputmode: 'numeric', placeholder: String(cfg.wdh_max), value: alt && alt.reps !== null ? String(alt.reps) : '', 'aria-label': 'Wiederholungen Satz ' + (i + 1) });
      const p = el('select', { 'aria-label': 'RPE Satz ' + (i + 1) }, el('option', { value: '' }, 'RPE'),
        [6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((x) => el('option', { value: x, selected: alt && alt.rpe === x }, fmt(x))));
      const z = el('div', { class: 'satz' + (koerper ? ' ohne' : '') }, el('span', { class: 'nr' }, i + 1), g, r, p);
      zeilen.push({ g, r, p });
      return z;
    };
    const liste = el('div', {});
    for (let i = 0; i < anzahl; i++) liste.append(satzZeile(i, gespeichert[i]));

    const schnell = koerper ? null : el('input', { type: 'text', inputmode: 'decimal', placeholder: 'kg', value: emp.gewicht === null ? '' : String(L.anzeigeWert(cfg, emp.gewicht)).replace('.', ',') });
    if (cfg.unterstuetzt) panel.append(el('div', { class: 'banner blau' }, 'Maschine: Unterstützung in kg eintragen (0 = ohne Hilfe, Zusatzlast mit Minus, z. B. -2,5). Weniger Unterstützung = Fortschritt.'));
    const hoehe = mitHoehe ? el('input', { type: 'text', inputmode: 'decimal', placeholder: 'cm', 'aria-label': 'Höhe in cm',
      value: gespeichert.length && gespeichert[0].gewicht > 0 ? String(gespeichert[0].gewicht).replace('.', ',') : (hoeheLetzte ? String(hoeheLetzte).replace('.', ',') : '') }) : null;
    if (koerper) {
      if (hoehe) panel.append(el('label', {}, 'Höhe der Box in cm (für alle Sätze)'), hoehe);
      panel.append(el('button', { class: 'knopf voll', onclick: () => { zeilen.forEach((z) => { z.r.value = String(cfg.wdh_max); }); haptik('leicht'); } }, 'Alle Sätze wie geplant'),
        el('label', {}, 'Oder pro Satz: Wiederholungen · RPE (optional)'), liste,
        el('button', { class: 'text', onclick: () => { const i = zeilen.length; liste.append(satzZeile(i, null)); } }, '+ Satz'));
    } else panel.append(
      el('label', {}, cfg.unterstuetzt ? 'Schnell: Unterstützung angeben, alle Sätze wie geplant geschafft' : 'Schnell: Gewicht angeben, alle Sätze wie geplant geschafft'),
      el('div', { class: 'zeile' }, schnell,
        el('button', {
          class: 'knopf', onclick: () => {
            const r = L.leseZahl(schnell.value);
            const p = r.wert === undefined ? { fehler: r.fehler || 'Bitte ein Gewicht eingeben.' } : L.pruefeGewicht(r.wert, { unterstuetzt: !!cfg.unterstuetzt });
            if (p.fehler) { fehler.hidden = false; fehler.className = 'banner rot'; fehler.textContent = p.fehler; schnell.focus(); return; }
            fehler.hidden = true;
            zeilen.forEach((z) => { z.g.value = String(r.wert).replace('.', ','); z.r.value = String(cfg.wdh_max); });
            haptik('leicht');
          },
        }, 'Übernehmen')),
      el('label', {}, 'Oder pro Satz: Gewicht · Wiederholungen · RPE (optional)'), liste,
      el('button', { class: 'text', onclick: () => { const i = zeilen.length; liste.append(satzZeile(i, null)); } }, '+ Satz'));
    const notiz = el('textarea', { rows: 2, placeholder: 'Notiz (z. B. Knie ok, Technik unsauber, Schmerz …)', value: (gespeichert[0] && gespeichert[0].notiz) || '' });
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const speicherKnopf = el('button', { class: 'knopf voll' }, 'Speichern');
    const tor = torFuer(fehler, speicherKnopf, 'Speichern');
    panel.append(el('label', {}, 'Notiz'), notiz, fehler);
    speicherKnopf.addEventListener('click', () => {
      // Bisheriger Bestwert (aus früheren Einheiten), für die Warnung bei auffällig hohen Gewichten
      const bisherMax = Math.max(0, ...verlauf.filter((v) => v.datum !== datum).flatMap((v) => v.saetze.map((x) => x.gewicht)).filter((x) => typeof x === 'number' && isFinite(x)));
      const neue = []; const f = []; const w = [];
      const hoeheR = hoehe ? L.leseZahl(hoehe.value) : { leer: true };
      if (hoeheR.fehler) f.push('Höhe: ' + hoeheR.fehler);
      else if (hoeheR.wert !== undefined && (hoeheR.wert < 10 || hoeheR.wert > 200)) f.push('Die Höhe der Box muss zwischen 10 und 200 cm liegen (eingegeben: ' + fmt(hoeheR.wert) + ').');
      zeilen.forEach((z, i) => {
        const nr = 'Satz ' + (i + 1) + ': ';
        const gR = z.g ? L.leseZahl(z.g.value) : { leer: true };
        const rR = L.leseZahl(z.r.value);
        if (gR.fehler) { f.push(nr + 'Gewicht: ' + gR.fehler); return; }
        if (rR.fehler) { f.push(nr + 'Wiederholungen: ' + rR.fehler); return; }
        if (gR.leer && rR.leer) return;                                   // ganz leere Zeile: überspringen
        if (rR.leer) { f.push(nr + 'Die Wiederholungen fehlen.'); return; }
        let g = gR.wert;
        if (g === undefined) {
          if (hoeheR.wert !== undefined) g = hoeheR.wert;
          else if (cfg.schritt_kg === null || emp.gewicht === 0) g = 0;
          else { f.push(nr + 'Das Gewicht fehlt.'); return; }
        } else if (!koerper) {
          const p = L.pruefeGewicht(g, { unterstuetzt: !!cfg.unterstuetzt, bisherMax });
          if (p.fehler) { f.push(nr + p.fehler); return; }
          if (p.warnung) w.push(p.warnung);
        }
        const pr = L.pruefeReps(rR.wert, { wdhMax: cfg.wdh_max });
        if (pr.fehler) { f.push(nr + pr.fehler); return; }
        if (pr.warnung) w.push(nr + pr.warnung);
        neue.push({ datum, uebung: cfg.name, satz: neue.length + 1, gewicht: L.speicherWert(cfg, g), reps: rR.wert,
          rpe: z.p.value === '' ? null : Number(z.p.value), notiz: '' });
      });
      if (!f.length && !neue.length) f.push('Trage mindestens einen Satz ein.');
      if (!tor(f, [...new Set(w)])) return;
      neue[0].notiz = notiz.value.trim();
      S.rows = S.rows.filter((r) => !(r.uebung === cfg.name && r.datum === datum)).concat(neue);
      speichern(); haptik('ok'); ui.offen[id] = false; neu();
    });
    panel.append(speicherKnopf);
    // Falsch eingetragen (z. B. am falschen Tag): Eintrag dieser Übung an diesem Tag wieder austragen
    if (gespeichert.length) {
      // Zwei Tipps statt Systemdialog (confirm wird in eingebetteten Seiten und manchen Handy-Browsern blockiert)
      const loeschen = el('button', { class: 'knopf rot voll', style: 'margin-top:8px' }, 'Eintrag löschen');
      let scharf = false;
      loeschen.addEventListener('click', () => {
        if (!scharf) {
          scharf = true; loeschen.textContent = 'Wirklich löschen? Nochmal tippen (' + gespeichert.length + ' Sätze, ' + datumKurz(datum) + ')';
          setTimeout(() => { scharf = false; loeschen.textContent = 'Eintrag löschen'; }, 5000);
          return;
        }
        S.rows = S.rows.filter((r) => !(r.uebung === cfg.name && r.datum === datum));
        speichern(); haptik('doppelt'); ui.offen[id] = false; ui.auf[id] = false; neu();
      });
      panel.append(loeschen);
    }
    karte.append(panel);
    return karte;
  }

  // Spielplan (fest) plus selbst eingetragene Spiele (Reiter Volleyball), ein Eintrag pro Spiel
  function alleSpiele(id) {
    const SPIELE = S.spielplan[id] || [];   // Spielplan kommt aus dem Profil
    const fest = new Set(SPIELE.map((x) => x.datum));
    const eigene = S.rows.filter((r) => r.uebung === L.SPORTARTEN[id].arten.Spiel && !fest.has(r.datum))
      .map((r) => ({ datum: r.datum, ...L.spielNotizLesen(r.notiz), eigen: true }));
    return SPIELE.concat(eigene).sort((a, b) => (a.datum < b.datum ? -1 : 1));
  }
  const spielText = (x, mitDatum) => (mitDatum ? TAGE[L.wochentag(x.datum)] + ' ' + datumMitJahr(x.datum) + ' · ' : '') +
    [x.heim === null ? null : (x.heim ? 'Heim' : 'Auswärts'), x.gegner || (x.eigen ? 'eigener Eintrag' : '')].filter(Boolean).join(' · ');

  /** „3 von 10 eingetragen“ samt Balken im Kopf der Tagesansicht, wird nach jedem Eintrag neu gerechnet */
  function fortschrittNeu() {
    const f = document.querySelector('.fortschritt');
    if (!f) return;
    const heutige = sichtbareUebungen(TAGE[L.wochentag(ui.datum)]);
    const fertig = heutige.filter((u) => S.rows.some((r) => r.uebung === u.name && r.datum === ui.datum)).length;
    f.querySelector('.fortschritt-text').textContent = fertig + ' von ' + heutige.length + ' eingetragen';
    f.querySelector('.fortschritt-balken div').style.width = (heutige.length ? Math.round(100 * fertig / heutige.length) : 0) + '%';
    f.classList.toggle('komplett', fertig === heutige.length);
  }

  // ---------- Plan in der App bearbeiten (Übungen ändern, hinzufügen, löschen, verschieben) ----------
  /** Übernimmt eine neue Übungsliste (geprüft wie beim Import). -> Fehlertext oder null */
  function planUebernehmen(liste) {
    if (!liste.length) { S.plan = []; UEB = []; speichern(); return null; }
    const r = L.planPruefen(liste);
    if (r.fehler.length) return r.fehler.join(' ');
    S.plan = r.plan; UEB = r.plan; speichern();
    return null;
  }
  const uebungArt = (u) => (u && u.schritt_kg === null ? 'koerper' : u && u.unterstuetzt ? 'hilfe' : 'gewicht');
  const uebungKurz = (u) => u.saetze + ' × ' + (u.wdh_min === u.wdh_max ? u.wdh_min : u.wdh_min + '–' + u.wdh_max) + (u.schritt_kg === null ? ' · Körpergewicht' : u.unterstuetzt ? ' · Hilfsmaschine' : ' · +' + fmt(u.schritt_kg) + ' kg');

  /** Formular für eine bestehende Übung (alt) oder eine neue (alt = null, tag vorbelegt) */
  function uebungFormular(alt, tag) {
    const hatEintraege = !!alt && S.rows.some((r) => r.uebung === alt.name);
    const tage = TAGE.filter((t) => L.einstellungen().kraftTage.includes(t) || t === tag);
    const name = el('input', { type: 'text', maxlength: 60, placeholder: 'z. B. Kniebeuge', value: alt ? alt.name : '', disabled: hatEintraege, 'aria-label': 'Name der Übung' });
    const tagWahl = el('select', { 'aria-label': 'Trainingstag' }, tage.map((t) => el('option', { value: t }, t)));
    tagWahl.value = tag;
    const zahl = (wert, platz) => el('input', { type: 'text', inputmode: 'numeric', placeholder: platz, value: wert === undefined ? '' : String(wert) });
    const saetze = zahl(alt ? alt.saetze : 3, 'Sätze');
    const wMin = zahl(alt ? alt.wdh_min : 6, 'von');
    const wMax = zahl(alt ? alt.wdh_max : 8, 'bis');
    const art = el('select', { 'aria-label': 'Art der Übung' },
      el('option', { value: 'gewicht' }, 'Mit Gewicht'), el('option', { value: 'koerper' }, 'Körpergewicht oder Sprung (ohne kg)'), el('option', { value: 'hilfe' }, 'Hilfsmaschine (Unterstützung sinkt)'));
    art.value = uebungArt(alt);
    const schritt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'z. B. 2,5', value: alt && alt.schritt_kg ? fmt(alt.schritt_kg) : '2,5' });
    const schrittBlock = el('div', {}, el('label', {}, 'Steigerung pro Schritt (kg)'), schritt);
    const zeigeSchritt = () => { schrittBlock.hidden = art.value === 'koerper'; };
    art.addEventListener('change', zeigeSchritt); zeigeSchritt();
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const knopf = el('button', { class: 'knopf voll' }, alt ? 'Änderung speichern' : 'Übung hinzufügen');
    const aus = (text) => { fehler.hidden = false; fehler.textContent = text; return false; };
    knopf.addEventListener('click', () => {
      const n = name.value.trim();
      if (!n) return aus('Der Name fehlt.');
      const ganz = (feld, label, lo, hi) => { const r = L.leseZahl(feld.value); if (r.leer || r.fehler || !Number.isInteger(r.wert) || r.wert < lo || r.wert > hi) { aus(label + ' muss eine ganze Zahl von ' + lo + ' bis ' + hi + ' sein.'); return null; } return r.wert; };
      const sa = ganz(saetze, 'Sätze', 1, 10); if (sa === null) return;
      const mi = ganz(wMin, 'Wiederholungen „von“', 1, 50); if (mi === null) return;
      const ma = ganz(wMax, 'Wiederholungen „bis“', 1, 50); if (ma === null) return;
      if (mi > ma) return aus('„von“ darf nicht größer als „bis“ sein.');
      const neu = { name: n, tag: tagWahl.value, saetze: sa, wdh_min: mi, wdh_max: ma, schritt_kg: null };
      if (art.value !== 'koerper') {
        const r = L.leseZahl(schritt.value);
        if (r.leer || r.fehler || r.wert < 0.25 || r.wert > 20) return aus('Die Steigerung muss zwischen 0,25 und 20 kg liegen.');
        neu.schritt_kg = r.wert;
        if (art.value === 'hilfe') neu.unterstuetzt = true;
      }
      const liste = UEB.map((u) => ({ ...u }));
      if (alt) {
        const i = UEB.indexOf(alt);
        if (neu.tag === alt.tag) liste[i] = neu; else { liste.splice(i, 1); liste.push(neu); }   // anderer Tag: ans Ende des neuen Tages
      } else liste.push(neu);
      const f = planUebernehmen(liste);
      if (f) return aus(f);
      ui.uebEdit = null; ui.meldung = alt ? 'Änderung gespeichert.' : 'Übung hinzugefügt.'; render();
    });
    const abbrechen = el('button', { class: 'knopf leise voll', style: 'margin-top:8px', onclick: () => { ui.uebEdit = null; render(); } }, 'Abbrechen');
    const loeschen = alt ? doppeltipp('knopf rot voll', 'Übung löschen', 'Wirklich löschen? Nochmal tippen' + (hatEintraege ? ' (Einträge bleiben im Log)' : ''), () => {
      const f = planUebernehmen(UEB.filter((u) => u !== alt).map((u) => ({ ...u })));
      if (f) return aus(f);
      ui.uebEdit = null; ui.meldung = 'Übung gelöscht.'; render();
    }, { style: 'margin-top:8px' }) : null;
    return el('div', { class: 'karte' }, el('h2', {}, alt ? 'Übung bearbeiten' : 'Neue Übung'),
      hatEintraege ? el('div', { class: 'leise' }, 'Der Name bleibt, solange es Einträge gibt, sonst geht der Verlauf verloren. Zum Umbenennen: Übung löschen und neu anlegen.') : null,
      el('label', {}, 'Name'), name, el('label', {}, 'Trainingstag'), tagWahl,
      el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, el('label', {}, 'Sätze'), saetze), el('div', { style: 'flex:1' }, el('label', {}, 'Wdh. von'), wMin), el('div', { style: 'flex:1' }, el('label', {}, 'bis'), wMax)),
      el('label', {}, 'Art'), art, schrittBlock, fehler, knopf, abbrechen, loeschen);
  }

  /** Plan-Modus eines Tages: Liste mit Bearbeiten und Reihenfolge, dazu „Übung hinzufügen“ */
  function planTagBearbeiten(tag) {
    const wurzel = el('div', {});
    if (ui.meldung) { wurzel.append(el('div', { class: 'banner blau' }, ui.meldung)); ui.meldung = ''; }
    const liste = UEB.filter((u) => u.tag === tag);
    if (ui.uebEdit && ui.uebEdit.neu) { wurzel.append(uebungFormular(null, ui.uebEdit.tag)); return wurzel; }
    liste.forEach((u, i) => {
      if (ui.uebEdit && ui.uebEdit.name === u.name) { wurzel.append(uebungFormular(u, u.tag)); return; }
      const verschieben = (richtung) => {
        const nachbar = liste[i + richtung]; if (!nachbar) return;
        const l = UEB.map((x) => ({ ...x })); const a = UEB.indexOf(u); const b = UEB.indexOf(nachbar);
        [l[a], l[b]] = [l[b], l[a]];
        planUebernehmen(l); render();
      };
      wurzel.append(el('div', { class: 'karte' }, el('div', { class: 'zeile spreizen' },
        el('div', {}, el('h2', {}, u.name), el('div', { class: 'leise' }, uebungKurz(u))),
        el('div', { class: 'zeile' },
          el('button', { class: 'knopf leise', 'aria-label': u.name + ' nach oben', disabled: i === 0, onclick: () => verschieben(-1) }, '▲'),
          el('button', { class: 'knopf leise', 'aria-label': u.name + ' nach unten', disabled: i === liste.length - 1, onclick: () => verschieben(1) }, '▼'))),
        el('button', { class: 'knopf leise voll', style: 'margin-top:8px', onclick: () => { ui.uebEdit = { name: u.name }; render(); } }, 'Bearbeiten')));
    });
    if (!liste.length) wurzel.append(el('div', { class: 'banner gelb' }, 'Für ' + tag + ' gibt es noch keine Übung.'));
    if (!ui.uebEdit) wurzel.append(el('button', { class: 'knopf voll', onclick: () => { ui.uebEdit = { neu: true, tag }; render(); } }, '＋ Übung hinzufügen'));
    return wurzel;
  }

  function trainingAnsicht() {
    const wurzel = el('div', {});
    ui.datum = naechsterKrafttag(ui.datum);
    const typ = L.wochentyp(ui.datum);
    const mo = L.montag(ui.datum);
    wurzel.append(el('div', { class: 'zeile spreizen' },
      el('div', {}, el('h1', {}, 'Training'), el('div', { class: 'leise' }, 'KW ' + kw(mo) + ' · ' + datumKurz(mo) + '–' + datumKurz(L.addTage(mo, 6)))),
      el('span', { class: 'badge ' + (typ === 'deload' || typ === 'spielwoche' ? 'deload' : '') }, TYP_NAME[typ])));

    const wiegen = L.wiegenHinweis(S.rows, heute);
    if (wiegen) wurzel.append(el('div', { class: 'banner blau' }, el('div', {}, wiegen),
      el('button', { class: 'knopf', style: 'margin-top:8px', onclick: () => { ui.tab = 'verlauf'; ui.meldung = ''; render(); const k = document.getElementById('koerperwerte'); if (k) k.scrollIntoView(); } }, 'Jetzt wiegen')));

    wurzel.append(el('div', { class: 'zeile' },
      el('button', { class: 'knopf leise', 'aria-label': 'Vorherige Woche', onclick: () => { ui.datum = L.addTage(ui.datum, -7); render(); } }, '◀'),
      el('div', { class: 'chips', style: 'flex:1' }, kraftWT().map((i) => {
        const t = TAGE[i]; const d = L.addTage(mo, i);
        return el('button', { class: 'chip' + (d === ui.datum ? ' aktiv' : '') + (d === heute ? ' heute' : ''), onclick: () => { ui.datum = d; render(); } },
          t, el('small', {}, datumKurz(d)));
      })),
      el('button', { class: 'knopf leise', 'aria-label': 'Nächste Woche', onclick: () => { ui.datum = L.addTage(ui.datum, 7); render(); } }, '▶')));

    if (typ === 'deload') wurzel.append(el('div', { class: 'banner gelb' }, 'Deload: Gewichte halten, ca. 40 % weniger Sätze.'));
    if (typ === 'spielwoche') wurzel.append(el('div', { class: 'banner gelb' }, 'Spielwoche: Mittwoch Beine leicht (Gewicht halten, weniger Sätze).'));
    const beinHinweis = L.ausdauerVorBeintag(S.rows, ui.datum);
    if (beinHinweis) wurzel.append(el('div', { class: 'banner gelb' }, beinHinweis));
    if (!kraftWT().length) return wurzel;
    if (typ === 'einstieg') wurzel.append(el('div', { class: 'banner blau' }, 'Einstieg: Wähle Gewichte, mit denen du sauber arbeitest (2–3 Wdh. in Reserve).'));

    const wt = L.wochentag(ui.datum);
    const tag = TAGE[wt];
    // Tagesnamen gibt es nur im Beispiel-Plan; sonst steht nur der Wochentag da
    const titel = L.einstellungen().tagesnamen[tag] || null;
    const heutige = sichtbareUebungen(tag);
    wurzel.append(el('div', { class: 'zeile spreizen' }, el('div', { class: 'leise' }, TAGE[wt] + (titel ? ' · ' + titel : '')),
      el('button', { class: 'text', onclick: () => { ui.planModus = !ui.planModus; ui.uebEdit = null; render(); } }, ui.planModus ? 'Fertig' : '✎ Plan bearbeiten')));
    if (ui.planModus) { wurzel.append(planTagBearbeiten(tag)); return wurzel; }
    if (heutige.length) wurzel.append(el('div', { class: 'fortschritt' }, el('div', { class: 'fortschritt-text leise' }), el('div', { class: 'fortschritt-balken' }, el('div', {}))));
    if (!UEB.length) wurzel.append(el('div', { class: 'banner gelb' }, 'Es ist noch kein Trainingsplan eingerichtet. Importiere deinen Plan im Reiter Verlauf unter „Plan ändern“.'));
    else if (!heutige.length) wurzel.append(el('div', { class: 'banner gelb' }, 'Für ' + tag + ' ist im Plan keine Übung eingetragen. Ändere den Plan im Reiter Verlauf oder die Krafttage in den Einstellungen.'));
    heutige.forEach((u) => wurzel.append(uebungKarte(u, ui.datum)));
    setTimeout(fortschrittNeu, 0);   // erst nach dem Einfügen in die Seite
    return wurzel;
  }

  // ---------- Mannschaftssport (Volleyball, Fußball, Reiten) ----------
  const WARMUPS = {
    volleyball: () => window.WARMUP_PHASEN || [], fussball: () => window.WARMUP_FUSSBALL || [],
    laufen: () => window.WARMUP_LAUFEN || [], radfahren: () => window.WARMUP_RADFAHREN || [] };

  /** Warm-up und Kräftigung vor dem Training: eine Karte mit Überschrift, dann eine Karte pro Phase */
  function warmupKarten(id) {
    const phasen = WARMUPS[id] ? WARMUPS[id]() : [];
    if (!phasen.length) return [];
    const summe = phasen.reduce((a, ph) => a + (ph.minuten || 0), 0);
    return [el('div', { class: 'karte' }, el('h2', {}, 'Warm-up und Kräftigung (ca. ' + summe + ' Min.)'),
      el('div', { class: 'leise' }, 'Vor dem Training, ohne Geräte (höchstens ein Mini-Band, jede Übung geht auch ohne). Die Zahlen sind Richtwerte. Nur so tief und so schnell, wie es schmerzfrei bleibt. Bei Beschwerden Physio fragen.'),
      (id === 'volleyball' || id === 'fussball') ? el('div', { class: 'leise', style: 'margin-top:6px' }, 'Kräftigung: vor dem Training 2 Sätze, vor dem Spiel nur 1 leichten Satz (höchstens RPE 6). Nie bis zur Erschöpfung.') : null)]
      .concat(phasen.map((ph) => el('div', { class: 'karte' },
        el('div', { class: 'zeile spreizen' }, el('h2', {}, ph.name), el('span', { class: 'badge' }, ph.zeit || 'ca. ' + ph.minuten + ' Min.')),
        ph.uebungen.map((u) => el('div', { class: 'warm' }, el('div', { class: 'zeile spreizen' }, el('b', {}, u.name), el('span', { class: 'leise' }, u.dosis)),
          el('div', { class: 'leise' }, u.hinweis))))));
  }

  /** Regelmäßige Trainings stehen fertig zum Eintragen da (Dauer vorbelegt, RPE wählen, speichern) oder „fiel aus“ mit einer Alternative.
      Nichts wird automatisch eingetragen: kein Eintrag heißt kein Training. */
  function trainingKarten(id) {
    const sp = L.SPORTARTEN[id];
    const karten = [];
    const spieleAlle = alleSpiele(id);
    const neuerEintrag = (d, min, rpe) => {
      S.rows = S.rows.filter((r) => !(r.datum === d && r.uebung === sp.arten.Training))
        .concat({ datum: d, uebung: sp.arten.Training, satz: 1, gewicht: 0, reps: min, rpe, notiz: '' });
      speichern(); haptik('ok'); ui.meldung = 'Gespeichert: ' + sp.name + '-Training am ' + datumKurz(d); render();
    };
    // Nach „fiel aus“: Alternative (nur für heute und später, für vergangene Tage ist sie sinnlos)
    if (ui.ausfall && ui.ausfall.id === id && ui.ausfall.datum >= heute) {
      const a = ui.ausfall; const e = L.trainingErsatz(id, a.datum, S.rows, spieleAlle);
      karten.push(el('div', { class: 'karte' }, el('h2', {}, 'Training ' + datumKurz(a.datum) + ' fiel aus. Alternative: ' + e.titel),
        el('div', {}, e.text), el('div', { class: 'leise', style: 'margin-top:6px' }, 'Ein Vorschlag nach festen Regeln, kein Muss. Bei Schmerzen abbrechen und Physio fragen.'),
        el('div', { class: 'zeile', style: 'margin-top:8px' },
          el('button', { class: 'knopf leise', style: 'flex:1', onclick: () => { ui.ausfall = null; render(); } }, 'Verstanden'),
          el('button', { class: 'knopf leise', style: 'flex:1', onclick: () => {
            S.ausgefallen[id] = (S.ausgefallen[id] || []).filter((x) => x !== a.datum); ui.ausfall = null; speichern(); render();
          } }, 'Rückgängig'))));
    }
    const offen = L.offeneTrainings(S.rows, id, heute, spieleAlle, S.ausgefallen[id] || []);
    if (!offen.length) return karten;
    const zeilen = offen.map((d) => {
      const dauer = el('input', { type: 'text', inputmode: 'numeric', value: String(L.TRAINING_STANDARD_MIN), 'aria-label': 'Dauer des Trainings in Minuten' });
      const rpeWahl = el('select', { 'aria-label': 'RPE des Trainings' }, el('option', { value: '' }, 'RPE'), [2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => el('option', { value: x }, String(x))));
      const fehler = el('div', { class: 'banner rot', hidden: true });
      const knopf = el('button', { class: 'knopf', style: 'flex:1' }, 'Eintragen');
      knopf.addEventListener('click', () => {
        const r = L.leseZahl(dauer.value);
        if (r.fehler || r.leer || !Number.isInteger(r.wert) || r.wert < 1 || r.wert > 300) { fehler.hidden = false; fehler.textContent = 'Die Dauer muss eine ganze Zahl von 1 bis 300 Minuten sein.'; return; }
        neuerEintrag(d, r.wert, rpeWahl.value ? Number(rpeWahl.value) : null);
      });
      const aus = el('button', { class: 'knopf leise', style: 'flex:1', onclick: () => {
        S.ausgefallen[id] = (S.ausgefallen[id] || []).concat(d).slice(-60); ui.ausfall = { id, datum: d }; speichern(); haptik('doppelt');
        if (d < heute) ui.meldung = 'Training am ' + datumKurz(d) + ' als ausgefallen vermerkt.';
        render();
      } }, 'Fiel aus');
      return el('div', { class: 'warm' }, el('div', { class: 'zeile spreizen' }, el('b', {}, (d === heute ? 'Heute' : TAGE[L.wochentag(d)]) + ', ' + datumKurz(d)), el('span', { class: 'leise' }, 'Training laut Plan')),
        el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, dauer), el('div', { style: 'flex:1' }, rpeWahl)),
        fehler, el('div', { class: 'zeile', style: 'margin-top:6px' }, knopf, aus));
    });
    karten.push(el('div', { class: 'karte' }, el('h2', {}, 'Training eintragen'),
      el('div', { class: 'leise' }, 'Dauer ist mit ' + L.TRAINING_STANDARD_MIN + ' Minuten vorbelegt: ändern, wenn es kürzer oder länger war. RPE: 2 = sehr leicht, 10 = alles gegeben. Ausgefallen? Tippe auf „Fiel aus“.'),
      zeilen));
    return karten;
  }

  function mannschaftAnsicht(id) {
    const sp = L.SPORTARTEN[id];
    const namen = Object.values(sp.arten);
    const wurzel = el('div', {}, el('h1', {}, sp.name));
    wurzel.style.setProperty('--akzent', AUSDAUER_FARBE[id]);   // Knöpfe und Rahmen in der Farbe der Sportart
    if (ui.meldung) wurzel.append(el('div', { class: 'banner blau' }, ui.meldung));
    ui.mDatum = ui.mDatum || heute;
    ui.mArt = ui.mArt || 'Training';

    trainingKarten(id).forEach((k) => wurzel.append(k));

    const sw = L.spielWort(id); const swn = sw === 'Turnier' ? 'Turniere' : 'Spiele';   // „Spiel“ oder „Turnier“
    const kommend = alleSpiele(id).filter((x) => x.datum >= heute).slice(0, 5);
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Nächste ' + swn),
      el('div', { class: 'leise' }, 'Training: ' + L.einstellungen()[sp.tage].join(', ') + '.'),
      kommend.length ? el('ul', { class: 'einfach' }, kommend.map((x) => el('li', {}, el('div', { class: 'zeile spreizen' }, el('span', {}, spielText(x, true)),
        el('button', { class: 'text', style: 'white-space:nowrap', 'aria-label': sw + ' bearbeiten', onclick: () => {
          if (x.eigen) { ui.mEdit = S.rows.find((r) => r.uebung === sp.arten.Spiel && r.datum === x.datum) || null; ui.mPlan = null; }
          else { ui.mEdit = null; ui.mPlan = { datum: x.datum }; }
          ui.mDatum = x.datum; ui.mArt = 'Spiel'; render(); window.scrollTo(0, 0);
        } }, 'Bearbeiten')))))
        : el('div', { class: 'leise' }, id === 'volleyball' ? 'Keine weiteren Spiele im Spielplan.' : 'Noch keine ' + swn + ' eingetragen. Trage unten deine ' + swn + ' ein.')));

    const datum = el('input', { type: 'date', value: ui.mDatum, onchange: () => { ui.mDatum = datum.value || ui.mDatum; } });
    const eintraege = S.rows.filter((r) => namen.includes(r.uebung)).sort((a, b) => (a.datum < b.datum ? 1 : -1)).slice(0, 5);
    const alt = ui.mEdit && S.rows.includes(ui.mEdit) && namen.includes(ui.mEdit.uebung) ? ui.mEdit : null;   // Eintrag, der gerade bearbeitet wird
    if (ui.mEdit && !alt) ui.mEdit = null;
    const planSpiel = ui.mPlan ? (S.spielplan[id] || []).find((x) => x.datum === ui.mPlan.datum) || null : null;   // Spiel aus dem Spielplan, das gerade bearbeitet wird
    if (ui.mPlan && !planSpiel) ui.mPlan = null;
    if (planSpiel) ui.mArt = 'Spiel';
    const dauer = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Dauer (Min.)', value: alt && alt.reps ? String(alt.reps) : '' });
    const rpeWahl = el('select', { 'aria-label': 'Anstrengung (RPE)' }, el('option', { value: '' }, 'RPE'), [2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => el('option', { value: x }, String(x))));
    if (alt && alt.rpe) rpeWahl.value = String(alt.rpe);
    const altSpiel = planSpiel ? { heim: planSpiel.heim === undefined ? null : planSpiel.heim, gegner: planSpiel.gegner || '' }
      : alt && alt.uebung === sp.arten.Spiel ? L.spielNotizLesen(alt.notiz) : { heim: null, gegner: '' };
    const bearbeitet = alt || planSpiel;
    const gegnerFeld = el('input', { type: 'text', placeholder: sp.turnier ? 'z. B. Springturnier Lengerich' : 'z. B. SV Beispiel', maxlength: 60, value: altSpiel.gegner });
    const heimWahl = el('select', { 'aria-label': 'Heim oder Auswärts' }, el('option', { value: '' }, 'unbekannt'), el('option', { value: 'heim' }, 'Heim'), el('option', { value: 'aus' }, 'Auswärts'));
    heimWahl.value = altSpiel.heim === null ? '' : altSpiel.heim ? 'heim' : 'aus';
    const spielFehler = el('div', { class: 'banner rot', hidden: true });
    const spielKnopf = el('button', { class: 'knopf voll' }, bearbeitet ? 'Änderung speichern' : 'Speichern');
    const spielTor = torFuer(spielFehler, spielKnopf, bearbeitet ? 'Änderung speichern' : 'Speichern');
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, planSpiel ? sw + ' bearbeiten' : alt ? 'Eintrag bearbeiten' : sw + ' oder Training hinzufügen'),
      el('div', { class: 'leise' }, 'Zusätzliche ' + swn + ' (auch in der Zukunft) und ausgefallene oder zusätzliche Trainings. Sie erscheinen im Kalender.'),
      planSpiel ? el('div', { class: 'leise', style: 'margin-top:8px' }, sw + ' aus deinem ' + (sw === 'Turnier' ? 'Turnierplan' : 'Spielplan') + '. Neues Datum eintragen, wenn es verschoben wurde.') :
      el('div', { class: 'zeile', style: 'margin-top:8px' }, Object.keys(sp.arten).map((a) =>
        el('button', { class: 'knopf' + (ui.mArt === a ? '' : ' leise'), style: 'flex:1', onclick: () => { ui.mArt = a; render(); } }, a === 'Spiel' ? sw : a))),
      el('label', {}, 'Datum'), datum,
      ui.mArt === 'Spiel' ? (sp.turnier ? [el('label', {}, 'Name oder Ort des Turniers (optional)'), gegnerFeld]
        : [el('label', {}, 'Gegner und Heim oder Auswärts (optional)'), el('div', { class: 'zeile' }, el('div', { style: 'flex:2' }, gegnerFeld), el('div', { style: 'flex:1' }, heimWahl))]) : null,
      planSpiel ? null : [el('label', {}, 'Dauer und Anstrengung (optional)'), el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, dauer), el('div', { style: 'flex:1' }, rpeWahl)),
        el('div', { class: 'leise' }, 'Damit siehst du, wie hart ein ' + sw + ' oder Training war. RPE: 2 = sehr leicht, 10 = alles gegeben.')],
      spielFehler, spielKnopf,
      bearbeitet ? el('button', { class: 'knopf leise voll', style: 'margin-top:8px', onclick: () => { ui.mEdit = null; ui.mPlan = null; render(); } }, 'Abbrechen') : null,
      planSpiel || (alt && alt.uebung === sp.arten.Spiel)
        ? doppeltipp('knopf rot voll', sw + ' löschen', 'Wirklich löschen? Nochmal tippen', () => {
          const d0 = planSpiel ? planSpiel.datum : alt.datum;
          if (planSpiel) S.spielplan = L.spielplanEntfernen(S.spielplan, id, d0);
          else S.rows = S.rows.filter((r) => r !== alt);
          ui.mEdit = null; ui.mPlan = null; speichern(); haptik('doppelt'); ui.meldung = sw + ' am ' + datumKurz(d0) + ' gelöscht.'; render();
        }, { style: 'margin-top:8px', 'aria-label': sw + ' löschen' }) : null,
      eintraege.length ? el('table', { style: 'margin-top:10px' }, eintraege.map((r) => el('tr', {},
        el('td', {}, datumKurz(r.datum)), el('td', {}, r.uebung.replace(sp.name + '-', ''), (r.reps || r.rpe) ? el('div', { class: 'leise' }, [r.reps ? r.reps + ' Min.' : '', r.rpe ? 'RPE ' + fmt(r.rpe) : ''].filter(Boolean).join(' · ')) : null),
        el('td', { style: 'text-align:right' },
          el('button', { class: 'text', 'aria-label': 'Eintrag bearbeiten', onclick: () => { ui.mEdit = r; ui.mPlan = null; ui.mDatum = r.datum; ui.mArt = Object.keys(sp.arten).find((a) => sp.arten[a] === r.uebung) || ui.mArt; render(); window.scrollTo(0, 0); } }, 'Bearbeiten'),
          ' ', doppeltipp('text', 'Entfernen', 'Wirklich? Nochmal tippen', () => {
            S.rows = S.rows.filter((x) => x !== r); if (ui.mEdit === r) ui.mEdit = null; speichern(); haptik('doppelt'); render();
          }, { 'aria-label': 'Eintrag entfernen' }))))) : null));
    spielKnopf.addEventListener('click', () => {
      const dp = L.pruefeDatumEingabe(datum.value, heute);
      const fehlerL = dp.fehler ? [dp.fehler] : [];
      const dR = L.leseZahl(dauer.value); let min = null;
      if (dR.fehler) fehlerL.push('Dauer: ' + dR.fehler);
      else if (!dR.leer) { if (!Number.isInteger(dR.wert) || dR.wert < 1 || dR.wert > 300) fehlerL.push('Die Dauer muss eine ganze Zahl von 1 bis 300 Minuten sein.'); else min = dR.wert; }
      if (!spielTor(fehlerL, dp.warnung ? [dp.warnung] : [])) return;
      const d = datum.value;
      if (planSpiel) {
        S.spielplan = L.spielplanAendern(S.spielplan, id, planSpiel.datum, { datum: d, heim: heimWahl.value === '' ? null : heimWahl.value === 'heim', gegner: gegnerFeld.value });
        ui.mPlan = null; speichern(); haptik('ok'); ui.meldung = 'Geändert: ' + sp.name + '-' + sw + ' am ' + datumKurz(d); render(); return;
      }
      const notiz = ui.mArt === 'Spiel' ? L.spielNotizBauen(heimWahl.value === '' ? null : heimWahl.value === 'heim', gegnerFeld.value) : '';
      S.rows = S.rows.filter((r) => r !== alt && !(r.datum === d && namen.includes(r.uebung)))
        .concat({ datum: d, uebung: sp.arten[ui.mArt], satz: 1, gewicht: 0, reps: min, rpe: rpeWahl.value ? Number(rpeWahl.value) : null, notiz });
      ui.mEdit = null;
      speichern(); haptik('ok'); ui.meldung = (alt ? 'Geändert: ' : 'Gespeichert: ') + sp.name + '-' + (ui.mArt === 'Spiel' ? sw : ui.mArt) + ' am ' + datumKurz(d); render();
    });

    warmupKarten(id).forEach((k) => wurzel.append(k));

    return wurzel;
  }

  // ---------- Ausdauer (Laufen, Radfahren) ----------
  // Farbe je Sportart (Orange bleibt für App und Krafttraining): Volleyball Gold, Fußball Rosa, Laufen türkis, Radfahren violett
  const AUSDAUER_FARBE = Object.fromEntries(L.SPORT_IDS.map((id) => [id, L.SPORTARTEN[id].farbe]));
  const AUSDAUER_KLASSE = { laufen: 'laufen', radfahren: 'rad' };
  function ausdauerAnsicht(id) {
    const sp = L.SPORTARTEN[id];
    const wurzel = el('div', {}, el('h1', {}, sp.name));
    wurzel.style.setProperty('--akzent', AUSDAUER_FARBE[id]);   // Knöpfe, Kurven und Rahmen in der Farbe der Sportart
    if (ui.meldung) wurzel.append(el('div', { class: 'banner blau' }, ui.meldung));
    const e = L.einstellungen();
    const hinweis = L.ausdauerVorBeintag(S.rows, L.addTage(heute, 1));
    if (hinweis) wurzel.append(el('div', { class: 'banner gelb' }, 'Morgen ist Beintag. ' + hinweis));

    // Bearbeiten: ui.ausdauerEdit[id] = { datum, satz } der Einheit, die geändert wird
    const edit = ui.ausdauerEdit[id] || null;
    const altX = edit ? L.ausdauerEinheiten(S.rows, id).find((x) => x.datum === edit.datum && x.satz === edit.satz) || null : null;
    if (edit && !altX) ui.ausdauerEdit[id] = null;
    const datum = el('input', { type: 'date', value: altX ? altX.datum : heute });
    const minuten = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Minuten' });
    const km = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'km' });
    const rpe = el('select', { 'aria-label': 'RPE' }, el('option', { value: '' }, 'RPE (optional)'), [3, 4, 5, 6, 7, 8, 9, 10].map((x) => el('option', { value: x }, String(x))));
    const typWahl = el('select', { 'aria-label': 'Einheitentyp' }, el('option', { value: '' }, 'Typ (optional)'), L.EINHEITSTYPEN.map((x) => el('option', { value: x }, x)));
    const watt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ø Watt (nur mit Leistungsmesser)' });
    const puls = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Ø Puls (Schläge pro Minute, optional)' });
    const testHinweis = el('div', { class: 'leise', hidden: true }, id === 'radfahren'
      ? 'Test: 20 Minuten so gleichmäßig hart wie möglich fahren, dann Dauer 20 und die Durchschnitts-Watt eintragen. Daraus rechnet die App deine FTP (95 %). Nicht vor dem Beintag.'
      : 'Test: maximaler Lauf über 3 bis 30 Minuten, am besten drei Tests über z. B. 3, 7 und 12 Minuten an verschiedenen Tagen. Daraus rechnet die App deine Critical Power (mit Watt) oder dein kritisches Tempo. Nicht vor dem Beintag, bei Schmerz abbrechen.');
    // Intervalle: Anzahl, Länge und Tempo; Dauer und Strecke rechnet die App als Vorschlag (überschreibbar, z. B. mit Ein- und Auslaufen)
    const rad = id === 'radfahren';
    const ivAnzahl = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Anzahl' });
    const ivLaenge = el('input', { type: 'text', inputmode: 'decimal', placeholder: rad ? 'Länge (Min.)' : 'Länge' });
    const ivEinheit = el('select', { 'aria-label': 'Einheit der Länge' }, el('option', { value: 'm' }, 'm'), el('option', { value: 'min' }, 'Min.'));
    const ivPace = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Ø Pace in min:sek pro km (z. B. 4:10)' });
    const ivKmh = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ø km/h' });
    const ivWatt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ø Watt der Intervalle' });
    const ivStandard = 'Anzahl, Länge und Tempo eintragen: Dauer und Strecke füllt die App als Vorschlag aus. Ein Durchschnittswert für alle Intervalle reicht.';
    const ivHinweis = el('div', { class: 'leise' }, ivStandard);
    const ivBlock = el('div', { hidden: true }, el('label', {}, 'Intervalle (optional)'),
      el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, ivAnzahl), el('div', { style: 'flex:2' }, ivLaenge), rad ? null : el('div', { style: 'flex:1' }, ivEinheit)),
      rad ? el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, ivKmh), el('div', { style: 'flex:1' }, ivWatt)) : ivPace,
      ivHinweis);
    if (rad) ivEinheit.value = 'min';
    let handMin = !!altX; let handKm = !!altX;   // von Hand geänderte Felder überschreibt der Vorschlag nicht
    const notiz = el('textarea', { rows: 2, placeholder: 'Notiz (z. B. Strecke, Wetter, Knie ok)' });
    const vorschau = el('div', { class: 'leise' }, 'Pace erscheint, sobald Dauer und Strecke eingetragen sind.');
    const aktual = () => { const m = zahl(minuten.value); const k = zahl(km.value); vorschau.textContent = m && k ? 'Pace: ' + L.paceText(id, k, m) : 'Pace erscheint, sobald Dauer und Strecke eingetragen sind.'; };
    minuten.addEventListener('input', () => { handMin = true; aktual(); }); km.addEventListener('input', () => { handKm = true; aktual(); });
    const ivVorschlag = () => {
      const aR = L.leseZahl(ivAnzahl.value); const lR = L.leseZahl(ivLaenge.value);
      if (aR.wert === undefined || lR.wert === undefined) { ivHinweis.textContent = ivStandard; return; }
      const pa = rad ? { leer: true } : L.lesePace(ivPace.value); const kh = L.leseZahl(ivKmh.value);
      const sum = L.intervallSumme(id, { anzahl: aR.wert, laenge: lR.wert, einheit: rad ? 'min' : ivEinheit.value, paceSek: pa.sek || null, kmh: kh.wert || null });
      const teile = [];
      if (sum.km !== null) teile.push(fmt(sum.km) + ' km');
      if (sum.min !== null) teile.push(Math.round(sum.min) + ' Min.');
      if (!teile.length) { ivHinweis.textContent = ivStandard; return; }
      if (sum.min !== null && !handMin) minuten.value = String(Math.max(1, Math.round(sum.min)));
      if (sum.km !== null && !handKm) km.value = fmt(sum.km);
      aktual();
      ivHinweis.textContent = 'Nur die Intervalle: ' + teile.join(' in ') + '. Ein- und Auslaufen zählst du oben in Dauer und Strecke dazu, die Felder kannst du überschreiben.';
    };
    [ivAnzahl, ivLaenge, ivPace, ivKmh].forEach((i) => i.addEventListener('input', ivVorschlag)); ivEinheit.addEventListener('change', ivVorschlag);
    typWahl.addEventListener('change', () => { testHinweis.hidden = typWahl.value !== 'Test'; ivBlock.hidden = typWahl.value !== 'Intervall'; });
    if (altX) {   // bestehende Einheit bearbeiten: alte Werte einsetzen
      minuten.value = String(altX.min); km.value = fmt(altX.km); rpe.value = altX.rpe ? String(altX.rpe) : ''; typWahl.value = altX.typ || '';
      watt.value = altX.watt ? fmt(altX.watt) : ''; puls.value = altX.puls ? String(altX.puls) : ''; notiz.value = altX.notiz || '';
      testHinweis.hidden = typWahl.value !== 'Test'; ivBlock.hidden = typWahl.value !== 'Intervall';
      if (altX.iv) {
        ivAnzahl.value = String(altX.iv.anzahl); ivLaenge.value = fmt(altX.iv.laenge); ivEinheit.value = altX.iv.einheit;
        if (altX.iv.paceSek) ivPace.value = L.paceVonSek(altX.iv.paceSek);
        if (altX.iv.kmh) ivKmh.value = fmt(altX.iv.kmh);
        if (altX.iv.watt) ivWatt.value = fmt(altX.iv.watt);
      }
      aktual();
    } else {
      // Steht heute ein Intervall im Plan, kommen die geplanten Werte als Vorgabe ins Formular
      const geplant = L.naechsteEinheit(S.rows, id, heute, { einschr: S.einschraenkungen, plan: S.ausdauerplan[id] || null });
      if (geplant.plan && geplant.einheit && geplant.einheit.typ === 'Intervall' && !S.rows.some((r) => r.datum === heute && r.uebung === sp.uebung)) {
        typWahl.value = 'Intervall'; ivBlock.hidden = false;
        if (geplant.einheit.intervalle) { ivAnzahl.value = String(geplant.einheit.intervalle.anzahl); ivLaenge.value = fmt(geplant.einheit.intervalle.arbeitMin); ivEinheit.value = 'min'; }
      }
    }
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const knopf = el('button', { class: 'knopf voll' }, altX ? 'Änderung speichern' : 'Speichern');
    const tor = torFuer(fehler, knopf, altX ? 'Änderung speichern' : 'Speichern');
    const abbrechen = altX ? el('button', { class: 'knopf leise voll', style: 'margin-top:8px', onclick: () => { ui.ausdauerEdit[id] = null; ui.offen['ausd-' + id] = false; render(); } }, 'Abbrechen') : null;
    const formular = el('div', {}, el('h2', {}, altX ? 'Einheit bearbeiten' : 'Einheit eintragen'),
      !altX && e[sp.tage].length ? el('div', { class: 'leise' }, 'Geplante Tage: ' + e[sp.tage].join(', ') + '.') : null,
      el('label', {}, 'Datum'), datum,
      el('div', { class: 'zeile' }, el('div', { style: 'flex:1' }, el('label', {}, 'Dauer (Min.)'), minuten), el('div', { style: 'flex:1' }, el('label', {}, 'Strecke (km)'), km)),
      el('label', {}, 'Anstrengung'), rpe,
      el('label', {}, 'Einheitentyp'), typWahl, testHinweis, ivBlock,
      el('label', {}, 'Leistung und Puls (optional)'), watt, puls, el('div', { class: 'leise' }, 'Der Ø-Puls (Uhr oder Brustgurt) zeigt später, ob du bei gleicher Leistung effizienter wirst.'), vorschau, el('label', {}, 'Notiz'), notiz, fehler, knopf, abbrechen);
    knopf.addEventListener('click', () => {
      const f = []; const w = [];
      const mR = L.leseZahl(minuten.value); const kR = L.leseZahl(km.value);
      if (mR.leer) f.push('Bitte die Dauer in Minuten eingeben.'); else if (mR.fehler) f.push('Dauer: ' + mR.fehler);
      if (kR.leer) f.push('Bitte die Strecke in km eingeben.'); else if (kR.fehler) f.push('Strecke: ' + kR.fehler);
      const dp = L.pruefeDatumEingabe(datum.value, heute);
      if (dp.fehler) f.push(dp.fehler); else if (dp.warnung) w.push(dp.warnung);
      if (!f.length) { const p = L.pruefeAusdauer(id, kR.wert, mR.wert); if (p.fehler) f.push(p.fehler); else if (p.warnung) w.push(p.warnung); }
      const wR = L.leseZahl(watt.value);
      if (wR.fehler) f.push('Watt: ' + wR.fehler);
      else if (!wR.leer) { const p = L.pruefeWatt(id, wR.wert); if (p.fehler) f.push(p.fehler); else if (p.warnung) w.push(p.warnung); }
      const pR = L.leseZahl(puls.value);
      if (pR.fehler) f.push('Puls: ' + pR.fehler);
      else if (!pR.leer) { const p = L.pruefePuls(pR.wert); if (p.fehler) f.push(p.fehler); else if (p.warnung) w.push(p.warnung); }
      let iv = null;
      if (typWahl.value === 'Intervall') {
        const aR = L.leseZahl(ivAnzahl.value); const lR = L.leseZahl(ivLaenge.value);
        const paR = rad ? { leer: true } : L.lesePace(ivPace.value); const kR2 = L.leseZahl(ivKmh.value); const wR2 = L.leseZahl(ivWatt.value);
        const benutzt = [aR, lR, paR, kR2, wR2].some((x) => !x.leer);
        if (benutzt) {
          if (aR.leer || lR.leer) f.push('Bei Intervallen bitte Anzahl und Länge angeben (oder alle Intervall-Felder leer lassen).');
          else if (aR.fehler) f.push('Anzahl: ' + aR.fehler);
          else if (lR.fehler) f.push('Länge: ' + lR.fehler);
          if (paR.fehler) f.push(paR.fehler);
          if (kR2.fehler) f.push('km/h: ' + kR2.fehler);
          if (wR2.fehler) f.push('Watt der Intervalle: ' + wR2.fehler);
          if (!f.length) {
            iv = { anzahl: aR.wert, laenge: lR.wert, einheit: rad ? 'min' : ivEinheit.value, paceSek: paR.sek || null, kmh: kR2.leer ? null : kR2.wert, watt: wR2.leer ? null : wR2.wert, pauseMin: altX && altX.iv ? altX.iv.pauseMin : null };
            const p = L.pruefeIntervalle(id, iv, mR.wert, kR.wert); if (p.fehler) f.push(p.fehler); else if (p.warnung) w.push(p.warnung);
          }
        }
      }
      if (typWahl.value === 'Test' && !mR.fehler && !mR.leer && (mR.wert < 3 || mR.wert > 30)) w.push('Ein Test zählt für die Leistungsberechnung nur bei 3 bis 30 Minuten (eingegeben: ' + fmt(mR.wert) + ' Min.).');
      if (!tor(f, w)) return;
      const m = mR.wert; const k = kR.wert;
      if (altX) S.rows = S.rows.filter((r) => !(r.datum === altX.datum && r.uebung === sp.uebung && r.satz === altX.satz));
      const satz = altX && datum.value === altX.datum ? altX.satz : S.rows.filter((r) => r.datum === datum.value && r.uebung === sp.uebung).reduce((a, r) => Math.max(a, r.satz), 0) + 1;
      S.rows = S.rows.concat({ datum: datum.value, uebung: sp.uebung, satz, gewicht: k, reps: Math.round(m), rpe: rpe.value === '' ? null : Number(rpe.value), notiz: L.notizBauen(typWahl.value, wR.wert === undefined ? null : wR.wert, notiz.value, iv, pR.leer || pR.fehler ? null : Math.round(pR.wert)) });
      speichern(); haptik('ok'); ui.offen['ausd-' + id] = false; ui.ausdauerEdit[id] = null; ui.meldung = (altX ? 'Geändert: ' : 'Gespeichert: ') + fmt(k) + ' km in ' + Math.round(m) + ' Min. (' + L.paceText(id, k, m) + ')'; render();
    });
    if (S.einschraenkungen.length) wurzel.append(el('div', { class: 'leise' }, 'Dein Profil: ' + S.einschraenkungen.join('; ') + '. Die App berücksichtigt das in den Hinweisen, ersetzt aber keinen Arzt oder Physio.'));
    wurzel.append(heuteKarte(id, formular), planKarte(id), leistungKarte(id));
    warmupKarten(id).forEach((k) => wurzel.append(k));

    const mo = L.montag(heute); const vor = L.addTage(mo, -7);
    const w1 = L.wochenUmfang(S.rows, id, mo); const w0 = L.wochenUmfang(S.rows, id, vor);
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Wochenumfang'),
      el('div', { class: 'zahlen' },
        el('div', { class: 'zahl' }, el('b', {}, fmt(w1.km) + ' km'), 'Diese Woche · ' + w1.min + ' Min. · ' + w1.n + (w1.n === 1 ? ' Einheit' : ' Einheiten')),
        el('div', { class: 'zahl' }, el('b', {}, fmt(w0.km) + ' km'), 'Letzte Woche · ' + w0.min + ' Min. · ' + w0.n + (w0.n === 1 ? ' Einheit' : ' Einheiten')))));

    const alle = L.ausdauerEinheiten(S.rows, id);
    if (alle.length) wurzel.append(auswertungKarte(id));
    if (alle.length) {
      const punkte = alle.filter((x) => x.kmh !== null).map((x) => ({ datum: x.datum, wert: Math.round(x.kmh * 10) / 10,
        info: [fmt(x.km) + ' km in ' + x.min + ' Min.', L.paceText(id, x.km, x.min) + (x.rpe ? ' · RPE ' + fmt(x.rpe) : '')] }));
      if (punkte.length) wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Tempo (km/h)'),
        el('div', { class: 'leise' }, 'Höher heißt schneller. Vergleiche nur ähnliche Strecken und gleiche Anstrengung.'), diagramm(punkte)));
      wurzel.append(effizienzKarte(id));
      const zeigen = ui.ausdauerAlle[id] ? alle.slice().reverse() : alle.slice(-8).reverse();
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Einheiten'),
        zeigen.map((x) => el('div', { style: 'margin:8px 0' },
          el('div', { class: 'zeile spreizen' }, el('b', {}, datumMitJahr(x.datum) + ' · ' + fmt(x.km) + ' km · ' + x.min + ' Min.' + (x.typ ? ' · ' + x.typ : '') + (x.watt ? ' · ' + fmt(x.watt) + ' W' : '') + (x.puls ? ' · ' + x.puls + ' bpm' : '')),
            einheitAktionen(id, x)),
          el('div', { class: 'leise' }, (x.unplausibel ? '⚠ Unmöglicher Wert, zählt nicht mit. Bitte bearbeiten oder löschen. · ' : '') + L.paceText(id, x.km, x.min) + (x.rpe ? ' · RPE ' + fmt(x.rpe) : '') + (x.iv ? ' · ' + L.intervallText(x.iv) : '') + (x.notiz ? ' · ' + x.notiz : '')))),
        alle.length > 8 ? el('button', { class: 'text', onclick: () => { ui.ausdauerAlle[id] = !ui.ausdauerAlle[id]; render(); } }, ui.ausdauerAlle[id] ? 'Nur die letzten 8 zeigen' : 'Alle ' + alle.length + ' zeigen') : null));
    } else wurzel.append(el('div', { class: 'leise' }, 'Noch keine Einheiten. Trage die erste oben ein.'));
    return wurzel;
  }

  // Effizienz: Leistung (Watt oder km/h) je Herzschlag über die Zeit. Steigt die Kurve, leistet das Herz mehr pro Schlag.
  function effizienzKarte(id) {
    const e = L.einstellungen(); const basis = e.pulsBasis[id] === 'kmh' ? 'kmh' : 'watt';
    const t = L.effizienzText(basis); const punkte = L.effizienzPunkte(S.rows, id, basis);
    const wahl = (b, text) => el('button', { class: 'knopf' + (basis === b ? '' : ' leise'), onclick: () => {
      S.einstellungen = L.einstellungenBereinigen({ ...e, pulsBasis: { ...e.pulsBasis, [id]: b } }); L.setzeEinstellungen(S.einstellungen); speichern(); render(); } }, text);
    const karte = el('div', { class: 'karte' }, el('h2', {}, 'Effizienz: Puls zu Leistung'),
      el('div', { class: 'zeile' }, wahl('watt', 'Watt ÷ Puls'), wahl('kmh', 'km/h ÷ Puls')));
    if (punkte.length < 2) {
      karte.append(el('div', { class: 'leise' }, 'Trage bei mindestens zwei gleichmäßigen Einheiten (ab 10 Minuten, ohne Intervalle) Ø-Puls ' + (basis === 'watt' ? 'und Watt' : 'und Strecke') + ' ein, dann erscheint hier die Kurve. Bisher: ' + punkte.length + '.'));
      return karte;
    }
    karte.append(el('div', { class: 'leise', style: 'margin-top:8px' }, t.hinweis), diagramm(punkte), el('div', { class: 'leise' }, 'Einheit: ' + t.einheit + '. Tippe einen Punkt für Puls und Leistung.'));
    return karte;
  }

  // Bearbeiten und Löschen (Doppeltipp statt confirm) für eine eingetragene Ausdauer-Einheit
  function einheitAktionen(id, x) {
    const sp = L.SPORTARTEN[id];
    const bearb = el('button', { class: 'text', onclick: () => { ui.ausdauerEdit[id] = { datum: x.datum, satz: x.satz }; ui.offen['ausd-' + id] = true; render(); window.scrollTo(0, 0); } }, 'Bearbeiten');
    const loesch = el('button', { class: 'text', style: 'color:var(--rot, #ff6b6b)' }, 'Löschen');
    let scharf = false;
    loesch.addEventListener('click', () => {
      if (!scharf) { scharf = true; loesch.textContent = 'Wirklich löschen? Nochmal tippen'; setTimeout(() => { scharf = false; loesch.textContent = 'Löschen'; }, 5000); return; }
      S.rows = S.rows.filter((r) => !(r.datum === x.datum && r.uebung === sp.uebung && r.satz === x.satz));
      if (ui.ausdauerEdit[id] && ui.ausdauerEdit[id].datum === x.datum && ui.ausdauerEdit[id].satz === x.satz) ui.ausdauerEdit[id] = null;
      speichern(); haptik('doppelt'); render();
    });
    return el('span', { class: 'zeile' }, bearb, loesch);
  }
  // Vorschlag, Leistung (FTP / Critical Power) und Auswertung für Laufen und Radfahren
  function heuteKarte(id, formular) {
    const sp = L.SPORTARTEN[id];
    const v = L.naechsteEinheit(S.rows, id, heute, { einschr: S.einschraenkungen, plan: S.ausdauerplan[id] || null });
    const gemacht = L.ausdauerEinheiten(S.rows, id).filter((x) => x.datum === heute);
    const schluessel = 'ausd-' + id; const offen = !!ui.offen[schluessel];
    const karte = el('div', { class: 'karte uebung ' + AUSDAUER_KLASSE[id] + (gemacht.length ? ' fertig' : '') });
    if (gemacht.length) {
      const km = gemacht.reduce((a, x) => a + x.km, 0); const min = gemacht.reduce((a, x) => a + x.min, 0);
      karte.append(el('div', { class: 'zeile spreizen' }, el('h2', {}, 'Heute: ' + sp.name),
        el('span', { class: 'ergebnis' }, (speicherOk ? '✓ ' : '⚠ nicht gespeichert · ') + fmt(Math.round(km * 10) / 10) + ' km · ' + min + ' Min.')),
        ...gemacht.map((x) => el('div', { class: 'zeile spreizen' }, el('div', { class: 'leise' }, (x.typ ? x.typ + ' · ' : '') + (x.iv ? L.intervallText(x.iv) + ' · ' : '') + L.paceText(id, x.km, x.min) + (x.rpe ? ' · RPE ' + fmt(x.rpe) : '')), einheitAktionen(id, x))));
    } else {
      karte.append(el('div', { class: 'zeile spreizen' }, el('h2', {}, v.plan ? 'Heute laut Plan' : 'Vorschlag für heute'), el('span', { class: 'badge deload' }, v.titel)),
        el('div', { class: 'gewicht' }, v.kern), el('div', {}, v.text),
        el('div', { class: 'leise', style: 'margin-top:6px' }, v.grund + (v.plan ? '' : ' Das ist ein Vorschlag, du entscheidest.')));
    }
    karte.append(el('button', { class: 'knopf voll ' + (offen ? 'leise' : ''), onclick: () => { ui.offen[schluessel] = !offen; render(); } }, offen ? 'Schließen' : (gemacht.length ? 'Noch eine Einheit eintragen' : v.ruhe ? 'Trotzdem eintragen' : 'Eintragen')));
    if (offen) karte.append(formular);
    return karte;
  }
  function referenzText(id) {
    if (id === 'radfahren') { const f = L.ftpAktuell(S.rows, heute); return f ? 'FTP ' + fmt(f.wert) + ' W (Test vom ' + datumMitJahr(f.datum) + ')' : ''; }
    const c = L.kritischeLeistung(S.rows, id, heute);
    return c.cp ? (c.modus === 'watt' ? 'Critical Power ' + fmt(c.cp) + ' W' : 'kritisches Tempo ' + fmt(Math.round(c.cp * 3.6 * 10) / 10) + ' km/h') : '';
  }
  // Ausdauer-Plan: kommt aus einem Chat (Prompt kopieren, Antwort einfügen); die App prüft, rechnet Prozent in Watt/Pace um und zeigt die Woche
  function planKarte(id) {
    const sp = L.SPORTARTEN[id]; const plan = S.ausdauerplan[id];
    const imp = profilImport();
    const einfuegen = () => [
      el('div', { class: 'leise' }, 'Der Plan entsteht im Chat, weil dort nachgefragt werden kann (Ziel, Testwerte, Zeit, Beschwerden). Prompt kopieren, im Chat beantworten, den vorgelesenen Plan mit Wünschen anpassen, die JSON-Antwort hier einfügen.'),
      el('button', { class: 'knopf voll', onclick: () => imp.kopieren(L.planPromptAusdauer(id, { einschr: S.einschraenkungen, referenz: referenzText(id) }), 'Prompt kopiert. Jetzt in einen Chat einfügen und die Fragen beantworten.') }, 'Prompt für den ' + sp.name + '-Plan kopieren'),
      el('label', {}, 'Plan einfügen'), imp.feld, imp.knoepfe, imp.aus];
    if (!plan) return el('div', { class: 'karte' }, el('h2', {}, 'Trainingsplan'), einfuegen());
    if (ui.planNeu[id]) return el('div', { class: 'karte' }, el('h2', {}, 'Neuer Trainingsplan'), einfuegen(),
      el('button', { class: 'text', onclick: () => { ui.planNeu[id] = false; ui.planPruefung = null; render(); } }, 'Abbrechen'));
    const jetzt = L.planStand(plan, heute);
    const N = plan.wochen.length;
    const basis = jetzt.status === 'laeuft' ? jetzt.nr - 1 : (jetzt.status === 'vor' ? 0 : N - 1);
    const idxZeig = Math.max(0, Math.min(N - 1, basis + (ui.planVersatz[id] || 0)));
    const versatz = idxZeig - basis;
    const std = L.planStand(plan, L.addTage(L.montag(plan.start), 7 * idxZeig));
    const ref = L.planReferenz(S.rows, id, heute, plan);
    const refName = plan.referenz === 'ftp' ? 'FTP' : plan.referenz === 'cp' ? 'CP' : '';
    const k = el('div', { class: 'karte' }, el('h2', {}, 'Trainingsplan'),
      el('div', { class: 'leise' }, (plan.ziel ? 'Ziel: ' + plan.ziel + ' · ' : '') + 'Basis: ' + ({ ftp: 'FTP', cp: 'Critical Power', rpe: 'Anstrengung (RPE)' })[plan.referenz] + ' · ' + plan.wochen.length + ' Wochen ab ' + datumMitJahr(plan.start)));
    const wk = L.wettkampfInfo(plan, heute);
    if (wk) {
      const rest = wk.tage > 0 ? 'noch ' + (wk.wochen ? wk.wochen + (wk.wochen === 1 ? ' Woche' : ' Wochen') + (wk.restTage ? ' und ' : '') : '') + (wk.restTage ? wk.restTage + (wk.restTage === 1 ? ' Tag' : ' Tage') : '')
        : wk.tage === 0 ? 'heute ist es soweit' : 'vorbei seit ' + (wk.wochen ? wk.wochen + (wk.wochen === 1 ? ' Woche' : ' Wochen') : wk.restTage + (wk.restTage === 1 ? ' Tag' : ' Tagen'));
      k.append(el('div', { class: 'banner blau' }, el('b', {}, 'Wettkampf: ' + wk.name + (wk.km ? ' (' + fmt(wk.km) + ' km)' : '') + ' am ' + datumMitJahr(wk.datum)), el('div', {}, rest +
        (wk.wunschzeit ? ' · Wunschzeit ' + wk.wunschzeit + (wk.wunschtempo ? ' (' + wk.wunschtempo + ')' : '') : ''))));
    }
    if (jetzt.status === 'vor') k.append(el('div', { class: 'banner blau' }, 'Der Plan beginnt am ' + datumMitJahr(L.montag(plan.start)) + '.'));
    if (jetzt.status === 'ende') k.append(el('div', { class: 'banner blau' }, 'Der Plan ist zu Ende. Erstelle unten einen neuen, am besten nach einem frischen Test.'));
    if (plan.referenz !== 'rpe' && !ref) k.append(el('div', { class: 'banner gelb' }, 'Der Plan rechnet in Prozent von ' + (plan.referenz === 'ftp' ? 'FTP' : 'Critical Power') + ', aber es gibt noch keinen Testwert. Trage eine Einheit mit Typ „Test“ ein (siehe Karte „Leistung“), dann zeigt die App Watt' + (id === 'laufen' ? ' oder Pace' : '') + '.'));
    if (std.woche) {
      k.append(el('div', { class: 'zeile spreizen' },
        el('button', { class: 'knopf leise', disabled: idxZeig <= 0, 'aria-label': 'Vorherige Woche', onclick: () => { ui.planVersatz[id] = versatz - 1; render(); } }, '‹'),
        el('b', {}, (std.woche.name || 'Woche ' + std.nr) + ' (' + std.nr + '/' + plan.wochen.length + ')' + (std.woche.typ === 'aufbau' ? '' : ' · ' + std.woche.typ) + ' · ab ' + datumKurz(std.montag)),
        el('button', { class: 'knopf leise', disabled: idxZeig >= N - 1, 'aria-label': 'Nächste Woche', onclick: () => { ui.planVersatz[id] = versatz + 1; render(); } }, '›')));
      if (!std.woche.einheiten.length) k.append(el('div', { class: 'leise' }, 'Keine Einheiten in dieser Woche (Pause).'));
      std.woche.einheiten.forEach((e) => {
        const d = L.addTage(std.montag, L.WOCHENTAGE.indexOf(e.tag));
        const gemacht = S.rows.some((r) => r.uebung === sp.uebung && r.datum === d);
        k.append(el('div', { style: 'margin:8px 0' + (d === heute ? ';font-weight:600' : '') },
          el('div', {}, (gemacht ? '✓ ' : '') + e.tag + ' ' + datumKurz(d) + (d === heute ? ' (heute)' : '') + ' · ' + L.planEinheitText(id, e, ref, refName)),
          e.hinweis ? el('div', { class: 'leise' }, e.hinweis) : null));
      });
    }
    let scharf = false;
    const weg = el('button', { class: 'knopf rot voll', style: 'margin-top:8px' }, 'Plan entfernen');
    weg.addEventListener('click', () => {
      if (!scharf) { scharf = true; weg.textContent = 'Wirklich entfernen? Nochmal tippen (Einträge bleiben)'; setTimeout(() => { scharf = false; weg.textContent = 'Plan entfernen'; }, 5000); return; }
      delete S.ausdauerplan[id]; speichern(); haptik('doppelt'); ui.planVersatz[id] = 0; render();
    });
    k.append(el('button', { class: 'knopf leise voll', style: 'margin-top:8px', onclick: () => { ui.planNeu[id] = true; render(); } }, 'Neuen Plan erstellen'), weg);
    return k;
  }
  function leistungKarte(id) {
    const rad = id === 'radfahren';
    const k = el('div', { class: 'karte' }, el('h2', {}, rad ? 'Leistung (FTP)' : 'Leistung (Critical Power)'));
    let punkte; let zl = [];
    if (rad) {
      const f = L.ftpAktuell(S.rows, heute);
      punkte = L.ftpVerlauf(S.rows).map((x) => ({ datum: x.datum, wert: x.wert, info: ['20-Min-Test: ' + fmt(x.watt20) + ' W'] }));
      if (f) {
        k.append(el('div', { class: 'zahlen' }, el('div', { class: 'zahl' }, el('b', {}, fmt(f.wert) + ' W'), 'FTP (95 % von ' + fmt(f.watt20) + ' W) · ' + datumMitJahr(f.datum))));
        zl = L.zonen('radfahren', f.wert, 'watt');
      } else k.append(el('div', { class: 'leise' }, 'Noch keine FTP. Mit Leistungsmesser: Einheit mit Typ „Test“, 20 Min. und Durchschnitts-Watt eintragen. Ohne Leistungsmesser gibt es keine FTP in Watt; dann steuere nach RPE: locker 3–5, zügig 7, hart 8–9.'));
    } else {
      const c = L.kritischeLeistung(S.rows, id, heute);
      punkte = L.cpVerlauf(S.rows, id).map((x) => ({ datum: x.datum, wert: x.wert, info: [] }));
      if (c.cp) {
        const w = c.modus === 'watt';
        k.append(el('div', { class: 'zahlen' },
          el('div', { class: 'zahl' }, el('b', {}, w ? fmt(c.cp) + ' W' : fmt(Math.round(c.cp * 3.6 * 10) / 10) + ' km/h'), w ? 'Critical Power' : 'Kritisches Tempo (' + L.paceText('laufen', c.cp * 3.6, 60).split(' · ')[0] + ')'),
          el('div', { class: 'zahl' }, el('b', {}, w ? fmt(Math.round(c.ergaenzung / 100) / 10) + ' kJ' : fmt(c.ergaenzung) + ' m'), w ? 'W′ (Reserve über CP)' : 'D′ (Reserve über kritischem Tempo)')),
          el('div', { class: 'leise' }, 'Aus ' + c.n + ' Tests der letzten 120 Tage' + (w ? ' (mit Watt).' : ' (ohne Watt, aus Strecke und Dauer).')));
        zl = L.zonen('laufen', c.cp, c.modus);
      } else k.append(el('div', { class: 'leise' }, c.grund + ' Mit Leistungsmesser trage zusätzlich die Watt ein, dann rechnet die App in Watt, sonst mit dem Tempo.'));
    }
    if (zl.length) k.append(el('div', { style: 'margin-top:8px' }, zl.map((z) => el('div', { class: 'zeile spreizen' }, el('span', {}, z.name), el('b', {}, z.text)))));
    if (punkte.length >= 2) k.append(el('div', { class: 'leise', style: 'margin-top:8px' }, rad ? 'FTP über die Zeit (W)' : (punkte.length && L.kritischeLeistung(S.rows, id, heute).modus === 'watt' ? 'Critical Power über die Zeit (W)' : 'Kritisches Tempo über die Zeit (km/h)')), diagramm(punkte));
    k.append(el('div', { class: 'leise', style: 'margin-top:8px' }, 'Richtwerte aus Tests, keine Diagnose. Max-Tests sind sehr hart: nur ausgeruht, nach einem lockeren Tag und nie vor dem Beintag.'));
    return k;
  }
  function auswertungKarte(id) {
    const k = el('div', { class: 'karte' }, el('h2', {}, 'Auswertung'));
    const reihe = L.wochenReihe(S.rows, id, heute, 12).filter((x) => x.n > 0);
    if (reihe.length >= 2) k.append(el('div', { class: 'leise' }, 'Kilometer pro Woche (letzte 12 Wochen)'), diagramm(reihe.map((x) => ({ datum: x.datum, wert: x.km, info: [x.min + ' Min. · ' + x.n + (x.n === 1 ? ' Einheit' : ' Einheiten')] }))));
    const b = L.bestleistungen(S.rows, id);
    if (b) k.append(el('div', { class: 'zahlen', style: 'margin-top:8px' },
      el('div', { class: 'zahl' }, el('b', {}, fmt(b.laengste.km) + ' km'), 'Längste Strecke · ' + datumKurz(b.laengste.datum)),
      el('div', { class: 'zahl' }, el('b', {}, b.dauer.min + ' Min.'), 'Längste Dauer · ' + datumKurz(b.dauer.datum)),
      b.schnellste ? el('div', { class: 'zahl' }, el('b', {}, L.paceText(id, b.schnellste.km, b.schnellste.min).split(' · ')[0]), 'Bestes Tempo ab 15 Min. · ' + datumKurz(b.schnellste.datum)) : null,
      b.woche ? el('div', { class: 'zahl' }, el('b', {}, fmt(b.woche.km) + ' km'), 'Größte Woche · ab ' + datumKurz(b.woche.datum)) : null));
    return k;
  }

  // ---------- Sammel-Reiter „Sport“ (ab 4 aktiven Sportarten) ----------
  function sportAnsicht() {
    const e = L.einstellungen();
    const ids = L.SPORT_IDS.filter((id) => e.module[id]);
    if (!ids.includes(ui.sport)) ui.sport = ids[0];
    const wurzel = el('div', {}, el('div', { class: 'chips' }, ids.map((id) => el('button', {
      class: 'chip' + (id === ui.sport ? ' aktiv' : ''), onclick: () => { ui.sport = id; ui.meldung = ''; render(); window.scrollTo(0, 0); },
      style: AUSDAUER_FARBE[id] ? (id === ui.sport ? 'background:' + AUSDAUER_FARBE[id] + ';border-color:' + AUSDAUER_FARBE[id] : 'border-color:' + AUSDAUER_FARBE[id]) : null,
    }, L.SPORTARTEN[id].name))));
    wurzel.append(sportInhalt(ui.sport));
    return wurzel;
  }
  const sportInhalt = (id) => (L.SPORTARTEN[id].typ === 'mannschaft' ? mannschaftAnsicht(id) : ausdauerAnsicht(id));

  // ---------- Verlauf & Sicherung ----------
  function messwertBereich(rerender) {
    const art = el('select', {}, Object.keys(MESSWERTE).filter((k) => k !== 'Hüfte' || S.profil.geschlecht === 'w').map((k) => el('option', { value: k }, k + ' (' + MESSWERTE[k] + ')')));
    const wert = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Wert' });
    const datum = el('input', { type: 'date', value: heute });
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const knopf = el('button', { class: 'knopf voll' }, 'Speichern');
    const tor = torFuer(fehler, knopf, 'Speichern');
    knopf.addEventListener('click', () => {
      const f = []; const w = [];
      const r = L.leseZahl(wert.value);
      if (r.leer) f.push('Bitte einen Wert eingeben.');
      else if (r.fehler) f.push(r.fehler);
      const d = L.pruefeDatumEingabe(datum.value, heute);
      if (d.fehler) f.push(d.fehler); else if (d.warnung) w.push(d.warnung);
      if (r.wert !== undefined) {
        const frueher = S.rows.filter((x) => x.uebung === art.value && x.datum !== datum.value && x.datum <= (datum.value || heute)).sort((a, b) => (a.datum < b.datum ? -1 : 1));
        const p = L.pruefeKoerperwert(art.value, r.wert, frueher.length ? frueher[frueher.length - 1].gewicht : null);
        if (p.fehler) f.push(p.fehler); else if (p.warnung) w.push(p.warnung);
        const heuteWert = S.rows.find((x) => x.uebung === art.value && x.datum === datum.value);
        if (heuteWert && heuteWert.gewicht !== r.wert) w.push('Für ' + datumKurz(datum.value) + ' steht schon ' + fmt(heuteWert.gewicht) + ' ' + MESSWERTE[art.value] + '. Der alte Wert wird ersetzt.');
      }
      if (!tor(f, w)) return;
      S.rows = S.rows.filter((x) => !(x.uebung === art.value && x.datum === datum.value)).concat({ datum: datum.value, uebung: art.value, satz: 1, gewicht: r.wert, reps: null, rpe: null, notiz: '' });
      speichern(); haptik('ok'); rerender();
    });
    return el('div', { class: 'karte', id: 'koerperwerte' }, el('h2', {}, 'Körperwerte eintragen'),
      el('div', { class: 'leise' }, 'Gewicht morgens nüchtern, Taille auf Nabelhöhe, Hals unter dem Kehlkopf' + (S.profil.geschlecht === 'w' ? ', Hüfte an der breitesten Stelle.' : '.')),
      el('label', {}, 'Messwert'), art, el('label', {}, 'Wert'), wert, el('label', {}, 'Datum'), datum, fehler, knopf);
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

  // ---------- Profil und Trainingsplan als Datei ----------
  /** Übernimmt ein geprüftes Profil. Ersetzt nur, was in der Datei steht. Einträge im Log bleiben. */
  function profilUebernehmen(profil) {
    if (profil.einstellungen) { S.einstellungen = profil.einstellungen; L.setzeEinstellungen(S.einstellungen); }
    if (profil.plan) { S.plan = profil.plan; UEB = profil.plan; }
    if (profil.spielplan) S.spielplan = { ...S.spielplan, ...profil.spielplan };
    if (profil.ernaehrung) S.profil = { ...S.profil, ...profil.ernaehrung };
    if (profil.einschraenkungen) S.einschraenkungen = profil.einschraenkungen;
    if (profil.ausdauerplan) { S.ausdauerplan = { ...S.ausdauerplan, ...profil.ausdauerplan }; ui.planNeu = {}; ui.planVersatz = {}; }
    (profil.koerperwerte || []).forEach((k) => {
      S.rows = S.rows.filter((r) => !(r.uebung === k.art && r.datum === k.datum))
        .concat({ datum: k.datum, uebung: k.art, satz: 1, gewicht: k.wert, reps: null, rpe: null, notiz: k.notiz || '' });
    });
    S.eingerichtet = true;
    ui.alt = {}; ui.offen = {}; ui.planText = ''; ui.planPruefung = null; ui.planOffen = false; ui.datum = naechsterKrafttag(heute); ui.tab = ersterReiter();
    speichern();
  }

  function kopierenMit(aus, feld, text, ok) {
    const zeigen = () => { feld.value = text; ui.planText = text; feld.focus(); feld.select(); aus.replaceChildren(el('div', { class: 'banner gelb' }, 'Kopieren nicht möglich. Der Text steht im Feld, markiere und kopiere ihn von dort.')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => { aus.replaceChildren(el('div', { class: 'banner blau' }, ok)); }).catch(zeigen);
    else zeigen();
  }

  /** Eingabefeld, Prüfung und Vorschau für ein Profil; wird im Willkommensbildschirm und im Plan-Bereich genutzt */
  function profilImport() {
    const feld = el('textarea', { rows: 6, placeholder: 'Profil als JSON hier einfügen …', value: ui.planText, oninput: () => { ui.planText = feld.value; ui.planPruefung = null; } });
    const aus = el('div', {});
    const p = ui.planPruefung;
    if (p && p.fehler.length) {
      aus.append(el('div', { class: 'banner rot' }, el('b', {}, 'Nichts übernommen. Das muss korrigiert werden:'),
        el('ul', { class: 'einfach' }, p.fehler.slice(0, 8).map((f) => el('li', {}, f))), p.fehler.length > 8 ? '… und ' + (p.fehler.length - 8) + ' weitere.' : null));
    } else if (p) {
      const a = p.profil.plan ? L.planAenderungen(UEB, p.profil.plan, S.rows) : { neu: [], entfallen: [] };
      aus.append(el('div', { class: 'banner blau' }, el('b', {}, 'Das Profil ist gültig und stellt die App so ein:'),
        el('ul', { class: 'einfach' }, p.vorschau.map((t) => el('li', {}, t))),
        a.entfallen.length ? el('div', {}, 'Achtung, kommt nicht mehr vor (Einträge bleiben im Log, werden aber nicht mehr angezeigt): ' + a.entfallen.map((e) => e.name + ' (' + e.zeilen + ' Zeilen)').join(', ')) : null,
        el('div', { class: 'leise' }, 'Ersetzt wird nur, was in der Datei steht. Deine Trainingseinträge bleiben erhalten.')));
      aus.append(el('button', { class: 'knopf voll', onclick: () => { profilUebernehmen(p.profil); ui.meldung = 'Profil übernommen.'; render(); window.scrollTo(0, 0); } }, 'Profil übernehmen'));
    }
    return { feld, aus, kopieren: (text, ok) => kopierenMit(aus, feld, text, ok),
      knoepfe: el('button', { class: 'knopf leise voll', onclick: () => { ui.planText = feld.value; ui.planPruefung = L.profilPruefen(feld.value); render(); } }, 'Prüfen') };
  }

  function willkommenAnsicht() {
    const imp = profilImport();
    return el('div', {}, el('h1', {}, 'Willkommen'),
      el('div', { class: 'leise' }, 'Die App startet leer und richtet sich nach dir. So geht es in drei Schritten:'),
      el('div', { class: 'karte' }, el('h2', {}, '1. Prompt kopieren'),
        el('div', { class: 'leise' }, 'In einen Chat mit Claude (oder einem anderen KI-Chat) einfügen. Der Chat fragt dich nach deinen Sportarten, Trainingstagen, Zielen und optional deiner Ernährung, liest dir deinen Plan vor und ändert ihn mit dir, bis er passt.'),
        el('button', { class: 'knopf voll', onclick: () => imp.kopieren(L.planPromptStart(), 'Prompt kopiert. Jetzt im Chat einfügen und die Fragen beantworten.') }, 'Prompt für die Einrichtung kopieren')),
      el('div', { class: 'karte' }, el('h2', {}, '2. Antwort einfügen'),
        el('div', { class: 'leise' }, 'Am Ende gibt dir der Chat eine Profil-Datei als JSON. Füge sie hier ein und tippe auf „Prüfen“.'),
        imp.feld, imp.knoepfe, imp.aus),
      el('div', { class: 'karte' }, el('h2', {}, '3. Loslegen'),
        el('div', { class: 'leise' }, 'Du hast schon eine Profil-Datei (z. B. von einem anderen Gerät)? Füge sie oben ein. Alles bleibt auf deinem Gerät.')),
      el('button', { class: 'text', onclick: () => { S.eingerichtet = true; speichern(); ui.tab = 'einstellungen'; render(); } }, 'Ohne Profil starten (Sportarten selbst einstellen)'));
  }

  function planBereich() {
    const eigen = !!S.plan && S.plan.length > 0;
    const imp = profilImport();
    if (!ui.planOffen) {
      return el('div', { class: 'karte' }, el('h2', {}, 'Profil und Trainingsplan'),
        el('div', { class: 'leise' }, (eigen ? UEB.length + ' Übungen im Plan' : 'Noch kein Trainingsplan')),
        el('button', { class: 'knopf leise voll', onclick: () => { ui.planOffen = true; render(); } }, 'Plan oder Profil ändern'));
    }
    return el('div', { class: 'karte' }, el('h2', {}, 'Profil und Trainingsplan'),
      el('div', { class: 'leise' }, eigen ? UEB.length + ' Übungen im Plan.' : 'Noch kein Trainingsplan eingerichtet.'),
      el('div', { class: 'leise', style: 'margin-top:6px' }, 'Prompt kopieren, in einen Chat (z. B. Claude oder ChatGPT) einfügen, Fragen beantworten, die JSON-Antwort unten einfügen und prüfen.'),
      el('button', { class: 'knopf voll', onclick: () => imp.kopieren(L.planPromptStart(), 'Prompt kopiert. Jetzt in einen Chat einfügen, die Fragen beantworten und die JSON-Antwort unten einfügen.') }, 'Prompt: alles neu einrichten (kopieren)'),
      el('button', { class: 'knopf leise voll', onclick: () => imp.kopieren(L.planPromptNeu(), 'Prompt kopiert. Jetzt in einen Chat einfügen, die Fragen beantworten und die JSON-Antwort unten einfügen. Das Ergebnis ist nur ein Trainingsplan.') }, 'Prompt: nur neuen Trainingsplan (kopieren)'),
      el('button', { class: 'knopf leise voll', onclick: () => imp.kopieren(L.planVorlage(UEB), 'Vorlage kopiert. Jetzt im Chat einfügen und den Änderungswunsch eintragen.') }, 'Prompt: meinen Plan ändern (kopieren)'),
      el('button', { class: 'knopf leise voll', onclick: () => herunterladen('profil-' + heute + '.json', L.profilAlsText({ einstellungen: L.einstellungen(), plan: UEB, spielplan: S.spielplan, ernaehrung: S.profil, einschraenkungen: S.einschraenkungen, ausdauerplan: S.ausdauerplan, rows: S.rows })) }, 'Profil exportieren (JSON)'),
      el('label', {}, 'Profil oder Plan einfügen'), imp.feld, imp.knoepfe, imp.aus,
      el('button', { class: 'text', onclick: () => { ui.planOffen = false; ui.planPruefung = null; render(); } }, 'Schließen'),
      eigen ? doppeltipp('knopf rot voll', 'Plan entfernen', 'Wirklich entfernen? Nochmal tippen (Einträge bleiben)', () => { S.plan = []; UEB = []; ui.alt = {}; ui.offen = {}; speichern(); ui.meldung = 'Plan entfernt.'; render(); }) : null);
  }

  // ---------- Wochenreview (Reiter Verlauf) ----------
  function wochenreviewKarte() {
    if (!UEB.length) return null;
    if (!ui.reviewWoche) ui.reviewWoche = L.letzteDatenwoche(S.rows, UEB) || L.montag(heute);
    const w = ui.reviewWoche;
    const r = L.wochenreview(S.rows, UEB, w);
    const ende = L.addTage(w, 6);
    const kopf = el('div', { class: 'zeile spreizen' },
      el('button', { class: 'knopf leise', 'aria-label': 'Vorherige Woche', onclick: () => { ui.reviewWoche = L.addTage(w, -7); render(); } }, '◀'),
      el('div', { style: 'text-align:center' }, el('b', {}, datumKurz(w) + ' – ' + datumKurz(ende)),
        el('div', { class: 'leise' }, r.typ === 'vor Start' ? 'Vor dem Planstart' : TYP_NAME[r.typ])),
      el('button', { class: 'knopf leise', 'aria-label': 'Nächste Woche', onclick: () => { ui.reviewWoche = L.addTage(w, 7); render(); } }, '▶'));
    const karte = el('div', { class: 'karte' }, el('h2', {}, 'Wochenreview'),
      el('div', { class: 'leise' }, 'Was diese Woche gut lief und was als Nächstes ansteht. Rechnet nach denselben Regeln wie die Empfehlung im Reiter Training.'), kopf);
    if (!r.hatDaten) karte.append(el('div', { class: 'leise', style: 'margin-top:8px' }, 'Keine Krafteinheiten in dieser Woche.'));
    else if (r.deloadWoche) karte.append(el('div', { class: 'banner gelb', style: 'margin-top:8px' }, 'Deload-Woche: keine Steigerung. Danach geht es mit den Gewichten der letzten Aufbauwoche weiter.'));
    else {
      [['steigern', 'Steigern'], ['senken', 'Leichter'], ['halten', 'Halten'], ['manuell', 'Selbst entscheiden']].forEach(([k, titel]) => {
        if (!r.gruppen[k].length) return;
        // Eingeklappt, weil die Listen lang sind; der Zustand bleibt beim Blättern zwischen den Wochen erhalten
        const gruppe = el('details', { style: 'margin-top:10px' },
          el('summary', {}, el('span', { class: 'badge ' + k }, titel + ' (' + r.gruppen[k].length + ')'), el('span', { class: 'leise' }, ' – tippe zum Aufklappen')),
          r.gruppen[k].map((x) => el('div', { style: 'margin:6px 0' }, el('b', {}, x.name), el('div', { class: 'leise' }, x.text))));
        gruppe.open = !!(ui.reviewOffen && ui.reviewOffen[k]);
        gruppe.addEventListener('toggle', () => { ui.reviewOffen = { ...ui.reviewOffen, [k]: gruppe.open }; });
        karte.append(gruppe);
      });
    }
    if (r.hatDaten && !r.deloadWoche) {
      karte.append(r.deload.ja
        ? el('div', { class: 'banner gelb', style: 'margin-top:10px' }, el('b', {}, 'Nächste Woche Deload oder leichter: '), r.deload.gruende.join('; ') + '.',
          r.deload.naechsterTyp === 'deload' ? '' : el('div', { class: 'leise' }, 'Das ist nur ein Hinweis. Der Deload-Kalender bleibt, wie er ist. Du kannst die Woche trotzdem leichter machen.'))
        : el('div', { class: 'leise', style: 'margin-top:10px' }, 'Deload-Check: nicht nötig. Nächste Woche: ' + TYP_NAME[r.deload.naechsterTyp] + '.'));
    }
    if (r.schmerz.length) {
      karte.append(el('div', { class: 'banner rot', style: 'margin-top:10px' }, el('b', {}, 'Schmerz notiert: '),
        r.schmerz.map((x) => datumKurz(x.datum) + ' ' + x.uebung + ' („' + x.notiz + '“)').join('; ') + '. Nicht steigern, Belastung anpassen. Bei Knie- oder Gelenkschmerz, Schwellung oder wenn es länger als eine Woche anhält: Arzt oder Physio.'));
    }
    r.warnungen.forEach((x) => karte.append(el('div', { class: 'banner gelb', style: 'margin-top:10px' }, x)));
    return karte;
  }

  // ---------- Kalender und Kurven ----------
  // Sportfarben im Kalender: Training blass, Spiel/Turnier kräftig; mehrere Sportarten am Tag teilen die Zelle
  const sportRgb = (id, a) => { const h = L.SPORTARTEN[id].farbe; return 'rgba(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',') + ',' + a + ')'; };
  const sportAlpha = (art) => (art === 'Spiel' ? 0.6 : 0.22);
  function sportFlaeche(sp) {
    const teile = sp.map((x) => sportRgb(x.id, sportAlpha(x.art)));
    if (teile.length === 1) return teile[0];
    const n = teile.length;
    return 'linear-gradient(135deg,' + teile.map((c, i) => c + ' ' + (i * 100 / n) + '% ' + ((i + 1) * 100 / n) + '%').join(',') + ')';
  }

  function kalenderKarte() {
    const tage = L.monatsTage(ui.monat);
    const [j, m] = ui.monat.split('-').map(Number);
    const zellen = [];
    for (let i = 0; i < L.wochentag(tage[0]); i++) zellen.push(el('div', {}));
    const status = tage.map((d) => L.tagesstatus(S.rows, UEB, d, heute, spiele()));
    tage.forEach((d, i) => {
      const st = status[i];
      const sp = L.tagesSportarten(S.rows, d, S.spielplan);
      const faerbt = sp.length > 0 && (st.farbe === 'training' || st.farbe === 'blau');   // sonst bestimmt Kraft oder Ausdauer die Farbe, die Sportarten stehen dann als Punkte da
      zellen.push(el('button', {
        class: 'tag ' + (faerbt ? 'sport' : st.farbe) + (faerbt && sp.length === 1 && sp[0].art === 'Spiel' ? ' spiel' : '') + (d === heute ? ' heute' : ''),
        style: faerbt ? '--sportfarbe:' + L.SPORTARTEN[sp[0].id].farbe + ';background:' + sportFlaeche(sp) : null,
        'aria-label': d + (sp.length ? ' (' + sp.map((x) => L.SPORTARTEN[x.id].name + ' ' + (x.art === 'Spiel' ? L.spielWort(x.id) : 'Training')).join(', ') + ')' : ''),
        onclick: () => {
          const ids = L.reiterIds();
          const sportTab = ids.includes('sport') ? 'sport' : ids.find((i) => L.SPORTARTEN[i]);
          if (kraftWT().includes(L.wochentag(d))) { ui.datum = d; ui.tab = 'training'; } else if (sportTab) ui.tab = sportTab; else return;
          render(); window.scrollTo(0, 0);
        },
      }, String(Number(d.slice(8))), (st.ausdauer && st.ausdauer.length) || (st.ausdauerGeplant && st.ausdauerGeplant.length) || (!faerbt && sp.length)
        ? el('span', { class: 'punkte' }, faerbt ? [] : sp.map((x) => el('i', { class: 'punkt' + (x.art === 'Spiel' ? '' : ' leer'), style: x.art === 'Spiel' ? 'background:' + L.SPORTARTEN[x.id].farbe : 'border-color:' + L.SPORTARTEN[x.id].farbe })), (st.ausdauer || []).map((a) => el('i', { class: 'punkt ' + a })), (st.ausdauerGeplant || []).map((a) => el('i', { class: 'punkt leer ' + a }))) : null));
    });
    const gruen = status.filter((s) => s.farbe === 'gruen').length;
    const geplant = gruen + status.filter((s) => s.farbe === 'rot').length;
    const sprung = (n) => () => { ui.monat = L.monatVerschieben(ui.monat, n); render(); };
    return el('div', { class: 'karte' },
      el('div', { class: 'zeile spreizen' },
        el('button', { class: 'knopf leise', 'aria-label': 'Vorheriges Jahr', onclick: sprung(-12) }, '«'),
        el('button', { class: 'knopf leise', 'aria-label': 'Vorheriger Monat', onclick: sprung(-1) }, '‹'),
        el('h2', { style: 'margin:0;flex:1;text-align:center' }, MONATE[m - 1] + ' ' + j),
        el('button', { class: 'knopf leise', 'aria-label': 'Nächster Monat', onclick: sprung(1) }, '›'),
        el('button', { class: 'knopf leise', 'aria-label': 'Nächstes Jahr', onclick: sprung(12) }, '»')),
      el('div', { class: 'kal kopf' }, TAGE.map((t) => el('div', {}, t))),
      el('div', { class: 'kal' }, zellen),
      el('div', { class: 'legende' },
        el('span', {}, el('i', { class: 'kasten gruen' }), 'Trainiert'), el('span', {}, el('i', { class: 'kasten rot' }), 'Kraft ausgelassen'),
        kraftWT().length && UEB.length ? el('span', {}, el('i', { class: 'kasten offen' }), 'Kraft steht an') : null,
        L.SPORT_IDS.filter((i) => L.SPORTARTEN[i].typ === 'mannschaft' && L.einstellungen().module[i]).map((i) => el('span', {}, el('i', { class: 'kasten', style: 'background:' + sportRgb(i, 0.22) + ';box-shadow:inset 0 0 0 1px ' + L.SPORTARTEN[i].farbe }), el('i', { class: 'kasten', style: 'background:' + sportRgb(i, 0.6) }), L.SPORTARTEN[i].name)),
        L.SPORT_IDS.some((i) => L.SPORTARTEN[i].typ === 'mannschaft' && L.einstellungen().module[i]) ? el('span', {}, 'blass = Training, kräftig = ' + [...new Set(L.SPORT_IDS.filter((i) => L.SPORTARTEN[i].typ === 'mannschaft' && L.einstellungen().module[i]).map(L.spielWort))].join(' / ') + '; Punkt: Sport an einem Krafttag') : null,
        L.einstellungen().module.laufen && L.einstellungen().laufTage.length ? el('span', {}, el('i', { class: 'kasten laufen' }), 'Laufen geplant') : null,
        L.einstellungen().module.radfahren && L.einstellungen().radTage.length ? el('span', {}, el('i', { class: 'kasten rad' }), 'Rad geplant') : null,
        el('span', {}, el('i', { class: 'kasten grau' }), 'Ruhetag'),
        L.ausdauerTageIdx().length ? el('span', {}, el('i', { class: 'punkt laufen' }), ' erledigt, ', el('i', { class: 'punkt leer laufen' }), ' geplant (Laufen/Rad)') : null),
      geplant ? el('div', { class: 'leise', style: 'margin-top:6px' }, 'Kraft in diesem Monat: ' + gruen + ' von ' + geplant + ' Trainingstagen') : null);
  }

  /** opt: { modus: 'monat'|'jahr'|'alles', ref } – bei Monat/Jahr zeigt die Achse den ganzen Zeitraum; im Jahr ohne Punkte, Pausen ab 2 Wochen unterbrechen die Linie */
  function diagramm(punkte, opt) {
    const modus = (opt && opt.modus) || 'alles';
    const ref = opt && opt.ref;
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, a, text) => { const e = document.createElementNS(NS, tag); Object.entries(a || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (text !== undefined) e.textContent = text; return e; };
    const B = 320, H = 190, l = 40, r = 12, t = 12, u = 28;
    const svg = mk('svg', { viewBox: '0 0 ' + B + ' ' + H, class: 'diagramm', role: 'img', 'aria-label': 'Verlauf über die Zeit' });
    const tag = 86400000;
    let x0 = Date.parse(punkte[0].datum + 'T00:00:00Z'); let x1 = Date.parse(punkte[punkte.length - 1].datum + 'T00:00:00Z');
    if (modus === 'monat') { const [j, m] = ref.split('-').map(Number); x0 = Date.UTC(j, m - 1, 1); x1 = Date.UTC(j, m, 0); }
    else if (modus === 'jahr') { x0 = Date.UTC(Number(ref), 0, 1); x1 = Date.UTC(Number(ref), 11, 31); }
    else if (x1 - x0 < 7 * tag) { const mitte = (x0 + x1) / 2; x0 = mitte - 3.5 * tag; x1 = mitte + 3.5 * tag; }
    const ys = punkte.map((p) => p.wert);
    let lo = Math.min(...ys); let hi = Math.max(...ys);
    const spanne = hi - lo || Math.max(1, Math.abs(hi) * 0.1);
    lo -= spanne * 0.15; hi += spanne * 0.15;
    const X = (d) => l + ((Date.parse(d + 'T00:00:00Z') - x0) / (x1 - x0)) * (B - l - r);
    const Y = (v) => t + (1 - (v - lo) / (hi - lo)) * (H - t - u);
    [0, 0.5, 1].forEach((f) => {
      const v = lo + (hi - lo) * f;
      svg.append(mk('line', { x1: l, x2: B - r, y1: Y(v), y2: Y(v), class: 'achse' }), mk('text', { x: l - 4, y: Y(v) + 4, 'text-anchor': 'end', class: 'beschr' }, fmt(Math.round(v * 10) / 10)));
    });
    const kurz = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4);
    const XT = (ms) => l + ((ms - x0) / (x1 - x0)) * (B - l - r);
    if (modus === 'jahr') {
      MONATE.forEach((n, i) => svg.append(mk('text', { x: XT(Date.UTC(Number(ref), i, 1)), y: H - 8, class: 'beschr' }, n.slice(0, 3))));
    } else if (modus === 'monat') {
      [1, 8, 15, 22, 29].filter((d) => x0 + (d - 1) * tag <= x1).forEach((d) => svg.append(mk('text', { x: XT(x0 + (d - 1) * tag), y: H - 8, 'text-anchor': d === 1 ? 'start' : 'middle', class: 'beschr' }, d + '.')));
    } else {
      svg.append(mk('text', { x: l, y: H - 8, class: 'beschr' }, kurz(punkte[0].datum)),
        mk('text', { x: B - r, y: H - 8, 'text-anchor': 'end', class: 'beschr' }, kurz(punkte[punkte.length - 1].datum)));
    }
    // Pausen (mehr als 2 Wochen Abstand zwischen zwei Einträgen) unterbrechen die Linie, sonst sieht Urlaub wie Fortschritt aus
    // Körperwerte (Sprunghöhe, Gewicht …) misst man nur alle paar Wochen: dort bleibt die Linie durchgehend (opt.ohnePause)
    L.segmente(punkte, modus === 'monat' || (opt && opt.ohnePause) ? Infinity : 14).forEach((teil) => {
      if (teil.length > 1) svg.append(mk('polyline', { points: teil.map((p) => X(p.datum) + ',' + Y(p.wert)).join(' '), class: 'kurve' }));
      else if (modus === 'jahr') svg.append(mk('circle', { cx: X(teil[0].datum), cy: Y(teil[0].wert), r: 2.5, class: 'punktkurve' }));
    });
    if (modus === 'jahr') return svg;   // Jahresansicht: keine Punkte zum Antippen

    // Antippen eines Punktes zeigt eine kleine Nachricht (Datum und was gemacht wurde), erneutes Antippen oder Tippen daneben blendet sie aus
    const tip = mk('g', { class: 'tip', visibility: 'hidden', 'pointer-events': 'none' });
    const rahmen = mk('rect', { rx: 6, ry: 6, class: 'tiprahmen' });
    const kopf = mk('text', { class: 'tipkopf' }); const zeile1 = mk('text', { class: 'tiptext' }); const zeile2 = mk('text', { class: 'tiptext' });
    tip.append(rahmen, kopf, zeile1, zeile2);
    let gewaehlt = null; const sichtbar = [];
    const kuerzen = (t) => (t.length > 44 ? t.slice(0, 43) + '…' : t);
    const zeigen = (p, punkt) => {
      sichtbar.forEach((c) => c.classList.remove('gewaehlt'));
      if (gewaehlt === p) { gewaehlt = null; tip.setAttribute('visibility', 'hidden'); return; }
      gewaehlt = p; punkt.classList.add('gewaehlt');
      const infos = (p.info || [fmt(p.wert)]).map(kuerzen);
      const kopfText = datumKurz(p.datum) + (p.datum.slice(0, 4) !== String(heute).slice(0, 4) ? p.datum.slice(0, 4) : '');
      kopf.textContent = kopfText; zeile1.textContent = infos[0] || ''; zeile2.textContent = infos[1] || '';
      const zeilen = infos.slice(0, 2).length;
      const breite = Math.min(B - 4, Math.max(kopfText.length, ...infos.map((x) => x.length)) * 5.4 + 14);
      const hoehe = 16 + zeilen * 12;
      const x = Math.max(2, Math.min(B - breite - 2, X(p.datum) - breite / 2));
      const y = Y(p.wert) - hoehe - 9 >= 2 ? Y(p.wert) - hoehe - 9 : Y(p.wert) + 9;
      rahmen.setAttribute('x', x); rahmen.setAttribute('y', y); rahmen.setAttribute('width', breite); rahmen.setAttribute('height', hoehe);
      kopf.setAttribute('x', x + 7); kopf.setAttribute('y', y + 12);
      zeile1.setAttribute('x', x + 7); zeile1.setAttribute('y', y + 24); zeile2.setAttribute('x', x + 7); zeile2.setAttribute('y', y + 36);
      tip.setAttribute('visibility', 'visible');
    };
    punkte.forEach((p) => {
      const punkt = mk('circle', { cx: X(p.datum), cy: Y(p.wert), r: 3.5, class: 'punktkurve' });
      const treffer = mk('circle', { cx: X(p.datum), cy: Y(p.wert), r: 14, class: 'treffer', role: 'button', 'aria-label': 'Details vom ' + datumKurz(p.datum) });
      treffer.addEventListener('click', (ev) => { ev.stopPropagation(); zeigen(p, punkt); });
      sichtbar.push(punkt); svg.append(punkt, treffer);
    });
    svg.addEventListener('click', () => { gewaehlt = null; tip.setAttribute('visibility', 'hidden'); sichtbar.forEach((c) => c.classList.remove('gewaehlt')); });
    svg.append(tip);
    return svg;
  }

  /** Kurztext zu einer Einheit: „70 kg × 6/6/6/6“ */
  function satzInfo(cfg, saetze) {
    if (!saetze.length) return '';
    if (cfg.schritt_kg === null) return saetze.map((x) => x.reps).join('/') + ' Wdh.' + (L.hatHoehe(cfg) && saetze[0].gewicht > 0 ? ' · ' + gewichtText(cfg, saetze[0].gewicht) : '');
    const gew = [...new Set(saetze.map((x) => x.gewicht))];
    const rpe = saetze.map((x) => x.rpe).filter((x) => x !== null && x !== undefined);
    const text = gew.length === 1 ? gewichtText(cfg, gew[0]) + ' × ' + saetze.map((x) => x.reps).join('/')
      : saetze.map((x) => gewichtText(cfg, x.gewicht) + ' × ' + x.reps).join(', ');
    return text + (rpe.length ? ' · RPE ' + fmt(Math.max(...rpe)) : '');
  }

  const ausdauerKurvenAlle = () => L.SPORT_IDS.filter((id) => L.SPORTARTEN[id].typ === 'ausdauer' && L.einstellungen().module[id]).flatMap((id) => L.ausdauerKurven(S.rows, id));
  function kurvenDaten(name) {
    const ak = ausdauerKurvenAlle().find((k) => k.name === name);
    if (ak) return { punkte: ak.punkte, einheit: ak.einheit, cfg: null, art: 'max', farbe: AUSDAUER_FARBE[ak.id], hinweis: ak.hinweis, messung: !/Wochenkilometer|Tempo$/.test(ak.name) || /Kritisches/.test(ak.name) };
    const cfg = UEB.find((x) => x.name === name);
    if (cfg && L.hatHoehe(cfg)) {
      const punkte = L.verlaufFuer(S.rows, cfg.name).map((v) => ({ datum: v.datum, wert: Math.max(...v.saetze.map((s) => s.gewicht)), info: [satzInfo(cfg, v.saetze)] })).filter((p) => p.wert > 0);
      return { punkte, einheit: 'cm', cfg, art: 'max' };
    }
    if (cfg) {
      const verlauf = L.verlaufFuer(S.rows, cfg.name);
      const punkte = L.trainingswerte(S.rows, cfg).map((p) => {
        const v = verlauf.find((x) => x.datum === p.datum);
        return { ...p, info: [satzInfo(cfg, v ? v.saetze : []), 'geschätztes Maximum ≈ ' + fmt(p.wert) + ' kg'] };
      });
      return { punkte, einheit: 'kg', cfg, art: 'max' };
    }
    const einheit = MESSWERTE[name];
    return { punkte: L.messwerte(S.rows, name).map((p) => ({ ...p, info: [fmt(p.wert) + ' ' + einheit] })), einheit, cfg: null, art: 'mittel', messung: true };
  }

  function uebungsListe() {
    const namen = UEB.filter((x) => x.schritt_kg !== null || L.hatHoehe(x)).map((x) => x.name).concat(Object.keys(MESSWERTE)).filter((n) => S.rows.some((r) => r.uebung === n));
    if (!namen.length) return el('div', { class: 'karte' }, el('h2', {}, 'Übungen'), el('div', { class: 'leise' }, 'Sobald du etwas einträgst, erscheinen hier deine Übungen mit Kurve.'));
    // Eingeklappt, weil die Liste lang ist; der Zustand bleibt beim Zurückkehren von der Kurve erhalten
    const liste = el('details', { class: 'karte' }, el('summary', {}, el('b', {}, 'Übungen (' + namen.length + ')'), ' – tippe für die Kurven'),
      namen.map((n) => {
        const d = kurvenDaten(n);
        const letzte = d.punkte.length ? d.punkte[d.punkte.length - 1].wert : null;
        return el('button', { class: 'listenzeile', onclick: () => { ui.verlaufUebung = n; render(); window.scrollTo(0, 0); } },
          el('span', {}, n), el('span', { class: 'leise' }, letzte === null ? '–' : fmt(letzte) + ' ' + d.einheit));
      }));
    liste.open = !!ui.uebungenOffen;
    liste.addEventListener('toggle', () => { ui.uebungenOffen = liste.open; });
    return liste;
  }

  /** Verlauf für Laufen und Radfahren: Kurven pro Sportart (Wochenkilometer, Tempo, FTP bzw. kritisches Tempo) und Bestwerte */
  function ausdauerListe() {
    const ids = L.SPORT_IDS.filter((id) => L.SPORTARTEN[id].typ === 'ausdauer' && L.einstellungen().module[id]);
    const alle = ausdauerKurvenAlle();
    if (!alle.length) return null;
    const liste = el('details', { class: 'karte' }, el('summary', {}, el('b', {}, 'Laufen und Radfahren (' + alle.length + ')'), ' – tippe für die Kurven'));
    ids.forEach((id) => {
      const kurven = alle.filter((k) => k.id === id);
      if (!kurven.length) return;
      const b = L.bestleistungen(S.rows, id);
      liste.append(el('div', {}, el('div', { style: 'margin-top:10px' }, el('i', { class: 'kasten ' + AUSDAUER_KLASSE[id] }), ' ', el('b', {}, L.SPORTARTEN[id].name)),
        b ? el('div', { class: 'leise' }, 'Längste Strecke ' + fmt(b.laengste.km) + ' km · größte Woche ' + (b.woche ? fmt(b.woche.km) + ' km' : '–') + (b.schnellste ? ' · bestes Tempo ab 15 Min. ' + L.paceText(id, b.schnellste.km, b.schnellste.min).split(' · ')[0] : '')) : null,
        kurven.map((k) => el('button', { class: 'listenzeile', onclick: () => { ui.verlaufUebung = k.name; render(); window.scrollTo(0, 0); } },
          el('span', {}, k.name.split(' · ')[1]), el('span', { class: 'leise' }, fmt(k.punkte[k.punkte.length - 1].wert) + ' ' + k.einheit)))));
    });
    liste.open = !!ui.ausdauerOffen;
    liste.addEventListener('toggle', () => { ui.ausdauerOffen = liste.open; });
    return liste;
  }

  function uebungsDetail(name) {
    const d = kurvenDaten(name);
    const karte = el('div', { class: 'karte' },
      el('div', { class: 'zeile spreizen' }, el('h2', {}, name), el('button', { class: 'knopf leise', onclick: () => { ui.verlaufUebung = null; render(); } }, 'Zurück')));
    if (d.farbe) karte.style.setProperty('--akzent', d.farbe);   // Laufen türkis, Radfahren violett
    if (d.hinweis) karte.append(el('div', { class: 'leise' }, d.hinweis));
    if (!d.punkte.length) {
      karte.append(el('div', { class: 'banner gelb' }, d.cfg && d.cfg.unterstuetzt
        ? 'Für die Kurve brauche ich dein Körpergewicht. Trage es im Verlauf unter „Körperwerte“ ein.'
        : 'Noch keine Werte mit Wiederholungen.'));
      return karte;
    }
    if (d.cfg) {
      karte.append(el('div', { class: 'leise' }, L.hatHoehe(d.cfg)
        ? 'Wert = Höhe der Box in cm (höchster Satz). Nur Tage mit eingetragener Höhe.'
        : d.cfg.unterstuetzt
        ? 'Wert = geschätztes Maximalgewicht aus Körpergewicht minus Unterstützung und Wiederholungen (bester Satz). Weniger Hilfe = höhere Kurve.'
        : 'Wert = geschätztes Maximalgewicht aus Gewicht und Wiederholungen (bester Satz). Mehr Wiederholungen oder mehr Gewicht lassen die Kurve steigen.'));
    }
    // Zeitraum: Monat, Jahr oder Alles (gilt für alle Kurven, springt beim Wechsel zum letzten Eintrag)
    const alle = d.punkte;
    const zr = ui.zeitraum;
    const refAus = (m, p) => (m === 'monat' ? p.datum.slice(0, 7) : p.datum.slice(0, 4));
    if (zr.modus !== 'alles') {
      const erste = refAus(zr.modus, alle[0]); const letzte = refAus(zr.modus, alle[alle.length - 1]);
      if (!zr.ref || zr.ref.length !== (zr.modus === 'monat' ? 7 : 4)) zr.ref = letzte;
      if (zr.ref < erste) zr.ref = erste; if (zr.ref > letzte) zr.ref = letzte;   // nie außerhalb der Einträge dieser Übung
    }
    const waehle = (m) => () => { zr.modus = m; zr.ref = m === 'alles' ? null : refAus(m, alle[alle.length - 1]); render(); };
    karte.append(el('div', { class: 'chips' }, [['monat', 'Monat'], ['jahr', 'Jahr'], ['alles', 'Alles']].map(([m, t]) =>
      el('button', { class: 'chip' + (zr.modus === m ? ' aktiv' : ''), onclick: waehle(m) }, t))));
    if (zr.modus !== 'alles') {
      const erste = refAus(zr.modus, alle[0]); const letzte = refAus(zr.modus, alle[alle.length - 1]);
      const schiebe = (n) => () => { zr.ref = zr.modus === 'monat' ? L.monatVerschieben(zr.ref, n) : String(Number(zr.ref) + n); render(); };
      karte.append(el('div', { class: 'zeile spreizen' },
        el('button', { class: 'knopf leise', 'aria-label': zr.modus === 'monat' ? 'Vorheriger Monat' : 'Vorheriges Jahr', disabled: zr.ref <= erste, onclick: schiebe(-1) }, '‹'),
        el('b', {}, zr.modus === 'monat' ? MONATE[Number(zr.ref.slice(5)) - 1] + ' ' + zr.ref.slice(0, 4) : zr.ref),
        el('button', { class: 'knopf leise', 'aria-label': zr.modus === 'monat' ? 'Nächster Monat' : 'Nächstes Jahr', disabled: zr.ref >= letzte, onclick: schiebe(1) }, '›')));
    }
    const imZeitraum = L.zeitraumPunkte(alle, zr.modus, zr.ref);
    if (!imZeitraum.length) karte.append(el('div', { class: 'banner gelb' }, 'Keine Einträge in diesem Zeitraum.'));
    else {
      karte.append(diagramm(zr.modus === 'jahr' ? L.wochenPunkte(imZeitraum, d.art) : imZeitraum, { modus: zr.modus, ref: zr.ref, ohnePause: !!d.messung }));
      if (zr.modus === 'jahr') karte.append(el('div', { class: 'leise' }, 'Pro Woche ein Wert (' + (d.art === 'mittel' ? 'Durchschnitt' : 'bester Wert') + ').' + (d.messung ? '' : ' Pausen ab 2 Wochen unterbrechen die Linie.')));
    }
    const erster = imZeitraum.length ? imZeitraum[0].wert : null; const letzter = imZeitraum.length ? imZeitraum[imZeitraum.length - 1].wert : null;
    const best = imZeitraum.length ? Math.max(...imZeitraum.map((p) => p.wert)) : null;
    const proz = erster ? Math.round((letzter / erster - 1) * 1000) / 10 : null;
    const mit = (x) => (x === null ? '–' : fmt(x) + ' ' + d.einheit);
    karte.append(el('div', { class: 'zahlen' },
      el('div', { class: 'zahl' }, el('b', {}, mit(letzter)), 'Zuletzt'),
      el('div', { class: 'zahl' }, el('b', {}, mit(best)), 'Bestwert'),
      el('div', { class: 'zahl' }, el('b', {}, imZeitraum.length), imZeitraum.length === 1 ? 'Eintrag' : 'Einträge'),
      el('div', { class: 'zahl' }, el('b', {}, proz === null || imZeitraum.length < 2 ? '–' : (proz > 0 ? '+' : '') + fmt(proz) + ' %'), zr.modus === 'alles' ? 'seit Beginn' : 'im Zeitraum')));
    return karte;
  }

  function verlaufAnsicht() {
    const wurzel = el('div', {}, el('h1', {}, 'Verlauf'));
    if (ui.meldung) wurzel.append(el('div', { class: 'banner blau' }, ui.meldung));
    if (S.zurueckgestellt.length) {
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, S.zurueckgestellt.length + (S.zurueckgestellt.length === 1 ? ' Eintrag ist unbrauchbar' : ' Einträge sind unbrauchbar')),
        el('div', { class: 'leise' }, 'Diese Zeilen haben ein ungültiges Datum oder Texte statt Zahlen. Sie werden nicht angezeigt und nicht mitgerechnet, sind aber noch nicht gelöscht.'),
        el('button', { class: 'knopf leise voll', onclick: () => herunterladen('unbrauchbar-' + heute + '.json', JSON.stringify(S.zurueckgestellt, null, 1)) }, 'Als Datei sichern (JSON)'),
        doppeltipp('knopf rot voll', 'Endgültig löschen', 'Wirklich löschen? Nochmal tippen', () => { S.zurueckgestellt = []; speichern(); render(); })));
    }
    wurzel.append(kalenderKarte());
    const wr = wochenreviewKarte(); if (wr) wurzel.append(wr);
    if (ui.verlaufUebung) wurzel.append(uebungsDetail(ui.verlaufUebung));
    else { wurzel.append(uebungsListe()); const au = ausdauerListe(); if (au) wurzel.append(au); }
    wurzel.append(messwertBereich(render));

    const gw = wochenSchnitte('Körpergewicht');
    if (gw.length) {
      const zeilen = gw.slice(-8).reverse().map((g, i, arr) => {
        const vor = arr[i + 1];
        const proz = vor && vor.wert > 0 ? ((g.wert / vor.wert - 1) * 100) : null;
        return el('tr', {}, el('td', {}, 'ab ' + datumKurz(g.woche)), el('td', {}, fmt(Math.round(g.wert * 10) / 10) + ' kg'),
          el('td', {}, proz === null ? '–' : (proz > 0 ? '+' : '') + fmt(Math.round(proz * 100) / 100) + ' %'));
      });
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Körpergewicht (Wochenschnitt)'),
        el('table', {}, el('tr', {}, el('th', {}, 'Woche'), el('th', {}, 'Ø'), el('th', {}, 'Änderung')), zeilen)));
    }

    const datei = el('input', { type: 'file', accept: '.csv,text/csv', hidden: true, onchange: () => {
      const f = datei.files[0]; if (!f) return;
      f.text().then((t) => {
        const { rows, fehler, hinweise } = L.ausCsv(t);
        const key = (r) => r.datum + '|' + r.uebung + '|' + r.satz;
        const neu = new Set(rows.map(key));
        const vorher = S.rows;
        S.rows = S.rows.filter((r) => !neu.has(key(r))).concat(rows);
        if (!speichern()) {
          // Passt nicht in den Speicher: alten Stand behalten, statt halb importierte Daten im Arbeitsspeicher zu lassen
          const grund = speicherGrund;
          S.rows = vorher; speichern();
          ui.meldung = 'Import abgebrochen: ' + rows.length + ' Zeilen gelesen, aber ' + grund + '. Es wurde nichts geändert.';
        } else {
          ui.meldung = rows.length + ' Zeilen importiert' + (fehler.length ? ', ' + fehler.length + ' übersprungen. ' + fehler.slice(0, 5).join(' ') + (fehler.length > 5 ? ' … und ' + (fehler.length - 5) + ' weitere.' : '') : '.') + (hinweise.length ? ' ' + hinweise.join(' ') : '');
        }
        datei.value = '';
        render();
      }).catch(() => { ui.meldung = 'Die Datei konnte nicht gelesen werden.'; datei.value = ''; render(); });
    } });
    const alter = S.sicherung ? Math.floor((Date.parse(heute) - Date.parse(S.sicherung)) / 86400000) : null;
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Sicherung'),
      el('div', { class: 'leise' }, S.sicherung ? 'Letzte Sicherung: ' + datumKurz(S.sicherung) + ' (' + alter + ' Tage her)' : 'Noch nie gesichert.'),
      (S.rows.length && (alter === null || alter > 7)) ? el('div', { class: 'banner gelb' }, 'Bitte sichern (1× pro Woche).') : null,
      el('button', { class: 'knopf voll', onclick: () => { herunterladen('log-' + heute + '.csv', L.zuCsv(S.rows)); S.sicherung = heute; speichern(); render(); } }, 'Daten exportieren (CSV)'),
      el('button', { class: 'knopf leise voll', onclick: () => datei.click() }, 'CSV importieren'), datei,
      null));

    wurzel.append(planBereich());

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'iPhone: wichtig'),
      el('div', { class: 'leise' }, 'Safari → Teilen → „Zum Home-Bildschirm“, sonst löscht iOS Daten nach ca. 7 Tagen.')));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Alle Daten löschen'),
      doppeltipp('knopf rot voll', 'Alles löschen', 'Wirklich ALLES löschen? Nochmal tippen (vorher exportieren)', () => {
        S.rows = []; S.ausgefallen = {}; S.sicherung = null; speichern(); render();
      })));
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

  /** Woraus die Tageszahl besteht: Grundbedarf, Ziel (bei Aufbau/Abnehmen), Ausdauer der letzten 7 Tage, Summe */
  function aufschluesselung(e) {
    const vz = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const zeilen = [['Grundbedarf (Alltag, Training im Plan)', String(e.erhalt)]];
    if (e.zielAnpassung !== 0) zeilen.push(['Ziel: ' + e.ziel, vz(e.zielAnpassung)]);
    if (e.zuschlag > 0) zeilen.push(['Laufen/Rad, letzte 7 Tage', vz(e.zuschlag)]);
    const z = (l, w, fett) => el('div', { class: 'zeile spreizen', style: 'font-size:14px;margin:2px 0' + (fett ? ';font-weight:700' : '') }, el('span', { class: fett ? '' : 'leise' }, l), el('span', { style: 'white-space:nowrap;flex:none' }, w));
    return el('div', { style: 'margin-top:10px;border-top:1px solid var(--linie);padding-top:8px' },
      zeilen.map(([l, w]) => z(l, w + ' kcal')),
      zeilen.length > 1 ? z('Summe', e.kcal + ' kcal', true) : null,
      el('div', { class: 'leise', style: 'margin-top:4px;font-size:12px' }, 'Grundumsatz ' + e.grundumsatz + ' kcal, daraus mit Schritten und Training der Grundbedarf. Grobe Schätzung, dein Gewichtsverlauf entscheidet.'));
  }

  function ernaehrungAnsicht() {
    const wurzel = el('div', {}, el('h1', {}, 'Ernährung'));
    const p = S.profil;
    const gewicht = letzter('Körpergewicht');
    const person = { geschlecht: p.geschlecht, gewicht, groesse: p.groesse, alter: p.alter, schritte: p.schritte || 7000 };
    const ziel = p.ziel || 'erhalt';

    // Eingabe: einmal Alter, Größe, Gewicht – danach nur noch wiegen
    const fGeschlecht = el('select', { 'aria-label': 'Geschlecht' }, el('option', { value: '', selected: !L.geschlechtOk(p.geschlecht) }, 'Bitte wählen'),
      Object.keys(L.GESCHLECHT).map((k) => el('option', { value: k, selected: k === p.geschlecht }, L.GESCHLECHT[k])));
    const fAlter = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Jahre', value: p.alter || '' });
    const fGroesse = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'cm', value: p.groesse || '' });
    const fGewicht = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'kg', value: gewicht === null ? '' : String(gewicht).replace('.', ',') });
    const fSchritte = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Schritte pro Tag', value: p.schritte || '' });
    const fZiel = el('select', {}, Object.keys(L.ZIELE).map((k) => el('option', { value: k, selected: k === ziel }, L.ZIELE[k].name)));
    const fehler = el('div', { class: 'banner rot', hidden: true });
    const offen = !L.profilOk(person) || !L.geschlechtOk(person.geschlecht);
    const knopfBerechnen = el('button', { class: 'knopf voll' }, 'Berechnen');
    const form = el('div', { class: 'karte' }, el('h2', {}, 'Deine Daten'),
      !L.profilOk(person) && gewicht !== null ? el('div', { class: 'banner gelb' }, 'Dein zuletzt eingetragenes Gewicht (' + fmt(gewicht) + ' kg) liegt außerhalb von 40–200 kg. Trage es unten neu ein oder korrigiere es im Reiter Verlauf.') : null,
      el('div', { class: 'leise' }, 'Einmal eintragen. Danach reicht es, dich zu wiegen (Reiter „Verlauf“).'),
      !L.geschlechtOk(p.geschlecht) ? el('div', { class: 'banner gelb' }, 'Bitte wähle männlich oder weiblich. Die Kalorien werden unterschiedlich berechnet (der Grundumsatz unterscheidet sich um etwa 166 kcal pro Tag), ohne Angabe zeigt die App keine Zahlen.') : null,
      el('label', {}, 'Geschlecht (für die Kalorienrechnung)'), fGeschlecht, el('label', {}, 'Alter'), fAlter, el('label', {}, 'Größe (cm)'), fGroesse, el('label', {}, 'Gewicht heute (kg)'), fGewicht,
      el('label', {}, 'Schritte pro Tag (ungefähr)'), fSchritte, el('label', {}, 'Ziel'), fZiel, fehler,
      knopfBerechnen);
    knopfBerechnen.addEventListener('click', () => {
      const f = [];
      const lies = (feld, name) => { const r = L.leseZahl(feld.value); if (r.fehler) f.push(name + ': ' + r.fehler); return r.wert === undefined ? null : r.wert; };
      const neu = { geschlecht: fGeschlecht.value, alter: lies(fAlter, 'Alter'), groesse: lies(fGroesse, 'Größe'), schritte: null, ziel: fZiel.value };
      const g = lies(fGewicht, 'Gewicht');
      const sR = L.leseZahl(fSchritte.value);
      if (sR.fehler) f.push('Schritte: ' + sR.fehler);
      else if (sR.wert !== undefined) { const ps = L.pruefeSchritte(sR.wert); if (ps.fehler) f.push(ps.fehler); }
      neu.schritte = sR.wert !== undefined ? sR.wert : 7000;   // leer heißt: Standardwert 7000
      if (!L.geschlechtOk(neu.geschlecht)) f.unshift('Bitte männlich oder weiblich wählen.');
      if (!f.length && !L.profilOk({ gewicht: g, groesse: neu.groesse, alter: neu.alter })) f.push('Bitte Alter (14–80), Größe (100–250 cm) und Gewicht (40–200 kg) angeben.');
      if (f.length) { fehler.hidden = false; fehler.textContent = f.join(' '); return; }
      S.profil = { ...p, ...neu }; // Tipps und Mahlzeiten aus dem Profil bleiben erhalten
      if (g !== letzter('Körpergewicht') ) {
        S.rows = S.rows.filter((r) => !(r.uebung === 'Körpergewicht' && r.datum === heute)).concat({ datum: heute, uebung: 'Körpergewicht', satz: 1, gewicht: g, reps: null, rpe: null, notiz: '' });
      }
      speichern(); render();
    });

    if (offen) { wurzel.append(form); return wurzel; }

    const zuschlag = L.ausdauerZuschlag(S.rows, heute, gewicht);
    const e = L.ernaehrung(person, ziel, zuschlag, p.mahlzeiten);
    if (heute < L.addTage(L.einstellungen().start, 28) && ziel !== 'erhalt') {
      wurzel.append(el('div', { class: 'banner blau' }, 'Empfehlung: Iss die ersten 4 Wochen auf Erhalt und miss Gewicht und Taille. Danach entscheiden wir, ob ein Defizit überhaupt nötig ist.'));
    }
    wurzel.append(el('div', { class: 'karte' }, el('div', { class: 'leise' }, 'Ziel: ' + e.ziel + ' · Schätzwert für ' + fmt(person.gewicht) + ' kg'),
      el('div', { class: 'gewicht' }, e.kcal + ' kcal pro Tag'),
      el('div', { class: 'zahlen', style: 'margin-top:8px' },
        el('div', { class: 'zahl' }, el('b', {}, e.protein + ' g'), 'Protein'),
        el('div', { class: 'zahl' }, el('b', {}, e.kh + ' g'), 'Kohlenhydrate'),
        el('div', { class: 'zahl' }, el('b', {}, e.fett + ' g'), 'Fett'),
        el('div', { class: 'zahl' }, el('b', {}, '≈ ' + e.ballaststoffe + ' g'), 'Ballaststoffe')),
      aufschluesselung(e),
      el('div', { class: 'leise', style: 'margin-top:8px' }, 'Getränke: ca. ' + fmt(e.wasserL) + ' Liter pro Tag (Wasser, ungesüßter Tee), an Trainingstagen etwas mehr. Hellgelber Urin ist ein gutes Zeichen.')));

    const trend = L.kalorienAnpassung(wochenMitAnzahl(), ziel);
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Passt das? Dein Gewichtsverlauf entscheidet'),
      el('div', { class: 'leise' }, 'Die Zahlen oben sind berechnet, nicht gemessen. Dein Wochenschnitt zeigt, ob sie stimmen.'),
      el('div', { class: trend.deltaKcal === 0 ? 'banner blau' : 'banner gelb' }, trend.text)));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Beispiel-Tag'),
      e.mahlzeiten.map((m) => el('div', { style: 'margin:10px 0' }, el('div', { class: 'zeile spreizen' }, el('b', {}, m.name), el('span', { class: 'leise' }, m.zeit)),
        el('div', {}, '≈ ' + m.kcal + ' kcal · ' + m.protein + ' g Protein · ' + m.kh + ' g KH · ' + m.fett + ' g Fett'),
        el('div', { class: 'leise' }, m.beispiel)))));

    const tipps = Array.isArray(p.tipps) && p.tipps.length ? p.tipps : L.STANDARD_TIPPS;
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'So setzt du es um'), el('ul', { class: 'einfach' }, tipps.map((t) => el('li', {}, t))),
      Array.isArray(p.tipps) && p.tipps.length ? null : el('div', { class: 'leise' }, 'Allgemeine Tipps. Eigene Tipps zu deinem Plan kommen mit dem Profil-Import.')));

    const taille = letzter('Taille'); const hals = letzter('Hals'); const frau = p.geschlecht === 'w'; const hueft = letzter('Hüfte');
    const bf = taille && hals && (!frau || hueft) ? L.koerperfettNavy(taille, hals, person.groesse, p.geschlecht, hueft) : null;
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Körperfett'),
      bf !== null ? el('div', {}, el('span', { class: 'gewicht' }, '≈ ' + fmt(bf) + ' %'), el('div', { class: 'leise' }, 'Navy-Formel aus ' + (frau ? 'Taille, Hüfte und Hals' : 'Taille und Hals') + ', Genauigkeit etwa ±3–4 Prozentpunkte. Taugt für den Verlauf, nicht für eine genaue Zahl.'))
        : el('div', { class: 'leise' }, 'Trage im Reiter „Verlauf“ ' + (frau ? 'Taille, Hüfte und Hals' : 'Taille und Hals') + ' ein, dann zeigt die App eine Schätzung (Navy-Formel).')));
    wurzel.append(el('details', { class: 'karte' }, el('summary', {}, 'Meine Daten ändern'), form));
    wurzel.append(el('div', { class: 'leise' }, 'Keine Ernährungsberatung und kein Ersatz für Arzt oder Ernährungsberater. Bei Essstörungen oder Vorerkrankungen bitte ärztlich abklären.'));
    return wurzel;
  }

  // ---------- Einstellungen ----------
  function einstellungenAnsicht() {
    const wurzel = el('div', {}, el('h1', {}, 'Einstellungen'),
      el('div', { class: 'leise' }, 'Schalte ein, was du trainierst. Reiter, Kalender und Wochenrhythmus richten sich danach. Verlauf und Ernährung sind immer da.'));
    const e = L.einstellungen();
    const aendern = (neu) => { S.einstellungen = L.einstellungenBereinigen({ ...e, ...neu }); L.setzeEinstellungen(S.einstellungen); speichern(); ui.datum = naechsterKrafttag(ui.datum); render(); };
    const schalter = (text, an, onchange, farbe) => el('label', { class: 'schalter', style: farbe ? '--c:' + farbe : null },
      el('span', {}, text), el('span', { class: 'sw-box' }, el('input', { type: 'checkbox', role: 'switch', checked: an, onchange: (ev) => onchange(ev.target.checked) }), el('span', { class: 'sw' })));
    const tagWahl = (aktiv, onwahl, leerOk) => el('div', { class: 'chips' }, TAGE.map((t) => el('button', {
      class: 'chip' + (aktiv.includes(t) ? ' aktiv' : ''), 'aria-pressed': aktiv.includes(t) ? 'true' : 'false',
      onclick: () => { const neu = aktiv.includes(t) ? aktiv.filter((x) => x !== t) : aktiv.concat(t); if (neu.length || leerOk) onwahl(neu); },
    }, t)));

    const ARTEN = [['kraft', 'Krafttraining']].concat(L.SPORT_IDS.map((id) => [id, L.SPORTARTEN[id].name]));
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Sportarten'),
      ARTEN.map(([k, name]) => schalter(name, e.module[k], (v) => aendern({ module: { ...e.module, [k]: v } }), k === 'kraft' ? null : L.SPORTARTEN[k].farbe)),
      el('div', { class: 'leise' }, 'Aus bedeutet: die Sportart verschwindet aus der Leiste und dem Kalender. Deine Einträge bleiben erhalten. Bis zu 3 Sportarten (Kraft zählt mit) haben einen eigenen Reiter, ab 4 gibt es den Sammel-Reiter „Sport“.')));

    if (e.module.kraft) {
      const planTage = TAGE.filter((t) => UEB.some((u) => u.tag === t));
      const fehlt = planTage.filter((t) => !e.kraftTage.includes(t));
      const beinWahl = el('select', { onchange: () => aendern({ beinTag: beinWahl.value }) },
        el('option', { value: '', selected: e.beinTag === '' }, 'keinen'), TAGE.map((t) => el('option', { value: t, selected: t === e.beinTag }, t)));
      wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Krafttage'), tagWahl(e.kraftTage, (neu) => aendern({ kraftTage: neu })),
        el('div', { class: 'leise' }, 'Dein Plan hat Übungen für: ' + (planTage.join(', ') || 'keinen Tag') + '.'),
        fehlt.length ? el('div', { class: 'banner gelb' }, 'Für ' + fehlt.join(', ') + ' hat dein Plan Übungen, aber der Tag ist hier nicht gewählt. Diese Übungen werden nicht angezeigt. Wähle den Tag oder ändere den Plan im Reiter Verlauf.') : null,
        e.kraftTage.filter((t) => !planTage.includes(t)).length ? el('div', { class: 'leise' }, 'Ohne Übungen im Plan: ' + e.kraftTage.filter((t) => !planTage.includes(t)).join(', ') + '. Importiere einen Plan, der diese Tage nutzt (Reiter Verlauf).') : null,
        el('label', {}, 'Schwerer Beintag (davor warnt die App bei harter Ausdauer-Einheit)'), beinWahl));
    }
    L.SPORT_IDS.filter((id) => e.module[id]).forEach((id) => {
      const sp = L.SPORTARTEN[id]; const mann = sp.typ === 'mannschaft';
      wurzel.append(el('div', { class: 'karte', style: '--akzent:' + sp.farbe }, el('h2', {}, mann ? sp.name + '-Training' : sp.name + ' (geplante Tage)'),   // Tage in der Farbe der Sportart
        tagWahl(e[sp.tage], (neu) => aendern({ [sp.tage]: neu }), !mann),
        el('div', { class: 'leise' }, mann ? 'An diesen Tagen zeigt der Kalender Training. ' + (sp.turnier ? 'Turniere' : 'Spiele') + ' trägst du im Reiter ein.'
          : 'Optional. Geplante Tage erscheinen im Kalender, und vor dem Beintag gibt es einen Hinweis. Einheiten trägst du im Reiter ein.')));
    });

    const start = el('input', { type: 'date', value: e.start, onchange: () => { if (start.value) aendern({ start: start.value }); } });
    const takt = el('select', { onchange: () => aendern({ deloadAlle: Number(takt.value) }) },
      [3, 4, 5, 6].map((n) => el('option', { value: n, selected: n === e.deloadAlle }, 'alle ' + n + ' Wochen')));
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Wochenrhythmus'),
      el('label', {}, 'Start (wird auf den Montag der Woche gesetzt)'), start,
      el('label', {}, 'Deload-Woche (weniger Sätze, Gewichte halten)'), takt));

    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Wiege-Erinnerung'),
      schalter('Erinnern, wenn ich heute noch nicht gewogen habe', e.wiegenErinnerung, (v) => aendern({ wiegenErinnerung: v })),
      el('div', { class: 'leise' }, 'Der Hinweis steht oben im Reiter Training, bis du dein Körpergewicht einträgst. Die App erinnert nur, wenn du sie öffnest. Aus bedeutet: kein Hinweis, deine Gewichte bleiben erhalten.')));

    if (kannVibrieren) wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Vibration'),
      schalter('Vibration beim Speichern und Entfernen', S.haptik !== false, (v) => { S.haptik = v; speichern(); haptik('ok'); }),
      el('div', { class: 'leise' }, 'Das Aufleuchten und Eindrücken beim Antippen bleibt immer an.')));

    const einschrFeld = el('textarea', { rows: 3, placeholder: 'z. B. Knie: Landungen vorsichtig steigern', value: S.einschraenkungen.join('\n') });
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Einschränkungen'),
      el('div', { class: 'leise' }, 'Optional, eine pro Zeile (höchstens 6). Die App nennt sie in Hinweisen zu harten Ausdauer-Einheiten und gibt sie an den Chat weiter, wenn du einen Plan erstellen lässt. Sie ersetzen keinen Arzt oder Physio.'),
      einschrFeld, el('button', { class: 'knopf leise voll', onclick: () => {
        S.einschraenkungen = einschrFeld.value.split('\n').map((t) => t.trim().slice(0, 160)).filter(Boolean).slice(0, 6); speichern(); ui.meldung = 'Einschränkungen gespeichert.'; render();
      } }, 'Speichern')));
    wurzel.append(el('div', { class: 'karte' }, el('h2', {}, 'Profil'),
      el('div', { class: 'leise' }, 'Alles auf einmal einrichten (oder sichern): Prompt kopieren, im Chat beantworten, JSON einfügen. Du findest das im Reiter Verlauf unter „Plan oder Profil ändern“.'),
      el('button', { class: 'knopf leise voll', onclick: () => { ui.tab = 'verlauf'; ui.planOffen = true; render(); window.scrollTo(0, 0); } }, 'Profil importieren oder exportieren')));

    wurzel.append(el('button', { class: 'knopf leise voll', onclick: () => { S.einstellungen = null; L.setzeEinstellungen(null); speichern(); ui.datum = naechsterKrafttag(heute); render(); } }, 'Einstellungen zurücksetzen (alle Sportarten aus)'));
    return wurzel;
  }

  // ---------- Rahmen ----------
  // Reiter richten sich nach den Einstellungen; der Einstellungen-Reiter ist immer da
  function reiter() {
    const AUSWAHL = {
      training: ['training', 'Training', trainingAnsicht], sport: ['sport', 'Sport', sportAnsicht],
      verlauf: ['verlauf', 'Verlauf', verlaufAnsicht], ernaehrung: ['ernaehrung', 'Ernährung', ernaehrungAnsicht],
      einstellungen: ['einstellungen', 'Einstell.', einstellungenAnsicht],
    };
    L.SPORT_IDS.forEach((id) => { AUSWAHL[id] = [id, L.SPORTARTEN[id].name, () => sportInhalt(id)]; });
    return L.reiterIds().map((id) => [id, AUSWAHL[id][0], AUSWAHL[id][1], AUSWAHL[id][2]]);
  }
  function render() {
    if (!S.eingerichtet) {
      document.getElementById('inhalt').replaceChildren(willkommenAnsicht());
      document.getElementById('nav').replaceChildren();
      speicherBanner();
      return;
    }
    const TABS = reiter();
    const tab = TABS.find((t) => t[0] === ui.tab) || TABS[0];
    ui.tab = tab[0];
    const inhalt = document.getElementById('inhalt');
    inhalt.replaceChildren(tab[3]());
    speicherBanner();
    document.getElementById('nav').replaceChildren(...TABS.map((t) => el('button', {
      class: t[0] === ui.tab ? 'aktiv' : '', onclick: () => { haptik('leicht'); ui.tab = t[0]; ui.meldung = ''; render(); window.scrollTo(0, 0); },
    }, el('b', {}, icon(t[1])), t[2])));
  }
  render();
  // Datumswechsel über Nacht: „heute“ wird nur beim Start gelesen. Kommt die App nach Mitternacht wieder nach vorn, lädt sie neu (nicht mitten in einer Eingabe).
  const tippt = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName);
  const datumPruefen = () => {
    if (document.hidden || L.heuteIso() === heute) return;
    if (!tippt()) location.reload();
    else document.addEventListener('focusout', () => setTimeout(() => location.reload(), 300), { once: true });
  };
  document.addEventListener('visibilitychange', datumPruefen);
  window.addEventListener('pageshow', datumPruefen);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // Neue Version erkannt: Seite von selbst neu laden (nicht mitten in einer Eingabe), damit nicht erst der zweite Start sie zeigt
    const hatteWorker = !!navigator.serviceWorker.controller;
    let nachladen = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hatteWorker || nachladen) return;
      nachladen = true;
      if (!tippt()) location.reload();
      else document.addEventListener('focusout', () => setTimeout(() => location.reload(), 300), { once: true });
    });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
