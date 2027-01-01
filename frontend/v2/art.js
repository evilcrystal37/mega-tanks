/**
 * art.js — all V2 pixel art, drawn by code. One tile is 16 art pixels. Solid
 * blocks are 16×26 images: a 16×16 top face above a 10 pixel front face.
 */
import { MONSTER_SHAPES, MONSTER_TOP } from "./monsterArt.js";
import { ANIMAL_SHAPES, ANIMAL_TOP } from "./animalArt.js";
import { LEGEND_SHAPES } from "./legendArt.js";
import { MUTANT_SHAPES } from "./mutantArt.js";
import { B, BLOCKS } from "./blocks.js";
import { TREASURE } from "./treasures.js";
import { W, H, makeRng } from "./world.js";
import { monsterKey } from "./potions.js";

export const T = 16;
export const RISE = 10;

export function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    return [c, x];
}

export const rect = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

export function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function speckle(c, rng, x, y, w, h, colors, n) {
    for (let i = 0; i < n; i++) rect(c, colors[Math.floor(rng() * colors.length)], x + Math.floor(rng() * w), y + Math.floor(rng() * h), 1 + (rng() < 0.4), 1);
}

// ── Blocks ────────────────────────────────────────────────────────────

/** Base cube: top face, front face, light upper edge and dark lower edge. */
function cube(color, paintTop, paintFront) {
    const [img, c] = canvas(T, T + RISE);
    const rng = makeRng(color.length * 77 + color.charCodeAt(3));
    rect(c, color, 0, 0, T, T);
    rect(c, shade(color, -0.36), 0, T, T, RISE);
    paintTop?.(c, rng);
    if (paintFront) { c.save(); c.translate(0, T); paintFront(c, rng); c.restore(); }
    rect(c, "rgba(255,255,255,.22)", 0, 0, T, 1);
    rect(c, "rgba(255,255,255,.10)", 0, 0, 1, T);
    rect(c, "rgba(0,0,0,.18)", T - 1, 0, 1, T + RISE);
    rect(c, "rgba(0,0,0,.22)", 0, T - 1, T, 1);
    rect(c, "rgba(0,0,0,.35)", 0, T + RISE - 1, T, 1);
    return img;
}

const flat = paint => { const [img, c] = canvas(T, T); paint(c, makeRng(31)); return img; };

function bricks(c, mortar, color, h, rng) {
    rect(c, mortar, 0, 0, T, h);
    for (let y = 0, row = 0; y < h; y += 4, row++) for (let x = row % 2 ? -4 : 0; x < T; x += 8) {
        rect(c, shade(color, (rng() - 0.5) * 0.25), x, y, 7, 3);
    }
}

function cobbles(c, color, h, rng, dark) {
    rect(c, shade(color, dark - 0.35), 0, 0, T, h);
    for (const [x, y, w, k] of [[0, 0, 5, 4], [6, 0, 6, 3], [13, 0, 3, 5], [0, 5, 3, 5], [4, 4, 7, 5], [12, 6, 4, 4], [0, 11, 6, 4], [7, 10, 4, 5], [12, 11, 4, 4]]) {
        if (y >= h) continue;
        rect(c, shade(color, dark + (rng() - 0.5) * 0.3), x, y, w, Math.min(k, h - y));
        rect(c, shade(color, dark + 0.2), x, y, w - 1, 1);
    }
}

