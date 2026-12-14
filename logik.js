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

  // ---------- Einstellungen (Module, Trainingstage, Rhythmus) ----------
  // Ohne gespeicherte Einstellungen gelten die Standardwerte (= Hannes' bisheriger Plan).
  const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const START = '2026-12-14';
  const FESTE_WOCHEN = {
    '2026-12-14': 'einstieg',
    '2026-12-21': 'aufbau',
    '2026-12-28': 'aufbau',
    '2027-01-04': 'deload',
    '2027-01-11': 'spielwoche', // Beintraining bewusst leicht
  };

  /* Sportarten. mannschaft = Training + Spiele (Volleyball, Fußball), ausdauer = einzelne Einheiten mit Dauer, Strecke, RPE.
     Zeilen im Log: Mannschaft '<Name>-Training' / '<Name>-Spiel'; Ausdauer 'Laufen' / 'Radfahren'
     mit Strecke in km im Feld Gewicht und Minuten im Feld Wiederholungen. */
  const SPORTARTEN = {
    volleyball: { name: 'Volleyball', typ: 'mannschaft', arten: { Training: 'Volleyball-Training', Spiel: 'Volleyball-Spiel' }, tage: 'volleyTage' },
    fussball: { name: 'Fußball', typ: 'mannschaft', arten: { Training: 'Fußball-Training', Spiel: 'Fußball-Spiel' }, tage: 'fussballTage' },
    laufen: { name: 'Laufen', typ: 'ausdauer', uebung: 'Laufen', tage: 'laufTage' },
    radfahren: { name: 'Radfahren', typ: 'ausdauer', uebung: 'Radfahren', tage: 'radTage' },
  };
  const SPORT_IDS = Object.keys(SPORTARTEN);
  const SAMMEL_AB = 4; // ab so vielen aktiven Sportarten (Kraft zählt mit) gibt es einen Sammel-Reiter „Sport“

  /** beispiel = true: Hannes' Beispiel (feste Wochen, Spielwoche, freier 24.12., Spielplan). beinTag = schwerer Beintag ('' = keiner). */
  function standardEinstellungen() {
    return {
      module: { kraft: true, volleyball: true, fussball: false, laufen: false, radfahren: false },
      kraftTage: ['Mo', 'Mi', 'Do'], volleyTage: ['Di', 'Fr'], fussballTage: ['Di', 'Do'], laufTage: ['Sa'], radTage: ['So'],
      beinTag: 'Mi', start: START, deloadAlle: 4, beispiel: true,
    };
  }
  let E = standardEinstellungen();

  const tageListe = (x, standard) => {
    const t = Array.isArray(x) ? WOCHENTAGE.filter((d) => x.includes(d)) : [];
    return t.length ? t : standard;
  };
  const istDatum = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(ms(d));

  /** Macht aus beliebigen (auch kaputten) Einstellungen eine gültige Fassung; fehlende Werte kommen aus dem Standard. */
  function einstellungenBereinigen(e) {
    const d = standardEinstellungen();
    const x = e && typeof e === 'object' ? e : {};
    const m = x.module && typeof x.module === 'object' ? x.module : {};
    const module = {};
    Object.keys(d.module).forEach((k) => { module[k] = typeof m[k] === 'boolean' ? m[k] : d.module[k]; });
    // Ausdauer-Tage dürfen leer sein (dann gibt es keine geplanten Tage)
    const optional = (v, std) => (Array.isArray(v) ? WOCHENTAGE.filter((t) => v.includes(t)) : std);
    return {
      module,
      kraftTage: tageListe(x.kraftTage, d.kraftTage),
      volleyTage: tageListe(x.volleyTage, d.volleyTage),
      fussballTage: tageListe(x.fussballTage, d.fussballTage),
      laufTage: optional(x.laufTage, d.laufTage),
      radTage: optional(x.radTage, d.radTage),
      beinTag: x.beinTag === '' || WOCHENTAGE.includes(x.beinTag) ? x.beinTag : d.beinTag,
      start: istDatum(x.start) ? montag(x.start) : d.start,
      deloadAlle: Number.isInteger(x.deloadAlle) && x.deloadAlle >= 3 && x.deloadAlle <= 8 ? x.deloadAlle : d.deloadAlle,
      beispiel: typeof x.beispiel === 'boolean' ? x.beispiel : d.beispiel,
    };
  }
  function setzeEinstellungen(e) { E = einstellungenBereinigen(e); return E; }
  const einstellungen = () => JSON.parse(JSON.stringify(E));
  const tagIndex = (liste) => liste.map((t) => WOCHENTAGE.indexOf(t));
  const kraftTageIdx = () => (E.module.kraft ? tagIndex(E.kraftTage) : []);
  const volleyTageIdx = () => (E.module.volleyball ? tagIndex(E.volleyTage) : []);
  /** Trainingstage aller aktiven Mannschaftssportarten (Wochentag-Nummern, Mo = 0) */
  const mannschaftTageIdx = () => [...new Set(SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'mannschaft' && E.module[id]).flatMap((id) => tagIndex(E[SPORTARTEN[id].tage])))];
  /** Geplante Ausdauer-Tage (Laufen, Radfahren) */
  const ausdauerTageIdx = () => [...new Set(SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id]).flatMap((id) => tagIndex(E[SPORTARTEN[id].tage])))];

  /** Welche Reiter gibt es? Bis zu 3 Sportarten (Kraft zählt mit) einzeln, ab 4 ein Sammel-Reiter „sport“ für alles außer Kraft. */
  function reiterIds(e) {
    const x = e ? einstellungenBereinigen(e) : E;
    const sport = SPORT_IDS.filter((id) => x.module[id]);
    const anzahl = (x.module.kraft ? 1 : 0) + sport.length;
    const ids = [];
    if (x.module.kraft) ids.push('training');
    if (anzahl >= SAMMEL_AB) { if (sport.length) ids.push('sport'); } else ids.push(...sport);
    return ids.concat(['verlauf', 'ernaehrung', 'einstellungen']);
  }

  // ---------- Kalender (Aufbauwochen, dann Deload) ----------
  function wochenplan(bisMontag) {
    const typen = {};
    const feste = E.beispiel ? FESTE_WOCHEN : {};
    let aufbau = 0;
    for (let w = E.start; w <= bisMontag; w = addTage(w, 7)) {
      let t;
      if (feste[w]) t = feste[w];
      else if (w === E.start) t = 'einstieg';
      else if (aufbau >= E.deloadAlle - 1) t = 'deload';
      else t = 'aufbau';
      typen[w] = t;
      aufbau = t === 'deload' ? 0 : aufbau + 1;
    }
    return typen;
  }

  /** Wochentyp für ein beliebiges Datum: einstieg | aufbau | deload | spielwoche */
  function wochentyp(datum) {
    const m = montag(datum);
    if (m < E.start) return 'aufbau';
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
    const reduziert = typ === 'deload' || (typ === 'spielwoche' && cfg.tag === 'Mi');  // Spielwoche gibt es nur im Beispiel-Kalender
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

  // ---------- Trainingsplan als Datei (JSON) ----------
  const istZahl = (x) => typeof x === 'number' && isFinite(x);
  const istGanz = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

  /** Prüft einen eingefügten Plan (Text oder Array). -> { plan | null, fehler: [Text] }
      Nichts wird übernommen, solange es Fehler gibt. */
  function planPruefen(eingabe) {
    let daten = eingabe;
    if (typeof eingabe === 'string') {
      const t = eingabe.trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
      if (!t) return { plan: null, fehler: ['Es wurde nichts eingefügt.'] };
      try { daten = JSON.parse(t); } catch (e) {
        return { plan: null, fehler: ['Das ist kein gültiges JSON (' + e.message + '). Kopiere die komplette Antwort, von „[“ bis „]“.'] };
      }
    }
    if (daten && !Array.isArray(daten) && Array.isArray(daten.uebungen)) daten = daten.uebungen;
    if (!Array.isArray(daten) || !daten.length) return { plan: null, fehler: ['Der Plan muss eine Liste mit mindestens einer Übung sein: [ {…}, {…} ].'] };

    const fehler = []; const plan = []; const namen = new Set();
    daten.forEach((u, i) => {
      const nr = 'Übung ' + (i + 1) + (u && typeof u.name === 'string' && u.name.trim() ? ' („' + u.name.trim() + '“)' : '');
      const f = (text) => fehler.push(nr + ': ' + text);
      if (!u || typeof u !== 'object' || Array.isArray(u)) { f('ist kein Eintrag mit Feldern.'); return; }
      const name = typeof u.name === 'string' ? u.name.trim() : '';
      if (!name) f('Name fehlt.');
      else if (namen.has(name)) f('Name kommt doppelt vor.');
      namen.add(name);
      if (!WOCHENTAGE.includes(u.tag)) f('„tag“ muss Mo, Di, Mi, Do, Fr, Sa oder So sein.');
      if (!istGanz(u.saetze, 1, 10)) f('„saetze“ muss eine ganze Zahl von 1 bis 10 sein.');
      if (!istGanz(u.wdh_min, 1, 50)) f('„wdh_min“ muss eine ganze Zahl von 1 bis 50 sein.');
      if (!istGanz(u.wdh_max, 1, 50)) f('„wdh_max“ muss eine ganze Zahl von 1 bis 50 sein.');
      if (istGanz(u.wdh_min, 1, 50) && istGanz(u.wdh_max, 1, 50) && u.wdh_min > u.wdh_max) f('„wdh_min“ darf nicht größer als „wdh_max“ sein.');
      if (u.schritt_kg !== null && !(istZahl(u.schritt_kg) && u.schritt_kg > 0 && u.schritt_kg <= 20)) f('„schritt_kg“ muss null oder eine Zahl zwischen 0 und 20 sein.');
      if (u.unterstuetzt !== undefined && typeof u.unterstuetzt !== 'boolean') f('„unterstuetzt“ muss true oder false sein.');
      if (u.unterstuetzt === true && u.schritt_kg === null) f('Eine unterstützte Übung braucht einen „schritt_kg“.');
      if (!fehler.some((x) => x.startsWith(nr + ':'))) {
        const eintrag = { name, tag: u.tag, saetze: u.saetze, wdh_min: u.wdh_min, wdh_max: u.wdh_max, schritt_kg: u.schritt_kg };
        if (u.unterstuetzt === true) eintrag.unterstuetzt = true;
        plan.push(eintrag);
      }
    });
    return fehler.length ? { plan: null, fehler } : { plan, fehler: [] };
  }

  /** Was passiert mit bisherigen Einträgen? -> { entfallen: [{name, zeilen}], neu: [name] } */
  function planAenderungen(alt, neu, rows) {
    const neuNamen = new Set(neu.map((u) => u.name));
    const altNamen = new Set(alt.map((u) => u.name));
    const entfallen = [...altNamen].filter((n) => !neuNamen.has(n))
      .map((name) => ({ name, zeilen: rows.filter((r) => r.uebung === name).length })).filter((e) => e.zeilen > 0);
    return { entfallen, neu: [...neuNamen].filter((n) => !altNamen.has(n)) };
  }

  /** Plan als lesbares JSON (eine Übung pro Zeile) */
  function planAlsText(plan) { return '[\n' + plan.map((u) => '  ' + JSON.stringify(u)).join(',\n') + '\n]'; }

  /** Fertiger Text zum Kopieren für ein beliebiges Chat-Modell */
  function planVorlage(plan) {
    return 'Ich trainiere mit einer Trainings-App. Unten steht mein Trainingsplan als JSON.\n' +
      'Ändere ihn so: [HIER DEINE ÄNDERUNG EINTRAGEN]\n\n' +
      'Regeln:\n' +
      '- Antworte nur mit dem vollständigen JSON (von [ bis ]), ohne Erklärung davor oder danach.\n' +
      '- Jede Übung hat genau diese Felder: name, tag, saetze, wdh_min, wdh_max, schritt_kg (optional: unterstuetzt).\n' +
      '- tag ist der Trainingstag: einer von ' + E.kraftTage.join(', ') + ' (meine Krafttage). saetze, wdh_min, wdh_max sind ganze Zahlen, wdh_min darf nicht größer als wdh_max sein.\n' +
      '- schritt_kg ist die Steigerung in kg (z. B. 2.5) oder null, wenn ich das Gewicht selbst entscheide (Körpergewicht, Sprünge).\n' +
      '- unterstuetzt: true heißt Hilfsmaschine (Unterstützung sinkt mit dem Fortschritt). Lass das so.\n' +
      '- Namen bestehender Übungen NICHT ändern, sonst geht ihr Verlauf verloren. Neue Übungen bekommen neue Namen.\n' +
      '- Die Reihenfolge in der Liste ist die Reihenfolge im Training.\n\n' +
      'Mein Plan:\n' + planAlsText(plan) + '\n';
  }

  /** Prompt für einen Chat, der einen ganz neuen Plan von Grund auf erstellt (stellt erst Fragen, antwortet dann nur mit JSON) */
  function planPromptNeu() {
    const beispiel = [
      { name: 'Kniebeuge', tag: E.kraftTage[0], saetze: 4, wdh_min: 6, wdh_max: 8, schritt_kg: 2.5 },
      { name: 'Klimmzüge', tag: E.kraftTage[0], saetze: 3, wdh_min: 6, wdh_max: 8, schritt_kg: 5, unterstuetzt: true },
      { name: 'Plank', tag: E.kraftTage[E.kraftTage.length - 1], saetze: 3, wdh_min: 30, wdh_max: 45, schritt_kg: null },
    ];
    return 'Du bist mein Trainer. Erstelle mir einen Krafttrainingsplan für meine Trainings-App.\n\n' +
      'SCHRITT 1: Stelle mir zuerst alle Fragen auf einmal und warte auf meine Antworten:\n' +
      '- Welche Sportart(en) mache ich, und was ist mein Ziel (z. B. Muskelaufbau, Sprungkraft, Kraft)?\n' +
      '- Wie viel Trainingserfahrung habe ich?\n' +
      '- An welchen Wochentagen kann ich Krafttraining machen, und wie lange (Minuten pro Einheit)?\n' +
      '- Welche Geräte habe ich (Fitnessstudio, Kurzhanteln, nur Körpergewicht, …)?\n' +
      '- Habe ich Verletzungen oder Beschwerden, die du berücksichtigen musst? Stelle keine Diagnosen, lass belastende Übungen weg und empfiehl bei Schmerzen Arzt oder Physio.\n' +
      '- Gibt es Schwerpunkte oder Übungen, die ich unbedingt will oder nicht mag?\n\n' +
      'SCHRITT 2: Antworte dann NUR mit dem vollständigen JSON (von [ bis ]), ohne Erklärung davor oder danach.\n\n' +
      'Regeln für das JSON:\n' +
      '- Eine Liste, jede Übung hat genau diese Felder: name, tag, saetze, wdh_min, wdh_max, schritt_kg (optional: unterstuetzt).\n' +
      '- tag ist der Trainingstag: Mo, Di, Mi, Do, Fr, Sa oder So. Die Tage, die ich dir nenne.\n' +
      '- saetze, wdh_min, wdh_max sind ganze Zahlen, wdh_min darf nicht größer als wdh_max sein.\n' +
      '- schritt_kg ist die Steigerung in kg (z. B. 2.5) oder null, wenn ich das Gewicht selbst entscheide (Körpergewichtsübungen, Sprünge).\n' +
      '- unterstuetzt: true nur für Übungen an einer Hilfsmaschine (z. B. Klimmzug mit Unterstützung, die mit dem Fortschritt sinkt).\n' +
      '- Jeder Name kommt nur einmal vor. Die Reihenfolge in der Liste ist die Reihenfolge im Training (schwere Grundübungen zuerst).\n' +
      '- Pro Trainingstag etwa 4 bis 8 Übungen.\n\n' +
      'So sieht das Format aus (nur als Beispiel, nicht als Plan):\n' + planAlsText(beispiel) + '\n';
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

  // ---------- Kalender-Ansicht und Trainingswert (Reiter Verlauf) ----------
  const VOLLEYBALL_ARTEN = { Training: 'Volleyball-Training', Spiel: 'Volleyball-Spiel' };
  // Tage, an denen laut plan.md bewusst kein Krafttraining ansteht (Weihnachten: nur Mo + Mi)
  const FREIE_TAGE = ['2026-12-24']; // gilt nur im Beispiel-Kalender

  /** Alle Tage eines Monats (ym = 'JJJJ-MM') als ISO-Daten */
  function monatsTage(ym) {
    const [j, m] = ym.split('-').map(Number);
    const n = new Date(Date.UTC(j, m, 0)).getUTCDate();
    return Array.from({ length: n }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0'));
  }
  const monatVerschieben = (ym, n) => {
    const [j, m] = ym.split('-').map(Number);
    const t = new Date(Date.UTC(j, m - 1 + n, 1));
    return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0');
  };

  const TRAININGSTAGE = [1, 4]; // Standard: Volleyball-Training Di + Fr (Mo = 0); eingestellt wird es über volleyTage

  /** Status eines Tages für den Kalender. spiele = Spielplan [{ datum, ... }]
      -> { farbe: gruen | rot | blau | training | grau | offen | leer, volley: 'Training' | 'Spiel' | null }
      gruen = Kraft trainiert, rot = Krafttag ausgelassen (nur Vergangenheit), blau = Spiel (geplant oder eingetragen),
      training = Volleyball-Training (Di/Fr oder eingetragen), grau = Ruhetag,
      offen = Krafttag heute noch nicht trainiert, leer = Zukunft oder vor Planstart */
  function tagesstatus(rows, uebungen, datum, heute, spiele) {
    const tagRows = rows.filter((r) => r.datum === datum);
    const aktiv = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'mannschaft' && E.module[id]).map((id) => SPORTARTEN[id].arten);
    const volley = tagRows.some((r) => aktiv.some((a) => a.Spiel === r.uebung)) ? 'Spiel'
      : tagRows.some((r) => aktiv.some((a) => a.Training === r.uebung)) ? 'Training' : null;
    const namen = new Set(uebungen.map((u) => u.name));
    const ausdauer = new Set(SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id]).map((id) => SPORTARTEN[id].uebung));
    if (tagRows.some((r) => namen.has(r.uebung) || ausdauer.has(r.uebung))) return { farbe: 'gruen', volley };
    if (datum < E.start) return { farbe: 'leer', volley };
    const spiel = volley === 'Spiel' || (E.module.volleyball && (spiele || []).some((s) => s.datum === datum));
    const training = volley === 'Training' || mannschaftTageIdx().includes(wochentag(datum));
    const geplant = ausdauerTageIdx().includes(wochentag(datum));
    if (datum > heute) return { farbe: spiel ? 'blau' : (training ? 'training' : (geplant ? 'ausdauer' : 'leer')), volley };
    const krafttag = kraftTageIdx().includes(wochentag(datum)) && uebungen.some((u) => WOCHENTAGE.indexOf(u.tag) === wochentag(datum)) &&
      !(E.beispiel && FREIE_TAGE.includes(datum));
    if (krafttag) return { farbe: datum === heute ? 'offen' : 'rot', volley };
    return { farbe: spiel ? 'blau' : (training ? 'training' : (geplant ? 'ausdauer' : 'grau')), volley };
  }

  function koerpergewichtAm(rows, datum) {
    const l = rows.filter((r) => r.uebung === 'Körpergewicht').sort((a, b) => (a.datum < b.datum ? -1 : 1));
    const davor = l.filter((r) => r.datum <= datum);
    const r = davor.length ? davor[davor.length - 1] : l[0];
    return r ? r.gewicht : null;
  }

  /** Ein Wert pro Einheit für die Kurve: geschätztes Maximalgewicht (Epley: Gewicht × (1 + Wdh./30)) des besten Satzes.
      Unterstützte Übungen: Körpergewicht + Gewicht (Unterstützung ist negativ). Ohne Gewicht zählen die Wiederholungen.
      -> [{ datum, wert }] */
  function trainingswerte(rows, cfg) {
    return verlaufFuer(rows, cfg.name).map((v) => {
      const kg = cfg.unterstuetzt ? koerpergewichtAm(rows, v.datum) : 0;
      const werte = v.saetze.filter((s) => s.reps > 0).map((s) => {
        const last = cfg.unterstuetzt ? (kg === null ? null : kg + s.gewicht) : s.gewicht;
        if (last === null) return null;
        return last > 0 ? last * (1 + s.reps / 30) : s.reps;
      }).filter((w) => w !== null);
      return werte.length ? { datum: v.datum, wert: Math.round(Math.max(...werte) * 10) / 10 } : null;
    }).filter(Boolean);
  }

  /** Einfache Messwerte (Körpergewicht, Taille, ...): ein Punkt pro Tag */
  function messwerte(rows, name) {
    return rows.filter((r) => r.uebung === name).sort((a, b) => (a.datum < b.datum ? -1 : 1)).map((r) => ({ datum: r.datum, wert: r.gewicht }));
  }

  // ---------- Ausdauer (Laufen, Radfahren) ----------
  const tempoKmh = (km, min) => (km > 0 && min > 0 ? km / (min / 60) : null);
  /** Pace als Text: Laufen „5:30 min/km · 10,9 km/h“, Radfahren „24,5 km/h“ */
  function paceText(id, km, min) {
    const kmh = tempoKmh(km, min);
    if (kmh === null) return '–';
    if (id === 'radfahren') return fmt(Math.round(kmh * 10) / 10) + ' km/h';
    const sek = Math.round((min / km) * 60);
    return Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0') + ' min/km · ' + fmt(Math.round(kmh * 10) / 10) + ' km/h';
  }
  /** Einheiten einer Ausdauer-Sportart, älteste zuerst: [{ datum, satz, km, min, rpe, notiz, kmh }] */
  function ausdauerEinheiten(rows, id) {
    return rows.filter((r) => r.uebung === SPORTARTEN[id].uebung).sort((a, b) => (a.datum + a.satz < b.datum + b.satz ? -1 : 1))
      .map((r) => ({ datum: r.datum, satz: r.satz, km: r.gewicht, min: r.reps || 0, rpe: r.rpe, notiz: r.notiz, kmh: tempoKmh(r.gewicht, r.reps || 0) }));
  }
  /** Summe einer Kalenderwoche (Montag-Datum) */
  function wochenUmfang(rows, id, montagDatum) {
    const e = ausdauerEinheiten(rows, id).filter((x) => x.datum >= montagDatum && x.datum <= addTage(montagDatum, 6));
    return { km: Math.round(e.reduce((a, x) => a + x.km, 0) * 10) / 10, min: e.reduce((a, x) => a + x.min, 0), n: e.length };
  }
  /** Eine harte Einheit: ab 60 Minuten oder RPE ab 8 */
  const istHart = (x) => x.min >= 60 || (x.rpe !== null && x.rpe !== undefined && x.rpe >= 8);

  /** Hinweis für den Beintag: gab oder gibt es am Vortag eine Ausdauer-Einheit? beinDatum = Datum des Beintags. -> Text | null */
  function ausdauerVorBeintag(rows, beinDatum) {
    if (!E.beinTag || wochentag(beinDatum) !== WOCHENTAGE.indexOf(E.beinTag)) return null;
    const vortag = addTage(beinDatum, -1);
    const ids = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id]);
    for (const id of ids) {
      const hart = ausdauerEinheiten(rows, id).filter((x) => x.datum === vortag && istHart(x));
      if (hart.length) return 'Am Vortag war ' + SPORTARTEN[id].name + ' hart (' + hart[0].min + ' Min.' + (hart[0].rpe ? ', RPE ' + fmt(hart[0].rpe) : '') + '). Heute Beintag: nicht steigern, Technik zuerst, bei schweren Beinen Last ca. 10 % senken.';
    }
    const geplant = ids.filter((id) => tagIndex(E[SPORTARTEN[id].tage]).includes(wochentag(vortag)));
    if (geplant.length) return 'Am Vortag ist ' + geplant.map((id) => SPORTARTEN[id].name).join(' und ') + ' geplant. Halte es locker (RPE bis 6), damit die Beine für den Beintag frisch sind.';
    return null;
  }

  /** Grober Zusatzbedarf pro Tag aus den letzten 7 Tagen (Laufen ≈ 1 kcal je kg und km, Radfahren ≈ 0,1 kcal je kg und Minute). Schätzwert. */
  function ausdauerZuschlag(rows, heute, gewicht) {
    if (!(gewicht > 0)) return 0;
    const von = addTage(heute, -6);
    const sum = (id, f) => (E.module[id] ? ausdauerEinheiten(rows, id).filter((x) => x.datum >= von && x.datum <= heute).reduce((a, x) => a + f(x), 0) : 0);
    const woche = sum('laufen', (x) => x.km * gewicht * 1.0) + sum('radfahren', (x) => x.min * gewicht * 0.1);
    return runden50(woche / 7);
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
  function ernaehrung(p, ziel, zuschlag) {
    if (!profilOk(p)) return null;
    const z = ZIELE[ziel] || ZIELE.erhalt;
    const erhalt = erhaltsbedarf(p);
    const kcal = runden50(erhalt * z.faktor + (zuschlag || 0));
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
      ziel: z.name, grundumsatz: Math.round(grundumsatz(p)), erhalt, zuschlag: zuschlag || 0, kcal, protein, fett, kh,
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
    START, FESTE_WOCHEN, WOCHENTAGE, standardEinstellungen, einstellungenBereinigen, setzeEinstellungen, einstellungen, kraftTageIdx, volleyTageIdx, mannschaftTageIdx, ausdauerTageIdx, reiterIds, SPORTARTEN, SPORT_IDS, SAMMEL_AB, tempoKmh, paceText, ausdauerEinheiten, wochenUmfang, ausdauerVorBeintag, ausdauerZuschlag, ALTERNATIVEN, PRO_SEITE,
    addTage, montag, wochentag, heuteIso, fmt,
    wochenplan, wochentyp, schmerz, repsText, gewichtText, anzeigeWert, speicherWert, planPruefen, planAenderungen, planAlsText, planVorlage, planPromptNeu, beurteile, empfehlung, verlaufFuer, zuCsv, ausCsv,
    VOLLEYBALL_ARTEN, TRAININGSTAGE, FREIE_TAGE, monatsTage, monatVerschieben, tagesstatus, koerpergewichtAm, trainingswerte, messwerte,
  };
});
