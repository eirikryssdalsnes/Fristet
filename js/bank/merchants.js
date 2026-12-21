// Ordliste for butikker. Bare data; reglene som bruker den, ligger i recognize.js.
//
// pattern  matches mot bankens tekst med store bokstaver og enkle mellomrom
// name     navnet på kvitteringen. Mangler det, brukes bankens tekst i renset form
// icon     nøkkel i HABIT_ICONS
// mark     true når kjøpet skal markeres som unødvendig på forhånd
//
// Første treff gjelder. Er det usikkert hva et sted er, skal det stå umarkert.

export const MERCHANTS = [
  // Transport som markeres
  { pattern: /\bUBR\*|\bUBER\b/, name: 'Uber', icon: 'bil', mark: true },
  { pattern: /\bRYDE\b/, name: 'Ryde', icon: 'sparkesykkel', mark: true },
  { pattern: /\bVOI\b/, name: 'Voi', icon: 'sparkesykkel', mark: true },
  { pattern: /^TIER\b/, name: 'Tier', icon: 'sparkesykkel', mark: true },
  { pattern: /^DOTT\b/, name: 'Dott', icon: 'sparkesykkel', mark: true },
  { pattern: /^BOLT(\.EU|\*| |$)/, name: 'Bolt', icon: 'bil', mark: true },
  { pattern: /\bYANGO\b/, name: 'Yango', icon: 'bil', mark: true },

  // Hurtigmat og levering
  { pattern: /FLAMME BURGER/, name: 'Flamme Burger', icon: 'burger', mark: true },
  { pattern: /MC ?DONALD/, name: "McDonald's", icon: 'burger', mark: true },
  { pattern: /BURGER KING/, name: 'Burger King', icon: 'burger', mark: true },
  { pattern: /\bMAX (BURGER|HAMBURG)/, name: 'Max', icon: 'burger', mark: true },
  { pattern: /\bSUBWAY\b/, name: 'Subway', icon: 'mat', mark: true },
  { pattern: /DOMINO.?S/, name: "Domino's", icon: 'pizza', mark: true },
  { pattern: /PIZZABAKEREN/, name: 'Pizzabakeren', icon: 'pizza', mark: true },
  { pattern: /PEPPES/, name: 'Peppes Pizza', icon: 'pizza', mark: true },
  { pattern: /FOODORA/, name: 'Foodora', icon: 'mat', mark: true },
  { pattern: /\bWOLT\b/, name: 'Wolt', icon: 'mat', mark: true },

  // Kiosk
  { pattern: /NARVESEN/, name: 'Narvesen', icon: 'kaffe', mark: true },
  { pattern: /7.?ELEVEN/, name: '7-Eleven', icon: 'kaffe', mark: true },
  { pattern: /DELI ?DE ?LUCA/, name: 'Deli de Luca', icon: 'kaffe', mark: true },

  // Bar og pengespill
  { pattern: /FROGNER SPORTSB/, name: 'Frogner Sportsbar', icon: 'ol', mark: true },
  { pattern: /PARKSALONGEN/, name: 'Parksalongen', icon: 'cocktail', mark: true },
  { pattern: /^MAGDA\b/, name: 'Magda', icon: 'ol', mark: true },
  { pattern: /SCRUFFY MURPH/, name: "Scruffy Murphy's", icon: 'ol', mark: true },
  { pattern: /NORSK TIPPING/, name: 'Norsk Tipping', icon: 'terning', mark: true },
  { pattern: /RIKSTOTO/, name: 'Rikstoto', icon: 'terning', mark: true },

  // Dagligvarer
  { pattern: /REMA ?1000/, name: 'Rema 1000', icon: 'vogn', mark: false },
  { pattern: /\bKIWI\b/, name: 'Kiwi', icon: 'vogn', mark: false },
  { pattern: /\bCOOP\b/, name: 'Coop', icon: 'vogn', mark: false },
  { pattern: /\bEXTRA \d/, name: 'Extra', icon: 'vogn', mark: false },
  { pattern: /\bOBS\b/, name: 'Obs', icon: 'vogn', mark: false },
  { pattern: /\bMENY\b/, name: 'Meny', icon: 'vogn', mark: false },
  { pattern: /\bSPAR\b/, name: 'Spar', icon: 'vogn', mark: false },
  { pattern: /\bJOKER\b/, name: 'Joker', icon: 'vogn', mark: false },
  { pattern: /BUNNPRIS/, name: 'Bunnpris', icon: 'vogn', mark: false },
  { pattern: /\bODA\b/, name: 'Oda', icon: 'vogn', mark: false },
  { pattern: /^KOLONIALEN\b/, name: 'Kolonialen', icon: 'vogn', mark: false },
  { pattern: /VINMONOPOL/, name: 'Vinmonopolet', icon: 'vin', mark: false },

  // Apotek og helse
  { pattern: /APOTEK 1\b/, name: 'Apotek 1', icon: 'apotek', mark: false },
  { pattern: /VITUS ?APOTEK|\bVITUS\b/, name: 'Vitusapotek', icon: 'apotek', mark: false },
  { pattern: /BOOTS/, name: 'Boots', icon: 'apotek', mark: false },

  // Kollektivtransport
  { pattern: /^VY(GRUPPEN|BUSS)?\b/, name: 'Vy', icon: 'buss', mark: false },
  { pattern: /\bSKYSS\b/, name: 'Skyss', icon: 'buss', mark: false },
  { pattern: /\bRUTER\b/, name: 'Ruter', icon: 'buss', mark: false },
  { pattern: /\bENTUR\b/, name: 'Entur', icon: 'buss', mark: false },
  { pattern: /\bFLYTOGET\b/, name: 'Flytoget', icon: 'buss', mark: false },

  // Bensinstasjoner
  { pattern: /\bSTATOIL\b/, name: 'Statoil', icon: 'bensin', mark: false },
  { pattern: /CIRCLE ?K\b/, name: 'Circle K', icon: 'bensin', mark: false },
  { pattern: /\bUNO.?X\b/, name: 'Uno-X', icon: 'bensin', mark: false },
  { pattern: /\bESSO\b/, name: 'Esso', icon: 'bensin', mark: false },

  // Skole, kantine og steder som er usikre
  { pattern: /STUDENTKAFE/, name: 'Studentkafe', icon: 'lunsj', mark: false },
  { pattern: /NORGES HANDELSH/, name: 'NHH', icon: 'bok', mark: false },
  { pattern: /^RITZ\b/, name: 'Ritz', icon: 'mat', mark: false },
  { pattern: /^CAYA\b/, name: 'Caya', icon: 'mat', mark: false },

  // Ord som sier hva slags sted det er. Navnet kommer fra banken.
  { pattern: /APOTEK/, icon: 'apotek', mark: false },
  { pattern: /\bKINO\b/, icon: 'billett', mark: false },
  { pattern: /\bBURGER\b/, icon: 'burger', mark: true },
  { pattern: /\bPIZZA\b/, icon: 'pizza', mark: true },
  { pattern: /\bKEBAB\b/, icon: 'mat', mark: true },
  { pattern: /\b(PUB|SPORTSBAR)\b/, icon: 'ol', mark: true },
  { pattern: /TAXI/, icon: 'bil', mark: true }
];

