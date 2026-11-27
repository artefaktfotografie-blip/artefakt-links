// Tests der Lernapp: Kapiteltests und Gesamttests (Probeprüfungen) für C1 und C2.
// Alle Aufgaben sind eigens geschrieben – im Stil der Goethe-Prüfungen, aber keine offiziellen Prüfungsaufgaben.
// Punkte: luecke/wahl/rf = 1, umform = 2 (sonst Prüfung durch Lehrer), schreiben/sprechen = punkte (Lehrer bewertet).
'use strict';

window.TESTS = {
  // Neue Aufgaben pro Grammatikthema, nur für Tests. Ergänzt durch 3 Übungsaufgaben aus der App.
  grammatikTest: {
    praep: [
      { id: 'tpraep1', typ: 'luecke', satz: '___ seines hohen Alters ist er noch erstaunlich aktiv.', antworten: ['trotz', 'ungeachtet'], erklaerung: 'Gegengrund mit Genitiv: „trotz / ungeachtet seines Alters“.' },
      { id: 'tpraep2', typ: 'luecke', satz: 'Die Arbeiten müssen ___ einer Woche abgeschlossen sein.', antworten: ['innerhalb', 'binnen'], erklaerung: 'Zeitraum mit Genitiv: „innerhalb / binnen einer Woche“.' },
      { id: 'tpraep3', typ: 'luecke', satz: '___ der Ortschaft gilt Tempo 80.', antworten: ['außerhalb', 'ausserhalb'], erklaerung: '„Außerhalb + Genitiv“; in der Schweiz auch „ausserhalb“.' },
      { id: 'tpraep4', typ: 'wahl', satz: 'Welcher Satz ist korrekt?', optionen: ['Dank seine Hilfe haben wir es geschafft.', 'Dank seiner Hilfe haben wir es geschafft.', 'Dank seinen Hilfe haben wir es geschafft.'], richtig: 1, erklaerung: '„Dank“ steht mit Genitiv oder Dativ – bei femininen Nomen ist beides „seiner“.' },
      { id: 'tpraep5', typ: 'luecke', satz: 'Sie hat sich bei mehreren Firmen ___ eine Stelle beworben.', antworten: ['um'], erklaerung: '„Sich bei jemandem um etwas bewerben“.' },
    ],
    nvv: [
      { id: 'tnvv1', typ: 'luecke', satz: 'Die Prüfungskommission hat die Arbeit genau unter die ___ genommen.', antworten: ['lupe'], erklaerung: '„Etwas unter die Lupe nehmen“ = genau prüfen.' },
      { id: 'tnvv2', typ: 'luecke', satz: 'Wer so handelt, muss die Konsequenzen in ___ nehmen.', antworten: ['kauf'], erklaerung: '„Etwas in Kauf nehmen“ = einen Nachteil akzeptieren.' },
      { id: 'tnvv3', typ: 'luecke', satz: 'Seine Äußerung hat im Parlament großes ___ erregt.', antworten: ['aufsehen', 'ärgernis', 'unmut', 'missfallen'], erklaerung: '„Aufsehen erregen“ = große Aufmerksamkeit auslösen.' },
      { id: 'tnvv4', typ: 'luecke', satz: 'Nach langer Planung wurde das Projekt endlich in die ___ umgesetzt.', antworten: ['tat'], erklaerung: '„In die Tat umsetzen“ = verwirklichen.' },
      { id: 'tnvv5', typ: 'umform', satz: 'Die Behörde hat den Antrag genehmigt.', vorgabe: 'Genehmigung', loesungen: ['Die Behörde hat die Genehmigung für den Antrag erteilt.', 'Die Behörde hat dem Antrag die Genehmigung erteilt.', 'Die Behörde hat die Genehmigung erteilt.'], erklaerung: '„Eine Genehmigung erteilen“.' },
    ],
    passiv: [
      { id: 'tpassiv1', typ: 'umform', satz: 'Man hat das Gebäude im Jahr 1905 errichtet.', vorgabe: 'wurde', loesungen: ['Das Gebäude wurde im Jahr 1905 errichtet.', 'Das Gebäude wurde 1905 errichtet.'], erklaerung: 'Vorgangspassiv Präteritum.' },
      { id: 'tpassiv2', typ: 'umform', satz: 'Man kann diesen Fehler leicht übersehen.', vorgabe: 'lässt', loesungen: ['Dieser Fehler lässt sich leicht übersehen.'], erklaerung: '„Sich lassen + Infinitiv“.' },
      { id: 'tpassiv3', typ: 'umform', satz: 'Diese Vorschrift muss unbedingt beachtet werden.', vorgabe: 'ist … zu', loesungen: ['Diese Vorschrift ist unbedingt zu beachten.'], erklaerung: '„Sein + zu + Infinitiv“.' },
      { id: 'tpassiv4', typ: 'umform', satz: 'Man kann das Leitungswasser bedenkenlos trinken.', vorgabe: '-bar', loesungen: ['Das Leitungswasser ist bedenkenlos trinkbar.'], erklaerung: '„-bar“ = „kann … werden“.' },
      { id: 'tpassiv5', typ: 'wahl', satz: 'Die Fenster ___ gestern von einer Firma geputzt.', optionen: ['wurden', 'sind', 'haben'], richtig: 0, erklaerung: 'Vorgang in der Vergangenheit: Vorgangspassiv mit „wurden“.' },
    ],
    umf: [
      { id: 'tumf1', typ: 'umform', satz: 'Weil er sich verspätet hatte, verpasste er den Zug.', vorgabe: 'Wegen', loesungen: ['Wegen seiner Verspätung verpasste er den Zug.'], erklaerung: 'Kausalsatz → „wegen + Genitiv“.' },
      { id: 'tumf2', typ: 'umform', satz: 'Als sie in Zürich ankam, regnete es.', vorgabe: 'Bei', loesungen: ['Bei ihrer Ankunft in Zürich regnete es.'], erklaerung: 'Temporalsatz → „bei + Nomen“.' },
      { id: 'tumf3', typ: 'umform', satz: 'Obwohl die Kritik groß war, hielt die Regierung am Plan fest.', vorgabe: 'Trotz', loesungen: ['Trotz der großen Kritik hielt die Regierung am Plan fest.', 'Trotz der grossen Kritik hielt die Regierung am Plan fest.'], erklaerung: 'Konzessivsatz → „trotz + Genitiv“.' },
      { id: 'tumf4', typ: 'umform', satz: 'Er sagte: „Ich habe davon nichts gewusst.“', vorgabe: 'Konjunktiv I', loesungen: ['Er sagte, er habe davon nichts gewusst.'], erklaerung: 'Indirekte Rede, Vergangenheit: „habe … gewusst“.' },
      { id: 'tumf5', typ: 'umform', satz: 'Die Kosten, die ständig steigen, belasten viele Familien.', vorgabe: 'Partizip', loesungen: ['Die ständig steigenden Kosten belasten viele Familien.'], erklaerung: 'Relativsatz → Partizip I als Attribut.' },
    ],
    vorsilben: [
      { id: 'tvors1', typ: 'luecke', satz: 'Der Termin musste leider um eine Woche ___ (schieben) werden.', antworten: ['verschoben'], erklaerung: '„Verschieben“ = auf später legen.' },
      { id: 'tvors2', typ: 'luecke', satz: 'Die Firma hat im letzten Jahr 50 neue Mitarbeitende ___ (stellen).', antworten: ['eingestellt'], erklaerung: '„Einstellen“ = jemandem eine Arbeitsstelle geben.' },
      { id: 'tvors3', typ: 'luecke', satz: 'Der Skandal wurde erst Jahre später von einer Journalistin ___ (decken).', antworten: ['aufgedeckt'], erklaerung: '„Aufdecken“ = etwas Verborgenes bekannt machen.' },
      { id: 'tvors4', typ: 'luecke', satz: 'Leider hat er sein Versprechen nicht ___ (halten).', antworten: ['gehalten', 'eingehalten'], erklaerung: '„Ein Versprechen (ein)halten“.' },
      { id: 'tvors5', typ: 'wahl', satz: 'Zum Glück hat der Fahrer das Hindernis rechtzeitig ___.', optionen: ['umfahren', 'umgefahren'], richtig: 0, erklaerung: 'umFAHREN (untrennbar) = um etwas herumfahren. UMfahren (trennbar, „umgefahren“) = etwas anfahren und umstoßen.' },
    ],
    negation: [
      { id: 'tneg1', typ: 'luecke', satz: 'Ich habe ___ Zeit noch Lust, heute Abend auszugehen.', antworten: ['weder'], erklaerung: '„Weder … noch“.' },
      { id: 'tneg2', typ: 'wahl', satz: '„Nicht jeder kann das.“ Was bedeutet das?', optionen: ['Niemand kann das.', 'Einige können das, andere nicht.', 'Alle können das.'], richtig: 1, erklaerung: 'Teilnegation: verneint wird nur „jeder“.' },
      { id: 'tneg3', typ: 'wahl', satz: 'Welcher Satz ist eine Satznegation mit richtiger Stellung?', optionen: ['Er hat nicht das Buch gelesen.', 'Er hat das Buch nicht gelesen.', 'Er nicht hat das Buch gelesen.'], richtig: 1, erklaerung: '„Nicht“ steht vor dem Partizip am Satzende.' },
      { id: 'tneg4', typ: 'luecke', satz: 'Es war ___ meine Absicht, dich zu verletzen.', antworten: ['nicht', 'keineswegs', 'keinesfalls', 'nie', 'niemals'], erklaerung: 'Negation des Prädikativs.' },
      { id: 'tneg5', typ: 'umform', satz: 'Er hat überhaupt kein Interesse daran.', vorgabe: 'keineswegs', loesungen: ['Er ist keineswegs daran interessiert.', 'Er ist daran keineswegs interessiert.'], erklaerung: '„Keineswegs“ = überhaupt nicht.' },
    ],
  },

  liste: [
    // ---------- Kapiteltest Themenmodul ----------
    {
      id: 'kt-analog-digital', art: 'kapitel', modul: 'analog-digital', niveau: 'C2',
      titel: 'Kapiteltest: Analog versus Digital', minuten: 35,
      teile: [
        {
          titel: 'Wortschatz', anleitung: 'Ergänze jeweils ein Wort aus dem Wortschatz des Moduls.',
          aufgaben: [
            { id: 'ad-t1', typ: 'luecke', satz: 'Ständige Erreichbarkeit ist die ___ der Medaille.', antworten: ['kehrseite'], erklaerung: '„Die Kehrseite der Medaille“.' },
            { id: 'ad-t2', typ: 'luecke', satz: 'Wer die Vergangenheit ___, vergisst ihre Schattenseiten.', antworten: ['verklärt'], erklaerung: '„Die Vergangenheit verklären“.' },
            { id: 'ad-t3', typ: 'luecke', satz: 'Bargeldloses Bezahlen ist längst gang und ___.', antworten: ['gäbe'], erklaerung: '„Gang und gäbe sein“.' },
            { id: 'ad-t4', typ: 'luecke', satz: 'Endloses Scrollen leistet der Zerstreuung ___.', antworten: ['vorschub'], erklaerung: '„Einer Sache Vorschub leisten“.' },
            { id: 'ad-t5', typ: 'luecke', satz: 'Ohne Smartphone hat man beim Ticketkauf oft das ___.', antworten: ['nachsehen'], erklaerung: '„Das Nachsehen haben“.' },
            { id: 'ad-t6', typ: 'luecke', satz: 'Durch Navigations-Apps sind gedruckte Strassenkarten fast ___ geworden.', antworten: ['obsolet'], erklaerung: '„Obsolet“ = überholt.' },
            { id: 'ad-t7', typ: 'luecke', satz: 'Die Digitalisierung geht mit neuen Abhängigkeiten ___.', antworten: ['einher'], erklaerung: '„Mit etwas einhergehen“.' },
            { id: 'ad-t8', typ: 'luecke', satz: 'Medienkompetenz ist in der heutigen Arbeitswelt ___.', antworten: ['unabdingbar', 'unerlässlich', 'unverzichtbar'], erklaerung: '„Unabdingbar“ = unbedingt nötig.' },
          ],
        },
        {
          titel: 'Lesen', anleitung: 'Lies den Text und beantworte die Fragen.',
          text: [
            'Im Hörsaal der Universität fällt seit einigen Semestern etwas auf: Zwischen den aufgeklappten Laptops liegen wieder Notizbücher. Eine Dozentin der Psychologie hat ihre Studierenden gefragt, warum. Die häufigste Antwort lautete nicht etwa, Papier sei schöner, sondern: „Auf dem Laptop schreibe ich alles mit und verstehe nichts.“',
            'Tatsächlich deuten mehrere Studien darauf hin, dass die Geschwindigkeit des Tippens ein zweischneidiges Schwert ist. Wer schnell tippt, neigt dazu, Vorträge wortwörtlich zu protokollieren. Wer von Hand schreibt, muss hingegen auswählen und zusammenfassen – und verarbeitet den Stoff dabei gründlicher.',
            'Die Dozentin warnt allerdings davor, daraus ein Verbot digitaler Geräte abzuleiten. Studierende mit einer Leseschwäche oder einer Sehbehinderung seien auf Laptops angewiesen, und auch das gemeinsame Bearbeiten von Dokumenten habe seinen Wert. Entscheidend sei nicht das Werkzeug, sondern die Haltung: Mitschreiben solle ein Denken sein, kein Kopieren.',
          ],
          aufgaben: [
            { id: 'ad-l1', typ: 'wahl', satz: 'Warum schreiben viele Studierende laut der Umfrage wieder von Hand?', optionen: ['Weil Papier ästhetischer ist.', 'Weil sie beim Tippen zwar viel notieren, aber wenig verstehen.', 'Weil Laptops im Hörsaal verboten wurden.'], richtig: 1, erklaerung: '„Auf dem Laptop schreibe ich alles mit und verstehe nichts.“' },
            { id: 'ad-l2', typ: 'wahl', satz: 'Was ist mit „zweischneidiges Schwert“ gemeint?', optionen: ['Tippen ist gefährlich.', 'Schnelles Tippen hat Vor- und Nachteile.', 'Handschrift ist immer besser.'], richtig: 1, erklaerung: 'Ein zweischneidiges Schwert hat Vor- und Nachteile zugleich.' },
            { id: 'ad-l3', typ: 'wahl', satz: 'Welche Haltung vertritt die Dozentin?', optionen: ['Laptops sollten im Hörsaal verboten werden.', 'Jede und jeder soll selbst wählen; wichtig ist, beim Mitschreiben mitzudenken.', 'Handschrift ist nur für Psychologie sinnvoll.'], richtig: 1, erklaerung: '„Entscheidend sei nicht das Werkzeug, sondern die Haltung.“' },
            { id: 'ad-l4', typ: 'rf', aussage: 'Laut Text verarbeitet man Inhalte beim Schreiben von Hand gründlicher.', richtig: true, erklaerung: 'Man muss auswählen und zusammenfassen.' },
            { id: 'ad-l5', typ: 'rf', aussage: 'Die Dozentin hält digitale Geräte für alle Studierenden für überflüssig.', richtig: false, erklaerung: 'Manche sind auf Laptops angewiesen.' },
            { id: 'ad-l6', typ: 'rf', aussage: 'Die Studierenden nannten als Hauptgrund, dass Papier schöner sei.', richtig: false, erklaerung: '„… nicht etwa, Papier sei schöner …“' },
          ],
        },
        {
          titel: 'Umformulieren', anleitung: 'Formuliere den Satz mit dem vorgegebenen Wort um. Die Bedeutung bleibt gleich.',
          aufgaben: [
            { id: 'ad-u1', typ: 'umform', satz: 'Weil sie ständig erreichbar ist, kann sie kaum abschalten.', vorgabe: 'Aufgrund', loesungen: ['Aufgrund ihrer ständigen Erreichbarkeit kann sie kaum abschalten.'], erklaerung: 'Kausalsatz → „aufgrund + Genitiv“.' },
            { id: 'ad-u2', typ: 'umform', satz: 'Man kann die Folgen der Digitalisierung noch nicht absehen.', vorgabe: 'lassen', loesungen: ['Die Folgen der Digitalisierung lassen sich noch nicht absehen.'], erklaerung: '„Sich lassen + Infinitiv“.' },
            { id: 'ad-u3', typ: 'umform', satz: 'Viele Menschen, die von Bildschirmen übersättigt sind, suchen analoge Erlebnisse.', vorgabe: 'Partizip', loesungen: ['Viele von Bildschirmen übersättigte Menschen suchen analoge Erlebnisse.'], erklaerung: 'Relativsatz → Partizipialattribut.' },
          ],
        },
        {
          titel: 'Schreiben', anleitung: 'Diese Aufgabe bewertet dein Lehrer.',
          aufgaben: [
            { id: 'ad-s1', typ: 'schreiben', aufgabe: 'Leserbrief (180–250 Wörter): Deine Gemeinde will in der Bibliothek alle Zeitungen und Zeitschriften nur noch digital anbieten. Nimm Stellung, nenne Argumente für und gegen den Plan und mache einen eigenen Vorschlag.', minWoerter: 180, maxWoerter: 250, punkte: 10, kriterien: 'Inhalt (3) · Aufbau und Kohärenz (2) · Wortschatz und Register (3) · Grammatische Korrektheit (2)' },
          ],
        },
      ],
    },

    // ---------- Gesamttest C2 ----------
    {
      id: 'gt-c2-1', art: 'gesamt', niveau: 'C2',
      titel: 'Probeprüfung C2 (Gesamttest 1)', minuten: 120,
      teile: [
        {
          titel: 'Lesen 1: Text verstehen', anleitung: 'Lies den Text und löse die Aufgaben.',
          text: [
            'Noch vor einem Jahrzehnt galt Schlaf als Privatsache, über die man allenfalls am Frühstückstisch sprach. Heute wird er vermessen. Fitnessarmbänder zeichnen Herzfrequenz, Bewegungen und Atmung auf und verdichten die Nacht am Morgen zu einer einzigen Zahl: dem „Schlafwert“. Wer unter achtzig Punkten bleibt, hat schlecht geschlafen – zumindest laut Display.',
            'Schlafmedizinerinnen beobachten diese Entwicklung mit gemischten Gefühlen. Einerseits schärfe die Technik das Bewusstsein dafür, dass Erholung kein Luxus, sondern eine gesundheitliche Notwendigkeit sei. Andererseits häufen sich in den Sprechstunden Patientinnen und Patienten, die weniger unter ihrem Schlaf leiden als unter dessen Bewertung. In der Fachliteratur hat sich dafür bereits ein Begriff etabliert: Orthosomnie, das zwanghafte Streben nach perfektem Schlaf.',
            'Das Paradoxe daran: Gerade die Sorge um den Schlaf raubt ihn. Wer im Bett liegt und daran denkt, dass das Armband jede unruhige Minute registriert, gerät in einen Zustand erhöhter Wachsamkeit, der dem Einschlafen abträglich ist. Hinzu kommt, dass die Geräte Schlafphasen nur indirekt erschliessen. Ihre Messungen weichen teils erheblich von jenen eines Schlaflabors ab, in dem Hirnströme erfasst werden.',
            'Bedeutet das, man solle die Armbänder in die Schublade verbannen? Nicht unbedingt. Über Wochen betrachtet, können die Daten durchaus Muster sichtbar machen – etwa, dass spätes Training oder Alkohol die Nacht verkürzen. Problematisch wird es erst, wenn die einzelne Zahl mehr Gewicht erhält als das eigene Befinden. Eine Ärztin bringt es so auf den Punkt: „Wenn Sie sich ausgeschlafen fühlen, haben Sie ausgeschlafen – egal, was die Uhr sagt.“',
          ],
          aufgaben: [
            { id: 'c2-l1', typ: 'wahl', satz: 'Wie beschreibt der Text den Wandel im Umgang mit Schlaf?', optionen: ['Schlaf ist heute ein Tabuthema.', 'Schlaf wird zunehmend technisch gemessen und bewertet.', 'Menschen schlafen heute länger als früher.', 'Schlaf wird vor allem in Schlaflaboren untersucht.'], richtig: 1, erklaerung: '„Heute wird er vermessen.“' },
            { id: 'c2-l2', typ: 'wahl', satz: 'Was versteht man unter „Orthosomnie“?', optionen: ['Eine neue Messmethode im Schlaflabor.', 'Das zwanghafte Streben nach perfektem Schlaf.', 'Eine angeborene Schlafstörung.', 'Das Schlafen mit Fitnessarmband.'], richtig: 1, erklaerung: 'Wird im zweiten Absatz definiert.' },
            { id: 'c2-l3', typ: 'wahl', satz: 'Worin besteht laut Text das „Paradoxe“?', optionen: ['Die Geräte messen nur am Tag zuverlässig.', 'Die Sorge um guten Schlaf verhindert den Schlaf.', 'Wer viel trainiert, schläft schlechter.', 'Ärztinnen empfehlen die Geräte, obwohl sie ungenau sind.'], richtig: 1, erklaerung: '„Gerade die Sorge um den Schlaf raubt ihn.“' },
            { id: 'c2-l4', typ: 'wahl', satz: 'Was bedeutet „dem Einschlafen abträglich“?', optionen: ['förderlich für das Einschlafen', 'schädlich für das Einschlafen', 'ohne Einfluss auf das Einschlafen', 'typisch für das Einschlafen'], richtig: 1, erklaerung: '„Abträglich“ = schädlich, nachteilig.' },
            { id: 'c2-l5', typ: 'wahl', satz: 'Welche Haltung nimmt der Text insgesamt ein?', optionen: ['Er lehnt Schlaftracker grundsätzlich ab.', 'Er hält die Daten langfristig für nützlich, warnt aber davor, die Zahl über das eigene Befinden zu stellen.', 'Er empfiehlt, sich nur auf das Schlaflabor zu verlassen.', 'Er hält Schlafprobleme für eingebildet.'], richtig: 1, erklaerung: 'Letzter Absatz: differenzierte Haltung.' },
            { id: 'c2-l6', typ: 'rf', aussage: 'Fitnessarmbänder erfassen Hirnströme genauso zuverlässig wie ein Schlaflabor.', richtig: false, erklaerung: 'Sie erschliessen Schlafphasen nur indirekt.' },
            { id: 'c2-l7', typ: 'rf', aussage: 'In den Sprechstunden gibt es Menschen, die eher unter der Bewertung ihres Schlafs leiden als unter dem Schlaf selbst.', richtig: true, erklaerung: 'Zweiter Absatz.' },
            { id: 'c2-l8', typ: 'rf', aussage: 'Der Text nennt Alkohol als möglichen Grund für kürzere Nächte.', richtig: true, erklaerung: 'Letzter Absatz.' },
          ],
        },
        {
          titel: 'Lesen 2: Zuordnen', anleitung: 'Welche Überschrift passt zu welchem Abschnitt? Eine Überschrift bleibt übrig.',
          text: [
            'A) In der Radiologie markieren Programme auffällige Stellen auf Röntgenbildern, bevor eine Ärztin sie begutachtet. Die Diagnose bleibt Sache des Menschen, doch die Software lenkt den Blick – und übersieht selten etwas.',
            'B) Ein Verlag lässt Kurzmeldungen über Sportresultate automatisch erstellen. Die Redaktion gewinnt Zeit für Recherchen, muss aber jede Meldung stichprobenartig prüfen, weil die Programme gelegentlich Namen verwechseln.',
            'C) Eine Gemeinde setzt einen Chatbot ein, der Fragen zu Abfallgebühren und Öffnungszeiten beantwortet. Bei komplizierten Anliegen verweist er an die Mitarbeitenden – was die Wartezeiten am Schalter deutlich verkürzt hat.',
            'D) Ein Gymnasium hat beschlossen, Aufsätze nicht mehr zu Hause, sondern nur noch im Unterricht schreiben zu lassen. Zu oft sei unklar gewesen, wer den Text eigentlich verfasst habe.',
          ],
          aufgaben: [
            { id: 'c2-z1', typ: 'wahl', satz: 'Abschnitt A', optionen: ['Entlastung für die Verwaltung', 'Ein zweites Paar Augen', 'Misstrauen im Klassenzimmer', 'Schnelle Nachrichten mit Kontrollbedarf', 'Maschinen ersetzen das Personal vollständig'], richtig: 1, erklaerung: 'Die Software „lenkt den Blick“, der Mensch entscheidet.' },
            { id: 'c2-z2', typ: 'wahl', satz: 'Abschnitt B', optionen: ['Entlastung für die Verwaltung', 'Ein zweites Paar Augen', 'Misstrauen im Klassenzimmer', 'Schnelle Nachrichten mit Kontrollbedarf', 'Maschinen ersetzen das Personal vollständig'], richtig: 3, erklaerung: 'Automatische Meldungen, die geprüft werden müssen.' },
            { id: 'c2-z3', typ: 'wahl', satz: 'Abschnitt C', optionen: ['Entlastung für die Verwaltung', 'Ein zweites Paar Augen', 'Misstrauen im Klassenzimmer', 'Schnelle Nachrichten mit Kontrollbedarf', 'Maschinen ersetzen das Personal vollständig'], richtig: 0, erklaerung: 'Kürzere Wartezeiten am Schalter.' },
            { id: 'c2-z4', typ: 'wahl', satz: 'Abschnitt D', optionen: ['Entlastung für die Verwaltung', 'Ein zweites Paar Augen', 'Misstrauen im Klassenzimmer', 'Schnelle Nachrichten mit Kontrollbedarf', 'Maschinen ersetzen das Personal vollständig'], richtig: 2, erklaerung: 'Unklar, wer den Text verfasst hat.' },
          ],
        },
        {
          titel: 'Wortschatz und Grammatik', anleitung: 'Ergänze das passende Wort oder wähle die richtige Lösung.',
          aufgaben: [
            { id: 'c2-g1', typ: 'luecke', satz: 'Die Ergebnisse der Studie sind mit Vorsicht zu ___.', antworten: ['genießen', 'geniessen', 'interpretieren', 'betrachten', 'behandeln'], erklaerung: '„Mit Vorsicht zu genießen sein“ (Redewendung).' },
            { id: 'c2-g2', typ: 'luecke', satz: 'Er hat sich die Gelegenheit nicht entgehen ___.', antworten: ['lassen'], erklaerung: '„Sich etwas nicht entgehen lassen“.' },
            { id: 'c2-g3', typ: 'luecke', satz: 'Das Unternehmen sah sich ___, die Preise zu erhöhen.', antworten: ['gezwungen', 'genötigt', 'veranlasst'], erklaerung: '„Sich gezwungen sehen, etwas zu tun“.' },
            { id: 'c2-g4', typ: 'wahl', satz: 'Wäre er früher gekommen, ___ er den Anfang nicht verpasst.', optionen: ['hätte', 'wäre', 'würde', 'hat'], richtig: 0, erklaerung: 'Irrealer Konditionalsatz der Vergangenheit: „hätte … verpasst“.' },
            { id: 'c2-g5', typ: 'luecke', satz: 'Je länger die Verhandlungen dauerten, ___ unwahrscheinlicher wurde eine Einigung.', antworten: ['desto', 'umso'], erklaerung: '„Je …, desto / umso …“.' },
            { id: 'c2-g6', typ: 'wahl', satz: 'Welches Wort passt? „Die Ministerin wies die Vorwürfe entschieden ___.“', optionen: ['ab', 'zurück', 'aus', 'hin'], richtig: 1, erklaerung: '„Vorwürfe zurückweisen“.' },
            { id: 'c2-g7', typ: 'luecke', satz: 'Sie ist auf diesem Gebiet eine ausgewiesene ___.', antworten: ['expertin', 'fachfrau', 'kennerin', 'spezialistin'], erklaerung: '„Ausgewiesen“ = nachweislich kompetent.' },
            { id: 'c2-g8', typ: 'wahl', satz: 'Welcher Ausdruck ist umgangssprachlich?', optionen: ['Das ist mir einerlei.', 'Das ist mir schnuppe.', 'Das ist für mich ohne Belang.', 'Das berührt mich nicht.'], richtig: 1, erklaerung: '„Schnuppe“ ist umgangssprachlich.' },
            { id: 'c2-g9', typ: 'luecke', satz: 'Der Bericht lässt keinen ___ daran, dass Massnahmen nötig sind.', antworten: ['zweifel'], erklaerung: '„Keinen Zweifel daran lassen“.' },
            { id: 'c2-g10', typ: 'wahl', satz: '„Er ist nicht nur Arzt, ___ auch ein begabter Pianist.“', optionen: ['aber', 'sondern', 'jedoch', 'sowie'], richtig: 1, erklaerung: '„Nicht nur …, sondern auch …“.' },
          ],
        },
        {
          titel: 'Umformulieren', anleitung: 'Formuliere den Satz mit dem vorgegebenen Wort um. Die Bedeutung bleibt gleich.',
          aufgaben: [
            { id: 'c2-u1', typ: 'umform', satz: 'Nachdem man die Daten ausgewertet hatte, wurde die Studie veröffentlicht.', vorgabe: 'Nach', loesungen: ['Nach der Auswertung der Daten wurde die Studie veröffentlicht.'], erklaerung: 'Temporalsatz → Nominalstil.' },
            { id: 'c2-u2', typ: 'umform', satz: 'Es ist unmöglich, alle Risiken vorherzusehen.', vorgabe: 'lassen', loesungen: ['Nicht alle Risiken lassen sich vorhersehen.', 'Alle Risiken lassen sich unmöglich vorhersehen.'], erklaerung: '„Sich lassen“ als Passiversatz.' },
            { id: 'c2-u3', typ: 'umform', satz: 'Die Ärztin sagte: „Sie müssen sich mehr bewegen.“', vorgabe: 'Konjunktiv I', loesungen: ['Die Ärztin sagte, er müsse sich mehr bewegen.', 'Die Ärztin sagte, sie müsse sich mehr bewegen.', 'Die Ärztin sagte, ich müsse mich mehr bewegen.'], erklaerung: '„Müssen“ → Konjunktiv I „müsse“.' },
            { id: 'c2-u4', typ: 'umform', satz: 'Wenn die Finanzierung nicht gesichert ist, kann das Projekt nicht beginnen.', vorgabe: 'Ohne', loesungen: ['Ohne gesicherte Finanzierung kann das Projekt nicht beginnen.', 'Ohne die Sicherung der Finanzierung kann das Projekt nicht beginnen.'], erklaerung: 'Negativer Konditionalsatz → „ohne + Akkusativ“.' },
            { id: 'c2-u5', typ: 'umform', satz: 'Die Regierung hat die Maßnahmen beschlossen.', vorgabe: 'Beschluss', loesungen: ['Die Regierung hat den Beschluss über die Maßnahmen gefasst.', 'Die Regierung hat einen Beschluss über die Maßnahmen gefasst.', 'Die Regierung hat den Beschluss über die Massnahmen gefasst.'], erklaerung: '„Einen Beschluss fassen“.' },
          ],
        },
        {
          titel: 'Schreiben', anleitung: 'Diese Aufgabe bewertet dein Lehrer. Achte auf Aufbau, Argumentation und Stil.',
          aufgaben: [
            { id: 'c2-s1', typ: 'schreiben', aufgabe: 'Erörterung (350–450 Wörter): „Sollen Schulen Smartphones während des ganzen Schultags verbieten?“ Stelle Argumente beider Seiten dar, gewichte sie und komme zu einem begründeten Urteil.', minWoerter: 350, maxWoerter: 450, punkte: 20, kriterien: 'Inhalt und Argumentation (6) · Aufbau und Kohärenz (4) · Wortschatz und Register (5) · Grammatische Korrektheit (5)' },
          ],
        },
        {
          titel: 'Sprechen', anleitung: 'Nimm deinen Vortrag auf. Diese Aufgabe bewertet dein Lehrer.',
          aufgaben: [
            { id: 'c2-sp1', typ: 'sprechen', aufgabe: 'Vortrag (3–4 Minuten): „Künstliche Intelligenz in der Medizin – Fortschritt oder Risiko?“ Gliedere deinen Vortrag (Einleitung, zwei Aspekte, Schluss) und beziehe Stellung.', minSekunden: 180, punkte: 20, kriterien: 'Aufgabenerfüllung (5) · Flüssigkeit (5) · Wortschatz (5) · Korrektheit und Aussprache (5)' },
          ],
        },
      ],
    },

    // ---------- Gesamttest C1 ----------
    {
      id: 'gt-c1-1', art: 'gesamt', niveau: 'C1',
      titel: 'Probeprüfung C1 (Gesamttest 1)', minuten: 90,
      teile: [
        {
          titel: 'Lesen', anleitung: 'Lies den Text und löse die Aufgaben.',
          text: [
            'Ein Zürcher Softwareunternehmen hat vor zwei Jahren die Vier-Tage-Woche eingeführt – bei gleichem Lohn. Die Bilanz der Geschäftsleitung fällt positiv aus: Die Zahl der Krankheitstage sei gesunken, und offene Stellen liessen sich deutlich schneller besetzen als früher.',
            'Ganz ohne Nebenwirkungen ist das Modell jedoch nicht. Weil die gleiche Arbeit in weniger Zeit erledigt werden muss, sind die vier Arbeitstage dichter geworden. Lange Sitzungen wurden gestrichen, private Gespräche in der Kaffeeküche seien seltener, berichten Mitarbeitende. Manche vermissen den informellen Austausch, der früher viele Probleme „nebenbei“ gelöst habe.',
            'Fachleute betonen, dass sich das Modell nicht auf jede Branche übertragen lässt. In der Pflege oder im Detailhandel, wo Präsenz gefragt ist, wären zusätzliche Stellen nötig. Dennoch zeige das Beispiel, dass Arbeitszeit nicht beliebig mit Leistung gleichgesetzt werden könne.',
          ],
          aufgaben: [
            { id: 'c1-l1', typ: 'wahl', satz: 'Welche positive Folge nennt die Geschäftsleitung?', optionen: ['Höhere Löhne', 'Weniger Krankheitstage', 'Mehr Sitzungen', 'Längere Pausen'], richtig: 1, erklaerung: 'Erster Absatz.' },
            { id: 'c1-l2', typ: 'wahl', satz: 'Was hat sich für die Mitarbeitenden verändert?', optionen: ['Die Arbeitstage sind intensiver geworden.', 'Sie arbeiten länger als vorher.', 'Sie verdienen weniger.', 'Es gibt mehr Gespräche in der Kaffeeküche.'], richtig: 0, erklaerung: '„… sind die vier Arbeitstage dichter geworden.“' },
            { id: 'c1-l3', typ: 'wahl', satz: 'Warum lässt sich das Modell nicht überall anwenden?', optionen: ['Weil es zu teuer ist.', 'Weil in manchen Branchen ständige Anwesenheit nötig ist.', 'Weil es gesetzlich verboten ist.', 'Weil Mitarbeitende es ablehnen.'], richtig: 1, erklaerung: 'Pflege und Detailhandel: Präsenz ist gefragt.' },
            { id: 'c1-l4', typ: 'wahl', satz: 'Was bedeutet „nebenbei“ im Text?', optionen: ['zufällig und ohne offiziellen Termin', 'absichtlich und geplant', 'nur am Wochenende', 'schriftlich'], richtig: 0, erklaerung: 'Informeller Austausch ohne Planung.' },
            { id: 'c1-l5', typ: 'rf', aussage: 'Die Mitarbeitenden erhalten seit der Umstellung weniger Lohn.', richtig: false, erklaerung: '„… bei gleichem Lohn.“' },
            { id: 'c1-l6', typ: 'rf', aussage: 'Einige Mitarbeitende vermissen den informellen Austausch.', richtig: true, erklaerung: 'Zweiter Absatz.' },
          ],
        },
        {
          titel: 'Grammatik', anleitung: 'Ergänze oder wähle die richtige Lösung.',
          aufgaben: [
            { id: 'c1-g1', typ: 'luecke', satz: 'Sie lernt nicht nur Deutsch, ___ auch Italienisch.', antworten: ['sondern'], erklaerung: '„Nicht nur …, sondern auch …“.' },
            { id: 'c1-g2', typ: 'wahl', satz: 'Wenn ich mehr Zeit ___, würde ich öfter lesen.', optionen: ['habe', 'hätte', 'hatte', 'würde'], richtig: 1, erklaerung: 'Konjunktiv II: „hätte“.' },
            { id: 'c1-g3', typ: 'luecke', satz: 'Das ist genau das, ___ ich gesucht habe.', antworten: ['was'], erklaerung: 'Nach „das“ als Pronomen steht „was“.' },
            { id: 'c1-g4', typ: 'luecke', satz: 'Die Stadt, in ___ ich aufgewachsen bin, liegt am Rhein.', antworten: ['der'], erklaerung: 'Präposition + Relativpronomen (Dativ, feminin).' },
            { id: 'c1-g5', typ: 'wahl', satz: 'Das Paket muss heute noch verschickt ___.', optionen: ['werden', 'worden', 'wurden', 'sein'], richtig: 0, erklaerung: 'Passiv mit Modalverb: „muss … verschickt werden“.' },
            { id: 'c1-g6', typ: 'luecke', satz: '___ des schlechten Wetters fand der Ausflug statt.', antworten: ['trotz', 'ungeachtet'], erklaerung: '„Trotz + Genitiv“.' },
            { id: 'c1-g7', typ: 'wahl', satz: 'Er tut so, ___ er alles wüsste.', optionen: ['wie', 'als ob', 'ob', 'wenn'], richtig: 1, erklaerung: 'Irrealer Vergleich: „als ob + Konjunktiv II“.' },
            { id: 'c1-g8', typ: 'luecke', satz: 'Je mehr man übt, ___ sicherer wird man.', antworten: ['desto', 'umso'], erklaerung: '„Je …, desto …“.' },
            { id: 'c1-g9', typ: 'wahl', satz: 'Welches Verb passt? „Ich kann mich nicht ___ erinnern.“', optionen: ['daran', 'darauf', 'darüber', 'damit'], richtig: 0, erklaerung: '„Sich an etwas erinnern“ → „daran“.' },
            { id: 'c1-g10', typ: 'luecke', satz: 'Anstatt zu lernen, ___ er den ganzen Abend ferngesehen.', antworten: ['hat'], erklaerung: 'Perfekt mit „haben“.' },
          ],
        },
        {
          titel: 'Schreiben', anleitung: 'Diese Aufgabe bewertet dein Lehrer.',
          aufgaben: [
            { id: 'c1-s1', typ: 'schreiben', aufgabe: 'Forumsbeitrag (200–250 Wörter): In einem Online-Forum wird diskutiert, ob die Vier-Tage-Woche für alle eingeführt werden sollte. Schreibe deine Meinung, begründe sie mit Argumenten und gehe auf ein Gegenargument ein.', minWoerter: 200, maxWoerter: 250, punkte: 16, kriterien: 'Inhalt (5) · Aufbau (3) · Wortschatz (4) · Korrektheit (4)' },
          ],
        },
        {
          titel: 'Sprechen', anleitung: 'Nimm deine Antwort auf. Diese Aufgabe bewertet dein Lehrer.',
          aufgaben: [
            { id: 'c1-sp1', typ: 'sprechen', aufgabe: 'Kurzvortrag (2–3 Minuten): „Homeoffice – mehr Freiheit oder mehr Stress?“ Beschreibe Vor- und Nachteile und nenne deine eigene Meinung mit einem Beispiel.', minSekunden: 120, punkte: 16, kriterien: 'Aufgabenerfüllung (4) · Flüssigkeit (4) · Wortschatz (4) · Korrektheit und Aussprache (4)' },
          ],
        },
      ],
    },
  ],
};
