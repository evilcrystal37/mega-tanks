/**
 * animalArt.js — pictures of the ordinary animals from animals.js, seen from
 * the side like everyone else. Water animals show what is above the water.
 */
import { rect } from "./art.js";

const inkOf = e => col => e.flash > 0 ? "#fff" : col;
const flip = e => e.dir === "left" ? -1 : 1;
/** A block `dx` in front of `cx` (behind, if negative), mirrored when facing left. */
const M = (c, col, cx, f, dx, y, w, h) => rect(c, col, f > 0 ? cx + dx : cx - dx - w, y, w, h);
const moving = e => Math.hypot(e.vx, e.vy) > 0.15;

/** Rings on the water round a swimmer. */
function ripple(c, x, y, r, t) {
    c.strokeStyle = "rgba(220,240,255,.55)";
    c.beginPath(); c.ellipse(x, y - 1, r + Math.sin(t * 3) * 1.5, (r + Math.sin(t * 3) * 1.5) * 0.35, 0, 0, 7); c.stroke();
}

/** A four-legged animal: legs, body, head and tail. */
function quad(c, ink, x, y, e, { body, dark, w, h, legH, head = body, headW = 6, headH = 5, neck = 0, tail = dark }) {
    const f = flip(e), s = moving(e) ? Math.round(Math.sin(e.walk * 6) * 1.5) : 0, top = y - legH - h;
    for (const [dx, k] of [[-w / 2, 1], [-w / 2 + 3, -1], [w / 2 - 5, -1], [w / 2 - 2, 1]]) M(c, ink(dark), x, f, Math.round(dx) + s * k, y - legH, 2, legH);
    M(c, ink(body), x, f, -w / 2, top, w, h);
    if (neck) M(c, ink(body), x, f, w / 2 - 3, top - neck, 3, neck + 1);
    M(c, ink(head), x, f, w / 2 - 2, top - 3 - neck, headW, headH);
    M(c, ink("#111"), x, f, w / 2 + headW - 4, top - 2 - neck, 1, 1); // eye
    M(c, ink(tail), x, f, -w / 2 - 2, top + 1, 2, 3);
    return { f, top, hx: w / 2 - 2, hy: top - 3 - neck };
}

const BIRD_COLOURS = ["#3b4a6b", "#8a4b2a", "#2d2d33", "#c33b2e", "#2f7d4a"];

