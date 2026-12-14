/* Warm-up für Volleyball (Di / Fr / Spieltag), ca. 14 Minuten.
   Reihenfolge und Übungen wie in plan.md. Dosierungen sind Richtwerte, Tiefe und Tempo nur so weit, wie es schmerzfrei bleibt. */
window.WARMUP_PHASEN = [
  {
    name: 'Aufwärmen', minuten: 3,
    uebungen: [
      { name: 'Locker laufen', dosis: '3 Min.', hinweis: 'Ruhiges Tempo, du kannst dich dabei noch unterhalten. Der Puls steigt langsam, die Gelenke werden warm.' },
    ],
  },
  {
    name: 'Mobilisieren', minuten: 4,
    uebungen: [
      { name: 'Knie-zur-Wand', dosis: '2 × 8 pro Seite', hinweis: 'Fuß ca. eine Handbreit von der Wand. Knie über die Zehen zur Wand schieben, die Ferse bleibt am Boden.' },
      { name: 'Tiefe Kniebeuge', dosis: '2 × 6, unten 2 Sek. halten', hinweis: 'Füße schulterbreit, Knie folgen den Zehen, Rücken gerade. Nur so tief, wie es schmerzfrei geht.' },
      { name: 'Ausfallschritt mit Drehung', dosis: '2 × 6 pro Seite', hinweis: 'Großer Schritt nach vorn, Oberkörper zur Seite des vorderen Beins drehen. Das Becken bleibt gerade.' },
    ],
  },
  {
    name: 'Aktivieren', minuten: 4,
    uebungen: [
      { name: 'Einbeinige Hüftbrücke', dosis: '2 × 8 pro Seite', hinweis: 'Becken hochdrücken, bis Schulter, Hüfte und Knie eine Linie bilden. Gesäß anspannen, nicht ins Hohlkreuz gehen.' },
      { name: 'Reverse Lunge', dosis: '2 × 6 pro Seite', hinweis: 'Schritt nach hinten, Oberkörper aufrecht. Das vordere Knie bleibt über dem Fuß, aus der vorderen Ferse hochdrücken.' },
      { name: 'Mini-Band-Seitschritte', dosis: '2 × 10 pro Seite', hinweis: 'Band über den Knien, leicht in die Hocke. Die Knie fallen nicht nach innen, die Füße bleiben schulterbreit.' },
      { name: 'Wadenheben', dosis: '2 × 12', hinweis: 'Langsam hoch, oben kurz halten, kontrolliert runter.' },
      { name: 'Band-Außenrotation', dosis: '2 × 12 pro Arm', hinweis: 'Ellbogen am Körper, 90° gebeugt. Unterarm nach außen drehen, ohne die Schulter hochzuziehen.' },
    ],
  },
  {
    name: 'Sprünge', minuten: 3,
    uebungen: [
      { name: 'Squat Jumps (halbe Kraft)', dosis: '2 × 5', hinweis: 'Nur ca. halbe Anstrengung. Weich landen: Knie leicht gebeugt, Knie über den Füßen. Zwischen den Sprüngen kurz stehen bleiben.' },
      { name: 'Block-Sprünge', dosis: '2 × 5', hinweis: 'Arme in Blockposition, senkrecht hoch, weich landen. Nicht ins Netz springen.' },
    ],
  },
];

/* Warm-up für Fußball (Training / Spieltag), ca. 14 Minuten. Dosierungen sind Richtwerte,
   Tiefe und Tempo nur so weit, wie es schmerzfrei bleibt. Bei Beschwerden Physio fragen. */
window.WARMUP_FUSSBALL = [
  {
    name: 'Aufwärmen', minuten: 3,
    uebungen: [
      { name: 'Locker laufen', dosis: '2 Min.', hinweis: 'Ruhiges Tempo, du kannst dich noch unterhalten. Der Puls steigt langsam.' },
      { name: 'Skippings und Anfersen', dosis: '2 × 15 Sek.', hinweis: 'Kurze, schnelle Schritte auf dem Vorfuß, Oberkörper aufrecht. Leicht und locker, nicht aus der Kraft.' },
    ],
  },
  {
    name: 'Mobilisieren', minuten: 4,
    uebungen: [
      { name: 'Beinpendeln', dosis: '2 × 10 pro Seite, vor/zurück und seitlich', hinweis: 'An einer Wand abstützen, das Bein locker schwingen lassen. Schwung langsam steigern.' },
      { name: 'Ausfallschritt mit Drehung', dosis: '2 × 6 pro Seite', hinweis: 'Großer Schritt nach vorn, Oberkörper zur Seite des vorderen Beins drehen. Das Becken bleibt gerade.' },
      { name: 'Seitlicher Ausfallschritt', dosis: '2 × 6 pro Seite', hinweis: 'Weiter Schritt zur Seite, das Standbein bleibt gestreckt, das Knie folgt den Zehen. Nur so tief, wie es schmerzfrei geht.' },
    ],
  },
  {
    name: 'Aktivieren', minuten: 4,
    uebungen: [
      { name: 'Einbeinige Hüftbrücke', dosis: '2 × 8 pro Seite', hinweis: 'Becken hochdrücken, bis Schulter, Hüfte und Knie eine Linie bilden. Gesäß anspannen, nicht ins Hohlkreuz gehen.' },
      { name: 'Mini-Band-Seitschritte', dosis: '2 × 10 pro Seite', hinweis: 'Band über den Knien, leicht in die Hocke, Knie bleiben über den Füßen. Kleine, kontrollierte Schritte.' },
      { name: 'Wadenheben', dosis: '2 × 12', hinweis: 'Langsam hoch, kurz oben halten, langsam ab. Beidbeinig, später einbeinig.' },
    ],
  },
  {
    name: 'Schnelligkeit', minuten: 3,
    uebungen: [
      { name: 'Steigerungsläufe', dosis: '3 × 20 m', hinweis: 'Von locker bis ca. 80 % steigern, locker auslaufen. Keine Maximalsprints, bevor der Körper warm ist.' },
      { name: 'Richtungswechsel', dosis: '2 × 4 Wechsel pro Seite', hinweis: 'Kurz abbremsen, Knie über dem Fuß, Oberkörper leicht vor. Kontrolliert landen, kein Wegknicken nach innen.' },
    ],
  },
];
