/**
 * phonics.js — the sounds the Monster Mixer asks for.
 *
 * Most are two letters that make one clear sound: digraphs (sh, ee, ar...) and
 * the most common short word endings (at, in, up...). For these the mixer says
 * only the sound, three times, slowly and clearly ("shhh... shhh... shhh"),
 * never a whole word. The rest are real three-letter words (cat, dog, sun...):
 * for these it says the word, three times. The child finds the coin with those
 * letters on it.
 *
 * letters  what the coin shows
 * say      what the Mac voice is given to make the sound. Spelled so that it says
 *          the sound, not the letter names ("shhhh", "eye"); a few sounds that
 *          cannot be said alone get a short "uh" ("kuh"). Used only by
 *          tests/v2/make-sounds.mjs, which makes the clips in sounds/
 * word     a word with the sound in it, recorded in tests/v2/recordings/. A
 *          two-letter sound is cut out of it and the word itself is never
 *          played; a three-letter word is the recording itself.
 * like     a group name: sounds in the same group sound the same, so they are
 *          never offered together (no "ai" coin when the answer is "ay")
 */
export const SOUNDS = [
    // Two letters, one sound
    { letters: "sh", say: "shhhh", word: "ship" },
    { letters: "ch", say: "chuh", word: "chip" },
    { letters: "th", say: "thuh", word: "thumb" },
    { letters: "wh", say: "wuh", word: "whale" },
    { letters: "ph", say: "fuh", word: "phone", like: "f" },
    { letters: "ck", say: "kuh", word: "duck" },
    { letters: "ng", say: "ng", word: "ring" },
    { letters: "qu", say: "kwuh", word: "queen" },
    { letters: "ee", say: "eee", word: "tree", like: "ee" },
    { letters: "ea", say: "eee", word: "sea", like: "ee" },
    { letters: "oo", say: "ooo", word: "moon", like: "oo" },
    { letters: "ue", say: "ooo", word: "blue", like: "oo" },
    { letters: "ai", say: "ay", word: "rain", like: "ay" },
    { letters: "ay", say: "ay", word: "day", like: "ay" },
    { letters: "oa", say: "oh", word: "boat" },
    { letters: "ow", say: "ow", word: "cow", like: "ow" },
    { letters: "ou", say: "ow", word: "out", like: "ow" },
    { letters: "oi", say: "oy", word: "coin", like: "oy" },
    { letters: "oy", say: "oy", word: "boy", like: "oy" },
    { letters: "ar", say: "arr", word: "car" },
    { letters: "or", say: "or", word: "fork" },
    { letters: "er", say: "err", word: "her", like: "er" },
    { letters: "ir", say: "err", word: "bird", like: "er" },
    { letters: "ur", say: "err", word: "fur", like: "er" },
    { letters: "aw", say: "aww", word: "saw" },
    { letters: "ie", say: "eye", word: "pie" },
    // Common word endings
    { letters: "at", say: "at", word: "cat" },
    { letters: "an", say: "an", word: "van" },
    { letters: "am", say: "am", word: "jam" },
    { letters: "ap", say: "app", word: "cap" },
    { letters: "ag", say: "agg", word: "bag" },
    { letters: "ab", say: "abb", word: "crab" },
    { letters: "in", say: "in", word: "pin" },
    { letters: "it", say: "it", word: "sit" },
    { letters: "ig", say: "ig", word: "pig" },
    { letters: "ip", say: "ipp", word: "lip" },
    { letters: "im", say: "im", word: "swim" },
    { letters: "on", say: "on", word: "on" },
    { letters: "op", say: "op", word: "mop" },
    { letters: "og", say: "ogg", word: "dog" },
    { letters: "ot", say: "ot", word: "hot" },
    { letters: "up", say: "up", word: "cup" },
    { letters: "un", say: "un", word: "sun" },
    { letters: "ug", say: "ugg", word: "bug" },
    { letters: "ut", say: "utt", word: "nut" },
    { letters: "us", say: "uss", word: "bus" },
    { letters: "en", say: "en", word: "ten" },
    { letters: "et", say: "ett", word: "wet" },
    { letters: "ed", say: "ed", word: "bed" },
    { letters: "eg", say: "egg", word: "egg" },
    // Three-letter words (a real recording of each): the coin shows the word and the mixer says it
    { letters: "ant", say: "ant", word: "ant" }, { letters: "bag", say: "bag", word: "bag" },
    { letters: "bat", say: "bat", word: "bat" }, { letters: "bed", say: "bed", word: "bed" },
    { letters: "bib", say: "bib", word: "bib" }, { letters: "bin", say: "bin", word: "bin" },
    { letters: "box", say: "box", word: "box" }, { letters: "boy", say: "boy", word: "boy" },
    { letters: "bud", say: "bud", word: "bud" }, { letters: "bug", say: "bug", word: "bug" },
    { letters: "bus", say: "bus", word: "bus" }, { letters: "cab", say: "cab", word: "cab" },
    { letters: "can", say: "can", word: "can" }, { letters: "cap", say: "cap", word: "cap" },
    { letters: "car", say: "car", word: "car" }, { letters: "cat", say: "cat", word: "cat" },
    { letters: "cot", say: "cot", word: "cot" }, { letters: "cow", say: "cow", word: "cow" },
    { letters: "cup", say: "cup", word: "cup" }, { letters: "cut", say: "cut", word: "cut" },
    { letters: "dad", say: "dad", word: "dad" }, { letters: "day", say: "day", word: "day" },
    { letters: "dig", say: "dig", word: "dig" }, { letters: "dog", say: "dog", word: "dog" },
    { letters: "dot", say: "dot", word: "dot" }, { letters: "egg", say: "egg", word: "egg" },
    { letters: "fat", say: "fat", word: "fat" }, { letters: "fig", say: "fig", word: "fig" },
    { letters: "fin", say: "fin", word: "fin" }, { letters: "fog", say: "fog", word: "fog" },
    { letters: "fox", say: "fox", word: "fox" }, { letters: "fur", say: "fur", word: "fur" },
    { letters: "gas", say: "gas", word: "gas" }, { letters: "gum", say: "gum", word: "gum" },
    { letters: "ham", say: "ham", word: "ham" }, { letters: "hat", say: "hat", word: "hat" },
    { letters: "hen", say: "hen", word: "hen" }, { letters: "her", say: "her", word: "her" },
    { letters: "hog", say: "hog", word: "hog" }, { letters: "hop", say: "hop", word: "hop" },
    { letters: "hot", say: "hot", word: "hot" }, { letters: "hug", say: "hug", word: "hug" },
    { letters: "hut", say: "hut", word: "hut" }, { letters: "jam", say: "jam", word: "jam" },
    { letters: "jog", say: "jog", word: "jog" }, { letters: "kid", say: "kid", word: "kid" },
    { letters: "kit", say: "kit", word: "kit" }, { letters: "lap", say: "lap", word: "lap" },
    { letters: "leg", say: "leg", word: "leg" }, { letters: "lid", say: "lid", word: "lid" },
    { letters: "lip", say: "lip", word: "lip" }, { letters: "log", say: "log", word: "log" },
    { letters: "mad", say: "mad", word: "mad" }, { letters: "man", say: "man", word: "man" },
    { letters: "map", say: "map", word: "map" }, { letters: "mat", say: "mat", word: "mat" },
    { letters: "mix", say: "mix", word: "mix" }, { letters: "mom", say: "mom", word: "mom" },
    { letters: "mop", say: "mop", word: "mop" }, { letters: "mud", say: "mud", word: "mud" },
    { letters: "net", say: "net", word: "net" }, { letters: "nod", say: "nod", word: "nod" },
    { letters: "nut", say: "nut", word: "nut" }, { letters: "out", say: "out", word: "out" },
    { letters: "pan", say: "pan", word: "pan" }, { letters: "pen", say: "pen", word: "pen" },
    { letters: "pet", say: "pet", word: "pet" }, { letters: "pie", say: "pie", word: "pie" },
    { letters: "pig", say: "pig", word: "pig" }, { letters: "pin", say: "pin", word: "pin" },
    { letters: "pot", say: "pot", word: "pot" }, { letters: "pup", say: "pup", word: "pup" },
    { letters: "rag", say: "rag", word: "rag" }, { letters: "rat", say: "rat", word: "rat" },
    { letters: "red", say: "red", word: "red" }, { letters: "rib", say: "rib", word: "rib" },
    { letters: "rob", say: "rob", word: "rob" }, { letters: "run", say: "run", word: "run" },
    { letters: "sad", say: "sad", word: "sad" }, { letters: "saw", say: "saw", word: "saw" },
    { letters: "sea", say: "sea", word: "sea" }, { letters: "sit", say: "sit", word: "sit" },
    { letters: "six", say: "six", word: "six" }, { letters: "sob", say: "sob", word: "sob" },
    { letters: "sum", say: "sum", word: "sum" }, { letters: "sun", say: "sun", word: "sun" },
    { letters: "tap", say: "tap", word: "tap" }, { letters: "ten", say: "ten", word: "ten" },
    { letters: "tin", say: "tin", word: "tin" }, { letters: "top", say: "top", word: "top" },
    { letters: "van", say: "van", word: "van" }, { letters: "wax", say: "wax", word: "wax" },
    { letters: "web", say: "web", word: "web" }, { letters: "wet", say: "wet", word: "wet" },
    { letters: "wig", say: "wig", word: "wig" }, { letters: "win", say: "win", word: "win" },
    { letters: "yes", say: "yes", word: "yes" }, { letters: "yet", say: "yet", word: "yet" },
    { letters: "zap", say: "zap", word: "zap" }, { letters: "zip", say: "zip", word: "zip" },
];

