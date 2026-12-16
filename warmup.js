/* Warm-up und Kräftigung vor dem Training: ohne Geräte, höchstens ein Mini-Band (jede Übung hat eine Variante ohne Band).
   Aufbau immer gleich: Puls hoch, mobilisieren, aktivieren, sportartspezifisch. Vor dem Training nur kurz und aktiv dehnen,
   lange Dehnungen (ab ca. 30 Sek.) macht man danach. Dosierungen sind Richtwerte, Tiefe und Tempo nur so weit, wie es schmerzfrei bleibt.
   Phasen mit minuten: 0 zählen nicht zur Gesamtzeit; ihre Zeit steht in „zeit“. */

/* Volleyball (Di / Fr / Spieltag), ca. 13 Minuten */
window.WARMUP_PHASEN = [
  {
    name: 'Puls hoch', minuten: 2,
    uebungen: [
      { name: 'Traben, Seitschritte, Armkreisen', dosis: '2 Min., danach 20 Sek. Skippings', hinweis: 'Locker traben, zwischendurch seitlich schlurfen und die Arme kreisen. Du kannst dich noch unterhalten. Der Puls steigt langsam, die Gelenke werden warm.' },
    ],
  },
  {
    name: 'Mobilisieren', minuten: 4,
    uebungen: [
      { name: 'Ausfallschritt mit Ellbogen zum Boden und Rotation', dosis: '5 pro Seite', hinweis: 'Großer Schritt nach vorn, Ellbogen Richtung Boden, dann den Oberkörper aufdrehen. Nur so tief, wie es schmerzfrei geht.' },
      { name: 'Knie-zur-Wand', dosis: '8 pro Seite', hinweis: 'Fuß ca. eine Handbreit von der Wand. Knie über die Zehen zur Wand schieben, die Ferse bleibt am Boden. Das macht das Sprunggelenk beweglich. Ohne Wand: Fuß vor, Knie über die Zehen nach vorn schieben, die Ferse bleibt am Boden.' },
      { name: 'Hüftbeuger kniend dehnen', dosis: '2 × 20 Sek. pro Seite', hinweis: 'Ein Knie am Boden, Becken nach vorn schieben, Gesäß anspannen. Kein Hohlkreuz. Das ist die einzige längere Dehnung im Programm.' },
      { name: 'Brustwirbelsäule drehen', dosis: '8 pro Seite', hinweis: 'Vierfüßlerstand, eine Hand hinter dem Kopf, den Ellbogen nach oben aufdrehen. Wichtig für Schlag- und Blockbewegung.' },
      { name: 'Beinpendeln', dosis: '10 pro Seite, vor und zurück', hinweis: 'An einer Wand, einem Netzpfosten, Tor oder Partner abstützen, das Bein locker schwingen lassen. Schwung langsam steigern.' },
    ],
  },
  {
    name: 'Kräftigung: Rumpf', minuten: 1,
    uebungen: [
      { name: 'Dead Bug', dosis: '8 pro Seite', hinweis: 'Auf dem Rücken, Arme und Knie in der Luft. Gegenüberliegenden Arm und Bein langsam strecken, der untere Rücken bleibt am Boden. Das schützt vor dem Hohlkreuz beim Schlag und Block.' },
      { name: 'Seitstütz', dosis: '20 Sek. pro Seite', hinweis: 'Auf dem Unterarm, Körper in einer Linie, Hüfte oben halten.' },
    ],
  },
  {
    name: 'Kräftigung: Knie und Beine', minuten: 2,
    uebungen: [
      { name: 'Einbeinige Hüftbrücke', dosis: '8 pro Seite', hinweis: 'Becken hochdrücken, bis Schulter, Hüfte und Knie eine Linie bilden. Gesäß anspannen, nicht ins Hohlkreuz gehen.' },
      { name: 'Langsamer Ausfallschritt', dosis: '6 pro Seite, 3 Sek. nach unten', hinweis: 'Weiter Schritt nach vorn, das hintere Knie langsam Richtung Boden, dann hochdrücken. Das vordere Knie bleibt über dem Fuß, der Oberkörper aufrecht. Nur so tief, wie es schmerzfrei geht (Knie).' },
      { name: 'Einbeiniges Wadenheben', dosis: '12 pro Seite', hinweis: 'Langsam hoch, oben kurz halten, kontrolliert runter. Zur Not an einem Partner oder Netzpfosten festhalten.' },
    ],
  },
  {
    name: 'Kräftigung: Oberkörper und Rücken', minuten: 2,
    uebungen: [
      { name: 'Liegestütz-Plus', dosis: '8', hinweis: 'Liegestützposition, die Arme bleiben gestreckt. Schulterblätter erst zusammen, dann oben noch weiter auseinanderschieben. Stabilisiert die Schulter.' },
      { name: 'Y-T-W in Bauchlage', dosis: '6 pro Buchstabe', hinweis: 'Auf dem Bauch (auf Jacke oder Matte), Stirn knapp über dem Boden. Die Arme als Y, T und W anheben, Daumen zeigen nach oben, oben 1–2 Sek. halten. Das kräftigt Rücken und Schulterblätter und ersetzt Reverse Fly und Außenrotation im Studio auf dem Feld.' },
    ],
  },
  {
    name: 'Sprünge', minuten: 2,
    uebungen: [
      { name: 'Pogo-Hüpfer', dosis: '2 × 10', hinweis: 'Kurze, schnelle Sprünge nur aus dem Sprunggelenk, Knie fast gestreckt. Leicht und federnd.' },
      { name: 'Squat Jumps (halbe Kraft)', dosis: '5', hinweis: 'Nur ca. halbe Anstrengung. Weich landen: Knie leicht gebeugt, Knie über den Füßen. Zwischen den Sprüngen kurz stehen bleiben.' },
      { name: 'Block-Sprünge', dosis: '5', hinweis: 'Arme in Blockposition, senkrecht hoch, weich landen. Nicht ins Netz springen.' },
      { name: 'Landung halten', dosis: '3 pro Seite', hinweis: 'Von einem kleinen Sprung auf einem Bein landen, abfedern und 2 Sek. stehen bleiben. Knie über dem Fuß.' },
    ],
  },
];

