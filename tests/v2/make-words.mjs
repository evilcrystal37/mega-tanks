// Records the words that phones and tablets say names with (frontend/v2/sounds/words/*.m4a,
// and the list of them, frontend/v2/words.js) with the Mac's built-in voice.
// Run it again after adding a creature, block, treasure or weapon:
//   node tests/v2/make-words.mjs          only words not recorded yet
//   node tests/v2/make-words.mjs --all    everything again
// Needs ffmpeg (brew install ffmpeg). Nothing leaves this computer.
import { execFile, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ALL_PIECES, PIECES, WORDS } from "./words.mjs";
import { wordPath } from "../../frontend/v2/voice.js";

const run = promisify(execFile), root = join(dirname(fileURLToPath(import.meta.url)), "../.."), v2 = join(root, "frontend/v2"), tmp = join(root, "tests/v2/.tmp/words");
mkdirSync(join(v2, "sounds/words"), { recursive: true }); mkdirSync(tmp, { recursive: true });

/** A piece of a name spelled so that the voice reads it as a sound, not as letters. */
const respell = p => ({ i: "ee", o: "oh", boi: "boy", toi: "toy", htub: "tub", hrooms: "rooms", pkin: "kin", pfi: "fye", chic: "chick", ge: "guh", blos: "bloss", le: "luh", ne: "nee", re: "ray", he: "hee", be: "bee" })[p]
    ?? (/^[aeiou][^aeiou]$/.test(p) ? p + p[1] : /[^aeiou]a$/.test(p) ? `${p}h` : /[^aeiou]i$/.test(p) ? `${p.slice(0, -1)}ee` : /[^aeiou]o$/.test(p) ? `${p}h` : /[^aeiou]e$/.test(p) ? `${p}h` : /[^aeiou]u$/.test(p) ? `${p.slice(0, -1)}oo` : p);
const SAY = { tv: "tee vee", tnt: "tee en tee", a: "uh", the: "thuh", "error 422": "error four two two", 422: "four two two" };
const TRIM = "silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse";

async function make(clip, piece) {
    const file = join(v2, wordPath(clip));
    if (existsSync(file) && !process.argv.includes("--all")) return false;
    const base = join(tmp, clip.replace(/ /g, "-"));
    await run("say", ["-v", "Samantha", "-o", `${base}.aiff`, `[[rate 165]]${SAY[clip] ?? (piece ? respell(clip) : clip)}`]);
    await run("ffmpeg", ["-v", "error", "-y", "-i", `${base}.aiff`, "-ac", "1", "-ar", "24000", "-af", TRIM, `${base}.wav`]);
    // Equally loud: one word is too short to measure, so it is measured several times in a row.
    const log = spawnSync("ffmpeg", ["-nostats", "-stream_loop", "7", "-i", `${base}.wav`, "-af", "ebur128", "-f", "null", "-"]).stderr.toString();
    const loud = Number([...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1] ?? -18), gain = Math.max(-12, Math.min(14, -17 - loud));
    await run("ffmpeg", ["-v", "error", "-y", "-i", `${base}.wav`, "-af", `volume=${gain.toFixed(1)}dB,alimiter=limit=0.9:level=false`, "-ar", "24000", "-c:a", "aac", "-b:a", "40k", file]);
    return true;
}

const jobs = [...WORDS.map(w => [w, false]), ...PIECES.map(p => [p, true])];
let made = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const [w, p] = jobs.shift(); if (await make(w, p)) made++; } }));
const keep = new Set([...WORDS, ...PIECES].map(w => wordPath(w).split("/").pop()));
for (const f of readdirSync(join(v2, "sounds/words"))) if (!keep.has(f)) rmSync(join(v2, "sounds/words", f)); // no longer said
writeFileSync(join(v2, "words.js"), `// Made by tests/v2/make-words.mjs: the words recorded in sounds/words/, and the pieces made-up names are cut into.
export const WORDS = new Set(${JSON.stringify(WORDS)});
export const PIECES = new Set(${JSON.stringify(ALL_PIECES.sort())});
`);
rmSync(tmp, { recursive: true, force: true });
console.log(`${made} made, ${keep.size} in all`);