function makeBlocks() {
    const col = id => BLOCKS[id].color, img = {};
    img[B.PLANKS] = cube(col(B.PLANKS), c => {
        for (let y = 3; y < T; y += 4) rect(c, shade(col(B.PLANKS), -0.3), 0, y, T, 1);
        for (const [x, y] of [[4, 0], [11, 4], [6, 8], [12, 12]]) rect(c, shade(col(B.PLANKS), -0.3), x, y, 1, 3);
        for (const [x, y] of [[8, 1], [2, 5], [10, 9], [3, 13]]) rect(c, shade(col(B.PLANKS), 0.2), x, y, 4, 1);
    }, c => { for (let y = 4; y < RISE; y += 5) rect(c, shade(col(B.PLANKS), -0.55), 0, y, T, 1); rect(c, shade(col(B.PLANKS), -0.55), 9, 0, 1, 4); rect(c, shade(col(B.PLANKS), -0.55), 4, 5, 1, 4); });
    img[B.COBBLE] = cube(col(B.COBBLE), (c, r) => cobbles(c, col(B.COBBLE), T, r, 0), (c, r) => cobbles(c, col(B.COBBLE), RISE, r, -0.35));
    img[B.BRICK] = cube(col(B.BRICK), (c, r) => bricks(c, "#d8b9a0", col(B.BRICK), T, r), (c, r) => bricks(c, "#8d7362", shadeHex(col(B.BRICK), 0.66), RISE, r));
    img[B.OBSIDIAN] = cube(col(B.OBSIDIAN), (c, r) => speckle(c, r, 0, 0, T, T, ["#5b4585", "#241a38", "#7a5fb0"], 26), (c, r) => speckle(c, r, 0, 0, T, RISE, ["#43306a", "#150e22"], 14));
    img[B.DIRT] = cube(col(B.DIRT), (c, r) => speckle(c, r, 0, 0, T, T, ["#96704f", "#674329", "#a9835e"], 26), (c, r) => speckle(c, r, 0, 0, T, RISE, ["#694327", "#3d2716"], 12));
    img[B.TNT] = cube(col(B.TNT), c => {
        for (let y = 1; y < T; y += 5) for (let x = 1; x < T; x += 5) { rect(c, "#a52a22", x, y, 4, 4); rect(c, "#f0d9c0", x + 1, y + 1, 2, 2); }
        rect(c, "#2c2420", 7, 6, 2, 4);
    }, c => { rect(c, "#efe4d2", 0, 2, T, 6); c.fillStyle = "#27201c"; for (const [x, y, w, h] of [[2, 3, 3, 1], [3, 4, 1, 3], [6, 3, 1, 4], [7, 4, 1, 1], [8, 5, 1, 1], [9, 3, 1, 4], [11, 3, 3, 1], [12, 4, 1, 3]]) c.fillRect(x, y, w, h); });
    img[B.TURRET] = cube(col(B.TURRET), c => {
        rect(c, "#4d5965", 2, 2, 12, 12); rect(c, "#8f9dac", 4, 4, 8, 8); rect(c, "#2b333b", 6, 6, 4, 4);
    }, c => { rect(c, "#20262c", 5, 2, 6, 5); rect(c, "#d9b36a", 7, 3, 2, 3); });

    { // Glass: see-through faces
        const [g, c] = canvas(T, T + RISE);
        rect(c, "rgba(190,235,240,.34)", 0, 0, T, T); rect(c, "rgba(140,200,210,.42)", 0, T, T, RISE);
        c.strokeStyle = "#dff6f8"; c.strokeRect(0.5, 0.5, T - 1, T - 1); c.strokeStyle = "#9cc9cf"; c.strokeRect(0.5, T + 0.5, T - 1, RISE - 1);
        for (let i = 0; i < 4; i++) { rect(c, "#fff", 4 + i, 7 - i, 1, 1); rect(c, "#fff", 9 + i, 12 - i, 1, 1); }
        img[B.GLASS] = g;
    }
    { // Door: wall post with a panel; drawn open when the player is close
        const door = open => {
            const [g, c] = canvas(T, T + RISE);
            rect(c, "#5d3a1a", 0, 4, T, 4);
            if (open) { rect(c, "#8a5a2c", 0, 4, 4, 22); rect(c, "#a87440", 0, 4, 3, 21); rect(c, "#5d3a1a", 13, 4, 3, 22); } else {
                rect(c, "#8a5a2c", 0, 7, T, 19); rect(c, "#a87440", 1, 8, 14, 17);
                rect(c, "#75491f", 3, 10, 4, 6); rect(c, "#75491f", 9, 10, 4, 6); rect(c, "#75491f", 3, 18, 4, 5); rect(c, "#75491f", 9, 18, 4, 5);
                rect(c, "#f2cf6b", 12, 17, 2, 2);
            }
            return g;
        };
        img[B.DOOR] = door(false); img.doorOpen = door(true);
    }
    { // Fence
        const [g, c] = canvas(T, T + RISE);
        for (const x of [2, 11]) { rect(c, "#6e4f29", x, 10, 3, 15); rect(c, "#b98a4e", x, 10, 2, 14); rect(c, "#d9ac6d", x, 10, 3, 1); }
        for (const y of [13, 19]) { rect(c, "#a87b43", 0, y, T, 2); rect(c, "#6e4f29", 0, y + 2, T, 1); }
        img[B.FENCE] = g;
    }
    { // Cactus
        const [g, c] = canvas(T, T + RISE);
        const trunk = (x, y, w, h) => { rect(c, "#2c6633", x, y, w, h); rect(c, "#4ba352", x, y, w - 1, h - 1); for (let i = y + 1; i < y + h - 1; i += 3) rect(c, "#d7ecc0", x + 1 + (i % 2), i, 1, 1); };
        trunk(5, 3, 6, 22); trunk(1, 9, 3, 7); trunk(2, 14, 4, 3); trunk(12, 6, 3, 8); trunk(10, 12, 4, 3); rect(c, "#e87fa0", 6, 1, 4, 3);
        img[B.CACTUS] = g;
    }
    // Trees: taller than a block
    const tree = ([dark, mid, light, top], dots) => {
        const [g, c] = canvas(26, 42), r = makeRng(5);
        rect(c, "#5a3d22", 11, 28, 5, 13); rect(c, "#7a5532", 11, 28, 3, 12);
        for (const [x, y, w, h, k] of [[3, 12, 20, 18, dark], [1, 16, 24, 10, dark], [4, 9, 18, 17, mid], [2, 14, 21, 8, mid], [6, 4, 13, 12, light], [8, 1, 8, 6, top]]) rect(c, k, x, y, w, h);
        speckle(c, r, 5, 5, 15, 19, dots, 40);
        return g;
    };
    img[B.TREE] = tree(["#25552b", "#357a3b", "#47934a", "#5aa957"], ["#6bbb62", "#2a6331", "#57a654"]);
    img[B.BLOSSOM] = tree(["#b4567f", "#dc7ea6", "#f0a3c4", "#fbc6dc"], ["#ffe3ee", "#c96a93", "#f7b9d2"]);

    // More building blocks
    const line = (c, color, ...rs) => rs.forEach(a => rect(c, color, ...a));
    const C = id => col(id), D = (id, k) => shade(col(id), k);
    const stones = h => (c, r) => { rect(c, D(B.STONE_BRICK, -0.4), 0, 0, T, h); for (let y = 0, n = 0; y < h; y += 8, n++) for (let x = n % 2 ? -8 : 0; x < T; x += 16) { rect(c, shade(C(B.STONE_BRICK), (h < T ? -0.3 : 0) + (r() - 0.5) * 0.1), x, y, 15, 7); rect(c, D(B.STONE_BRICK, h < T ? -0.1 : 0.25), x, y, 15, 1); } };
    img[B.STONE_BRICK] = cube(C(B.STONE_BRICK), stones(T), stones(RISE));
    const metal = id => cube(C(id), c => { line(c, D(id, 0.45), [2, 2, 12, 1], [2, 2, 1, 12]); line(c, D(id, -0.22), [2, 13, 12, 1], [13, 2, 1, 12]); for (let i = 0; i < 5; i++) rect(c, "#fff", 5 + i, 9 - i, 2, 1); },
        c => { line(c, D(id, -0.1), [1, 2, 14, 2]); line(c, D(id, -0.5), [1, 7, 14, 1]); });
    img[B.IRON] = metal(B.IRON); img[B.GOLD] = metal(B.GOLD);
    img[B.CRATE] = cube(C(B.CRATE), c => { line(c, D(B.CRATE, -0.45), [0, 0, 16, 2], [0, 14, 16, 2], [0, 0, 2, 16], [14, 0, 2, 16]); for (let i = 2; i < 14; i++) rect(c, D(B.CRATE, -0.35), i, i, 2, 1); },
        c => { line(c, D(B.CRATE, -0.1), [2, 2, 12, 6]); for (let i = 0; i < 6; i++) rect(c, D(B.CRATE, -0.55), 3 + i * 2, 2 + i, 2, 1); });
    img[B.BOOKS] = cube(C(B.BOOKS), c => line(c, D(B.BOOKS, -0.3), [0, 5, 16, 1], [0, 11, 16, 1]),
        c => { rect(c, "#3a2413", 1, 1, 14, 8); ["#d8433b", "#3f78d8", "#f6d33c", "#52b548", "#8e4fc4", "#ee8a2c", "#eeeae0"].forEach((k, i) => rect(c, k, 1 + i * 2, 2 + i % 2, 2, 7 - i % 2)); });
    img[B.LAMP] = cube(C(B.LAMP), c => { line(c, "#8a5a2c", [0, 0, 16, 2], [0, 14, 16, 2], [0, 0, 2, 16], [14, 0, 2, 16]); rect(c, "#fff6cf", 4, 4, 8, 8); },
        c => { rect(c, "#8a5a2c", 0, 0, 16, 10); rect(c, "#ffd66b", 2, 1, 12, 7); rect(c, "#fff6cf", 5, 2, 6, 4); });
    for (const id of [B.WOOL_RED, B.WOOL_ORANGE, B.WOOL_YELLOW, B.WOOL_GREEN, B.WOOL_BLUE, B.WOOL_PURPLE, B.WOOL_PINK, B.WOOL_WHITE]) {
        const knit = h => c => { for (let y = 1; y < h; y += 3) for (let x = y % 2 * 2; x < T; x += 4) { rect(c, D(id, h < T ? -0.2 : 0.18), x, y, 2, 1); rect(c, D(id, h < T ? -0.45 : -0.12), x + 1, y + 1, 2, 1); } };
        img[id] = cube(C(id), knit(T), knit(RISE));
    }
    img[B.PUMPKIN] = cube(C(B.PUMPKIN), c => { for (const x of [3, 7, 11]) rect(c, D(B.PUMPKIN, -0.2), x, 0, 1, 16); rect(c, "#4f7d32", 6, 5, 4, 5); rect(c, "#6ea347", 6, 5, 2, 4); },
        c => line(c, "#ffe27a", [3, 2, 3, 2], [10, 2, 3, 2], [3, 6, 10, 2], [5, 5, 1, 1], [10, 5, 1, 1]));
    img[B.SNOW] = cube(C(B.SNOW), (c, r) => speckle(c, r, 0, 0, T, T, ["#ffffff", "#d3e3ee"], 18), c => { rect(c, "#c3d7e4", 0, 0, T, RISE); line(c, "#a5bfd0", [0, 5, 16, 1], [7, 0, 1, 5], [3, 5, 1, 5], [12, 5, 1, 5]); });
    img[B.HAY] = cube(C(B.HAY), (c, r) => speckle(c, r, 0, 0, T, T, ["#f0d06e", "#b8922f", "#e7c355"], 40), (c, r) => { speckle(c, r, 0, 0, T, RISE, ["#c9a13a", "#80621c"], 22); line(c, "#a8433a", [3, 0, 2, 10], [11, 0, 2, 10]); });
    {
        const [g, c] = canvas(T, T + RISE);
        line(c, "#5d6064", [1, 10, 14, 14], [3, 7, 10, 3]); line(c, "#8c8f93", [2, 9, 11, 10], [4, 6, 8, 5]); line(c, "#b1b4b7", [4, 7, 6, 3], [3, 10, 3, 4]); line(c, "#6f7276", [9, 13, 4, 2], [5, 18, 5, 1]);
        img[B.ROCK] = g;
    }
    img[B.SNOW_TURRET] = cube(C(B.SNOW_TURRET), c => { line(c, "#8bb8d0", [2, 2, 12, 12]); line(c, "#ffffff", [5, 4, 6, 8], [4, 5, 8, 6]); line(c, "#2b333b", [6, 6, 1, 1], [9, 6, 1, 1]); rect(c, "#ee8423", 7, 8, 3, 1); }, c => { rect(c, "#4c7d98", 5, 2, 6, 5); rect(c, "#fff", 6, 3, 4, 3); });
    img[B.CANNON] = cube(C(B.CANNON), c => { line(c, "#2c3036", [2, 2, 12, 12]); line(c, "#6b727c", [4, 3, 8, 10], [3, 4, 10, 8]); rect(c, "#0f1114", 5, 5, 6, 6); }, c => { line(c, "#8a5a2c", [1, 4, 5, 5], [10, 4, 5, 5]); line(c, "#5d3a1a", [3, 6, 1, 1], [12, 6, 1, 1]); });

    // Floors
    img[B.WOOD_FLOOR] = flat(c => { rect(c, D(B.WOOD_FLOOR, -0.25), 0, 0, T, T); for (const y of [3, 7, 11, 15]) rect(c, D(B.WOOD_FLOOR, -0.22), 0, y, T, 1); line(c, D(B.WOOD_FLOOR, -0.22), [5, 0, 1, 3], [12, 4, 1, 3], [3, 8, 1, 3], [9, 12, 1, 3]); });
    img[B.PATH] = flat((c, r) => { rect(c, "#625d54", 0, 0, T, T); for (const [x, y, w, h] of [[0, 0, 7, 5], [8, 1, 7, 6], [1, 6, 6, 5], [8, 8, 8, 4], [0, 12, 9, 4], [10, 13, 6, 3]]) rect(c, shade(C(B.PATH), (r() - 0.4) * 0.3 - 0.3), x, y, w, h); });
    img[B.RAINBOW] = flat(c => ["#e2574c", "#ee8a2c", "#f6d33c", "#63c255", "#45a3e0", "#5b62d6", "#a05bd0", "#f08ab4"].forEach((k, i) => rect(c, k, 0, i * 2, T, 2)));
    img[B.FLOWERS] = flat(c => { for (const [x, y, k] of [[3, 3, "#f27fa5"], [10, 2, "#f6d33c"], [6, 9, "#ffffff"], [12, 10, "#a15cf0"], [2, 12, "#ee8a2c"]]) { rect(c, "#3f7a2c", x + 1, y + 2, 1, 3); rect(c, k, x, y, 3, 1); rect(c, k, x + 1, y - 1, 1, 3); rect(c, "#ffe27a", x + 1, y, 1, 1); } });
    img[B.MUSHROOM] = flat(c => { for (const [x, y, k] of [[2, 3, 6], [9, 8, 5], [3, 11, 4]]) { rect(c, "#efe2cc", x + k / 2 - 1, y + 3, 2, 3); rect(c, "#b3302a", x, y + 1, k, 2); rect(c, "#e0493f", x + 1, y, k - 2, 2); rect(c, "#fff", x + 1, y + 1, 1, 1); rect(c, "#fff", x + k - 2, y, 1, 1); } });
    img[B.ZAP] = flat(c => { rect(c, "#27506a", 0, 0, T, T); rect(c, "#173546", 1, 1, 14, 14); line(c, "#8cf0ff", [9, 2, 2, 3], [7, 4, 3, 3], [5, 7, 6, 2], [7, 9, 3, 2], [5, 11, 3, 3]); line(c, "#5ad2f0", [2, 2, 2, 2], [12, 12, 2, 2], [12, 2, 2, 2], [2, 12, 2, 2]); });
    img[B.SPEED] = flat(c => { rect(c, "#c98a14", 0, 0, T, T); rect(c, C(B.SPEED), 1, 1, 14, 14); for (const x of [3, 8]) for (let i = 0; i < 4; i++) { rect(c, "#8d5a0a", x + i, 4 + i, 2, 1); rect(c, "#8d5a0a", x + i, 11 - i, 2, 1); } });
    img[B.NOTE] = flat(c => { rect(c, "#6b3d86", 0, 0, T, T); rect(c, C(B.NOTE), 1, 1, 14, 14); line(c, "#3b1f4d", [6, 3, 1, 8], [11, 3, 1, 7], [6, 3, 6, 2], [4, 10, 3, 3], [9, 9, 3, 3]); });
    img[B.CAKE] = flat(c => { rect(c, "#cfc6b8", 1, 13, 14, 2); rect(c, "#b5713a", 2, 8, 12, 5); rect(c, "#fff3f6", 2, 5, 12, 4); line(c, "#f7a6c2", [2, 9, 2, 1], [6, 9, 2, 2], [11, 9, 2, 1]); line(c, "#d8433b", [4, 4, 2, 2], [10, 4, 2, 2]); rect(c, "#45a3e0", 7, 1, 1, 4); rect(c, "#ffc247", 7, 0, 1, 1); });
    const belt = f => flat(c => { rect(c, "#4b5a70", 0, 0, T, T); rect(c, "#6b7f99", 2, 0, 12, T); for (let n = -1; n < 2; n++) for (let i = 0; i < 4; i++) { const y = ((n * 8 + i + 4 - f * 2) % 16 + 16) % 16; rect(c, "#ffe27a", 7 - i, y, 2, 2); rect(c, "#ffe27a", 7 + i, y, 2, 2); } });
    const turned = (src, a) => { const [g, c] = canvas(T, T); c.translate(8, 8); c.rotate(a * Math.PI / 2); c.drawImage(src, -8, -8); return g; };
    img.belts = {};
    [[B.PUSH_UP, 0], [B.PUSH_RIGHT, 1], [B.PUSH_DOWN, 2], [B.PUSH_LEFT, 3]].forEach(([id, a]) => { img.belts[id] = [0, 1, 2, 3].map(f => turned(belt(f), a)); img[id] = img.belts[id][0]; });
    img.portal = [0, 1, 2, 3].map(f => flat(c => {
        for (let k = 7; k > 0; k--) { c.fillStyle = (k + f) % 4 === 0 ? "#e7c9ff" : k % 2 ? "#7a35d0" : "#a15cf0"; c.beginPath(); c.arc(8, 8, k, 0, 7); c.fill(); }
        rect(c, "#ffffff", 7, 7, 2, 2);
    }));
    img[B.PORTAL] = img.portal[0];

    img[B.BUSH] = (() => {
        const [g, c] = canvas(20, 18), r = makeRng(8);
        rect(c, "#2e6a30", 1, 5, 18, 12); rect(c, "#2e6a30", 3, 2, 13, 15); rect(c, "#4d8f3c", 2, 5, 15, 9); rect(c, "#4d8f3c", 5, 2, 9, 5);
        speckle(c, r, 3, 4, 13, 11, ["#74b557", "#3a7a35", "#5fa249"], 24);
        rect(c, "#e2574c", 5, 8, 2, 2); rect(c, "#e2574c", 12, 6, 2, 2); rect(c, "#e2574c", 10, 12, 2, 2);
        return g;
    })();

    // Flat blocks
    img[B.WATER] = flat(c => rect(c, "#3273b8", 0, 0, T, T));
    img.water = [0, 1, 2, 3].map(f => flat((c, r) => {
        rect(c, "#3273b8", 0, 0, T, T);
        for (let i = 0; i < 5; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); rect(c, "#5c9bd6", (x + f * 2) % T, y, 4, 1); rect(c, "#2a62a0", (x + 7 + f) % T, (y + 5) % T, 5, 1); }
    }));
    img[B.WATER] = img.water[0];
    img[B.ICE] = flat((c, r) => { rect(c, "#9fd8ee", 0, 0, T, T); for (let i = 0; i < 5; i++) rect(c, "#d9f3fb", 2 + i, 8 - i, 2, 1); for (let i = 0; i < 4; i++) rect(c, "#d9f3fb", 9 + i, 13 - i, 2, 1); speckle(c, r, 0, 0, T, T, ["#84c4de"], 5); });
    img[B.SAND] = flat((c, r) => { rect(c, "#ae9c62", 0, 0, T, T); speckle(c, r, 0, 0, T, T, ["#9c8953", "#bcac78", "#94804c"], 22); });
    img.lava = [0, 1, 2].map(f => flat((c, r) => {
        rect(c, "#d8491a", 0, 0, T, T);
        for (let i = 0; i < 8; i++) { const x = Math.floor(r() * T), y = Math.floor(r() * T); rect(c, i % 2 ? "#ffb13d" : "#f47a22", (x + f) % T, y, 4, 2); rect(c, "#9c2b10", (x + 8) % T, (y + f) % T, 3, 1); }
    }));
    img[B.LAVA] = img.lava[0];
    img[B.SPIKES] = flat(c => {
        rect(c, "#565c63", 1, 1, 14, 14); rect(c, "#3c4147", 2, 2, 12, 12);
        for (const [x, y] of [[4, 3], [10, 3], [7, 7], [4, 11], [10, 11]]) { rect(c, "#8f979f", x, y, 2, 3); rect(c, "#eef2f5", x, y - 1, 1, 3); }
    });
    img[B.WEB] = flat(c => {
        c.strokeStyle = "rgba(232,236,240,.85)"; c.lineWidth = 1;
        c.beginPath(); for (const [a, b, d, e] of [[0, 0, 16, 16], [16, 0, 0, 16], [8, 0, 8, 16], [0, 8, 16, 8]]) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke();
        c.strokeRect(3.5, 3.5, 9, 9); c.strokeRect(5.5, 5.5, 5, 5);
    });
    img[B.SPRING] = flat(c => { rect(c, "#2f5c44", 1, 2, 14, 13); rect(c, "#62c08a", 2, 2, 12, 11); rect(c, "#a6ecc3", 2, 2, 12, 1); for (const y of [5, 8]) { for (let i = 0; i < 4; i++) { rect(c, "#eafff2", 7 - i, y + i, 1, 1); rect(c, "#eafff2", 8 + i, y + i, 1, 1); } } });
    img[B.TORCH] = (() => { const [g, c] = canvas(T, T + RISE); rect(c, "#5a3d22", 7, 14, 3, 11); rect(c, "#8a6136", 7, 14, 2, 10); rect(c, "#ff9b2e", 6, 9, 5, 5); rect(c, "#ffe27a", 7, 10, 3, 4); return g; })();
    img[B.CAMPFIRE] = (() => {
        const [g, c] = canvas(T, T + RISE);
        for (const [x, y] of [[1, 20], [4, 23], [9, 23], [13, 20], [3, 17], [11, 17]]) rect(c, "#8b8d8f", x, y, 3, 3);
        rect(c, "#5a3d22", 3, 20, 10, 3); rect(c, "#7a5532", 4, 19, 8, 2); rect(c, "#ff7a2a", 4, 12, 8, 8); rect(c, "#ffc247", 6, 13, 5, 7); rect(c, "#fff0b0", 7, 16, 2, 4);
        return g;
    })();
    // Home: furniture. Each picture is 16 wide: the top seen from above, then the
    // front face below it, like the other blocks. Tall ones are 8 pixels taller.
    const piece = (paint, tall = 0) => { const [g, c] = canvas(T, T + RISE + tall); paint((col, x, y, w, h) => rect(c, col, x, y, w, h), c); return g; };
    const outline = (r, x, y, w, h) => r("#1c1512", x, y, w, h);
    img[B.BED] = piece(r => {
        outline(r, 0, 0, 16, 26); r("#8a5a2c", 1, 1, 14, 15); r("#f4f1ea", 2, 2, 12, 4); r("#d9d4c8", 2, 5, 12, 1);
        r("#d8433b", 1, 7, 14, 9); r("#ef6a5c", 1, 7, 14, 2); r("#b3302a", 5, 11, 1, 5); r("#b3302a", 10, 11, 1, 5);
        r("#6b4421", 1, 16, 14, 7); r("#b3302a", 1, 16, 14, 4); r("#3d2716", 1, 23, 2, 2); r("#3d2716", 13, 23, 2, 2);
    });
    img[B.TABLE] = piece(r => {
        outline(r, 0, 1, 16, 17); r("#b98a4e", 1, 2, 14, 14); for (const y of [5, 9, 13]) r("#a0763f", 1, y, 14, 1);
        r("#f4f1ea", 6, 6, 4, 4); r("#d8433b", 7, 7, 2, 2); // a plate with an apple
        r("#7a5532", 1, 16, 14, 2); outline(r, 1, 18, 3, 7); outline(r, 12, 18, 3, 7); r("#5d3a1a", 2, 18, 1, 6); r("#5d3a1a", 13, 18, 1, 6);
    });
    img[B.CHAIR] = piece(r => {
        outline(r, 3, 1, 10, 17); r("#6b4421", 4, 2, 8, 3); r("#b98a4e", 4, 6, 8, 9); r("#d8433b", 5, 7, 6, 7);
        r("#7a5532", 4, 15, 8, 2); outline(r, 3, 17, 3, 8); outline(r, 10, 17, 3, 8); r("#5d3a1a", 4, 17, 1, 7); r("#5d3a1a", 11, 17, 1, 7);
    });
    img[B.SOFA] = piece(r => {
        outline(r, 0, 0, 16, 25); r("#2f5cae", 1, 1, 14, 5); r("#2f5cae", 1, 1, 3, 15); r("#2f5cae", 12, 1, 3, 15);
        r("#5a8fe6", 4, 6, 8, 9); r("#3f78d8", 8, 6, 1, 9); r("#7aa7f0", 4, 6, 8, 1);
        r("#2a4f99", 1, 16, 14, 7); r("#3f78d8", 1, 16, 14, 2); r("#3d2716", 1, 23, 2, 2); r("#3d2716", 13, 23, 2, 2);
    });
    img[B.WARDROBE] = piece(r => {
        outline(r, 0, 0, 16, 34); r("#a0763f", 1, 1, 14, 6); r("#8a5a2c", 1, 7, 14, 26); r("#6b4421", 8, 8, 1, 24);
        r("#6b4421", 2, 9, 5, 22); r("#6b4421", 9, 9, 5, 22); r("#8a5a2c", 3, 10, 3, 20); r("#8a5a2c", 10, 10, 3, 20);
        r("#ffc247", 6, 19, 1, 2); r("#ffc247", 9, 19, 1, 2);
    }, 8);
    img[B.FRIDGE] = piece(r => {
        outline(r, 0, 0, 16, 34); r("#ffffff", 1, 1, 14, 6); r("#e8eef2", 1, 7, 14, 26); r("#b8c2ca", 1, 16, 14, 1); r("#c9d3da", 14, 7, 1, 26);
        r("#9aa4ad", 12, 10, 1, 4); r("#9aa4ad", 12, 19, 1, 6);
        r("#e2574c", 3, 10, 2, 2); r("#f6d33c", 6, 11, 2, 2); r("#45a3e0", 4, 20, 2, 2); r("#63c255", 7, 22, 3, 2); // magnets
    }, 8);
    img[B.STOVE] = piece(r => {
        outline(r, 0, 0, 16, 26); r("#3b3f45", 1, 1, 14, 15);
        for (const [x, y, hot] of [[2, 2, 0], [9, 2, 1], [2, 9, 0], [9, 9, 0]]) { r(hot ? "#ff5a36" : "#1c1c20", x, y, 5, 5); r(hot ? "#ffc247" : "#55585c", x + 1, y + 1, 3, 3); r(hot ? "#ff5a36" : "#1c1c20", x + 2, y + 2, 1, 1); }
        r("#d3d8dc", 1, 16, 14, 9); r("#1c1512", 3, 18, 10, 5); r("#5a3a20", 4, 19, 8, 3); r("#9aa4ad", 4, 17, 8, 1);
    });
    img[B.SINK] = piece(r => {
        outline(r, 0, 0, 16, 26); r("#d3d8dc", 1, 1, 14, 15); r("#7d8085", 3, 4, 10, 9); r("#9fd3f0", 4, 5, 8, 7); r("#d3f0ff", 5, 6, 2, 1);
        r("#9aa4ad", 7, 1, 2, 4); r("#c9d3da", 7, 1, 2, 1);
        r("#c79a5c", 1, 16, 14, 9); r("#a0763f", 8, 16, 1, 9); r("#ffc247", 6, 20, 1, 1); r("#ffc247", 9, 20, 1, 1);
    });
    img[B.TOILET] = piece(r => {
        outline(r, 3, 0, 10, 24); r("#f4f1ea", 4, 1, 8, 4); r("#c9d3da", 7, 1, 2, 1);
        r("#f4f1ea", 4, 6, 8, 9); r("#e0dcd2", 4, 14, 8, 1); r("#9fd3f0", 6, 8, 4, 5);
        r("#e0dcd2", 5, 16, 6, 7);
    });
    img[B.BATHTUB] = piece(r => {
        outline(r, 0, 1, 16, 23); r("#f4f1ea", 1, 2, 14, 13); r("#7cc4ec", 3, 4, 10, 9);
        for (const [x, y] of [[4, 5], [9, 6], [6, 9], [11, 10], [8, 4]]) r("#ffffff", x, y, 2, 2);
        r("#e0dcd2", 1, 15, 14, 7); r("#ffc247", 2, 22, 2, 2); r("#ffc247", 12, 22, 2, 2); r("#f6d33c", 11, 4, 2, 2); // a rubber duck
    });
    img[B.TV] = piece(r => {
        outline(r, 0, 9, 16, 17); r("#7a5532", 1, 10, 14, 6); r("#6b4421", 1, 16, 14, 9); r("#5d3a1a", 8, 16, 1, 9); r("#ffc247", 6, 20, 1, 1); r("#ffc247", 9, 20, 1, 1);
        outline(r, 1, 0, 14, 12); r("#2b2b30", 2, 1, 12, 10); r("#5ad2f0", 3, 2, 10, 8); r("#8be0f5", 3, 2, 10, 2);
        r("#f6d33c", 6, 5, 4, 4); r("#1c1512", 7, 6, 1, 1); r("#1c1512", 8, 6, 1, 1); r("#1c1512", 7, 8, 2, 1); // a cartoon sun
    });
    img[B.PLANT] = piece(r => {
        for (const [x, y, w, h] of [[2, 4, 5, 6], [8, 2, 6, 7], [4, 0, 6, 6], [1, 9, 6, 5], [9, 8, 6, 6], [5, 7, 6, 8]]) { r("#2e6a30", x, y, w, h); r("#4d8f3c", x + 1, y + 1, w - 2, h - 2); }
        r("#74b557", 6, 2, 2, 2); r("#74b557", 10, 4, 2, 2); r("#74b557", 3, 10, 2, 2);
        outline(r, 3, 14, 10, 11); r("#b0523a", 4, 15, 8, 9); r("#d06a4e", 4, 15, 8, 2); r("#4a3426", 5, 15, 6, 1);
    });
    img[B.TOYBOX] = piece(r => {
        outline(r, 0, 0, 16, 25); r("#e2574c", 1, 1, 14, 15); r("#f6d33c", 6, 5, 4, 4); r("#f6d33c", 7, 4, 2, 6); r("#f6d33c", 5, 6, 6, 2);
        r("#a0763f", 2, 0, 3, 3); r("#a0763f", 11, 0, 3, 3); // a teddy's ears peek out
        r("#45a3e0", 1, 16, 14, 8); r("#63c255", 3, 18, 3, 3); r("#f6d33c", 7, 18, 3, 3); r("#e2574c", 11, 18, 3, 3);
    });
    img[B.PIANO] = piece(r => {
        outline(r, 0, 0, 16, 26); r("#2b2b30", 1, 1, 14, 8); r("#45454c", 1, 1, 14, 1);
        r("#f4f1ea", 1, 9, 14, 6); for (const x of [2, 4, 7, 9, 11, 14]) r("#1c1c20", x, 9, 1, 4); for (const x of [3, 6, 10, 13]) r("#c9c4b8", x, 13, 1, 2);
        r("#2b2b30", 1, 15, 14, 8); r("#ffc247", 2, 23, 2, 2); r("#ffc247", 12, 23, 2, 2);
    });
    img[B.FIREPLACE] = piece(r => {
        outline(r, 0, 0, 16, 34); r("#7c8288", 1, 1, 14, 6); r("#8b8d8f", 1, 7, 14, 26);
        for (let y = 8; y < 33; y += 4) for (let x = (y / 4) % 2 ? 1 : -3; x < 15; x += 8) r("#6b6e72", Math.max(1, x), y, 1, 3);
        r("#1c1512", 3, 18, 10, 14); r("#3a2a20", 4, 19, 8, 12);
        r("#ff7a2a", 4, 24, 8, 7); r("#ffc247", 5, 26, 6, 5); r("#fff0b0", 7, 28, 2, 3); r("#5a3d22", 4, 30, 8, 2);
        r("#a0763f", 1, 14, 14, 3); // the mantel
    }, 8);
    img[B.CLOCK] = piece(r => {
        outline(r, 2, 0, 12, 34); r("#8a5a2c", 3, 1, 10, 6); r("#6b4421", 3, 7, 10, 26);
        r("#f4f1ea", 4, 9, 8, 8); r("#1c1512", 7, 10, 1, 4); r("#1c1512", 8, 13, 3, 1); // the face and its hands
        r("#3d2716", 5, 19, 6, 12); r("#ffc247", 7, 20, 1, 7); r("#ffc247", 6, 26, 3, 3); // the pendulum
    }, 8);
    img[B.RUG_RED] = flat(c => { rect(c, "#ffc247", 0, 0, T, T); rect(c, "#b3302a", 1, 1, 14, 14); rect(c, "#d8433b", 3, 3, 10, 10); rect(c, "#ffc247", 7, 4, 2, 8); rect(c, "#ffc247", 4, 7, 8, 2); });
    img[B.RUG_BLUE] = flat(c => { rect(c, "#f4f1ea", 0, 0, T, T); rect(c, "#2f5cae", 1, 1, 14, 14); for (let i = 3; i < 13; i += 3) rect(c, "#7aa7f0", 2, i, 12, 1); });
    // Bones: a little skull and crossed bones, as the black hole leaves them.
    img[B.BONES] = flat(c => {
        const bone = (x0, y0, dx, dy, n) => { for (let i = 0; i < n; i++) rect(c, "#e9e4d0", x0 + dx * i, y0 + dy * i, 1, 1); rect(c, "#f8f5ea", x0 - 1, y0 - 1, 2, 2); rect(c, "#f8f5ea", x0 + dx * (n - 1), y0 + dy * (n - 1), 2, 2); };
        bone(2, 11, 1, -1, 6); bone(3, 6, 1, 1, 6);
        rect(c, "#cfc8b4", 9, 3, 6, 5); rect(c, "#e9e4d0", 9, 2, 6, 5); rect(c, "#e9e4d0", 10, 7, 4, 2);
        rect(c, "#2a2420", 10, 4, 2, 2); rect(c, "#2a2420", 13, 4, 2, 2); rect(c, "#2a2420", 11, 8, 1, 1); rect(c, "#2a2420", 13, 8, 1, 1);
        bone(10, 13, 1, 0, 5);
    });
    // The black hole's own cell: a dark pit with a glowing ring (render.js draws its swirl on top in a game).
    img[B.BLACK_HOLE] = flat(c => {
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5);
            if (d > 7.8) continue;
            const arm = (Math.sin(a * 2 + d * 0.9) + 1) / 2;
            rect(c, d < 3 ? "#000000" : d < 3.8 ? "#ffd27a" : arm > 0.55 ? (d < 5.5 ? "#ff8a3c" : "#a15cf0") : (d < 6 ? "#3a1450" : "#1c0a2a"), x, y, 1, 1);
        }
    });
    img[B.TILES] = flat(c => { for (let y = 0; y < T; y += 4) for (let x = 0; x < T; x += 4) rect(c, (x + y) % 8 ? "#2b2b30" : "#f4f1ea", x, y, 4, 4); });

    img[B.MIXER] = machineImage(2, "#6a4f8c");
    { const [g, c] = canvas(MACHINE_W, MACHINE_H); drawPotion(c, 0, 0, { t: 0.4 }); img[B.POTION] = g; }
    return img;
}

