/** settingsScreen.js — builds the settings screen from the list in settings.js. */
import { BLOCKS, GROUPS, PALETTE } from "./blocks.js";
import { blockIcon } from "./art.js";
import { PRESETS, SECTIONS, applyPreset, cleanValue, matchPreset } from "./settings.js";

function el(tag, props = {}, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
}

let openTab = SECTIONS[0].id; // remembered while the page is open

const show = (item, v) => item.unit === "×" ? `${Math.round(v * 100)}%` : `${v}${item.unit}`;

/** `changed()` runs after every change; `back()` leaves the screen. */
export function settingsScreen(settings, changed, back) {
    const presets = el("div", { className: "presets" }), tabs = el("div", { className: "tabs", role: "tablist" }), page = el("div", { className: "setting-list" });

    const markPreset = () => {
        const now = matchPreset(settings);
        for (const b of presets.children) b.setAttribute("aria-pressed", String(b.dataset.preset === now));
    };
    const touched = () => { markPreset(); changed(); };

    for (const [id, p] of Object.entries(PRESETS)) {
        const b = el("button", { type: "button", textContent: p.name, onclick: () => { applyPreset(settings, id); touched(); fill(); } });
        b.dataset.preset = id;
        presets.append(b);
    }

    function control(item) {
        if (item.type === "toggle") {
            const b = el("button", { type: "button", className: "switch", id: `set-${item.key}` });
            const draw = () => { b.setAttribute("aria-checked", String(settings[item.key])); b.textContent = settings[item.key] ? "On" : "Off"; };
            b.setAttribute("role", "switch");
            b.setAttribute("aria-label", item.label);
            b.onclick = () => { settings[item.key] = !settings[item.key]; draw(); touched(); };
            draw();
            return b;
        }
        if (item.type === "ticks") {
            const box = el("div", { className: "ticks", id: `set-${item.key}` });
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", item.label);
            const draw = () => { for (const b of box.children) b.setAttribute("aria-checked", String(settings[item.key].includes(Number(b.dataset.value)))); };
            for (const [v, label, example] of item.options) {
                const b = el("button", { type: "button", onclick: () => {
                    const was = settings[item.key], now = was.includes(v) ? was.filter(o => o !== v) : [...was, v];
                    if (!now.length) return; // the last one stays ticked
                    settings[item.key] = cleanValue(item.key, now);
                    draw(); touched();
                } }, el("span", { textContent: label }), el("small", { textContent: example }));
                b.setAttribute("role", "checkbox");
                b.dataset.value = v;
                box.append(b);
            }
            draw();
            return box;
        }
        if (item.type === "choice") {
            const box = el("div", { className: "choice" });
            for (const [v, label] of item.options) {
                const b = el("button", { type: "button", textContent: label, onclick: () => { settings[item.key] = v; draw(); touched(); } });
                b.dataset.value = v;
                box.append(b);
            }
            const draw = () => { for (const b of box.children) b.setAttribute("aria-pressed", String(b.dataset.value === settings[item.key])); };
            draw();
            return box;
        }
        const out = el("output", { textContent: show(item, settings[item.key]) });
        const input = el("input", { type: "range", min: item.min, max: item.max, step: item.step, id: `set-${item.key}` });
        input.value = settings[item.key];
        input.setAttribute("aria-label", item.label);
        input.oninput = () => { settings[item.key] = cleanValue(item.key, Number(input.value)); out.textContent = show(item, settings[item.key]); touched(); };
        return el("div", { className: "slider" }, input, out);
    }

    function blockPicker() {
        const box = el("div", { className: "block-picker" });
        for (const g of GROUPS) {
            const row = el("div", { className: "pick-row" });
            for (const id of PALETTE.filter(i => BLOCKS[i].group === g)) {
                const b = el("button", { type: "button", className: "slot", title: BLOCKS[id].name }, blockIcon(id));
                const draw = () => b.setAttribute("aria-pressed", String(!settings.hidden.includes(id)));
                b.setAttribute("aria-label", `Show ${BLOCKS[id].name}`);
                b.onclick = () => {
                    const hide = !settings.hidden.includes(id);
                    if (hide && settings.hidden.length >= PALETTE.length - 1) return; // keep at least one block
                    settings.hidden = hide ? [...settings.hidden, id] : settings.hidden.filter(i => i !== id);
                    draw();
                    changed();
                };
                draw();
                row.append(b);
            }
            box.append(el("h3", { textContent: g }), row);
        }
        return box;
    }

    function fill() {
        const s = SECTIONS.find(x => x.id === openTab);
        for (const t of tabs.children) t.setAttribute("aria-selected", String(t.dataset.tab === openTab));
        page.replaceChildren(...s.items.map(item => {
            if (item.type === "head") return el("h3", { textContent: item.label });
            const text = el("div", { className: "what" }, el("span", { textContent: item.label }));
            if (item.hint) text.append(el("small", { textContent: item.hint }));
            return item.type === "blocks" ? el("div", {}, text, blockPicker()) : el("div", { className: item.type === "ticks" ? "setting wide" : "setting" }, text, control(item));
        }));
        page.scrollTop = 0;
    }

    for (const s of SECTIONS) {
        const t = el("button", { type: "button", textContent: s.title, onclick: () => { openTab = s.id; fill(); } });
        t.setAttribute("role", "tab");
        t.dataset.tab = s.id;
        tabs.append(t);
    }
    fill();
    markPreset();
    return el("div", { className: "sheet settings-sheet" },
        el("div", { className: "settings-top" }, el("h1", { textContent: "Settings" }), el("button", { type: "button", className: "go", textContent: "Done", onclick: back })),
        presets, el("div", { className: "settings-body" }, tabs, page));
}
