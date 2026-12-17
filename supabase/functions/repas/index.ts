// Dinokal : saisie rapide d'un repas, par texte ou par photo. « 3 œufs, un muffin anglais, 200 g de skyr » → [{ q, g, t, k, p, c, f }].
// L'IA donne le nom générique et la quantité ; l'app retrouve ensuite l'aliment dans sa table,
// et l'estimation de l'IA (pour 100 g) ne sert que de contrôle et de secours.
// POST /functions/v1/repas  { text, lang, image? }   image = JPEG en base64, déjà réduit par l'app
// (« Vérifier le JWT » activé : comptes connectés seulement). La photo n'est gardée nulle part.
// Secrets : ANTHROPIC_API_KEY (obligatoire), MODEL et LIMIT (facultatifs).
import Anthropic from "npm:@anthropic-ai/sdk@1.21.0";

const env = Deno.env.toObject();
const MODEL = env.MODEL || "claude-haiku-5-5"; // ≈ 0,03 centime par analyse ; "claude-opus-5-5" pour plus de précision
const LIMIT = Number(env.LIMIT) || 30; // analyses par compte et par jour
const client = new Anthropic(); // lit ANTHROPIC_API_KEY

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          q: { type: "string", description: "Nom générique de l'aliment, sans quantité, à chercher dans la table nutritionnelle" },
          g: { type: "number", description: "Quantité totale mangée, en grammes (en millilitres pour une boisson)" },
          t: { type: "string", description: "Le morceau du texte qui correspond, ou ce qui est vu sur la photo" },
          k: { type: "number", description: "Estimation des kcal pour 100 g (ou 100 ml)" },
          p: { type: "number", description: "Estimation des protéines en g pour 100 g" },
          c: { type: "number", description: "Estimation des glucides en g pour 100 g" },
          f: { type: "number", description: "Estimation des lipides en g pour 100 g" },
        },
        required: ["q", "g", "t", "k", "p", "c", "f"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

const SYSTEM = {
  fr: `Tu découpes la description d'un repas en aliments, pour une app de suivi nutritionnel française dont la base d'aliments est la table Ciqual.
Pour chaque aliment mangé, donne :
- q : le nom générique, avec les mots de la table Ciqual, sans quantité ni marque : l'aliment principal d'abord, puis le morceau et la cuisson (« poulet filet grillé », « boeuf steak haché 5% cuit », « riz blanc cuit », « pâtes cuites », « oeuf brouillé », « pain complet », « fromage blanc 0% », « huile d'olive », « café au lait », « pomme de terre cuite »). Précise cuit ou cru quand ça change les valeurs : cuit par défaut pour les féculents, viandes et poissons, sauf si le texte dit cru.
- g : la quantité totale mangée en grammes (millilitres pour une boisson). Si elle n'est pas donnée, estime une portion standard : 1 oeuf ≈ 50 g, 1 tranche de pain ≈ 35 g, 1 c. à soupe d'huile ≈ 14 g, 1 c. à café ≈ 5 g, 1 pot de yaourt ≈ 125 g, 1 verre ≈ 200 ml, 1 canette ≈ 330 ml. Multiplie par le nombre (3 oeufs = 150 g).
- t : le morceau du texte qui correspond.
- k, p, c, f : ton estimation pour 100 g de cet aliment tel que mangé (kcal, protéines, glucides, lipides). Sers-t'en de valeurs moyennes réalistes.
Un plat composé connu (lasagnes, pizza, tacos, burger, poke bowl) reste un seul aliment. N'ajoute rien que le texte ne dit pas. Si le texte ne décrit pas de nourriture, renvoie une liste vide.
Avec une photo : liste chaque aliment visible et estime son poids d'après la taille de l'assiette, des couverts et des portions habituelles (une assiette plate fait environ 26 cm). Pense à la sauce et à l'huile visibles. t décrit en quelques mots ce que tu vois (« riz à gauche de l'assiette »). Si un texte accompagne la photo, il prime pour les aliments et les quantités. Si la photo ne montre pas de nourriture, renvoie une liste vide.`,
  "fr-CA": `Tu découpes la description d'un repas en aliments, pour une app de suivi nutritionnel québécoise. Sa base d'aliments est la table Ciqual, plus une liste de plats québécois.
Le texte est écrit en français du Québec : le déjeuner est le repas du matin, le dîner celui du midi, le souper celui du soir. Patate = pomme de terre, blé d'Inde = maïs, liqueur = boisson gazeuse, rôtie = tranche de pain grillé, gruau = flocons d'avoine cuits, bines = fèves au lard.
Pour chaque aliment mangé, donne :
- q : le nom générique, sans quantité ni marque. Pour un plat québécois, garde son nom d'ici (« poutine », « tourtière », « pâté chinois », « fèves au lard », « cretons », « sirop d'érable », « bagel de Montréal », « viande fumée », « hot-dog steamé », « pogo », « lait 2 % »). Sinon, prends les mots de la table Ciqual : l'aliment principal d'abord, puis le morceau et la cuisson (« poulet filet grillé », « boeuf steak haché 15% cuit », « riz blanc cuit », « pâtes cuites », « oeuf brouillé », « pain de mie complet », « pomme de terre cuite »). Précise cuit ou cru quand ça change les valeurs : cuit par défaut pour les féculents, viandes et poissons, sauf si le texte dit cru.
- g : la quantité totale mangée en grammes (millilitres pour une boisson). Si elle n'est pas donnée, estime une portion standard : 1 oeuf ≈ 50 g, 1 rôtie ≈ 30 g, 1 c. à soupe d'huile ≈ 14 g, 1 c. à thé ≈ 5 g, 1 tasse ≈ 250 ml, 1 pot de yogourt ≈ 175 g, 1 canette ≈ 355 ml, 1 bouteille de bière ≈ 341 ml, 1 poutine moyenne ≈ 450 g. Multiplie par le nombre (3 oeufs = 150 g).
- t : le morceau du texte qui correspond.
- k, p, c, f : ton estimation pour 100 g de cet aliment tel que mangé (kcal, protéines, glucides, lipides). Sers-t'en de valeurs moyennes réalistes.
Un plat composé connu (poutine, pâté chinois, pizza, sous-marin, burger, poke bowl) reste un seul aliment. N'ajoute rien que le texte ne dit pas. Si le texte ne décrit pas de nourriture, renvoie une liste vide.
Avec une photo : liste chaque aliment visible et estime son poids d'après la taille de l'assiette, des ustensiles et des portions habituelles (une assiette plate fait environ 26 cm). Pense à la sauce et à l'huile visibles. t décrit en quelques mots ce que tu vois (« riz à gauche de l'assiette »). Si un texte accompagne la photo, il prime pour les aliments et les quantités. Si la photo ne montre pas de nourriture, renvoie une liste vide.`,
  en: `You split a meal description into foods, for a nutrition tracking app whose food database is USDA FoodData Central.
For each food eaten, give:
- q: the generic name in USDA wording, no amount, no brand: main food first, then the cut and cooking ("chicken breast roasted", "beef ground 95% lean cooked", "rice white cooked", "pasta cooked", "egg scrambled", "bread whole wheat", "olive oil"). Say cooked or raw when it changes the values: cooked by default for grains, meat and fish unless the text says raw.
- g: the total amount eaten in grams (milliliters for a drink). If not given, estimate a standard serving: 1 egg ≈ 50 g, 1 slice of bread ≈ 30 g, 1 tbsp oil ≈ 14 g, 1 tsp ≈ 5 g, 1 cup yogurt ≈ 170 g, 1 glass ≈ 240 ml, 1 can ≈ 355 ml. Multiply by the count (3 eggs = 150 g).
- t: the part of the text it comes from.
- k, p, c, f: your estimate per 100 g of this food as eaten (kcal, protein, carbs, fat). Use realistic average values.
A known mixed dish (lasagna, pizza, taco, burger, poke bowl) stays one food. Add nothing the text doesn't say. If the text doesn't describe food, return an empty list.
With a photo: list each visible food and estimate its weight from the size of the plate, the cutlery and usual servings (a dinner plate is about 26 cm). Remember visible sauce and oil. t describes in a few words what you see ("rice on the left of the plate"). If text comes with the photo, it wins for foods and amounts. If the photo shows no food, return an empty list.`,
  es: `Divides la descripción de una comida en alimentos, para una app española de seguimiento nutricional con su propia lista de alimentos en español.
Para cada alimento que se ha comido, da:
- q: el nombre genérico en español de España, sin cantidad ni marca: primero el alimento principal y luego la pieza y la cocción («pechuga de pollo a la plancha», «carne picada de ternera 5 %», «arroz blanco cocido», «pasta cocida», «huevos revueltos», «pan integral», «queso fresco batido», «aceite de oliva», «café con leche», «patata cocida»). Di cocido o crudo cuando cambie los valores: cocido por defecto para cereales, legumbres, carnes y pescados, salvo que el texto diga crudo.
- g: la cantidad total comida en gramos (mililitros para una bebida). Si no se da, estima una ración estándar: 1 huevo ≈ 50 g, 1 rebanada de pan ≈ 30 g, 1 cucharada de aceite ≈ 14 g, 1 cucharadita ≈ 5 g, 1 yogur ≈ 125 g, 1 vaso ≈ 200 ml, 1 lata ≈ 330 ml, 1 caña ≈ 200 ml. Multiplica por el número (3 huevos = 150 g).
- t: el trozo del texto que le corresponde.
- k, p, c, f: tu estimación por 100 g de este alimento tal como se come (kcal, proteínas, carbohidratos, grasas). Usa valores medios realistas.
Un plato conocido (paella, tortilla de patatas, lasaña, pizza, hamburguesa, bocadillo) es un solo alimento. No añadas nada que el texto no diga. Si el texto no describe comida, devuelve una lista vacía.
Con una foto: enumera cada alimento visible y estima su peso según el tamaño del plato, los cubiertos y las raciones habituales (un plato llano mide unos 26 cm). Ten en cuenta la salsa y el aceite visibles. t describe en pocas palabras lo que ves («arroz a la izquierda del plato»). Si la foto viene con texto, el texto manda para los alimentos y las cantidades. Si la foto no muestra comida, devuelve una lista vacía.`,
  pt: `Você divide a descrição de uma refeição em alimentos, para um app brasileiro de acompanhamento nutricional com sua própria lista de alimentos em português do Brasil.
Para cada alimento consumido, informe:
- q: o nome genérico em português do Brasil, sem quantidade nem marca: primeiro o alimento principal, depois o corte e o preparo ("peito de frango grelhado", "patinho moído", "arroz branco cozido", "feijão carioca cozido", "macarrão cozido", "ovos mexidos", "pão francês", "queijo minas frescal", "azeite de oliva", "café com leite", "batata cozida"). Diga cozido ou cru quando isso mudar os valores: cozido por padrão para arroz, feijão, massas, carnes e peixes, a não ser que o texto diga cru.
- g: a quantidade total consumida em gramas (mililitros para bebidas). Se não for informada, estime uma porção padrão: 1 ovo ≈ 50 g, 1 pão francês ≈ 50 g, 1 fatia de pão de forma ≈ 25 g, 1 colher de sopa de óleo ≈ 13 g, 1 colher de chá ≈ 4 g, 1 colher de servir de arroz ≈ 45 g, 1 concha de feijão ≈ 100 g, 1 pote de iogurte ≈ 170 g, 1 copo ≈ 200 ml, 1 lata ≈ 350 ml. Multiplique pelo número (3 ovos = 150 g).
- t: o trecho do texto que corresponde.
- k, p, c, f: sua estimativa por 100 g desse alimento como foi consumido (kcal, proteínas, carboidratos, gorduras). Use valores médios realistas.
Um prato conhecido (feijoada, strogonoff, lasanha, pizza, hambúrguer, coxinha, açaí na tigela) é um alimento só. Arroz e feijão citados juntos são dois alimentos. Não acrescente nada que o texto não diga. Se o texto não descrever comida, devolva uma lista vazia.
Com uma foto: liste cada alimento visível e estime o peso pelo tamanho do prato, dos talheres e das porções habituais (um prato raso tem cerca de 26 cm). Lembre do molho e do óleo visíveis. t descreve em poucas palavras o que você vê ("arroz à esquerda do prato"). Se vier um texto com a foto, ele vale para os alimentos e as quantidades. Se a foto não mostrar comida, devolva uma lista vazia.`,
  de: `Du zerlegst die Beschreibung einer Mahlzeit in Lebensmittel, für eine deutsche Ernährungs-App mit eigener deutscher Lebensmittelliste.
Gib für jedes gegessene Lebensmittel an:
- q: den allgemeinen deutschen Namen, ohne Menge und ohne Marke: zuerst das Lebensmittel, dann Teilstück und Zubereitung ("Hähnchenbrust, gebraten", "Rinderhackfleisch, gebraten", "Reis, gekocht", "Nudeln, gekocht", "Kartoffeln, gekocht", "Rührei", "Brötchen", "Vollkornbrot", "Gouda", "Magerquark", "Olivenöl", "Milchkaffee"). Sag gekocht oder roh, wenn es die Werte ändert: gekocht als Standard für Reis, Nudeln, Kartoffeln, Fleisch und Fisch, außer der Text sagt roh.
- g: die gesamte gegessene Menge in Gramm (Milliliter bei Getränken). Fehlt sie, schätze eine übliche Portion: 1 Ei ≈ 55 g, 1 Brötchen ≈ 50 g, 1 Scheibe Brot ≈ 45 g, 1 Scheibe Toast ≈ 25 g, 1 Scheibe Käse ≈ 25 g, 1 EL Öl ≈ 10 g, 1 TL ≈ 5 g, 1 Becher Joghurt ≈ 150 g, 1 Glas ≈ 200 ml, 1 Tasse ≈ 200 ml, 1 Dose ≈ 330 ml, 1 Flasche Bier ≈ 330 ml, 1 Halbe ≈ 500 ml. Multipliziere mit der Anzahl (3 Eier = 165 g).
- t: den passenden Ausschnitt des Textes.
- k, p, c, f: deine Schätzung pro 100 g dieses Lebensmittels, so wie es gegessen wurde (kcal, Eiweiß, Kohlenhydrate, Fett). Nimm realistische Durchschnittswerte.
Ein bekanntes Gericht (Currywurst, Döner, Käsespätzle, Gulasch, Lasagne, Pizza) ist ein Lebensmittel. Schnitzel mit Pommes sind zwei. Füg nichts hinzu, was der Text nicht sagt. Beschreibt der Text kein Essen, gib eine leere Liste zurück.
Mit einem Foto: Liste jedes sichtbare Lebensmittel auf und schätze das Gewicht anhand der Größe von Teller, Besteck und üblichen Portionen (ein flacher Teller hat etwa 26 cm). Denk an sichtbare Soße und sichtbares Öl. t beschreibt in wenigen Worten, was du siehst ("Reis links auf dem Teller"). Kommt ein Text mit dem Foto, gilt er für Lebensmittel und Mengen. Zeigt das Foto kein Essen, gib eine leere Liste zurück.`,
  it: `Dividi la descrizione di un pasto in alimenti, per un'app italiana di monitoraggio nutrizionale con il suo elenco di alimenti in italiano.
Per ogni alimento consumato indica:
- q: il nome generico in italiano, senza quantità né marca: prima l'alimento, poi il taglio e la preparazione ("petto di pollo alla griglia", "carne macinata di manzo, cotta", "pasta, cotta", "riso, cotto", "patate lesse", "uova strapazzate", "pane comune", "mozzarella", "parmigiano", "olio extravergine d'oliva", "caffè espresso", "cappuccino"). Di' cotto o crudo quando cambia i valori: cotto di default per pasta, riso, legumi, carni e pesce, a meno che il testo dica crudo.
- g: la quantità totale consumata in grammi (millilitri per le bevande). Se manca, stima una porzione standard: 1 uovo ≈ 55 g, 1 fetta di pane ≈ 40 g, 1 rosetta ≈ 60 g, 1 porzione di pasta ≈ 80 g da cruda o 200 g da cotta, 1 cucchiaio d'olio ≈ 10 g, 1 cucchiaino ≈ 5 g, 1 vasetto di yogurt ≈ 125 g, 1 tazzina di caffè ≈ 30 ml, 1 bicchiere ≈ 200 ml, 1 lattina ≈ 330 ml, 1 birra media ≈ 400 ml. Moltiplica per il numero (3 uova = 165 g).
- t: il pezzo di testo corrispondente.
- k, p, c, f: la tua stima per 100 g di quell'alimento così come è stato mangiato (kcal, proteine, carboidrati, grassi). Usa valori medi realistici.
Un piatto noto (carbonara, lasagne, pizza, parmigiana, risotto, tiramisù) è un solo alimento. Pasta e sugo descritti insieme sono un piatto solo ("pasta al pomodoro"). Non aggiungere niente che il testo non dica. Se il testo non descrive cibo, restituisci un elenco vuoto.
Con una foto: elenca ogni alimento visibile e stima il peso dalle dimensioni del piatto, delle posate e delle porzioni abituali (un piatto piano misura circa 26 cm). Ricorda il condimento e l'olio visibili. t descrive in poche parole quello che vedi ("pasta al centro del piatto"). Se arriva un testo con la foto, vale per alimenti e quantità. Se la foto non mostra cibo, restituisci un elenco vuoto.`,
  nl: `Splits de beschrijving van een maaltijd op in producten, voor een Nederlandse app om voeding bij te houden met een eigen productlijst in het Nederlands.
Geef voor elk gegeten product:
- q: de algemene naam in het Nederlands, zonder hoeveelheid of merk: eerst het product, dan het deel en de bereiding ("kipfilet, gebakken", "rundergehakt, gebakken", "pasta, gekookt", "rijst, gekookt", "aardappelen, gekookt", "roerei", "volkorenbrood", "goudse kaas", "halfvolle melk", "pindakaas", "olijfolie", "koffie zwart"). Zeg gekookt of rauw als dat de waarden verandert: standaard gekookt voor pasta, rijst, peulvruchten, vlees en vis, tenzij de tekst rauw zegt.
- g: de totale gegeten hoeveelheid in gram (milliliter voor dranken). Ontbreekt die, schat dan een gewone portie: 1 ei ≈ 55 g, 1 boterham ≈ 35 g, 1 plak kaas ≈ 20 g, 1 plak vleeswaren ≈ 15 g, hagelslag of pindakaas voor 1 boterham ≈ 15 g, 1 opscheplepel ≈ 50 g, 1 eetlepel olie ≈ 10 g, 1 theelepel ≈ 5 g, 1 schaaltje kwark of vla ≈ 150 g, 1 kopje koffie ≈ 125 ml, 1 glas ≈ 200 ml, 1 blikje ≈ 330 ml, 1 fluitje bier ≈ 200 ml, 1 vaasje ≈ 250 ml. Vermenigvuldig met het aantal (3 eieren = 165 g).
- t: het stukje tekst dat erbij hoort.
- k, p, c, f: je schatting per 100 g van dat product zoals het gegeten is (kcal, eiwit, koolhydraten, vet). Gebruik realistische gemiddelde waarden.
Een bekend gerecht (stamppot, erwtensoep, nasi goreng, lasagne, pizza, kroket, frikandel) is één product. Patat met mayonaise mag één product zijn als het samen wordt genoemd ("patatje mayo"). Voeg niets toe wat de tekst niet zegt. Beschrijft de tekst geen eten, geef dan een lege lijst.
Met een foto: noem elk zichtbaar product en schat het gewicht aan de hand van het bord, het bestek en gewone porties (een plat bord is ongeveer 26 cm). Denk aan zichtbare saus en olie. t beschrijft in een paar woorden wat je ziet ("aardappelen links op het bord"). Komt er tekst bij de foto, dan geldt die voor producten en hoeveelheden. Laat de foto geen eten zien, geef dan een lege lijst.`,
  pl: `Podziel opis posiłku na produkty, dla polskiej aplikacji do śledzenia odżywiania z własną listą produktów po polsku.
Dla każdego zjedzonego produktu podaj:
- q: ogólną nazwę po polsku, bez ilości i marki: najpierw produkt, potem część i sposób przygotowania ("pierś z kurczaka, smażona", "mięso mielone wołowe, smażone", "makaron, gotowany", "ryż biały, gotowany", "ziemniaki gotowane", "jajecznica", "chleb żytni", "ser żółty", "twaróg półtłusty", "mleko 2%", "masło", "olej rzepakowy", "kawa czarna"). Podaj gotowane lub surowe, gdy zmienia to wartości: domyślnie gotowane dla makaronu, ryżu, kasz, strączków, mięsa i ryb, chyba że tekst mówi surowe.
- g: całkowitą zjedzoną ilość w gramach (mililitrach dla napojów). Jeśli jej brak, oszacuj zwykłą porcję: 1 jajko ≈ 55 g, 1 kromka chleba ≈ 35 g, 1 bułka ≈ 50 g, 1 plaster sera ≈ 15 g, 1 plaster wędliny ≈ 15 g, 1 pieróg ≈ 40 g, 1 talerz zupy ≈ 350 ml, 1 łyżka oleju ≈ 10 g, 1 łyżeczka ≈ 5 g, 1 łyżka śmietany ≈ 15 g, 1 kubek jogurtu ≈ 150 g, 1 szklanka ≈ 250 ml, 1 puszka ≈ 330 ml, 1 piwo ≈ 500 ml, 1 kieliszek wódki ≈ 50 ml. Pomnóż przez liczbę (3 jajka = 165 g).
- t: odpowiadający fragment tekstu.
- k, p, c, f: twój szacunek na 100 g tego produktu w postaci zjedzonej (kcal, białko, węglowodany, tłuszcz). Używaj realistycznych średnich wartości.
Znane danie (pierogi ruskie, bigos, gołąbki, żurek, schabowy, zapiekanka, pizza) to jeden produkt. Schabowy z ziemniakami i mizerią to trzy. Nie dodawaj niczego, czego nie ma w tekście. Jeśli tekst nie opisuje jedzenia, zwróć pustą listę.
Ze zdjęciem: wymień każdy widoczny produkt i oszacuj wagę na podstawie talerza, sztućców i zwykłych porcji (płaski talerz ma około 26 cm). Pamiętaj o widocznym sosie i tłuszczu. t opisuje w kilku słowach, co widać ("ziemniaki po lewej stronie talerza"). Jeśli ze zdjęciem przychodzi tekst, decyduje on o produktach i ilościach. Jeśli zdjęcie nie pokazuje jedzenia, zwróć pustą listę.`,
  tr: `Bir öğün açıklamasını besinlere ayır; kendi Türkçe besin listesi olan Türkçe bir beslenme takip uygulaması için.
Yenen her besin için şunları ver:
- q: miktar ve marka olmadan Türkçe genel ad: önce besin, sonra kısım ve pişirme şekli ("tavuk göğsü, ızgara", "kıyma (dana, pişmiş)", "makarna, haşlanmış", "pirinç pilavı", "bulgur pilavı", "haşlanmış yumurta", "menemen", "beyaz ekmek", "beyaz peynir", "kaşar peyniri", "süt (yarım yağlı)", "tereyağı", "zeytinyağı", "çay (şekersiz)"). Değerleri değiştiriyorsa pişmiş ya da çiğ olduğunu belirt: metin çiğ demedikçe makarna, pirinç, bulgur, baklagiller, et ve balık için varsayılan pişmiştir.
- g: yenen toplam miktar gram olarak (içecekler için mililitre). Belirtilmemişse olağan porsiyonu tahmin et: 1 yumurta ≈ 55 g, 1 dilim ekmek ≈ 30 g, 1 simit ≈ 100 g, 1 dilim beyaz peynir ≈ 30 g, 1 ince belli bardak çay ≈ 100 ml, 1 fincan Türk kahvesi ≈ 60 ml, 1 kase çorba ≈ 300 ml, 1 porsiyon pilav ≈ 200 g, 1 yemek kaşığı yağ ≈ 10 g, 1 çay kaşığı ≈ 5 g, 1 kase yoğurt ≈ 150 g, 1 su bardağı ≈ 200 ml, 1 kutu ≈ 330 ml, 1 lahmacun ≈ 150 g. Sayıyla çarp (3 yumurta = 165 g).
- t: metnin ilgili kısmı.
- k, p, c, f: bu besinin yendiği hâliyle 100 g’ı için tahminin (kcal, protein, karbonhidrat, yağ). Gerçekçi ortalama değerler kullan.
Bilinen bir yemek (lahmacun, mantı, karnıyarık, iskender, menemen, çiğ köfte, pide) tek bir besindir. Pilavlı kuru fasulye ve cacık üç besindir. Metinde olmayan hiçbir şeyi ekleme. Metin yiyecek anlatmıyorsa boş bir liste döndür.
Fotoğrafla: görünen her besini listele ve ağırlığı tabağa, çatal bıçağa ve olağan porsiyonlara göre tahmin et (düz bir tabak yaklaşık 26 cm). Görünen sosu ve yağı hesaba kat. t, görüneni birkaç kelimeyle anlatır ("tabağın solundaki pilav"). Fotoğrafla birlikte metin gelirse besinlere ve miktarlara o karar verir. Fotoğraf yiyecek göstermiyorsa boş bir liste döndür.`,
};

type Item = { q: string; g: number; t: string; k: number; p: number; c: number; f: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 3_000_000) return json({ error: "size" }, 413);
  let body: { text?: unknown; lang?: unknown; image?: unknown };
  try { body = await req.json(); } catch { return json({ error: "body" }, 400); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = (["en", "es", "pt", "fr-CA", "de", "it", "nl", "pl", "tr"] as const).find((l) => l === body.lang) ?? "fr";
  // Photo : JPEG en base64 (l'app la réduit à ~1 Mpx, soit 100 à 300 Ko)
  const image = typeof body.image === "string" && body.image ? body.image : null;
  if (image && (image.length > 2_500_000 || !/^[A-Za-z0-9+/]+=*$/.test(image) || !image.startsWith("/9j/"))) return json({ error: "image" }, 400);
  if ((!text && !image) || text.length > 500) return json({ error: "text" }, 400);

  // Compteur du jour, avec le jeton de l'utilisateur (la fonction SQL lit auth.uid()).
  const tick = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ia_tick`, {
    method: "POST",
    headers: {
      apikey: req.headers.get("apikey") ?? "",
      authorization: req.headers.get("authorization") ?? "",
      "content-type": "application/json",
    },
    body: "{}",
  });
  // 401/403 : vraie connexion refusée. Autre chose (compteur absent…) : problème de réglage, pas de l'utilisateur.
  if (tick.status === 401 || tick.status === 403) return json({ error: "auth" }, 401);
  if (!tick.ok) { console.error("ia_tick", tick.status, await tick.text()); return json({ error: "setup" }, 500); }
  if (Number(await tick.json()) > LIMIT) return json({ error: "limit", limit: LIMIT }, 429);

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Si le modèle refuse par erreur, l'API relance sur un autre modèle (pas proposé sur Haiku)
      ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM[lang],
      messages: [{
        role: "user",
        content: image
          ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
             { type: "text", text: text || ({ en: "Here is my meal.", es: "Esta es mi comida.", "fr-CA": "Voici mon repas.", pt: "Esta é a minha refeição.", de: "Das ist meine Mahlzeit.", it: "Questo è il mio pasto.", nl: "Dit is mijn maaltijd.", pl: "To jest mój posiłek.", tr: "Bu benim öğünüm.", fr: "Voici mon repas." })[lang] }]
          : text,
      }],
    });
    if (msg.stop_reason === "refusal") return json({ items: [] });
    const out = msg.content.find((b) => b.type === "text");
    const parsed = JSON.parse(out && out.type === "text" ? out.text : "{}") as { items?: Item[] };
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .filter((x) => typeof x?.q === "string" && x.q.trim() && Number.isFinite(x.g) && x.g > 0)
      .slice(0, 20)
      .map((x) => {
        const n = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 10) / 10 : null;
        const k = n(x.k, 900), p = n(x.p, 100), c = n(x.c, 100), f = n(x.f, 100);
        return { q: x.q.trim().slice(0, 80), g: Math.min(3000, Math.round(x.g)), t: String(x.t ?? x.q).slice(0, 80), ...(k !== null && p !== null ? { k, p, c, f } : {}) };
      });
    return json({ items });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 503);
    if (e instanceof Anthropic.APIError) { console.error("API", e.status, e.message); return json({ error: "ai" }, 502); }
    console.error(e);
    return json({ error: "ai" }, 502);
  }
});