// ── The Monster Mixer machine ─────────────────────────────────────────
// 48 x 68 pixels, three tiles tall, standing on its one cell. It is drawn
// fresh every frame: the goo bubbles, a skull bobs in it, the lights blink,
// and while it mixes lightning jumps between its coils and the funnels.

export const MACHINE_W = 48, MACHINE_H = 68;
/** The left edge and width of funnel `i` of `n`, in machine pixels. */
export const funnelAt = (n, i) => { const w = n === 2 ? 16 : 12, gap = (40 - n * w) / (n + 1); return { x: Math.round(4 + gap + i * (w + gap)), w }; };

function zap(c, x0, y0, x1, y1) { // a jagged lightning line
    c.beginPath(); c.moveTo(x0, y0);
    const n = 5;
    for (let i = 1; i < n; i++) c.lineTo(x0 + (x1 - x0) * i / n + (Math.random() - 0.5) * 6, y0 + (y1 - y0) * i / n + (Math.random() - 0.5) * 6);
    c.lineTo(x1, y1);
    c.strokeStyle = "#7fd4ff"; c.lineWidth = 2; c.stroke();
    c.strokeStyle = "#ffffff"; c.lineWidth = 1; c.stroke();
}

/**
 * Draw the machine with its top-left corner at (x, y).
 * st: t (seconds), icons (pictures in the funnels), mix (0..1 while mixing),
 * waiting (it wants a coin), open (0..1, the chute's jaw).
 */
