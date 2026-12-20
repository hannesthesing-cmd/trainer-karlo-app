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
  const WOCHENTYPEN = ['einstieg', 'aufbau', 'deload', 'spielwoche'];

  /* Sportarten. mannschaft = Training + Spiele (Volleyball, Fußball), ausdauer = einzelne Einheiten mit Dauer, Strecke, RPE.
     Zeilen im Log: Mannschaft '<Name>-Training' / '<Name>-Spiel'; Ausdauer 'Laufen' / 'Radfahren'
     mit Strecke in km im Feld Gewicht und Minuten im Feld Wiederholungen. */
  const SPORTARTEN = {
    volleyball: { name: 'Volleyball', typ: 'mannschaft', arten: { Training: 'Volleyball-Training', Spiel: 'Volleyball-Spiel' }, tage: 'volleyTage', farbe: '#e0b84a' },
    fussball: { name: 'Fußball', typ: 'mannschaft', arten: { Training: 'Fußball-Training', Spiel: 'Fußball-Spiel' }, tage: 'fussballTage', farbe: '#e87aa8' },
    laufen: { name: 'Laufen', typ: 'ausdauer', uebung: 'Laufen', tage: 'laufTage', farbe: '#5fc4d0' },
    radfahren: { name: 'Radfahren', typ: 'ausdauer', uebung: 'Radfahren', tage: 'radTage', farbe: '#b58cf0' },
    // Reiten: Training wie Volleyball, statt Spielen gibt es Turniere (ohne Gegner und Heim/Auswärts). Intern bleibt die Art „Spiel“.
    reiten: { name: 'Reiten', typ: 'mannschaft', arten: { Training: 'Reiten-Training', Spiel: 'Reiten-Turnier' }, tage: 'reitTage', farbe: '#b5d44a', spielWort: 'Turnier', turnier: true },
  };
  /** „Spiel“ oder „Turnier“, je nach Sportart */
  const spielWort = (id) => (SPORTARTEN[id] && SPORTARTEN[id].spielWort) || 'Spiel';
  // Jede Sportart hat ihre eigene Akzentfarbe (Orange gehört der App und dem Krafttraining); Laufen und Rad wie --laufen und --rad in index.html
  const SPORT_IDS = Object.keys(SPORTARTEN);
  const SAMMEL_AB = 4; // ab so vielen aktiven Sportarten (Kraft zählt mit) gibt es einen Sammel-Reiter „Sport“

  /** Leerer Start: nichts ist eingeschaltet, alles kommt aus dem Profil (Import).
      festeWochen = feste Wochentypen {Montag: Typ} (z. B. Spielwoche), freieTage = Tage ohne Krafttraining, tagesnamen = {Mo: 'Oberkörper'}.
      beinTag = schwerer Beintag ('' = keiner). Die Tage sind nur Vorschläge, solange eine Sportart ausgeschaltet ist. */
  function standardEinstellungen() {
    return {
      module: { kraft: false, volleyball: false, fussball: false, laufen: false, radfahren: false, reiten: false },
      kraftTage: ['Mo', 'Mi', 'Fr'], volleyTage: ['Di', 'Do'], fussballTage: ['Di', 'Do'], reitTage: ['Sa'], laufTage: ['Sa'], radTage: ['So'],
      beinTag: '', start: montag(heuteIso()), deloadAlle: 4, festeWochen: {}, freieTage: [], tagesnamen: {}, wiegenErinnerung: true, pulsBasis: { laufen: 'watt', radfahren: 'watt' },
    };
  }
  let E = standardEinstellungen();

  const tageListe = (x, standard) => {
    const t = Array.isArray(x) ? WOCHENTAGE.filter((d) => x.includes(d)) : [];
    return t.length ? t : standard;
  };
  /** Echtes Kalenderdatum JJJJ-MM-TT (2026-02-30 und 2026-13-45 gelten nicht) */
  const istDatum = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(ms(d)) && iso(ms(d)) === d;

  const festeBereinigen = (f) => {
    const aus = {};
    if (f && typeof f === 'object') Object.keys(f).filter((k) => istDatum(k) && WOCHENTYPEN.includes(f[k])).forEach((k) => { aus[montag(k)] = f[k]; });
    return aus;
  };
  const namenBereinigen = (n) => {
    const aus = {};
    if (n && typeof n === 'object') WOCHENTAGE.forEach((t) => { if (typeof n[t] === 'string' && n[t].trim()) aus[t] = n[t].trim().slice(0, 60); });
    return aus;
  };

  /** Macht aus beliebigen (auch kaputten) Einstellungen eine gültige Fassung; fehlende Werte kommen aus dem Standard. */
  function einstellungenBereinigen(e) {
    const d = standardEinstellungen();
    const x = e && typeof e === 'object' ? e : {};
    const m = x.module && typeof x.module === 'object' ? x.module : {};
    const pb = x.pulsBasis && typeof x.pulsBasis === 'object' ? x.pulsBasis : {};
    const module = {};
    Object.keys(d.module).forEach((k) => { module[k] = typeof m[k] === 'boolean' ? m[k] : d.module[k]; });
    // Ausdauer-Tage dürfen leer sein (dann gibt es keine geplanten Tage)
    const optional = (v, std) => (Array.isArray(v) ? WOCHENTAGE.filter((t) => v.includes(t)) : std);
    return {
      module,
      kraftTage: tageListe(x.kraftTage, d.kraftTage),
      volleyTage: tageListe(x.volleyTage, d.volleyTage),
      fussballTage: tageListe(x.fussballTage, d.fussballTage),
      reitTage: tageListe(x.reitTage, d.reitTage),
      laufTage: optional(x.laufTage, d.laufTage),
      radTage: optional(x.radTage, d.radTage),
      beinTag: x.beinTag === '' || WOCHENTAGE.includes(x.beinTag) ? x.beinTag : d.beinTag,
      start: istDatum(x.start) ? montag(x.start) : d.start,
      deloadAlle: Number.isInteger(x.deloadAlle) && x.deloadAlle >= 3 && x.deloadAlle <= 8 ? x.deloadAlle : d.deloadAlle,
      festeWochen: festeBereinigen(x.festeWochen),
      freieTage: Array.isArray(x.freieTage) ? [...new Set(x.freieTage.filter(istDatum))].sort() : d.freieTage,
      tagesnamen: namenBereinigen(x.tagesnamen),
      wiegenErinnerung: typeof x.wiegenErinnerung === 'boolean' ? x.wiegenErinnerung : d.wiegenErinnerung,
      pulsBasis: { laufen: pb.laufen === 'kmh' ? 'kmh' : 'watt', radfahren: pb.radfahren === 'kmh' ? 'kmh' : 'watt' },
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
    const feste = E.festeWochen;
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
  // Körpergewichtsübungen, bei denen die Höhe in cm im Log-Feld „Gewicht“ steht (0 = keine Höhe angegeben)
  const HOEHE = ['Box Jumps'];
  const hatHoehe = (cfg) => !!cfg && HOEHE.includes(cfg.name);
  /** Zuletzt eingetragene Höhe in cm (vor oder an `bis`), sonst null */
  function letzteHoehe(rows, name, bis) {
    const r = rows.filter((x) => x.uebung === name && x.gewicht > 0 && (!bis || x.datum <= bis)).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.satz - b.satz));
    return r.length ? r[r.length - 1].gewicht : null;
  }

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
    if (zuSchwer) return aus('senken', 'Letztes Mal ' + ist + ' – zu schwer');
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
  function schritt(cfg, top) {
    if (!cfg.unterstuetzt) return cfg.schritt_kg;
    if (top >= 0) return 2.5;                       // Eigengewicht und Zusatzlast: kleine Schritte
    return Math.min(cfg.schritt_kg, -top);          // nie über Eigengewicht (0) hinaus: erst Eigengewicht, dann Zusatzlast
  }
  function gewichtText(cfg, g) {
    if (g === 0) return 'Eigengewicht';
    if (hatHoehe(cfg)) return fmt(g) + ' cm';
    if (cfg && cfg.unterstuetzt) return g < 0 ? fmt(-g) + ' kg Unterstützung' : '+' + fmt(g) + ' kg Zusatz';
    return fmt(g) + ' kg';
  }
  /** Zahl im Eingabefeld <-> gespeichertes Gewicht (bei unterstützten Übungen mit umgedrehtem Vorzeichen) */
  const anzeigeWert = (cfg, g) => (cfg && cfg.unterstuetzt && g !== 0 ? -g : g);
  const speicherWert = anzeigeWert;

  /** Zu schwer: Gewicht aus den echten Wiederholungen schätzen (Epley), sodass die untere Zielwiederholungszahl passt.
      Maximalkraft ≈ Gewicht × (1 + Wdh./30), Zielgewicht = Maximalkraft ÷ (1 + Ziel-Wdh./30), auf halbe Steigerungsschritte gerundet.
      Die Senkung ist auf ca. 15 % pro Einheit begrenzt. -> { gewicht, begrenzt } */
  function senkenAuf(cfg, saetze) {
    const top = Math.max(...saetze.map((s) => s.gewicht));
    const beste = Math.max(...saetze.filter((s) => s.gewicht === top).map((s) => s.reps));
    const schritt = cfg.schritt_kg / 2;
    const ziel = runden((top * (1 + beste / 30)) / (1 + cfg.wdh_min / 30), schritt);
    const untergrenze = Math.ceil((top * 0.85) / schritt - 1e-9) * schritt;
    let gewicht = Math.max(ziel, untergrenze);
    const begrenzt = ziel < untergrenze;
    if (gewicht >= top) gewicht = Math.max(0, top - schritt);   // „zu schwer“ heißt immer: leichter
    return { gewicht, begrenzt };
  }

  /** Empfehlung für das nächste Workout einer Übung.
      verlauf: [{ datum, saetze: [{gewicht, reps, rpe, notiz}] }] (alle bisherigen Einheiten)
      -> { gewicht (null = noch kein Startgewicht), saetze, wdh, status, hinweis } */
  function empfehlung(cfg, verlauf, heute) {
    const typ = wochentyp(heute);
    const reduziert = typ === 'deload' || (typ === 'spielwoche' && !!E.beinTag && cfg.tag === E.beinTag);  // Spielwoche: Beine leicht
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
      if (cfg.unterstuetzt) {
        gewicht = b.top > 0 ? Math.max(0, b.top - 2.5) : b.top - cfg.schritt_kg;   // mehr Unterstützung
        hinweis += ', mehr Unterstützung';
      } else {
        const z = senkenAuf(cfg, basis.saetze);
        gewicht = z.gewicht;
        hinweis += ': Für ' + cfg.wdh_min + ' Wdh. passen ca. ' + fmt(z.gewicht) + ' kg (Schätzwert' + (z.begrenzt ? ', höchstens ca. 15 % weniger pro Einheit' : '') + ')';
      }
    }
    if (reduziert) {
      gewicht = b.top;
      status = 'deload';
      hinweis = (typ === 'deload' ? 'Deload-Woche' : 'Spielwoche, Beine leicht') +
        ': Gewicht halten, etwa 40 % weniger Sätze. ' + (b.status === 'steigern' ? 'Die Steigerung folgt danach.' : '');
    }
    return { gewicht, saetze, wdh: zielText, status, hinweis: hinweis.trim(), kurz: reduziert ? hinweis.trim() : kurzHinweis(cfg, basis.saetze, b, gewicht) };
  }

  /** Kurzform des Hinweises für die Übungskarte: „Zuletzt 110 kg · 3/3/3/3 → zu schwer, nimm 102,5 kg“ */
  function kurzHinweis(cfg, saetze, b, naechstes) {
    if (!['senken', 'halten', 'steigern'].includes(b.status) || !/^Letztes Mal \d/.test(b.text)) return b.text;
    const reps = saetze.filter((s) => s.gewicht === b.top).map((s) => s.reps).join('/');
    const zuletzt = 'Zuletzt ' + gewichtText(cfg, b.top) + ' · ' + reps + ' → ';
    if (b.status === 'senken') return zuletzt + 'zu schwer, ' + (cfg.unterstuetzt ? 'mehr Unterstützung' : 'nimm ' + gewichtText(cfg, naechstes));
    if (b.status === 'steigern') return zuletzt + 'geschafft, ' + (cfg.unterstuetzt && b.top < 0 ? 'jetzt ' + fmt(schritt(cfg, b.top)) + ' kg weniger Unterstützung' : 'jetzt +' + fmt(schritt(cfg, b.top)) + ' kg');
    return zuletzt + b.text.replace(/^Letztes Mal [^–]*– /, '').replace('obere Wiederholungszahl in allen Sätzen schaffen', 'obere Wdh. in allen Sätzen schaffen');
  }

  // ---------- Trainingsplan als Datei (JSON) ----------
  const istZahl = (x) => typeof x === 'number' && isFinite(x);
  /** Namen, die das Log schon für etwas anderes benutzt (Körperwerte, Laufen, Radfahren, Mannschaftssport) */
  const reserviert = (name) => {
    const n = name.trim().toLowerCase();
    return Object.keys(KOERPERWERTE).concat(Object.values(SPORTARTEN).flatMap((x) => (x.arten ? Object.values(x.arten) : [x.uebung]))).some((r) => r.toLowerCase() === n);
  };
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
      else if (name.length > 60) f('Der Name ist länger als 60 Zeichen.');
      else if (reserviert(name)) f('Der Name „' + name + '“ ist reserviert (er wird für Körperwerte, Laufen, Radfahren oder Mannschaftssport benutzt). Wähle einen anderen Namen.');
      else if (namen.has(name)) f('Name kommt doppelt vor.');
      namen.add(name);
      if (!WOCHENTAGE.includes(u.tag)) f('„tag“ muss Mo, Di, Mi, Do, Fr, Sa oder So sein.');
      if (!istGanz(u.saetze, 1, 10)) f('„saetze“ muss eine ganze Zahl von 1 bis 10 sein.');
      if (!istGanz(u.wdh_min, 1, 50)) f('„wdh_min“ muss eine ganze Zahl von 1 bis 50 sein.');
      if (!istGanz(u.wdh_max, 1, 50)) f('„wdh_max“ muss eine ganze Zahl von 1 bis 50 sein.');
      if (istGanz(u.wdh_min, 1, 50) && istGanz(u.wdh_max, 1, 50) && u.wdh_min > u.wdh_max) f('„wdh_min“ darf nicht größer als „wdh_max“ sein.');
      if (u.schritt_kg !== null && !(istZahl(u.schritt_kg) && u.schritt_kg >= 0.25 && u.schritt_kg <= 20)) f('„schritt_kg“ muss null oder eine Zahl zwischen 0,25 und 20 sein.');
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

  /** Rolle für alle Plan-Prompts: Fachberater, der nur mit belegbarem Grundwissen plant (sport: Text, z. B. „Krafttraining“) */
  function beraterRolle(sport) {
    return 'ROLLE: Du bist ein professioneller Sportberater für ' + sport + ' und arbeitest wie ein erfahrener Trainer mit sport- und trainingswissenschaftlicher Ausbildung. ' +
      'Alles, was du planst, beruht auf gesichertem physiologischem Grundwissen: Belastung und Erholung (Superkompensation), progressive Steigerung in kleinen Schritten, sinnvolles Verhältnis von Umfang und Intensität, Periodisierung mit Deload, Anforderungen der Sportart und Verletzungsvorbeugung. ' +
      'Der Plan muss im Alltag wirklich funktionieren: keine wilden Theorien, keine Modetrends, keine Übungen oder Methoden ohne klaren Nutzen für mein Ziel. ' +
      'Passen meine Wünsche nicht zu meinem Ziel oder sind sie unrealistisch, sage mir das ehrlich und schlage etwas Besseres vor. Bist du bei etwas unsicher oder fehlen dir Angaben, frage nach, statt zu raten.\n\n';
  }

  /** Fertiger Text zum Kopieren für ein beliebiges Chat-Modell */
  function planVorlage(plan) {
    return beraterRolle('Kraft- und Sporttraining') + 'Ich trainiere mit einer Trainings-App. Unten steht mein Trainingsplan als JSON.\n' +
      'Ändere ihn so: [HIER DEINE ÄNDERUNG EINTRAGEN]\n\n' +
      'Regeln:\n' +
      '- Schreibe zuerst kurz auf, was du ändern würdest (welche Übung wird gestrichen, ergänzt oder angepasst), und frage mich, ob das so passt. Noch kein JSON.\n' +
      '- Erst nach meinem „passt“ antwortest du nur mit dem vollständigen JSON (von [ bis ]), ohne Erklärung davor oder danach.\n' +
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
    return beraterRolle('Krafttraining und die Sportarten, die ich nenne') + 'Erstelle mir einen Krafttrainingsplan für meine Trainings-App.\n\n' +
      'SCHRITT 1: Stelle mir zuerst alle Fragen auf einmal und warte auf meine Antworten:\n' +
      '- Welche Sportart(en) mache ich, und was ist mein Ziel (z. B. Muskelaufbau, Sprungkraft, Kraft)?\n' +
      '- Wie viel Trainingserfahrung habe ich?\n' +
      '- An welchen Wochentagen kann ich Krafttraining machen, und wie lange (Minuten pro Einheit)?\n' +
      '- Welche Geräte habe ich (Fitnessstudio, Kurzhanteln, nur Körpergewicht, …)?\n' +
      '- Habe ich Verletzungen oder Beschwerden, die du berücksichtigen musst? Stelle keine Diagnosen, lass belastende Übungen weg und empfiehl bei Schmerzen Arzt oder Physio.\n' +
      '- Gibt es Schwerpunkte oder Übungen, die ich unbedingt will oder nicht mag?\n\n' +
      'SCHRITT 2: Schreibe mir den Plan zuerst als normalen Text auf (noch KEIN JSON): pro Trainingstag eine kurze Liste mit Übung, Sätze × Wiederholungen und Steigerung in kg, eine Zeile pro Übung. Frage mich: „Was möchtest du anders haben? Mehr oder weniger Übungen, eine Übung streichen oder tauschen, andere Sätze oder Wiederholungen?“ Setze meine Wünsche um, zeige den geänderten Plan erneut und frage wieder, bis ich ausdrücklich „passt“ sage.\n\n' +
      'SCHRITT 3: Erst nach meinem „passt“ antwortest du NUR mit dem vollständigen JSON (von [ bis ]), ohne Erklärung davor oder danach. Es enthält genau den besprochenen Plan.\n\n' +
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

  // ---------- Profil-Datei (Version 2): Einstellungen, Plan, Spielplan, Ernährung, Körperwerte ----------
  const KOERPERWERTE = { 'Körpergewicht': [30, 300], 'Taille': [40, 200], 'Hals': [20, 70], 'Hüfte': [60, 200], 'Sprunghöhe': [10, 150] };
  const PROFIL_TEILE = ['einstellungen', 'plan', 'spielplan', 'ernaehrung', 'koerperwerte', 'einschraenkungen', 'ausdauerplan'];

  /** Prüft ein eingefügtes Profil (Text oder Objekt). Auch eine reine Übungsliste ist erlaubt.
      -> { profil | null, fehler: [Text], vorschau: [Text] }. Nichts wird übernommen, solange es Fehler gibt. */
  function profilPruefen(eingabe) {
    let daten = eingabe;
    if (typeof eingabe === 'string') {
      const t = eingabe.trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
      if (!t) return { profil: null, fehler: ['Es wurde nichts eingefügt.'], vorschau: [] };
      try { daten = JSON.parse(t); } catch (e) {
        return { profil: null, fehler: ['Das ist kein gültiges JSON (' + e.message + '). Kopiere die komplette Antwort, von „{“ bis „}“.'], vorschau: [] };
      }
    }
    if (Array.isArray(daten)) daten = { plan: daten };
    if (!daten || typeof daten !== 'object' || !PROFIL_TEILE.concat('uebungen').some((k) => k in daten)) {
      return { profil: null, fehler: ['Das ist kein Profil. Es braucht mindestens „einstellungen“ oder „plan“.'], vorschau: [] };
    }
    if (daten.uebungen && !daten.plan) daten = { ...daten, plan: daten.uebungen };
    const fehler = []; const profil = {}; const vorschau = [];
    const f = (t) => fehler.push(t);
    if ('version' in daten) {
      if (!Number.isInteger(daten.version) || daten.version < 1) f('„version“ muss eine ganze Zahl sein (aktuell 2).');
      else if (daten.version > 2) vorschau.push('Achtung: Diese Datei hat Version ' + daten.version + ', die App kennt Version 2. Unbekannte Felder werden ignoriert.');
    }

    if ('einstellungen' in daten) {
      const e = daten.einstellungen;
      if (!e || typeof e !== 'object' || Array.isArray(e)) f('Einstellungen: muss ein Eintrag mit Feldern sein.');
      else {
        ['kraftTage', 'volleyTage', 'fussballTage', 'reitTage', 'laufTage', 'radTage'].forEach((k) => {
          if (k in e && !(Array.isArray(e[k]) && e[k].every((t) => WOCHENTAGE.includes(t)))) f('Einstellungen: „' + k + '“ darf nur Mo, Di, Mi, Do, Fr, Sa, So enthalten.');
        });
        if (e.module !== undefined && (typeof e.module !== 'object' || Object.values(e.module).some((v) => typeof v !== 'boolean'))) f('Einstellungen: „module“ braucht true oder false pro Sportart.');
        if (e.start !== undefined && !istDatum(e.start)) f('Einstellungen: „start“ muss ein echtes Datum JJJJ-MM-TT sein.');
        else if (e.start !== undefined && pruefeDatumEingabe(e.start, null).fehler) f('Einstellungen: „start“ muss im Jahr 2000 bis 2100 liegen.');
        if (e.festeWochen !== undefined && !(e.festeWochen && typeof e.festeWochen === 'object' && !Array.isArray(e.festeWochen) && Object.keys(e.festeWochen).every((k) => istDatum(k) && WOCHENTYPEN.includes(e.festeWochen[k])))) f('Einstellungen: „festeWochen“ braucht echte Datumsangaben und einen Typ aus ' + WOCHENTYPEN.join(', ') + '.');
        if (e.freieTage !== undefined && !(Array.isArray(e.freieTage) && e.freieTage.every(istDatum))) f('Einstellungen: „freieTage“ muss eine Liste echter Datumsangaben sein.');
        if (e.deloadAlle !== undefined && !(Number.isInteger(e.deloadAlle) && e.deloadAlle >= 3 && e.deloadAlle <= 8)) f('Einstellungen: „deloadAlle“ muss eine ganze Zahl von 3 bis 8 sein.');
        if (e.wiegenErinnerung !== undefined && typeof e.wiegenErinnerung !== 'boolean') f('Einstellungen: „wiegenErinnerung“ muss true oder false sein.');
        if (e.beinTag !== undefined && e.beinTag !== '' && !WOCHENTAGE.includes(e.beinTag)) f('Einstellungen: „beinTag“ muss ein Wochentag oder leer sein.');
        if (!fehler.length) {
          const b = einstellungenBereinigen({ ...e, module: { ...standardEinstellungen().module, ...(e.module || {}) } });
          profil.einstellungen = b;
          const an = ['kraft'].concat(SPORT_IDS).filter((k) => b.module[k]).map((k) => (k === 'kraft' ? 'Krafttraining' : SPORTARTEN[k].name));
          vorschau.push('Sportarten: ' + (an.length ? an.join(', ') : 'keine eingeschaltet'));
          if (b.module.kraft) vorschau.push('Krafttage: ' + b.kraftTage.join(', ') + (b.beinTag ? ' (schwerer Beintag: ' + b.beinTag + ')' : ''));
          SPORT_IDS.filter((k) => b.module[k]).forEach((k) => vorschau.push(SPORTARTEN[k].name + ': ' + (b[SPORTARTEN[k].tage].join(', ') || 'keine festen Tage')));
        }
      }
    }
    if ('plan' in daten) {
      if (Array.isArray(daten.plan) && daten.plan.length === 0) { profil.plan = []; vorschau.push('Plan: keine Übungen (kein Krafttraining)'); }
      else {
        const r = planPruefen(daten.plan);
        if (r.fehler.length) r.fehler.forEach((x) => f('Plan, ' + x)); else { profil.plan = r.plan; vorschau.push('Plan: ' + r.plan.length + ' Übungen'); }
      }
    }
    if ('spielplan' in daten) {
      const sp = daten.spielplan;
      if (!sp || typeof sp !== 'object' || Array.isArray(sp)) f('Spielplan: muss pro Sportart eine Liste enthalten, z. B. { "volleyball": [ … ] }.');
      else {
        profil.spielplan = {};
        Object.keys(sp).forEach((id) => {
          if (!SPORTARTEN[id] || SPORTARTEN[id].typ !== 'mannschaft') { f('Spielplan: „' + id + '“ ist keine Mannschaftssportart (volleyball, fussball oder reiten).'); return; }
          if (!Array.isArray(sp[id])) { f('Spielplan ' + SPORTARTEN[id].name + ': muss eine Liste sein.'); return; }
          const liste = [];
          sp[id].forEach((x, i) => {
            const nr = (SPORTARTEN[id].turnier ? 'Turnierplan ' : 'Spielplan ') + SPORTARTEN[id].name + ' Eintrag ' + (i + 1) + ': ';
            if (!x || !istDatum(x.datum)) f(nr + '„datum“ muss JJJJ-MM-TT sein.');
            else if (x.heim !== undefined && x.heim !== null && typeof x.heim !== 'boolean') f(nr + '„heim“ muss true, false oder null sein.');
            else liste.push({ datum: x.datum, heim: x.heim === undefined || SPORTARTEN[id].turnier ? null : x.heim, gegner: typeof x.gegner === 'string' ? x.gegner.trim().slice(0, 60) : '' });
          });
          profil.spielplan[id] = liste.sort((a, b) => (a.datum < b.datum ? -1 : 1));
          vorschau.push('Spielplan ' + SPORTARTEN[id].name + ': ' + liste.length + (SPORTARTEN[id].turnier ? (liste.length === 1 ? ' Turnier' : ' Turniere') : (liste.length === 1 ? ' Spiel' : ' Spiele')));
        });
      }
    }
    if ('ernaehrung' in daten) {
      const n = daten.ernaehrung;
      if (!n || typeof n !== 'object' || Array.isArray(n)) f('Ernährung: muss ein Eintrag mit Feldern sein.');
      else {
        const aus = {};
        const num = (k, lo, hi) => { if (n[k] === undefined || n[k] === null) return; if (typeof n[k] === 'number' && n[k] >= lo && n[k] <= hi) aus[k] = n[k]; else f('Ernährung: „' + k + '“ muss eine Zahl von ' + lo + ' bis ' + hi + ' sein.'); };
        num('alter', 14, 80); num('groesse', 100, 250); num('schritte', 1000, 40000);
        if (n.geschlecht !== undefined && n.geschlecht !== null) { if (n.geschlecht === 'm' || n.geschlecht === 'w') aus.geschlecht = n.geschlecht; else f('Ernährung: „geschlecht“ muss m (männlich) oder w (weiblich) sein.'); }
        if (n.ziel !== undefined && n.ziel !== null) { if (ZIELE[n.ziel]) aus.ziel = n.ziel; else f('Ernährung: „ziel“ muss erhalt, aufbau oder abnehmen sein.'); }
        if (n.tipps !== undefined && n.tipps !== null) {
          if (Array.isArray(n.tipps) && n.tipps.length <= 8 && n.tipps.every((t) => typeof t === 'string' && t.trim() && t.length <= 240)) aus.tipps = n.tipps.map((t) => t.trim());
          else f('Ernährung: „tipps“ muss eine Liste mit höchstens 8 Texten (je bis 240 Zeichen) sein.');
        }
        if (n.mahlzeiten !== undefined && n.mahlzeiten !== null) {
          const ok = (m) => m && typeof m === 'object' && ['name', 'zeit', 'beispiel'].every((k) => typeof m[k] === 'string' && m[k].trim() && m[k].length <= 240)
            && (m.anteil === undefined || m.anteil === null || (typeof m.anteil === 'number' && m.anteil >= 5 && m.anteil <= 100));
          if (Array.isArray(n.mahlzeiten) && n.mahlzeiten.length >= 1 && n.mahlzeiten.length <= 6 && n.mahlzeiten.every(ok)) {
            aus.mahlzeiten = n.mahlzeiten.map((m) => ({ name: m.name.trim(), zeit: m.zeit.trim(), beispiel: m.beispiel.trim(), ...(typeof m.anteil === 'number' ? { anteil: m.anteil } : {}) }));
          } else f('Ernährung: „mahlzeiten“ muss 1 bis 6 Einträge mit name, zeit, beispiel (Texte) und optional anteil (5 bis 100 Prozent) haben.');
        }
        profil.ernaehrung = aus;
        vorschau.push('Ernährung: ' + (Object.keys(aus).length ? Object.keys(aus).join(', ') : 'übersprungen (später im Reiter Ernährung eintragen)'));
      }
    }
    if ('koerperwerte' in daten) {
      if (!Array.isArray(daten.koerperwerte)) f('Körperwerte: muss eine Liste sein.');
      else {
        const liste = [];
        daten.koerperwerte.forEach((x, i) => {
          const nr = 'Körperwert ' + (i + 1) + ': ';
          const datum = x && x.datum === 'heute' ? heuteIso() : x && x.datum;
          if (!x || !KOERPERWERTE[x.art]) f(nr + '„art“ muss Körpergewicht, Taille, Hals, Hüfte oder Sprunghöhe sein.');
          else if (!istDatum(datum)) f(nr + '„datum“ muss JJJJ-MM-TT oder „heute“ sein.');
          else if (!(typeof x.wert === 'number' && x.wert >= KOERPERWERTE[x.art][0] && x.wert <= KOERPERWERTE[x.art][1])) f(nr + '„wert“ liegt nicht zwischen ' + KOERPERWERTE[x.art].join(' und ') + '.');
          else liste.push({ datum, art: x.art, wert: x.wert, notiz: typeof x.notiz === 'string' ? x.notiz.trim() : '' });
        });
        profil.koerperwerte = liste;
        if (liste.length) vorschau.push('Körperwerte: ' + [...new Set(liste.map((x) => x.art))].join(', '));
      }
    }
    if ('einschraenkungen' in daten) {
      const l = daten.einschraenkungen;
      if (Array.isArray(l) && l.length <= 6 && l.every((t) => typeof t === 'string' && t.trim() && t.length <= 160)) {
        profil.einschraenkungen = l.map((t) => t.trim());
        vorschau.push('Einschränkungen: ' + (profil.einschraenkungen.length ? profil.einschraenkungen.join('; ') : 'keine'));
      } else f('Einschränkungen: muss eine Liste mit höchstens 6 Texten (je bis 160 Zeichen) sein, z. B. ["Knie: Landungen vorsichtig steigern"]. Ohne Einschränkungen: [].');
    }
    if ('ausdauerplan' in daten) {
      const ap = daten.ausdauerplan;
      if (!ap || typeof ap !== 'object' || Array.isArray(ap)) f('Ausdauerplan: muss pro Sportart einen Eintrag haben, z. B. { "radfahren": { … } }.');
      else {
        profil.ausdauerplan = {};
        Object.keys(ap).forEach((id) => {
          if (!SPORTARTEN[id] || SPORTARTEN[id].typ !== 'ausdauer') { f('Ausdauerplan: „' + id + '“ ist keine Ausdauer-Sportart (laufen oder radfahren).'); return; }
          const r = ausdauerPlanPruefen(id, ap[id]);
          if (r.fehler.length) { r.fehler.forEach((x) => f('Ausdauerplan ' + SPORTARTEN[id].name + ', ' + x)); return; }
          profil.ausdauerplan[id] = r.plan;
          const anz = r.plan.wochen.reduce((a, w) => a + w.einheiten.length, 0);
          vorschau.push('Plan ' + SPORTARTEN[id].name + ': ' + r.plan.wochen.length + ' Wochen ab ' + r.plan.start + ', ' + anz + ' Einheiten' + (r.plan.ziel ? ', Ziel: ' + r.plan.ziel : '') + ' (Basis: ' + ({ ftp: 'FTP', cp: 'Critical Power', rpe: 'Anstrengung (RPE)' })[r.plan.referenz] + ')');
          r.warnungen.forEach((x) => vorschau.push('Hinweis: ' + x));
        });
      }
    }
    if (!fehler.length && profil.ausdauerplan) {   // Sportart und Tage aus dem Plan übernehmen, sonst gäbe es keinen Reiter
      const ids = Object.keys(profil.ausdauerplan);
      if (ids.length) {
        const basis = profil.einstellungen ? profil.einstellungen : einstellungen();
        const neu = { ...basis, module: { ...basis.module } };
        ids.forEach((id) => {
          const tage = [...new Set(profil.ausdauerplan[id].wochen.flatMap((w) => w.einheiten.map((e) => e.tag)))];
          if (!neu.module[id]) vorschau.push(SPORTARTEN[id].name + ' wird in den Einstellungen eingeschaltet.');
          neu.module[id] = true; neu[SPORTARTEN[id].tage] = WOCHENTAGE.filter((t) => tage.includes(t));
        });
        profil.einstellungen = einstellungenBereinigen(neu);
      }
    }
    if (!fehler.length && profil.ausdauerplan && Object.keys(profil.ausdauerplan).length) {
      planAbstimmung(profil.einstellungen || einstellungen(), profil.ausdauerplan, profil.spielplan || {}).forEach((x) => vorschau.push('Hinweis: ' + x));
    }
    return fehler.length ? { profil: null, fehler, vorschau: [] } : { profil, fehler: [], vorschau };
  }

  /** Prüft, ob Ausdauerpläne zu Kraft, Beintag, Mannschaftstagen, Spielen und untereinander passen. Nur Hinweise, nie Fehler.
      eff = Einstellungen, plaene = { laufen, radfahren }, spielplan = { volleyball: [{ datum }] } -> [Text] */
  function planAbstimmung(eff, plaene, spielplan) {
    const hinweise = [];
    const ids = Object.keys(plaene || {}).filter((id) => SPORTARTEN[id] && SPORTARTEN[id].typ === 'ausdauer');
    const kurz = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';
    const gruppe = (titel, liste, rat) => {
      if (!liste.length) return;
      const zeig = liste.slice(0, 3).join(', ') + (liste.length > 3 ? ' und ' + (liste.length - 3) + ' weitere' : '');
      hinweise.push('Abstimmung: ' + titel + ': ' + zeig + (zeig.endsWith('.') ? ' ' : '. ') + rat);
    };
    const beinIdx = eff.beinTag ? WOCHENTAGE.indexOf(eff.beinTag) : -1;
    const spielTage = new Set(Object.values(spielplan || {}).flatMap((l) => (Array.isArray(l) ? l.map((x) => x.datum) : [])));
    const mannschaftTage = SPORT_IDS.filter((m) => SPORTARTEN[m].typ === 'mannschaft' && eff.module[m]).flatMap((m) => eff[SPORTARTEN[m].tage] || []);
    const amKrafttag = []; const vorBein = []; const mitMannschaft = []; const vorSpiel = []; const proTag = {};
    ids.forEach((id) => plaene[id].wochen.forEach((w, wi) => {
      const mo = addTage(montag(plaene[id].start), 7 * wi);
      w.einheiten.forEach((e) => {
        const d = addTage(mo, WOCHENTAGE.indexOf(e.tag));
        (proTag[d] = proTag[d] || []).push(id);
        if (e.typ !== 'Intervall' && e.typ !== 'Test') return;
        const text = SPORTARTEN[id].name + ' ' + kurz(d);
        if (eff.module.kraft && eff.kraftTage.includes(e.tag)) amKrafttag.push(text);
        if (eff.module.kraft && beinIdx >= 0 && (WOCHENTAGE.indexOf(e.tag) + 1) % 7 === beinIdx) vorBein.push(text);
        if (mannschaftTage.includes(e.tag) || spielTage.has(d)) mitMannschaft.push(text);
        if (spielTage.has(addTage(d, 1))) vorSpiel.push(text);
      });
    }));
    gruppe('Harte Einheit am Krafttag', amKrafttag, 'Besser auf einen Tag ohne Krafttraining legen.');
    gruppe('Harte Einheit am Vortag des schweren Beintags (' + eff.beinTag + ')', vorBein, 'Die Beine sollen für den Beintag frisch sein.');
    gruppe('Harte Einheit an einem Tag mit Mannschaftstraining oder Spiel', mitMannschaft, 'Besser trennen.');
    gruppe('Harte Einheit am Vortag eines Spiels', vorSpiel, 'Locker bleiben, damit du fürs Spiel frisch bist.');
    gruppe('Mehrere Ausdauer-Einheiten am selben Tag', Object.keys(proTag).filter((d) => proTag[d].length > 1).sort().map((d) => kurz(d) + ' (' + proTag[d].map((i) => SPORTARTEN[i].name).join(' und ') + ')'), 'Pro Tag nur eine, dazu braucht es Ruhetage.');
    if (eff.module.kraft) {   // Deload-Wochen von Kraft und Ausdauer auf dieselbe Woche legen
      const alt = E; E = eff;
      try {
        const abw = [];
        ids.forEach((id) => plaene[id].wochen.forEach((w, wi) => {
          const mo = addTage(montag(plaene[id].start), 7 * wi);
          const kraftDeload = wochentyp(mo) === 'deload';
          if ((w.typ === 'deload') !== kraftDeload) abw.push(SPORTARTEN[id].name + ' ' + kurz(mo) + (w.typ === 'deload' ? ' (nur Ausdauer entlastet)' : ' (nur Kraft entlastet)'));
        }));
        gruppe('Deload-Wochen fallen nicht zusammen', abw, 'Besser Kraft und Ausdauer in derselben Woche entlasten.');
      } finally { E = alt; }
    }
    return hinweise;
  }

  /** Aktueller Stand als Profil-Datei (JSON-Text). rows = Log, damit die Körperwerte mitkommen. */
  function profilAlsText(teile) {
    const t = teile || {};
    const out = { version: 2 };
    if (t.name) out.name = t.name;
    out.einstellungen = t.einstellungen || einstellungen();
    out.plan = t.plan || [];
    if (t.spielplan && Object.keys(t.spielplan).some((k) => (t.spielplan[k] || []).length)) out.spielplan = t.spielplan;
    if (t.ernaehrung && Object.keys(t.ernaehrung).length) out.ernaehrung = t.ernaehrung;
    if (t.einschraenkungen && t.einschraenkungen.length) out.einschraenkungen = t.einschraenkungen;
    if (t.ausdauerplan && Object.keys(t.ausdauerplan).length) out.ausdauerplan = t.ausdauerplan;
    const kw = (t.rows || []).filter((r) => KOERPERWERTE[r.uebung]).sort((a, b) => (a.datum < b.datum ? -1 : 1))
      .map((r) => ({ datum: r.datum, art: r.uebung, wert: r.gewicht, ...(r.notiz ? { notiz: r.notiz } : {}) }));
    if (kw.length) out.koerperwerte = kw;
    const ein = (o) => JSON.stringify(o);
    return '{\n  "version": 2,\n' + (out.name ? '  "name": ' + ein(out.name) + ',\n' : '') +
      '  "einstellungen": ' + JSON.stringify(out.einstellungen, null, 2).replace(/\n/g, '\n  ') + ',\n' +
      '  "plan": [' + (out.plan.length ? '\n' + out.plan.map((u) => '    ' + ein(u)).join(',\n') + '\n  ' : '') + ']' +
      (out.spielplan ? ',\n  "spielplan": {\n' + Object.keys(out.spielplan).map((k) => '    ' + ein(k) + ': [\n' + out.spielplan[k].map((x) => '      ' + ein(x)).join(',\n') + '\n    ]').join(',\n') + '\n  }' : '') +
      (out.ernaehrung ? ',\n  "ernaehrung": ' + ein(out.ernaehrung) : '') +
      (out.einschraenkungen ? ',\n  "einschraenkungen": ' + ein(out.einschraenkungen) : '') +
      (out.ausdauerplan ? ',\n  "ausdauerplan": ' + JSON.stringify(out.ausdauerplan, null, 2).replace(/\n/g, '\n  ') : '') +
      (out.koerperwerte ? ',\n  "koerperwerte": [\n' + out.koerperwerte.map((x) => '    ' + ein(x)).join(',\n') + '\n  ]' : '') + '\n}\n';
  }

  /** Kleiner, gültiger Beispiel-Plan für die Prompts (zwei Wochen). tage = [Tag der harten Einheit, Tag der ruhigen Einheit] */
  function ausdauerBeispiel(id, tage) {
    const rad = id === 'radfahren';
    const [a, b] = tage || (rad ? ['Do', 'Sa'] : ['Sa', 'Do']);
    const start = montag(heuteIso());
    return rad
      ? { referenz: 'ftp', ziel: 'Grundlagenausdauer aufbauen', start, wochen: [
        { name: 'Woche 1', typ: 'test', einheiten: [{ tag: a, typ: 'Test', min: 60, hinweis: '20-Minuten-Test, davor 15 Min. einrollen' }, { tag: b, typ: 'Locker', min: 60, prozent: [56, 75] }] },
        { name: 'Woche 2', typ: 'aufbau', einheiten: [{ tag: a, typ: 'Intervall', min: 70, prozent: [91, 105], intervalle: { anzahl: 4, arbeitMin: 8, pauseMin: 4 } }, { tag: b, typ: 'Lang', min: 80, prozent: [56, 75] }] }] }
      : { referenz: 'cp', ziel: 'Schneller über 10 km', wettkampf: { name: '10-km-Lauf', km: 10, datum: addTage(start, 20), wunschzeit: '55:00' }, start, wochen: [
        { name: 'Woche 1', typ: 'test', einheiten: [{ tag: a, typ: 'Test', min: 30, hinweis: '3-Minuten-Maximallauf' }, { tag: b, typ: 'Locker', min: 40, prozent: [65, 80] }] },
        { name: 'Woche 2', typ: 'aufbau', einheiten: [{ tag: a, typ: 'Intervall', min: 45, prozent: [100, 115], intervalle: { anzahl: 5, arbeitMin: 3, pauseMin: 2 } }, { tag: b, typ: 'Lang', min: 45, rpe: [3, 5] }] }] };
  }

  /** Prompt für einen ausführlichen Ausdauer-Plan (Laufen oder Radfahren). ctx: { einschr: [Texte], referenz: Text oder '' } */
  function planPromptAusdauer(id, ctx) {
    const c = ctx || {};
    const rad = id === 'radfahren';
    const name = SPORTARTEN[id].name;
    const beispiel = ausdauerBeispiel(id);
    return beraterRolle(name + ' und Ausdauertraining') + 'Erstelle mir einen ausführlichen ' + name + '-Plan für meine Trainings-App.\n\n' +
      (c.referenz ? 'Meine aktuellen Werte laut App: ' + c.referenz + '.\n' : '') +
      (c.einschr && c.einschr.length ? 'Meine Einschränkungen laut Profil: ' + c.einschr.join('; ') + '. Berücksichtige sie, stelle keine Diagnosen und empfiehl bei Schmerzen Arzt oder Physio.\n' : '') +
      '\nSCHRITT 1: Stelle mir zuerst alle Fragen auf einmal und warte auf meine Antworten:\n' +
      '- Was ist mein Ziel (z. B. Grundlagenausdauer, Abnehmen, höhere ' + (rad ? 'FTP' : 'Critical Power oder Tempo') + ' oder ein Wettkampf)? Wenn es ein Wettkampf ist: Welche Strecke, an welchem Datum und mit welcher Wunschzeit (optional)? Plane dann rückwärts vom Datum, mit Aufbau, Deload-Wochen und einer letzten ruhigen Woche vor dem Wettkampf.\n' +
      '- ' + (rad ? 'Habe ich einen Leistungsmesser? Wenn ja: Wie lautet meine FTP und wie wurde sie gemessen? Wenn nein: Plane in der ersten Woche einen Test ein oder arbeite mit der Anstrengung (RPE).' : 'Habe ich einen Lauf-Leistungsmesser? Kenne ich meine Critical Power in Watt oder mein kritisches Tempo? Wenn nein: Plane in der ersten Woche Maximal-Tests (z. B. 3, 7 und 12 Minuten an verschiedenen Tagen) ein oder arbeite mit der Anstrengung (RPE).') + '\n' +
      '- Wie viel Erfahrung habe ich, und wie viele Stunden pro Woche und an welchen Tagen kann ich trainieren?\n' +
      '- Welche anderen Sportarten mache ich (Krafttraining, Mannschaftssport)? Lege harte Einheiten nicht auf den Tag vor dem schweren Beintraining (aktuell: ' + (E.beinTag || 'keiner eingestellt') + ').\n' +
      '- Habe ich Verletzungen, Beschwerden oder Einschränkungen? Stelle keine Diagnosen, plane vorsichtig und empfiehl bei Schmerzen Arzt oder Physio.\n' +
      '- Ab welchem Montag soll der Plan starten und wie viele Wochen soll er dauern (1 bis 52, meist 8 bis 16)?\n\n' +
      'SCHRITT 2: Schreibe mir den Plan zuerst als normalen Text auf (noch KEIN JSON): eine Zeile pro Woche mit Wochentyp (Aufbau, Deload, Test), Gesamtminuten und den Einheiten (Tag, Typ, Minuten, Intensität in Prozent oder RPE, bei Intervallen Anzahl × Dauer). Nenne am Anfang kurz Ziel, Startdatum und Länge. Frage mich dann: „Was möchtest du anders haben? Mehr oder weniger Einheiten pro Woche, andere Tage, kürzere oder längere Einheiten, mehr oder weniger Intervalle, andere Deload-Wochen, ein anderes Ziel?“ Setze meine Wünsche um, zeige mir den geänderten Plan erneut und frage wieder, bis ich ausdrücklich „passt“ (oder Ähnliches) sage. Achte bei Änderungen weiter auf die Regeln unten (höchstens 2 bis 3 harte Einheiten pro Woche, Steigerung höchstens etwa 10 %) und sage mir kurz, wenn ein Wunsch dagegen verstößt.\n\n' +
      'SCHRITT 3: Erst nach meinem „passt“ antwortest du NUR mit dem vollständigen JSON (von { bis }), ohne Erklärung davor oder danach. Es enthält genau den besprochenen Plan.\n\n' +
      'Regeln für das JSON:\n' +
      '- Oberstes Feld „ausdauerplan“ mit dem Eintrag „' + id + '“. Optional ein Feld „einschraenkungen“: Liste mit höchstens 6 kurzen Texten zu meinen Beschwerden (nur wenn ich welche genannt habe).\n' +
      '- Felder des Plans: referenz ("' + (rad ? 'ftp", "cp" oder "rpe' : 'cp" oder "rpe') + '"), ziel (kurzer Text), start (Montag, JJJJ-MM-TT), wochen. Bei einem Wettkampf zusätzlich wettkampf: { "name" (z. B. "Halbmarathon"), "datum" (JJJJ-MM-TT), "km" (optional, Zahl), "wunschzeit" (optional, z. B. "1:55:00") }. Der Plan hat höchstens 52 Wochen und soll am Wettkampfdatum enden; ist der Wettkampf weiter weg, plane die ersten 52 Wochen als Aufbau und sage mir, dass danach ein Anschlussplan nötig ist. Eine ruhige Woche vor dem Wettkampf bekommt den Typ "deload".\n' +
      '- Jede Woche: name (optional), typ ("aufbau", "deload" oder "test"), einheiten (Liste, höchstens 7, eine pro Tag, darf leer sein).\n' +
      '- Jede Einheit: tag (Mo, Di, Mi, Do, Fr, Sa, So), typ ("Locker", "Intervall", "Lang" oder "Test"), min (Gesamtdauer in Minuten, ganze Zahl 10 bis 600), optional prozent [von, bis] (30 bis 200, in Prozent von ' + (rad ? 'FTP bzw. CP' : 'Critical Power') + ', nur wenn referenz nicht "rpe" ist), optional rpe [von, bis] (1 bis 10), optional intervalle { "anzahl", "arbeitMin", "pauseMin" } (Gesamtdauer muss reichen), optional hinweis (Text bis 200 Zeichen).\n' +
      '- Rechne nicht in Watt um, gib Prozentwerte an: Die App rechnet mit meinem aktuellen Testwert in ' + (rad ? 'Watt' : 'Watt oder Pace') + ' um und passt sich nach jedem neuen Test an.\n' +
      '- Richtwerte: ' + (rad ? 'Locker 56–75 %, Tempo 76–90 %, Schwelle 91–105 %, hohe Belastung 106–120 % der FTP.' : 'Locker 65–80 %, Mittel 80–90 %, Schwelle 90–100 %, Intervall 100–115 % der Critical Power.') + '\n' +
      '- Steigere die Wochenminuten höchstens um etwa 10 %, plane alle 3 bis 4 Wochen eine Deload-Woche (ca. 30 % weniger) und höchstens 2 bis 3 harte Einheiten (Intervall oder Test) pro Woche. Viele Einheiten locker (ca. 80 %).\n\n' +
      'So sieht das Format aus (nur als Beispiel, nicht als Plan):\n' + JSON.stringify({ ausdauerplan: { [id]: beispiel } }, null, 2) + '\n';
  }

  /** Erst-Prompt: Der Chat fragt Sportarten, Tage, Ziele und Ernährung ab und liefert die Profil-Datei */
  function planPromptStart() {
    const beispiel = {
      version: 2,
      einstellungen: { module: { kraft: true, volleyball: true, fussball: false, laufen: false, radfahren: true }, kraftTage: ['Mo', 'Mi'], volleyTage: ['Di', 'Fr'], radTage: ['Do', 'Sa'], beinTag: 'Mi' },
      plan: [{ name: 'Kniebeuge', tag: 'Mi', saetze: 4, wdh_min: 6, wdh_max: 8, schritt_kg: 2.5 }, { name: 'Plank', tag: 'Mo', saetze: 3, wdh_min: 30, wdh_max: 45, schritt_kg: null }],
      spielplan: { volleyball: [{ datum: '2027-01-17', heim: false, gegner: 'Beispiel-Team' }] },
      ernaehrung: { geschlecht: 'm', alter: 25, groesse: 180, schritte: 8000, ziel: 'erhalt',
        tipps: ['Nach dem Beintraining am Mittwoch eine Mahlzeit mit Kohlenhydraten und Protein.', 'Am Spieltag vorher kohlenhydratreich essen und genug trinken.'],
        mahlzeiten: [{ name: 'Snack vor dem Training', zeit: '60–90 Min. vorher', beispiel: 'Banane und Skyr', anteil: 20 }, { name: 'Mahlzeit nach dem Training', zeit: 'innerhalb von 2 Stunden danach', beispiel: 'Reis, Hähnchen und Gemüse', anteil: 80 }] },
      koerperwerte: [{ datum: 'heute', art: 'Körpergewicht', wert: 80 }],
      einschraenkungen: ['Schulter: Überkopfdrücken vorsichtig steigern'],
      ausdauerplan: { radfahren: ausdauerBeispiel('radfahren', ['Do', 'Sa']) },
    };
    return beraterRolle('jede Sportart, die ich wähle (Krafttraining, Fußball, Volleyball, Reiten, Laufen, Radfahren), und für die Ernährung im Sport') + 'Du richtest meine Trainings-App für mich ein. Führe mich Schritt für Schritt durch ein kurzes Interview und erstelle am Ende eine Profil-Datei (JSON), die ich in die App einfüge.\n\n' +
      'ABLAUF (stelle immer nur einen Block Fragen, warte auf meine Antwort, erkläre kurz):\n\n' +
      '1. SPORTARTEN: Frage mich: „Welchen Sport machst du?“ Lass mich ankreuzen (mehrere möglich): Krafttraining, Fußball, Volleyball, Reiten, Laufen, Radfahren.\n\n' +
      '2. Zu jeder gewählten Sportart:\n' +
      '- Fußball und Volleyball: An welchen Tagen ist Mannschaftstraining? Wann sind die Spieltage? Das Spielplan-Datum (und ob Heim oder Auswärts, Gegner) ist optional, ich kann auch „überspringen“ sagen und die Spiele später in der App eintragen.\n' +
      '- Reiten: An welchen Tagen reite ich? Gibt es Turniere (Datum, Name oder Ort)? Das ist optional, ich kann auch „überspringen“ sagen und die Turniere später in der App eintragen.\n' +
      '- Laufen und Radfahren (je Sportart einzeln): Was ist mein Ziel (z. B. Grundlagenausdauer, ein Rennen oder Lauf mit Datum und Strecke, Abnehmen, höhere FTP beim Rad bzw. höhere Critical Power oder mehr Tempo beim Laufen)? Habe ich einen Leistungsmesser, und kenne ich meine FTP (Rad) bzw. Critical Power oder mein kritisches Tempo (Laufen)? Wenn nicht: Plane in Woche 1 einen Test ein oder arbeite mit der Anstrengung (RPE). Wie viel Erfahrung habe ich, wie viele Stunden pro Woche und an welchen Tagen kann ich trainieren, ab welchem Montag soll der Plan starten und wie viele Wochen soll er dauern (1 bis 52, meist 8 bis 16)? Will ich nur ungefähre Tage und keinen ausführlichen Plan, lass den Plan dieser Sportart weg.\n' +
      '- Krafttraining: Was ist mein Ziel (z. B. Muskelaufbau, Maximalkraft, Sprungkraft, Fettabbau bei Muskelerhalt) und wo will ich hin? Wie viel Erfahrung habe ich? An welchen Tagen kann ich trainieren und wie lange? Welche Geräte habe ich (Fitnessstudio, Hanteln, nur Körpergewicht)? Habe ich Verletzungen oder Beschwerden (keine Diagnosen stellen, belastende Übungen weglassen, bei Schmerzen Arzt oder Physio empfehlen; fasse sie kurz als Liste „einschraenkungen“ zusammen, sonst leere Liste)? Gibt es Schwerpunkte oder Übungen, die ich will oder nicht mag? Wenn ich auch Mannschaftssport mache, lege die schweren Beinübungen so, dass zwischen dem schweren Beintag und dem nächsten Training mindestens 48 Stunden liegen, und frage mich, welcher Tag der schwere Beintag ist.\n\n' +
      '3. ERNÄHRUNG (darf ich überspringen, dann trage ich es später in der App ein): Geschlecht (männlich oder weiblich, die Kalorienrechnung braucht die Angabe, weil der Grundumsatz unterschiedlich ist), Alter, Körpergröße in cm, aktuelles Gewicht in kg, durchschnittliche Schritte pro Tag, Ziel (erhalten, aufbauen oder moderat abnehmen). Optional Taille und Halsumfang in cm.\n\n' +
      'ERNÄHRUNGSTIPPS: Frage mich dafür NICHTS zu meinem Alltag, meinen Essenszeiten oder meinem Beruf. Schreibe die Tipps nur aus meinen Sportarten, Trainingstagen und meinem Ziel, ohne Uhrzeiten und ohne Annahmen über mein Leben.\n\n' +
      '4. ABSTIMMUNG UND ZUSAMMENFASSUNG: Stimme Krafttraining, Mannschaftssport, Laufen und Radfahren aufeinander ab und zeige mir den Wochenüberblick Tag für Tag, bevor du das JSON schreibst. Regeln: Eine harte Ausdauer-Einheit (Intervall oder Test) nicht am selben Tag wie ein schweres Krafttraining oder ein Spiel, und nicht am Tag vor dem schweren Beintag oder vor einem Spiel. Pro Tag nur eine Ausdauer-Einheit, und es braucht Ruhetage. Deload-Wochen von Kraft und Ausdauer auf dieselbe Woche legen (alle 3 bis 4 Wochen). Harte Einheiten nicht in der Spielwoche häufen. Frage mich, ob die Verteilung passt, und korrigiere sie, bevor du das JSON ausgibst.\n\n' +
      '5. PLAN VORLESEN UND GEMEINSAM ÜBERARBEITEN (für jeden Plan, den ich gewählt habe: Krafttraining und ausführlicher Lauf- oder Radplan; schreibe noch KEIN JSON): Schreibe mir meinen Trainingsplan als normalen Text auf. Krafttraining: pro Trainingstag eine kurze Liste mit Übung, Sätze × Wiederholungen, Steigerung in kg (oder „Körpergewicht“), eine Zeile pro Übung, ohne Erklärtexte. Lauf- oder Radplan: eine Zeile pro Woche mit Wochentyp, Gesamtminuten und den Einheiten (Tag, Typ, Minuten, Intensität, bei Intervallen Anzahl × Dauer). Bei mehreren Plänen gehe sie nacheinander durch. Frage mich dann: „Was möchtest du anders haben? Mehr oder weniger Übungen oder Einheiten, eine Übung streichen oder tauschen, andere Sätze, Wiederholungen oder Minuten, andere Tage?“ Setze meine Wünsche um, zeige mir den geänderten Plan erneut und frage wieder, bis ich ausdrücklich „passt“ (oder Ähnliches) sage. Übungen, die ich nicht will, lässt du weg, auch wenn sie sinnvoll wären; weise nur kurz darauf hin, wenn das Knie oder eine andere Beschwerde betroffen ist.\n\n' +
      'ZUM SCHLUSS: Erst nach meinem „passt“ antwortest du NUR mit dem vollständigen JSON (von { bis }), ohne Erklärung davor oder danach. Das JSON enthält genau den Plan, den wir besprochen haben, nichts Neues und nichts Weggelassenes.\n\n' +
      'REGELN FÜR DAS JSON:\n' +
      '- Oberste Felder: version (immer 2), einstellungen, plan, spielplan (optional), ernaehrung (optional), koerperwerte (optional), einschraenkungen (optional: Liste mit höchstens 6 kurzen Texten, z. B. ["Knie: Landungen vorsichtig steigern"], nur wenn ich Beschwerden genannt habe), ausdauerplan (optional, nur wenn ich einen ausführlichen Lauf- oder Radplan wollte).\n' +
      '- einstellungen.module: true/false für kraft, volleyball, fussball, reiten, laufen, radfahren.\n' +
      '- einstellungen.kraftTage, volleyTage, fussballTage, reitTage, laufTage, radTage: Listen mit Mo, Di, Mi, Do, Fr, Sa, So (laufTage und radTage dürfen leer sein).\n' +
      '- einstellungen.beinTag: Wochentag des schweren Beintrainings oder "" (keiner). Lass start und deloadAlle weg, außer ich wünsche es anders.\n' +
      '- plan: Liste der Übungen. Jede Übung hat genau: name, tag, saetze, wdh_min, wdh_max, schritt_kg (optional: unterstuetzt). tag ist einer meiner Krafttage. saetze, wdh_min, wdh_max sind ganze Zahlen, wdh_min nicht größer als wdh_max. schritt_kg ist die Steigerung in kg (z. B. 2.5) oder null bei Körpergewichtsübungen. unterstuetzt: true nur für Übungen an einer Hilfsmaschine. Jeder Name nur einmal, Reihenfolge = Reihenfolge im Training, pro Tag etwa 4 bis 8 Übungen. Ohne Krafttraining: "plan": [].\n' +
      '- ausdauerplan: { "radfahren": { … }, "laufen": { … } } (nur die Sportarten, für die ich einen Plan wollte). Jeder Eintrag hat: referenz ("ftp" nur beim Rad, "cp" oder "rpe"), ziel (kurzer Text), optional wettkampf { name, datum (JJJJ-MM-TT), km (optional), wunschzeit (optional, z. B. "1:55:00") } wenn ich auf einen Wettkampf hintrainiere (der Plan endet dann am Wettkampfdatum, höchstens 52 Wochen, vorher eine ruhige Woche vom Typ "deload"), start (Montag, JJJJ-MM-TT), wochen. Jede Woche: name (optional), typ ("aufbau", "deload" oder "test"), einheiten (Liste, höchstens 7, eine pro Tag, darf leer sein). Jede Einheit: tag, typ ("Locker", "Intervall", "Lang" oder "Test"), min (Gesamtdauer in Minuten, ganze Zahl 10 bis 600), optional prozent [von, bis] (30 bis 200, Prozent von FTP bzw. Critical Power, nur wenn referenz nicht "rpe" ist), optional rpe [von, bis] (1 bis 10), optional intervalle { "anzahl", "arbeitMin", "pauseMin" } (muss in die Gesamtdauer passen), optional hinweis (Text bis 200 Zeichen). Gib Prozentwerte statt Watt an, die App rechnet mit meinem aktuellen Testwert um. Richtwerte: Rad locker 56–75 %, Schwelle 91–105 % der FTP; Laufen locker 65–80 %, Intervall 100–115 % der Critical Power. Steigere die Wochenminuten höchstens um etwa 10 %, höchstens 2 bis 3 harte Einheiten pro Woche, ca. 80 % locker. Die Tage in den Einheiten legen die Ausdauer-Tage fest; setze radTage und laufTage in den einstellungen passend dazu.\n' +
      '- spielplan: { "volleyball": [ { "datum": "JJJJ-MM-TT", "heim": true, "gegner": "Name" } ] } und/oder "fussball". Für Reiten: "reiten": [ { "datum": "JJJJ-MM-TT", "gegner": "Name oder Ort des Turniers" } ] (ohne heim). heim ist true, false oder null (unbekannt). Weglassen, wenn ich keine Spiele oder Turniere genannt habe.\n' +
      '- ernaehrung: { "geschlecht": "m" (männlich) oder "w" (weiblich), "alter": Zahl, "groesse": cm, "schritte": Zahl, "ziel": "erhalt" | "aufbau" | "abnehmen" }. Weglassen, wenn ich übersprungen habe.\n' +
      '- ernaehrung.tipps (optional): 4 bis 6 kurze Tipps (je höchstens 240 Zeichen), die zu meinen Sportarten und Trainingstagen passen, z. B. Essen vor und nach dem Training, vor dem schweren Beintag, vor Spielen, Protein, Trinken. Keine Tipps zu Alltag, Beruf oder Uhrzeiten.\n' +
      '- ernaehrung.mahlzeiten (optional): 3 bis 5 Beispiel-Mahlzeiten { "name", "zeit", "beispiel", "anteil" } mit zeit relativ zum Training (z. B. „60–90 Min. vorher“), ohne Uhrzeiten. anteil ist der Prozentanteil an der Tagesmenge, die Anteile ergeben zusammen etwa 100.\n' +
      '- koerperwerte: Liste mit { "datum": "heute", "art": "Körpergewicht" | "Taille" | "Hals" | "Hüfte" (nur bei weiblich) | "Sprunghöhe", "wert": Zahl in kg bzw. cm }. Weglassen, wenn ich nichts genannt habe.\n' +
      '- Erfinde keine Werte, die ich nicht genannt habe. Lass dafür den Teil weg.\n\n' +
      'So sieht das Format aus (nur als Beispiel, nicht als mein Profil):\n' + JSON.stringify(beispiel, null, 2) + '\n';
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


  /** Status eines Tages für den Kalender. spiele = Spielplan [{ datum, ... }]
      -> { farbe: gruen | rot | blau | training | grau | offen | leer, volley: 'Training' | 'Spiel' | null }
      gruen = Kraft trainiert, rot = Krafttag ausgelassen (nur Vergangenheit), blau = Spiel (geplant oder eingetragen),
      training = Volleyball-Training (Di/Fr oder eingetragen), grau = Ruhetag,
      offen = Krafttag, der noch ansteht (heute noch nicht trainiert oder in der Zukunft), leer = Zukunft ohne Termin oder vor Planstart */
  function tagesstatus(rows, uebungen, datum, heute, spiele) {
    const st = tagesstatusBasis(rows, uebungen, datum, heute, spiele);
    // Geplante Laufen-/Rad-Tage heute und später: im Kalender als Ring, auch wenn Kraft oder Spiel die Tagesfarbe bestimmt
    if (datum >= heute) {
      const erledigt = new Set(st.ausdauer || []);
      const plan = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id] && tagIndex(E[SPORTARTEN[id].tage]).includes(wochentag(datum))).map((id) => (id === 'laufen' ? 'laufen' : 'rad')).filter((x) => !erledigt.has(x));
      if (plan.length) return { ...st, ausdauerGeplant: plan };
    }
    return st;
  }
  function tagesstatusBasis(rows, uebungen, datum, heute, spiele) {
    const tagRows = rows.filter((r) => r.datum === datum);
    const aktiv = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'mannschaft' && E.module[id]).map((id) => SPORTARTEN[id].arten);
    const volley = tagRows.some((r) => aktiv.some((a) => a.Spiel === r.uebung)) ? 'Spiel'
      : tagRows.some((r) => aktiv.some((a) => a.Training === r.uebung)) ? 'Training' : null;
    const namen = new Set(uebungen.map((u) => u.name));
    const ausdauer = new Set(SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id]).map((id) => SPORTARTEN[id].uebung));
    const ausdauerGemacht = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id] && tagRows.some((r) => r.uebung === SPORTARTEN[id].uebung)).map((id) => (id === 'laufen' ? 'laufen' : 'rad'));
    if (tagRows.some((r) => namen.has(r.uebung) || ausdauer.has(r.uebung))) return { farbe: 'gruen', volley, ausdauer: ausdauerGemacht };
    if (datum < E.start) return { farbe: volley === 'Spiel' ? 'blau' : volley === 'Training' ? 'training' : 'leer', volley };   // eingetragene Einheiten zählen auch vor dem Start
    const spiel = volley === 'Spiel' || (aktiv.length > 0 && (spiele || []).some((s) => s.datum === datum));
    const training = volley === 'Training' || mannschaftTageIdx().includes(wochentag(datum));
    const geplantIds = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id] && tagIndex(E[SPORTARTEN[id].tage]).includes(wochentag(datum)));
    const geplant = geplantIds.length ? (geplantIds.length > 1 ? 'ausdauer' : geplantIds[0] === 'laufen' ? 'laufen' : 'rad') : null;
    const krafttag = kraftTageIdx().includes(wochentag(datum)) && uebungen.some((u) => WOCHENTAGE.indexOf(u.tag) === wochentag(datum)) &&
      !E.freieTage.includes(datum);
    if (datum > heute) return { farbe: krafttag ? 'offen' : spiel ? 'blau' : (training ? 'training' : (geplant || 'leer')), volley };
    if (krafttag) return { farbe: datum === heute ? 'offen' : 'rot', volley };
    return { farbe: spiel ? 'blau' : (training ? 'training' : (geplant || 'grau')), volley };
  }

  /** Mannschaftssportarten (Volleyball, Fußball, Reiten) eines Tages für den Kalender: [{ id, art: 'Spiel' | 'Training' }].
      Eingetragenes zählt immer (Spiel vor Training); Geplantes (Spielplan, Trainingstage) erst ab dem Planstart.
      spielplan: { volleyball: [{ datum }], ... }. Nur eingeschaltete Sportarten. */
  function tagesSportarten(rows, datum, spielplan) {
    const tagRows = rows.filter((r) => r.datum === datum);
    return SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'mannschaft' && E.module[id]).map((id) => {
      const a = SPORTARTEN[id].arten;
      if (tagRows.some((r) => r.uebung === a.Spiel)) return { id, art: 'Spiel' };
      if (tagRows.some((r) => r.uebung === a.Training)) return { id, art: 'Training' };
      if (datum < E.start) return null;
      if (((spielplan || {})[id] || []).some((x) => x.datum === datum)) return { id, art: 'Spiel' };
      if (tagIndex(E[SPORTARTEN[id].tage]).includes(wochentag(datum))) return { id, art: 'Training' };
      return null;
    }).filter(Boolean);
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

  // ---------- Zeitraum für Kurven (Monat, Jahr, Alles) ----------
  /** Punkte [{datum, wert}] im gewählten Zeitraum. modus: 'monat' (ref 'JJJJ-MM') | 'jahr' (ref 'JJJJ') | 'alles' */
  function zeitraumPunkte(punkte, modus, ref) {
    if (modus === 'monat') return punkte.filter((p) => p.datum.slice(0, 7) === ref);
    if (modus === 'jahr') return punkte.filter((p) => p.datum.slice(0, 4) === ref);
    return punkte;
  }
  /** Ein Punkt pro Woche (Datum = Montag): art 'max' = bester Wert (Training), 'mittel' = Durchschnitt (Körperwerte) */
  function wochenPunkte(punkte, art) {
    const nach = {};
    punkte.forEach((p) => { (nach[montag(p.datum)] = nach[montag(p.datum)] || []).push(p.wert); });
    return Object.keys(nach).sort().map((w) => ({
      datum: w, wert: art === 'mittel' ? Math.round(mittel(nach[w]) * 10) / 10 : Math.max(...nach[w]),
    }));
  }
  /** Teilt Punkte in zusammenhängende Stücke: Liegen mehr als maxTage zwischen zwei Punkten (Pause, im Jahresverlauf mehr als 14 Tage), beginnt ein neues Stück. */
  function segmente(punkte, maxTage) {
    const teile = [];
    punkte.forEach((p, i) => {
      const luecke = i > 0 && (Date.parse(p.datum + 'T00:00:00Z') - Date.parse(punkte[i - 1].datum + 'T00:00:00Z')) / TAG_MS > maxTage;
      if (i === 0 || luecke) teile.push([p]); else teile[teile.length - 1].push(p);
    });
    return teile;
  }

  // ---------- Wochenreview (gleiche Regeln wie wochenreview.py) ----------
  const mittel = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const topUndArbeit = (saetze) => { const top = Math.max(...saetze.map((s) => s.gewicht)); return { top, arbeit: saetze.filter((s) => s.gewicht === top) }; };

  /** Einträge der Krafttage nach Woche (Montag) und Übung: { 'JJJJ-MM-TT': { Übung: [Sätze] } } */
  function wochenDaten(rows, plan) {
    const namen = new Set(plan.map((u) => u.name));
    const daten = {};
    rows.filter((r) => namen.has(r.uebung)).forEach((r) => {
      const w = montag(r.datum);
      ((daten[w] = daten[w] || {})[r.uebung] = (daten[w] || {})[r.uebung] || []).push(r);
    });
    return daten;
  }

  /** Neuestes Montag-Datum mit Krafteinträgen (oder null) */
  function letzteDatenwoche(rows, plan) {
    const w = Object.keys(wochenDaten(rows, plan)).sort();
    return w.length ? w[w.length - 1] : null;
  }

  /** Vergleich mit der letzten Nicht-Deload-Woche (bis zu 3 Wochen zurück): { verglichen, schlechter } */
  function leistungsabfall(daten, woche) {
    let verglichen = 0; let schlechter = 0;
    Object.keys(daten[woche] || {}).forEach((name) => {
      const { top, arbeit } = topUndArbeit(daten[woche][name]);
      for (let k = 1; k <= 3; k++) {
        const vw = addTage(woche, -7 * k);
        if (daten[vw] && daten[vw][name] && wochentyp(vw) !== 'deload') {
          const v = topUndArbeit(daten[vw][name]);
          verglichen++;
          if (top < v.top || (top === v.top && mittel(arbeit.map((s) => s.reps)) <= mittel(v.arbeit.map((s) => s.reps)) - 1)) schlechter++;
          break;
        }
      }
    });
    return { verglichen, schlechter };
  }

  /** Warnungen zu Körpergewicht und Sprunghöhe. Nur mit frischen Messwerten (Gewicht: 14 Tage, Sprunghöhe: 35 Tage vor Wochenende). */
  function koerperWarnungen(rows, woche) {
    const ende = addTage(woche, 6);
    const warn = [];
    const bis = (name) => rows.filter((r) => r.uebung === name && r.datum <= ende).sort((a, b) => (a.datum < b.datum ? -1 : 1));
    const gw = bis('Körpergewicht');
    if (gw.length && gw[gw.length - 1].datum >= addTage(ende, -14)) {
      const nach = {};
      gw.forEach((r) => { (nach[montag(r.datum)] = nach[montag(r.datum)] || []).push(r.gewicht); });
      const ws = Object.keys(nach).sort();
      if (ws.length > 1) {
        const cur = ws[ws.length - 1]; const prev = ws[ws.length - 2];
        const wochen = Math.round((ms(cur) - ms(prev)) / (7 * TAG_MS));
        const proz = (mittel(nach[cur]) / mittel(nach[prev]) - 1) * 100 / wochen;
        if (proz < -0.5) warn.push('Körpergewicht fällt schneller als 0,5 % pro Woche (' + fmt(Math.round(proz * 100) / 100) + ' %). Mehr essen.');
      }
    }
    const sh = bis('Sprunghöhe');
    if (sh.length && sh[sh.length - 1].datum >= addTage(ende, -35)) {
      const best = Math.max(...sh.map((r) => r.gewicht));
      const letzter = sh[sh.length - 1].gewicht;
      if (letzter <= best - 2) warn.push('Sprunghöhe ' + fmt(best - letzter) + ' cm unter deiner Bestmarke. Erholung und Essen prüfen.');
    }
    return warn;
  }

  /** Auswertung einer Trainingswoche (woche = Montag).
      -> { woche, typ, hatDaten, deloadWoche, gruppen: {steigern, senken, halten, manuell: [{name, text}]},
           deload: { ja, gruende, naechste, naechsterTyp }, abfall, schmerz: [{datum, uebung, notiz}], warnungen } */
  function wochenreview(rows, plan, woche) {
    const daten = wochenDaten(rows, plan);
    const typ = woche < E.start ? 'vor Start' : wochentyp(woche);
    const naechste = addTage(woche, 7);
    const naechsterTyp = wochentyp(naechste);
    const hatDaten = !!daten[woche];
    const gruppen = { steigern: [], senken: [], halten: [], manuell: [] };
    const deloadWoche = typ === 'deload';
    if (hatDaten && !deloadWoche) {
      plan.filter((u) => daten[woche][u.name]).forEach((cfg) => {
        const sl = daten[woche][cfg.name];
        const b = beurteile(cfg, sl);
        const { top, arbeit } = topUndArbeit(sl);
        const rpes = arbeit.map((s) => s.rpe).filter((r) => r !== null && r !== undefined && r !== '');
        const ist = arbeit.length + ' Sätze bei ' + gewichtText(cfg, top) + ': ' + arbeit.map((s) => s.reps).join('/') + ' Wdh.';
        let status = b.status; let text = b.text;
        if (status === 'steigern') {
          const neu = top + schritt(cfg, top);
          text = (cfg.unterstuetzt ? gewichtText(cfg, top) + ' → ' + gewichtText(cfg, neu) : fmt(top) + ' → ' + fmt(neu) + ' kg') +
            ' (' + ist + (rpes.length ? ', RPE max. ' + fmt(Math.max(...rpes)) : '') + ')';
          if (typ === 'spielwoche' && E.beinTag && cfg.tag === E.beinTag) { status = 'halten'; text += ' – Spielwoche, Beine bewusst leicht'; }
        } else if (status === 'senken') {
          if (cfg.unterstuetzt) text = ist + ' – zu schwer, mehr Unterstützung';
          else { const z = senkenAuf(cfg, sl); text = ist + ' – zu schwer: für ' + cfg.wdh_min + ' Wdh. passen ca. ' + fmt(z.gewicht) + ' kg (Schätzwert' + (z.begrenzt ? ', höchstens ca. 15 % weniger pro Einheit' : '') + ')'; }
        } else if (status === 'halten' && !sl.some((s) => schmerz(s.notiz))) text = ist + ' – ' + text.replace(/^Letztes Mal [^–]*– /, '');
        gruppen[status].push({ name: cfg.name, text });
      });
    }
    const gruende = [];
    if (naechsterTyp === 'deload') gruende.push('laut Kalender geplant');
    const abfall = hatDaten && !deloadWoche ? leistungsabfall(daten, woche) : { verglichen: 0, schlechter: 0 };
    if (abfall.verglichen >= 4 && abfall.schlechter / abfall.verglichen >= 0.4) gruende.push('Leistungsabfall: ' + abfall.schlechter + ' von ' + abfall.verglichen + ' Übungen schlechter als in der Vorwoche');
    if (hatDaten && !deloadWoche) {
      const rpes = [].concat(...Object.values(daten[woche])).map((s) => s.rpe).filter((r) => r !== null && r !== undefined && r !== '');
      if (rpes.length >= 10 && mittel(rpes) >= 9) gruende.push('Ø RPE ' + fmt(Math.round(mittel(rpes) * 10) / 10) + ': du bist dauerhaft am Limit');
    }
    const schmerzHits = [];
    Object.keys(daten[woche] || {}).forEach((n) => daten[woche][n].forEach((s) => { if (schmerz(s.notiz) && !schmerzHits.some((h) => h.datum === s.datum && h.uebung === n && h.notiz === s.notiz)) schmerzHits.push({ datum: s.datum, uebung: n, notiz: s.notiz }); }));
    if (schmerzHits.length) gruende.push('Schmerz-Notizen: Plan anpassen');
    return { woche, typ, hatDaten, deloadWoche, gruppen, abfall, schmerz: schmerzHits, warnungen: koerperWarnungen(rows, woche),
      deload: { ja: gruende.length > 0, gruende, naechste, naechsterTyp } };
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
      .map((r) => { const n = notizLesen(r.notiz); return { datum: r.datum, satz: r.satz, km: r.gewicht, min: r.reps || 0, rpe: r.rpe, notiz: n.text, typ: n.typ, watt: n.watt, puls: n.puls, iv: n.iv || null, kmh: tempoKmh(r.gewicht, r.reps || 0),
        unplausibel: !!pruefeAusdauer(id, r.gewicht, r.reps || 0).fehler }; });
  }
  /** Summe einer Kalenderwoche (Montag-Datum) */
  function wochenUmfang(rows, id, montagDatum) {
    const e = ausdauerEinheiten(rows, id).filter((x) => !x.unplausibel && x.datum >= montagDatum && x.datum <= addTage(montagDatum, 6));
    return { km: Math.round(e.reduce((a, x) => a + x.km, 0) * 10) / 10, min: e.reduce((a, x) => a + x.min, 0), n: e.length };
  }
  /** Eine harte Einheit: ab 60 Minuten oder RPE ab 8 */
  const istHart = (x) => x.min >= 60 || x.typ === 'Intervall' || x.typ === 'Test' || (x.rpe !== null && x.rpe !== undefined && x.rpe >= 8);

  /** Hinweis für den Beintag: gab oder gibt es am Vortag eine Ausdauer-Einheit, ein Spiel oder ein hartes Mannschaftstraining? beinDatum = Datum des Beintags. -> Text | null */
  function ausdauerVorBeintag(rows, beinDatum) {
    if (!E.beinTag || wochentag(beinDatum) !== WOCHENTAGE.indexOf(E.beinTag)) return null;
    const vortag = addTage(beinDatum, -1);
    const ids = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'ausdauer' && E.module[id]);
    for (const id of ids) {
      const hart = ausdauerEinheiten(rows, id).filter((x) => x.datum === vortag && istHart(x));
      if (hart.length) return 'Am Vortag war ' + SPORTARTEN[id].name + ' hart (' + hart[0].min + ' Min.' + (hart[0].rpe ? ', RPE ' + fmt(hart[0].rpe) : '') + '). Heute Beintag: nicht steigern, Technik zuerst, bei schweren Beinen Last ca. 10 % senken.';
    }
    const mannschaft = SPORT_IDS.filter((id) => SPORTARTEN[id].typ === 'mannschaft' && E.module[id]);
    for (const id of mannschaft) {   // Eingetragene Spiele und harte Trainings (RPE ab 8) am Vortag; nur Geplantes löst nichts aus
      const sp = SPORTARTEN[id];
      const harteRows = rows.filter((r) => r.datum === vortag && (r.uebung === sp.arten.Spiel || (r.uebung === sp.arten.Training && r.rpe !== null && r.rpe !== undefined && r.rpe !== '' && r.rpe >= 8)));
      if (harteRows.length) {
        const r = harteRows[0];
        return 'Am Vortag war ' + (r.uebung === sp.arten.Spiel ? 'ein ' + sp.name + '-Spiel' : sp.name + '-Training') + ' hart (' + (r.reps ? r.reps + ' Min.' : 'Dauer nicht eingetragen') + (r.rpe ? ', RPE ' + fmt(r.rpe) : '') + '). Heute Beintag: nicht steigern, Technik zuerst, bei schweren Beinen Last ca. 10 % senken.';
      }
    }
    const geplant = ids.filter((id) => tagIndex(E[SPORTARTEN[id].tage]).includes(wochentag(vortag)));
    if (geplant.length) return 'Am Vortag ist ' + geplant.map((id) => SPORTARTEN[id].name).join(' und ') + ' geplant. Halte es locker (RPE bis 6), damit die Beine für den Beintag frisch sind.';
    return null;
  }

  /** Erinnerung ans Wiegen: Text, solange heute noch kein Körpergewicht steht und die Erinnerung an ist (Einstellung wiegenErinnerung), sonst null */
  function wiegenHinweis(rows, heute) {
    if (!E.wiegenErinnerung || rows.some((r) => r.uebung === 'Körpergewicht' && r.datum === heute)) return null;
    return 'Heute noch nicht gewogen. Morgens nüchtern wiegen, dann stimmt dein Wochenschnitt.';
  }

  // ---------- Mannschaftstraining: regelmäßige Trainings zum Eintragen, Alternative bei „fiel aus“ ----------
  /** Standarddauer eines Mannschaftstrainings in Minuten (Vorbelegung im Formular) */
  const TRAINING_STANDARD_MIN = 120;
  /** Wie viele Tage zurück ein nicht eingetragenes Training noch angeboten wird */
  const TRAINING_RUECKBLICK = 7;
  /** Geplante, aber noch nicht eingetragene Trainings einer Mannschaftssportart: heute und die letzten 7 Tage.
      Kein Angebot an Spieltagen (Spielplan oder eingetragenes Spiel), vor dem Planstart, bei schon eingetragenem
      Training und bei „fiel aus“. ausgefallen = [Datum]. -> [Datum], neueste zuerst */
  function offeneTrainings(rows, id, heute, spiele, ausgefallen) {
    const sp = SPORTARTEN[id];
    if (!sp || sp.typ !== 'mannschaft' || !E.module[id]) return [];
    const tage = tagIndex(E[sp.tage]);
    const namen = [sp.arten.Training, sp.arten.Spiel];
    const spielTage = new Set((spiele || []).map((x) => x.datum));
    const aus = new Set(ausgefallen || []);
    const out = [];
    for (let i = 0; i <= TRAINING_RUECKBLICK; i++) {
      const d = addTage(heute, -i);
      if (d < E.start || !tage.includes(wochentag(d)) || spielTage.has(d) || aus.has(d)) continue;
      if (rows.some((r) => r.datum === d && namen.includes(r.uebung))) continue;
      out.push(d);
    }
    return out;
  }
  /** Gute Alternative, wenn ein Training ausfällt. Nach festen Regeln, nie eine Diagnose; nichts wird automatisch eingetragen.
      -> { titel, text } */
  function trainingErsatz(id, datum, rows, spiele) {
    const spielBald = (spiele || []).some((x) => x.datum === addTage(datum, 1) || x.datum === addTage(datum, 2))
      || rows.some((r) => SPORT_IDS.some((m) => SPORTARTEN[m].typ === 'mannschaft' && r.uebung === SPORTARTEN[m].arten.Spiel) && (r.datum === addTage(datum, 1) || r.datum === addTage(datum, 2)));
    if (spielBald) return { titel: 'Erholen statt nachholen', text: 'In den nächsten 2 Tagen ist ein Spiel. Nichts Hartes nachholen: 10 bis 15 Minuten Mobilisieren und ein lockerer Spaziergang, früh schlafen.' };
    const beinMorgen = kraftTageIdx().length > 0 && !!E.beinTag && wochentag(addTage(datum, 1)) === WOCHENTAGE.indexOf(E.beinTag);
    if (beinMorgen) return { titel: 'Locker, ohne Beine', text: 'Morgen ist der schwere Beintag. Mach 15 bis 20 Minuten Rumpf und Oberkörper (Dead Bug, Seitstütz, Liegestütz-Plus, Y-T-W in Bauchlage), 2 Sätze, nicht bis zur Erschöpfung. Keine Sprünge, keine Beine.' };
    if (E.module.radfahren) return { titel: 'Lockere Ausdauer', text: 'Radfahren, 30 bis 40 Minuten locker (RPE 4 bis 5, du kannst dich dabei unterhalten). Schont das Knie mehr als Laufen. Trag es danach im Reiter Radfahren ein.' };
    if (E.module.laufen) return { titel: 'Lockere Ausdauer', text: 'Laufen, 25 bis 35 Minuten locker (RPE 4 bis 5, du kannst dich dabei unterhalten), nur schmerzfrei. Trag es danach im Reiter Laufen ein.' };
    if (SPORTARTEN[id] && SPORTARTEN[id].turnier) return { titel: 'Kräftigung ohne Geräte', text: '20 bis 30 Minuten zu Hause: Rumpf, Hüfte und Beine (Dead Bug, Seitstütz, einbeinige Hüftbrücke), 2 Sätze, dazu 10 Minuten Mobilisieren. Keine Sprünge, nur so tief, wie es schmerzfrei bleibt.' };
    return { titel: 'Kräftigung ohne Geräte', text: '20 bis 30 Minuten zu Hause: Rumpf, Knie und Beine, Oberkörper und Rücken aus den Karten „Warm-up und Kräftigung“ weiter unten (2 Sätze), dazu 10 Minuten Mobilisieren. Keine Sprünge, nur so tief, wie es schmerzfrei bleibt.' };
  }

  // ---------- Ausdauer: Einheitentyp, Leistung (FTP, Critical Power), Zonen, Vorschlag ----------
  /* Typ und Watt stehen vorn in der Notiz, z. B. „[Intervall · 245 W] 4 x 8 Min.“, damit das CSV-Format gleich bleibt.
     Ohne Leistungsmesser bleibt Watt leer; dann rechnet die App mit Tempo (Strecke und Dauer). */
  const EINHEITSTYPEN = ['Locker', 'Intervall', 'Lang', 'Test'];
  const zahlTeil = (t) => Number(String(t).replace(',', '.'));
  function notizLesen(notiz) {
    const t = String(notiz === null || notiz === undefined ? '' : notiz);
    const m = t.match(/^\[([^\]]*)\]\s*/);
    if (!m) return { typ: null, watt: null, puls: null, text: t };
    let typ = null; let watt = null; let puls = null; let ok = false;
    const iv = {};
    m[1].split('·').map((x) => x.trim()).forEach((teil) => {
      let w;
      if (EINHEITSTYPEN.includes(teil) && typ === null) { typ = teil; ok = true; }
      else if ((w = teil.match(/^(\d+(?:[.,]\d+)?)\s*W$/)) && watt === null) { watt = zahlTeil(w[1]); ok = true; }
      else if ((w = teil.match(/^(\d{2,3})\s*bpm$/)) && puls === null) { puls = Number(w[1]); ok = true; }
      else if ((w = teil.match(/^(\d+)\s*×\s*(\d+(?:[.,]\d+)?)\s*(m|Min\.)$/)) && iv.anzahl === undefined) { iv.anzahl = Number(w[1]); iv.laenge = zahlTeil(w[2]); iv.einheit = w[3] === 'm' ? 'm' : 'min'; ok = true; }
      else if ((w = teil.match(/^Ø\s*(\d+):(\d{2})\s*\/km$/)) && iv.paceSek === undefined) { iv.paceSek = Number(w[1]) * 60 + Number(w[2]); ok = true; }
      else if ((w = teil.match(/^Ø\s*(\d+(?:[.,]\d+)?)\s*km\/h$/)) && iv.kmh === undefined) { iv.kmh = zahlTeil(w[1]); ok = true; }
      else if ((w = teil.match(/^Ø\s*(\d+(?:[.,]\d+)?)\s*W$/)) && iv.watt === undefined) { iv.watt = zahlTeil(w[1]); ok = true; }
      else if ((w = teil.match(/^Pause\s*(\d+(?:[.,]\d+)?)\s*Min\.$/)) && iv.pauseMin === undefined) { iv.pauseMin = zahlTeil(w[1]); ok = true; }
    });
    if (!ok) return { typ: null, watt: null, puls: null, text: t };
    const out = { typ, watt, puls, text: t.slice(m[0].length) };
    if (iv.anzahl !== undefined) out.iv = { anzahl: iv.anzahl, laenge: iv.laenge, einheit: iv.einheit, paceSek: iv.paceSek === undefined ? null : iv.paceSek, kmh: iv.kmh === undefined ? null : iv.kmh, watt: iv.watt === undefined ? null : iv.watt, pauseMin: iv.pauseMin === undefined ? null : iv.pauseMin };
    return out;
  }
  const paceVonSek = (sek) => Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0');
  /** Intervall-Angaben für die Notiz: „5 × 800 m · Ø 4:10/km · Pause 2 Min.“ */
  function intervallTeile(iv) {
    if (!iv || !Number.isInteger(iv.anzahl) || !isFinite(iv.laenge)) return [];
    const teile = [iv.anzahl + ' × ' + fmt(iv.laenge) + ' ' + (iv.einheit === 'm' ? 'm' : 'Min.')];
    if (iv.paceSek) teile.push('Ø ' + paceVonSek(iv.paceSek) + '/km');
    if (iv.kmh) teile.push('Ø ' + fmt(iv.kmh) + ' km/h');
    if (iv.watt) teile.push('Ø ' + fmt(iv.watt) + ' W');
    if (iv.pauseMin) teile.push('Pause ' + fmt(iv.pauseMin) + ' Min.');
    return teile;
  }
  /** Lesbarer Text der Intervalle, z. B. „5 × 800 m, Ø 4:10/km, Pause 2 Min.“ (leer, wenn keine) */
  const intervallText = (iv) => intervallTeile(iv).join(', ');
  function notizBauen(typ, watt, text, iv, puls) {
    const teile = [];
    if (EINHEITSTYPEN.includes(typ)) teile.push(typ);
    if (watt !== null && watt !== undefined && isFinite(watt)) teile.push(fmt(watt) + ' W');
    if (puls !== null && puls !== undefined && isFinite(puls)) teile.push(Math.round(puls) + ' bpm');
    if (typ === 'Intervall') intervallTeile(iv).forEach((x) => teile.push(x));
    const rest = String(text || '').trim();
    return (teile.length ? '[' + teile.join(' · ') + ']' + (rest ? ' ' : '') : '') + rest;
  }
  /* Spiel (Volleyball, Fußball): Heim oder Auswärts steht vorn in der Notiz, z. B. „[Heim] SV Beispiel“, damit das CSV-Format gleich bleibt.
     Alte Einträge nur mit Gegnername (oder ohne alles) gelten als „unbekannt“ (heim: null). */
  function spielNotizLesen(notiz) {
    const t = String(notiz === null || notiz === undefined ? '' : notiz);
    const m = t.match(/^\[(Heim|Auswärts)\]\s*/);
    if (!m) return { heim: null, gegner: t.trim() };
    return { heim: m[1] === 'Heim', gegner: t.slice(m[0].length).trim() };
  }
  function spielNotizBauen(heim, gegner) {
    const g = String(gegner || '').trim().slice(0, 60);
    const v = heim === true ? '[Heim]' : heim === false ? '[Auswärts]' : '';
    return v + (v && g ? ' ' : '') + g;
  }
  /* Spielplan aus dem Profil: ein Spiel ändern (z. B. verschoben) oder entfernen (fällt aus). Gibt einen neuen Spielplan zurück, der alte bleibt unverändert.
     spielplan = { volleyball: [{ datum, heim, gegner }] }, id = Sportart, datum = bisheriges Datum, neu = { datum, heim, gegner } */
  function spielplanAendern(spielplan, id, datum, neu) {
    const liste = ((spielplan || {})[id] || []).map((x) => (x.datum === datum
      ? { datum: neu.datum, heim: neu.heim === true ? true : neu.heim === false ? false : null, gegner: String(neu.gegner || '').trim().slice(0, 60) } : x));
    return { ...(spielplan || {}), [id]: liste.sort((a, b) => (a.datum < b.datum ? -1 : 1)) };
  }
  function spielplanEntfernen(spielplan, id, datum) {
    return { ...(spielplan || {}), [id]: ((spielplan || {})[id] || []).filter((x) => x.datum !== datum) };
  }
  /** Dauer und Strecke, die sich aus den Intervallen allein ergeben (ohne Ein- und Auslaufen). -> { min, km } (je null, wenn das Tempo fehlt) */
  function intervallSumme(id, iv) {
    if (!iv || !Number.isInteger(iv.anzahl) || iv.anzahl < 1 || !isFinite(iv.laenge) || iv.laenge <= 0) return { min: null, km: null };
    const n = iv.anzahl; const rad = id === 'radfahren';
    let min = null; let km = null;
    if (iv.einheit === 'm') {
      if (rad) return { min: null, km: null };
      km = n * iv.laenge / 1000;
      if (iv.paceSek) min = km * iv.paceSek / 60;
    } else {
      min = n * iv.laenge;
      if (!rad && iv.paceSek) km = min * 60 / iv.paceSek;
      if (rad && iv.kmh) km = min / 60 * iv.kmh;
    }
    return { min: min === null ? null : Math.round(min * 10) / 10, km: km === null ? null : Math.round(km * 100) / 100 };
  }
  /** Pace „4:10“ (min:sek pro km) -> Sekunden pro km. -> { leer } | { fehler } | { sek } */
  function lesePace(text) {
    const t = String(text === null || text === undefined ? '' : text).trim();
    if (!t) return { leer: true };
    const m = t.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[2]) > 59) return { fehler: 'Bitte die Pace als Minuten:Sekunden pro km schreiben, z. B. 4:10.' };
    return { sek: Number(m[1]) * 60 + Number(m[2]) };
  }
  /** Intervalle einer Einheit prüfen. iv = { anzahl, laenge, einheit: 'm'|'min', paceSek, kmh, watt, pauseMin }, min/km = Gesamtdauer/-strecke der Einheit.
      Unmögliches -> { fehler }, Ungewöhnliches -> { warnung } */
  function pruefeIntervalle(id, iv, min, km) {
    const rad = id === 'radfahren';
    if (!Number.isInteger(iv.anzahl) || iv.anzahl < 1 || iv.anzahl > 30) return { fehler: 'Die Anzahl der Intervalle muss eine ganze Zahl von 1 bis 30 sein.' };
    if (!isFinite(iv.laenge)) return { fehler: 'Bitte die Länge eines Intervalls angeben.' };
    if (iv.einheit === 'm') {
      if (rad) return { fehler: 'Beim Radfahren bitte die Länge in Minuten angeben.' };
      if (iv.laenge < 50 || iv.laenge > 10000) return { fehler: 'Ein Intervall muss zwischen 50 und 10000 m lang sein (eingegeben: ' + fmt(iv.laenge) + ' m).' };
    } else if (iv.laenge < 0.5 || iv.laenge > 60) return { fehler: 'Ein Intervall muss zwischen 0,5 und 60 Minuten dauern (eingegeben: ' + fmt(iv.laenge) + ' Min.).' };
    if (iv.pauseMin !== null && iv.pauseMin !== undefined && (!isFinite(iv.pauseMin) || iv.pauseMin < 0 || iv.pauseMin > 30)) return { fehler: 'Die Pause muss zwischen 0 und 30 Minuten liegen.' };
    let warnung;
    if (iv.paceSek) {
      if (rad) return { fehler: 'Beim Radfahren bitte km/h oder Watt angeben, keine Pace.' };
      if (iv.paceSek < 120) return { fehler: 'Eine Pace von ' + paceVonSek(iv.paceSek) + ' min/km ist nicht machbar (schneller als 2:00).' };
      if (iv.paceSek > 900) warnung = 'Eine Pace von ' + paceVonSek(iv.paceSek) + ' min/km ist sehr langsam für ein Intervall (vertippt?).';
    }
    if (iv.kmh) {
      if (!rad) return { fehler: 'Beim Laufen bitte die Pace (min:sek pro km) angeben, nicht km/h.' };
      if (iv.kmh > 80) return { fehler: fmt(iv.kmh) + ' km/h im Durchschnitt sind nicht machbar.' };
      if (iv.kmh < 5) warnung = fmt(iv.kmh) + ' km/h sind sehr langsam für ein Intervall (vertippt?).';
    }
    if (iv.watt) { const p = pruefeWatt(id, iv.watt); if (p.fehler) return p; if (p.warnung && !warnung) warnung = p.warnung; }
    // Zeit und Strecke der Intervalle müssen in die Einheit passen
    const sekProIv = iv.einheit === 'm' ? (iv.paceSek ? iv.laenge / 1000 * iv.paceSek : null) : iv.laenge * 60;
    if (sekProIv !== null) {
      const gesamt = iv.anzahl * sekProIv / 60 + (iv.anzahl - 1) * (iv.pauseMin || 0);
      if (gesamt > min + 0.5) return { fehler: 'Die Intervalle dauern etwa ' + fmt(Math.round(gesamt * 10) / 10) + ' Min. (mit Pausen), die ganze Einheit nur ' + fmt(min) + ' Min.' };
    }
    let ivKm = null;
    if (iv.einheit === 'm') ivKm = iv.anzahl * iv.laenge / 1000;
    else if (iv.paceSek) ivKm = iv.anzahl * iv.laenge * 60 / iv.paceSek;
    else if (iv.kmh) ivKm = iv.anzahl * iv.laenge / 60 * iv.kmh;
    if (ivKm !== null && ivKm > km * 1.05 + 0.1) return { fehler: 'Die Intervalle ergeben ' + fmt(Math.round(ivKm * 100) / 100) + ' km, mehr als die ganze Einheit (' + fmt(km) + ' km). Stimmen Länge, Tempo und Gesamtstrecke?' };
    return warnung ? { warnung } : {};
  }
  /** Durchschnittliche Leistung in Watt. Rad: 30–2500 (darunter Warnung), Laufen: 50–1500. */
  function pruefeWatt(id, w) {
    const rad = id === 'radfahren';
    if (!isFinite(w) || w <= 0) return { fehler: 'Die Leistung muss eine Zahl über 0 sein (Watt).' };
    if (w > (rad ? 2500 : 1500)) return { fehler: fmt(w) + ' W im Durchschnitt sind nicht machbar. Stimmt die Einheit (Watt, nicht Kilojoule)?' };
    if (w > (rad ? 600 : 500)) return { warnung: fmt(w) + ' W im Durchschnitt sind sehr hoch (vertippt?).' };
    if (w < (rad ? 40 : 80)) return { warnung: fmt(w) + ' W sind sehr wenig (vertippt?).' };
    return {};
  }

  /** Durchschnittspuls einer Einheit in Schlägen pro Minute (ganze Zahl) */
  function pruefePuls(p) {
    if (!isFinite(p) || p <= 0) return { fehler: 'Der Puls muss eine Zahl über 0 sein (Schläge pro Minute).' };
    if (p > 230) return { fehler: fmt(p) + ' Schläge pro Minute im Durchschnitt sind nicht machbar. Stimmt die Zahl?' };
    if (p > 200) return { warnung: fmt(p) + ' im Durchschnitt sind extrem hoch (vertippt, oder war es der Höchstpuls?).' };
    if (p < 70) return { warnung: fmt(p) + ' im Durchschnitt sind sehr niedrig (vertippt?).' };
    return {};
  }

  const TEST_MIN_DAUER = 3; const TEST_MAX_DAUER = 30; const TEST_TAGE = 120;
  /** Maximal-Tests der letzten 120 Tage (Typ „Test“, 3–30 Min.), älteste zuerst */
  const leistungsTests = (rows, id, bis) => ausdauerEinheiten(rows, id).filter((x) => x.typ === 'Test' && !x.unplausibel && x.min >= TEST_MIN_DAUER && x.min <= TEST_MAX_DAUER && x.datum <= bis && x.datum >= addTage(bis, -TEST_TAGE));

  /** FTP (Rad) = 95 % der Durchschnittsleistung eines maximalen 20-Minuten-Tests (19–21 Min. gelten). */
  function ftpVerlauf(rows) {
    return ausdauerEinheiten(rows, 'radfahren').filter((x) => x.typ === 'Test' && x.watt && !x.unplausibel && x.min >= 19 && x.min <= 21)
      .map((x) => ({ datum: x.datum, wert: Math.round(x.watt * 0.95), watt20: x.watt }));
  }
  const ftpAktuell = (rows, bis) => { const v = ftpVerlauf(rows).filter((x) => x.datum <= bis); return v.length ? v[v.length - 1] : null; };

  /** Critical Power (zwei Parameter, linear: Arbeit = CP · Zeit + W′). Mit Watt in W und J, ohne Watt als kritisches Tempo (CS) in m/s und D′ in m.
      Braucht mindestens zwei Maximal-Tests, die mindestens um das 1,5-Fache verschieden lang sind (z. B. 3, 7 und 12 Minuten).
      -> { modus: 'watt'|'tempo', cp, ergaenzung, n } | { grund } */
  function kritischeLeistung(rows, id, bis) {
    const tests = leistungsTests(rows, id, bis);
    const mitWatt = tests.filter((x) => x.watt);
    const modus = mitWatt.length >= 2 ? 'watt' : 'tempo';
    const pool = modus === 'watt' ? mitWatt : tests.filter((x) => x.km > 0);
    if (pool.length < 2) return { grund: 'Für die Berechnung brauche ich mindestens zwei maximale Tests (Typ „Test“, 3 bis 30 Minuten), am besten drei, z. B. 3, 7 und 12 Minuten.' };
    const dauern = pool.map((x) => x.min);
    if (Math.max(...dauern) < Math.min(...dauern) * 1.5) return { grund: 'Die Tests sind fast gleich lang. Mache sie unterschiedlich lang, z. B. 3, 7 und 12 Minuten.' };
    const xs = pool.map((x) => x.min * 60);
    const ys = pool.map((x) => (modus === 'watt' ? x.watt * x.min * 60 : x.km * 1000));
    const mx = mittel(xs); const my = mittel(ys);
    const sxx = xs.reduce((a, x) => a + (x - mx) * (x - mx), 0);
    const steigung = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
    const achse = my - steigung * mx;
    if (!(steigung > 0) || achse < 0) return { grund: 'Die Werte passen nicht zusammen (längere Tests dürfen nicht schneller sein als kürzere). Wiederhole die Tests ausgeruht und so hart wie möglich.' };
    return { modus, cp: modus === 'watt' ? Math.round(steigung) : Math.round(steigung * 100) / 100, ergaenzung: Math.round(achse), n: pool.length };
  }
  function cpVerlauf(rows, id) {
    const daten = [...new Set(ausdauerEinheiten(rows, id).filter((x) => x.typ === 'Test' && !x.unplausibel && x.min >= TEST_MIN_DAUER && x.min <= TEST_MAX_DAUER).map((x) => x.datum))];
    return daten.map((d) => ({ d, k: kritischeLeistung(rows, id, d) })).filter((x) => x.k.cp)
      .map((x) => ({ datum: x.d, wert: x.k.modus === 'watt' ? x.k.cp : Math.round(x.k.cp * 3.6 * 10) / 10 }));   // Tempo als km/h
  }
  const paceAusMs = (ms) => { const sek = Math.round(1000 / ms); return Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0'); };

  /** Trainingszonen. Rad: nach FTP (Coggan), Laufen: nach CP bzw. kritischem Tempo. -> [{ name, text, von, bis }] (von/bis in % der Referenz) */
  const ZONEN = {
    radfahren: [['Z1 Erholung', 0, 55], ['Z2 Grundlage', 56, 75], ['Z3 Tempo', 76, 90], ['Z4 Schwelle', 91, 105], ['Z5 Hohe Belastung', 106, 120]],
    laufen: [['Locker', 65, 80], ['Mittel', 80, 90], ['Schwelle', 90, 100], ['Intervall', 100, 115]],
  };
  function zonen(id, referenz, modus) {
    if (!(referenz > 0)) return [];
    return ZONEN[id].map(([name, von, bis]) => {
      const f = (p) => referenz * p / 100;
      const text = modus === 'watt' ? (von === 0 ? 'bis ' + Math.round(f(bis)) + ' W' : Math.round(f(von)) + '–' + Math.round(f(bis)) + ' W')
        : paceAusMs(f(bis)) + '–' + paceAusMs(f(von)) + ' min/km';
      return { name, text, von, bis };
    });
  }
  const zoneText = (z) => (z ? z.text : '');


  // ---------- Ausdauer-Plan (kommt per Import aus dem Chat, die App prüft, rechnet in Watt oder Pace um und zeigt ihn an) ----------
  const PLAN_REFERENZ = ['ftp', 'cp', 'rpe'];
  /** Wunschzeit „1:55:00“ oder „55:30“ in Sekunden, sonst null */
  function zeitInSekunden(t) {
    const m = typeof t === 'string' ? /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)$/.exec(t.trim()) : null;
    if (!m) return null;
    const s = (m[1] ? Number(m[1]) * 3600 : 0) + Number(m[2]) * 60 + Number(m[3]);
    return s > 0 ? s : null;
  }
  /** Prüft das Ziel-Rennen eines Plans: { name, datum, km?, wunschzeit? } -> geprüfter Eintrag, null (nicht angegeben) oder null mit Fehlern */
  function wettkampfPruefen(w, start, anzWochen, fehler, warnungen) {
    if (w === undefined || w === null) return null;
    const f = (t) => fehler.push('„wettkampf“: ' + t);
    if (typeof w !== 'object' || Array.isArray(w)) { f('muss { "name", "datum" } sein, z. B. { "name": "Halbmarathon", "km": 21.1, "datum": "2027-10-10" }.'); return null; }
    if (!(typeof w.name === 'string' && w.name.trim() && w.name.length <= 40)) { f('„name“ muss ein Text bis 40 Zeichen sein.'); return null; }
    if (!istDatum(w.datum) || pruefeDatumEingabe(w.datum, null).fehler) { f('„datum“ muss ein echtes Datum JJJJ-MM-TT sein.'); return null; }
    if (w.km !== undefined && w.km !== null && !(istZahl(w.km) && w.km >= 0.5 && w.km <= 300)) { f('„km“ muss eine Zahl von 0,5 bis 300 sein.'); return null; }
    if (w.wunschzeit !== undefined && w.wunschzeit !== null && !zeitInSekunden(w.wunschzeit)) { f('„wunschzeit“ muss wie 1:55:00 oder 55:30 aussehen (Stunden:Minuten:Sekunden).'); return null; }
    if (!istDatum(start)) return null;
    if (w.datum < start) { f('„datum“ liegt vor dem Planstart.'); return null; }
    const ende = addTage(montag(start), 7 * anzWochen - 1);
    if (w.datum > addTage(ende, 14)) warnungen.push('Der Plan endet am ' + ende + ', der Wettkampf ist erst am ' + w.datum + '. Danach brauchst du einen Anschlussplan (ein Plan hat höchstens 52 Wochen).');
    else if (w.datum < addTage(ende, -14)) warnungen.push('Der Plan läuft noch mehr als 2 Wochen nach dem Wettkampf (' + w.datum + ') weiter, er endet am ' + ende + '.');
    return { name: w.name.trim(), datum: w.datum, ...(w.km ? { km: w.km } : {}), ...(w.wunschzeit ? { wunschzeit: w.wunschzeit.trim() } : {}) };
  }
  /** Ziel-Rennen für die Anzeige: { name, datum, km, tage (bis zum Wettkampf, negativ danach), wochen, restTage, wunschzeit, wunschtempo } oder null */
  function wettkampfInfo(plan, heute) {
    const w = plan && plan.wettkampf;
    if (!w) return null;
    const tage = tageSeit(w.datum, heute);   // Tage bis zum Wettkampf
    const sek = zeitInSekunden(w.wunschzeit);
    let tempo = null;
    if (sek && w.km) { const ps = Math.round(sek / w.km); tempo = Math.floor(ps / 60) + ':' + String(ps % 60).padStart(2, '0') + ' min/km'; }
    return { name: w.name, datum: w.datum, km: w.km || null, tage, wochen: Math.floor(Math.abs(tage) / 7), restTage: Math.abs(tage) % 7, wunschzeit: w.wunschzeit || null, wunschtempo: tempo };
  }
  const WOCHENTYPEN_AUSDAUER = ['aufbau', 'deload', 'test'];
  /** Prüft den Plan einer Sportart. -> { plan, fehler: [], warnungen: [] }. Prozentwerte beziehen sich auf FTP oder Critical Power, so passt sich der Plan nach einem neuen Test an. */
  function ausdauerPlanPruefen(id, eingabe) {
    const fehler = []; const warnungen = []; const f = (t) => fehler.push(t);
    const x = eingabe;
    if (!x || typeof x !== 'object' || Array.isArray(x)) return { plan: null, fehler: ['muss ein Eintrag mit „start“ und „wochen“ sein.'], warnungen };
    const rad = id === 'radfahren';
    const referenz = x.referenz === undefined ? 'rpe' : x.referenz;
    if (!PLAN_REFERENZ.includes(referenz) || (referenz === 'ftp' && !rad)) f('„referenz“ muss ' + (rad ? '"ftp", ' : '') + '"cp" oder "rpe" sein.');
    if (x.ziel !== undefined && x.ziel !== null && !(typeof x.ziel === 'string' && x.ziel.length <= 120)) f('„ziel“ muss ein Text bis 120 Zeichen sein.');
    if (!istDatum(x.start)) f('„start“ muss ein echtes Datum JJJJ-MM-TT sein.');
    else if (pruefeDatumEingabe(x.start, null).fehler) f('„start“ muss im Jahr 2000 bis 2100 liegen.');
    if (!Array.isArray(x.wochen) || x.wochen.length < 1 || x.wochen.length > 52) { f('„wochen“ muss eine Liste mit 1 bis 52 Wochen sein.'); return { plan: null, fehler, warnungen }; }
    const wk = wettkampfPruefen(x.wettkampf, x.start, x.wochen.length, fehler, warnungen);
    const wochen = [];
    x.wochen.forEach((w, wi) => {
      const nr = 'Woche ' + (wi + 1) + ': ';
      if (!w || typeof w !== 'object' || !Array.isArray(w.einheiten)) { f(nr + 'braucht eine Liste „einheiten“ (darf leer sein).'); return; }
      const typ = w.typ === undefined ? 'aufbau' : w.typ;
      if (!WOCHENTYPEN_AUSDAUER.includes(typ)) { f(nr + '„typ“ muss aufbau, deload oder test sein.'); return; }
      if (w.einheiten.length > 7) { f(nr + 'höchstens 7 Einheiten.'); return; }
      const tage = new Set(); const einheiten = [];
      w.einheiten.forEach((e, ei) => {
        const en = nr + 'Einheit ' + (ei + 1) + ': ';
        if (!e || typeof e !== 'object') { f(en + 'muss ein Eintrag sein.'); return; }
        if (!WOCHENTAGE.includes(e.tag)) { f(en + '„tag“ muss Mo, Di, Mi, Do, Fr, Sa oder So sein.'); return; }
        if (tage.has(e.tag)) { f(en + 'an ' + e.tag + ' steht schon eine Einheit (eine pro Tag).'); return; }
        if (!EINHEITSTYPEN.includes(e.typ)) { f(en + '„typ“ muss Locker, Intervall, Lang oder Test sein.'); return; }
        if (!(Number.isInteger(e.min) && e.min >= 10 && e.min <= 600)) { f(en + '„min“ (Gesamtdauer) muss eine ganze Zahl von 10 bis 600 sein.'); return; }
        const paar = (v, lo, hi, name) => {
          if (v === undefined || v === null) return null;
          if (Array.isArray(v) && v.length === 2 && v.every(istZahl) && v[0] >= lo && v[1] <= hi && v[0] <= v[1]) return v;
          f(en + '„' + name + '“ muss [von, bis] sein, Zahlen von ' + lo + ' bis ' + hi + ', von höchstens bis.'); return undefined;
        };
        const prozent = paar(e.prozent, 30, 200, 'prozent'); const rpe = paar(e.rpe, 1, 10, 'rpe');
        if (prozent === undefined || rpe === undefined) return;
        if (prozent && referenz === 'rpe') { f(en + '„prozent“ braucht eine Basis: setze „referenz“ auf ' + (rad ? '"ftp" oder ' : '') + '"cp", oder gib „rpe“ an.'); return; }
        let intervalle = null;
        if (e.intervalle !== undefined && e.intervalle !== null) {
          const iv = e.intervalle;
          if (iv && Number.isInteger(iv.anzahl) && iv.anzahl >= 1 && iv.anzahl <= 30 && istZahl(iv.arbeitMin) && iv.arbeitMin >= 0.5 && iv.arbeitMin <= 60 && istZahl(iv.pauseMin) && iv.pauseMin >= 0 && iv.pauseMin <= 30) intervalle = { anzahl: iv.anzahl, arbeitMin: iv.arbeitMin, pauseMin: iv.pauseMin };
          else { f(en + '„intervalle“ braucht anzahl (1–30), arbeitMin (0,5–60) und pauseMin (0–30).'); return; }
          if (iv.anzahl * (iv.arbeitMin + iv.pauseMin) > e.min) { f(en + 'die Intervalle (' + iv.anzahl + ' × ' + fmt(iv.arbeitMin) + ' + ' + fmt(iv.pauseMin) + ' Min.) dauern länger als die Gesamtdauer von ' + e.min + ' Min.'); return; }
        }
        if (e.hinweis !== undefined && e.hinweis !== null && !(typeof e.hinweis === 'string' && e.hinweis.length <= 200)) { f(en + '„hinweis“ muss ein Text bis 200 Zeichen sein.'); return; }
        tage.add(e.tag);
        einheiten.push({ tag: e.tag, typ: e.typ, min: e.min, ...(prozent ? { prozent } : {}), ...(rpe ? { rpe } : {}), ...(intervalle ? { intervalle } : {}), ...(e.hinweis ? { hinweis: e.hinweis.trim() } : {}) });
      });
      einheiten.sort((a, b) => WOCHENTAGE.indexOf(a.tag) - WOCHENTAGE.indexOf(b.tag));
      wochen.push({ ...(typeof w.name === 'string' && w.name.trim() ? { name: w.name.trim().slice(0, 40) } : {}), typ, einheiten });
    });
    if (fehler.length) return { plan: null, fehler, warnungen };
    wochen.forEach((w, i) => {
      const min = w.einheiten.reduce((a, e) => a + e.min, 0);
      const hart = w.einheiten.filter((e) => e.typ === 'Intervall' || e.typ === 'Test').length;
      if (hart > 3) warnungen.push('Woche ' + (i + 1) + ' hat ' + hart + ' harte Einheiten (Intervall oder Test). Mehr als 2 bis 3 sind selten sinnvoll.');
      if (i > 0 && w.typ !== 'deload' && wochen[i - 1].typ !== 'deload') {
        const vor = wochen[i - 1].einheiten.reduce((a, e) => a + e.min, 0);
        if (vor > 0 && min > vor * 1.3) warnungen.push('Woche ' + (i + 1) + ': ' + min + ' Min. sind über 30 % mehr als die Vorwoche (' + vor + ' Min.). Das ist eine starke Steigerung.');
      }
    });
    return { plan: { ...(x.ziel ? { ziel: x.ziel.trim() } : {}), ...(wk ? { wettkampf: wk } : {}), referenz, start: x.start, wochen }, fehler: [], warnungen };
  }
  /** Wo steht man im Plan? -> { status: 'vor'|'laeuft'|'ende', nr, woche, montag } */
  function planStand(plan, heute, versatz) {
    const idx = Math.floor(tageSeit(montag(heute), montag(plan.start)) / 7) + (versatz || 0);
    if (idx < 0) return { status: 'vor', nr: 0, woche: null, montag: addTage(montag(plan.start), 7 * idx) };
    if (idx >= plan.wochen.length) return { status: 'ende', nr: idx + 1, woche: null, montag: addTage(montag(plan.start), 7 * idx) };
    return { status: 'laeuft', nr: idx + 1, woche: plan.wochen[idx], montag: addTage(montag(plan.start), 7 * idx) };
  }
  /** Referenzwert für die Umrechnung: { art: 'ftp'|'cp', wert, modus: 'watt'|'tempo' } oder null (kein Testwert oder Basis RPE) */
  function planReferenz(rows, id, heute, plan) {
    if (plan.referenz === 'ftp') { const f = ftpAktuell(rows, heute); return f ? { art: 'ftp', wert: f.wert, modus: 'watt' } : null; }
    if (plan.referenz === 'cp') { const c = kritischeLeistung(rows, id, heute); return c.cp ? { art: 'cp', wert: c.cp, modus: c.modus } : null; }
    return null;
  }
  /** Eine Einheit als Text, Prozentwerte in Watt oder Pace umgerechnet */
  function planEinheitKern(id, e, ref) {
    if (e.prozent && ref) {
      const [v, b] = e.prozent;
      return ref.modus === 'watt' ? Math.round(ref.wert * v / 100) + '–' + Math.round(ref.wert * b / 100) + ' W'
        : paceAusMs(ref.wert * b / 100) + '–' + paceAusMs(ref.wert * v / 100) + ' min/km';
    }
    if (e.rpe) return 'RPE ' + (e.rpe[0] === e.rpe[1] ? e.rpe[0] : e.rpe[0] + '–' + e.rpe[1]);
    return e.min + ' Min.';
  }
  function planEinheitText(id, e, ref, referenzName) {
    const name = ref ? (ref.art === 'ftp' ? 'FTP' : 'CP') : (referenzName || '');
    let ziel = '';
    if (e.prozent) {
      const [v, b] = e.prozent; const proz = v + '–' + b + ' %';
      if (ref && ref.modus === 'watt') ziel = Math.round(ref.wert * v / 100) + '–' + Math.round(ref.wert * b / 100) + ' W (' + proz + ' ' + name + ')';
      else if (ref) ziel = paceAusMs(ref.wert * b / 100) + '–' + paceAusMs(ref.wert * v / 100) + ' min/km (' + proz + ' kritisches Tempo)';
      else ziel = proz + ' ' + (referenzName || 'der Basis') + ' (noch kein Testwert, trage einen Test ein)';
    }
    if (e.rpe) ziel += (ziel ? ', ' : '') + 'RPE ' + (e.rpe[0] === e.rpe[1] ? e.rpe[0] : e.rpe[0] + '–' + e.rpe[1]);
    const iv = e.intervalle ? e.intervalle.anzahl + ' × ' + fmt(e.intervalle.arbeitMin) + ' Min.' + (e.intervalle.pauseMin ? ' (Pause ' + fmt(e.intervalle.pauseMin) + ' Min.)' : '') : '';
    return e.typ + ' · ' + e.min + ' Min. gesamt' + (iv ? ' · ' + iv : '') + (ziel ? ' · ' + ziel : '');
  }

  const tageSeit = (heute, datum) => Math.round((Date.parse(heute + 'T00:00:00Z') - Date.parse(datum + 'T00:00:00Z')) / 86400000);
  /** Vorschlag für die nächste Einheit (Regeln, kein Plan; die App ändert nichts von selbst). -> { typ, titel, text, grund } */
  function naechsteEinheit(rows, id, heute, opt) {
    const einschr = (opt && opt.einschr) || [];
    const planStd = opt && opt.plan ? planStand(opt.plan, heute) : null;
    const rad = id === 'radfahren';
    const alle = ausdauerEinheiten(rows, id).filter((x) => !x.unplausibel && x.datum <= heute);
    const innerhalb = (x, tage) => tageSeit(heute, x.datum) <= tage;
    const hartes = alle.filter((x) => istHart(x));
    const letzteHart = hartes.length ? hartes[hartes.length - 1] : null;
    const ftp = rad ? ftpAktuell(rows, heute) : null;
    const cp = rad ? null : kritischeLeistung(rows, id, heute);
    const zl = rad ? (ftp ? zonen(id, ftp.wert, 'watt') : []) : (cp && cp.cp ? zonen(id, cp.cp, cp.modus) : []);
    const zone = (name) => zoneText(zl.find((z) => z.name.includes(name)));
    const morgenBein = !!E.beinTag && wochentag(addTage(heute, 1)) === WOCHENTAGE.indexOf(E.beinTag);
    let typ; let grund;
    if (morgenBein) { typ = 'Locker'; grund = 'Morgen ist Beintag: heute nur locker.'; }
    else if (letzteHart && tageSeit(heute, letzteHart.datum) <= 1) { typ = 'Locker'; grund = 'Die letzte harte Einheit war vor ' + (tageSeit(heute, letzteHart.datum) === 0 ? 'ein paar Stunden' : 'einem Tag') + ': heute locker.'; }
    else if (!alle.length) { typ = 'Locker'; grund = 'Noch keine Einheit eingetragen: Starte locker.'; }
    else if (!alle.some((x) => x.typ === 'Test' && innerhalb(x, 56)) && alle.filter((x) => innerhalb(x, 28)).length >= 4) { typ = 'Test'; grund = 'Dein letzter Test ist über 8 Wochen her (oder es gab noch keinen) und du hast in den letzten 4 Wochen regelmäßig trainiert.' + (einschr.length ? ' Dein Profil nennt Einschränkungen (' + einschr.join('; ') + '): Max-Tests nur, wenn du schmerzfrei bist.' : ''); }
    else if (!alle.some((x) => x.typ === 'Intervall' && innerhalb(x, 7)) && alle.filter((x) => innerhalb(x, 14)).length >= 2) { typ = 'Intervall'; grund = 'In den letzten 7 Tagen war kein Intervall, dafür mehrere lockere Einheiten.'; }
    else if (!alle.some((x) => x.typ === 'Lang' && innerhalb(x, 10))) { typ = 'Lang'; grund = 'Länger als 10 Tage keine lange Einheit.'; }
    else { typ = 'Locker'; grund = 'Du hast die Woche schon abwechslungsreich trainiert: Der Großteil (ca. 80 %) soll locker sein.'; }

    const lang = alle.filter((x) => innerhalb(x, 28)).reduce((a, x) => Math.max(a, x.min), 0);
    const dauerLang = lang ? Math.max(rad ? 45 : 30, Math.round(lang * 1.1 / 5) * 5) : (rad ? 60 : 40);
    if (planStd && planStd.status === 'laeuft' && !alle.some((x) => x.datum === heute)) {   // Ein Plan hat Vorrang vor den Regeln
      const e = planStd.woche.einheiten.find((x) => x.tag === WOCHENTAGE[wochentag(heute)]);
      if (e) {
        const ref = planReferenz(rows, id, heute, opt.plan);
        const hart = e.typ === 'Intervall' || e.typ === 'Test';
        return { typ: e.typ, titel: e.typ, plan: true, einheit: e, kern: planEinheitKern(id, e, ref), text: planEinheitText(id, e, ref, opt.plan.referenz === 'ftp' ? 'FTP' : opt.plan.referenz === 'cp' ? 'CP' : '') + (e.hinweis ? '. ' + e.hinweis : '') + (hart && einschr.length ? ' Dein Profil nennt Einschränkungen (' + einschr.join('; ') + '): bei Schmerz sofort abbrechen.' : ''),
          grund: 'Heute laut deinem Plan (Woche ' + planStd.nr + ' von ' + opt.plan.wochen.length + (planStd.woche.typ !== 'aufbau' ? ', ' + planStd.woche.typ : '') + ').' + (hart && morgenBein ? ' Achtung: Morgen ist Beintag, verschiebe die harte Einheit, wenn die Beine schwer sind.' : '') };
      }
    }
    if (planStd && planStd.status === 'laeuft' && !alle.some((x) => x.datum === heute)) {   // Plan läuft, aber heute steht nichts drin: Ruhetag zeigen, nicht den Regel-Vorschlag
      const sp = SPORTARTEN[id];
      let naechste = null;
      for (let k = 1; k <= 14 && !naechste; k++) {
        const d = addTage(heute, k); const st = planStand(opt.plan, d);
        const e = st.status === 'laeuft' ? st.woche.einheiten.find((x) => x.tag === WOCHENTAGE[wochentag(d)]) : null;
        if (e) naechste = { d, e };
      }
      const ref = naechste ? planReferenz(rows, id, heute, opt.plan) : null;
      return { typ: 'Ruhe', titel: 'Kein ' + sp.name, ruhe: true, plan: true, einheit: null, kern: 'Ruhetag',
        text: naechste ? 'Nächste Einheit: ' + WOCHENTAGE[wochentag(naechste.d)] + ' ' + naechste.d.slice(8, 10) + '.' + naechste.d.slice(5, 7) + '. · ' + planEinheitText(id, naechste.e, ref, opt.plan.referenz === 'ftp' ? 'FTP' : opt.plan.referenz === 'cp' ? 'CP' : '') : 'In den nächsten 14 Tagen steht keine Einheit im Plan.',
        grund: 'Laut deinem Plan (Woche ' + planStd.nr + ' von ' + opt.plan.wochen.length + ') ist heute keine Einheit. Erholung gehört zum Training.' };
    }
    let titel; let text; let kern;
    if (typ === 'Locker') {
      titel = 'Locker';
      kern = zone(rad ? 'Z2' : 'Locker') || (rad ? '40–90 Min.' : '30–50 Min.');
      text = (rad ? '40–90 Min.' : '30–50 Min.') + ' in Zone 2' + (rad ? '' : ' (Gespräch bleibt möglich)') + ', RPE 3–5' + (zone(rad ? 'Z2' : 'Locker') ? ' · ' + zone(rad ? 'Z2' : 'Locker') : '') + '.';
    } else if (typ === 'Intervall') {
      titel = 'Intervall';
      kern = zone(rad ? 'Z4' : 'Intervall') || (rad ? '4 × 8 Min.' : '5 × 3 Min.');
      text = rad ? '10 Min. einrollen, 4 × 8 Min. ' + (zone('Z4') ? 'bei ' + zone('Z4') + ' (Z4)' : 'zügig (RPE 7)') + ', je 4 Min. locker, 10 Min. ausrollen.'
        : '10 Min. einlaufen, 5 × 3 Min. ' + (zone('Intervall') ? 'bei ' + zone('Intervall') : 'zügig (RPE 8)') + ', je 2 Min. Trab, 10 Min. auslaufen. Bei Schmerz abbrechen.';
    } else if (typ === 'Lang') {
      titel = 'Lang';
      kern = dauerLang + ' Min.';
      text = 'Etwa ' + dauerLang + ' Min. locker' + (zone(rad ? 'Z2' : 'Locker') ? ' (' + zone(rad ? 'Z2' : 'Locker') + ')' : '') + ', höchstens 10 % länger als deine längste Einheit der letzten 4 Wochen.';
    } else {
      titel = 'Test';
      kern = rad ? '20 Min. max.' : '3–12 Min. max.';
      text = rad ? '20-Minuten-Test: 15 Min. einrollen, 5 Min. zügig, kurz locker, dann 20 Min. so gleichmäßig hart wie möglich. Typ „Test“, 20 Min. und die Durchschnitts-Watt eintragen.'
        : 'Drei maximale Läufe an verschiedenen Tagen, z. B. 3, 7 und 12 Minuten (nach lockerem Tag, nicht vor dem Beintag). Typ „Test“, Strecke und Dauer eintragen, mit Leistungsmesser auch die Watt.';
    }
    return { typ, titel, text, kern, grund };
  }

  /** Umfang der letzten n Wochen (älteste zuerst): [{ datum (Montag), km, min, n }] */
  function wochenReihe(rows, id, heute, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) { const mo = addTage(montag(heute), -7 * i); out.push(Object.assign({ datum: mo }, wochenUmfang(rows, id, mo))); }
    return out;
  }
  /** Bestwerte: längste Strecke, längste Dauer, größte Woche (km), bestes Tempo (ab 15 Min.) */
  function bestleistungen(rows, id) {
    const e = ausdauerEinheiten(rows, id).filter((x) => !x.unplausibel);
    if (!e.length) return null;
    const lang = e.reduce((a, x) => (x.km > a.km ? x : a), e[0]);
    const dauer = e.reduce((a, x) => (x.min > a.min ? x : a), e[0]);
    const schnell = e.filter((x) => x.min >= 15 && x.kmh !== null).reduce((a, x) => (!a || x.kmh > a.kmh ? x : a), null);
    const wochen = {}; e.forEach((x) => { const m = montag(x.datum); wochen[m] = (wochen[m] || 0) + x.km; });
    const wMax = Object.entries(wochen).reduce((a, w) => (!a || w[1] > a[1] ? w : a), null);
    return { laengste: lang, dauer, schnellste: schnell, woche: wMax ? { datum: wMax[0], km: Math.round(wMax[1] * 10) / 10 } : null };
  }

  const EFFIZIENZ_MIN_DAUER = 10;
  /** Effizienz je Einheit mit Puls: Watt ÷ Puls (Basis „watt“) oder km/h ÷ Puls × 100 (Basis „kmh“). Höher heißt besser (mehr Leistung je Herzschlag).
      Nur gleichmäßige Einheiten: keine Intervalle, mindestens 10 Minuten, nichts Unmögliches. -> [{ datum, wert, info }] */
  function effizienzPunkte(rows, id, basis) {
    const kmh = basis === 'kmh';
    return ausdauerEinheiten(rows, id)
      .filter((x) => !x.unplausibel && x.typ !== 'Intervall' && x.min >= EFFIZIENZ_MIN_DAUER && x.puls > 0 && (kmh ? x.kmh !== null : x.watt > 0))
      .map((x) => ({ datum: x.datum, wert: kmh ? Math.round(x.kmh / x.puls * 1000) / 10 : Math.round(x.watt / x.puls * 100) / 100,
        info: ['Puls ' + x.puls + ' · ' + (kmh ? fmt(Math.round(x.kmh * 10) / 10) + ' km/h' : fmt(x.watt) + ' W'), x.min + ' Min.' + (x.typ ? ' · ' + x.typ : '') + (x.rpe ? ' · RPE ' + fmt(x.rpe) : '')] }));
  }
  /** Einheit und Hinweistext der Effizienz-Kurve je Basis */
  const EFFIZIENZ_GRENZEN = 'Nur gleichmäßige Einheiten ab 10 Minuten, keine Intervalle. Hitze, Schlaf, Koffein und Müdigkeit verschieben den Puls um 5 bis 10 Schläge: Einzelne Punkte beweisen nichts, achte auf den Trend über mehrere Wochen und vergleiche ähnliche Einheiten.';
  function effizienzText(basis) {
    return basis === 'kmh'
      ? { einheit: 'km/h je 100 Puls', hinweis: 'Wert = Tempo (km/h) geteilt durch Durchschnittspuls, mal 100. Höher heißt: mehr Tempo je Herzschlag, der Trainingseffekt. ' + EFFIZIENZ_GRENZEN }
      : { einheit: 'W je Puls', hinweis: 'Wert = Durchschnitts-Watt geteilt durch Durchschnittspuls. Höher heißt: mehr Leistung je Herzschlag, der Trainingseffekt. ' + EFFIZIENZ_GRENZEN };
  }

  /** Kurven für den Verlauf: pro Sportart Wochenkilometer, Tempo (km/h) und FTP bzw. kritisches Tempo. Höher heißt immer besser.
      -> [{ name: 'Laufen · Wochenkilometer', id, einheit, punkte: [{ datum, wert, info }], hinweis }] (nur Kurven mit Werten) */
  function ausdauerKurven(rows, id) {
    const sp = SPORTARTEN[id]; const rad = id === 'radfahren';
    const e = ausdauerEinheiten(rows, id).filter((x) => !x.unplausibel);
    const out = [];
    const wochen = {};
    e.forEach((x) => { const m = montag(x.datum); const w = wochen[m] || (wochen[m] = { km: 0, min: 0, n: 0 }); w.km += x.km; w.min += x.min; w.n += 1; });
    const wp = Object.keys(wochen).sort().map((m) => ({ datum: m, wert: Math.round(wochen[m].km * 10) / 10, info: [wochen[m].min + ' Min. · ' + wochen[m].n + (wochen[m].n === 1 ? ' Einheit' : ' Einheiten')] }));
    if (wp.length) out.push({ name: sp.name + ' · Wochenkilometer', id, einheit: 'km', punkte: wp, hinweis: 'Wert = Kilometer pro Kalenderwoche (Datum = Montag). Steigere den Umfang langsam, etwa 10 % pro Woche.' });
    const tp = e.filter((x) => x.kmh !== null).map((x) => ({ datum: x.datum, wert: Math.round(x.kmh * 10) / 10, info: [fmt(x.km) + ' km in ' + x.min + ' Min.', paceText(id, x.km, x.min) + (x.rpe ? ' · RPE ' + fmt(x.rpe) : '')] }));
    if (tp.length) out.push({ name: sp.name + ' · Tempo', id, einheit: 'km/h', punkte: tp, hinweis: 'Wert = Durchschnittstempo je Einheit. Höher heißt schneller, vergleiche nur ähnliche Strecken und gleiche Anstrengung.' });
    const basis = E.pulsBasis[id] === 'kmh' ? 'kmh' : 'watt'; const ep = effizienzPunkte(rows, id, basis);
    if (ep.length) { const t = effizienzText(basis); out.push({ name: sp.name + ' · Effizienz', id, einheit: t.einheit, punkte: ep, hinweis: t.hinweis }); }
    if (rad) {
      const fv = ftpVerlauf(rows).map((x) => ({ datum: x.datum, wert: x.wert, info: ['20-Min-Test: ' + fmt(x.watt20) + ' W'] }));
      if (fv.length) out.push({ name: 'Radfahren · FTP', id, einheit: 'W', punkte: fv, hinweis: 'Wert = FTP (95 % der Durchschnitts-Watt im 20-Minuten-Test). Nur mit neuen Tests ändert sie sich.' });
    } else {
      const cv = cpVerlauf(rows, id); const watt = cv.length > 0 && kritischeLeistung(rows, id, cv[cv.length - 1].datum).modus === 'watt';
      if (cv.length) out.push({ name: watt ? 'Laufen · Critical Power' : 'Laufen · Kritisches Tempo', id, einheit: watt ? 'W' : 'km/h', punkte: cv.map((x) => ({ datum: x.datum, wert: x.wert, info: [] })), hinweis: watt ? 'Wert = Critical Power aus den Maximal-Tests der letzten 120 Tage.' : 'Wert = kritisches Tempo aus den Maximal-Tests der letzten 120 Tage (ohne Watt, aus Strecke und Dauer).' });
    }
    return out;
  }

  const ZUSCHLAG_MAX = 1500;
  /** Grober Zusatzbedarf pro Tag aus den letzten 7 Tagen (Laufen ≈ 1 kcal je kg und km, Radfahren ≈ 0,1 kcal je kg und Minute). Schätzwert. */
  function ausdauerZuschlag(rows, heute, gewicht) {
    if (!(gewicht > 0)) return 0;
    const von = addTage(heute, -6);
    const sum = (id, f) => (E.module[id] ? ausdauerEinheiten(rows, id).filter((x) => !x.unplausibel && x.datum >= von && x.datum <= heute).reduce((a, x) => a + f(x), 0) : 0);
    const woche = sum('laufen', (x) => x.km * gewicht * 1.0) + sum('radfahren', (x) => x.min * gewicht * 0.1);
    return Math.min(ZUSCHLAG_MAX, runden50(woche / 7));   // Deckel: selbst sehr viel Training bringt nicht mehr als ca. 1500 kcal im Schnitt
  }

  // ---------- Prüfregeln für Eingaben ----------
  // Gemischt: Unmögliches wird abgelehnt ({ fehler }), Ungewöhnliches nur gemeldet ({ warnung }, die App fragt nach).
  // Alle Funktionen geben { fehler?, warnung? } zurück; ein leeres Objekt heißt „in Ordnung“.
  const EINHEIT = { 'Körpergewicht': 'kg', 'Taille': 'cm', 'Hals': 'cm', 'Hüfte': 'cm', 'Sprunghöhe': 'cm' };

  /** Liest eine Zahl aus einem Textfeld. -> { leer: true } | { fehler } | { wert }
      Erlaubt: 82,5  82.5  -2,5  7.000  2.950,5. Nicht erlaubt: 1e3, 0x10, Infinity, „5 kg“. */
  function leseZahl(text) {
    const t = String(text === null || text === undefined ? '' : text).trim();
    if (t === '') return { leer: true };
    let n = null;
    if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) n = Number(t.replace(/\./g, '').replace(',', '.'));
    else if (/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(t)) n = Number(t.replace(',', '.'));
    if (n === null || !isFinite(n)) return { fehler: '„' + t.slice(0, 20) + '“ ist keine Zahl. Bitte nur die Zahl eingeben (z. B. 82,5 oder 7.000), ohne Einheit.' };
    return { wert: n };
  }

  /** Gewicht einer Übung (bei unterstützten Übungen: angezeigter Wert, Zusatzlast mit Minus). ctx: { unterstuetzt, bisherMax } */
  function pruefeGewicht(wert, ctx) {
    const c = ctx || {};
    const [lo, hi] = c.unterstuetzt ? [-100, 150] : [0, 500];
    if (!isFinite(wert) || wert < lo || wert > hi) return { fehler: 'Das Gewicht muss zwischen ' + fmt(lo) + ' und ' + fmt(hi) + ' kg liegen (eingegeben: ' + fmt(wert) + ').' };
    if (!c.unterstuetzt) {
      if (c.bisherMax > 0 && wert > 1.5 * c.bisherMax) return { warnung: fmt(wert) + ' kg sind deutlich mehr als dein bisheriger Bestwert (' + fmt(c.bisherMax) + ' kg).' };
      if (!(c.bisherMax > 0) && wert > 200) return { warnung: fmt(wert) + ' kg sind sehr viel für den Anfang.' };
    }
    return {};
  }

  /** Wiederholungen eines Satzes. ctx: { wdhMax } */
  function pruefeReps(wert, ctx) {
    if (!isFinite(wert) || !Number.isInteger(wert) || wert < 1 || wert > 500) return { fehler: 'Die Wiederholungen müssen eine ganze Zahl von 1 bis 500 sein (eingegeben: ' + fmt(wert) + ').' };
    if (ctx && ctx.wdhMax > 0 && wert > 2 * ctx.wdhMax) return { warnung: wert + ' Wiederholungen sind mehr als das Doppelte des Ziels (' + ctx.wdhMax + ').' };
    return {};
  }

  /** Körperwert (Einheit steht in EINHEIT). letzter = letzter gespeicherter Wert derselben Art oder null */
  function pruefeKoerperwert(art, wert, letzter) {
    const b = KOERPERWERTE[art];
    if (!b) return { fehler: 'Unbekannter Messwert „' + art + '“.' };
    if (!isFinite(wert) || wert < b[0] || wert > b[1]) return { fehler: art + ' muss zwischen ' + b[0] + ' und ' + b[1] + ' ' + EINHEIT[art] + ' liegen (eingegeben: ' + fmt(wert) + '). Bitte in ' + EINHEIT[art] + ' eingeben' + (EINHEIT[art] === 'cm' ? ', nicht in Metern oder Millimetern.' : '.') };
    if (art === 'Körpergewicht' && letzter > 0 && Math.abs(wert - letzter) > 5) return { warnung: fmt(wert) + ' kg sind ' + fmt(Math.round(Math.abs(wert - letzter) * 10) / 10) + ' kg Unterschied zum letzten Wert (' + fmt(letzter) + ' kg).' };
    return {};
  }

  /** Ausdauer-Einheit: Strecke in km, Dauer in Minuten. id = 'laufen' | 'radfahren' */
  function pruefeAusdauer(id, km, min) {
    if (!isFinite(km) || !isFinite(min)) return { fehler: 'Strecke und Dauer müssen Zahlen sein.' };
    if (min < 1 || min > 1440) return { fehler: 'Die Dauer muss zwischen 1 Minute und 24 Stunden liegen (eingegeben: ' + fmt(min) + ' Min.).' };
    if (km < 0.1) return { fehler: 'Die Strecke muss mindestens 0,1 km sein (eingegeben: ' + fmt(km) + ' km). Bitte in Kilometern angeben, nicht in Metern.' };
    const kmh = tempoKmh(km, min);
    const rad = id === 'radfahren';
    if (rad ? kmh > 80 : (min / km) < 2) return { fehler: fmt(km) + ' km in ' + fmt(min) + ' Min. sind ' + fmt(Math.round(kmh)) + ' km/h, das ist nicht machbar. Stimmt die Einheit (km, nicht Meter)?' };
    if (km > (rad ? 200 : 50)) return { warnung: fmt(km) + ' km sind eine sehr lange Strecke.' };
    if (min > 360) return { warnung: fmt(min) + ' Minuten sind mehr als 6 Stunden.' };
    if (kmh < (rad ? 5 : 4)) return { warnung: 'Mit nur ' + fmt(Math.round(kmh * 10) / 10) + ' km/h ist das sehr langsam (Dauer oder Strecke vertippt?).' };
    return {};
  }

  function pruefeSchritte(wert) {
    if (!isFinite(wert) || !Number.isInteger(wert) || wert < 1000 || wert > 40000) return { fehler: 'Schritte pro Tag müssen eine ganze Zahl von 1000 bis 40000 sein (eingegeben: ' + fmt(wert) + ').' };
    return {};
  }

  /** Datum aus einem Eingabefeld. heute = 'JJJJ-MM-TT' */
  function pruefeDatumEingabe(datum, heute) {
    if (!datum) return { fehler: 'Bitte ein Datum wählen.' };
    if (!istDatum(datum)) return { fehler: 'Das Datum ist ungültig.' };
    const j = Number(datum.slice(0, 4));
    if (j < 2000 || j > 2100) return { fehler: 'Das Jahr muss zwischen 2000 und 2100 liegen (eingegeben: ' + j + ').' };
    if (heute && datum > addTage(heute, 365)) return { warnung: 'Das Datum liegt mehr als ein Jahr in der Zukunft.' };
    return {};
  }

  /** Ist das eine brauchbare Log-Zeile? (echtes Datum, Name, Zahlen endlich, keine Texte statt Zahlen) */
  function zeileGueltig(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
    const zahlOderNull = (x) => x === null || x === undefined || (typeof x === 'number' && isFinite(x));
    return istDatum(r.datum) && typeof r.uebung === 'string' && r.uebung.trim() !== '' && typeof r.satz === 'number' && isFinite(r.satz)
      && typeof r.gewicht === 'number' && isFinite(r.gewicht) && zahlOderNull(r.reps) && zahlOderNull(r.rpe)
      && (!KOERPERWERTE[r.uebung] || (r.gewicht >= KOERPERWERTE[r.uebung][0] && r.gewicht <= KOERPERWERTE[r.uebung][1]))   // Körperwerte außerhalb des Möglichen (Meter, Millimeter, 0) nicht benutzen
      && (r.notiz === undefined || r.notiz === null || typeof r.notiz === 'string');
  }
  /** Trennt Zeilen in brauchbare und unbrauchbare. -> { gut, schlecht } */
  function zeilenTrennen(rows) {
    const gut = []; const schlecht = [];
    (Array.isArray(rows) ? rows : []).forEach((r) => (zeileGueltig(r) ? gut : schlecht).push(r));
    return { gut, schlecht };
  }

  // ---------- CSV (gleiches Format wie log.csv) ----------
  const KOPF = 'Datum,Übung,Satz,Gewicht,Wiederholungen,RPE,Notiz';
  const csvFeld = (v) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);

  function zuCsv(rows) {
    const zahlText = (x) => (typeof x === 'number' && isFinite(x) ? String(x).replace('.', ',') : '');   // nie „null“ oder „Infinity“ in die Datei
    const zeilen = rows.slice().sort((a, b) => (a.datum + a.uebung + String(a.satz).padStart(3, '0')
      < b.datum + b.uebung + String(b.satz).padStart(3, '0') ? -1 : 1)).map((r) => [
      r.datum, r.uebung, r.satz, zahlText(r.gewicht), r.reps ?? '', r.rpe ?? '', r.notiz || '',
    ].map((v) => csvFeld(String(v))).join(','));
    return [KOPF, ...zeilen].join('\n') + '\n';
  }

  /** Zerlegt CSV-Text in Zeilen mit Feldern. Jede Zeile trägt .zeile (Zeilennummer in der Datei, wo sie beginnt).
      Das Ergebnis trägt .offenAb, wenn ein Anführungszeichen nie geschlossen wurde (Zeilennummer, wo es aufging). */
  function csvZeilen(text) {
    const zeilen = []; let z = []; let f = ''; let q = false; let zeile = 1; let start = 1; let offenAb = null;
    const fertig = () => { z.push(f); f = ''; z.zeile = start; zeilen.push(z); z = []; start = zeile; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '\n') zeile++;
      if (q) {
        if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') { q = false; offenAb = null; } else f += c;
      } else if (c === '"') { q = true; offenAb = zeile; }
      else if (c === ',') { z.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') { i++; zeile++; }
        fertig();
      } else f += c;
    }
    if (f !== '' || z.length) fertig();
    const aus = zeilen.filter((r) => r.some((v) => v.trim() !== ''));
    aus.offenAb = offenAb;
    return aus;
  }

  /** CSV-Text -> { rows, fehler[], hinweise[] }. Jede Zeile wird einzeln geprüft; Fehler nennen die Zeilennummer.
      Ungültige Zeilen werden übersprungen und gemeldet, nichts wird still geändert. */
  function ausCsv(text) {
    const rows = []; const fehler = []; const hinweise = [];
    const alle = csvZeilen(String(text).replace(/^﻿/, ''));
    const hatKopf = alle.length > 0 && alle[0][0].trim().toLowerCase() === 'datum';
    if (alle.length && !hatKopf) hinweise.push('Die Datei hat keine Kopfzeile („Datum,Übung,…“). Alle Zeilen wurden als Daten gelesen.');
    if (alle.offenAb) fehler.push('Zeile ' + alle.offenAb + ': Ein Anführungszeichen wird nie geschlossen. Alles danach wurde in dieses Feld gelesen.');
    const gesehen = new Set();
    const ausdauer = {}; SPORT_IDS.forEach((id) => { if (SPORTARTEN[id].typ === 'ausdauer') ausdauer[SPORTARTEN[id].uebung] = id; });
    (hatKopf ? alle.slice(1) : alle).forEach((c) => {
      const n = c.zeile; const f = (t) => fehler.push('Zeile ' + n + ': ' + t);
      if (c.length < 5) { f('zu wenige Spalten (' + c.length + ' von 7). Erwartet: Datum, Übung, Satz, Gewicht, Wiederholungen, RPE, Notiz.'); return; }
      if (c.length > 7) { f('zu viele Spalten (' + c.length + ' statt 7). Ein Dezimalkomma oder ein Komma in der Notiz braucht Anführungszeichen, z. B. "82,5".'); return; }
      const datum = (c[0] || '').trim();
      const dp = pruefeDatumEingabe(datum, null);
      if (dp.fehler) { f('Datum „' + datum.slice(0, 20) + '“ ist ungültig (erwartet JJJJ-MM-TT, echtes Datum, Jahr 2000–2100).'); return; }
      const uebung = (c[1] || '').trim();
      if (!uebung) { f('Die Übung fehlt.'); return; }
      if (uebung.length > 60) { f('Der Name der Übung ist länger als 60 Zeichen.'); return; }
      const satzT = (c[2] || '').trim();
      if (satzT !== '' && !/^\d+$/.test(satzT)) { f('Satz „' + satzT.slice(0, 10) + '“ ist keine ganze Zahl.'); return; }
      const satz = satzT === '' ? 1 : Number(satzT);
      if (satz < 1 || satz > 99) { f('Der Satz muss zwischen 1 und 99 liegen.'); return; }
      const g = leseZahl(c[3]);
      if (g.fehler) { f('Gewicht: ' + g.fehler); return; }
      const gewicht = g.wert === undefined ? 0 : g.wert;
      const repsT = (c[4] || '').trim();
      if (repsT !== '' && !/^\d+$/.test(repsT)) { f('Wiederholungen „' + repsT.slice(0, 10) + '“ sind keine ganze Zahl.'); return; }
      const reps = repsT === '' ? null : Number(repsT);
      const rp = leseZahl(c[5]);
      if (rp.fehler) { f('RPE: ' + rp.fehler); return; }
      if (rp.wert !== undefined && (rp.wert < 1 || rp.wert > 10)) { f('Die RPE muss zwischen 1 und 10 liegen (eingegeben: ' + fmt(rp.wert) + ').'); return; }
      // Wertebereiche je Art der Zeile (wie bei der Eingabe in der App)
      let p = {};
      if (KOERPERWERTE[uebung]) p = pruefeKoerperwert(uebung, gewicht, null);
      else if (ausdauer[uebung]) p = pruefeAusdauer(ausdauer[uebung], gewicht, reps === null ? NaN : reps);
      else if (gewicht < -100 || gewicht > 500) p = { fehler: 'Das Gewicht muss zwischen -100 und 500 kg liegen (eingegeben: ' + fmt(gewicht) + ').' };
      else if (reps !== null && (reps < 1 || reps > 500)) p = { fehler: 'Die Wiederholungen müssen zwischen 1 und 500 liegen (eingegeben: ' + reps + ').' };
      if (p.fehler) { f(p.fehler); return; }
      const key = datum + '|' + uebung + '|' + satz;
      if (gesehen.has(key)) { f('Doppelt: ' + datum + ', ' + uebung + ', Satz ' + satz + ' steht schon weiter oben in der Datei.'); return; }
      gesehen.add(key);
      rows.push({ datum, uebung, satz, gewicht, reps, rpe: rp.wert === undefined ? null : rp.wert, notiz: (c[6] || '').trim() });
    });
    return { rows, fehler, hinweise };
  }

  // ---------- Ernährung (Schätzung, kein Messwert) ----------
  const ZIELE = {
    erhalt: { name: 'Erhalt', faktor: 1.0, protein: 1.8, bereich: [-0.25, 0.25] },
    aufbau: { name: 'Aufbau', faktor: 1.07, protein: 1.8, bereich: [0.1, 0.3] },
    // Abnehmen: 500 kcal pro Tag weniger (ca. 0,45 kg pro Woche), höchstens 20 % vom Erhaltsbedarf (schützt Leichte); Kontrolle meldet erst ab −0,75 %/Woche „zu schnell“
    abnehmen: { name: 'Abnehmen (moderat)', faktor: 1.0, abzug: 500, maxAbzug: 0.2, schnell: -0.75, protein: 2.0, bereich: [-0.75, -0.2] },
  };
  const runden50 = (x) => Math.round(x / 50) * 50;

  function profilOk(p) {
    return !!p && p.gewicht >= 40 && p.gewicht <= 200 && p.groesse >= 100 && p.groesse <= 250 && p.alter >= 14 && p.alter <= 80;
  }

  /** Geschlecht für die Rechnung: m = männlich, w = weiblich (die Formeln kennen nur diese zwei) */
  const GESCHLECHT = { m: 'männlich', w: 'weiblich' };
  const geschlechtOk = (g) => g === 'm' || g === 'w';

  /** Grundumsatz nach Mifflin-St Jeor: Männer + 5, Frauen − 161 (166 kcal Unterschied pro Tag) */
  const grundumsatz = (p) => 10 * p.gewicht + 6.25 * p.groesse - 5 * p.alter + (p.geschlecht === 'w' ? -161 : 5);

  /** Durchschnittlicher Mehrbedarf je Einheit: (MET − 1) × kg × Stunden. MET = Anstrengung gegenüber Ruhe (Richtwerte aus Tabellen,
      kein Messwert): Krafttraining 5, Volleyball-Training 4, Fußball-Training 7, Reiten-Training 4 (Schritt und Trab). Spiele zählen nicht mit.
      Laufen und Radfahren stehen nicht hier: Sie werden aus dem Log berechnet (ausdauerZuschlag). */
  const TRAININGSLAST = {
    kraft: { met: 5, stunden: 1, tage: 'kraftTage' },
    volleyball: { met: 4, stunden: 1.5, tage: 'volleyTage' },
    fussball: { met: 7, stunden: 1.5, tage: 'fussballTage' },
    reiten: { met: 4, stunden: 1.5, tage: 'reitTage' },
  };

  /** Durchschnittlicher Mehrbedarf pro Tag (kcal) aus den eingeschalteten Sportarten und ihren Trainingstagen */
  function trainingsZuschlag(gewicht) {
    if (!(gewicht > 0)) return 0;
    const woche = Object.keys(TRAININGSLAST).filter((id) => E.module[id]).reduce((a, id) => {
      const t = TRAININGSLAST[id];
      return a + (t.met - 1) * gewicht * t.stunden * (E[t.tage] || []).length;
    }, 0);
    return woche / 7;
  }

  /** Erhaltsbedarf: Grundumsatz × Alltagsfaktor (nach Schritten) + durchschnittlicher Trainingsbedarf pro Tag (eingeschaltete Sportarten) */
  function erhaltsbedarf(p) {
    const schritte = p.schritte || 7000;
    const pal = schritte < 6000 ? 1.3 : schritte < 9000 ? 1.35 : 1.45;
    return runden50(grundumsatz(p) * pal + trainingsZuschlag(p.gewicht));
  }

  /** Neutrale Tipps, solange das Profil keine eigenen mitbringt */
  const STANDARD_TIPPS = [
    'Pro Mahlzeit 30–50 g Protein: Eier, Skyr, Quark, Hähnchen, Pute, Thunfisch, Lachs, Rind, Linsen, Tofu.',
    'Vor dem Training einen leichten Snack mit Kohlenhydraten (Banane, Brot, Skyr mit Haferflocken), nach dem Training eine richtige Mahlzeit mit Kohlenhydraten und Protein.',
    'Kalorien nur nach 2 Wochen Gewichtsverlauf anpassen, um ca. 150–200 kcal. Nie nach einem einzelnen Tag.',
  ];

  /** Standard-Mahlzeiten ohne feste Uhrzeiten. Anteile je Nährstoff (p = Protein, k = Kohlenhydrate, f = Fett) */
  const STANDARD_MAHLZEITEN = [
    { name: 'Frühstück', zeit: 'morgens', pA: 0.25, kA: 0.25, fA: 0.30,
      beispiel: 'Haferflocken mit Skyr oder Quark, Banane und Nüssen – oder Vollkornbrot mit Eiern und Käse plus Obst' },
    { name: 'Mittagessen', zeit: 'mittags', pA: 0.30, kA: 0.25, fA: 0.30,
      beispiel: 'Reis oder Kartoffeln, Hähnchen, Pute oder Rind, viel Gemüse, 1 EL Olivenöl' },
    { name: 'Snack vor dem Training', zeit: '60–90 Min. vorher', pA: 0.15, kA: 0.20, fA: 0.10,
      beispiel: 'Skyr oder Quark mit Obst und Haferflocken – oder Brot mit Putenbrust und eine Banane (leicht verdaulich)' },
    { name: 'Mahlzeit nach dem Training', zeit: 'innerhalb von 2 Stunden danach', pA: 0.30, kA: 0.30, fA: 0.30,
      beispiel: 'Nudeln oder Reis mit Fisch, Hack oder Tofu und Gemüse; dazu gern Milch oder Quark' },
  ];

  /** Mahlzeiten aus dem Profil ({name, zeit, beispiel, anteil?}) in dieselbe Form bringen.
      Ohne Anteile wird gleichmäßig verteilt; mit Anteilen (Prozent) gilt der Anteil für alle Nährstoffe. */
  function mahlzeitenVorlage(liste) {
    if (!Array.isArray(liste) || !liste.length) return STANDARD_MAHLZEITEN;
    const hat = liste.every((m) => typeof m.anteil === 'number' && m.anteil > 0);
    const summe = hat ? liste.reduce((a, m) => a + m.anteil, 0) : 0;
    return liste.map((m) => { const a = hat ? m.anteil / summe : 1 / liste.length; return { name: m.name, zeit: m.zeit, beispiel: m.beispiel, pA: a, kA: a, fA: a }; });
  }

  /** Getränke: ca. 30 ml je kg und Tag (das Wasser aus dem Essen kommt dazu).
      p: {geschlecht, gewicht, groesse, alter, schritte}, ziel: erhalt | aufbau | abnehmen, mahlzeiten: optionale Liste aus dem Profil */
  function ernaehrung(p, ziel, zuschlag, mahlzeiten) {
    if (!profilOk(p) || !geschlechtOk(p.geschlecht)) return null;   // ohne Geschlecht keine Zahlen statt Zahlen mit der falschen Formel
    const z = ZIELE[ziel] || ZIELE.erhalt;
    const erhalt = erhaltsbedarf(p);
    const abzug = z.abzug ? Math.min(z.abzug, erhalt * (z.maxAbzug || 1)) : 0;
    const kcal = runden50(erhalt * z.faktor - abzug + (zuschlag || 0));
    const zielAnpassung = kcal - erhalt - (zuschlag || 0);   // Rest nach dem Runden: Erhalt + zielAnpassung + Zuschlag ergibt genau kcal
    const protein = Math.round(p.gewicht * z.protein);
    const fett = Math.round(p.gewicht * 0.9);
    const kh = Math.max(0, Math.round((kcal - protein * 4 - fett * 9) / 4));
    const verteilung = mahlzeitenVorlage(mahlzeiten).map((m) => {
      const pr = Math.round(protein * m.pA); const kk = Math.round(kh * m.kA); const ff = Math.round(fett * m.fA);
      return { name: m.name, zeit: m.zeit, protein: pr, kh: kk, fett: ff, kcal: Math.round(pr * 4 + kk * 4 + ff * 9), beispiel: m.beispiel };
    });
    return {
      ziel: z.name, grundumsatz: Math.round(grundumsatz(p)), erhalt, zielAnpassung, zuschlag: zuschlag || 0, kcal, protein, fett, kh,
      ballaststoffe: Math.round(kcal / 1000 * 14), wasserL: Math.round(p.gewicht * 0.03 * 2) / 2, mahlzeiten: verteilung,
    };
  }

  /** Körperfett nach US-Navy-Formel (cm). Männer: Taille und Hals; Frauen: Taille, Hüfte und Hals (hueft). Grobe Schätzung, ca. ±3–4 %-Punkte. */
  function koerperfettNavy(taille, hals, groesse, geschlecht, hueft) {
    const frau = geschlecht === 'w';
    if (frau && !(hueft > 0)) return null;
    const umfang = frau ? taille + hueft - hals : taille - hals;
    if (!(taille > hals && hals > 0 && groesse > 0 && umfang > 0)) return null;
    const bf = frau
      ? 495 / (1.29579 - 0.35004 * Math.log10(umfang) + 0.22100 * Math.log10(groesse)) - 450
      : 495 / (1.0324 - 0.19077 * Math.log10(umfang) + 0.15456 * Math.log10(groesse)) - 450;
    if (!(bf >= 2 && bf <= 60)) return null;   // außerhalb des Messbereichs der Formel: lieber nichts anzeigen als Unsinn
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
    const schnell = z.schnell !== undefined ? z.schnell : -0.5;
    if (rate < -0.5 && ziel !== 'abnehmen') return { rate, deltaKcal: 200, text: 'Gewicht fällt zu schnell (' + fmt(rate) + ' %/Woche): ca. 200 kcal mehr essen.' };
    if (rate < schnell) return { rate, deltaKcal: 200, text: 'Du nimmst schneller ab als ' + fmt(-schnell) + ' %/Woche (' + fmt(rate) + ' %): ca. 200 kcal mehr, sonst leiden Kraft und Sprung.' };
    if (rate < lo) return { rate, deltaKcal: 150, text: 'Trend ' + fmt(rate) + ' %/Woche liegt unter dem Ziel (' + fmt(lo) + ' bis ' + fmt(hi) + '): ca. 150 kcal mehr.' };
    if (rate > hi) return { rate, deltaKcal: -150, text: 'Trend ' + fmt(rate) + ' %/Woche liegt über dem Ziel (' + fmt(lo) + ' bis ' + fmt(hi) + '): ca. 150 kcal weniger.' };
    return { rate, deltaKcal: 0, text: 'Trend ' + fmt(rate) + ' %/Woche passt zum Ziel. Kalorien so lassen.' };
  }

  // Haptik: Vibrationsmuster in Millisekunden je Art (kurz = Bestätigung, doppelt = Löschen)
  const HAPTIK = { leicht: [8], ok: [14], doppelt: [14, 60, 14] };
  function haptikMuster(art) { return (HAPTIK[art] || HAPTIK.leicht).slice(); }

  return {
    haptikMuster,
    ZIELE, GESCHLECHT, geschlechtOk, STANDARD_TIPPS, trainingsZuschlag, profilOk, grundumsatz, erhaltsbedarf, ernaehrung, koerperfettNavy, kalorienAnpassung,
    WOCHENTAGE, WOCHENTYPEN, standardEinstellungen, einstellungenBereinigen, setzeEinstellungen, einstellungen, kraftTageIdx, volleyTageIdx, mannschaftTageIdx, ausdauerTageIdx, reiterIds, SPORTARTEN, SPORT_IDS, spielWort, SAMMEL_AB, tempoKmh, paceText, EINHEITSTYPEN, ausdauerPlanPruefen, planAbstimmung, wettkampfInfo, zeitInSekunden, ausdauerKurven, planStand, planReferenz, planEinheitText, planPromptAusdauer, notizLesen, notizBauen, spielNotizLesen, spielNotizBauen, spielplanAendern, spielplanEntfernen, intervallText, intervallSumme, paceVonSek, lesePace, pruefeIntervalle, pruefeWatt, pruefePuls, effizienzPunkte, effizienzText, ftpVerlauf, ftpAktuell, kritischeLeistung, cpVerlauf, zonen, naechsteEinheit, wochenReihe, bestleistungen, ausdauerEinheiten, wochenUmfang, ausdauerVorBeintag, ausdauerZuschlag, offeneTrainings, trainingErsatz, TRAINING_STANDARD_MIN, TRAINING_RUECKBLICK, ALTERNATIVEN, PRO_SEITE, HOEHE, hatHoehe, letzteHoehe,
    addTage, montag, wochentag, heuteIso, fmt, wiegenHinweis,
    zeileGueltig, zeilenTrennen, leseZahl, pruefeGewicht, pruefeReps, pruefeKoerperwert, pruefeAusdauer, pruefeSchritte, pruefeDatumEingabe, istDatum, ZUSCHLAG_MAX,
    wochenplan, wochentyp, schmerz, repsText, gewichtText, anzeigeWert, speicherWert, planPruefen, planAenderungen, planAlsText, planVorlage, planPromptNeu, planPromptStart, profilPruefen, profilAlsText, KOERPERWERTE, beurteile, empfehlung, verlaufFuer, zuCsv, ausCsv,
    VOLLEYBALL_ARTEN, monatsTage, monatVerschieben, zeitraumPunkte, wochenPunkte, segmente, tagesstatus, tagesSportarten, koerpergewichtAm, trainingswerte, messwerte, wochenreview, letzteDatenwoche,
  };
});
