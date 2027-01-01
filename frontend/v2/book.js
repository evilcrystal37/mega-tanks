/**
 * book.js — the Monster Book.
 *
 * A book icon sits at the top left in a game. Drag a mixed monster or a legend
 * onto it with the hand and it is kept in the book: the book opens big, the
 * monster appears on a new page, its name is written below it and said out
 * loud, and the book closes again. The monster itself stays in the game.
 *
 * Click the icon to look through the book: the arrow keys (or the arrow
 * buttons) turn the pages, the speaker says the monster's name, and the bin
 * takes a page out after a big "Remove?" yes or no. The game waits while the
 * book is open. On its page each monster moves as if alive, as big as the page
 * allows without changing its shape.
 *
 * The right page also shows a mixed monster's potion recipe (potions.js): its
 * ingredients in order. A click says an ingredient's name; one that is itself
 * a monster of the book opens that monster's page.
 */
import { blockIcon, drawCreature, monsterPicture, unitIcon } from "./art.js";
import { MAX_PAGES, addPage, canSave, cleanPages, neededBy, pageOf } from "./bookPages.js";
import { ingredientInfo, isSuper, monsterKey, withRecipes } from "./potions.js";

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** The book icon: a small red book with a monster's eye on the cover. */
function bookIcon() {
    const cv = el("canvas", { width: 20, height: 20 }), c = cv.getContext("2d");
    const r = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    r("#5a1c14", 3, 2, 14, 16);   // back cover
    r("#f3e6c4", 4, 3, 13, 14);   // pages
    r("#c9b48a", 4, 15, 13, 1);
    r("#a8321f", 3, 2, 12, 15);   // front cover
    r("#7a2216", 3, 2, 2, 15);    // spine
    r("#ffd23d", 6, 4, 8, 1); r("#ffd23d", 6, 14, 8, 1);
    r("#ffffff", 7, 7, 6, 5); r("#3fbf3a", 9, 8, 3, 3); r("#111111", 10, 9, 1, 1); // an eye
    return cv;
}

// Where a monster's feet go on the big drawing sheet used to measure it.
const SHEET_W = 1400, SHEET_H = 1100, FEET_X = 700, FEET_Y = 1000;

/** A pretend creature for a page, for the game's own drawing code. */
function actorOf(page) {
    const base = { kind: "creature", type: page.type, team: page.team, dir: "right", walk: 0, vx: 0, vy: 0, z: 0, flash: 0, born: 0 };
    return page.type === "legend" ? { ...base, legend: page.legend } : { ...base, look: page.look, parts: page.parts ?? [], size: page.size, rare: isSuper(page) };
}

/** The box (in drawing pixels, around its feet) that a monster fills while it moves, so it can be fitted to the page. */
function measure(page) {
    const sheet = el("canvas", { width: SHEET_W, height: SHEET_H }), c = sheet.getContext("2d", { willReadFrequently: true });
    const e = actorOf(page);
    for (const [walk, dir, t] of [[0, "right", 0], [0.13, "right", 0.4], [0.26, "left", 0.8], [0.39, "left", 1.2], [0.52, "right", 1.6]]) {
        Object.assign(e, { walk, dir, vx: 0.5 });
        try { drawCreature(c, FEET_X, FEET_Y, e, t); } catch { /* a broken page draws nothing */ }
        c.globalAlpha = 1;
    }
    const d = c.getImageData(0, 0, SHEET_W, SHEET_H).data;
    let x0 = SHEET_W, y0 = SHEET_H, x1 = -1, y1 = -1;
    for (let y = 0; y < SHEET_H; y++) for (let x = 0; x < SHEET_W; x++) {
        if (d[(y * SHEET_W + x) * 4 + 3] < 24) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return { x: FEET_X - 10, y: FEET_Y - 20, w: 20, h: 22 };
    const pad = 3;
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 1 + pad * 2, h: y1 - y0 + 1 + pad * 2 };
}