export function drawMachine(c, x, y, n, color, st = {}) {
    const t = st.t ?? 0, mix = st.mix ?? 0, out = "#120c0a";
    const R = (col, X, Y, w, h) => { c.fillStyle = col; c.fillRect(x + X, y + Y, w, h); };
    // plinth with hazard stripes, and feet
    R(out, 2, 57, 44, 10); R("#26262b", 3, 58, 42, 8);
    for (let i = 0; i < 10; i++) R(i % 2 ? "#ffc247" : "#1c1c20", 4 + i * 4, 62, 4, 3);
    R(out, 5, 66, 8, 2); R(out, 35, 66, 8, 2);
    // side pipes
    R(out, 0, 28, 5, 26); R("#7d8085", 1, 29, 3, 24); R("#a9acb0", 1, 29, 1, 24);
    R(out, 43, 28, 5, 26); R("#7d8085", 44, 29, 3, 24); R("#a9acb0", 44, 29, 1, 24);
    // the tank body
    R(out, 4, 23, 40, 35); R(color, 5, 24, 38, 33); R(shade(color, 0.25), 5, 24, 38, 3); R(shade(color, -0.4), 5, 50, 38, 7);
    for (const [bx, by] of [[7, 27], [39, 27], [7, 47], [39, 47]]) { R("#d3d8dc", bx, by, 2, 2); R("#55585c", bx + 1, by + 1, 1, 1); }
    // the goo window, with a skull bobbing in it
    R(out, 10, 28, 28, 22);
    const red = mix && Math.floor(t * 14) % 2, goo = st.alarm ? (Math.floor(t * 8) % 2 ? "#ff3b30" : "#9e130b") : red ? "#ff3b30" : "#5fe34f";
    const level = Math.round(34 + Math.sin(t * 3) * 1.5 - (mix ? 2 + Math.sin(t * 31) * 3 : 0));
    R("#0b200e", 11, 29, 26, 20); R(goo, 11, level, 26, 49 - level); R(shade(goo, 0.4), 11, level, 26, 1);
    const sk = Math.round(41 + Math.sin(t * 1.7) * 2 + (mix ? Math.sin(t * 20) * 2 : 0)), skx = Math.round(21 + Math.sin(t * 0.9) * 4);
    R("#e9e4d0", skx, sk, 6, 5); R("#e9e4d0", skx + 1, sk + 5, 4, 2); R(out, skx + 1, sk + 2, 1, 2); R(out, skx + 4, sk + 2, 1, 2); R(out, skx + 2, sk + 5, 1, 1); R(out, skx + 3, sk + 6, 1, 1);
    for (let k = 0; k < 7; k++) { // bubbles rise
        const by = Math.round(48 - ((t * (mix ? 42 : 9) + k * 7.3) % 16)), bx = 12 + ((k * 9 + Math.floor(t * 2 + k)) % 23);
        if (by > level) R("#d9ffd2", bx, by, k % 3 ? 1 : 2, k % 3 ? 1 : 2);
    }
    R("rgba(255,255,255,.28)", 12, 30, 2, 16); R("rgba(255,255,255,.18)", 15, 30, 1, 8);
    // the chute: a jaw with teeth that opens to let the monster out
    const open = Math.round((st.open ?? 0) * 5);
    R(out, 15, 50, 18, 8 + open); R("#050303", 16, 51, 16, 6 + open);
    if (open) R("#7cff6b", 17, 52, 14, open); // glow from inside
    for (let i = 0; i < 4; i++) { R("#e9e4d0", 17 + i * 4, 51, 2, 3); R("#e9e4d0", 18 + i * 4, 54 + open, 2, 3); }
    // top deck and warning lights
    R(out, 3, 20, 42, 4); R("#5a5d63", 4, 21, 40, 2);
    const blink = Math.floor(t * (st.alarm ? 16 : mix ? 10 : 4)) % 2;
    for (const [lx, on] of [[6, blink], [39, !blink]]) {
        const col = st.alarm ? (on ? "#ff1a10" : "#4a0805") : mix ? (on ? "#ffb13d" : "#7a4a10") : st.waiting ? (on ? "#ff3b30" : "#5a1410") : "#2f7a2f";
        R(out, lx - 1, 15, 5, 6); R(col, lx, 16, 3, 4);
        if (st.alarm && on) R("rgba(255,30,20,.5)", lx - 5, 11, 13, 13);
        else if ((mix || st.waiting) && on) R("rgba(255,120,60,.35)", lx - 3, 13, 9, 9);
    }
    // tesla coils at the corners
    for (const cx of [9, 37]) {
        R(out, cx, 3, 3, 13);
        for (let yy = 4; yy < 15; yy += 2) R(yy % 4 ? "#b87333" : "#e0a066", cx, yy, 3, 1);
        R(out, cx - 1, 0, 5, 4); R("#d3d8dc", cx, 1, 3, 2);
    }
    // funnels, with the creatures that went in
    for (let i = 0; i < n; i++) {
        const f = funnelAt(n, i);
        for (let yy = 0; yy < 19; yy++) {
            const k = Math.round((yy / 19) * (f.w / 2 - 3)), l = f.x + k, r = f.x + f.w - k;
            R(out, l - 1, yy + 1, r - l + 2, 1);
            R(yy < 2 ? "#e9fbff" : "rgba(170,225,240,.78)", l, yy + 1, r - l, 1);
        }
        R("#ffffff", f.x + 2, 3, 1, 6);
        const icon = st.icons?.[i];
        if (icon) { // spinning down into the goo while it mixes
            const s = Math.round(13 * (1 - mix * 0.8)), cx = x + f.x + f.w / 2, cy = y + 8 + mix * 26;
            c.save(); c.translate(cx, cy); c.rotate(mix * 9 + (mix ? t * 6 : 0)); c.drawImage(icon, -s / 2, -s / 2, s, s); c.restore();
        }
    }
    // lightning
    if (mix) {
        zap(c, x + 10.5, y + 2, x + 38.5, y + 2);
        for (let i = 0; i < n; i++) if (Math.random() < 0.6) { const f = funnelAt(n, i); zap(c, x + (i % 2 ? 38.5 : 10.5), y + 2, x + f.x + f.w / 2, y + 12); }
        if (Math.random() < 0.5) zap(c, x + 24, y + 22, x + 24 + (Math.random() - 0.5) * 30, y + 40);
    } else if (st.waiting && Math.random() < 0.08) zap(c, x + 10.5, y + 2, x + 10.5 + (Math.random() - 0.5) * 10, y - 4);
}

