/**
 * voice.js — the names the game says, from recorded words (sounds/words/).
 *
 * A phone's own reading voice is not part of the game's sound: on an iPhone it
 * cuts the game off and often does not give the sound back. So on a phone or a
 * tablet names are put together from recorded words, played like any other
 * sound. A made-up name ("Slimy Cowdog") is said as its words, and a word that
 * was never recorded as the pieces it was mashed from (cow + dog).
 */

/** Words as they are looked up: small letters and single spaces only. */
export const clean = text => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Cut a made-up word into known pieces, as few as can be; or null. */
export function split(word, pieces) {
    const best = [[]]; // best[i]: the pieces that make the first i letters
    for (let i = 1; i <= word.length; i++) for (let j = 0; j < i; j++) {
        if (best[j] && (!best[i] || best[j].length + 1 < best[i].length) && pieces.has(word.slice(j, i))) best[i] = [...best[j], word.slice(j, i)];
    }
    return best[word.length] ?? null;
}

/**
 * What to play for a text: a list of { clip, joined }, `joined` when it runs
 * on from the one before (the middle of a word). The longest recorded names
 * come first, so "Weeping Angel" is said in one go. Unknown words are left out.
 */
export function phrase(text, words, pieces) {
    const w = clean(text).split(" ").filter(Boolean), out = [];
    for (let i = 0; i < w.length;) {
        let n = Math.min(5, w.length - i);
        while (n > 0 && !words.has(w.slice(i, i + n).join(" "))) n--;
        if (n) { out.push({ clip: w.slice(i, i + n).join(" "), joined: false }); i += n; continue; }
        (split(w[i], pieces) ?? []).forEach((p, k) => out.push({ clip: p, joined: k > 0 }));
        i++;
    }
    return out;
}

/** Where the recording of a word is. */
export const wordPath = clip => `sounds/words/${clip.replace(/ /g, "-")}.m4a`;
