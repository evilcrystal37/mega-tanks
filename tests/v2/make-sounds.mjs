// Makes the Monster Mixer's sound clips (frontend/v2/sounds/*.m4a) on a Mac.
// Run once, or again after changing a sound in phonics.js:
//   node tests/v2/make-sounds.mjs            all sounds
//   node tests/v2/make-sounds.mjs sh ee      just these
//
// Each clip says its sound three times, slowly and clearly, with a pause
// between: "shhh ... shhh ... shhh". A two-letter sound never comes with its
// word: hearing "ship" gives the answer away and distracts from the sound. A
// word (cat, frog...) is the whole word, three times.
// The sound is cut out of a recording of a word that has it: tests/v2/recordings/ holds the recordings (free, from
// Wikimedia Commons, see CREDITS.md there) and cuts.json says where in each
// word the sound is (made by find-cuts.py, which can be run again after
// adding a word). A sound with no recording is said by the Mac's built-in
// voice, from the sound's `say` spelling.
// Needs ffmpeg (brew install ffmpeg). Nothing leaves this computer.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SOUNDS } from "../../frontend/v2/phonics.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "frontend/v2/sounds"), rec = join(root, "tests/v2/recordings"), tmp = join(root, "tests/v2/.tmp/make-sounds");
const VOICE = "Samantha";
mkdirSync(out, { recursive: true });
mkdirSync(tmp, { recursive: true });

const ff = args => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
const seconds = file => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
// Cut the quiet at both ends, make it mono and evenly loud.
const CLEAN = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,aresample=22050,loudnorm=I=-16:TP=-1.5,aresample=22050";

const TARGET = -18; // LUFS, how loud every finished clip sounds
const loudness = file => { // ffmpeg prints the measure on stderr
    const log = spawnSync("ffmpeg", ["-nostats", "-i", file, "-af", "ebur128", "-f", "null", "-"]).stderr.toString();
    const all = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
    if (!all.length) throw new Error(`no loudness for ${file}`);
    return Number(all.at(-1)[1]); // the summary at the end
};

const cuts = JSON.parse(readFileSync(join(rec, "cuts.json"), "utf8"));
// How much slower each time, so it is clear: a short vowel or hiss is stretched more, a click (ck) not at all.
const CLEAR = { start: 0.6, vowel: 0.6, voiced: 0.65, nasal: 0.6, glide: 0.75, rime: 0.75, whole: 0.8, end: 1 };

// Recordings with hiss before and after the word: where the word is, in seconds.
const ONLY = { hand: [0.22, 0.98], jump: [0.18, 1.2], grin: [0.18, 1.06], nest: [0.26, 0.98], slug: [0.18, 0.92], milk: [0.28, 0.84], wolf: [0.2, 0.84] };

const want = process.argv.slice(2);
for (const s of SOUNDS.filter(s => !want.length || want.includes(s.letters))) {
    const src = join(rec, `${s.word}.ogg`), word = join(tmp, `${s.letters}.wav`), m4a = join(out, `${s.letters}.m4a`);
    let from, slow;
    const c = cuts[s.word];
    if (existsSync(src) && s.letters === s.word) { // a whole word: the whole recording
        const o = ONLY[s.word];
        ff(["-i", src, "-ac", "1", "-af", o ? `atrim=${o[0]}:${o[1]},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(o[1] - o[0] - 0.06).toFixed(2)}:d=0.06,${CLEAN}` : CLEAN, word]);
        from = `the word "${s.word}"`;
        slow = 0.85;
    } else if (existsSync(src) && c) { // just the sound, with soft edges so it does not click
        const len = c.to - c.from, fade = Math.min(0.02, len / 6);
        ff(["-i", src, "-ac", "1", "-af", `atrim=${c.from}:${c.to},asetpts=PTS-STARTPTS,afade=t=in:d=${fade},afade=t=out:st=${(len - fade).toFixed(3)}:d=${fade},${CLEAN}`, word]);
        from = `${c.part} of "${s.word}"`;
        slow = CLEAR[c.part] ?? 0.75;
    } else { // no recording: the Mac voice says the sound itself
        const aiff = join(tmp, `${s.letters}.aiff`);
        execFileSync("say", ["-v", VOICE, "-o", aiff, `[[rate 140]]${s.say}`]);
        ff(["-i", aiff, "-ac", "1", "-af", CLEAN, word]);
        from = `Mac voice: "${s.say}"`;
        slow = 0.85;
    }
    // Three times, each a little slowed (same pitch) so it is clear, with a pause between.
    const both = join(tmp, `${s.letters}-both.wav`);
    ff(["-i", word, "-filter_complex",
        `[0]atempo=${slow},asplit=3[a][b][c];[a]apad=pad_dur=0.55[a2];[b]apad=pad_dur=0.55[b2];[a2][b2][c]concat=n=3:v=0:a=1[o]`,
        "-map", "[o]", "-ac", "1", "-ar", "22050", both]);
    // Every clip ends up equally loud: measure it, then turn it up or down to the same level.
    const gain = Math.max(-12, Math.min(12, TARGET - loudness(both)));
    ff(["-i", both, "-af", `volume=${gain.toFixed(1)}dB,alimiter=limit=0.89:level=false`, "-ac", "1", "-ar", "22050", "-c:a", "aac", "-b:a", "48k", m4a]);
    console.log(`${s.letters.padEnd(3)} ${seconds(m4a).toFixed(2)} s  ${from}`);
}
rmSync(tmp, { recursive: true, force: true });