function machineImage(n, color) { const [g, c] = canvas(MACHINE_W, MACHINE_H); drawMachine(c, 0, 0, n, color, { t: 0.4 }); return g; }

// ── The Potion Portal ─────────────────────────────────────────────────
// A round glass flask on a stone stand, as big as the mixer. Clear water
// bubbles in it; every ingredient fills it higher and swirls its own colour in.

const FLASK = { x: 24, y: 41, r: 17, neck: 7, top: 11 };
/** Half the flask's width inside at height `y`, in its own pixels; 0 outside it. */
const flaskWide = y => {
    const d = Math.abs(y - FLASK.y), bulb = d < FLASK.r ? Math.sqrt(FLASK.r ** 2 - d * d) : 0;
    return Math.round(Math.max(bulb, y >= FLASK.top && y < FLASK.y ? FLASK.neck : 0));
};
const potionColors = new Map();
/** The colour an ingredient gives the potion: a block its own, a monster always the same bright one. */
function potionColor(key) {
    if (!potionColors.has(key)) {
        let n = 7;
        for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) % 360;
        potionColors.set(key, key.startsWith("b:") ? BLOCKS[key.slice(2)].color : `hsl(${n} 80% 55%)`);
    }
    return potionColors.get(key);
}

/**
 * Draw the portal with its top-left corner at (x, y).
 * st: t (seconds), keys (the ingredients so far), ready (it waits for the spell),
 * brew (0..1 while the monster is coming), bad (the last thing did not fit).
 */
export function drawPotion(c, x, y, st = {}) {
    const t = st.t ?? 0, colors = (st.keys ?? []).map(potionColor), brew = st.brew ?? 0, wild = !!st.ready || brew > 0, out = "#120c0a";
    const R = (col, X, Y, w, h) => { c.fillStyle = col; c.fillRect(x + X, y + Y, w, h); };
    const ring = front => { // the portal's ring of light turns round the stand: its far half behind, its near half in front
        for (let i = 0; i < 22; i++) {
            const a = i / 22 * Math.PI * 2 + t * (wild ? 3.2 : 0.8);
            if (Math.sin(a) > 0 !== front) continue;
            R(i % 2 ? "#ffd23d" : colors[i % (colors.length || 1)] ?? "#8ff0ff", Math.round(23 + Math.cos(a) * 21), Math.round(59 + Math.sin(a) * 4), 2, 2);
        }
    };
    if (wild) { // light spills out of it
        const glow = c.createRadialGradient(x + 24, y + 40, 6, x + 24, y + 40, 34);
        glow.addColorStop(0, `hsl(${(t * 140) % 360} 95% 70% / ${0.5 + Math.sin(t * 9) * 0.15})`); glow.addColorStop(1, "hsl(0 0% 100% / 0)");
        c.fillStyle = glow; c.fillRect(x - 10, y + 6, 68, 68);
    }
    // the stand
    R(out, 7, 58, 34, 10); R("#55506a", 8, 59, 32, 8); R("#7d7796", 8, 59, 32, 2); R("#3a3650", 8, 65, 32, 2);
    for (let i = 0; i < 4; i++) { const on = wild ? Math.floor(t * 10 + i) % 2 : i < colors.length; R(on ? "#ffe27a" : "#26223a", 12 + i * 7, 62, 3, 2); }
    ring(false);
    // the glass and what is in it
    const level = Math.round(44 - Math.min(5, colors.length) * 2.6 - (wild ? 3 : 0) - brew * 12 + Math.sin(t * (wild ? 17 : 2.2)) * (wild ? 1.6 : 0.6));
    for (let Y = FLASK.top; Y < FLASK.y + FLASK.r; Y++) {
        const w = flaskWide(Y);
        R(out, 24 - w - 2, Y, w * 2 + 4, 1);
        R("#dff8ff", 24 - w - 1, Y, w * 2 + 2, 1);
        R("#1d3a4a", 24 - w, Y, w * 2, 1);
        if (Y < level) continue;
        if (!colors.length) { R("#9fe2f2", 24 - w, Y, w * 2, 1); R("#c9f3fb", 24 - w, Y, Math.round(w * 0.6), 1); continue; }
        // The colours wind round each other; the newest one is strongest near the top.
        const turn = Math.sin(Y * 0.45 + t * (wild ? 9 : 1.6)), last = colors.length - 1;
        const pick = k => colors[Math.max(0, last - Math.floor((Y - level) / 5 + k) % colors.length)];
        const cut = Math.round(24 - w + w * 2 * (0.5 + turn * 0.3));
        R(pick(0), 24 - w, Y, cut - (24 - w), 1); R(pick(1), cut, Y, 24 + w - cut, 1);
        if (Math.abs(turn) > 0.8) R("rgba(255,255,255,.35)", cut - 2, Y, 4, 1);
    }
    { const w = flaskWide(level); R("rgba(255,255,255,.75)", 24 - w, level, w * 2, 1); }
    for (let k = 0; k < (wild ? 18 : 7); k++) { // bubbles rise, and burst at the top
        const speed = wild ? 46 : 8 + k % 3 * 3, high = 57 - level, up = (t * speed + k * 7.3) % high, Y = Math.round(57 - up), w = flaskWide(Y) - 3;
        if (w < 1) continue;
        const X = Math.round(24 + Math.sin(k * 2.4 + t * (wild ? 4 : 0.7)) * w), big = k % 3 === 0 ? 3 : 2;
        R("rgba(255,255,255,.85)", X, Y, big, big); if (big > 2) R("rgba(120,200,220,.7)", X + 1, Y + 1, 1, 1);
    }
    // light on the glass, then its rim
    R("rgba(255,255,255,.75)", 12, 33, 2, 9); R("rgba(255,255,255,.75)", 14, 30, 2, 4); R("rgba(255,255,255,.4)", 34, 46, 2, 5); R("rgba(255,255,255,.6)", 19, 15, 1, 9);
    R(out, 13, 8, 22, 5); R("#dff8ff", 14, 9, 20, 3); R("#8fc7d8", 14, 11, 20, 1); R(st.bad ? "#ff3b30" : "#ffd23d", 15, 24, 18, 2); R(out, 15, 26, 18, 1);
    ring(true);
    if (st.bad) { c.fillStyle = "rgba(255,50,40,.28)"; c.beginPath(); c.arc(x + 24, y + 41, 19, 0, 7); c.fill(); }
}