export const ANIMAL_SHAPES = {
    piranha(c, x, y, e, t) { // a silver fish with a red belly and sharp teeth
        const ink = inkOf(e), f = flip(e), Y = Math.round(y - 2 + Math.sin(t * 6 + e.id));
        ripple(c, x, y, 6, t + e.id);
        M(c, ink("#5c6470"), x, f, -8, Y - 5, 3, 5); // tail
        M(c, ink("#8a94a2"), x, f, -5, Y - 5, 10, 4); // back
        M(c, ink("#d0392d"), x, f, -4, Y - 1, 9, 2); // red belly
        M(c, ink("#5c6470"), x, f, -1, Y - 7, 3, 2); // fin
        M(c, ink("#111"), x, f, 2, Y - 4, 1, 1); // eye
        M(c, ink("#f4efe2"), x, f, 3, Y - 1, 1, 1); M(c, ink("#f4efe2"), x, f, 1, Y - 1, 1, 1); // teeth
    },
    whale(c, x, y, e, t) { // a huge blue back, a little fin, and a spout now and then
        const ink = inkOf(e), f = flip(e), Y = Math.round(y - 1 + Math.sin(t * 1.2 + e.id) * 1.5);
        ripple(c, x, y, 28, t + e.id);
        M(c, ink("#2f4b6c"), x, f, -33, Y - 11, 6, 3); M(c, ink("#2f4b6c"), x, f, -31, Y - 8, 4, 5); // tail flukes
        M(c, ink("#3d5f86"), x, f, -27, Y - 8, 48, 8); // back
        M(c, ink("#4f76a3"), x, f, -22, Y - 11, 38, 4);
        M(c, ink("#6f93bd"), x, f, -15, Y - 12, 22, 2); // shine
        M(c, ink("#3d5f86"), x, f, 21, Y - 6, 5, 6); // head
        M(c, ink("#2f4b6c"), x, f, -17, Y - 14, 4, 3); // small fin
        M(c, ink("#0d1824"), x, f, 18, Y - 5, 2, 2); // eye
        M(c, ink("#8fb0d4"), x, f, -12, Y - 2, 32, 1); // the pale belly line
        if (e.spout > 0) {
            const h = Math.round(22 * Math.min(1, e.spout * 2)), bx = f > 0 ? x + 12 : x - 13;
            rect(c, "#dff4ff", bx, Y - 12 - h, 2, h);
            for (let i = 0; i < 6; i++) rect(c, i % 2 ? "#ffffff" : "#bfe6ff", bx - 5 + i * 2, Y - 13 - h + Math.round(Math.sin(t * 9 + i) * 2), 2, 2);
        }
    },
    orca(c, x, y, e, t) { // black and white, a tall fin, and it jumps
        const ink = inkOf(e), f = flip(e), j = e.jump > 0 ? Math.sin((0.9 - e.jump) / 0.9 * Math.PI) : 0;
        const lift = Math.round(j * 14), Y = Math.round(y - 1 + Math.sin(t * 2 + e.id)) - lift;
        ripple(c, x, y, 14, t + e.id);
        if (lift > 2) { // the whole body in the air
            M(c, ink("#101216"), x, f, -17, Y - 12, 5, 3); M(c, ink("#101216"), x, f, -17, Y - 6, 5, 3); // tail
            M(c, ink("#101216"), x, f, -12, Y - 10, 24, 8); // body
            M(c, ink("#f2f2f0"), x, f, -6, Y - 4, 16, 3); // white belly
            M(c, ink("#101216"), x, f, -2, Y - 18, 4, 8); // fin
            M(c, ink("#f2f2f0"), x, f, 6, Y - 9, 4, 2); // eye patch
            M(c, ink("#101216"), x, f, 1, Y - 3, 4, 3); // flipper
        } else {
            M(c, ink("#101216"), x, f, -12, Y - 6, 24, 6);
            M(c, ink("#2a2e36"), x, f, -8, Y - 8, 16, 2);
            M(c, ink("#101216"), x, f, -2, Y - 17, 4, 11); M(c, ink("#101216"), x, f, -1, Y - 19, 2, 2); // tall fin
            M(c, ink("#f2f2f0"), x, f, 6, Y - 5, 4, 2); // eye patch
            M(c, ink("#c9ccd2"), x, f, -7, Y - 6, 4, 1); // grey saddle
        }
    },
    bird(c, x, y, e, t) { // a small bird with flapping wings, flying above its shadow
        const ink = inkOf(e), f = flip(e), Y = Math.round(y - 16 + Math.sin(t * 3 + e.id) * 2), up = Math.floor(t * 10 + e.id) % 2;
        const col = BIRD_COLOURS[e.id % BIRD_COLOURS.length];
        M(c, ink("#23293a"), x, f, -5, Y - 2, 2, 2); // tail
        M(c, ink(col), x, f, -3, Y - 2, 6, 3); // body
        M(c, ink(col), x, f, 3, Y - 3, 3, 3); // head
        M(c, ink("#f0b429"), x, f, 6, Y - 2, 2, 1); // beak
        M(c, ink("#111"), x, f, 4, Y - 3, 1, 1); // eye
        M(c, ink("#e8e2d4"), x, f, -1, up ? Y - 6 : Y + 1, 3, up ? 4 : 3); // wing
    },
    eagle(c, x, y, e, t) { // brown wings spread wide, white head, yellow beak, high up
        const ink = inkOf(e), f = flip(e), Y = Math.round(y - 26 + Math.sin(t * 1.5 + e.id) * 2), w = Math.round(Math.sin(t * 2 + e.id) * 2);
        rect(c, ink("#3e2816"), x - 17, Y - 1 + w, 3, 2); rect(c, ink("#3e2816"), x + 14, Y - 1 + w, 3, 2); // wing tips
        rect(c, ink("#5a3a22"), x - 14, Y - 2 + w, 10, 3); rect(c, ink("#5a3a22"), x + 4, Y - 2 + w, 10, 3); // wings
        M(c, ink("#f2efe6"), x, f, -8, Y - 2, 3, 3); // white tail
        M(c, ink("#5a3a22"), x, f, -5, Y - 3, 9, 5); // body
        M(c, ink("#f2efe6"), x, f, 3, Y - 6, 4, 4); // white head
        M(c, ink("#f0b429"), x, f, 7, Y - 5, 2, 2); // beak
        M(c, ink("#111"), x, f, 5, Y - 5, 1, 1);
    },
    dog(c, x, y, e, t) {
        const ink = inkOf(e), { f, top, hx, hy } = quad(c, ink, x, y, e, { body: "#c98d47", dark: "#9a6530", w: 11, h: 5, legH: 4 });
        M(c, ink("#7a4c22"), x, f, hx, hy - 1, 2, 3); // ear
        M(c, ink("#1c1512"), x, f, hx + 5, hy + 2, 1, 1); // nose
        M(c, ink("#9a6530"), x, f, -8, top - 3 + Math.round(Math.sin(t * 14)), 2, 4); // a wagging tail
    },
    cat(c, x, y, e, t) {
        const orange = e.id % 2, body = orange ? "#e08a3c" : "#8c8c94", dark = orange ? "#b0662a" : "#5f5f68";
        const ink = inkOf(e), { f, top, hx, hy } = quad(c, ink, x, y, e, { body, dark, w: 10, h: 4, legH: 3, headW: 5, headH: 4 });
        M(c, ink(dark), x, f, hx, hy - 2, 1, 2); M(c, ink(dark), x, f, hx + 3, hy - 2, 1, 2); // pointy ears
        M(c, ink(dark), x, f, -2, top, 1, 4); M(c, ink(dark), x, f, 1, top, 1, 4); // stripes
        M(c, ink(dark), x, f, -7, top - 6, 2, 7); // tail up
        M(c, ink("#9cd66a"), x, f, hx + 3, hy + 1, 1, 1); // green eye
    },
    cow(c, x, y, e, t) {
        const ink = inkOf(e), { f, top, hx, hy } = quad(c, ink, x, y, e, { body: "#f1ede4", dark: "#2b2622", w: 18, h: 8, legH: 6, headW: 6, headH: 6, head: "#f1ede4" });
        M(c, ink("#2b2622"), x, f, -6, top + 1, 5, 4); M(c, ink("#2b2622"), x, f, 2, top + 3, 4, 3); // black spots
        M(c, ink("#f2b8c0"), x, f, hx + 3, hy + 3, 3, 3); // pink nose
        M(c, ink("#e8dcb4"), x, f, hx + 1, hy - 2, 1, 2); M(c, ink("#e8dcb4"), x, f, hx + 4, hy - 2, 1, 2); // little horns
        M(c, ink("#f2b8c0"), x, f, -3, top + 8, 4, 2); // udder
    },
    pig(c, x, y, e, t) {
        const ink = inkOf(e), { f, top, hx, hy } = quad(c, ink, x, y, e, { body: "#f2a7b4", dark: "#d77f90", w: 14, h: 7, legH: 3, headW: 6, headH: 5 });
        M(c, ink("#e8899b"), x, f, hx + 4, hy + 2, 3, 2); // snout
        M(c, ink("#9a4656"), x, f, hx + 5, hy + 2, 1, 1);
        M(c, ink("#d77f90"), x, f, hx + 1, hy - 1, 2, 2); // ear
        M(c, ink("#d77f90"), x, f, -9, top + 1, 2, 1); M(c, ink("#d77f90"), x, f, -10, top, 1, 2); // curly tail
    },
    sheep(c, x, y, e, t) {
        const ink = inkOf(e), { f, top } = quad(c, ink, x, y, e, { body: "#eeeae2", dark: "#2b2622", w: 15, h: 8, legH: 4, head: "#2b2622", headW: 5, headH: 5 });
        for (let i = 0; i < 4; i++) M(c, ink("#ffffff"), x, f, -7 + i * 4, top - 1, 3, 2); // fluffy wool
        M(c, ink("#d8d2c6"), x, f, -7, top + 6, 15, 2);
    },
    chicken(c, x, y, e, t) { // a small white hen that pecks
        const ink = inkOf(e), f = flip(e), peck = !moving(e) && Math.floor(t * 2 + e.id) % 3 === 0 ? 3 : 0;
        M(c, ink("#e9b43a"), x, f, -1, y - 3, 1, 3); M(c, ink("#e9b43a"), x, f, 1, y - 3, 1, 3); // legs
        M(c, ink("#f4f1ea"), x, f, -4, y - 8, 8, 5); // body
        M(c, ink("#dcd6c8"), x, f, -3, y - 7, 4, 2); // wing
        M(c, ink("#f4f1ea"), x, f, -5, y - 10, 2, 3); // tail
        M(c, ink("#f4f1ea"), x, f, 2, y - 12 + peck, 4, 4); // head
        M(c, ink("#d83a2e"), x, f, 3, y - 13 + peck, 2, 1); M(c, ink("#d83a2e"), x, f, 5, y - 9 + peck, 1, 2); // comb, wattle
        M(c, ink("#e9b43a"), x, f, 6, y - 10 + peck, 2, 1); // beak
        M(c, ink("#111"), x, f, 4, y - 11 + peck, 1, 1);
    },
    horse(c, x, y, e, t) {
        const ink = inkOf(e), { f, top, hx, hy } = quad(c, ink, x, y, e, { body: "#8a5a32", dark: "#5e3a1e", w: 18, h: 8, legH: 9, neck: 4, headW: 7, headH: 4, tail: "#3a2414" });
        M(c, ink("#3a2414"), x, f, hx - 1, hy, 2, 8); // mane
        M(c, ink("#3a2414"), x, f, -11, top + 1, 2, 8); // long tail
        M(c, ink("#5e3a1e"), x, f, hx + 1, hy - 2, 1, 2); // ear
        M(c, ink("#f2efe6"), x, f, hx + 4, hy, 1, 3); // white blaze
    },
};

/** How tall each one stands, for its health bar. */
export const ANIMAL_TOP = { piranha: 10, whale: 18, orca: 22, bird: 22, eagle: 32, dog: 14, cat: 12, cow: 22, pig: 16, sheep: 16, chicken: 14, horse: 28 };