/** The clip for a sound, served next to this file. */
export const clipPath = letters => `sounds/${letters}.m4a`;

const group = s => s.like ?? s.letters;

/**
 * Five coins for one sound: the right one and four others, in a random order.
 * All have as many letters as the right one, so the length gives nothing away.
 * The others share no letter with the right one and do not sound like it, so
 * the choice is easy to see as well as to hear ("at" never sits next to "ap").
 * `rand` returns 0..1.
 */
export function makeCoins(answer, rand, n = 5) {
    const right = SOUNDS.find(s => s.letters === answer);
    const shares = s => [...s.letters].some(ch => right.letters.includes(ch));
    const pool = SOUNDS.filter(s => s.letters.length === right.letters.length && group(s) !== group(right) && !shares(s));
    const wrong = [];
    while (wrong.length < n - 1 && pool.length) {
        const s = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        if (!wrong.some(w => group(w) === group(s))) wrong.push(s);
    }
    const coins = [right, ...wrong].map(s => s.letters);
    for (let i = coins.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [coins[i], coins[j]] = [coins[j], coins[i]]; }
    return coins;
}

/**
 * A sound for the mixer to ask for: a three-letter word, or, with
 * `twoLetters` on (the "Two-letter sounds" setting), any sound from the list.
 */
export function randomSound(rand, twoLetters = false) {
    const pool = twoLetters ? SOUNDS : SOUNDS.filter(s => s.letters.length === 3);
    return pool[Math.floor(rand() * pool.length)].letters;
}