/** What rises out of the portal, drawn like drawPotion: a little steam, or while it boils thick smoke of all colours. */
export function drawPotionSmoke(c, x, y, st = {}) {
    const t = st.t ?? 0, brew = st.brew ?? 0;
    if (st.ready || brew > 0) for (let k = 0; k < 16; k++) { // thick smoke, every puff another colour
        const life = t * (brew ? 1.7 : 0.9) + k / 16, p = life % 1, hue = (Math.floor(life) * 97 + k * 61) % 360;
        c.fillStyle = `hsl(${hue} 90% 66% / ${(1 - p) * 0.75})`;
        c.beginPath(); c.arc(x + 24 + Math.sin(k * 2.1 + life * 3) * (3 + p * 17), y + 8 - p * 34, 2.5 + p * 6.5, 0, 7); c.fill();
    }
    else if (st.keys?.length) for (let k = 0; k < 3; k++) { const p = (t * 0.5 + k / 3) % 1; c.fillStyle = `rgba(255,255,255,${(1 - p) * 0.4})`; c.beginPath(); c.arc(x + 24 + Math.sin(k * 2 + t) * 4, y + 8 - p * 14, 1.5 + p * 3, 0, 7); c.fill(); }
}

const portraits = new Map();
/** A small square picture of a mixed monster (or its page in the book): the whole of it, as big as fits. */
export function monsterPicture(m) {
    const key = monsterKey(m);
    if (!portraits.has(key)) {
        const side = 64, sheet = 200, [pen, c] = canvas(sheet, sheet), k = 150 / (116 * Math.max(0.3, m.size) * Math.max(1, m.look.build?.high ?? 1));
        c.setTransform(k, 0, 0, k, sheet / 2, sheet * 0.85);
        drawCreature(c, 0, 0, { kind: "creature", type: "mutant", team: m.team, look: m.look, parts: m.parts ?? [], size: m.size, dir: "right", walk: 0, vx: 0, vy: 0, z: 0, flash: 0, born: 0 }, 0.4);
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
        const d = c.getImageData(0, 0, sheet, sheet).data;
        let x0 = sheet, y0 = sheet, x1 = 0, y1 = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 90) { const p = i >> 2, X = p % sheet, Y = (p - X) / sheet; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
        const [img, to] = canvas(side, side), w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1), s = Math.min(side / w, side / h);
        to.imageSmoothingEnabled = true;
        if (x1 > x0) to.drawImage(pen, x0, y0, w, h, (side - w * s) / 2, (side - h * s) / 2, w * s, h * s);
        portraits.set(key, img);
    }
    return portraits.get(key);
}

function shadeHex(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, "0")).join("");
}

export const IMG = makeBlocks();

/** Standing blocks with a snow cap that follows their outline. */
export const SNOWY = {};
for (const d of BLOCKS.filter(Boolean)) { // id 23 (the old beacon) is a gap
    const src = IMG[d.id];
    if (!src || !(d.solid || d.cover)) continue;
    const [img, c] = canvas(src.width, src.height), w = src.width, h = src.height;
    c.drawImage(src, 0, 0);
    const data = c.getImageData(0, 0, w, h).data;
    const depth = (d.id === B.TREE || d.id === B.BLOSSOM) ? 9 : d.id === B.BUSH || d.id === B.ROCK ? 5 : d.id === B.CACTUS || d.id === B.FENCE || d.id === B.DOOR ? 3 : 13;
    for (let x = 0; x < w; x++) {
        let y = 0;
        while (y < h && data[(y * w + x) * 4 + 3] < 40) y++;
        if (y >= h) continue;
        const n = depth - (x * 7 % 5 === 0 ? 2 : x % 3 === 0 ? 1 : 0);
        rect(c, "#f3f9fc", x, y, 1, n);
        rect(c, "#cfdfe9", x, y + n, 1, 1);
    }
    SNOWY[d.id] = img;
}

/** A block picture for the panel: 80 pixels, shown at 40 so it stays sharp. */
export function blockIcon(id) {
    const size = 80, src = IMG[id], [img, c] = canvas(size, size);
    const k = Math.min(4, Math.floor(Math.min(size / src.width, size / src.height) * 2) / 2);
    const w = Math.round(src.width * k), h = Math.round(src.height * k);
    c.drawImage(src, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
    return img;
}

export const CRACKS = [1, 2, 3].map(n => {
    const [img, c] = canvas(T, T + RISE), r = makeRng(n * 9);
    for (let i = 0; i < n * 3; i++) {
        let x = 3 + r() * 10, y = 3 + r() * 18;
        for (let k = 0; k < 6; k++) { rect(c, "rgba(20,12,10,.72)", Math.floor(x), Math.floor(y), 1, 1); x += r() * 2.4 - 1.2; y += r() * 2 - 0.5; }
    }
    return img;
});

/** The grass for the whole world, and the snow cover laid over it. */
/**
 * Ground looks. All are kept fairly dark, so blocks and creatures stand out.
 * tones: the cell colours; marks: the small strokes; bits: the odd pebble or flower.
 */
export const GROUND_LOOK = {
    grass: { tones: ["#3f6b35", "#3b6631", "#43703a", "#3d6933"], marks: ["#32572b", "#4f7d42"], bits: ["#b9ab55", "#a7718a", "#636858"] },
    snow: { tones: ["#aebcc6", "#a8b7c1", "#b4c2cb", "#abb9c3"], marks: ["#97a8b4", "#c6d2da"], bits: ["#8a9aa6", "#d8e2e8", "#7e8a92"] },
    desert: { tones: ["#a08552", "#9b804d", "#a58a57", "#9d824f"], marks: ["#8a7043", "#b59a63"], bits: ["#7d6a4a", "#c4a86e", "#6e5c40"] },
    blacksand: { tones: ["#2e2b2e", "#292629", "#333034", "#2b282b"], marks: ["#1e1c1e", "#444045"], bits: ["#55505a", "#5b4a6a", "#3c383d"] },
    ice: { tones: ["#6f97a8", "#6a92a3", "#759dae", "#6c94a5"], marks: ["#5c8292", "#94bccb"], bits: ["#a9d3e2", "#4f7484", "#c3e4ef"] },
    lava: { tones: ["#3a2622", "#36221e", "#3f2a25", "#382420"], marks: ["#2a1a17", "#55332a"], bits: ["#ff6a1f", "#c9411b", "#1e1311"] },
    swamp: { tones: ["#3a4529", "#364126", "#3f4a2d", "#384327"], marks: ["#2a331d", "#4f5c36"], bits: ["#5d6b3a", "#6a5a3a", "#2c3a2e"] },
    mars: { tones: ["#7a3f2b", "#753b28", "#7f4430", "#773d29"], marks: ["#5f2f20", "#91503a"], bits: ["#a1624a", "#4e271b", "#b47a5c"] },
};

/** The bare ground of a whole world in one look; the snow cover is shared. */
export function makeGround(look = "grass") {
    const L = GROUND_LOOK[look] ?? GROUND_LOOK.grass;
    const [grass, c] = canvas(W * T, H * T), r = makeRng(99);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const X = x * T, Y = y * T;
        rect(c, L.tones[Math.floor(r() * 4)], X, Y, T, T);
        for (let i = 0; i < 5; i++) { const a = X + Math.floor(r() * 14), b = Y + Math.floor(r() * 13); rect(c, L.marks[r() < 0.5 ? 0 : 1], a, b, 1, 2); }
        const k = r();
        if (k < 0.03) { rect(c, L.bits[0], X + 6, Y + 7, 2, 2); rect(c, L.bits[1], X + 10, Y + 3, 2, 2); } else if (k < 0.05) rect(c, L.bits[1], X + 4, Y + 9, 2, 2);
        else if (k < 0.07) { rect(c, L.bits[2], X + 8, Y + 8, 4, 3); rect(c, L.marks[1], X + 8, Y + 8, 3, 1); }
    }
    const [snow, s] = canvas(W * T, H * T);
    rect(s, "#e9f1f6", 0, 0, W * T, H * T);
    speckle(s, r, 0, 0, W * T, H * T, ["#d3e1ea", "#ffffff", "#c7d8e3"], 9000);
    return { grass, snow };
}

