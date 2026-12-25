// Le présent, verbe par verbe : chaque verbe à toutes ses personnes (chapitres F8a, F8b et F8c).
// Les questions sont générées à partir des listes PRESENT ; la conjugaison vient de conjugate().
// La progression est enregistrée par position : ajouter un verbe seulement à la FIN d'une liste.

// ---------- conjugaison ----------
// Une terminaison d'infinitif donne les six formes ; la plus longue qui convient l'emporte (re|venir, com|prendre).
const PRESENT_IRREG = Object.fromEntries(Object.entries({
  "être": "suis es est sommes êtes sont",
  "avoir": "ai as a avons avez ont",
  "aller": "vais vas va allons allez vont",
  "faire": "fais fais fait faisons faites font",
  "enir": "iens iens ient enons enez iennent",
  "partir": "pars pars part partons partez partent",
  "sortir": "sors sors sort sortons sortez sortent",
  "mentir": "mens mens ment mentons mentez mentent",
  "sentir": "sens sens sent sentons sentez sentent",
  "dormir": "dors dors dort dormons dormez dorment",
  "servir": "sers sers sert servons servez servent",
  "vêtir": "vêts vêts vêt vêtons vêtez vêtent",
  "ouvrir": "ouvre ouvres ouvre ouvrons ouvrez ouvrent",
  "ffrir": "ffre ffres ffre ffrons ffrez ffrent",
  "cueillir": "cueille cueilles cueille cueillons cueillez cueillent",
  "bouillir": "bous bous bout bouillons bouillez bouillent",
  "courir": "cours cours court courons courez courent",
  "mourir": "meurs meurs meurt mourons mourez meurent",
  "quérir": "quiers quiers quiert quérons quérez quièrent",
  "fuir": "fuis fuis fuit fuyons fuyez fuient",
  "haïr": "hais hais hait haïssons haïssez haïssent",
  "prendre": "prends prends prend prenons prenez prennent",
  "coudre": "couds couds coud cousons cousez cousent",
  "moudre": "mouds mouds moud moulons moulez moulent",
  "soudre": "sous sous sout solvons solvez solvent",
  "indre": "ins ins int ignons ignez ignent",
  "ttre": "ts ts t ttons ttez ttent",
  "rompre": "romps romps rompt rompons rompez rompent",
  "vaincre": "vaincs vaincs vainc vainquons vainquez vainquent",
  "clure": "clus clus clut cluons cluez cluent",
  "vivre": "vis vis vit vivons vivez vivent",
  "suivre": "suis suis suit suivons suivez suivent",
  "boire": "bois bois boit buvons buvez boivent",
  "croire": "crois crois croit croyons croyez croient",
  "voir": "vois vois voit voyons voyez voient",
  "cevoir": "çois çois çoit cevons cevez çoivent",
  "devoir": "dois dois doit devons devez doivent",
  "savoir": "sais sais sait savons savez savent",
  "pouvoir": "peux peux peut pouvons pouvez peuvent",
  "mouvoir": "meus meus meut mouvons mouvez meuvent",
  "vouloir": "veux veux veut voulons voulez veulent",
  "valoir": "vaux vaux vaut valons valez valent",
  "falloir": "- - faut - - -",
  "pleuvoir": "- - pleut - - -",
  "dire": "dis dis dit disons dites disent",
  "interdire": "interdis interdis interdit interdisons interdisez interdisent",
  "lire": "lis lis lit lisons lisez lisent",
  "crire": "cris cris crit crivons crivez crivent",
  "rire": "ris ris rit rions riez rient",
  "suffire": "suffis suffis suffit suffisons suffisez suffisent",
  "uire": "uis uis uit uisons uisez uisent",
  "aître": "ais ais aît aissons aissez aissent",
  "plaire": "plais plais plaît plaisons plaisez plaisent",
  "taire": "tais tais tait taisons taisez taisent"
}).map(([k, v]) => [k, v.split(" ")]));
const PRESENT_TWO = { "asseoir": ["assieds/assois", "assieds/assois", "assied/assoit", "asseyons/assoyons", "asseyez/assoyez", "asseyent/assoient"] };
const DOUBLE_CONS = /(^|r)(appeler|jeter)$/;

