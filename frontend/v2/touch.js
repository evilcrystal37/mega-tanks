/**
 * touch.js — playing on an iPhone (held sideways) or an iPad.
 *
 * The device is found on its own: a screen whose main pointer is a finger is
 * a phone when its short side is under 600 points, else a tablet; anything
 * else (a computer, also one with a touch screen) stays "desktop", and nothing
 * changes there. The Screen setting "Device" can pick one by hand.
 *
 * In a game a touch device gets a stick at the bottom left to walk, buttons at
 * the bottom right to swing the sword, shoot the bow and ride, and a menu
 * button at the top right. The rest (tapping and dragging monsters, blocks and
 * coins, dragging the ground to look round) is in main.js. The full screen
 * button is on the title screen and in a game.
 */

/** "phone", "tablet" or "desktop", from what the screen and its pointer are. */
export function detectDevice() {
    const finger = (navigator.maxTouchPoints ?? 0) > 0 && matchMedia("(pointer: coarse)").matches;
    if (!finger) return "desktop";
    return Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
}

/** The device to lay the game out for: the setting, or found on its own when it is "auto". */
export const deviceFor = setting => (!setting || setting === "auto" ? detectDevice() : setting);

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/**
 * The touch controls, put into `stage`. Returns what the game reads every
 * frame: `dir` (the stick, each of x and y -1, 0 or 1), `keys` (held buttons,
 * as key codes: Space for the sword, KeyF for the bow) and `show(state)`.
 */
export function setupTouch(stage, { ride, menu, unlock }) {
    const keys = new Set(), dir = { x: 0, y: 0 };
    const knob = el("div", { id: "knob" });
    const stick = el("div", { id: "stick", role: "presentation" }, knob);
    const btn = (id, label, text) => el("button", { id, type: "button", className: "touch-btn", ariaLabel: label, textContent: text });
    const sword = btn("t-sword", "Swing the sword", "⚔\uFE0E"), bow = btn("t-bow", "Shoot the bow", "➶\uFE0E"), rideBtn = btn("t-ride", "Ride", "RIDE");
    const menuBtn = btn("t-menu", "Menu", "☰\uFE0E");
    const acts = el("div", { id: "t-acts" }, rideBtn, bow, sword);
    const root = el("div", { id: "touch" }, stick, acts, menuBtn);
    stage.append(root);

    // A finger on a control belongs to it alone: the page's own handlers never see it.
    const own = (node, down, move, up) => {
        node.addEventListener("pointerdown", ev => { ev.preventDefault(); ev.stopPropagation(); unlock(); node.setPointerCapture?.(ev.pointerId); down(ev); });
        node.addEventListener("pointermove", ev => { ev.stopPropagation(); move?.(ev); });
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) node.addEventListener(type, ev => { ev.stopPropagation(); up?.(ev); });
        node.addEventListener("contextmenu", ev => ev.preventDefault());
    };

    // The stick: 8 ways, like the arrow keys.
    let finger = null;
    const steer = ev => {
        const r = stick.getBoundingClientRect(), R = r.width / 2;
        let dx = ev.clientX - (r.left + R), dy = ev.clientY - (r.top + R);
        const len = Math.hypot(dx, dy), max = R * 0.6;
        if (len > max) { dx *= max / len; dy *= max / len; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        if (len < R * 0.22) { dir.x = dir.y = 0; return; }
        const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        dir.x = Math.round(Math.cos(a * Math.PI / 4)); dir.y = Math.round(Math.sin(a * Math.PI / 4));
    };
    const center = () => { finger = null; dir.x = dir.y = 0; knob.style.transform = ""; stick.classList.remove("on"); };
    own(stick, ev => { finger = ev.pointerId; stick.classList.add("on"); steer(ev); }, ev => { if (ev.pointerId === finger) steer(ev); }, ev => { if (ev.pointerId === finger) center(); });

    // Held buttons act as held keys.
    const hold = (node, code) => own(node, () => { keys.add(code); node.classList.add("on"); }, null, () => { keys.delete(code); node.classList.remove("on"); });
    hold(sword, "Space"); hold(bow, "KeyF");
    own(rideBtn, () => ride(), null, null);
    own(menuBtn, () => {}, null, null);
    menuBtn.addEventListener("click", () => menu()); // when the tap ends: on the press, the rest of the tap would land on the title's full screen button

    return {
        dir, keys,
        /** Called every frame: shows the ride button when there is something to ride (or you are riding). */
        show({ playing, canRide, riding }) {
            if (!playing && (finger !== null || keys.size)) { center(); keys.clear(); sword.classList.remove("on"); bow.classList.remove("on"); }
            rideBtn.classList.toggle("on", canRide || riding);
            rideBtn.textContent = riding ? "OUT" : "RIDE";
        },
        release() { center(); keys.clear(); },
    };
}

const CORNERS = "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", INWARD = "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5";

/**
 * The full screen button. Where the browser can fill the screen (iPad,
 * Android) a tap goes in and out of it. Safari on an iPhone may not let a game
 * do that: there a tap shows how to put the game on the Home Screen, which
 * opens it full screen. Opened from the Home Screen it already is, so there is
 * no button. `onHelp(open)` hears when the words open and close.
 */
export function setupFullscreen(stage, { unlock, onHelp }) {
    if (navigator.standalone === true || matchMedia("(display-mode: standalone)").matches) return;
    const page = document.documentElement, now = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
    const btn = el("button", { id: "t-full", type: "button", className: "touch-btn" });
    const help = el("div", { id: "full-help", role: "dialog", ariaLabel: "Full screen" },
        el("b", { textContent: "Full screen" }),
        el("p", { textContent: "1. Tap Share in Safari" }), el("p", { textContent: "2. Tap Add to Home Screen" }), el("p", { textContent: "3. Open the game from its new icon" }),
        el("button", { type: "button", className: "go", textContent: "OK" }));
    const showHelp = open => { help.classList.toggle("on", open); onHelp(open); };
    const label = () => {
        btn.ariaLabel = now() ? "Leave full screen" : "Full screen";
        btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${now() ? INWARD : CORNERS}"/></svg>`;
    };
    // On the click, not the press: a browser lets only a finished tap change the screen.
    btn.addEventListener("click", async () => {
        unlock();
        btn.blur();
        const enter = page.requestFullscreen ?? page.webkitRequestFullscreen;
        try {
            if (now()) { await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document); return; }
            if (!enter || !(document.fullscreenEnabled ?? document.webkitFullscreenEnabled)) { showHelp(true); return; }
            await enter.call(page);
        } catch { showHelp(true); return; }
        screen.orientation?.lock?.("landscape").catch(() => {}); // Android keeps it sideways; others say no
    });
    help.querySelector("button").addEventListener("click", () => showHelp(false));
    for (const type of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(type, label);
    label();
    document.body.classList.add("has-full");
    stage.append(btn);
    document.body.append(help);
}