/** A soft round light. */
export const GLOW = (() => {
    const [img, c] = canvas(128, 128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.45, "rgba(0,0,0,.8)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return img;
})();

// ── People ────────────────────────────────────────────────────────────

const HERO = { skin: "#e0aa7e", skinDark: "#c58e63", hair: "#4a2c1a", shirt: "#f0b429", shirtDark: "#c98a14", pants: "#31507f", pantsDark: "#25406a", shoe: "#2a2420", eye: "#2b3a67" };
const ZOMBIE_LOOK = {
    shambler: { skin: "#79a85a", skinDark: "#5d8744", hair: "#3f5a30", shirt: "#4f6f8a", shirtDark: "#3c5669", pants: "#4b4468", pantsDark: "#393352", shoe: "#2a2420", eye: "#c9342b" },
    runner: { skin: "#a3b25a", skinDark: "#7f8c43", hair: "#6b3b22", shirt: "#a5443c", shirtDark: "#7f322c", pants: "#3b3b44", pantsDark: "#2b2b33", shoe: "#d7d2c4", eye: "#ffdf3d" },
    spitter: { skin: "#86bf6f", skinDark: "#5f9a4c", hair: "#86bf6f", shirt: "#6d4b87", shirtDark: "#523768", pants: "#3f3550", pantsDark: "#2e263c", shoe: "#241e2c", eye: "#e6ff6a" },
    brute: { skin: "#5c8149", skinDark: "#456436", hair: "#2c3f23", shirt: "#8a6a45", shirtDark: "#6a5034", pants: "#3d3a36", pantsDark: "#2c2a27", shoe: "#1d1b19", eye: "#ff4a36" },
};

/**
 * A blocky person standing on (x, y): big square head, box body, swinging
 * arms and legs. `arms` is "swing", "reach" (zombies) or "strike".
 */
export function person(c, x, y, p, { dir, walk = 0, moving, arms = "swing", k = 1, flash, strike = 0 }) {
    const s = Math.round(Math.sin(walk * 5) * (moving ? 2 : 0));
    const bob = moving && Math.abs(s) > 1 ? 1 : 0;
    const R = (col, a, b, w, h) => rect(c, flash ? "#fff" : col, Math.round(x + a * k), Math.round(y + (b - (b < -6 ? bob : 0)) * k), Math.round(w * k), Math.round(h * k));
    const side = dir === "left" || dir === "right", f = dir === "left" ? -1 : 1;
    if (side) {
        const M = (col, a, b, w, h) => R(col, f > 0 ? a : -a - w, b, w, h);
        M(p.pantsDark, -2 - s, -6, 3, 5); M(p.shoe, -2 - s, -1, 4, 1);
        M(p.pants, -1 + s, -6, 3, 5); M(p.shoe, -1 + s, -1, 4, 1);
        if (arms === "reach") M(p.skinDark, 2, -12, 6, 2);
        M(p.shirt, -2, -14, 5, 8); M(p.shirtDark, -2, -7, 5, 1);
        if (arms === "reach") { M(p.shirtDark, 1, -13, 3, 3); M(p.skin, 4, -13, 5, 3); } else if (arms === "strike") { M(p.shirtDark, 1, -13, 4, 3); M(p.skin, 5, -13, 3, 3); } else { M(p.shirtDark, -1 - s, -13, 3, 5); M(p.skin, -1 - s, -8, 3, 2); }
        M(p.skin, -4, -22, 8, 8); M(p.hair, -4, -23, 8, 3); M(p.hair, -4, -20, 3, 4); M(p.eye, 2, -19, 1, 2); M(p.skinDark, 2, -16, 2, 1);
        return;
    }
    const up = dir === "up";
    R(p.pants, -4, -6 - Math.max(0, s), 4, 5); R(p.shoe, -4, -1 - Math.max(0, s), 4, 1);
    R(p.pantsDark, 0, -6 + Math.min(0, s), 4, 5); R(p.shoe, 0, -1 + Math.min(0, s), 4, 1);
    if (arms === "reach" && up) { R(p.skin, -6, -17, 3, 5); R(p.skin, 3, -17, 3, 5); }
    R(p.shirt, -4, -14, 8, 8); R(p.shirtDark, -4, -7, 8, 1);
    if (arms === "reach") { if (!up) { R(p.shirtDark, -6, -14, 3, 3); R(p.shirtDark, 3, -14, 3, 3); R(p.skin, -6, -11, 3, 5); R(p.skin, 3, -11, 3, 5); R(p.skinDark, -6, -7, 3, 1); R(p.skinDark, 3, -7, 3, 1); } } else {
        R(p.shirtDark, -7, -14 + s * 0.5, 3, 5); R(p.skin, -7, -9 + s * 0.5, 3, 2);
        R(p.shirtDark, 4, -14 - s * 0.5 + (arms === "strike" ? -2 : 0), 3, 5); R(p.skin, 4, -9 - s * 0.5 + (arms === "strike" ? -2 : 0), 3, 2);
    }
    R(p.skin, -4, -22, 8, 8); R(p.hair, -4, -23, 8, 3);
    if (up) R(p.hair, -4, -21, 8, 5);
    else { R(p.hair, -4, -20, 1, 2); R(p.hair, 3, -20, 1, 2); R("#fff", -3, -18, 2, 2); R("#fff", 1, -18, 2, 2); R(p.eye, -2, -18, 1, 2); R(p.eye, 1, -18, 1, 2); R(p.skinDark, -1, -15, 2, 1); }
}

export function drawHero(c, x, y, p) {
    const dead = p.dead;
    if (dead) return;
    const hold = p.swing > 0, at = hold ? p.hitAim ?? p.aim : p.aim, ang = Math.atan2(at.y, at.x);
    const look = p.power > 0 ? { ...HERO, shirt: "#ff6a3d", shirtDark: "#d8461d" } : HERO;
    const sword = () => {
        c.save();
        c.translate(Math.round(x + Math.cos(ang) * 5), Math.round(y - 9 + Math.sin(ang) * 4));
        c.rotate(ang + (hold ? (0.5 - p.swing / 0.18) * 2.6 : 0.9));
        rect(c, "#5a3d22", 0, -1, 3, 2); rect(c, "#d9b36a", 3, -3, 1, 5); rect(c, "#dfe7ee", 4, -1, 10, 2); rect(c, "#9fb0bf", 4, 0, 10, 1);
        c.restore();
    };
    if (p.dir === "up") sword();
    person(c, x, y, look, { dir: p.dir, walk: p.walk, moving: p.moving, arms: hold ? "strike" : "swing", flash: p.flash > 0 });
    if (p.dir !== "up") sword();
}

const HELPER_LOOK = {
    knight: { ...HERO, hair: "#b8c2cc", shirt: "#8d9aa8", shirtDark: "#66727f", pants: "#3d4f7a", pantsDark: "#2e3d60" },
    archer: { ...HERO, hair: "#2f6b2e", shirt: "#4f8d3a", shirtDark: "#3a6c2a", pants: "#6b4a2c", pantsDark: "#523820" },
    hero: HERO,
};

/** Knight, archer, and the spot where the hero starts in a built world. */
function helper(c, x, y, e) {
    const moving = Math.hypot(e.vx, e.vy) > 0.2, look = HELPER_LOOK[e.type];
    person(c, x, y, e.flash > 0 ? look : look, { dir: e.dir, walk: e.walk, moving, arms: e.lunge > 0 ? "strike" : "swing", flash: e.flash > 0 });
    if (e.type === "knight") { rect(c, "#d7dde3", x - 4, y - 24, 8, 2); rect(c, "#d7dde3", x + 5, y - 17, 1, 9); rect(c, "#8a5a2c", x + 4, y - 9, 3, 1); }
    if (e.type === "archer") { c.strokeStyle = "#8a5a2c"; c.beginPath(); c.arc(x - 6, y - 11, 5, -1.2, 1.2); c.stroke(); }
}

export function drawZombie(c, x, y, z) {
    const k = z.type === "brute" ? 1.4 : 1;
    const moving = Math.hypot(z.vx, z.vy) > 0.2;
    person(c, x, y, ZOMBIE_LOOK[z.type], { dir: z.dir, walk: z.walk * (z.type === "brute" ? 0.7 : 1), moving, arms: z.type === "runner" && moving ? "swing" : "reach", k, flash: z.flash > 0 });
}

// ── Creatures ─────────────────────────────────────────────────────────

export function bone(c, color, x0, y0, x1, y1, w = 1) {
    c.fillStyle = color;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    // Pixels in one column (or one row) are painted together as a strip: most limbs are long and nearly straight.
    const down = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
    let ax = 0, ay = 0, bx = 0, by = 0;
    for (let i = 0; i <= n + 1; i++) {
        const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
        if (i > 0 && (i > n || (down ? x !== bx : y !== by))) { c.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax) + w, Math.abs(by - ay) + w); ax = x; ay = y; }
        if (i === 0) { ax = x; ay = y; }
        bx = x; by = y;
    }
}

const RAPTOR = [
    "..........oooo..",
    ".........ooeooo.",
    ".........oooowwo",
    "o........oooo...",
    "oo......ooo.....",
    ".oo.ssoooo......",
    "..ooosooooll....",
    "...oooooool.....",
    "....ooooo.......",
];
const RAPTOR_INK = { o: "#c96a2e", s: "#8e4319", e: "#fff36b", w: "#fff7e2", l: "#e8a565" };

const SHAPES = {
    knight: (c, x, y, e) => helper(c, x, y, e),
    archer: (c, x, y, e) => helper(c, x, y, e),
    hero: (c, x, y, e) => helper(c, x, y, e),
    raptor(c, x, y, e, t) {
        const f = e.dir === "left" ? -1 : 1, ink = o => e.flash > 0 ? "#fff" : RAPTOR_INK[o];
        const s = Math.sin(e.walk * 5) * 3, hop = Math.abs(Math.sin(e.walk * 5)) * 1.5;
        bone(c, ink("s"), x - f, y - 6, x - f + s, y - 1, 2);
        bone(c, ink("o"), x + f, y - 6, x + f - s, y - 1, 2);
        RAPTOR.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") rect(c, ink(ch), Math.round(x + f * (i - 7) - (f < 0 ? 1 : 0)), Math.round(y - 14 - hop + j), 1, 1); }));
    },
    strider(c, x, y, e, t) {
        const body = y - 44 + Math.round(Math.sin(t * 2 + e.id) * 2), col = e.flash > 0 ? "#fff" : "#2b2633", hi = e.flash > 0 ? "#fff" : "#4b4358";
        for (const [i, a] of [[0, -12], [1, 11], [2, -5], [3, 5]]) {
            const st = Math.sin(e.walk * 3 + i * 1.6) * 4, lift = e.t > 0 && i === 1 ? 12 : Math.max(0, Math.sin(e.walk * 3 + i * 1.6 + 1)) * 3;
            const kx = x + a * 1.5, ky = body + 12;
            bone(c, col, x + a * 0.4, body + 4, kx, ky, 2); bone(c, hi, kx, ky, x + a + st, y - lift, 2);
        }
        rect(c, col, x - 9, body - 4, 18, 10); rect(c, hi, x - 8, body - 5, 14, 4); rect(c, "#1a1620", x - 6, body + 5, 12, 3);
        for (const [a, b] of [[-5, 0], [-1, 1], [3, 0]]) rect(c, "#ff5640", x + a, body + b, 2, 2);
    },
    slender(c, x, y, e, t) {
        const suit = e.flash > 0 ? "#fff" : "#15141a", j = Math.random() < 0.06 ? 2 : 0;
        for (let i = 0; i < 4; i++) { const a = Math.sin(t * 2.2 + i * 1.7) * 5, f = i % 2 ? 1 : -1; bone(c, suit, x + f * 2, y - 24, x + f * (9 + i * 2), y - 30 + a - i * 2); }
        rect(c, suit, x - 3 + j, y - 13, 2, 13); rect(c, suit, x + 1 + j, y - 13, 2, 13); rect(c, suit, x - 4 + j, y - 27, 8, 15);
        rect(c, "#e9e7e2", x - 1 + j, y - 27, 2, 5); rect(c, "#a11f25", x + j - 0, y - 26, 1, 5);
        bone(c, suit, x - 5 + j, y - 26, x - 7 + j, y - 8, 2); bone(c, suit, x + 4 + j, y - 26, x + 6 + j, y - 8, 2);
        rect(c, "#f1efe9", x - 3 + j, y - 36, 7, 9); rect(c, "#d2cec4", x - 3 + j, y - 29, 7, 2);
    },
    spider(c, x, y, e, t) {
        const col = e.flash > 0 ? "#fff" : "#3a2b2b", lift = e.climb ? 10 : 0, Y = y - lift;
        for (let i = 0; i < 4; i++) for (const f of [-1, 1]) {
            const s = Math.sin(e.walk * 7 + i * 1.5 + f) * 2, kx = x + f * (8 + i), ky = Y - 11 + i;
            bone(c, col, x + f * 3, Y - 5, kx, ky); bone(c, col, kx, ky, x + f * (11 + i * 0.5) + s, Y - 3 + i * 1.5);
        }
        rect(c, col, x - 6, Y - 12, 12, 9); rect(c, e.flash > 0 ? "#fff" : "#5a3f3d", x - 5, Y - 12, 9, 4); rect(c, "#c23b34", x - 1, Y - 11, 3, 4);
        rect(c, col, x - 4, Y - 5, 8, 5); for (const a of [-3, -1, 1, 3]) rect(c, "#ff4d3d", x + a, Y - 3, 1, 1);
    },
    ghost(c, x, y, e, t) {
        const Y = Math.round(y - 6 + Math.sin(t * 3 + e.id) * 2);
        c.globalAlpha = 0.62;
        const col = e.flash > 0 ? "#fff" : "#cfe6ee";
        rect(c, col, x - 5, Y - 16, 10, 15); rect(c, col, x - 4, Y - 18, 8, 2);
        for (let i = 0; i < 4; i++) rect(c, col, x - 5 + i * 3, Y - 1, 2, 2 + Math.round(Math.sin(t * 6 + i) + 1));
        c.globalAlpha = 0.95;
        rect(c, "#1d2b38", x - 3, Y - 13, 2, 3); rect(c, "#1d2b38", x + 1, Y - 13, 2, 3); rect(c, "#1d2b38", x - 1, Y - 8, 2, 3);
        c.globalAlpha = 1;
    },
};
export const CREATURE_TOP = { ...MONSTER_TOP, ...ANIMAL_TOP, knight: 26, archer: 26, hero: 26, raptor: 20, strider: 56, slender: 42, spider: 18, ghost: 28 };

