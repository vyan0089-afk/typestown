// TYPESTOWN — art.js
// One job: the town as a PLACE, drawn in code. Every building gets a small
// procedural letterpress illustration (inline SVG, no image files, no
// network), the skyline above the lots grows as buildings rise, and Pip
// the pressman — the town's tiny printer — lives in the menu and the coach.
// Pure functions of a building's name: deterministic, no Math.random.
//
// A building icon is a 48x48 letterpress print: an ink roof (4 variants by
// name hash — v7 added the mansard + dormer), a paper body, a door,
// windows, and one pictorial glyph that says what the building IS (a cross for the hospital, blades for the
// mill, a boat for the ferry). At 34 px in a lot card the glyph reads as a
// picture, not as text — that is the whole point of v5's first fix.

// v6 item 10: the sun takes the season's colour (SEASON_SUN in config.js).
import { SEASON_SUN } from './config.js';

const INK = '#1E2A38';
const PAPER = '#FFFDF6';
const VERMILION = '#D9482B';
const MUSTARD = '#E9A820';
const SAGE = '#7A9B76';
const SLATE = '#4A6B8A';

export function hashName(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// One pictorial glyph per building, drawn in the 48x48 box. Each is a few
// SVG primitives — a cross, a boat, a barrel — placed where it reads best
// (on the roof, above the roofline, or on the building's face).
// Exported so the playtest can prove no two buildings share a glyph.
export const GLYPHS = {
  INN: `<circle cx="30" cy="29" r="3" fill="none" stroke="${VERMILION}" stroke-width="2"/><line x1="33" y1="29" x2="40" y2="29" stroke="${VERMILION}" stroke-width="2"/><line x1="37" y1="29" x2="37" y2="32" stroke="${VERMILION}" stroke-width="2"/>`,
  MILL: `<g stroke="${INK}" stroke-width="2" stroke-linecap="round"><line x1="24" y1="10" x2="24" y2="2"/><line x1="24" y1="10" x2="31" y2="6"/><line x1="24" y1="10" x2="17" y2="6"/><line x1="24" y1="10" x2="24" y2="18"/></g><circle cx="24" cy="10" r="2" fill="${INK}"/>`,
  FARM: `<line x1="24" y1="8" x2="24" y2="20" stroke="${MUSTARD}" stroke-width="2"/><g fill="${MUSTARD}"><circle cx="20" cy="11" r="1.8"/><circle cx="28" cy="11" r="1.8"/><circle cx="20" cy="15" r="1.8"/><circle cx="28" cy="15" r="1.8"/><circle cx="24" cy="8" r="1.8"/></g>`,
  BARN: `<g stroke="#fff" stroke-width="2"><line x1="16" y1="30" x2="32" y2="42"/><line x1="32" y1="30" x2="16" y2="42"/></g>`,
  SHOP: `<g><polygon points="10,22 16,26 22,22" fill="${VERMILION}"/><polygon points="22,22 28,26 34,22" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><polygon points="34,22 40,26 46,22" fill="${VERMILION}"/></g>`,
  PIER: `<line x1="8" y1="46" x2="40" y2="46" stroke="${SLATE}" stroke-width="2"/><line x1="14" y1="40" x2="14" y2="47" stroke="${INK}" stroke-width="2"/><line x1="34" y1="40" x2="34" y2="47" stroke="${INK}" stroke-width="2"/>`,
  DOCK: `<g stroke="${INK}" stroke-width="2"><line x1="36" y1="6" x2="36" y2="20"/><line x1="36" y1="6" x2="24" y2="6"/><line x1="24" y1="6" x2="24" y2="12"/></g>`,
  MINT: `<circle cx="24" cy="13" r="6" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><circle cx="24" cy="13" r="2.5" fill="none" stroke="${INK}" stroke-width="1.5"/>`,
  MARKET: `<line x1="24" y1="12" x2="24" y2="32" stroke="${INK}" stroke-width="2"/><line x1="14" y1="16" x2="34" y2="16" stroke="${INK}" stroke-width="2"/><line x1="15" y1="16" x2="15" y2="22" stroke="${INK}" stroke-width="1.5"/><line x1="33" y1="16" x2="33" y2="22" stroke="${INK}" stroke-width="1.5"/><path d="M11,22 a4,3.5 0 0,0 8,0 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/><path d="M29,22 a4,3.5 0 0,0 8,0 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/>`,
  TAVERN: `<rect x="18" y="26" width="12" height="11" rx="2" fill="${VERMILION}" stroke="${INK}" stroke-width="1.5"/><path d="M30,29 q6,2 0,7" fill="none" stroke="${INK}" stroke-width="2"/>`,
  // v8: every duplicate glyph is now distinct — the wheat family (FARM /
  // BAKER / BAKERY / GRANARY / FARMER / FARMHOUSE) and the barrel family
  // (BREWER / COOPER / BREWERY / COOPERY / WINERY) used to share one
  // drawing each, so six buildings looked identical at 34 px. Each
  // building now has its own picture: a loaf, a basket, a silo, a
  // pitchfork, a house, a vat, two barrels, grapes.
  BAKER: `<rect x="17" y="27" width="14" height="9" rx="4" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><line x1="21" y1="30" x2="25" y2="33" stroke="${INK}" stroke-width="1.5"/><line x1="26" y1="30" x2="30" y2="33" stroke="${INK}" stroke-width="1.5"/>`,
  GARDEN: `<g><circle cx="24" cy="12" r="3" fill="${VERMILION}"/><circle cx="24" cy="5" r="2.2" fill="${SAGE}"/><circle cx="24" cy="19" r="2.2" fill="${SAGE}"/><circle cx="17" cy="12" r="2.2" fill="${SAGE}"/><circle cx="31" cy="12" r="2.2" fill="${SAGE}"/></g>`,
  STABLE: `<path d="M17,16 a7,7 0 0,1 14,0" fill="none" stroke="${INK}" stroke-width="2.5"/><line x1="17" y1="16" x2="17" y2="19" stroke="${INK}" stroke-width="2.5"/><line x1="31" y1="16" x2="31" y2="19" stroke="${INK}" stroke-width="2.5"/>`,
  CHAPEL: `<path d="M18,18 a6,6 0 0,1 12,0 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><circle cx="24" cy="20" r="1.8" fill="${INK}"/>`,
  POTTER: `<path d="M19,26 q-3,6 2,10 q3,2 6,0 q5,-4 2,-10 q-2,-2 -5,-2 q-3,0 -5,2 z" fill="${SLATE}" stroke="${INK}" stroke-width="1.5"/>`,
  SMITHY: `<path d="M14,30 h20 l-3,4 h-9 l-2,4 h-4 l2,-4 h-4 z" fill="${INK}"/>`,
  BREWER: `<rect x="16" y="26" width="16" height="12" rx="5" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><line x1="20" y1="26" x2="20" y2="38" stroke="${INK}" stroke-width="1.5"/><line x1="28" y1="26" x2="28" y2="38" stroke="${INK}" stroke-width="1.5"/>`,
  COOPER: `<rect x="17" y="30" width="14" height="9" rx="4" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><rect x="20" y="21" width="8" height="8" rx="3" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/>`,
  WEAVER: `<path d="M14,28 q4,-4 8,0 q4,4 8,0 q4,-4 8,0" fill="none" stroke="${VERMILION}" stroke-width="2"/><path d="M14,35 q4,-4 8,0 q4,4 8,0 q4,-4 8,0" fill="none" stroke="${VERMILION}" stroke-width="2"/>`,
  FERRY: `<path d="M12,40 l24,0 l-4,5 l-16,0 z" fill="${SLATE}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="40" x2="24" y2="28" stroke="${INK}" stroke-width="2"/><polygon points="24,28 24,38 33,38" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>`,
  BAKERY: `<path d="M16,30 h16 l-2,8 h-12 z" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><circle cx="20" cy="28" r="2.4" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/><circle cx="24" cy="27" r="2.4" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/><circle cx="28" cy="28" r="2.4" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/>`,
  LIBRARY: `<g stroke="${INK}" stroke-width="1.5"><rect x="15" y="26" width="5" height="12" fill="${VERMILION}"/><rect x="21" y="24" width="5" height="14" fill="${MUSTARD}"/><rect x="27" y="27" width="5" height="11" fill="${SAGE}"/></g>`,
  THEATRE: `<polygon points="24,4 26.5,11 34,11 28,15.5 30,23 24,19 18,23 20,15.5 14,11 21.5,11" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/>`,
  HOSPITAL: `<rect x="21" y="24" width="6" height="15" fill="${VERMILION}"/><rect x="16" y="28" width="16" height="6" fill="${VERMILION}"/>`,
  FACTORY: `<g fill="${SLATE}"><circle cx="34" cy="6" r="2"/><circle cx="37" cy="3" r="1.6"/><circle cx="31" cy="3" r="1.6"/></g>`,
  GRANARY: `<rect x="19" y="20" width="10" height="18" rx="5" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><path d="M19,20 a5,5 0 0,1 10,0 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><line x1="19" y1="28" x2="29" y2="28" stroke="${INK}" stroke-width="1"/><line x1="19" y1="33" x2="29" y2="33" stroke="${INK}" stroke-width="1"/>`,
  PRINTERY: `<rect x="17" y="25" width="14" height="13" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><text x="24" y="36" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="${INK}">T</text>`,
  BREWERY: `<rect x="18" y="24" width="12" height="14" rx="2" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><path d="M21,20 q2,-3 0,-6 M27,20 q-2,-3 0,-6" fill="none" stroke="${SLATE}" stroke-width="1.5" stroke-linecap="round"/>`,
  POTTERY: `<path d="M21,24 q-4,3 -2,8 q1,4 5,4 q4,0 5,-4 q2,-5 -2,-8 q-1,-2 -3,-2 q-2,0 -3,2 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><path d="M31,34 a5,4 0 0,1 10,0 z" fill="${SLATE}" stroke="${INK}" stroke-width="1"/>`,
  FORGE: `<path d="M24,4 q6,8 4,13 q4,-2 2,5 q-2,6 -6,6 q-5,0 -6,-6 q-1,-6 3,-10 q1,-4 3,-8 z" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/>`,
  LOOM: `<g stroke="${INK}" stroke-width="2"><line x1="16" y1="24" x2="16" y2="40"/><line x1="32" y1="24" x2="32" y2="40"/><line x1="14" y1="24" x2="34" y2="24"/></g><g stroke="${VERMILION}" stroke-width="1.5"><line x1="20" y1="28" x2="28" y2="28"/><line x1="20" y1="32" x2="28" y2="32"/><line x1="20" y1="36" x2="28" y2="36"/></g>`,
  WELL: `<polygon points="14,22 24,14 34,22" fill="${INK}"/><rect x="18" y="26" width="12" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="22" x2="24" y2="26" stroke="${INK}" stroke-width="1.5"/>`,
  STALL: `<line x1="14" y1="32" x2="34" y2="32" stroke="${INK}" stroke-width="2"/><line x1="18" y1="32" x2="16" y2="40" stroke="${INK}" stroke-width="2"/><line x1="30" y1="32" x2="32" y2="40" stroke="${INK}" stroke-width="2"/><line x1="24" y1="32" x2="24" y2="20" stroke="${INK}" stroke-width="1.5"/><polygon points="24,20 32,23 24,26" fill="${VERMILION}"/>`,
  KILN: `<path d="M16,38 a8,8 0 0,1 16,0 z" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><path d="M24,20 q3,4 2,7 q2,-1 1,3 q-1,3 -3,3 q-2,0 -3,-3 q-1,-3 1,-5 q0,-2 2,-5 z" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/>`,
  SCHOOL: `<path d="M12,28 q6,-4 12,0 q6,-4 12,0 l0,10 q-6,-4 -12,0 q-6,-4 -12,0 z" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="28" x2="24" y2="38" stroke="${INK}" stroke-width="1.5"/>`,
  MILLER: `<rect x="18" y="27" width="12" height="11" rx="4" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><path d="M21,27 q3,-4 6,0" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="24" cy="23" r="2.5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`,
  FARMER: `<line x1="24" y1="20" x2="24" y2="40" stroke="${INK}" stroke-width="2"/><line x1="18" y1="14" x2="18" y2="22" stroke="${INK}" stroke-width="2"/><line x1="24" y1="14" x2="24" y2="22" stroke="${INK}" stroke-width="2"/><line x1="30" y1="14" x2="30" y2="22" stroke="${INK}" stroke-width="2"/><line x1="18" y1="22" x2="30" y2="22" stroke="${INK}" stroke-width="2"/>`,
  PRINTER: `<rect x="16" y="26" width="16" height="10" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="26" x2="24" y2="16" stroke="${INK}" stroke-width="2"/><rect x="19" y="12" width="10" height="5" fill="${INK}"/><rect x="20" y="38" width="8" height="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`,
  TOWER: `<line x1="24" y1="2" x2="24" y2="12" stroke="${INK}" stroke-width="2"/><polygon points="24,2 34,5 24,9" fill="${VERMILION}"/>`,
  CARTER: `<rect x="13" y="28" width="22" height="9" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><circle cx="18" cy="40" r="3" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><circle cx="30" cy="40" r="3" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>`,
  MILLHOUSE: `<polygon points="14,32 24,24 34,32" fill="${INK}"/><rect x="17" y="32" width="14" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><g stroke="${INK}" stroke-width="1.5" stroke-linecap="round"><line x1="38" y1="12" x2="38" y2="6"/><line x1="38" y1="12" x2="43" y2="9"/><line x1="38" y1="12" x2="33" y2="9"/><line x1="38" y1="12" x2="38" y2="18"/></g><circle cx="38" cy="12" r="1.5" fill="${INK}"/>`,
  FARMHOUSE: `<polygon points="14,32 24,24 34,32" fill="${INK}"/><rect x="17" y="32" width="14" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><circle cx="39" cy="11" r="3" fill="${MUSTARD}" stroke="${INK}" stroke-width="1"/>`,
  SMITH: `<line x1="24" y1="22" x2="24" y2="40" stroke="${INK}" stroke-width="2.5"/><rect x="16" y="15" width="16" height="7" rx="2" fill="${INK}"/>`,
  FERRYMAN: `<path d="M12,40 l24,0 l-4,5 l-16,0 z" fill="${SLATE}" stroke="${INK}" stroke-width="1.5"/><line x1="30" y1="40" x2="30" y2="26" stroke="${INK}" stroke-width="2"/><circle cx="30" cy="23" r="2.5" fill="${INK}"/>`,
  GARDENER: `<line x1="20" y1="40" x2="28" y2="28" stroke="${INK}" stroke-width="2"/><polygon points="28,28 34,24 32,31" fill="${SLATE}" stroke="${INK}" stroke-width="1"/><line x1="15" y1="40" x2="15" y2="32" stroke="${SAGE}" stroke-width="2"/><path d="M15,32 q-4,-3 -6,0 M15,32 q4,-3 6,0" fill="none" stroke="${SAGE}" stroke-width="1.5"/>`,
  WEAVERY: `<rect x="15" y="26" width="18" height="12" rx="2" fill="${VERMILION}" stroke="${INK}" stroke-width="1.5"/><line x1="15" y1="30" x2="33" y2="30" stroke="${PAPER}" stroke-width="1"/><line x1="15" y1="34" x2="33" y2="34" stroke="${PAPER}" stroke-width="1"/>`,
  COOPERY: `<rect x="13" y="28" width="10" height="10" rx="4" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><rect x="25" y="28" width="10" height="10" rx="4" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/>`,
  WINERY: `<g fill="${SLATE}"><circle cx="20" cy="30" r="2.5"/><circle cx="28" cy="30" r="2.5"/><circle cx="24" cy="34" r="2.5"/><circle cx="20" cy="38" r="2.5"/><circle cx="28" cy="38" r="2.5"/></g><line x1="24" y1="26" x2="24" y2="22" stroke="${INK}" stroke-width="1.5"/><path d="M24,22 q5,-3 8,-1" fill="none" stroke="${SAGE}" stroke-width="1.5"/>`,
  MEADERY: `<rect x="17" y="26" width="14" height="12" rx="4" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="20" x2="24" y2="26" stroke="${INK}" stroke-width="2"/><circle cx="24" cy="19" r="2" fill="${INK}"/>`,
  TAVERNER: `<line x1="14" y1="34" x2="34" y2="34" stroke="${INK}" stroke-width="2"/><rect x="17" y="26" width="5" height="8" rx="1" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/><rect x="26" y="26" width="5" height="8" rx="1" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/>`,
  // v8: the six unlock words had NO glyph at all (plain house when
  // unlocked). Each gets its own picture now.
  SHOPMAN: `<circle cx="24" cy="30" r="6" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><path d="M21,25 q3,-4 6,0" fill="none" stroke="${INK}" stroke-width="1.5"/>`,
  STALLER: `<line x1="24" y1="40" x2="24" y2="22" stroke="${INK}" stroke-width="2"/><polygon points="24,22 34,25 24,28" fill="${VERMILION}"/>`,
  FORGEMAN: `<path d="M24,8 q2,3 1,5 q1,-1 1,2 q0,2 -2,2 q-2,0 -2,-2 q0,-2 1,-3 q0,-1 1,-4 z" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/><path d="M14,30 h20 l-3,4 h-9 l-2,4 h-4 l2,-4 h-4 z" fill="${INK}"/>`,
  CHAPMAN: `<rect x="18" y="26" width="12" height="11" rx="3" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><line x1="24" y1="26" x2="24" y2="21" stroke="${INK}" stroke-width="2"/><circle cx="24" cy="19" r="2" fill="${INK}"/>`,
  WELLHOUSE: `<polygon points="14,32 24,24 34,32" fill="${INK}"/><rect x="17" y="32" width="14" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><path d="M38,10 q3,4 0,6 q-3,-2 0,-6 z" fill="${SLATE}"/>`,
  KILNMAN: `<path d="M24,10 q2,3 1,5 q1,-1 1,2 q0,2 -2,2 q-2,0 -2,-2 q0,-2 1,-3 q0,-1 1,-4 z" fill="${VERMILION}" stroke="${INK}" stroke-width="1"/><rect x="18" y="34" width="12" height="6" fill="#B5651D" stroke="${INK}" stroke-width="1.5"/>`,
};

// v7: richer icons — window cross-bars, door knob + step, ground shadow,
// roof shingles, a chimney on fire buildings, waves under water buildings,
// and a 4th roof variant (mansard + dormer). All deterministic by name hash.
const CHIMNEY_BUILDINGS = ['FACTORY', 'FORGE', 'KILN', 'SMITHY', 'BAKERY', 'BREWERY', 'SMITH', 'POTTERY'];
const WATER_BUILDINGS = ['PIER', 'DOCK', 'FERRY'];
function windowSvg(x) {
  return `<rect x="${x}" y="27" width="5" height="5" fill="${INK}"/><line x1="${x + 2.5}" y1="27" x2="${x + 2.5}" y2="32" stroke="${PAPER}" stroke-width="1"/><line x1="${x}" y1="29.5" x2="${x + 5}" y2="29.5" stroke="${PAPER}" stroke-width="1"/>`;
}
export function iconInner(name) {
  const h = hashName(name);
  const roof = h % 4;
  const windows = 1 + (h % 3);
  const isBarn = name === 'BARN';
  const isWater = WATER_BUILDINGS.includes(name);
  let roofSvg;
  if (roof === 0) {
    roofSvg = `<polygon points="6,22 24,7 42,22" fill="${INK}"/><line x1="13" y1="16" x2="35" y2="16" stroke="${PAPER}" stroke-width="1" opacity="0.45"/><line x1="18" y1="11" x2="30" y2="11" stroke="${PAPER}" stroke-width="1" opacity="0.45"/>`;
  } else if (roof === 1) {
    roofSvg = `<rect x="7" y="14" width="34" height="8" fill="${INK}"/><rect x="32" y="7" width="5" height="8" fill="${INK}"/>`;
  } else if (roof === 2) {
    roofSvg = `<path d="M7,22 Q24,5 41,22 Z" fill="${INK}"/>`;
  } else {
    roofSvg = `<path d="M8,22 L14,10 L34,10 L40,22 Z" fill="${INK}"/><rect x="21" y="12" width="6" height="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`;
  }
  const chimney = (roof !== 1 && CHIMNEY_BUILDINGS.includes(name))
    ? `<rect x="33" y="7" width="6" height="10" fill="${INK}"/>` : '';
  const winSvg = windows >= 1 ? windowSvg(14) : '';
  const win2 = windows >= 2 ? windowSvg(29) : '';
  const win3 = windows >= 3 ? windowSvg(21.5) : '';
  const bodyFill = isBarn ? VERMILION : PAPER;
  const ground = isWater
    ? `<path d="M8,45 q4,-2 8,0 q4,2 8,0 q4,-2 8,0 q4,2 8,0" fill="none" stroke="${SLATE}" stroke-width="1.5"/>`
    : `<ellipse cx="24" cy="45" rx="14" ry="2" fill="${INK}" opacity="0.12"/>`;
  const wellBucket = name === 'WELL'
    ? `<line x1="33" y1="22" x2="33" y2="24" stroke="${INK}" stroke-width="1"/><rect x="30" y="24" width="6" height="5" fill="${SLATE}" stroke="${INK}" stroke-width="1"/>` : '';
  return `${ground}${roofSvg}${chimney}<rect x="10" y="22" width="28" height="22" fill="${bodyFill}" stroke="${INK}" stroke-width="1.5"/>${winSvg}${win2}${win3}<rect x="21" y="34" width="6" height="10" fill="${INK}"/><circle cx="25.5" cy="39" r="1" fill="${PAPER}"/><line x1="19" y1="44" x2="29" y2="44" stroke="${INK}" stroke-width="1.5"/>${GLYPHS[name] || ''}${wellBucket}`;
}

export function iconSVG(name, size = 34) {
  return `<svg class="b-icon" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${iconInner(name)}</svg>`;
}

// A dashed empty-lot house: the promise of a building, not yet printed.
export function emptyIconSVG(size = 34) {
  return `<svg class="b-icon empty-icon" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="${SLATE}" stroke-width="1.5" stroke-dasharray="3 2"><polygon points="8,24 24,10 40,24"/><rect x="12" y="24" width="24" height="18"/><rect x="21" y="32" width="6" height="10"/></g></svg>`;
}

// Pip the pressman — the town's tiny printer. Round head, vermilion cap,
// sage apron, and a type block with the letter T.
// v6 item 1: moods. neutral (default), happy (win), worried (storm),
// proud (streak >= 2), determined (lose). Only the face changes — the
// body stays the same, so every Pip is recognisably Pip.
export function mascotInner(mood = 'neutral') {
  let face = '';
  if (mood === 'happy') {
    face = `<path d="M24,22 q3,-3 6,0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M34,22 q3,-3 6,0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M26,28 Q32,36 38,28 Q32,31 26,28 Z" fill="${INK}"/>`;
  } else if (mood === 'worried') {
    face = `<line x1="24" y1="19" x2="30" y2="21" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><line x1="40" y1="19" x2="34" y2="21" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><circle cx="27.5" cy="24" r="1.6" fill="${INK}"/><circle cx="36.5" cy="24" r="1.6" fill="${INK}"/><path d="M27,30 q2.5,-2 5,0 q2.5,2 5,0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  } else if (mood === 'proud') {
    face = `<polygon points="32,13 33.5,17 38,17 34.5,19.5 35.8,24 32,21.5 28.2,24 29.5,19.5 26,17 30.5,17" fill="${MUSTARD}" stroke="${INK}" stroke-width="0.8"/><circle cx="27.5" cy="24" r="1.6" fill="${INK}"/><circle cx="36.5" cy="24" r="1.6" fill="${INK}"/><path d="M27,29 Q32,33 37,29" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  } else if (mood === 'determined') {
    face = `<line x1="24" y1="19" x2="30" y2="21.5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><line x1="40" y1="19" x2="34" y2="21.5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><circle cx="27.5" cy="24" r="1.6" fill="${INK}"/><circle cx="36.5" cy="24" r="1.6" fill="${INK}"/><line x1="27" y1="30" x2="37" y2="30" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  } else {
    face = `<circle cx="27.5" cy="24" r="1.6" fill="${INK}"/><circle cx="36.5" cy="24" r="1.6" fill="${INK}"/><path d="M27,29 Q32,33 37,29" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  return `<rect x="18" y="5" width="28" height="8" rx="2" fill="${VERMILION}" stroke="${INK}" stroke-width="1.5"/><rect x="15" y="12" width="34" height="4" fill="${VERMILION}" stroke="${INK}" stroke-width="1.5"/><circle cx="32" cy="25" r="12" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>${face}<rect x="19" y="38" width="26" height="22" rx="3" fill="${SAGE}" stroke="${INK}" stroke-width="1.5"/><g class="pip-arm"><line x1="42" y1="44" x2="52" y2="40" stroke="${INK}" stroke-width="2"/><rect x="46" y="31" width="13" height="13" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/><text x="52.5" y="41" text-anchor="middle" font-family="Georgia, serif" font-size="10" font-weight="700" fill="${INK}">T</text></g><line x1="26" y1="60" x2="26" y2="63" stroke="${INK}" stroke-width="2"/><line x1="38" y1="60" x2="38" y2="63" stroke="${INK}" stroke-width="2"/>`;
}

export function mascotSVG(size = 64, mood = 'neutral', wave = false) {
  // v8: `wave` makes Pip wave his type block (the win screen) — the arm
  // + block rotate together (see .pip-wave in style.css).
  return `<svg class="mascot${wave ? ' pip-wave' : ''}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${mascotInner(mood)}</svg>`;
}

// The skyline strip: one little silhouette per standing building, in lot
// order, with a mustard sun and Pip standing at the end. It grows as the
// town grows — the town becomes a place you can see.
// v6 item 1: drifting clouds (2-3, positions from the town-name hash —
// deterministic, so the same town always has the same sky). The drift
// animation is frozen in ?shot= mode (CSS: body.shot-mode .cloud).
// v7: sun rays (shared by the skyline and the demo strip). Static lines,
// so they render identically in ?shot= mode.
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
  const a = (deg * Math.PI) / 180;
  const x1 = 26 + Math.cos(a) * 10, y1 = 13 + Math.sin(a) * 10;
  const x2 = 26 + Math.cos(a) * 13.5, y2 = 13 + Math.sin(a) * 13.5;
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
}).join('');
// v7: a cloud is TWO nested groups — the outer one positions it (SVG
// transform attribute), the inner one drifts (CSS animation). v6 put the
// CSS class on the same <g> as the transform attribute, and a CSS
// animation OVERRIDES the attribute, so the clouds bunched at the top
// left instead of spreading across the sky. Nesting fixes that.
function cloudG(x, y, s, dur, cls = 'cloud') {
  return `<g transform="translate(${x},${y}) scale(${s})"><g class="${cls}" style="animation-duration:${dur}s"><ellipse cx="0" cy="0" rx="11" ry="5" fill="#FFFDF6" stroke="${INK}" stroke-width="1"/><ellipse cx="9" cy="-3" rx="8" ry="5" fill="#FFFDF6" stroke="${INK}" stroke-width="1"/><ellipse cx="-9" cy="-2" rx="7" ry="4" fill="#FFFDF6" stroke="${INK}" stroke-width="1"/></g></g>`;
}
function birdG(x, y, dur) {
  return `<g transform="translate(${x},${y})"><g class="bird" style="animation-duration:${dur}s"><path d="M0,0 q4,-4 8,0 q4,4 8,0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/></g></g>`;
}
export function skylineSVG(lots, townName = '', season = '', cheer = false, phase = 'noon') {
  const standing = lots.filter(Boolean).map((l) => l.building.name);
  // v8: the sun follows the day phase — gold in the morning, the
  // season's colour at noon, vermilion as it sets at dusk. The phase is
  // the same rule render.js uses for the board tint, so the sky, the sun
  // and the board change together and the day-phase transition is felt.
  const sunColor = phase === 'dusk' ? VERMILION : phase === 'morning' ? MUSTARD : (SEASON_SUN[season] || MUSTARD);
  const sun = `<circle cx="26" cy="13" r="7" fill="${sunColor}" stroke="${INK}" stroke-width="1.5"/>${RAYS}`;
  // v8: a low hill behind the town — the skyline has depth now, not just
  // a flat ground line.
  const hill = `<path d="M0,50 Q120,40 240,50 T480,50 L480,56 L0,56 Z" fill="#EFE6D2"/>`;
  const ground = `<line x1="4" y1="50" x2="476" y2="50" stroke="${INK}" stroke-width="2"/>`;
  const h = hashName(townName || 'TYPESTOWN');
  // Near clouds (drift) + far clouds (slower, smaller — parallax).
  const clouds = cloudG(90 + (h % 90), 10, 1, 44 + (h % 17)) + cloudG(280 + (h % 80), 18, 0.8, 52 + (h % 9)) + cloudG(380 + ((h >> 3) % 60), 8, 0.9, 47 + (h % 13))
    + cloudG(160 + (h % 120), 6, 0.55, 74 + (h % 11), 'cloud far') + cloudG(320 + ((h >> 5) % 90), 14, 0.5, 81 + (h % 7), 'cloud far');
  const birds = birdG(150 + (h % 120), 22, 17 + (h % 6)) + birdG(300 + ((h >> 4) % 90), 14, 21 + (h % 5));
  if (standing.length === 0) {
    const dashedHouse = `<g fill="none" stroke="${SLATE}" stroke-width="1.5" stroke-dasharray="3 2"><polygon points="68,30 77,21 86,30"/><rect x="70" y="30" width="14" height="12"/><rect x="75" y="34" width="4" height="8"/></g>`;
    // v9: this line sits on the meadow photo now — SLATE measured 3.1–4.1
    // on the washed photo (fails WCAG AA 4.5); INK measures 8.0–10.6.
    return `<svg class="skyline-svg" viewBox="0 0 480 56" role="img" aria-label="Empty skyline — build your first word">${sun}${clouds}${birds}${hill}${ground}${dashedHouse}<text x="104" y="34" font-family="Georgia, serif" font-size="14" font-style="italic" fill="${INK}">the skyline is empty — build your first word</text></svg>`;
  }
  const step = Math.min(40, 400 / Math.max(1, standing.length));
  const icons = standing.map((name, i) =>
    `<svg x="${56 + i * step}" y="12" width="34" height="34" viewBox="0 0 48 48">${iconInner(name)}</svg>`).join('');
  const pipX = 56 + standing.length * step + 8;
  const pip = `<svg class="mascot${cheer ? ' pip-cheer' : ''}" x="${Math.min(pipX, 436)}" y="10" width="34" height="34" viewBox="0 0 64 64">${mascotInner()}</svg>`;
  return `<svg class="skyline-svg" viewBox="0 0 480 56" role="img" aria-label="Skyline: ${standing.length} building${standing.length === 1 ? '' : 's'} standing">${sun}${clouds}${birds}${hill}${ground}${icons}${pip}</svg>`;
}

