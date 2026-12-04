// TYPESTOWN — config.js
// One job: the game's fixed data. The building catalogue (hand-curated by the
// builder), the tuning numbers, the palette, and the seeded day sequences.
// No logic lives here; town.js and letters.js read these constants.
//
// Syllable counts were checked by hand against the words (BAKERY = BAK-ER-Y,
// LIBRARY = LI-BRAR-Y, THEATRE = THE-A-TRE, HOSPITAL = HOS-PI-TAL,
// FACTORY = FAC-TO-RY, GRANARY = GRAN-A-RY, PRINTERY = PRINT-ER-Y,
// BREWERY = BREW-ER-Y, POTTERY = POT-TER-Y, SMITHY = SMITH-Y,
// WINERY is WINE-ER-Y = 3 syllables (the WINE tile is one piece, so the
// word reuses the common ER and Y tiles and adds only one new tile).

export const GAME = {
  name: 'TYPESTOWN',
  subtitle: 'A letterpress town, built one syllable at a time',
  days: 7,
  targetTownsfolk: 100,
  traySize: 12,
  lots: 12,
  seed: 20261203,
};

// Town names (v6): one deterministic name per run, from the seed alone
// (no rng — the game rng stream is never touched, so the anchor cannot
// move). The game is still TYPESTOWN; the town inside it gets a name.
export const TOWN_PREFIXES = ['Ink', 'Type', 'Press', 'Mill', 'Quill', 'Ember', 'Wren', 'Copper', 'Paper', 'Golden'];
export const TOWN_SUFFIXES = ['ford', 'wick', 'bury', 'ton', 'ham', 'field', 'mouth', 'bridge', 'worth', 'stead'];
export function townNameFor(seed) {
  const s = Math.abs(Math.floor(seed)) || 1;
  return TOWN_PREFIXES[s % TOWN_PREFIXES.length] + TOWN_SUFFIXES[Math.floor(s / 10) % TOWN_SUFFIXES.length];
}

// Townsfolk by word size: 1 syllable = 4, 2 syllables = 8, 3 syllables = 12.
// Production (tiles a building yields at End Day) = 1 + floor(scrabble / 5).
// Keystone doubles a building's production when its name contains the letter.
// Upkeep: 1 tile per building at dawn; unpaid buildings crumble (tiles refund).
export const TOWNSFOLK = { 1: 4, 2: 8, 3: 12 };
export const CONTRACT_BONUS_TILES = 4;
export const CONTRACT_BONUS_FOLK = { 2: 4, 3: 6 };