// Renvoie les six personnes ; chaque personne est une liste (il paie / il paye).
function conjugate(inf) {
  if (PRESENT_TWO[inf]) return PRESENT_TWO[inf].map(f => f.split("/"));
  const key = Object.keys(PRESENT_IRREG).filter(k => inf.endsWith(k)).sort((a, b) => b.length - a.length)[0];
  if (key) return PRESENT_IRREG[key].map(f => f === "-" ? [] : [inf.slice(0, -key.length) + f]);
  const stem = inf.slice(0, -2);
  const add = (s, ends) => ends.map(e => [s + e]);
  if (inf.endsWith("ir")) return add(stem, ["is", "is", "it", "issons", "issez", "issent"]);
  if (inf.endsWith("dre")) return add(stem, ["s", "s", "", "ons", "ez", "ent"]);
  if (!inf.endsWith("er")) throw new Error("Conjugaison inconnue : " + inf);
  // Le radical change quand la terminaison est muette (je, tu, il, ils).
  let weak = [stem];
  if (/[aou]y$/.test(stem)) weak = [stem.slice(0, -1) + "i"].concat(stem.endsWith("ay") ? [stem] : []);
  else if (DOUBLE_CONS.test(inf)) weak = [stem + stem.slice(-1)];
  else if (/e[^aeiouéèêyw]$/.test(stem)) weak = [stem.replace(/e(.)$/, "è$1")];
  else if (/é[^aeiouéèêy]{1,2}$/.test(stem)) weak = [stem.replace(/é([^é]+)$/, "è$1")];
  const nous = stem.endsWith("g") ? stem + "e" : stem.endsWith("c") ? stem.slice(0, -1) + "ç" : stem;
  return ["e", "es", "e", "ons", "ez", "ent"].map((e, p) => p === 3 ? [nous + e] : p === 4 ? [stem + e] : weak.map(w => w + e));
}

const PRESENT_SUBJ = [["je"], ["tu"], ["il", "elle", "on"], ["nous"], ["vous"], ["ils", "elles"]];
const CLITIC = ["me", "te", "se", "nous", "vous", "se"];
const vowelStart = w => /^[aeiouyàâéèêëîïôûœh]/i.test(w) && !/^ha[iï]/.test(w); // haïr : h aspiré

