/**
 * phonics.js — the sounds the Monster Mixer asks for.
 *
 * Most are two letters that make one clear sound: digraphs (sh, ee, ar...) and
 * the most common short word endings (at, in, up...). For these the mixer says
 * only the sound, three times, slowly and clearly ("shhh... shhh... shhh"),
 * never a whole word. The rest are real words of three letters (cat, dog,
 * zoo...) or four (frog, ship...): for these it says the word, three times. The
 * child finds the coin with those letters on it. Two-letter sounds and
 * four-letter words are only asked for when their settings are on.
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
const list = text => text.trim().split(/\s+/);

/**
 * The three-letter words. About a hundred, picked to cover the sounds of
 * English: every consonant that starts a short word, the five short vowels,
 * and the long and odd ones (zoo, bee, she, fly, day, boy, cow, car, her,
 * saw, ear, ice).
 */
export const WORDS_3 = list(`
    ant bag bat bed bib box boy bug bus cab can cap car cat cow cup dad day dig dog
    dot egg fig fin fog fox fur gas gum ham hat hen her hop hot hug jam jog kid kit
    leg lid lip log man map mix mom mop mud net nut out pan pen pet pie pig pin pot
    pup rag rat red rib run sad saw sea sit six sun tap ten top van wax web wet wig
    win yes zap zip zoo bee key she fly jar owl ear toy toe oil pea ice shy cry arm
`);
/** The four-letter words, for the "Four-letter words" setting: starts and ends of two sounds (frog, hand), sh, ch, th, ck, ng, and long vowels. */
export const WORDS_4 = list(`
    fish shop chin duck sock kick ring king song moth bath frog flag seed slug snap
    snow spot stop star step swim drum crab grin tree hand sand tent nest lamp jump
    milk gift wolf bird fork corn boat goat rain nail feet moon book ball door cake
    bike kite
`);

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
    // Whole words: the coin shows the word and the mixer says it.
    ...[...WORDS_3, ...WORDS_4].map(w => ({ letters: w, say: w, word: w })),
];

/** The clip for a sound, served next to this file. */
export const clipPath = letters => `sounds/${letters}.m4a`;

const group = s => s.like ?? s.letters;

/**
 * Deals words like a shuffled pack of cards: every word comes once before any
 * comes again, and never soon after itself, also from one game to the next.
 * The other coins on offer are dealt evenly too. `state` is what is kept
 * between games ({ key, asked, shown, last }), and `save` is called when it changes.
 */
export class WordDeck {
    constructor(state = null, save = () => {}) {
        const counts = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => k.length < 9 && Number.isFinite(v)));
        this.key = String(state?.key ?? ""); this.asked = counts(state?.asked); this.shown = counts(state?.shown);
        this.last = Array.isArray(state?.last) ? state.last.filter(w => typeof w === "string").slice(-40) : [];
        this.save = save;
    }

    /** One of `words` by chance, from those dealt least, and not one of the last few. */
    next(rand, words, key = "") {
        if (this.key !== key) { this.key = key; this.asked = {}; } // other words are in play: shuffle them all together
        const least = Math.min(...words.map(w => this.asked[w] ?? 0)), left = words.filter(w => (this.asked[w] ?? 0) === least);
        const rest = this.last.slice(-Math.min(20, Math.floor(words.length / 3))), fresh = left.filter(w => !rest.includes(w)), from = fresh.length ? fresh : left;
        const w = from[Math.floor(rand() * from.length)];
        this.asked[w] = (this.asked[w] ?? 0) + 1;
        this.last = [...this.last, w].slice(-40);
        this.save({ key: this.key, asked: this.asked, shown: this.shown, last: this.last });
        return w;
    }

    /** Those of `sounds` that were on the coins least so far. */
    rarest(sounds) {
        const n = s => this.shown[s.letters] ?? 0, least = Math.min(...sounds.map(n));
        return sounds.filter(s => n(s) === least);
    }
    show(coins) { for (const w of coins) this.shown[w] = (this.shown[w] ?? 0) + 1; this.save({ key: this.key, asked: this.asked, shown: this.shown, last: this.last }); }
}

/**
 * Five coins for one sound: the right one and four others, in a random order.
 * All have as many letters as the right one, so the length gives nothing away.
 * The others share no letter with the right one and do not sound like it, so
 * the choice is easy to see as well as to hear ("at" never sits next to "ap").
 * Four-letter words use up more of the alphabet: there, when too few are left,
 * one letter may be the same, but never the first. `rand` returns 0..1.
 */
export function makeCoins(answer, rand, n = 5, deck = null) {
    const right = SOUNDS.find(s => s.letters === answer);
    const same = s => new Set([...s.letters].filter(ch => right.letters.includes(ch))).size;
    const wrong = [];
    for (let allow = 0; allow < 3 && wrong.length < n - 1; allow++) {
        let pool = SOUNDS.filter(s => s.letters.length === right.letters.length && group(s) !== group(right) && same(s) === allow && (!allow || s.letters[0] !== right.letters[0]));
        while (wrong.length < n - 1 && pool.length) {
            const from = deck ? deck.rarest(pool) : pool, s = from[Math.floor(rand() * from.length)];
            pool = pool.filter(o => o !== s);
            if (!wrong.some(w => group(w) === group(s))) wrong.push(s);
        }
    }
    const coins = [right, ...wrong].map(s => s.letters);
    for (let i = coins.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [coins[i], coins[j]] = [coins[j], coins[i]]; }
    deck?.show(coins);
    return coins;
}

/** What the mixer may ask for: the three-letter words, and with the settings on also two-letter sounds and four-letter words. */
export const soundPool = ({ two = false, four = false } = {}) => [...WORDS_3, ...(four ? WORDS_4 : []), ...(two ? SOUNDS.filter(s => s.letters.length === 2).map(s => s.letters) : [])];

/** The next sound for the mixer to ask for. */
export const randomSound = (rand, opts = {}, deck = new WordDeck()) => deck.next(rand, soundPool(opts), `${opts.two ? 2 : ""}3${opts.four ? 4 : ""}`);