// The catalogue. Each entry: name, syllables (tiles, in order), and a short
// flavour line shown in the catalogue panel. Scrabble value, townsfolk and
// production are DERIVED in letters.js — never hand-typed twice.
export const CATALOGUE = [
  // 1 syllable
  { name: 'INN', syllables: ['INN'], blurb: 'A warm bed for travellers.', def: 'A small hotel for travellers.' },
  { name: 'MILL', syllables: ['MILL'], blurb: 'Grinds the town’s grain.', def: 'A building where grain is ground into flour.' },
  { name: 'FARM', syllables: ['FARM'], blurb: 'Rows of patient green.', def: 'Land where crops are grown and animals are kept.' },
  { name: 'BARN', syllables: ['BARN'], blurb: 'Hay, horses, harvest.', def: 'A farm building for storing hay and sheltering animals.' },
  { name: 'SHOP', syllables: ['SHOP'], blurb: 'Sells everything, twice.', def: 'A small store that sells goods.' },
  { name: 'PIER', syllables: ['PIER'], blurb: 'Boats knock at the wood.', def: 'A wooden platform built out over the water.' },
  { name: 'DOCK', syllables: ['DOCK'], blurb: 'Ropes, crates, gulls.', def: 'A place where boats are loaded and unloaded.' },
  { name: 'MINT', syllables: ['MINT'], blurb: 'Coins, fresh off the press.', def: 'The place where coins are made.' },
  // 2 syllables
  { name: 'MARKET', syllables: ['MAR', 'KET'], blurb: 'Stalls shouting in colour.', def: 'A place where traders sell goods from stalls.' },
  { name: 'TAVERN', syllables: ['TAV', 'ERN'], blurb: 'Ale, songs, tall tales.', def: 'An inn where ale is served and travellers gather.' },
  { name: 'BAKER', syllables: ['BAK', 'ER'], blurb: 'Bread before the sun.', def: 'A person who bakes bread.' },
  { name: 'GARDEN', syllables: ['GAR', 'DEN'], blurb: 'Bees do the overtime.', def: 'A plot of ground where flowers and vegetables grow.' },
  { name: 'STABLE', syllables: ['STA', 'BLE'], blurb: 'Hooves on clean straw.', def: 'A building where horses are kept.' },
  { name: 'CHAPEL', syllables: ['CHAP', 'EL'], blurb: 'A bell with one clear note.', def: 'A small church or place of worship.' },
  { name: 'POTTER', syllables: ['POT', 'TER'], blurb: 'Clay, wheel, patience.', def: 'A person who makes pots and dishes from clay.' },
  { name: 'SMITHY', syllables: ['SMITH', 'Y'], blurb: 'Sparks at dusk.', def: 'The workshop of a smith; a forge.' },
  { name: 'BREWER', syllables: ['BREW', 'ER'], blurb: 'Barrels that sing.', def: 'A person who brews beer.' },
  { name: 'COOPER', syllables: ['COOP', 'ER'], blurb: 'Barrels, but tighter.', def: 'A person who makes wooden barrels.' },
  { name: 'WEAVER', syllables: ['WEAV', 'ER'], blurb: 'Looms in rhythm.', def: 'A person who weaves cloth on a loom.' },
  { name: 'FERRY', syllables: ['FER', 'RY'], blurb: 'Across the river, daily.', def: 'A boat that carries people across a river.' },
  // 3 syllables
  { name: 'BAKERY', syllables: ['BAK', 'ER', 'Y'], blurb: 'The whole street smells of it.', def: 'A shop where bread is baked and sold.' },
  { name: 'LIBRARY', syllables: ['LI', 'BRAR', 'Y'], blurb: 'Every word the town owns.', def: 'A place where books are kept for reading.' },
  { name: 'THEATRE', syllables: ['THE', 'A', 'TRE'], blurb: 'Curtains, gaslight, gasps.', def: 'A building where plays are performed.' },
  { name: 'HOSPITAL', syllables: ['HOS', 'PI', 'TAL'], blurb: 'Bandages and quiet hands.', def: 'A place where sick people are cared for.' },
  { name: 'FACTORY', syllables: ['FAC', 'TO', 'RY'], blurb: 'Chimneys with opinions.', def: 'A building where goods are made by machines.' },
  { name: 'GRANARY', syllables: ['GRAN', 'A', 'RY'], blurb: 'Winter, stored in gold.', def: 'A storehouse for grain.' },
  { name: 'PRINTERY', syllables: ['PRINT', 'ER', 'Y'], blurb: 'Where this town was set in type.', def: 'A workshop where books and papers are printed.' },
  { name: 'BREWERY', syllables: ['BREW', 'ER', 'Y'], blurb: 'The river, bottled.', def: 'A place where beer is brewed.' },
  { name: 'POTTERY', syllables: ['POT', 'TER', 'Y'], blurb: 'Glaze like a small sunset.', def: 'A workshop where clay pots are made.' },
  // 1 syllable — the town's small trades (v5: 7 more)
  { name: 'FORGE', syllables: ['FORGE'], blurb: 'Hammer, heat, iron will.', def: 'A smith’s furnace and workshop.' },
  { name: 'LOOM', syllables: ['LOOM'], blurb: 'Shuttles never sleep.', def: 'A frame for weaving cloth.' },
  { name: 'WELL', syllables: ['WELL'], blurb: 'Cold water, deep talk.', def: 'A deep hole where water is drawn up.' },
  { name: 'STALL', syllables: ['STALL'], blurb: 'One trestle, one shout.', def: 'A small open shop at a market.' },
  { name: 'KILN', syllables: ['KILN'], blurb: 'Fire that sets the glaze.', def: 'An oven for firing clay pots.' },
  { name: 'SCHOOL', syllables: ['SCHOOL'], blurb: 'Chalk dust and bright eyes.', def: 'A place where children are taught.' },
  { name: 'SMITH', syllables: ['SMITH'], blurb: 'The anvil never cools.', def: 'A person who makes things from iron.' },
  // 2 syllables (v5: 7 more — all reuse syllables already in the bag,
  // so the tray economy barely moves)
  { name: 'MILLER', syllables: ['MILL', 'ER'], blurb: 'Flour on his sleeves.', def: 'A person who runs a mill.' },
  { name: 'FARMER', syllables: ['FARM', 'ER'], blurb: 'Knows every field by name.', def: 'A person who works a farm.' },
  { name: 'PRINTER', syllables: ['PRINT', 'ER'], blurb: 'Ink under his nails.', def: 'A person who prints books and papers.' },
  { name: 'TOWER', syllables: ['TOW', 'ER'], blurb: 'Watches over the roofs.', def: 'A tall, narrow building.' },
  { name: 'CARTER', syllables: ['CAR', 'TER'], blurb: 'The road is his office.', def: 'A person who drives a cart.' },
  { name: 'MILLHOUSE', syllables: ['MILL', 'HOUSE'], blurb: 'Flour and a warm hearth.', def: 'A house beside a mill.' },
  { name: 'FARMHOUSE', syllables: ['FARM', 'HOUSE'], blurb: 'Lamplight over the fields.', def: 'A farmer’s house on a farm.' },
  // 3 syllables (v5: 7 more)
  { name: 'FERRYMAN', syllables: ['FER', 'RY', 'MAN'], blurb: 'Across the river, daily.', def: 'A person who runs a ferry.' },
  { name: 'GARDENER', syllables: ['GAR', 'DEN', 'ER'], blurb: 'Bees do the overtime.', def: 'A person who tends a garden.' },
  { name: 'WEAVERY', syllables: ['WEAV', 'ER', 'Y'], blurb: 'Looms in rhythm, twice over.', def: 'A workshop where cloth is woven.' },
  { name: 'COOPERY', syllables: ['COOP', 'ER', 'Y'], blurb: 'Barrels, but tighter — and more of them.', def: 'A workshop where barrels are made.' },
  { name: 'WINERY', syllables: ['WINE', 'ER', 'Y'], blurb: 'Grapes pressed into the town’s wine.', def: 'A place where wine is made.' },
  { name: 'MEADERY', syllables: ['MEAD', 'ER', 'Y'], blurb: 'Honey, bottled and humming.', def: 'A place where mead (honey wine) is made.' },
  { name: 'TAVERNER', syllables: ['TAV', 'ERN', 'ER'], blurb: 'Pours at the tavern, keeps the peace.', def: 'A person who keeps a tavern.' },
];