/* Fußball (Training / Spieltag), ca. 14 Minuten */
window.WARMUP_FUSSBALL = [
  {
    name: 'Puls hoch', minuten: 3,
    uebungen: [
      { name: 'Traben, Skippings, Anfersen, Seitgalopp', dosis: 'je 20 Sek., 2 Runden', hinweis: 'Kurze, schnelle Schritte auf dem Vorfuß, Oberkörper aufrecht. Leicht und locker, nicht aus der Kraft.' },
    ],
  },
  {
    name: 'Mobilisieren', minuten: 3,
    uebungen: [
      { name: 'Beinpendeln', dosis: '10 pro Seite, vor/zurück und seitlich', hinweis: 'An einer Wand, einem Netzpfosten, Tor oder Partner abstützen, das Bein locker schwingen lassen. Schwung langsam steigern.' },
      { name: 'Ausfallschritt mit Drehung', dosis: '6 pro Seite', hinweis: 'Großer Schritt nach vorn, Oberkörper zur Seite des vorderen Beins drehen. Das Becken bleibt gerade.' },
      { name: 'Seitlicher Ausfallschritt', dosis: '6 pro Seite', hinweis: 'Weiter Schritt zur Seite, das Standbein bleibt gestreckt, das Knie folgt den Zehen. Nur so tief, wie es schmerzfrei geht.' },
      { name: 'Hüftbeuger kniend dehnen', dosis: '20 Sek. pro Seite', hinweis: 'Ein Knie am Boden, Becken nach vorn schieben, Gesäß anspannen. Kein Hohlkreuz.' },
    ],
  },
  {
    name: 'Kräftigen', minuten: 5,
    uebungen: [
      { name: 'Dead Bug', dosis: '8 pro Seite', hinweis: 'Auf dem Rücken, Arme und Knie in der Luft. Gegenüberliegenden Arm und Bein langsam strecken, der untere Rücken bleibt am Boden.' },
      { name: 'Hamstring-Brücke', dosis: '10', hinweis: 'Auf dem Rücken, Fersen am Boden, Knie gebeugt. Gesäß heben, langsam ablassen. Schützt die hintere Oberschenkelmuskulatur beim Sprint.' },
      { name: 'Einbeinige Hüftbrücke', dosis: '8 pro Seite', hinweis: 'Becken hochdrücken, bis Schulter, Hüfte und Knie eine Linie bilden. Gesäß anspannen, nicht ins Hohlkreuz gehen.' },
      { name: 'Seitstütz mit Beinheben', dosis: '8 pro Seite', hinweis: 'Seitstütz auf dem Unterarm, das obere Bein anheben und senken. Kräftigt die Adduktoren, die bei Fußballern oft Probleme machen.' },
      { name: 'Mini-Band-Seitschritte', dosis: '10 pro Seite', hinweis: 'Band über den Knien, leicht in die Hocke, Knie bleiben über den Füßen. Ohne Band: Seitschritte in der Hocke.' },
      { name: 'Einbeiniges Wadenheben', dosis: '12', hinweis: 'Langsam hoch, kurz oben halten, langsam ab.' },
      { name: 'Y-T-W in Bauchlage', dosis: '6 pro Buchstabe', hinweis: 'Auf dem Bauch (auf Jacke oder Matte), Stirn knapp über dem Boden. Die Arme als Y, T und W anheben, Daumen zeigen nach oben, oben 1–2 Sek. halten. Kräftigt Rücken und Schulterblätter.' },
    ],
  },
  {
    name: 'Schnelligkeit', minuten: 3,
    uebungen: [
      { name: 'Steigerungsläufe', dosis: '3 × 20 m', hinweis: 'Von locker bis ca. 80 % steigern, locker auslaufen. Keine Maximalsprints, bevor der Körper warm ist.' },
      { name: 'Kurze Antritte', dosis: '2 × 10 m mit ca. 80 %', hinweis: 'Aus dem Stand oder dem Traben antreten, nach 10 m locker auslaufen.' },
      { name: 'Richtungswechsel', dosis: '4 pro Seite', hinweis: 'Kurz abbremsen, Knie über dem Fuß, Oberkörper leicht vor. Kontrolliert landen, kein Wegknicken nach innen.' },
    ],
  },
];

