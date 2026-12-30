/**
 * cards3d.js — the standing cards of everything that moves in the 3D view.
 *
 * Sending hundreds of little pictures to the graphics card every frame is what
 * made big battles crawl. So all of them share a few big picture sheets: each
 * card has a place (a slot) on a sheet, a sheet is sent once a frame if
 * anything on it was repainted, and all the cards of a sheet are drawn
 * together. A slot keeps its picture until it is painted again.
 */
import * as THREE from "./lib/three.module.js";

const SIZE = 2048, CELL = 32, COLS = SIZE / CELL, MAX_SHEETS = 4;
/** The largest picture a slot can hold, in pixels; bigger ones need a texture of their own. */
export const SLOT_MAX = 320;
const KEEP = 90; // frames an unused slot is kept, in case it is wanted again

export class Cards3D {
    /** `geometry` is the thick card, `material(texture)` makes the material for a sheet, `texture(canvas)` its texture. */
    constructor(scene, geometry, material, texture) {
        Object.assign(this, { scene, geometry, material, texture });
        this.sheets = [];
        this.slots = new Map(); // key -> slot
        this.frame = 0;
        this.shown = [];        // this frame's cards, for the mouse
    }

    sheet() {
        const cv = document.createElement("canvas");
        cv.width = cv.height = SIZE;
        const ctx = cv.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        const tex = this.texture(cv), mat = this.material(tex);
        // Each card shows its own part of the sheet.
        mat.onBeforeCompile = sh => {
            sh.vertexShader = `attribute vec4 cardUv;\n${sh.vertexShader}`.replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = cardUv.xy + uv * cardUv.zw;");
        };
        mat.customProgramCacheKey = () => "cards3d";
        const s = { cv, ctx, tex, mat, taken: new Uint8Array(COLS * COLS), list: [], dirty: true, mesh: null, room: 0 };
        this.grow(s, 256);
        this.sheets.push(s);
        return s;
    }

    grow(s, room) {
        if (s.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); s.mesh.geometry.dispose(); }
        const geo = this.geometry.clone();
        geo.setAttribute("cardUv", new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage));
        s.mesh = new THREE.InstancedMesh(geo, s.mat, room);
        s.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        s.mesh.frustumCulled = false; // only cards in view are put in it
        s.room = room;
        this.scene.add(s.mesh);
    }

    /** The slot for `key`, at least w × h pixels, or null when it does not fit. `fresh` is true until it is painted. */
    slot(key, w, h) {
        let s = this.slots.get(key);
        if (s && (s.w < w || s.h < h)) { this.drop(key, s); s = null; }
        if (!s) {
            const cw = Math.ceil(w / CELL), ch = Math.ceil(h / CELL);
            for (let i = 0; i < MAX_SHEETS && !s; i++) {
                const sheet = this.sheets[i] ?? this.sheet(), at = this.room(sheet, cw, ch);
                if (at) s = { sheet, cx: at[0], cy: at[1], cw, ch, x: at[0] * CELL, y: at[1] * CELL, w: cw * CELL, h: ch * CELL, fresh: true, off: null, painted: -Infinity };
            }
            if (!s) return null;
            this.slots.set(key, s);
        }
        s.used = this.frame;
        return s;
    }

    /** A free place of cw × ch squares on a sheet, marked as taken; or null. */
    room(sheet, cw, ch) {
        const { taken } = sheet;
        for (let y = 0; y + ch <= COLS; y++) next: for (let x = 0; x + cw <= COLS; x++) {
            for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) if (taken[(y + j) * COLS + x + i]) { x += i; continue next; }
            for (let j = 0; j < ch; j++) taken.fill(1, (y + j) * COLS + x, (y + j) * COLS + x + cw);
            return [x, y];
        }
        return null;
    }

    drop(key, s) {
        this.slots.delete(key);
        for (let j = 0; j < s.ch; j++) s.sheet.taken.fill(0, (s.cy + j) * COLS + s.cx, (s.cy + j) * COLS + s.cx + s.cw);
    }

    /** Paint a slot: `draw(ctx)` draws in map pixels with the feet at (fx, fy), which come `pad` pixels above the slot's bottom. */
    paint(s, fx, fy, pad, draw) {
        const { ctx } = s.sheet;
        s.off = [Math.round(s.w / 2 - fx), Math.round(s.h - pad - fy)];
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); // never over a neighbour
        ctx.clearRect(s.x, s.y, s.w, s.h);
        ctx.setTransform(1, 0, 0, 1, s.x + s.off[0], s.y + s.off[1]);
        try { draw(ctx); } finally { ctx.restore(); }
        s.sheet.dirty = true; s.fresh = false; s.painted = this.frame;
    }

    begin() {
        this.frame++;
        this.shown = [];
        for (const s of this.sheets) s.list.length = 0;
    }

    /** Show a slot this frame: `card` is { key, slot, x, y, z, w, h, d } in tiles, x and z its middle, y its bottom edge. */
    show(card) { card.slot.sheet.list.push(card); if (!card.mark) this.shown.push(card); }

    /** Hand this frame's cards to the graphics card. */
    end() {
        for (const s of this.sheets) {
            const n = s.list.length;
            if (n > s.room) this.grow(s, Math.max(n, s.room * 2));
            s.list.sort((a, b) => a.z - b.z); // far ones first, so soft edges show what is behind them
            const m = s.mesh.instanceMatrix.array, uv = s.mesh.geometry.attributes.cardUv.array;
            for (let i = 0; i < n; i++) {
                const c = s.list[i], o = i * 16, q = i * 4, t = c.slot;
                m[o] = c.w; m[o + 5] = c.h; m[o + 10] = c.d; m[o + 12] = c.x; m[o + 13] = c.y; m[o + 14] = c.z; m[o + 15] = 1;
                m[o + 1] = m[o + 2] = m[o + 3] = m[o + 4] = m[o + 6] = m[o + 7] = m[o + 8] = m[o + 9] = m[o + 11] = 0;
                uv[q] = t.x / SIZE; uv[q + 1] = 1 - (t.y + t.h) / SIZE; uv[q + 2] = t.w / SIZE; uv[q + 3] = t.h / SIZE;
            }
            s.mesh.count = n;
            s.mesh.visible = n > 0;
            s.mesh.instanceMatrix.needsUpdate = true;
            s.mesh.geometry.attributes.cardUv.needsUpdate = true;
            if (s.dirty) { s.tex.needsUpdate = true; s.dirty = false; }
        }
        if (this.frame % 30 === 0) for (const [key, s] of this.slots) if (this.frame - s.used > KEEP) this.drop(key, s);
    }
}
