// TYPESTOWN — config.js
// One job: the game's fixed data. The building catalogue (hand-curated by the
// builder), the tuning numbers, the palette, and the seeded day sequences.
// No logic lives here; town.js and letters.js read these constants.
//
// Syllable counts were checked by hand against the words (BAKERY = BAK-ER-Y,
// LIBRARY = LI-BRAR-Y, THEATRE = THE-A-TRE, HOSPITAL = HOS-PI-TAL,
// FACTORY = FAC-TO-RY, GRANARY = GRAN-A-RY, PRINTERY = PRINT-ER-Y,
// BREWERY = BREW-ER-Y, POTTERY = POT-TER-Y, SMITHY = SMITH-Y,
// WINERY = WIN-ER-Y, MUSEUM = MU-SE-UM, CATHEDRAL = CA-THE-DRAL,
// ORPHANAGE = OR-PHAN-AGE, HERMITAGE = HER-MIT-AGE, ANCHORAGE = AN-CHOR-AGE,
// TANNERY = TAN-NER-Y, CREAMERY = CREAM-ER-Y, ARSENAL = AR-SE-NAL).
//
// v3 (3 Dec 2026): catalogue grown 75 -> 105 words (the pool), and each
// press run draws 75 of them (seeded) — turntiles' generator thinking: no
// two towns spell alike, but every word stays hand-curated. Rule for new
// words (unchanged): a real English building/place word, 1-3 syllables, and
// it must NOT start with E or R (those are empty-box command keys in
// input.js — E ends the day, R restarts — so no catalogue word may start
// with them, or typing it would fire the command instead).
// Draw composition (per run): 21 x 1-syl + 36 x 2-syl + 18 x 3-syl = 75.
// The pool holds 33 / 46 / 26, so every run leaves words out.
export const DRAW = { 1: 21, 2: 36, 3: 18 };
export const DRAW_TOTAL = 75;

export const GAME = {
  name: 'TYPESTOWN',
  subtitle: 'A letterpress town, built one syllable at a time',
  days: 7,
  targetTownsfolk: 100,
  traySize: 12,
  lots: 12,
  seed: 20261203,
};

// Townsfolk by word size: 1 syllable = 4, 2 syllables = 8, 3 syllables = 12.
// Production (tiles a building yields at End Day) = 1 + floor(scrabble / 5).
// Keystone doubles a building's production when its name contains the letter.
// Upkeep: 1 tile per building at dawn; unpaid buildings crumble (tiles refund).
export const TOWNSFOLK = { 1: 4, 2: 8, 3: 12 };
export const CONTRACT_BONUS_TILES = 4;
export const CONTRACT_BONUS_FOLK = { 2: 4, 3: 6 };
// v2: ECHO — build a second word that reuses a syllable you already used
// today and the press echoes it: +2 tiles at once. The echo is the twist
// deepened, not a new mechanic: syllables are the currency, and reusing one
// across words is now a decision, not an accident.
// v3: the echo also RINGS BACK — the repeated syllable returns to the tray
// (it is not spent twice), so an echo play visibly grows the tray. And the
// Day 1 tray is guaranteed to hold an echo pair (see town.js
// ensureEchoPair): echo is achievable from the first day, not only late in
// an optimal run.
export const ECHO_BONUS_TILES = 2;