/** Ikon for butikker som ikke er i ordlisten. */
export const UNKNOWN_ICON = 'shopping';

/** Steder som kan stå etter butikknavnet. */
export const PLACES = [
  'OSLO', 'BERGEN', 'TRONDHEIM', 'STAVANGER', 'ASKER', 'SANDVIKA', 'BÆRUM', 'DRAMMEN', 'LYSAKER', 'FORNEBU',
  'KRISTIANSAND', 'TROMSØ', 'TROMSO', 'SANDNES', 'FREDRIKSTAD', 'SARPSBORG', 'MOSS', 'TØNSBERG', 'SKIEN', 'LARVIK',
  'SANDEFJORD', 'ÅLESUND', 'BODØ', 'HAUGESUND', 'HAMAR', 'LILLEHAMMER', 'GJØVIK', 'GARDERMOEN', 'LILLESTRØM',
  'VOSS', 'GEILO', 'HEMSEDAL', 'TRYSIL', 'LONDON', 'AMSTERDAM', 'STOCKHOLM', 'KØBENHAVN', 'COPENHAGEN', 'DUBLIN'
];

/** Landkoder banken skriver til slutt. */
export const COUNTRIES = ['NO', 'NL', 'SE', 'DK', 'FI', 'GB', 'IE', 'US', 'DE', 'FR', 'ES', 'IT', 'PT', 'LU', 'EE', 'CH', 'BE', 'PL'];

/** Vanlige fornavn i Norge. Brukes bare til å kjenne igjen betaling til en privatperson. */
export const FIRST_NAMES = new Set((
  'ADA ADRIAN ALEKSANDER ALEXANDER AMALIE ANDERS ANDREA ANDREAS ANETTE ANITA ANNA ANNE ANNETTE ARE ARNE ASTRID ' +
  'BENJAMIN BENTE BERIT BJØRN BRITT CAMILLA CAROLINE CATHRINE CECILIE CHRISTIAN CHRISTINE CHRISTOFFER DANIEL DAVID ' +
  'EINAR EIRIK ELIAS ELIN ELISABETH ELISE ELLEN EMIL EMILIE EMMA ERIK ESPEN EVA FREDRIK FRIDA FRODE GEIR GRETE GRO ' +
  'GUNNAR GURO HANNA HANNAH HANS HANNE HARALD HEGE HEIDI HELENE HENRIK HILDE HÅKON HÅVARD IDA INGA INGER INGRID INGVILD ' +
  'ISAK IVAR IVER JAKOB JAN JENNY JENS JOHAN JOHANNE JOHANNES JON JONAS JORUNN JULIE JØRGEN KARI KARIN KARL KAROLINE ' +
  'KATRINE KIM KJELL KJERSTI KNUT KRISTIAN KRISTIN KRISTINE KRISTOFFER LARS LEAH LEIF LENE LINDA LINE LISE LIV LUCAS ' +
  'MAGNUS MAIKEN MALIN MARI MARIA MARIE MARIT MARIUS MARKUS MARTE MARTIN MARTINE MATHIAS MATHILDE METTE MIA MICHAEL ' +
  'MONA MONICA MORTEN NILS NINA NORA ODA ODD OLA OLAV OLE OLIVER OSKAR OSCAR PER PETTER PÅL RAGNHILD RANDI REIDAR RITA ' +
  'ROAR ROBERT ROGER ROLF RUNAR RUNE SANDER SANDRA SARA SARAH SEBASTIAN SIGNE SIGRID SIGURD SILJE SIMEN SIMON SINDRE ' +
  'SIRI SIV SIVERT SOFIE SOLVEIG STEIN STIAN STINE STÅLE SUNNIVA SVEIN SVERRE SYNNE TERJE THEA THEODOR THOMAS TOBIAS ' +
  'TOM TONE TOR TORE TORGEIR TORILL TORSTEIN TRINE TROND TRUDE TUVA TURID ULRIK UNNI VEGARD VETLE VICTORIA VIDAR ' +
  'VILDE WENCHE WILLIAM ØYSTEIN ØYVIND ÅGE ÅSE ÅSHILD'
).split(' '));