// Districts (v6 item 10): every word belongs to one of four quarters.
// v8: the quarter in season pays +1 redraw for each order fulfilled
// there (once a day) — the production bonus was cut in v6 for the
// anchor. Roughly even split (13/13/12/12) so no quarter dominates the
// catalogue.
export const DISTRICTS = {
  INN: 'Market Row', MILL: 'Riverside', FARM: 'Riverside', BARN: 'Riverside',
  SHOP: 'Market Row', PIER: 'Riverside', DOCK: 'Riverside', MINT: 'Hilltop',
  MARKET: 'Market Row', TAVERN: 'Market Row', BAKER: 'Market Row', GARDEN: 'Riverside',
  STABLE: 'Mill Quarter', CHAPEL: 'Hilltop', POTTER: 'Mill Quarter', SMITHY: 'Hilltop',
  BREWER: 'Market Row', COOPER: 'Mill Quarter', WEAVER: 'Mill Quarter', FERRY: 'Riverside',
  BAKERY: 'Market Row', LIBRARY: 'Hilltop', THEATRE: 'Hilltop', HOSPITAL: 'Hilltop',
  FACTORY: 'Mill Quarter', GRANARY: 'Mill Quarter', PRINTERY: 'Hilltop', BREWERY: 'Market Row',
  POTTERY: 'Mill Quarter', FORGE: 'Hilltop', LOOM: 'Mill Quarter', WELL: 'Riverside',
  STALL: 'Market Row', KILN: 'Mill Quarter', SCHOOL: 'Hilltop', SMITH: 'Hilltop',
  MILLER: 'Riverside', FARMER: 'Riverside', PRINTER: 'Hilltop', TOWER: 'Hilltop',
  CARTER: 'Market Row', MILLHOUSE: 'Riverside', FARMHOUSE: 'Riverside',
  FERRYMAN: 'Riverside', GARDENER: 'Mill Quarter', WEAVERY: 'Mill Quarter',
  COOPERY: 'Mill Quarter', WINERY: 'Market Row', MEADERY: 'Market Row', TAVERNER: 'Market Row',
};
export const DISTRICT_LIST = ['Riverside', 'Market Row', 'Hilltop', 'Mill Quarter'];