Object.assign(SHAPES, MONSTER_SHAPES, ANIMAL_SHAPES, LEGEND_SHAPES, MUTANT_SHAPES);
export function drawCreature(c, x, y, e, t) { SHAPES[e.type](c, x, y, e, t); }


const unitIcons = new Map();
/** A picture of a creature for the panel, cut to its outline, 80 pixels. */
export function unitIcon(id, kind, type, team) {
    if (!unitIcons.has(id)) {
        const [src, s] = canvas(64, 72);
        const e = { type, kind, team, icon: true, id: 1, dir: "down", walk: 0, vx: 0, vy: 0, z: 0, flash: 0, t: 1.2, phase: "", lunge: 0 };
        if (kind === "zombie") drawZombie(s, 32, 70, e); else drawCreature(s, 32, 70, { ...e, type: type ?? id }, 0);
        const px = s.getImageData(0, 0, 64, 72).data;
        let x0 = 64, y0 = 72, x1 = 0, y1 = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i]) { const p = (i - 3) / 4, x = p % 64, y = Math.floor(p / 64); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(1, Math.min(4, Math.floor(Math.min(76 / w, 76 / h) * 2) / 2));
        const [img, c] = canvas(80, 80);
        c.imageSmoothingEnabled = false;
        c.drawImage(src, x0, y0, w, h, Math.floor((80 - w * k) / 2), Math.floor((80 - h * k) / 2), Math.round(w * k), Math.round(h * k));
        unitIcons.set(id, img);
    }
    const [copy, c] = canvas(80, 80);
    c.drawImage(unitIcons.get(id), 0, 0);
    return copy;
}

/** The eraser tool: a pink rubber with a blue sleeve. */
let eraser = null;
export function eraserIcon() {
    if (!eraser) {
        const [img, c] = canvas(80, 80);
        c.translate(40, 40); c.rotate(-Math.PI / 4); c.translate(-40, -40);
        rect(c, "#1c1512", 10, 26, 60, 30);
        rect(c, "#f08ab4", 12, 28, 26, 26); rect(c, "#ffb8d4", 12, 28, 26, 6); // rubber
        rect(c, "#3f78d8", 38, 28, 30, 26); rect(c, "#7aa7f0", 38, 28, 30, 6); // sleeve
        rect(c, "#eeeae0", 46, 38, 14, 6);
        eraser = img;
    }
    const [copy, c] = canvas(80, 80);
    c.drawImage(eraser, 0, 0);
    return copy;
}

/** The grabbing hand tool: an open glove, Minecraft-blocky. */
let hand = null;
export function handIcon() {
    if (!hand) {
        const [img, c] = canvas(80, 80);
        const out = "#1c1512", skin = "#f2c79a", lit = "#ffe0bd", dark = "#c99366";
        // fingers, then the palm and thumb, each outlined
        for (const [x, top] of [[18, 14], [30, 8], [42, 10], [54, 18]]) { rect(c, out, x - 2, top - 2, 12, 46 - top); rect(c, skin, x, top, 8, 44 - top); rect(c, lit, x, top, 3, 44 - top); }
        rect(c, out, 14, 38, 52, 34); rect(c, skin, 16, 40, 48, 30); rect(c, lit, 16, 40, 48, 5);
        rect(c, out, 60, 36, 16, 14); rect(c, skin, 62, 38, 12, 10);
        rect(c, dark, 16, 64, 48, 6); rect(c, "#3f78d8", 18, 70, 44, 8); // shadow and a blue cuff
        hand = img;
    }
    const [copy, c] = canvas(80, 80);
    c.drawImage(hand, 0, 0);
    return copy;
}

// ── Pickups and interface icons ───────────────────────────────────────

const ICONS = {
    cake: ["...o...", "..ooo..", ".ooooo.", "ooooooo", "owwwwwo", "ooooooo", "ooooooo"],
    heart: [".oo.oo.", "owooooo", "ooooooo", "ooooooo", ".ooooo.", "..ooo..", "...o..."],
    apple: ["....g..", "...g...", ".oowoo.", "oowoooo", "ooooooo", "ooooooo", ".ooooo."],
    shield: ["ooooooo", "owwoooo", "owooooo", "ooooooo", ".ooooo.", ".ooooo.", "...o..."],
};
const ICON_INK = { heart: "#e8413a", apple: "#f5b82e", shield: "#58b7e8" };

export function drawIcon(c, name, x, y, k = 1, color = ICON_INK[name]) {
    ICONS[name].forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch !== ".") rect(c, ch === "w" ? "#fff" : ch === "g" ? "#4d8f3c" : color, x + i * k, y + j * k, k, k);
    }));
}

// ── Treasures ─────────────────────────────────────────────────────────

/**
 * A treasure, 14 pixels wide, its bottom middle at (x, y). Gems are cut
 * shapes with a bright facet, coins and the pearl are round, the crown has
 * points, the star has five. A white sparkle twinkles on each.
 */
export function drawTreasure(c, type, x, y, t = 0) {
    const [hi, light, mid, dark] = TREASURE[type]?.colors ?? TREASURE.diamond.colors;
    const R = (col, X, Y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x + X), Math.round(y + Y), w, h); };
    if (type === "gold" || type === "silver") { // a coin, turning
        const w = Math.max(2, Math.round(12 * Math.abs(Math.cos(t * 2.4))));
        R(dark, -w / 2, -13, w, 12); R(mid, -w / 2 + 1, -12, Math.max(1, w - 2), 10); R(light, -w / 2 + 1, -12, Math.max(1, w / 2 - 1), 4);
        if (w > 6) { R(dark, -1, -10, 2, 6); R(hi, -3, -11, 1, 1); }
    } else if (type === "pearl" || type === "egg") {
        const tall = type === "egg" ? 2 : 0;
        R(dark, -5, -11 - tall, 10, 10 + tall); R(mid, -6, -9 - tall, 12, 6 + tall); R(dark, -4, -12 - tall, 8, 1);
        R(light, -4, -10 - tall, 8, 8 + tall); R(hi, -3, -9 - tall, 3, 3);
    } else if (type === "crown") {
        R(dark, -7, -6, 14, 5); R(mid, -6, -5, 12, 3);
        for (const px of [-7, -1, 5]) { R(dark, px, -11, 3, 6); R(light, px + 1, -10, 1, 5); }
        R("#d81e3c", -1, -5, 2, 2); R("#4cc3f0", -5, -5, 2, 2); R("#5fe38a", 3, -5, 2, 2);
    } else if (type === "star") {
        const pts = [];
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3 : 7; pts.push([Math.cos(a) * r, Math.sin(a) * r - 7]); }
        c.fillStyle = dark; c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo : c.moveTo).call(c, x + px * 1.1, y + py * 1.1 - 0.5)); c.fill();
        c.fillStyle = mid; c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo : c.moveTo).call(c, x + px, y + py)); c.fill();
        R(light, -1, -9, 2, 3); R(hi, -1, -9, 1, 1);
    } else if (type === "amethyst" || type === "rainbow") { // a cluster of crystal spikes
        const cols = type === "rainbow" ? [hi, light, mid, dark] : [mid, light, mid, dark];
        for (const [i, [px, h]] of [[-5, 7], [-1, 12], [3, 9]].entries()) {
            R(TREASURE.amethyst.colors[3], px - 1, -h, 4, h); R(cols[i % 4], px, -h + 1, 2, h - 1); R(i === 1 ? "#ffffff" : cols[(i + 1) % 4], px, -h + 1, 1, Math.max(1, h - 4));
        }
        R(TREASURE.amethyst.colors[3], -6, -2, 12, 2);
    } else { // a cut gem: diamond, ruby, emerald, sapphire
        R(dark, -6, -11, 12, 4); R(dark, -5, -7, 10, 2); R(dark, -3, -5, 6, 2); R(dark, -1, -3, 2, 2);
        R(light, -5, -10, 10, 2); R(mid, -4, -8, 8, 2); R(mid, -2, -6, 4, 2); R(light, -5, -10, 3, 1); R(hi, -2, -10, 2, 2);
    }
    if (Math.sin(t * 3 + x) > 0.6) { R("#ffffff", 3, -14, 1, 3); R("#ffffff", 2, -13, 3, 1); } // twinkle
}

const treasureIcons = new Map();
/** A treasure picture, 32 pixels, for the collection and flying out of the hole. */
export function treasureIcon(type) {
    if (!treasureIcons.has(type)) {
        const [img, c] = canvas(16, 16);
        drawTreasure(c, type, 8, 15, 0);
        treasureIcons.set(type, img);
    }
    return treasureIcons.get(type);
}