export class MonsterBook {
    /**
     * `speak(text)` says something; `banner(text, tone)` shows a message;
     * `ding()` plays the "saved" sound; `onOpen(open)` is told when the book
     * opens and closes (the game waits while it is open); `store` keeps the pages.
     */
    constructor({ stage, slot, speak, banner, ding, onOpen, store }) {
        Object.assign(this, { speak, banner, ding, onOpen, store });
        this.pages = cleanPages(store.book());
        this.retired = cleanPages(store.retired()); // taken out of the book, but seen: their potions still work
        this.giveRecipes(); // those from before potions get one too
        addEventListener("resize", () => { if (this.isOpen) this.fit(); });
        this.index = store.bookAt() ?? this.pages.length - 1; // the page it was left on
        this.isOpen = false;

        this.btn = el("button", { id: "book-btn", type: "button", title: "Monster Book: drag a mixed monster here to keep it, click to look", ariaLabel: "Monster Book" }, bookIcon(), el("span", { className: "count" }));
        this.btn.onclick = () => (this.isOpen ? this.close() : this.open());
        slot.append(this.btn);

        this.canvas = el("canvas", { className: "monster" });
        this.nameEl = el("div", { className: "name" });
        this.sayBtn = el("button", { type: "button", className: "say", title: "Hear its name", ariaLabel: "Hear its name", textContent: "🔊" });
        this.sayBtn.onclick = () => this.sayName();
        this.infoEl = el("div", { className: "info" });
        this.numEl = el("div", { className: "num" });
        this.prevBtn = el("button", { type: "button", className: "turn prev", ariaLabel: "Page before", textContent: "◀" });
        this.nextBtn = el("button", { type: "button", className: "turn next", ariaLabel: "Next page", textContent: "▶" });
        this.prevBtn.onclick = () => this.turn(-1);
        this.nextBtn.onclick = () => this.turn(1);
        this.binBtn = el("button", { type: "button", className: "bin", title: "Take this monster out of the book", ariaLabel: "Remove page", textContent: "🗑" });
        this.binBtn.onclick = () => this.askRemove();
        this.ask = el("div", { className: "ask" }, el("p", { textContent: "Remove?" }),
            el("div", {}, el("button", { type: "button", className: "yes", ariaLabel: "Yes, remove it", textContent: "✔", onclick: () => this.remove() }),
                el("button", { type: "button", className: "no", ariaLabel: "No, keep it", textContent: "✖", onclick: () => this.ask.classList.remove("on") })));
        this.stageEl = el("div", { className: "stagebox" }, this.canvas);
        this.empty = el("div", { className: "empty", textContent: "Drag a mixed monster here to keep it!" });
        this.left = el("div", { className: "page left" }, this.stageEl, el("div", { className: "label" }, this.nameEl, this.sayBtn));
        this.right = el("div", { className: "page right" }, this.infoEl, el("div", { className: "foot" }, this.prevBtn, this.numEl, this.nextBtn), this.binBtn, this.ask);
        this.bookEl = el("div", { className: "book" }, this.left, this.right, this.empty);
        this.root = el("div", { id: "book", ariaHidden: "true" }, this.bookEl);
        this.root.addEventListener("pointerdown", ev => { if (ev.target === this.root) this.close(); });
        this.bookEl.addEventListener("pointerdown", () => { this.stay = true; }); // touched: it no longer closes by itself
        stage.append(this.root);
        this.sparkles = el("div", { className: "sparkles" });
        this.left.append(this.sparkles);
        this.updateCount();
    }

    updateCount() { this.btn.querySelector(".count").textContent = this.pages.length ? String(this.pages.length) : ""; }

    /** Light the icon up while something that can be kept is held over it. */
    hover(on) { this.btn.classList.toggle("over", !!on); }
    /** Is (clientX, clientY) on the icon? */
    over(x, y) { const r = this.btn.getBoundingClientRect(); return r.width > 0 && x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6; }

    canSave(e) { return canSave(e); }

    /** The monsters a potion can bring back: all that were ever kept in this book. */
    brews() { return [...this.pages, ...this.retired].filter(p => p.recipe); }

    giveRecipes() {
        const pages = withRecipes(this.pages, this.retired), retired = withRecipes(this.retired, pages);
        if (pages !== this.pages) { this.pages = pages; this.store.saveBook(pages); }
        if (retired !== this.retired) { this.retired = retired; this.store.saveRetired(retired); }
    }

    /** Keep this monster: a new page, shown with its arrival; the same monster again just opens its page. */
    add(e) {
        this.hover(false);
        if (!canSave(e)) return false;
        const page = pageOf(e), old = page.type === "mutant" && this.retired.find(p => monsterKey(p) === monsterKey(page));
        const r = addPage(this.pages, old || page); // one that was in the book before keeps its recipe
        if (r.full) { this.banner("The book is full!", "bad"); return false; }
        this.pages = r.pages;
        if (r.added) {
            this.store.saveBook(this.pages);
            if (old) { this.retired = this.retired.filter(p => p !== old); this.store.saveRetired(this.retired); }
            this.giveRecipes();
        }
        else this.banner("Already in your book!");
        this.updateCount();
        this.open(r.index, { arrive: r.added });
        return r.added;
    }

