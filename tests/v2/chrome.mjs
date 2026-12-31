/**
 * chrome.mjs — starts the game server and drives an installed Google Chrome
 * through its debugging protocol. Needs no extra packages.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const tmp = join(here, ".tmp");
export const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const haveChrome = existsSync(CHROME);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const ended = child => new Promise(r => child.exitCode !== null || child.signalCode ? r() : child.once("exit", r));

export async function startServer() {
    const port = await new Promise(r => { const s = createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const venv = join(root, ".venv/bin/python");
    const child = spawn(existsSync(venv) ? venv : "python3", ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(port)], { cwd: root, stdio: "ignore" });
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 1800; i++) { // up to 90 seconds: a virus scanner can hold Python up
        if (child.exitCode !== null) throw new Error("the server stopped");
        if (await fetch(url).then(r => r.ok, () => false)) return { url, stop: async () => { child.kill(); await ended(child); } };
        await sleep(50);
    }
    child.kill();
    throw new Error("the server did not start");
}

async function launch() {
    mkdirSync(tmp, { recursive: true });
    const profile = mkdtempSync(join(tmp, "profile-"));
    const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    const endpoint = await new Promise((res, rej) => {
        let text = "";
        child.stderr.on("data", d => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) res(m[0]); });
        child.once("exit", code => rej(new Error(`Chrome stopped while starting (code ${code}): ${text}`)));
    }).catch(e => { rmSync(profile, { recursive: true, force: true }); throw e; });
    return { child, profile, endpoint };
}

/**
 * Open a page. `touch` makes it a touch screen with fingers for pointers, like
 * an iPhone or iPad (`scale` its pixel density).
 */
export async function openPage(url, { width = 1440, height = 900, touch: fingers = false, scale = 1 } = {}) {
    // Chrome itself can fail to start on a busy computer, so try twice.
    const { child, profile, endpoint } = await launch().catch(e => { console.log(e.message); return launch(); });
    const tab = (await (await fetch(`http://${new URL(endpoint).host}/json`)).json()).find(t => t.type === "page");
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let n = 0;
    const waiting = new Map(), errors = [], on = {};
    ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.id) { const [res, rej] = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); return; }
        if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map(a => a.value ?? a.description).join(" "));
        if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ""}`);
        on[m.method]?.(m.params);
    };
    const send = (method, params = {}) => new Promise((a, b) => { waiting.set(++n, [a, b]); ws.send(JSON.stringify({ id: n, method, params })); });
    await Promise.all([send("Runtime.enable"), send("Log.enable"), send("Page.enable"), send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: fingers, screenWidth: width, screenHeight: height })]);
    if (fingers) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const loaded = new Promise(r => { on["Page.loadEventFired"] = r; });
    await send("Page.navigate", { url });
    await loaded;

    const ev = async expression => {
        const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
            .catch(e => { throw new Error(`${e.message}, in the page expression: ${expression.slice(0, 160)}`); });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
    };
    const VK = { Space: 32, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
    const key = (type, code) => send("Input.dispatchKeyEvent", { type, code, key: code === "Space" ? " " : code.replace("Key", "").toLowerCase(), windowsVirtualKeyCode: VK[code] ?? code.charCodeAt(3) });
    const mouse = (type, [x, y], button = "none", buttons = 0) => send("Input.dispatchMouseEvent", { type, x, y, button, buttons, clickCount: type === "mouseMoved" ? 0 : 1 });
    /** Fingers: `points` is a list of [x, y] (one per finger); "touchEnd" lifts them all. */
    const touch = (type, points = []) => send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    return {
        send, ev, errors, mouse, touch,
        /** A finger taps an element given as a page expression. */
        tap: async expression => {
            const at = await ev(`(() => { const e = ${expression}; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
            await touch("touchStart", [at]); await touch("touchEnd");
        },
        until: async (expression, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${expression})`)) return; await sleep(30); } throw new Error(`timeout: ${expression}`); },
        down: code => key("keyDown", code), up: code => key("keyUp", code),
        press: async code => { await key("keyDown", code); await key("keyUp", code); },
        /** Click an element given as a page expression. */
        click: async expression => {
            const at = await ev(`(() => { const e = ${expression}; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
            await mouse("mouseMoved", at); await mouse("mousePressed", at, "left", 1); await mouse("mouseReleased", at, "left", 0);
        },
        /** Saved to tests/v2/.tmp/shots when SHOTS=1. */
        shot: async name => {
            if (!process.env.SHOTS) return;
            mkdirSync(join(tmp, "shots"), { recursive: true });
            writeFileSync(join(tmp, "shots", `${name}.png`), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
        },
        close: async () => { send("Browser.close").catch(() => {}); await ended(child); ws.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); },
    };
}

export const button = text => `[...document.querySelectorAll("button")].find(b => b.textContent === ${JSON.stringify(text)} && b.offsetParent)`;
/** Screen position of the middle of a cell near the player. */
export const near = (dx, dy) => `(() => { const r = v2.renderer, b = r.el.getBoundingClientRect(), p = v2.game.player; return [b.left + ((Math.floor(p.x) + ${dx} + .5) * 16 - r.ox) * r.scale, b.top + ((Math.floor(p.y) + ${dy} + .5) * 16 - r.oy) * r.scale]; })()`;
export const blockNear = (dx, dy) => `v2.game.world.get(Math.floor(v2.game.player.x) + ${dx}, Math.floor(v2.game.player.y) + ${dy})`;
