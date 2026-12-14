/* Logik der Trainingsapp: Kalender, Empfehlung fürs nächste Workout, CSV.
   Läuft im Browser (window.Logik) und in Node (Tests in pruefen/).
   Die Regeln entsprechen plan.md und wochenreview.py. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Logik = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Datum (ISO-Strings, immer UTC, damit Zeitzonen nichts verschieben) ----------
  const TAG_MS = 86400000;
  const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const addTage = (d, n) => iso(ms(d) + n * TAG_MS);
  const wochentag = (d) => (new Date(ms(d)).getUTCDay() + 6) % 7; // Mo = 0
  const montag = (d) => addTage(d, -wochentag(d));
  const heuteIso = () => {
    const n = new Date();
    const p = (x) => String(x).padStart(2, '0');
    return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate());
  };
  const fmt = (x) => String(Math.round(x * 100) / 100).replace('.', ',');

  // ---------- Kalender (3 Wochen Aufbau, dann Deload; Doppelspielwochen = Deload) ----------
  const START = '2026-12-14';
  const FESTE_WOCHEN = {
    '2026-12-14': 'einstieg',
    '2026-12-21': 'aufbau',
    '2026-12-28': 'aufbau',
    '2027-01-04': 'deload',
    '2027-01-11': 'spielwoche', // Beintraining bewusst leicht
  };
  const DOPPELSPIELWOCHEN = ['2027-01-18', '2027-04-19'];

  function wochenplan(bisMontag) {
    const typen = {};
    let aufbau = 0;
    for (let w = START; w <= bisMontag; w = addTage(w, 7)) {
      let t;
      if (FESTE_WOCHEN[w]) t = FESTE_WOCHEN[w];
      else if (DOPPELSPIELWOCHEN.includes(w)) t = 'deload';
      else if (aufbau >= 3 && !DOPPELSPIELWOCHEN.includes(addTage(w, 7))) t = 'deload';
      else t = 'aufbau';
      typen[w] = t;
      aufbau = t === 'deload' ? 0 : aufbau + 1;
    }
    return typen;
  }

  /** Wochentyp für ein beliebiges Datum: einstieg | aufbau | deload | spielwoche */
  function wochentyp(datum) {
    const m = montag(datum);
    if (m < START) return 'aufbau';
    return wochenplan(m)[m];
  }

  // ---------- Bewertung einer Einheit ----------
  const ALTERNATIVEN = [['Klimmzüge', 'Latzug'], ['Trap-Bar-Kreuzheben', 'Rumänisches Kreuzheben']];
  const PRO_SEITE = ['Pallof Press', 'Bulgarian Split Squat'];

  function schmerz(notiz) {
    const t = String(notiz || '').toLowerCase().replace(/\b(kein|keine|keinen|ohne)\s+\w*schmerz\w*/g, '');
    return /schmerz|stech|\bpain\b/.test(t);
  }

  function repsText(cfg) {
    const r = cfg.wdh_min === cfg.wdh_max ? String(cfg.wdh_min) : cfg.wdh_min + '–' + cfg.wdh_max;
    return cfg.saetze + ' × ' + r + (PRO_SEITE.includes(cfg.name) ? ' pro Seite' : '');
  }

  /** Bewertet die Sätze einer Einheit. -> { status, top, text }
      status: steigern | halten | senken | manuell */
  function beurteile(cfg, saetze) {
    const top = Math.max(...saetze.map((s) => s.gewicht));
    const arbeit = saetze.filter((s) => s.gewicht === top);
    const reps = arbeit.map((s) => s.reps);
    const rpes = arbeit.map((s) => s.rpe).filter((r) => r !== null && r !== undefined && r !== '');
    const minReps = Math.min(...reps);
    const ist = arbeit.length + ' Sätze bei ' + gewichtText(cfg, top) + ': ' + reps.join('/') + ' Wdh.';
    const aus = (status, text) => ({ status, top, text });

    if (saetze.some((s) => schmerz(s.notiz))) return aus('halten', 'Schmerz notiert, nicht steigern');
    if (cfg.schritt_kg === null) return aus('manuell', 'selbst entscheiden (Höhe, Zusatzlast, Technik)');
    const bereich = cfg.wdh_min < cfg.wdh_max;
    const zuSchwer = bereich ? minReps < cfg.wdh_min : minReps <= cfg.wdh_min - 2;
    if (zuSchwer) return aus('senken', 'Letztes Mal ' + ist + ' – zu schwer, ca. 5 % weniger');
    if (arbeit.length < cfg.saetze) return aus('halten', 'Letztes Mal ' + ist + ' – es fehlten Sätze');
    if (minReps < cfg.wdh_max) return aus('halten', 'Letztes Mal ' + ist + ' – obere Wiederholungszahl in allen Sätzen schaffen');
    if (rpes.length && Math.max(...rpes) > 9) return aus('halten', 'Letztes Mal RPE ' + fmt(Math.max(...rpes)) + ' – erst sauberer, dann steigern');
    if (saetze.some((s) => /unsauber|abgefälscht|geschummelt/.test(String(s.notiz || '').toLowerCase()))) {
      return aus('halten', 'Technik war laut Notiz nicht sauber');
    }
    if (cfg.unterstuetzt && top < 0) return aus('steigern', 'Letztes Mal ' + ist + ' – geschafft, jetzt ' + fmt(schritt(cfg, top)) + ' kg weniger Unterstützung');
    return aus('steigern', 'Letztes Mal ' + ist + ' – geschafft, jetzt +' + fmt(schritt(cfg, top)) + ' kg');
  }

  const runden = (x, schritt) => Math.round(x / schritt) * schritt;

  /* Unterstützte Übungen (Klimmzug-Maschine): Unterstützung wird als NEGATIVES Gewicht gespeichert
     (-40 = 40 kg Unterstützung, 0 = Eigengewicht, +2,5 = Zusatzlast). Steigern heißt dann: weniger Unterstützung. */
  function schritt(cfg, top) { return cfg.unterstuetzt && top >= 0 ? 2.5 : cfg.schritt_kg; }
  function gewichtText(cfg, g) {
    if (g === 0) return 'Eigengewicht';
    if (cfg && cfg.unterstuetzt) return g < 0 ? fmt(-g) + ' kg Unterstützung' : '+' + fmt(g) + ' kg Zusatz';
    return fmt(g) + ' kg';
  }
  /** Zahl im Eingabefeld <-> gespeichertes Gewicht (bei unterstützten Übungen mit umgedrehtem Vorzeichen) */
  const anzeigeWert = (cfg, g) => (cfg && cfg.unterstuetzt && g !== 0 ? -g : g);
  const speicherWert = anzeigeWert;

  /** Empfehlung für das nächste Workout einer Übung.
      verlauf: [{ datum, saetze: [{gewicht, reps, rpe, notiz}] }] (alle bisherigen Einheiten)
      -> { gewicht (null = noch kein Startgewicht), saetze, wdh, status, hinweis } */
  function empfehlung(cfg, verlauf, heute) {
    const typ = wochentyp(heute);
    const reduziert = typ === 'deload' || (typ === 'spielwoche' && cfg.tag === 'Mi');
    const saetze = reduziert ? Math.max(1, Math.round(cfg.saetze * 0.6)) : cfg.saetze;
    const zielText = repsText({ ...cfg, saetze });

    const frueher = verlauf.filter((v) => v.datum < heute).sort((a, b) => (a.datum < b.datum ? -1 : 1));
    if (!frueher.length) {
      return {
        gewicht: null, saetze, wdh: zielText, status: 'start',
        hinweis: cfg.unterstuetzt
          ? 'Noch keine Daten. Wähle so viel Unterstützung, dass du die Wiederholungen sauber schaffst und noch 2–3 übrig hättest.'
          : 'Noch keine Daten. Nimm ein Gewicht, mit dem du die Wiederholungen sauber schaffst und noch 2–3 übrig hättest.',
      };
    }
    // Basis: letzte Einheit außerhalb einer Deload-Woche (Deload-Gewichte sagen nichts über die Form)
    const normale = frueher.filter((v) => wochentyp(v.datum) !== 'deload');
    const basis = (normale.length ? normale : frueher).slice(-1)[0];
    const b = beurteile(cfg, basis.saetze);

    let gewicht = b.top;
    let status = b.status;
    let hinweis = b.text;
    if (b.status === 'steigern') gewicht = b.top + schritt(cfg, b.top);
    if (b.status === 'senken') {
      gewicht = cfg.unterstuetzt
        ? (b.top > 0 ? Math.max(0, b.top - 2.5) : b.top - cfg.schritt_kg)   // mehr Unterstützung
        : runden(b.top * 0.95, cfg.schritt_kg / 2);
    }
    if (reduziert) {
      gewicht = b.top;
      status = 'deload';
      hinweis = (typ === 'deload' ? 'Deload-Woche' : 'Spielwoche, Beine leicht') +
        ': Gewicht halten, etwa 40 % weniger Sätze. ' + (b.status === 'steigern' ? 'Die Steigerung folgt danach.' : '');
    }
    return { gewicht, saetze, wdh: zielText, status, hinweis: hinweis.trim() };
  }

  // ---------- Log-Zeilen <-> Verlauf ----------
  /** rows: [{datum, uebung, satz, gewicht, reps, rpe, notiz}] -> Einheiten einer Übung */
  function verlaufFuer(rows, uebung) {
    const nach = {};
    rows.filter((r) => r.uebung === uebung).forEach((r) => {
      (nach[r.datum] = nach[r.datum] || []).push(r);
    });
    return Object.keys(nach).sort().map((d) => ({
      datum: d,
      saetze: nach[d].sort((a, b) => a.satz - b.satz),
    }));
  }

  // ---------- CSV (gleiches Format wie log.csv) ----------
  const KOPF = 'Datum,Übung,Satz,Gewicht,Wiederholungen,RPE,Notiz';
  const csvFeld = (v) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);

  function zuCsv(rows) {
    const zeilen = rows.slice().sort((a, b) => (a.datum + a.uebung + String(a.satz).padStart(3, '0')
      < b.datum + b.uebung + String(b.satz).padStart(3, '0') ? -1 : 1)).map((r) => [
      r.datum, r.uebung, r.satz, String(r.gewicht).replace('.', ','), r.reps ?? '', r.rpe ?? '', r.notiz || '',
    ].map((v) => csvFeld(String(v))).join(','));
    return [KOPF, ...zeilen].join('\n') + '\n';
  }

  function csvZeilen(text) {
    const zeilen = []; let z = []; let f = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { z.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        z.push(f); f = ''; zeilen.push(z); z = [];
      } else f += c;
    }
    if (f !== '' || z.length) { z.push(f); zeilen.push(z); }
    return zeilen.filter((r) => r.some((v) => v.trim() !== ''));
  }

  /** -> { rows, fehler[] } */
  function ausCsv(text) {
    const rows = []; const fehler = [];
    csvZeilen(text.replace(/^﻿/, '')).slice(1).forEach((c, i) => {
      const n = i + 2;
      const datum = (c[0] || '').trim();
      const gew = (c[3] || '').trim().replace(',', '.');
      const rpe = (c[5] || '').trim().replace(',', '.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || !(c[1] || '').trim() || (gew !== '' && isNaN(Number(gew)))) {
        fehler.push('Zeile ' + n + ': ungültig'); return;
      }
      rows.push({
        datum, uebung: c[1].trim(), satz: parseInt(c[2], 10) || 1,
        gewicht: gew === '' ? 0 : Number(gew),
        reps: (c[4] || '').trim() === '' ? null : parseInt(c[4], 10),
        rpe: rpe === '' ? null : Number(rpe),
        notiz: (c[6] || '').trim(),
      });
    });
    return { rows, fehler };
  }

  // ---------- Ernährung (Schätzung, kein Messwert) ----------
  const ZIELE = {
    erhalt: { name: 'Erhalt', faktor: 1.0, protein: 1.8, bereich: [-0.25, 0.25] },
    aufbau: { name: 'Aufbau', faktor: 1.07, protein: 1.8, bereich: [0.1, 0.3] },
    abnehmen: { name: 'Abnehmen (moderat)', faktor: 0.9, protein: 2.0, bereich: [-0.5, -0.2] },
  };
  const runden50 = (x) => Math.round(x / 50) * 50;

  function profilOk(p) {
    return !!p && p.gewicht >= 40 && p.gewicht <= 200 && p.groesse >= 100 && p.groesse <= 250 && p.alter >= 14 && p.alter <= 80;
  }

  /** Grundumsatz nach Mifflin-St Jeor (Männer) */
  const grundumsatz = (p) => 10 * p.gewicht + 6.25 * p.groesse - 5 * p.alter + 5;

  /** Erhaltsbedarf: Grundumsatz × Alltagsfaktor (nach Schritten) + ca. 300 kcal/Tag für Kraft + Volleyball */
  function erhaltsbedarf(p) {
    const schritte = p.schritte || 7000;
    const pal = schritte < 6000 ? 1.3 : schritte < 9000 ? 1.35 : 1.45;
    return runden50(grundumsatz(p) * pal + 300);
  }

  /** p: {gewicht, groesse, alter, schritte}, ziel: erhalt | aufbau | abnehmen */
  function ernaehrung(p, ziel) {
    if (!profilOk(p)) return null;
    const z = ZIELE[ziel] || ZIELE.erhalt;
    const erhalt = erhaltsbedarf(p);
    const kcal = runden50(erhalt * z.faktor);
    const protein = Math.round(p.gewicht * z.protein);
    const fett = Math.round(p.gewicht * 0.9);
    const kh = Math.max(0, Math.round((kcal - protein * 4 - fett * 9) / 4));
    const verteilung = [
      { name: 'Frühstück', zeit: 'morgens', pA: 0.25, kA: 0.25, fA: 0.30,
        beispiel: 'Haferflocken mit Skyr oder Quark, Banane und Nüssen – oder Vollkornbrot mit Eiern und Käse plus Obst' },
      { name: 'Mittagessen', zeit: 'ca. 13 Uhr', pA: 0.30, kA: 0.25, fA: 0.30,
        beispiel: 'Reis oder Kartoffeln, Hähnchen, Pute oder Rind, viel Gemüse, 1 EL Olivenöl (vorgekocht)' },
      { name: 'Snack vor dem Training', zeit: '60–90 Min. vorher', pA: 0.15, kA: 0.20, fA: 0.10,
        beispiel: 'Skyr oder Quark mit Obst und Haferflocken – oder Brot mit Putenbrust und eine Banane (leicht verdaulich)' },
      { name: 'Abendessen nach dem Training', zeit: 'nach dem Training', pA: 0.30, kA: 0.30, fA: 0.30,
        beispiel: 'Nudeln oder Reis mit Fisch, Hack oder Tofu und Gemüse; dazu gern Milch oder Quark' },
    ].map((m) => {
      const pr = Math.round(protein * m.pA); const kk = Math.round(kh * m.kA); const ff = Math.round(fett * m.fA);
      return { name: m.name, zeit: m.zeit, protein: pr, kh: kk, fett: ff, kcal: Math.round(pr * 4 + kk * 4 + ff * 9), beispiel: m.beispiel };
    });
    return {
      ziel: z.name, grundumsatz: Math.round(grundumsatz(p)), erhalt, kcal, protein, fett, kh,
      ballaststoffe: Math.round(kcal / 1000 * 14), wasserL: Math.round((p.gewicht * 0.035 + 0.5) * 2) / 2, mahlzeiten: verteilung,
    };
  }

  /** Körperfett nach US-Navy-Formel (Männer, cm). Grobe Schätzung, ca. ±3–4 %-Punkte. */
  function koerperfettNavy(taille, hals, groesse) {
    if (!(taille > hals && hals > 0 && groesse > 0)) return null;
    const bf = 495 / (1.0324 - 0.19077 * Math.log10(taille - hals) + 0.15456 * Math.log10(groesse)) - 450;
    return Math.round(bf * 10) / 10;
  }

  /** Vergleich der letzten zwei Wochenschnitte mit dem Ziel -> { rate, deltaKcal, text } oder null.
      wochen: [{ wert, n }] (n = Anzahl Wiegungen), älteste zuerst */
  function kalorienAnpassung(wochen, ziel) {
    const z = ZIELE[ziel] || ZIELE.erhalt;
    const w = wochen.slice(-2);
    if (w.length < 2 || w[0].n < 2 || w[1].n < 2) {
      return { rate: null, deltaKcal: 0, text: 'Zu wenig Daten: Wiege dich 2 Wochen lang mindestens 2–3 Mal pro Woche, dann prüfe ich, ob die Kalorien passen.' };
    }
    const rate = Math.round(((w[1].wert / w[0].wert - 1) * 100) * 100) / 100;
    const [lo, hi] = z.bereich;
    if (rate < -0.5 && ziel !== 'abnehmen') return { rate, deltaKcal: 200, text: 'Gewicht fällt zu schnell (' + fmt(rate) + ' %/Woche): ca. 200 kcal mehr essen.' };
    if (rate < -0.5) return { rate, deltaKcal: 200, text: 'Du nimmst schneller ab als 0,5 %/Woche (' + fmt(rate) + ' %): ca. 200 kcal mehr, sonst leiden Kraft und Sprung.' };
    if (rate < lo) return { rate, deltaKcal: 150, text: 'Trend ' + fmt(rate) + ' %/Woche liegt unter dem Ziel (' + fmt(lo) + ' bis ' + fmt(hi) + '): ca. 150 kcal mehr.' };
    if (rate > hi) return { rate, deltaKcal: -150, text: 'Trend ' + fmt(rate) + ' %/Woche liegt über dem Ziel (' + fmt(lo) + ' bis ' + fmt(hi) + '): ca. 150 kcal weniger.' };
    return { rate, deltaKcal: 0, text: 'Trend ' + fmt(rate) + ' %/Woche passt zum Ziel. Kalorien so lassen.' };
  }

  return {
    ZIELE, profilOk, grundumsatz, erhaltsbedarf, ernaehrung, koerperfettNavy, kalorienAnpassung,
    START, FESTE_WOCHEN, DOPPELSPIELWOCHEN, ALTERNATIVEN, PRO_SEITE,
    addTage, montag, wochentag, heuteIso, fmt,
    wochenplan, wochentyp, schmerz, repsText, gewichtText, anzeigeWert, speicherWert, beurteile, empfehlung, verlaufFuer, zuCsv, ausCsv,
  };
});