/* Laufen, ca. 9 Minuten */
window.WARMUP_LAUFEN = [
  {
    name: 'Puls hoch', minuten: 3,
    uebungen: [
      { name: 'Zügig gehen, dann sehr locker traben', dosis: '3 Min.', hinweis: 'Ruhiges Tempo, du kannst dich noch unterhalten. Der Puls steigt langsam.' },
    ],
  },
  {
    name: 'Mobilisieren', minuten: 3,
    uebungen: [
      { name: 'Beinpendeln', dosis: '10 pro Seite', hinweis: 'An einer Wand oder einem Zaun abstützen, das Bein locker schwingen lassen.' },
      { name: 'Wadendehnung dynamisch', dosis: '10 pro Seite', hinweis: 'Gegen eine Wand lehnen, die Ferse abwechselnd absenken und anheben. Kein langes Halten.' },
      { name: 'Hüftbeuger kniend dehnen', dosis: '20 Sek. pro Seite', hinweis: 'Ein Knie am Boden, Becken nach vorn schieben, Gesäß anspannen. Kein Hohlkreuz.' },
      { name: 'Gehende Kniebeuge', dosis: '6', hinweis: 'Im Gehen jeden Schritt in eine flache Kniebeuge sinken lassen. Nur so tief, wie es schmerzfrei geht.' },
    ],
  },
  {
    name: 'Aktivieren', minuten: 2,
    uebungen: [
      { name: 'Einbeinige Hüftbrücke', dosis: '8 pro Seite', hinweis: 'Becken hochdrücken, bis Schulter, Hüfte und Knie eine Linie bilden. Gesäß anspannen.' },
      { name: 'Seitstütz', dosis: '20 Sek. pro Seite', hinweis: 'Auf dem Unterarm, Körper in einer Linie. Stabilisiert das Becken beim Laufen.' },
      { name: 'Einbeiniges Wadenheben', dosis: '12 pro Seite', hinweis: 'Langsam hoch, oben kurz halten, kontrolliert runter.' },
    ],
  },
  {
    name: 'Lauf-ABC', minuten: 1,
    uebungen: [
      { name: 'Skippings und Anfersen', dosis: '2 × 20 m', hinweis: 'Kurze, schnelle Schritte auf dem Vorfuß. Leicht und locker.' },
      { name: 'Steigerungsläufe', dosis: '3 × 60 m vor Tempo- oder Intervalltraining, 1 × 60 m vor einem lockeren Dauerlauf', hinweis: 'Von locker bis ca. 80 % steigern, dann locker auslaufen.' },
    ],
  },
];

/* Radfahren, ca. 6 Minuten vor dem Aufsteigen, danach auf dem Rad einrollen */
window.WARMUP_RADFAHREN = [
  {
    name: 'Mobilisieren', minuten: 3,
    uebungen: [
      { name: 'Hüftkreisen', dosis: '10 pro Seite', hinweis: 'Aufrecht stehen, das Knie anheben und in einem großen Kreis nach außen führen. Danach die Richtung wechseln.' },
      { name: 'Hüftbeuger kniend dehnen', dosis: '20 Sek. pro Seite', hinweis: 'Ein Knie am Boden, Becken nach vorn schieben, Gesäß anspannen. Kein Hohlkreuz.' },
      { name: 'Katze-Kuh', dosis: '8', hinweis: 'Vierfüßlerstand, den Rücken abwechselnd rund und hohl machen. Langsam, im Rhythmus der Atmung.' },
      { name: 'Brustwirbelsäule drehen', dosis: '8 pro Seite', hinweis: 'Vierfüßlerstand, eine Hand hinter dem Kopf, den Ellbogen nach oben aufdrehen.' },
    ],
  },
  {
    name: 'Aktivieren', minuten: 3,
    uebungen: [
      { name: 'Hüftbrücke', dosis: '10', hinweis: 'Becken hochdrücken, Gesäß anspannen, nicht ins Hohlkreuz gehen.' },
      { name: 'Bird-Dog', dosis: '8 pro Seite', hinweis: 'Vierfüßlerstand, Arm und gegenüberliegendes Bein strecken, der Rücken bleibt ruhig. Gegen Verspannungen in der Fahrhaltung.' },
      { name: 'Plank', dosis: '30 Sek.', hinweis: 'Unterarmstütz, Körper in einer Linie, Bauch und Gesäß angespannt.' },
    ],
  },
  {
    name: 'Einrollen auf dem Rad', minuten: 0, zeit: '5–10 Min. auf dem Rad',
    uebungen: [
      { name: 'Leichter Gang, hohe Trittfrequenz', dosis: '5–10 Min.', hinweis: 'Locker treten, die Intensität langsam steigern. Das eigentliche Warm-up für die Beine passiert hier.' },
    ],
  },
];