// The catalogue. Each entry: name, syllables (tiles, in order), and a short
// flavour line shown in the catalogue panel. Scrabble value, townsfolk and
// production are DERIVED in letters.js — never hand-typed twice.
export const CATALOGUE = [
  // 1 syllable (25)
  { name: 'INN', syllables: ['INN'], blurb: 'A warm bed for travellers.' },
  { name: 'MILL', syllables: ['MILL'], blurb: 'Grinds the town’s grain.' },
  { name: 'FARM', syllables: ['FARM'], blurb: 'Rows of patient green.' },
  { name: 'BARN', syllables: ['BARN'], blurb: 'Hay, horses, harvest.' },
  { name: 'SHOP', syllables: ['SHOP'], blurb: 'Sells everything, twice.' },
  { name: 'PIER', syllables: ['PIER'], blurb: 'Boats knock at the wood.' },
  { name: 'DOCK', syllables: ['DOCK'], blurb: 'Ropes, crates, gulls.' },
  { name: 'MINT', syllables: ['MINT'], blurb: 'Coins, fresh off the press.' },
  { name: 'BANK', syllables: ['BANK'], blurb: 'Vaults that never sleep.' },
  { name: 'SCHOOL', syllables: ['SCHOOL'], blurb: 'Chalk dust and bright minds.' },
  { name: 'CHURCH', syllables: ['CHURCH'], blurb: 'A spire over the rooftops.' },
  { name: 'MOSQUE', syllables: ['MOSQUE'], blurb: 'Domes that catch the dusk.' },
  { name: 'HALL', syllables: ['HALL'], blurb: 'Room for the whole town.' },
  { name: 'GATE', syllables: ['GATE'], blurb: 'The town says hello here.' },
  { name: 'WELL', syllables: ['WELL'], blurb: 'Cold water, good gossip.' },
  { name: 'FORGE', syllables: ['FORGE'], blurb: 'Hammer, anvil, sparks.' },
  { name: 'KILN', syllables: ['KILN'], blurb: 'Fire that hardens clay.' },
  { name: 'LOFT', syllables: ['LOFT'], blurb: 'High ceilings, higher hopes.' },
  { name: 'SHED', syllables: ['SHED'], blurb: 'Tools, kept dry.' },
  { name: 'STALL', syllables: ['STALL'], blurb: 'Awnings over fresh goods.' },
  { name: 'YARD', syllables: ['YARD'], blurb: 'Open sky, stacked timber.' },
  { name: 'QUAY', syllables: ['QUAY'], blurb: 'Where the river meets the town.' },
  { name: 'WHARF', syllables: ['WHARF'], blurb: 'Crates off, crates on.' },
  { name: 'CRYPT', syllables: ['CRYPT'], blurb: 'Quiet stone below.' },
  { name: 'VAULT', syllables: ['VAULT'], blurb: 'Locked tight, full of promise.' },
  // v3: 8 more 1-syllable words (pool 25 -> 33)
  { name: 'CLUB', syllables: ['CLUB'], blurb: 'Members only, talk always.' },
  { name: 'DOME', syllables: ['DOME'], blurb: 'A roof that holds the sky.' },
  { name: 'CAMP', syllables: ['CAMP'], blurb: 'Canvas, fire, tall tales.' },
  { name: 'HUT', syllables: ['HUT'], blurb: 'Four walls and a roof.' },
  { name: 'PARK', syllables: ['PARK'], blurb: 'Green in the middle of town.' },
  { name: 'MART', syllables: ['MART'], blurb: 'A small market, open late.' },
  { name: 'SHACK', syllables: ['SHACK'], blurb: 'Rough boards, warm stove.' },
  { name: 'JAIL', syllables: ['JAIL'], blurb: 'Iron bars, quiet nights.' },
  // 2 syllables (32)
  { name: 'MARKET', syllables: ['MAR', 'KET'], blurb: 'Stalls shouting in colour.' },
  { name: 'TAVERN', syllables: ['TAV', 'ERN'], blurb: 'Ale, songs, tall tales.' },
  { name: 'BAKER', syllables: ['BAK', 'ER'], blurb: 'Bread before the sun.' },
  { name: 'GARDEN', syllables: ['GAR', 'DEN'], blurb: 'Bees do the overtime.' },
  { name: 'STABLE', syllables: ['STA', 'BLE'], blurb: 'Hooves on clean straw.' },
  { name: 'CHAPEL', syllables: ['CHAP', 'EL'], blurb: 'A bell with one clear note.' },
  { name: 'POTTER', syllables: ['POT', 'TER'], blurb: 'Clay, wheel, patience.' },
  { name: 'SMITHY', syllables: ['SMITH', 'Y'], blurb: 'Sparks at dusk.' },
  { name: 'BREWER', syllables: ['BREW', 'ER'], blurb: 'Barrels that sing.' },
  { name: 'COOPER', syllables: ['COOP', 'ER'], blurb: 'Barrels, but tighter.' },
  { name: 'WEAVER', syllables: ['WEAV', 'ER'], blurb: 'Looms in rhythm.' },
  { name: 'FERRY', syllables: ['FER', 'RY'], blurb: 'Across the river, daily.' },
  { name: 'TOWER', syllables: ['TOW', 'ER'], blurb: 'A view over everything.' },
  { name: 'TEMPLE', syllables: ['TEM', 'PLE'], blurb: 'Incense and still air.' },
  { name: 'CASTLE', syllables: ['CAS', 'TLE'], blurb: 'Stone that outlasts kings.' },
  { name: 'MANOR', syllables: ['MAN', 'OR'], blurb: 'Old money, old trees.' },
  { name: 'ABBEY', syllables: ['AB', 'BEY'], blurb: 'Bells at first light.' },
  { name: 'COTTAGE', syllables: ['COT', 'TAGE'], blurb: 'A garden and a kettle.' },
  { name: 'VILLA', syllables: ['VIL', 'LA'], blurb: 'Sun on white walls.' },
  { name: 'HOSTEL', syllables: ['HOS', 'TEL'], blurb: 'Bunks for wandering feet.' },
  { name: 'HOTEL', syllables: ['HO', 'TEL'], blurb: 'Clean sheets, any hour.' },
  { name: 'BAZAAR', syllables: ['BA', 'ZAAR'], blurb: 'A hundred voices at once.' },
  { name: 'PLAZA', syllables: ['PLA', 'ZA'], blurb: 'Pigeons and proclamations.' },
  { name: 'HARBOUR', syllables: ['HAR', 'BOUR'], blurb: 'Masts like a small forest.' },
  { name: 'WORKSHOP', syllables: ['WORK', 'SHOP'], blurb: 'Sawdust and good ideas.' },
  { name: 'BOOKSHOP', syllables: ['BOOK', 'SHOP'], blurb: 'Shelves that smell of rain.' },
  { name: 'TEAHOUSE', syllables: ['TEA', 'HOUSE'], blurb: 'Steam, cups, slow talk.' },
  { name: 'BREWHOUSE', syllables: ['BREW', 'HOUSE'], blurb: 'Copper kettles, bold ale.' },
  { name: 'BAKEHOUSE', syllables: ['BAKE', 'HOUSE'], blurb: 'Ovens that never cool.' },
  { name: 'WINDMILL', syllables: ['WIND', 'MILL'], blurb: 'Sails turning the wind to flour.' },
  { name: 'SAWMILL', syllables: ['SAW', 'MILL'], blurb: 'Logs in, planks out.' },
  { name: 'FOUNDRY', syllables: ['FOUN', 'DRY'], blurb: 'Molten iron, steady hands.' },
  // v3: 14 more 2-syllable words (pool 32 -> 46)
  { name: 'CABIN', syllables: ['CAB', 'IN'], blurb: 'Pine walls, a smoking chimney.' },
  { name: 'CAFE', syllables: ['CA', 'FE'], blurb: 'Coffee and slow mornings.' },
  { name: 'KIOSK', syllables: ['KI', 'OSK'], blurb: 'Papers, sweets, small news.' },
  { name: 'DEPOT', syllables: ['DEP', 'OT'], blurb: 'Crates in, crates out.' },
  { name: 'MOTEL', syllables: ['MO', 'TEL'], blurb: 'A bed for the night road.' },
  { name: 'GREENHOUSE', syllables: ['GREEN', 'HOUSE'], blurb: 'Glass that grows summer.' },
  { name: 'LIGHTHOUSE', syllables: ['LIGHT', 'HOUSE'], blurb: 'A beam over dark water.' },
  { name: 'TOWNHALL', syllables: ['TOWN', 'HALL'], blurb: 'Where the town decides.' },
  { name: 'COURTHOUSE', syllables: ['COURT', 'HOUSE'], blurb: 'Law, read aloud.' },
  { name: 'WAREHOUSE', syllables: ['WARE', 'HOUSE'], blurb: 'Shelves to the rafters.' },
  { name: 'STOREHOUSE', syllables: ['STORE', 'HOUSE'], blurb: 'Grain for hard winters.' },
  { name: 'GUESTHOUSE', syllables: ['GUEST', 'HOUSE'], blurb: 'A kettle always on.' },
  { name: 'BOATHOUSE', syllables: ['BOAT', 'HOUSE'], blurb: 'Oars hung in a row.' },
  { name: 'CLUBHOUSE', syllables: ['CLUB', 'HOUSE'], blurb: 'Cards, tea, old friends.' },
  // 3 syllables (18)
  { name: 'BAKERY', syllables: ['BAK', 'ER', 'Y'], blurb: 'The whole street smells of it.' },
  { name: 'LIBRARY', syllables: ['LI', 'BRAR', 'Y'], blurb: 'Every word the town owns.' },
  { name: 'THEATRE', syllables: ['THE', 'A', 'TRE'], blurb: 'Curtains, gaslight, gasps.' },
  { name: 'HOSPITAL', syllables: ['HOS', 'PI', 'TAL'], blurb: 'Bandages and quiet hands.' },
  { name: 'FACTORY', syllables: ['FAC', 'TO', 'RY'], blurb: 'Chimneys with opinions.' },
  { name: 'GRANARY', syllables: ['GRAN', 'A', 'RY'], blurb: 'Winter, stored in gold.' },
  { name: 'PRINTERY', syllables: ['PRINT', 'ER', 'Y'], blurb: 'Where this town was set in type.' },
  { name: 'BREWERY', syllables: ['BREW', 'ER', 'Y'], blurb: 'The river, bottled.' },
  { name: 'POTTERY', syllables: ['POT', 'TER', 'Y'], blurb: 'Glaze like a small sunset.' },
  { name: 'TANNERY', syllables: ['TAN', 'NER', 'Y'], blurb: 'Leather, cured slow.' },
  { name: 'CREAMERY', syllables: ['CREAM', 'ER', 'Y'], blurb: 'Butter by the churn.' },
  { name: 'MUSEUM', syllables: ['MU', 'SE', 'UM'], blurb: 'The town, kept under glass.' },
  { name: 'ARSENAL', syllables: ['AR', 'SE', 'NAL'], blurb: 'Powder kept dry.' },
  { name: 'CATHEDRAL', syllables: ['CA', 'THE', 'DRAL'], blurb: 'Arches that hold the sky.' },
  { name: 'WINERY', syllables: ['WIN', 'ER', 'Y'], blurb: 'Grapes, pressed and patient.' },
  { name: 'ORPHANAGE', syllables: ['OR', 'PHAN', 'AGE'], blurb: 'Small beds, big hearts.' },
  { name: 'HERMITAGE', syllables: ['HER', 'MIT', 'AGE'], blurb: 'One quiet room in the woods.' },
  { name: 'ANCHORAGE', syllables: ['AN', 'CHOR', 'AGE'], blurb: 'Safe water for tired ships.' },
  // v3: 8 more 3-syllable words (pool 18 -> 26)
  { name: 'CINEMA', syllables: ['CIN', 'E', 'MA'], blurb: 'Flicker, velvet, hush.' },
  { name: 'PAVILION', syllables: ['PA', 'VIL', 'ION'], blurb: 'Shade for summer crowds.' },
  { name: 'BELLTOWER', syllables: ['BELL', 'TOW', 'ER'], blurb: 'The hour, rung out.' },
  { name: 'CLOCKTOWER', syllables: ['CLOCK', 'TOW', 'ER'], blurb: 'Time, kept in iron.' },
  { name: 'GALLERY', syllables: ['GAL', 'LER', 'Y'], blurb: 'Pictures in good light.' },
  { name: 'STUDIO', syllables: ['STU', 'DI', 'O'], blurb: 'Brushes, canvas, north light.' },
  { name: 'CANNERY', syllables: ['CAN', 'NER', 'Y'], blurb: 'The catch, sealed in tin.' },
  { name: 'WATERMILL', syllables: ['WA', 'TER', 'MILL'], blurb: 'The river does the grinding.' },
];

