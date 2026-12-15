// Vocabulary transcribed from the five A1 sessions in “Build Memorization App”.
// Each row: French | English | visual cue | French example | English example | optional id.
const VOCAB_SEED = (() => {
  const entries = [];
  const photos = {
    "une poire": "pear", "une pêche": "peach", "des framboises": "raspberries", "du raisin": "grapes",
    "le petit-déjeuner": "breakfast", "un verre": "glass", "une fourchette": "fork",
    "une boulangerie": "bakery", "un manteau": "coat", "un jean": "jeans", "une rue": "street",
    "une piste cyclable": "bike-lane", "une pomme": "apple", "une carotte": "carrot",
    "une baguette": "baguette", "le saumon": "salmon", "une carafe d’eau": "pitcher", "une assiette": "plate",
    "un café": "cafe", "un marché": "market", "une écharpe": "scarf", "une robe": "dress",
    "la mairie / l’hôtel de ville": "town-hall", "la campagne": "countryside"
  };
  function add(session, category, lines) {
    for (const line of lines.trim().split("\n")) {
      const [fr, en, emoji, example, exampleEn, id] = line.split("|");
      const photo = photos[fr];
      entries.push({ session: String(session), category, fr, en, emoji, example, exampleEn, id,
        image: photo ? `assets/vocab/${photo}.webp` : "" });
    }
  }
  add(1, "Les fruits", `
une poire|A pear|🍐
une pêche|A peach|🍑
des framboises|Raspberries|🫐
du raisin|Grapes|🍇
une orange|An orange|🍊
un ananas|A pineapple|🍍
des fraises|Strawberries|🍓
des cerises|Cherries|🍒
un citron|A lemon|🍋
une pomme|An apple|🍎
un abricot|An apricot|🍑
une banane|A banana|🍌
`);
  add(1, "Les légumes", `
un poireau|A leek|🌱
une pomme de terre|A potato|🥔
une carotte|A carrot|🥕
des haricots verts|Green beans|🫛
une tomate|A tomato|🍅
des champignons|Mushrooms|🍄
une courgette|A zucchini / courgette|🥒
un poivron|A bell pepper|🫑
de l’ail|Garlic|🧄
un oignon|An onion|🧅
une salade verte|A green salad|🥬
un chou-fleur|A cauliflower|🥦
`);
  add(1, "Les céréales et le pain", `
des céréales|Cereals / grains|🌾
du riz|Rice|🍚
des pâtes|Pasta|🍝
des lentilles|Lentils|🥣
de la semoule|Semolina|🌾
de la farine|Flour|🌾
du pain|Bread|🍞
une baguette|A baguette|🥖
un gâteau|A cake|🎂
une tarte|A tart|🥧
des viennoiseries|Breakfast pastries|🥐
`);
  add(1, "Les fruits de mer et les poissons", `
les crevettes|Shrimp|🦐
les moules|Mussels|🦪
le saumon|Salmon|🐟
le thon|Tuna|🐟
`);
  add(1, "La charcuterie", `
le jambon|Ham|🍖
le pâté|Pâté|🍽️
le saucisson|Dry cured sausage|🥓
`);
  add(1, "La viande et les œufs", `
le poulet|Chicken|🍗
le bœuf|Beef|🥩
le porc|Pork|🐖
le mouton|Sheep / mutton|🐑
l’agneau|Lamb|🐑
les œufs|Eggs|🥚
`);
  add(2, "Les repas", `
le petit-déjeuner|Breakfast|🍳
le déjeuner|Lunch (noun)|🥗
déjeuner|To have lunch|🥗|||2--dejeuner-verb
un repas|A meal|🍽️
le dîner|Dinner (noun)|🍽️
dîner|To have dinner|🍽️|||2--diner-verb
un croissant|A croissant|🥐
`);
  add(2, "La table", `
un verre|A drinking glass|🥛
une carafe d’eau|A jug of water|💧
une fourchette|A fork|🍴
un couteau|A knife|🔪
une petite cuillère|A teaspoon|🥄
une cuillère à soupe|A soup spoon|🥄
une assiette|A plate|🍽️
une serviette|A napkin|🍽️
une tasse|A cup|☕
les couverts|Cutlery|🍴
`);
  add(2, "Les lieux", `
sortir|To go out|🚶
un café|A café|☕
une cafétéria|A cafeteria|🍽️
à la maison|At home|🏠
à emporter|Takeaway / to go|🥡
un bar|A bar|🍸
un restaurant|A restaurant|🍽️
`);
  add(2, "Au restaurant", `
boire|To drink|🥤|Je mange et je bois.
manger|To eat|🍽️|Je mange et je bois.
du vin|Wine|🍷
une bière|A beer|🍺
une table|A table|🍽️
réserver|To reserve / book|📅|Je réserve une table.|I’m booking a table.
les clients|Customers|👥
le menu|A menu|📋|Je lis le menu.|I’m reading the menu.
choisir|To choose|👉|Je choisis un plat.|I’m choosing a dish.
les plats|Dishes (food)|🍲
commander|To order food|📝|Je commande du poulet.|I’m ordering chicken.
un serveur|A waiter|🍽️
une serveuse|A waitress|🍽️
servir|To serve|🍽️|Le serveur sert le repas.|The waiter serves the meal.
l’addition|The bill / check|🧾|L’addition, s’il vous plaît.|The bill, please.
payer|To pay|💳|Je paie l’addition.|I’m paying the bill.
`);
  add(3, "Les lieux", `
une boutique|A boutique / small shop|🛍️
un magasin de vêtements|A clothing store|👕
une épicerie|A grocery shop|🛒
une boucherie-charcuterie|A butcher’s and deli shop|🥩
une boulangerie|A bakery|🥖|Je vais à la boulangerie pour acheter du pain.|I go to the bakery to buy bread.
une librairie|A bookshop|📚
une pharmacie|A pharmacy|💊
un supermarché|A supermarket|🛒|Je fais les courses au supermarché.|I do the grocery shopping at the supermarket.
un centre commercial|A shopping mall|🛍️
un marché|An open-air market|🥕
une place|A town square|🏘️
un magasin|A shop / store|🛍️
`);
  add(3, "Les produits et les courses", `
des produits frais|Fresh products|🥬
de la nourriture|Food|🍲
des produits pour l’hygiène|Hygiene products|🧴
le ménage|Housework / household cleaning|🧽
à l’extérieur de la ville|Outside the city|🏙️
la caisse|The checkout / cash register|💳
les courses|Groceries / shopping|🛒
`);
  add(3, "Les personnes", `
un vendeur|A salesperson (male)|🛍️
une vendeuse|A salesperson (female)|🛍️
un client|A customer (male)|🛒
un caissier|A cashier (male)|💳
une caissière|A cashier (female)|💳
un marchand|A market trader (male)|🥕
une marchande|A market trader (female)|🥕
un marchand de fruits et légumes|A fruit and vegetable seller|🍐
les commerçants|Shopkeepers / retailers|🏪
les propriétaires|The owners|🔑
un boucher|A butcher (male)|🥩|Le boucher prépare et vend de la viande.|The butcher prepares and sells meat.
une bouchère|A butcher (female)|🥩
un boulanger|A baker (male)|🥖
une boulangère|A baker (female)|🥖
un poissonnier|A fishmonger (male)|🐟|Le poissonnier vend du poisson.|The fishmonger sells fish.
une poissonnière|A fishmonger (female)|🐟
`);
  add(3, "Faire les courses", `
acheter|To buy|🛍️
vendre|To sell|🏷️
travailler|To work|💼
s’occuper de|To take care of / look after|🤲
passer à la caisse|To go to the checkout|💳|Les clients passent à la caisse.|The customers go to the checkout.
`);
  add(4, "Les vêtements", `
un manteau|A coat|🧥
un survêtement|A tracksuit|🏃
une veste|A jacket|🧥
un jean|Jeans|👖
un T-shirt|A T-shirt|👕
un pull|A sweater|🧶|Il me va bien, ce pull ?|Does this sweater suit me?
un pantalon|Trousers|👖
une chemise|A button-up shirt|👔
une jupe|A skirt|👗
un collant|Tights|🩰
une robe|A dress|👗
un costume|A suit|🤵
un blouson|A short jacket|🧥|Un blouson en cuir.|A leather jacket.
les sous-vêtements|Underwear|🩲
un soutien-gorge|A bra|👙
une culotte|Women’s underwear / panties|🩲
un slip|Men’s briefs|🩲
des chaussettes|Socks|🧦
un caleçon|Boxer shorts|🩳
`);
  add(4, "Les accessoires", `
les accessoires|Accessories|👜
un chapeau|A hat|👒
un bonnet|A beanie / woolly hat|🧶
une casquette|A cap|🧢
une écharpe|A scarf|🧣
des gants|Gloves|🧤
une ceinture|A belt|👖
un parapluie|An umbrella|☂️
des lunettes de soleil|Sunglasses|🕶️
une montre|A wristwatch|⌚
un sac à main|A handbag|👜
un sac à dos|A backpack|🎒
une cravate|A tie|👔
`);
  add(4, "Les couleurs", `
rouge|Red|🟥
bleu / bleue|Blue|🟦
vert / verte|Green|🟩|Une robe verte. / Un pantalon vert.|A green dress. / Green trousers.
noir / noire|Black|⬛
orange|Orange|🟧
blanc / blanche|White|⬜|Une chemise blanche. / Un pull blanc.|A white shirt. / A white sweater.
gris / grise|Gray|🩶
marron|Brown|🟫
jaune|Yellow|🟨
rose|Pink|🩷
violet / violette|Purple|🟪
`);
  add(4, "Les matières et les styles", `
le coton|Cotton|🧵|Un T-shirt en coton.|A cotton T-shirt.
la laine|Wool|🧶|Un pull en laine.|A wool sweater.
le cuir|Leather|🧥|Un sac en cuir.|A leather bag.
à la mode|Fashionable / in fashion|✨
chic|Chic / stylish|✨
élégant / élégante|Elegant|✨
léger / légère|Lightweight|🪶
chaud / chaude|Warm|☀️
`);
  add(4, "En magasin", `
une taille|Clothing size|📏
une pointure|Shoe size|👞
essayer|To try on|🪞
les soldes|The sales (discount period)|🏷️
les soldes d’été|The summer sales|🏷️
les soldes d’hiver|The winter sales|🏷️
une réduction|A discount / price reduction|🏷️
moins cher|Cheaper / less expensive|🏷️
s’habiller|To get dressed|👕
porter|To wear / carry|👚
mettre|To put on|🧥
un homme|A man|👨
une femme|A woman|👩
un enfant|A child|🧒
un bébé|A baby|👶
un modèle|A style / model|🛍️
`);
  add(4, "Pour communiquer", `
Quelle est votre taille ?|What is your size?|📏
Je fais du 38.|I wear size 38.|📏
Le 42 est trop grand.|Size 42 is too big.|📏
Je vous amène du 40.|I’ll bring you a size 40.|🛍️
Il me va bien, ce pull ?|Does this sweater suit me?|🧶
Il te va très bien !|It suits you very well!|👍
Ce jean ne me va pas du tout !|These jeans don’t suit me at all!|👖
Vous voulez essayer un autre modèle ?|Would you like to try another style?|🪞
Je voudrais échanger un T-shirt. Il est trop grand.|I’d like to exchange a T-shirt. It’s too big.|👕
Bien sûr, vous avez le ticket de caisse ?|Of course, do you have the receipt?|🧾
`);
  add(5, "Dans la ville", `
une ville|A city / town|🏙️
un quartier|A neighborhood / district|🏘️
animé / animée|Lively / bustling|👥
le centre-ville|The city center / downtown|🏙️
calme|Quiet / calm|🤫
loin du centre|Far from downtown|📍
la banlieue|The suburbs|🏘️
une avenue|An avenue|🛣️
une place|A town square|⛲
un boulevard|A boulevard|🛣️
un bâtiment|A building|🏢
une rue|A street|🚶
un pont|A bridge|🌉
un carrefour|An intersection / crossroads|🚦
un immeuble|An apartment building|🏢
un parc|A park|🌳
un appartement|An apartment|🏢
la circulation|Road traffic|🚦
des embouteillages|Traffic jams (formal term)|🚙
des bouchons|Traffic jams (everyday term)|🚗|Je suis dans les bouchons.|I’m stuck in traffic.
avancer|To move forward|➡️
la pollution|Pollution|🏭
polluer|To pollute|🏭
le bruit|Noise|🔊
silencieux / silencieuse|Silent / quiet|🤫
un marché|An open-air market|🥕
un supermarché|A supermarket|🛒
un magasin de vêtements|A clothing store|👕
un magasin de chaussures|A shoe store|👟
un centre commercial|A shopping mall|🛍️
des produits ménagers|Household cleaning products|🧽
`);
  add(5, "Les lieux", `
une école|A school|🏫
un hôpital|A hospital|🏥
la mairie / l’hôtel de ville|The town hall|🏛️|Où se trouve la mairie ?|Where is the town hall?
une carte d’identité|An identity card|🪪
un passeport|A passport|🛂
une église|A church|⛪
un temple|A temple|🛕
une mosquée|A mosque|🕌
une synagogue|A synagogue|🕍
la Poste|The post office|📮
une lettre|A letter|✉️
un colis|A parcel / package|📦
envoyer|To send|📬
la préfecture|The prefecture|🏛️
un titre de séjour|A residence permit|🪪
un commissariat|A police station|🚓
la police|The police|👮
déclarer un vol|To report a theft|🚓
`);
  add(5, "Se déplacer", `
se déplacer|To get around / travel|🚶
un passager / une passagère|A passenger|🚌
monter|To get on a vehicle|⬆️
un tram / un tramway|A tram|🚋
descendre|To get off a vehicle|⬇️
un bus|A bus|🚌
un piéton|A pedestrian|🚶
à pied|On foot|🚶
un trottoir|A sidewalk / pavement|🚶
traverser|To cross|↔️
un passage piéton|A pedestrian crossing|🚸
un cycliste|A cyclist|🚴
rouler|To ride / drive along|🚲
une piste cyclable|A bicycle lane|🚲
un automobiliste|A motorist|🚗
en voiture|By car|🚗
une bouche de métro|A metro entrance|Ⓜ️
entrer|To enter|🚪
sortir|To go out / exit|🚪
l’heure de pointe|Rush hour|⏰
`);
  add(5, "La campagne", `
la campagne|The countryside|🏞️
un village|A village|🏡
un champ|A field|🌾
la forêt / les bois|The forest / woods|🌲
une ferme|A farm|🚜
les animaux de la ferme|Farm animals|🐄
les arbres|Trees|🌳
un chemin|A path|🥾
les fleurs|Flowers|🌷
la nature|Nature|🌿
vivre à la campagne|To live in the countryside|🏡
la pelouse|A lawn|🌱
se promener / se balader|To go for a walk|🚶
marcher|To walk|🚶
`);
  add(5, "Pour communiquer", `
On va se balader ?|Shall we go for a walk?|🚶
Avec plaisir !|With pleasure!|😊
Où se trouve la mairie, s’il vous plaît ?|Where is the town hall, please?|🏛️
Prenez la rue à droite.|Take the street on the right.|➡️
Traversez le pont.|Cross the bridge.|🌉
Tournez à gauche.|Turn left.|⬅️
Je crois qu’on est perdus !|I think we’re lost!|🗺️
Je suis dans les bouchons.|I’m stuck in traffic.|🚗
J’ai loué un vélo pour un an.|I rented a bicycle for a year.|🚲
Vous vous mariez à l’église ?|Are you getting married in church?|⛪
`);
  return entries;
})();