    /** Opens on the page it was left on, unless told another. */
    open(index = this.index, { arrive = false } = {}) {
        this.index = Math.max(0, Math.min(this.pages.length - 1, index));
        if (!this.isOpen) {
            this.isOpen = true;
            this.onOpen(true);
            this.root.classList.add("on");
            this.root.style.pointerEvents = "";
            this.root.setAttribute("aria-hidden", "false");
            this.grow(true);
            this.loop();
        }
        this.stay = !arrive;
        this.ask.classList.remove("on");
        this.show({ arrive });
        clearTimeout(this.autoClose);
        if (arrive) this.autoClose = setTimeout(() => { if (!this.stay) this.close(); }, 2900);
    }

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.store.saveBookAt(this.index);
        clearTimeout(this.autoClose);
        clearInterval(this.typing);
        cancelAnimationFrame(this.raf);
        this.ask.classList.remove("on");
        this.root.style.pointerEvents = "none"; // while it shrinks away, the game takes the mouse again
        const done = () => { this.root.classList.remove("on"); this.root.setAttribute("aria-hidden", "true"); };
        const a = this.grow(false);
        if (a) a.onfinish = done; else done();
        this.btn.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 420, delay: 250 });
        this.onOpen(false);
    }

    /** The book flies out of the icon (or back into it). */
    grow(out) {
        this.bookEl.getAnimations?.().forEach(a => a.cancel()); // a closing one would keep it small
        if (!this.bookEl.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
        const i = this.btn.getBoundingClientRect(), b = this.bookEl.getBoundingClientRect();
        if (!b.width) return null;
        const dx = i.left + i.width / 2 - (b.left + b.width / 2), dy = i.top + i.height / 2 - (b.top + b.height / 2), k = Math.max(0.05, i.width / b.width);
        const small = { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0.4 }, big = { transform: "none", opacity: 1 };
        return this.bookEl.animate(out ? [small, big] : [big, small], { duration: 340, easing: out ? "cubic-bezier(.16,1,.3,1)" : "ease-in", fill: out ? "none" : "forwards" });
    }

    turn(by) {
        if (!this.pages.length) return;
        const next = Math.max(0, Math.min(this.pages.length - 1, this.index + by));
        if (next === this.index) return;
        this.index = next;
        this.stay = true;
        this.ask.classList.remove("on");
        this.show({ flip: by });
    }

    sayName() { const p = this.pages[this.index]; if (p) this.speak(p.name.replace(/^Evil /, "Evil, ")); }

    askRemove() { if (this.pages.length) { this.stay = true; this.ask.classList.add("on"); } }

    remove() {
        this.ask.classList.remove("on");
        if (!this.pages.length) return;
        const need = neededBy(this.pages, this.index), gone = this.pages[this.index];
        if (need) { this.banner(`Keep it! The potion for ${need} needs it.`, "bad"); return; }
        if (gone.recipe) { this.retired = [...this.retired, gone].slice(-MAX_PAGES); this.store.saveRetired(this.retired); }
        this.pages = this.pages.filter((_, i) => i !== this.index);
        this.store.saveBook(this.pages);
        this.index = Math.min(this.index, this.pages.length - 1);
        this.updateCount();
        this.show({ flip: 1 });
    }

    /** Fill the two pages for the page at `this.index`. */
    show({ arrive = false, flip = 0 } = {}) {
        clearInterval(this.typing);
        const page = this.pages[this.index];
        this.bookEl.classList.toggle("blank", !page);
        if (!page) { this.page = null; return; }
        this.page = page;
        this.actor = actorOf(page);
        this.box = measure(page);
        this.fit();
        this.infoEl.replaceChildren(
            el("div", { className: `team ${page.team}`, textContent: page.team === "bad" ? "Evil" : "Friend" }),
            el("div", { className: "kind", textContent: page.type === "legend" ? "★ Legend ★" : isSuper(page) ? "★ Super legendary ★" : "Mixed monster" }),
            page.weapon ? el("div", { className: "weapon", textContent: page.weapon }) : "",
            page.recipe ? this.recipe(page) : "",
        );
        this.numEl.textContent = `${this.index + 1} / ${this.pages.length}`;
        this.prevBtn.disabled = this.index === 0;
        this.nextBtn.disabled = this.index === this.pages.length - 1;
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (flip && !reduce) this.bookEl.animate?.([{ transform: `perspective(900px) rotateY(${flip > 0 ? -14 : 14}deg)`, opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "ease-out" });
        if (!arrive) { this.nameEl.textContent = page.name; this.canvas.style.opacity = 1; return; }
        // A new page: the monster appears in a puff of sparkles, then its name is written out and said.
        this.nameEl.textContent = "";
        this.canvas.style.opacity = 0;
        setTimeout(() => {
            if (this.page !== page) return;
            this.canvas.style.opacity = 1;
            if (!reduce) this.canvas.animate?.([{ transform: "scale(.2)", opacity: 0, filter: "brightness(3)" }, { transform: "scale(1.08)", opacity: 1, filter: "brightness(1.6)", offset: 0.7 }, { transform: "scale(1)", filter: "none" }], { duration: 650, easing: "ease-out" });
            this.burst();
            this.ding();
            let n = 0;
            this.typing = setInterval(() => { this.nameEl.textContent = page.name.slice(0, ++n); if (n >= page.name.length) clearInterval(this.typing); }, 45);
            this.sayName();
        }, 380);
    }

    /** The potion recipe: a picture and a name for each ingredient, in order. */
    recipe(page) {
        const steps = page.recipe.map(key => {
            const at = key.startsWith("m:") ? this.pages.findIndex(p => p.type === "mutant" && monsterKey(p) === key) : -1;
            const d = at >= 0 ? this.pages[at] : key.startsWith("m:") ? { name: key.slice(2).split("~")[0] } : ingredientInfo(key);
            const pic = el("canvas", { width: 64, height: 64 }), c = pic.getContext("2d");
            const art = at >= 0 ? monsterPicture(d) : d.kind === "block" ? blockIcon(d.type) : d.kind ? unitIcon(key, d.kind, d.type, d.team) : null;
            c.imageSmoothingEnabled = at >= 0;
            if (art) c.drawImage(art, 0, 0, 64, 64);
            const b = el("button", { type: "button", className: at >= 0 ? "step monster" : "step", title: d.name }, pic, el("span", { textContent: d.name }));
            b.dataset.key = key;
            b.onclick = () => { this.speak(d.name); if (at >= 0) this.turn(at - this.index); };
            return el("li", {}, b);
        });
        return el("div", { className: "recipe" }, el("h3", { textContent: "Potion recipe" }), el("ol", {}, ...steps));
    }

    /** As big as the page allows, the same shape. */
    fit() {
        if (!this.box) return;
        const w = this.stageEl.clientWidth || 200, h = this.stageEl.clientHeight || 200;
        const k = Math.min(w / this.box.w, h / this.box.h), dpr = Math.min(3, window.devicePixelRatio || 1);
        const cw = Math.floor(this.box.w * k), ch = Math.floor(this.box.h * k);
        // The monster is drawn at the page's own size, every screen pixel, not a small picture blown up: its smooth shapes stay sharp.
        this.canvas.width = Math.max(1, Math.round(cw * dpr)); this.canvas.height = Math.max(1, Math.round(ch * dpr));
        this.canvas.style.width = `${cw}px`;
        this.canvas.style.height = `${ch}px`;
        this.k = this.canvas.width / this.box.w;
    }

    /** Stars that fly out from the monster as it arrives. */
    burst() {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        for (let i = 0; i < 14; i++) {
            const s = el("i", { textContent: i % 3 ? "✦" : "★" }), a = i / 14 * Math.PI * 2, d = 70 + (i % 4) * 22;
            s.style.color = ["#ffd23d", "#ffffff", "#9fe8ff", "#ff8ad8"][i % 4];
            this.sparkles.append(s);
            s.animate([{ transform: "translate(-50%, -50%) scale(.4)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + (i % 3) * 150, easing: "ease-out" }).onfinish = () => s.remove();
        }
    }

    /** The monster moves on its page while the book is open: it walks on the spot, turns now and then, and breathes. */
    loop() {
        let last = performance.now(), t = 0, turnT = 0;
        const step = now => {
            if (!this.isOpen) return;
            const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt; turnT += dt;
            if (this.page && this.k) {
                const e = this.actor, c = this.canvas.getContext("2d"), s = this.k;
                if (turnT > 3.2) { turnT = 0; e.dir = e.dir === "right" ? "left" : "right"; }
                e.vx = Math.sin(t * 0.7) > -0.4 ? 0.5 : 0; // mostly walking, sometimes standing still
                e.walk += dt * (e.vx ? 1 : 0);
                const breathe = 1 + Math.sin(t * 2.4) * 0.02;
                c.setTransform(1, 0, 0, 1, 0, 0);
                c.clearRect(0, 0, this.canvas.width, this.canvas.height);
                c.setTransform(s, 0, 0, s * breathe, -this.box.x * s, (-this.box.y + FEET_Y * (1 - breathe)) * s);
                try { drawCreature(c, FEET_X, FEET_Y, e, t); } catch { /* nothing to draw */ }
                c.globalAlpha = 1;
            }
            this.raf = requestAnimationFrame(step);
        };
        this.raf = requestAnimationFrame(step);
    }

    /** A key while the book is open: true if the book used it. */
    key(code) {
        if (!this.isOpen) return false;
        if (code === "ArrowRight" || code === "KeyD") this.turn(1);
        else if (code === "ArrowLeft" || code === "KeyA") this.turn(-1);
        else if (code === "Escape") { if (this.ask.classList.contains("on")) this.ask.classList.remove("on"); else this.close(); }
        else if (code === "Space" || code === "Enter") this.sayName();
        return true; // everything else waits too: the game is paused
    }
}