// v6 item 19: the demo strip for the menu — a busy example town (8
// buildings + clouds + Pip) that the menu "builds" one building at a
// time. Pure decoration: it never touches game state. Each building is
// a <g class="demo-bldg"> so render.js can pop them in turn.
export function demoStripSVG() {
  const demo = ['INN', 'MARKET', 'LIBRARY', 'THEATRE', 'FARM', 'MILL', 'BAKERY', 'TOWER'];
  const sun = `<circle cx="26" cy="13" r="7" fill="${MUSTARD}" stroke="${INK}" stroke-width="1.5"/>${RAYS}`;
  const hill = `<path d="M0,52 Q120,42 240,52 T480,52 L480,58 L0,58 Z" fill="#EFE6D2"/>`;
  const ground = `<line x1="4" y1="52" x2="476" y2="52" stroke="${INK}" stroke-width="2"/>`;
  const clouds = cloudG(120, 10, 1, 50) + cloudG(320, 16, 0.8, 56) + cloudG(220, 6, 0.55, 78, 'cloud far');
  const birds = birdG(180, 20, 19) + birdG(360, 12, 23);
  const icons = demo.map((name, i) =>
    `<g class="demo-bldg" data-i="${i}"><svg x="${60 + i * 46}" y="16" width="34" height="34" viewBox="0 0 48 48">${iconInner(name)}</svg></g>`).join('');
  const pip = `<svg class="mascot" x="436" y="14" width="34" height="34" viewBox="0 0 64 64">${mascotInner()}</svg>`;
  return `<svg class="skyline-svg demo-strip" viewBox="0 0 480 58" role="img" aria-label="A busy example town">${sun}${clouds}${birds}${hill}${ground}${icons}${pip}</svg>`;
}