// "s'en aller" → { base: "aller", pro: true, en: true }
function parseVerb(inf) {
  const m = inf.match(/^(?:se |s')(en )?(.+)$/);
  return m ? { base: m[2], pro: true, en: !!m[1] } : { base: inf, pro: false };
}
// Formes complètes, avec le pronom réfléchi : "me lève", "m'habille", "m'en vais".
function presentForms(inf) {
  const v = parseVerb(inf);
  return conjugate(v.base).map((fs, p) => fs.map(f => {
    if (!v.pro) return f;
    const rest = v.en ? "en " + f : f;
    return p !== 3 && p !== 4 && vowelStart(rest) ? CLITIC[p][0] + "'" + rest : CLITIC[p] + " " + rest;
  }));
}

// ---------- aide affichée après la réponse ----------
const ENDINGS = [/(e|s|x)$/, /(es|s|x)$/, /(e|t)$/, /ons$/, /ez$/, /ent$/];
const is2nd = b => b.endsWith("ir") && !PRESENT_TWO[b] && !Object.keys(PRESENT_IRREG).some(k => b.endsWith(k));
function markEnding(base, form, p) {
  if (["être", "avoir", "aller"].includes(base)) return form;
  return form.replace(is2nd(base) ? /(is|it|issons|issez|issent)$/ : ENDINGS[p], "[$&]");
}
function presentNote(base) {
  if (["être", "avoir", "aller", "faire"].includes(base)) return "Verbe irrégulier, à savoir par cœur.";
  if (PRESENT_TWO[base]) return "Deux conjugaisons possibles : **-ie-** ou **-oi-**.";
  if (base.endsWith("er")) {
    if (/ger$/.test(base)) return "-ger : on garde le **e** devant -ons.";
    if (/cer$/.test(base)) return "-cer : **ç** devant -ons.";
    if (/ayer$/.test(base)) return "-ayer : y → i devant un e muet, mais le y est accepté aussi.";
    if (/[ou]yer$/.test(base)) return "-oyer, -uyer : y → i devant un e muet.";
    if (DOUBLE_CONS.test(base)) return "La consonne double devant un e muet ; pas avec nous et vous.";
    if (/e[^aeiouéèêyw]er$/.test(base)) return "e → è devant un e muet ; pas avec nous et vous.";
    if (/é[^aeiouéèêy]{1,2}er$/.test(base)) return "é → è devant un e muet ; pas avec nous et vous.";
    return "Verbe régulier en -er.";
  }
  if (is2nd(base)) return "2e groupe : -iss- au pluriel.";
  if (/(ouvrir|ffrir|cueillir)$/.test(base)) return "En -ir, mais avec les terminaisons de parler.";
  if (/(dire)$/.test(base)) return base === "interdire" ? "Attention : vous interdi**sez** (mais vous dites)." : "Attention : vous **dites**.";
  if (/(partir|sortir|mentir|sentir|dormir|servir)$/.test(base)) return "La dernière consonne du radical disparaît au singulier.";
  if (/indre$/.test(base)) return "-indre : pas de d ; **gn** au pluriel.";
  if (/(enir|prendre)$/.test(base)) return "Trois radicaux : je, nous, ils.";
  if (/(pouvoir|vouloir|valoir)$/.test(base)) return "**-x** avec je et tu.";
  if (/(aître|plaire)$/.test(base)) return "**î** devant le t.";
  if (/ttre$/.test(base)) return "Un seul t au singulier, deux au pluriel.";
  if (/dre$/.test(base) && !/(coudre|moudre|soudre)$/.test(base)) return "-dre : pas de t avec il / elle.";
  return "";
}
function presentHelp(inf) {
  const v = parseVerb(inf), forms = presentForms(inf);
  const line = forms.map((fs, p) => {
    if (!fs.length) return "";
    const subj = p === 0 && vowelStart(fs[0]) ? "j'" : PRESENT_SUBJ[p][0] + " ";
    return subj + fs.map(f => markEnding(v.base, f, p)).join(" / ");
  }).filter(Boolean).join(", ");
  const note = presentNote(v.base);
  return `**${inf}** : ${line}.${note ? " " + note : ""}`;
}

// ---------- questions ----------
// Une ligne : [infinitif, suite de la phrase, sens en anglais, personnes (facultatif : 0 = je … 5 = ils)]
function presentItem([inf, tail, en], p, k) {
  const v = parseVerb(inf), forms = presentForms(inf)[p];
  if (!forms.length) throw new Error(`${inf} n'a pas de forme pour la personne ${p}`);
  const s = PRESENT_SUBJ[p][k % PRESENT_SUBJ[p].length];
  const subj = p === 0 && vowelStart(forms[0]) ? "J'" : s[0].toUpperCase() + s.slice(1) + " ";
  return F(`${subj}___ (${inf})${tail ? " " + tail : ""}.`, forms, presentHelp(inf), en);
}
const presentItems = rows => rows.flatMap((r, k) => (r[3] || [0, 1, 2, 3, 4, 5]).map(p => presentItem(r, p, k)));

const PRESENT = {
  base: [
    ["être", "en retard", "to be late"], ["avoir", "faim", "to be hungry"], ["aller", "au marché", "to go to the market"], ["faire", "les courses", "to do the shopping"],
    ["être", "à la maison", "to be at home"], ["avoir", "deux billets", "to have two tickets"], ["aller", "bien", "to be well"], ["faire", "du sport", "to do sport"]
  ],
  er1: [
    ["parler", "français", "to speak French"], ["aimer", "la musique", "to like music"], ["habiter", "à Lyon", "to live in Lyon"], ["travailler", "le samedi", "to work on Saturdays"],
    ["regarder", "la télé", "to watch TV"], ["écouter", "la radio", "to listen to the radio"], ["chercher", "un appartement", "to look for a flat"], ["trouver", "la solution", "to find the solution"],
    ["donner", "un conseil", "to give advice"], ["demander", "le prix", "to ask the price"], ["penser", "à demain", "to think about tomorrow"], ["cuisiner", "le dimanche", "to cook on Sundays"],
    ["préparer", "le dîner", "to prepare dinner"], ["goûter", "la sauce", "to taste the sauce"], ["dîner", "à 20 h", "to have dinner at 8 pm"], ["fermer", "la porte", "to close the door"],
    ["allumer", "la lumière", "to turn on the light"], ["porter", "un manteau", "to wear a coat"], ["laver", "la voiture", "to wash the car"], ["ajouter", "du sel", "to add salt"]
  ],
  er2: [
    ["arriver", "à midi", "to arrive at noon"], ["entrer", "dans la salle", "to enter the room"], ["rentrer", "tard", "to come home late"], ["rester", "ici", "to stay here"],
    ["monter", "au deuxième étage", "to go up to the second floor"], ["remonter", "l'escalier", "to go back up the stairs"], ["tomber", "souvent", "to fall often"], ["retourner", "en France", "to go back to France"],
    ["passer", "devant la gare", "to pass the station"], ["repasser", "demain", "to come by again tomorrow"], ["marcher", "vite", "to walk fast"], ["tourner", "à gauche", "to turn left"],
    ["visiter", "un musée", "to visit a museum"], ["quitter", "la ville", "to leave the city"], ["camper", "à la montagne", "to camp in the mountains"], ["skier", "en février", "to ski in February"],
    ["danser", "bien", "to dance well"], ["chanter", "sous la douche", "to sing in the shower"], ["jouer", "au tennis", "to play tennis"], ["sauter", "de joie", "to jump for joy"],
    ["dessiner", "un chat", "to draw a cat"], ["rencontrer", "un voisin", "to meet a neighbour"], ["inviter", "des amis", "to invite friends"], ["fêter", "la victoire", "to celebrate the victory"]
  ],
  er3: [
    ["étudier", "le droit", "to study law"], ["réviser", "la leçon", "to revise the lesson"], ["oublier", "le mot", "to forget the word"], ["expliquer", "la règle", "to explain the rule"],
    ["commander", "un café", "to order a coffee"], ["coûter", "cher", "to be expensive"], ["louer", "un studio", "to rent a studio"], ["réserver", "une table", "to book a table"],
    ["organiser", "une fête", "to organise a party"], ["réparer", "le vélo", "to repair the bike"], ["adorer", "le chocolat", "to love chocolate"], ["détester", "le bruit", "to hate noise"],
    ["manquer", "de temps", "to be short of time"], ["rater", "le bus", "to miss the bus"], ["couper", "le pain", "to cut the bread"], ["taper", "le code", "to type the code"],
    ["poster", "une lettre", "to post a letter"], ["communiquer", "par écrit", "to communicate in writing"], ["déclarer", "un vol", "to report a theft"], ["associer", "les images", "to match the pictures"],
    ["former", "une équipe", "to form a team"], ["interviewer", "un acteur", "to interview an actor"], ["tousser", "beaucoup", "to cough a lot"], ["éternuer", "au printemps", "to sneeze in spring"],
    ["utiliser", "un dictionnaire", "to use a dictionary"]
  ],
  gercer: [
    ["manger", "à midi", "to eat at noon"], ["voyager", "souvent", "to travel often"], ["nager", "bien", "to swim well"], ["ranger", "la chambre", "to tidy the bedroom"],
    ["mélanger", "les œufs", "to mix the eggs"], ["corriger", "une erreur", "to correct a mistake"], ["changer", "de train", "to change trains"], ["partager", "un dessert", "to share a dessert"],
    ["commencer", "à 9 h", "to start at 9"], ["lancer", "la balle", "to throw the ball"], ["remplacer", "un collègue", "to replace a colleague"]
  ],
  radical: [
    ["acheter", "du pain", "to buy bread"], ["peser", "les fruits", "to weigh the fruit"], ["amener", "un ami", "to bring a friend"], ["emmener", "les enfants", "to take the children"],
    ["préférer", "le thé", "to prefer tea"], ["espérer", "une réponse", "to hope for an answer"], ["répéter", "la phrase", "to repeat the sentence"],
    ["appeler", "un taxi", "to call a taxi"], ["rappeler", "plus tard", "to call back later"], ["jeter", "le papier", "to throw away the paper"],
    ["payer", "par carte", "to pay by card"], ["essayer", "une veste", "to try on a jacket"], ["envoyer", "un message", "to send a message"], ["nettoyer", "la cuisine", "to clean the kitchen"],
    ["appuyer", "sur le bouton", "to press the button"]
  ],
  ir2: [
    ["finir", "à 18 h", "to finish at 6 pm"], ["choisir", "un dessert", "to choose a dessert"], ["réussir", "l'examen", "to pass the exam"], ["réfléchir", "au problème", "to think about the problem"],
    ["remplir", "le formulaire", "to fill in the form"], ["grandir", "vite", "to grow up fast"], ["obéir", "aux règles", "to obey the rules"], ["punir", "le coupable", "to punish the culprit"],
    ["guérir", "vite", "to recover quickly"], ["bâtir", "une maison", "to build a house"], ["applaudir", "les acteurs", "to applaud the actors"], ["grossir", "un peu", "to put on a little weight"],
    ["maigrir", "un peu", "to lose a little weight"], ["vieillir", "bien", "to age well"], ["rougir", "facilement", "to blush easily"]
  ],
  ir3: [
    ["partir", "demain", "to leave tomorrow"], ["repartir", "lundi", "to leave again on Monday"], ["sortir", "ce soir", "to go out tonight"], ["dormir", "bien", "to sleep well"],
    ["servir", "le dîner", "to serve dinner"], ["sentir", "une odeur", "to smell something"], ["mentir", "rarement", "to rarely lie"], ["courir", "vite", "to run fast"],
    ["mourir", "de faim", "to be starving"], ["ouvrir", "la fenêtre", "to open the window"], ["découvrir", "la ville", "to discover the city"], ["offrir", "un cadeau", "to give a present"],
    ["souffrir", "de la chaleur", "to suffer from the heat"], ["accueillir", "les invités", "to welcome the guests"]
  ],
  venir: [
    ["venir", "de Bangkok", "to come from Bangkok"], ["revenir", "demain", "to come back tomorrow"], ["devenir", "célèbre", "to become famous", [0, 1, 2]], ["devenir", "célèbres", "to become famous", [3, 4, 5]],
    ["tenir", "la porte", "to hold the door"], ["obtenir", "un visa", "to get a visa"], ["intervenir", "dans le débat", "to step into the debate"], ["parvenir", "à un accord", "to reach an agreement"]
  ],
  modaux: [
    ["pouvoir", "entrer", "to be able to come in"], ["vouloir", "partir", "to want to leave"], ["devoir", "travailler", "to have to work"], ["savoir", "nager", "to know how to swim"],
    ["voir", "la mer", "to see the sea"], ["revoir", "ce film", "to see this film again"], ["recevoir", "un colis", "to receive a parcel"], ["apercevoir", "le phare", "to catch sight of the lighthouse"],
    ["valoir", "mieux que ça", "to be worth more than that"]
  ],
  dre: [
    ["prendre", "le métro", "to take the metro"], ["apprendre", "le français", "to learn French"], ["comprendre", "la question", "to understand the question"], ["surprendre", "le public", "to surprise the audience"],
    ["attendre", "le bus", "to wait for the bus"], ["entendre", "un bruit", "to hear a noise"], ["vendre", "la voiture", "to sell the car"], ["rendre", "le livre", "to give the book back"],
    ["répondre", "au téléphone", "to answer the phone"], ["descendre", "à la plage", "to go down to the beach"], ["redescendre", "à pied", "to go back down on foot"], ["perdre", "le match", "to lose the match"],
    ["mordre", "dans la pomme", "to bite into the apple"], ["mettre", "la table", "to set the table"], ["permettre", "cette erreur", "to allow this mistake"], ["promettre", "une surprise", "to promise a surprise"],
    ["battre", "les œufs", "to beat the eggs"]
  ],
  ire: [
    ["boire", "de l'eau", "to drink water"], ["croire", "cette histoire", "to believe this story"], ["dire", "la vérité", "to tell the truth"], ["interdire", "le téléphone", "to forbid the phone"],
    ["lire", "le journal", "to read the newspaper"], ["élire", "un président", "to elect a president"], ["écrire", "un e-mail", "to write an email"], ["décrire", "la photo", "to describe the photo"],
    ["rire", "beaucoup", "to laugh a lot"], ["sourire", "à la caméra", "to smile at the camera"], ["conduire", "prudemment", "to drive carefully"], ["produire", "du vin", "to produce wine"],
    ["traduire", "le texte", "to translate the text"], ["construire", "un pont", "to build a bridge"], ["détruire", "le mur", "to destroy the wall"], ["instruire", "les élèves", "to teach the pupils"],
    ["cuire", "des pâtes", "to cook pasta"]
  ],
  aitre: [
    ["connaître", "Paris", "to know Paris"], ["reconnaître", "cette voix", "to recognise this voice"], ["disparaître", "dans la foule", "to disappear into the crowd"], ["naître", "libre", "to be born free", [0, 1, 2]],
    ["naître", "libres", "to be born free", [3, 4, 5]], ["plaire", "au public", "to appeal to the audience"], ["vivre", "à la campagne", "to live in the countryside"], ["suivre", "le guide", "to follow the guide"],
    ["peindre", "le salon", "to paint the living room"], ["éteindre", "la lumière", "to turn off the light"], ["atteindre", "le sommet", "to reach the summit"], ["craindre", "le froid", "to fear the cold"],
    ["plaindre", "ce garçon", "to feel sorry for this boy"], ["joindre", "le médecin", "to reach the doctor"]
  ],
  rares: [
    ["conclure", "un accord", "to conclude an agreement"], ["résoudre", "le problème", "to solve the problem"], ["coudre", "un bouton", "to sew on a button"], ["moudre", "du café", "to grind coffee"],
    ["vaincre", "la peur", "to overcome fear"], ["conquérir", "le monde", "to conquer the world"], ["mouvoir", "la machine", "to move the machine"], ["vêtir", "les enfants", "to dress the children"],
    ["fuir", "le danger", "to flee danger"], ["rompre", "le silence", "to break the silence"], ["haïr", "la violence", "to hate violence"], ["bouillir", "de colère", "to seethe with anger"]
  ],
  pro1: [
    ["se lever", "à 7 h", "to get up at 7"], ["se réveiller", "tôt", "to wake up early"], ["se coucher", "tard", "to go to bed late"], ["se doucher", "le matin", "to shower in the morning"],
    ["se laver", "les mains", "to wash one's hands"], ["s'habiller", "vite", "to get dressed quickly"], ["se brosser", "les dents", "to brush one's teeth"], ["se raser", "le matin", "to shave in the morning"],
    ["se maquiller", "un peu", "to put on a little make-up"], ["se coiffer", "avant de sortir", "to do one's hair before going out"], ["se dépêcher", "", "to hurry"], ["se promener", "au parc", "to go for a walk in the park"],
    ["se balader", "en ville", "to stroll in town"], ["s'amuser", "bien", "to have fun"], ["se reposer", "le dimanche", "to rest on Sundays"], ["s'endormir", "tout de suite", "to fall asleep right away"]
  ],
  pro2: [
    ["s'appeler", "Dominique", "to be called Dominique", [0, 1, 2]], ["s'appeler", "Martin", "to be called Martin", [3, 4, 5]], ["s'asseoir", "au premier rang", "to sit in the front row"], ["s'en aller", "", "to leave, to go away"],
    ["se souvenir", "de ce jour", "to remember that day"], ["se sentir", "mieux", "to feel better"], ["se taire", "", "to keep quiet"], ["se plaindre", "du bruit", "to complain about the noise"],
    ["se mettre", "au travail", "to get down to work"], ["se rendre", "à la gare", "to go to the station"], ["s'inscrire", "à un cours", "to sign up for a class"], ["s'informer", "sur Internet", "to get information online"],
    ["se connecter", "au site", "to log in to the site"], ["se déplacer", "à vélo", "to get around by bike"], ["se garer", "ici", "to park here"], ["se blesser", "au genou", "to hurt one's knee"],
    ["se couper", "le doigt", "to cut one's finger"], ["se brûler", "la main", "to burn one's hand"], ["se casser", "la jambe", "to break one's leg"], ["se soigner", "bien", "to look after one's health"],
    ["s'inquiéter", "pour rien", "to worry about nothing"], ["s'ennuyer", "le dimanche", "to get bored on Sundays"],
    // réciproques : pluriel seulement
    ["se parler", "tous les jours", "to talk to each other every day", [3, 4, 5]], ["se téléphoner", "le soir", "to phone each other in the evening", [3, 4, 5]], ["se dire", "bonjour", "to say hello to each other", [3, 4, 5]]
  ]
};

// Verbes impersonnels, ou employés seulement à la 3e personne.
const PRESENT_IL = [
  ["falloir", "Il ___ (falloir) réserver.", "faut", "You have to book.", "Seulement avec il : il **faut**."],
  ["pleuvoir", "Il ___ (pleuvoir) beaucoup en avril.", "pleut", "It rains a lot in April.", "Seulement avec il : il **pleut**."],
  ["neiger", "Il ___ (neiger) en montagne.", "neige", "It's snowing in the mountains.", "Seulement avec il : il **neige**."],
  ["valoir", "Il ___ (valoir) mieux partir tôt.", "vaut", "It's better to leave early.", "il **vaut** mieux + infinitif."],
  ["suffire", "Il ___ (suffire) de demander.", "suffit", "You only have to ask.", "il **suffit** de + infinitif."],
  ["suffire", "Deux œufs ___ (suffire) pour cette recette.", "suffisent", "Two eggs are enough for this recipe.", "Sujet pluriel : ils **suffisent**."],
  ["avoir", "Il y ___ (avoir) deux cafés dans la rue.", "a", "There are two cafés in the street.", "**il y a** ne change pas au pluriel."],
  ["faire", "Il ___ (faire) froid ce matin.", "fait", "It's cold this morning.", "La météo : il **fait** froid, chaud, beau."],
  ["s'agir", "Il ___ (s'agir) d'une erreur.", "s'agit", "It's a mistake.", "Seulement avec il : il **s'agit** de."],
  ["geler", "Il ___ (geler) cette nuit.", "gèle", "It's freezing tonight.", "e → è : il **gèle**."],
  ["luire", "Le soleil ___ (luire) après l'orage.", "luit", "The sun shines after the storm.", "luire : il **luit**, ils **luisent**."],
  ["luire", "Les étoiles ___ (luire) dans la nuit.", "luisent", "The stars shine in the night.", "luire : il **luit**, ils **luisent**."],
  ["bouillir", "L'eau ___ (bouillir) à 100 °C.", "bout", "Water boils at 100 °C.", "bouillir : l'eau **bout**."]
].map(([, q, a, en, x]) => F(q, a, x, en));

// Un verbe par modèle, à deux personnes : [liste, infinitif]
const PRESENT_MIX = [
  ["base", "être"], ["base", "avoir"], ["base", "aller"], ["base", "faire"], ["er1", "parler"], ["gercer", "manger"], ["gercer", "commencer"], ["radical", "acheter"], ["radical", "préférer"], ["radical", "appeler"],
  ["radical", "jeter"], ["radical", "payer"], ["radical", "envoyer"], ["ir2", "finir"], ["ir3", "partir"], ["ir3", "dormir"], ["ir3", "servir"], ["ir3", "courir"], ["ir3", "mourir"], ["ir3", "ouvrir"],
  ["venir", "venir"], ["modaux", "pouvoir"], ["modaux", "vouloir"], ["modaux", "devoir"], ["modaux", "savoir"], ["modaux", "voir"], ["modaux", "recevoir"], ["dre", "prendre"], ["dre", "attendre"], ["dre", "mettre"],
  ["ire", "boire"], ["ire", "croire"], ["ire", "dire"], ["ire", "lire"], ["ire", "écrire"], ["ire", "rire"], ["ire", "conduire"], ["aitre", "connaître"], ["aitre", "vivre"], ["aitre", "suivre"],
  ["aitre", "peindre"], ["aitre", "plaire"], ["pro1", "se lever"], ["pro1", "s'habiller"], ["pro2", "s'asseoir"], ["pro2", "s'en aller"]
].flatMap(([list, inf], k) => {
  const row = PRESENT[list].find(r => r[0] === inf);
  return [k % 6, (k + 3) % 6].map(p => presentItem(row, p, k));
});

// ---------- fiches ----------
const presentTable = (...infs) => T([[""].concat(infs)].concat(["je / j'", "tu", "il / elle / on", "nous", "vous", "ils / elles"].map((s, p) =>
  [s].concat(infs.map(i => presentForms(i)[p].map(f => markEnding(parseVerb(i).base, f, p)).join(" / "))))));
const presentVerbs = (...lists) => [...new Set(lists.flatMap(l => PRESENT[l].map(r => r[0])))].join(", ");
const presentSet = (id, title, desc) => ({ id, title, desc, items: presentItems(PRESENT[id]) });

const PRESENT_TOPICS = [
{ id: "f8a", label: "F8a", title: "Conjuguer au présent : être, avoir et les verbes en -er", book: [
  H("Être, avoir, aller, faire"),
  presentTable("être", "avoir", "aller", "faire"),
  H("Verbes réguliers en -er"),
  "Radical + **-e, -es, -e, -ons, -ez, -ent**. Les terminaisons -e, -es et -ent ne se prononcent pas.",
  presentTable("parler", "aimer", "étudier"),
  "Même modèle : " + presentVerbs("er1", "er2", "er3") + ".",
  H("Verbes en -ger et -cer"),
  "Seule la forme **nous** change : *nous mang[e]ons, nous commen[ç]ons.*",
  presentTable("manger", "commencer"),
  "Même modèle : " + presentVerbs("gercer") + ".",
  H("Le radical change"),
  "Le radical change avec je, tu, il et ils. Il ne change pas avec **nous** et **vous**.",
  presentTable("acheter", "préférer", "appeler"),
  presentTable("jeter", "payer", "envoyer"),
  "Même modèle : " + presentVerbs("radical") + "."
], items: [], sets: [
  presentSet("base", "Être, avoir, aller, faire", "Les quatre verbes les plus fréquents."),
  presentSet("er1", "Verbes en -er : au quotidien", "parler, habiter, chercher, préparer…"),
  presentSet("er2", "Verbes en -er : sorties et déplacements", "arriver, rester, visiter, danser…"),
  presentSet("er3", "Verbes en -er : études, achats, travail", "étudier, réserver, oublier, louer…"),
  presentSet("gercer", "Verbes en -ger et -cer", "nous mangeons, nous commençons."),
  presentSet("radical", "Le radical change", "j'achète, je préfère, j'appelle, j'envoie.")
] },
{ id: "f8b", label: "F8b", title: "Conjuguer au présent : les verbes en -ir, -oir et -re", book: [
  H("Verbes en -ir : finir (2e groupe)"),
  presentTable("finir", "choisir"),
  "Même modèle : " + presentVerbs("ir2") + ".",
  H("Verbes en -ir : partir, courir, ouvrir"),
  presentTable("partir", "dormir", "servir"),
  presentTable("courir", "mourir", "ouvrir"),
  "Dans cette série : " + presentVerbs("ir3") + ".",
  H("Venir et tenir"),
  presentTable("venir", "tenir"),
  "Même modèle : " + presentVerbs("venir") + ".",
  H("Verbes en -oir"),
  presentTable("pouvoir", "vouloir", "devoir"),
  presentTable("savoir", "voir", "recevoir"),
  "Dans cette série : " + presentVerbs("modaux") + ".",
  H("Prendre, attendre, mettre"),
  presentTable("prendre", "attendre", "mettre"),
  "Dans cette série : " + presentVerbs("dre") + ".",
  H("Verbes en -ire"),
  presentTable("boire", "croire", "dire"),
  presentTable("lire", "écrire", "conduire"),
  W("**vous dites**, mais *vous interdisez, vous lisez.*"),
  "Dans cette série : " + presentVerbs("ire") + ".",
  H("Connaître, vivre, peindre"),
  presentTable("connaître", "vivre", "suivre"),
  presentTable("peindre", "craindre", "plaire"),
  "Dans cette série : " + presentVerbs("aitre") + ".",
  H("Verbes plus rares"),
  presentTable("conclure", "résoudre", "coudre"),
  presentTable("moudre", "vaincre", "conquérir"),
  presentTable("mouvoir", "vêtir", "fuir"),
  presentTable("rompre", "haïr", "bouillir")
], items: [], sets: [
  presentSet("ir2", "Verbes en -ir comme finir", "-is, -is, -it, -issons, -issez, -issent."),
  presentSet("ir3", "Verbes en -ir sans -iss-", "partir, dormir, courir, ouvrir…"),
  presentSet("venir", "Venir, tenir et leurs dérivés", "je viens, nous venons, ils viennent."),
  presentSet("modaux", "Verbes en -oir", "pouvoir, vouloir, devoir, savoir, voir…"),
  presentSet("dre", "Prendre, attendre, mettre", "et tous les verbes en -dre et -ttre."),
  presentSet("ire", "Verbes en -ire", "boire, dire, lire, écrire, conduire…"),
  presentSet("aitre", "Connaître, vivre, peindre", "-aître, -vre et -indre."),
  presentSet("rares", "Verbes plus rares", "résoudre, coudre, vaincre, fuir…")
] },
{ id: "f8c", label: "F8c", title: "Conjuguer au présent : pronominaux, impersonnels et révision", book: [
  H("Verbes pronominaux"),
  "Le pronom change avec le sujet : **me, te, se, nous, vous, se**. Devant une voyelle ou un h muet : **m', t', s'**.",
  presentTable("se lever", "s'habiller", "s'appeler"),
  presentTable("s'asseoir", "se souvenir", "s'en aller"),
  "Dans ces séries : " + presentVerbs("pro1", "pro2") + ".",
  H("Verbes impersonnels"),
  L(["Seulement avec **il** : *il faut, il pleut, il neige, il s'agit de.*", "**il y a** ne change pas : *il y a un café, il y a deux cafés.*", "**il vaut mieux** et **il suffit de** + infinitif."])
], items: [], sets: [
  presentSet("pro1", "Pronominaux : la journée", "se lever, s'habiller, se coucher…"),
  presentSet("pro2", "Pronominaux : autres verbes", "s'appeler, s'asseoir, s'en aller, se souvenir…"),
  { id: "il", title: "Verbes impersonnels", desc: "il faut, il pleut, il y a, il vaut mieux.", items: PRESENT_IL },
  { id: "mix", title: "Grand mélange", desc: "Un verbe de chaque modèle, dans le désordre.", items: PRESENT_MIX }
] }
];

PRESENT_TOPICS.forEach(t => {
  t.group = "base";
  BOOK[t.id] = t.book;
  EXTRA_SETS[t.id] = t.sets;
});
TOPICS.splice(TOPICS.findIndex(t => t.id === "f8") + 1, 0, ...PRESENT_TOPICS);
