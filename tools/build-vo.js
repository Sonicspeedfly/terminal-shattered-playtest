/* ============================================================
   TERMINAL: SHATTERED — make every voice-over line, every language
   ------------------------------------------------------------
       node tools/build-vo.js            ask serve.js on :8779
       node tools/build-vo.js 8790       …or on another port

   The game speaks from assets/audio/vo/ (23-voice-cache.js): the
   prologue's memories, Neikon's first thoughts, his desk hints and
   every quest objective, in ru / en / tj / tj_col. Each line is made
   by ElevenLabs once, levelled to −15 LUFS and kept in the project —
   so a copy of the deck uploaded anywhere speaks without a server.

   This reads the line list straight from the game's own scripts
   (10-i18n.js, 05-void-os.js, 23-voice-cache.js, in a sandbox — the
   words are never copied here), sends each language to the running
   serve.js (POST /api/vo/warmup) and waits until all of them are on
   disk. Run it after editing any of those texts; lines whose words
   did not change cost nothing.
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const PORT = parseInt(process.argv.slice(2).find(a => /^\d+$/.test(a)) || "8779", 10);
const SCRIPTS = ["js/core/10-i18n.js", "js/core/10b-script-ru.js", "js/core/10c-script-intl.js", "js/demo/05-void-os.js", "js/core/19-neural-voice.js",
                 "js/core/20-ai-sandbox.js", "js/core/23-voice-cache.js"];

/* just enough of a browser for those three files to load */
function sandbox() {
    const noop = () => {};
    const el = { addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
                 style: { setProperty: noop }, setAttribute: noop, querySelector: () => null,
                 querySelectorAll: () => [], appendChild: noop };
    const ctx = {
        console, setTimeout, clearTimeout, Math, Date, JSON,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: noop },
        location: { search: "", protocol: "file:" }, navigator: {},
        document: { addEventListener: noop, readyState: "complete", getElementById: () => el,
                    querySelector: () => null, querySelectorAll: () => [], createElement: () => el,
                    body: el, documentElement: el },
        matchMedia: () => ({ matches: false, addEventListener: noop }),
        addEventListener: noop, removeEventListener: noop, fetch: () => Promise.reject(new Error("offline")),
        AbortController: function () { this.signal = {}; this.abort = noop; }
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    SCRIPTS.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));
    return ctx;
}

function post(p, body) {
    return new Promise((resolve, reject) => {
        const data = Buffer.from(JSON.stringify(body));
        const req = http.request({ host: "127.0.0.1", port: PORT, path: p, method: "POST",
                                   headers: { "Content-Type": "application/json", "Content-Length": data.length } }, r => {
            const chunks = [];
            r.on("data", c => chunks.push(c));
            r.on("end", () => {
                try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
                catch (e) { reject(new Error("HTTP " + r.statusCode)); }
            });
        });
        req.on("error", reject);
        req.end(data);
    });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* manifest.json → manifest.js (window.VO_MANIFEST), for pages opened from disk */
function manifestJs(dir) {
    const j = path.join(dir, "assets", "audio", "vo", "manifest.json");
    if (!fs.existsSync(j)) return false;
    const json = JSON.stringify(JSON.parse(fs.readFileSync(j, "utf8")), null, 1);
    fs.writeFileSync(path.join(dir, "voice", "vo-manifest.js"),
        "/* made by serve.js / tools/build-vo.js from manifest.json — do not edit */\nwindow.VO_MANIFEST = " + json + ";\n");
    return true;
}


/* tools/gen-vo.js reads the line list through the same sandbox */
module.exports = { sandbox: sandbox, manifestJs: manifestJs };
if (require.main === module) (async function main() {
    const ctx = sandbox();
    const locales = vm.runInContext("VO_LOCALES", ctx);
    const lists = {};
    let chars = 0;
    locales.forEach(loc => {
        lists[loc] = JSON.parse(vm.runInContext("JSON.stringify(voLineList(" + JSON.stringify(loc) + "))", ctx));
        lists[loc].forEach(l => { chars += l.text.length + l.tag.length + 1; });
    });
    console.log("реплик: " + locales.map(l => l + " " + lists[l].length).join(", ") + " (~" + chars + " знаков, если делать всё заново)");

    try { await post("/api/vo/warmup?lang=ru", { lang: "ru", lines: [] }); }
    catch (e) {
        console.error("serve.js не отвечает на :" + PORT + " — запустите его (start.bat / node serve.js) и повторите.");
        process.exit(1);
    }

    /* send every language, then keep asking until nothing is missing */
    let left = Infinity, still = 0;
    for (let round = 0; round < 200 && left > 0; round++) {
        left = 0;
        const parts = [];
        for (const loc of locales) {
            const r = await post("/api/vo/warmup?lang=" + loc, { lang: loc, lines: lists[loc] });
            if (!r.ok) throw new Error(loc + ": " + (r.why || "ошибка"));
            if (round === 0 && r.missing && !r.making) throw new Error("сервер не делает реплики: нет ключа ElevenLabs или запрос не с этого компьютера");
            /* a line the server refuses would otherwise just never appear */
            if (r.invalid && r.invalid.length) throw new Error(loc + ": сервер отклонил " + r.invalid.length + ": " + r.invalid.join("; "));
            left += r.missing;
            parts.push(loc + " " + r.hits + "/" + lists[loc].length);
        }
        console.log("на диске: " + parts.join(" · "));
        if (left > 0) {
            still = left === still ? still : left;
            await sleep(15000);
        }
    }
    if (left > 0) { console.error("не всё готово: " + left + " реплик осталось. Повторите — сделанное не пропадёт."); process.exit(1); }
    manifestJs(ROOT);
    console.log("готово: все реплики во всех языках лежат в assets/audio/vo/ (manifest.json + manifest.js)");
})().catch(e => { console.error(e.message); process.exit(1); });
