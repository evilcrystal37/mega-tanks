// Everything the game can say aloud: whole names, their single words, and the
// pieces that names of mixed monsters are made of ("Cowdog" = cow + dog).
import { BLOCKS } from "../../frontend/v2/blocks.js";
import { UNITS } from "../../frontend/v2/units.js";
import { TREASURES } from "../../frontend/v2/treasures.js";
import { LEGENDS } from "../../frontend/v2/legends.js";
import { CREATURES } from "../../frontend/v2/creatures.js";
import { ELEMENTS, HOWS, MODS } from "../../frontend/v2/weapons.js";
import { MOOD_WORDS, ZOMBIES, chunks, partInfo } from "../../frontend/v2/engine.js";
import { clean } from "../../frontend/v2/voice.js";

const names = new Set(), pieces = new Set();
const add = text => { const t = clean(text); if (t) { names.add(t); for (const w of t.split(" ")) names.add(w); } };
for (const u of UNITS) add(u.name.replace(/^The /, ""));
for (const b of BLOCKS) if (b?.name) add(b.name);
for (const t of TREASURES) add(t.name);
for (const l of LEGENDS) add(l.name);
for (const c of Object.values(CREATURES)) add(c.name);
for (const o of [ELEMENTS, HOWS, MODS]) for (const x of Object.values(o)) add(x.name);
for (const list of Object.values(MOOD_WORDS)) for (const w of list) add(w);
["Eraser", "Hand", "Hero", "Bee Swarm", "Evil", "Tiny", "Giant", "Colossal", "The", "A", "treasure"].forEach(add);
const parts = [...Object.keys(CREATURES).map(type => ({ kind: "creature", type })), ...Object.keys(ZOMBIES).map(type => ({ kind: "zombie", type })), ...BLOCKS.filter(b => b?.id > 0 && b.name).map(b => ({ kind: "block", type: b.id }))];
for (const p of parts) for (const c of chunks(partInfo(p).name)) { const t = clean(c); if (t) pieces.add(t); }
export const WORDS = [...names].sort(), PIECES = [...pieces].filter(p => !names.has(p)).sort(), ALL_PIECES = [...pieces];