// Seasons (v6 item 10): one per run, from a separate rng stream (the
// game rng is never touched). The season tints the skyline sun and picks
// the quarter whose orders earn +1 redraw (v8 — once a day).
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_SUN = { Spring: '#E9A820', Summer: '#D9482B', Autumn: '#B5651D', Winter: '#4A6B8A' };

// Random events (v6 item 4): a shuffled deck, one per day from Day 2 —
// Day 1 is always event-free (onboarding safe). The deck order comes
// from a SEPARATE rng stream (the main game stream never moves).
// Effects: v7 added the bot-safe redraw effects (FAIR +1 redraw, GIFT
// swap 5, BARD +1 redraw on a 3-syllable build, RAIN forgives missed
// orders) — all invisible to the greedy bot, which never redraws. v8
// adds JAM (redraw swaps 1 fewer tile) and SEASON (an in-season order
// earns +1 redraw) — the same bot-safe shape, both measured by the
// sweep after each addition. INK was tried in v8 as keystone-off for
// buildings built that day and CUT: it moved 4 seed/difficulty trails,
// including Hard seed 2's final folk 100 -> 104.
// ANCHOR HISTORY: with full magnitudes (FAIR +2, RAIN +2, BARD +4) the
// default seed held but 5 of 8 seeds moved; halved (FAIR +1, RAIN +1,
// BARD +2) STILL 5 seeds moved. Any tile or folk change tips the bot's
// knife-edge builds — so a tile effect only survives if the sweep proves
// it does not move a single seed.
export const EVENTS = [
  { id: 'FAIR', name: 'Travelling Fair', text: 'The fair is in town — +1 redraw today.' },
  { id: 'INK', name: 'Ink Shortage', text: 'Ink is short — the press runs slow today.' },
  { id: 'RAIN', name: 'Rainy Market', text: 'Rain drums on the rooftops — missed orders waste no tiles today.' },
  { id: 'BARD', name: 'Wandering Bard', text: 'A bard sings in the square — build a 3-syllable word for +1 redraw.' },
  { id: 'JAM', name: 'Press Jam', text: 'The press jams — today\'s redraw swaps one fewer tile.' },
  { id: 'GIFT', name: 'Travelling Tinker', text: 'A travelling tinker passes through — today\'s redraw swaps up to 5 tiles.' },
];