// One keystone letter per day (fixed order, seeded by day, not random per run):
// the letterpress theme — each day the press favours one sort of type.
export const KEYSTONES = ['K', 'R', 'E', 'A', 'T', 'S', 'B'];

// Two contracts per day, drawn from this pool in seeded order (2- and
// 3-syllable words only — contracts should ask for real effort).
export const CONTRACT_POOL = [
  'BAKERY', 'LIBRARY', 'MARKET', 'TAVERN', 'THEATRE', 'FACTORY',
  'GARDEN', 'SMITHY', 'BREWERY', 'POTTERY', 'HOSPITAL', 'GRANARY',
  'CHAPEL', 'PRINTERY', 'BREWER', 'WEAVER', 'COOPER', 'FERRY',
  'TOWER', 'CASTLE', 'MUSEUM', 'CATHEDRAL', 'TANNERY', 'CREAMERY',
  'WORKSHOP', 'WINDMILL', 'TEAHOUSE', 'FOUNDRY', 'BAZAAR', 'HOTEL',
  'WINERY', 'ORPHANAGE',
];

// The letterpress palette. Five named colours with roles, plus paper and ink.
// v3: contrast-checked against WCAG AA (test/contrast-v3.mjs, measured
// 3 Dec 2026). v2's vermilion #D9482B failed AA as text (3.80:1 on paper)
// and as a button fill (white on it 4.28:1), and v2's sage #7A9B76 failed
// badly as text (2.75:1 on paper) — so vermilion is now #B93A22 (5.05:1 on
// paper, 5.69:1 under white text) and text that was sage now uses sageInk
// #4E6B4A (5.29:1 on paper). Sage itself stays for fills and borders only.
export const PALETTE = {
  paper: '#F7F1E3', // the page the town is printed on
  ink: '#1E2A38', // text and rules
  vermilion: '#B93A22', // accent: keystone, errors, call-to-action
  vermilionDark: '#9E2F1B', // hover state of vermilion buttons
  mustard: '#E9A820', // gold: contracts, bonuses, townsfolk
  sage: '#7A9B76', // ok / built / production — fills and borders only
  sageInk: '#4E6B4A', // sage text (messages, fulfilled states)
  slate: '#4A6B8A', // secondary: water, dusk, quiet panels
};
