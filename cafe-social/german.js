// The page in German. The English text is the one in index.html; cafe.js swaps the two. Spelled so that it reads right in
// Switzerland as well as in Germany (no word that is written with ß in one and ss in the other).
export default {
  title: 'Vom Fahrradanhänger zum Café Social',
  about: 'Ein selbst gebauter Fahrradanhänger wird beim Scrollen zum Café für acht Gäste: vier Pläne, das Aufladen der Teile, der Aufbau und eine Wiese von Mittag bis Nacht.',
  wait: 'Der Zeichentisch wird vorbereitet …',
  picture: 'Der Fahrradanhänger und das Café in 3D, bewegt durch das Scrollen',
  steps: 'Schritte',
  nav: ['Anhänger', 'Pläne', 'Teile', 'Aufbau', 'Wiese', 'Abend', 'Nacht'],
  articles: {
    start: `<h1>Vom Fahrradanhänger zum Café Social</h1>
      <p>Ein selbst gebauter Anhänger wird Schritt für Schritt zum Tisch für acht Gäste. Nach unten scrollen baut das Café auf, nach oben scrollen packt es wieder ein.</p>`,
    trailer: `<h2>Der Anhänger</h2>
      <p>Grünes Stahlrohr, zwei Nadelholzbretter, 12-Zoll-Räder und ein Bügel, der an der Sattelstütze klemmt.</p>
      <dl><div><dt>Fläche</dt><dd>87 × 54 cm</dd></div><div><dt>Reling</dt><dd>34 cm über dem Boden</dd></div><div><dt>Gewicht</dt><dd>rund 17 kg</dd></div></dl>`,
    crates: `<h2>Plan: Kisten</h2>
      <p>Alles steckt in normalen Kisten von 60 × 40 cm. Zwei davon liegen auf der Seite unter den Tischbrettern, und alle sitzen niedrig, wie an einer Garküche.</p>
      <dl><div><dt>Plätze</dt><dd>6 niedrige Hocker</dd></div><div><dt>Tisch</dt><dd>120 cm lang, 42 cm hoch</dd></div></dl>
      <p class="note">Am leichtesten und günstigsten, aber niedrige Sitze sind nicht für alle bequem.</p>`,
    frame: `<h2>Plan: Marktgestell</h2>
      <p>Ein Gestell aus grünem Rohr wird auf die Eckpfosten gesteckt, und alles hängt daran. Auf 2,1 m ausgezogen ist es ein kleiner Marktstand mit Theke.</p>
      <dl><div><dt>Plätze</dt><dd>4 Klappstühle</dd></div><div><dt>Tische</dt><dd>zwei mit 60 × 60 cm</dd></div></dl>
      <p class="note">Am flexibelsten, aber auch am schwersten, und der Wind greift hinein.</p>`,
    chest: `<h2>Plan: Küchentruhe</h2>
      <p>Eine Truhe aus Sperrholz sitzt auf der Reling. Ihre seitlichen Ablagen klappen hoch und sind zugleich die Türen, die alle Boxen festhalten. Über den Tisch kommt eine Markise.</p>
      <dl><div><dt>Plätze</dt><dd>4 Klappstühle</dd></div><div><dt>Tisch</dt><dd>110 cm lang, 74 cm hoch</dd></div></dl>
      <p class="note">Am schnellsten aufgebaut, aber mit den wenigsten Gästen an einem Tisch.</p>`,
    table: `<h2>Plan: langer Tisch</h2>
      <p>Ganz ohne Schrank. Der Anhänger ist der Kopf eines langen gemeinsamen Tisches, der mit jeder eingehängten Platte wächst.</p>
      <dl><div><dt>Plätze</dt><dd>8 Hocker</dd></div><div><dt>Tisch</dt><dd>353 cm lang, 72 cm hoch</dd></div></dl>
      <p class="note">Nach diesem Plan geht es hier weiter.</p>`,
    parts: `<h2>Teile aufladen</h2>
      <p>Schweres kommt zuerst und nach unten. Das Tischgestell kommt darüber, Platten, Hocker und Schirme obendrauf. Zwei Spanngurte von Reling zu Reling halten alles fest.</p>
      <ul id="load"></ul>
      <p id="sum"><b></b> mit Anhänger</p>
      <p class="note" id="limit">Die Pläne rechnen mit höchstens 80 kg. Schirme und Gurte sind geschätzt und liegen darüber, also bleiben zwei Hocker daheim oder werden getragen.</p>`,
    unload: `<h2>Abladen</h2>
      <p>Stützen ausklappen, Keile unter die Räder. Zuerst gehen die Gurte ab, dann kommen Hocker, Sonnenschirme und Tischplatten herunter und zuletzt die zwei Kisten. Sie stehen neben dem Kochplatz.</p>`,
    build: `<h2>Den Tisch aufbauen</h2>
      <p>Die erste Platte kommt zurück auf ihr Gestell. Jede weitere wird hinter der vorigen eingehängt und klappt ihre Beine aus. Zwei Kaffeekocher kommen auf die Flammen. Der Deckel des Gaskochers hält den Wind ab, die Menütafel steht zwischen Flammen und Gästen.</p>`,
    lay: `<h2>Den Tisch decken</h2>
      <p>Hocker rundherum, ein Becher für jeden Gast, Schach, Karten und die Musikbox. Zwei Stangen tragen die Lichterkette und die Papierfähnchen.</p>`,
    meadow: `<h2>Hinaus auf die Wiese</h2>
      <p>Eine gemähte Lichtung unter einer Eiche, mit einem Weg für das Fahrrad. Zwei Lichterketten führen zu den Bäumen.</p>`,
    shade: `<h2>Schatten am Mittag</h2>
      <p>Die Sonnenschirme gehen hinter den Gästen auf, einer in allen Farben, der andere mit hellen Feldern dazwischen.</p>`,
    evening: `<h2>Abend</h2>
      <p>Die Sonne sinkt hinter die Hügel. Die Lichterketten, die Lampions und die Laternen am Weg gehen an.</p>`,
    night: `<h2>Nacht</h2>
      <p>Der Mond geht auf. Die Lampen beleuchten den Tisch, das Gras und von unten die Eiche, und über dem hohen Gras fliegen Glühwürmchen.</p>`,
    end: `<h2>Café Social, aufgebaut</h2>
      <p>Seitlich ziehen zum Umsehen, und das Licht wählen.</p>
      <div class="times" role="group" aria-label="Tageszeit"><button data-x="0">Tag</button><button data-x="1">Abend</button><button data-x="2">Nacht</button></div>
      <p class="note"><a id="open" href="../explorer/">Im Objekt-Explorer öffnen</a> (englisch), um Platten, Hocker, Schirme und Bäume zu ändern.</p>`,
  },
  load: { gas: 'Gasflasche 904', water: 'Wassertank, leer', lower: 'Untere Kiste: Essen, Becher, Kaffeekocher', upper: 'Obere Kiste: Spiele, Musik', cooker: 'Gaskocher', board: 'Stangen, Lichter, Menütafel', frame: 'Tischgestell und erste Platte', leaves: '3 Tischplatten', stools: '8 Hocker', parasols: '2 Sonnenschirme, geschätzt', straps: '2 Spanngurte, geschätzt' },
  // the words in the plans
  labels: {
    gas: 'Gas', 'water, lifted': 'Wasser, erhöht', cooker: 'Kocher', cook: 'Kochplatz', 'crate with cups': 'Kiste mit Bechern', 'crate with music': 'Kiste mit Musik', chess: 'Schach', 'lights and paper flags': 'Lichter, Fähnchen',
    'water, gas behind': 'Wasser, Gas dahinter', 'cooker, far side': 'Kocher, hinten', bar: 'Theke', music: 'Musik', cups: 'Becher', 'cloth roof': 'Stoffdach', games: 'Spiel-', side: 'seite', 'cooker, lid up': 'Kocher, Deckel auf', water: 'Wasser', 'gas 904': 'Gas 904',
    'awning, lights': 'Markise, Licht', 'table 110 cm': 'Tisch 110 cm', 'gas 904, behind': 'Gas 904, hinten', 'menu board': 'Menütafel', 'leaf 1': 'Platte 1', 'leaf 2': 'Platte 2', 'leaf 3': 'Platte 3',
  },
};