// Residents (v6 item 5): one named resident per word, deterministic from
// the word itself — when a building rises, its resident moves in.
export const RESIDENTS = {
  INN: 'Mira the innkeeper', MILL: 'Milo the miller', FARM: 'Fern the farmer',
  BARN: 'Bess the barn-keeper', SHOP: 'Sable the shopkeeper', PIER: 'Pell the dockhand',
  DOCK: 'Dora the docker', MINT: 'Marn the minter', MARKET: 'Molly the market crier',
  TAVERN: 'Tam the tavern-keeper', BAKER: 'Bram the baker', GARDEN: 'Gus the gardener',
  STABLE: 'Stan the stableman', CHAPEL: 'Sister Wren', POTTER: 'Pru the potter',
  SMITHY: 'Soot the smith', BREWER: 'Brewster the brewer', COOPER: 'Cask the cooper',
  WEAVER: 'Willa the weaver', FERRY: 'Ned the ferryman', BAKERY: 'Babs the baker',
  LIBRARY: 'Lark the librarian', THEATRE: 'Tess the tragedian', HOSPITAL: 'Hattie the healer',
  FACTORY: 'Fergus the foreman', GRANARY: 'Gran the granary-keeper', PRINTERY: 'Pip the pressman',
  BREWERY: 'Barley the brewer', POTTERY: 'Pella the potter', FORGE: 'Flint the smith',
  LOOM: 'Loomis the weaver', WELL: 'Wanda the well-keeper', STALL: 'Sal the stall-keeper',
  KILN: 'Kip the kilnman', SCHOOL: 'Miss Quill', SMITH: 'Sam the smith',
  MILLER: 'Mara the miller', FARMER: 'Fen the farmer', PRINTER: 'Pete the printer',
  TOWER: 'Tilda the watchkeeper', CARTER: 'Clem the carter', MILLHOUSE: 'Holly the miller',
  FARMHOUSE: 'Hazel the farmer', FERRYMAN: 'Finn the ferryman', GARDENER: 'Gertie the gardener',
  WEAVERY: 'Winnie the weaver', COOPERY: 'Coop the cooper', WINERY: 'Vera the vintner',
  MEADERY: 'Mabel the mead-maker', TAVERNER: 'Tomas the tapster',
  // v6 item 2: the six unlock words get residents too.
  SHOPMAN: 'Sol the shopman', STALLER: 'Sid the staller',
  FORGEMAN: 'Falk the forgeman', CHAPMAN: 'Chet the chapman',
  WELLHOUSE: 'Wren the wellhouse keeper', KILNMAN: 'Kane the kilnman',
};

// Pip's one line a day (v6 item 5): seeded from a separate stream, one of
// seven lines, storm days get the storm line.
export const PIP_LINES = [
  'Pip oils the press and hums a tune.',
  'Pip counts the rooftops and grins.',
  'Pip chalks a new sign: "MORE TOWNSFOLK WANTED".',
  'Pip trades a story for a spare tile.',
  'Pip sweeps the square and waves at the builders.',
  'Pip sketches the skyline in the margins.',
  'Pip dreams of a town that never sleeps.',
];
export const PIP_STORM_LINE = 'Pip boards the windows and keeps the ink dry.';

// The rival (v6 item 5): Mayor Bramble of Inkwick. A seeded curve,
// ending ~90-98 folk on Day 7 of the default seed — close to, but below,
// the greedy 112. Narrative + benchmark ONLY, never a lose condition.
export const RIVAL_NAME = 'Mayor Bramble of Inkwick';
export const RIVAL_TOWN = 'Inkwick';
// in endless it recurs every 7 days from the first). On a storm day each
// building eats `extraPerBuilding` tiles more at dawn — the storm is
// announced the evening before, so the player can stock tiles. A storm is
// pressure with warning, never a surprise tax.
export const STORM = {
  minDay: 3,
  maxDay: 5,
  extraPerBuilding: 1,
};

// Unlock words (v6 item 2): six more words, each using ONLY syllables
// that already exist in SYLLABLES (audited 4 Des: MAN from FERRYMAN,
// HOUSE from MILLHOUSE/FARMHOUSE, CHAP from CHAPEL, ER common). They
// never enter buildBag (the bag stays base-50), so the tray never
// changes; they only appear in the catalogue once unlocked. All are
// 2-syllable, 8 folk, ratio 4 — appended LAST, so the greedy bot's
// picks (ties broken by catalogue order) never change on a fresh
// profile, and only grow stronger once unlocked.
export const UNLOCK_WORDS = [
  { name: 'SHOPMAN', syllables: ['SHOP', 'MAN'], trigger: 'first-contract', blurb: 'The shopkeeper’s apprentice, quick with the scales.', def: 'A man who works in a shop.' },
  { name: 'STALLER', syllables: ['STALL', 'ER'], trigger: 'streak-3', blurb: 'A stall-keeper who never misses a market day.', def: 'A person who keeps a market stall.' },
  { name: 'FORGEMAN', syllables: ['FORGE', 'MAN'], trigger: 'first-storm', blurb: 'The smith who kept the forge lit through the storm.', def: 'A man who works at a forge.' },
  { name: 'CHAPMAN', syllables: ['CHAP', 'MAN'], trigger: 'first-win', blurb: 'A travelling chapman with a town to call home.', def: 'A travelling merchant.' },
  { name: 'WELLHOUSE', syllables: ['WELL', 'HOUSE'], trigger: 'full-town', blurb: 'A house by the well — the town’s meeting place.', def: 'A small house built over a well.' },
  { name: 'KILNMAN', syllables: ['KILN', 'MAN'], trigger: 'endless-10', blurb: 'The kiln-keeper, ten days in and still firing.', def: 'A man who tends a kiln.' },
];

// Achievements (v6 item 2): eight honours, stored in localStorage and
// shown in the menu's PRESS HONOURS panel (locked ones greyed).
export const ACHIEVEMENTS = [
  { id: 'first-brick', name: 'First Brick', text: 'Raise your first building.' },
  { id: 'first-order', name: 'First Order', text: 'Fulfil your first town order.' },
  { id: 'streak-3', name: 'Three in a Row', text: 'Fulfil orders 3 days running.' },
  { id: 'storm-survivor', name: 'Storm Survivor', text: 'Keep the town standing through a storm.' },
  { id: 'town-complete', name: 'Town Complete', text: 'Reach 100 townsfolk.' },
  { id: 'early-press', name: 'Early Press', text: 'Win by Day 5 or earlier.' },
  { id: 'full-town', name: 'Full Town', text: 'Have all 12 lots standing at once.' },
  { id: 'endless-10', name: 'Ten Days On', text: 'Reach Day 10 in Endless.' },
];

// Difficulties (v6 item 12): Classic only — Daily stays Normal (fair
// for everyone), Endless ignores difficulty (its own tuning). NORMAL is
// exactly v5.1 (the anchor). EASY: target 80, no storms, no missed-order
// penalty, tray 14. HARD: storms Days 2-4, storm upkeep +2/building.
export const DIFFICULTIES = {
  easy: { label: 'EASY', target: 80, traySize: 14, storms: false, missedCost: 0, stormExtra: 1 },
  normal: { label: 'NORMAL', target: 100, traySize: 12, storms: true, missedCost: 1, stormExtra: 1 },
  hard: { label: 'HARD', target: 100, traySize: 12, storms: true, missedCost: 1, stormExtra: 2, stormDays: [2, 3, 4] },
};

// Missed town orders (v5): a contract left unfulfilled when the day ends
// wastes this many tiles from the tray — the town ordered it and nobody
// built it. Small, readable, and it makes "build it today" a real cost.
export const MISSED_CONTRACT_TILE_COST = 1;

// Endless-mode tuning: upkeep grows by this many tiles per building every
// `upkeepExtraPerWeekEvery` days survived (day 8+ costs 2 tiles per
// building, day 15+ costs 3, ...). Classic/daily always pay 1.
export const ENDLESS = {
  upkeepExtraPerWeek: 1,
  upkeepExtraPerWeekEvery: 7,
};

// Mode labels for the HUD and the end screen.
export const MODES = {
  classic: { label: 'CLASSIC' },
  daily: { label: 'DAILY' },
  endless: { label: 'ENDLESS' },
};
// the letterpress theme — each day the press favours one sort of type.
export const KEYSTONES = ['K', 'R', 'E', 'A', 'T', 'S', 'B'];

// Two contracts per day, drawn from this pool in seeded order (2- and
// 3-syllable words only — contracts should ask for real effort).
export const CONTRACT_POOL = [
  'BAKERY', 'LIBRARY', 'MARKET', 'TAVERN', 'THEATRE', 'FACTORY',
  'GARDEN', 'SMITHY', 'BREWERY', 'POTTERY', 'HOSPITAL', 'GRANARY',
  'CHAPEL', 'PRINTERY', 'BREWER', 'WEAVER', 'COOPER', 'FERRY',
];

// The letterpress palette. Five named colours with roles, plus paper and ink.
export const PALETTE = {
  paper: '#F7F1E3', // the page the town is printed on
  ink: '#1E2A38', // text and rules
  vermilion: '#D9482B', // accent: keystone, errors, call-to-action
  mustard: '#E9A820', // gold: contracts, bonuses, townsfolk
  sage: '#7A9B76', // ok / built / production
  slate: '#4A6B8A', // secondary: water, dusk, quiet panels
};
