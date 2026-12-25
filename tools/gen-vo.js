/* ============================================================
   TERMINAL: SHATTERED — new takes for changed lines, on a budget
   ------------------------------------------------------------
       node tools/gen-vo.js --dry-run              1. what would be made, checked and counted
       node tools/gen-vo.js --generate             2. make exactly that list
       node tools/gen-vo.js --normalize            level the takes already on disk
       node tools/gen-vo.js --check                measure every take: loudness and true peak

       --lang ru            one language (ru by default)
       --redo id,id         remake these lines too: a take with a fault in it
       --only id,id         just these of the list: hear one before paying for all
       --limit 2200         refuse a list of this many characters or more
       --tol 0.5            --normalize leaves alone what is this close (LU)

   Only lines whose WORDS have no take are made (voWords() in
   js/core/23-voice-cache.js); the rest cost nothing. --generate runs only
   on the very list the last --dry-run printed, stops at the first
   refusal and never asks for the same line twice: every take is saved,
   raw and levelled, the moment it arrives.

   Why nobody shrieks any more. Eleven v4 reads capitals and "!" as an
   order to shout, and a low stability lets it slip into one by itself:
     · one model for everything: eleven_v4
     · stability 0.60 (never under 0.50), style 0
     · no "!" and no capitals in what is sent, four calm tags, four frightened
       ones for the last minute of the game (demo.end.*) and no others
       (voCalm() removes them, checkLine() below refuses the list if any got by)
     · every take is levelled with loudnorm=I=-16:TP=-1.5:LRA=7 and
       measured again after the mp3 encoder

   The key comes from ELEVENLABS_API_KEY, or "apiKey" in .vo-local.json
   (gitignored). It is never printed and never written anywhere.
   ============================================================ */
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { sandbox, manifestJs } = require("./build-vo.js");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST = path.join(ROOT, "assets", "audio", "vo", "manifest.json");
const RAW = path.join(ROOT, "tools", "tts-cache", "raw");          // gitignored: takes as they came
const MODEL = "eleven_v4";
const SETTINGS = { stability: 0.6, similarity_boost: 1.0, style: 0 };          // v4 has no style slider: 0 says so out loud
const VOICES = { alice: "VD1if7jDVYtAKs4P0FIY", neikon: "qJBO8ZmKp4te7NTtYgzz" };
const TAGS_OK = ["[quiet, tired voice]", "[reading flatly]", "[short pause]", "[low, tense voice]",
                 /* the last minute on the bridge, and nowhere else: frightened, still no shouting */
                 "[startled, urgent voice]", "[urgent, raised voice]", "[scared, urgent voice]", "[scared, voice breaking]"];
const LOUD = { I: -16, TP: -1.5, LRA: 7 };
const LEAP = -11;                            // no 0.4 s of any line louder than this
/* Alice speaks through the Base's damaged comm bus (the same filters as serve.js) */
const BUS = "highpass=f=190,lowpass=f=4800,acompressor=threshold=-18dB:ratio=3,aecho=0.8:0.85:22:0.18";

const argv = process.argv.slice(2);
const has = n => argv.includes("--" + n);
const val = (n, d) => { const i = argv.indexOf("--" + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const LANG = val("lang", "ru");
const LIMIT = Math.min(2200, parseInt(val("limit", "2200"), 10) || 2200);
const TOL = parseFloat(val("tol", "0.5")) || 0.5;
const REDO = val("redo", "").split(",").map(s => s.trim()).filter(Boolean);
const ONLY = val("only", "").split(",").map(s => s.trim()).filter(Boolean);
const STAMP = path.join(os.tmpdir(), "terminal-shattered-gen-vo.json");

/* ---- the list ---------------------------------------------------------- */
function plan() {
    const ctx = sandbox();
    ctx.__lang = LANG;
    const list = JSON.parse(vm.runInContext(
        "JSON.stringify(voLineList(__lang).map(function (l) { const s = (l.tag ? l.tag + ' ' : '') + l.text;" +
        " return { id: l.lineId, who: l.speaker, fx: l.fx || '', show: l.show, send: s.normalize('NFC').replace(/\\s+/g, ' ').trim(), words: voWords(s) }; }))", ctx));
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    const have = {};
    ctx.__takes = Object.keys(m.lines).filter(k => k.startsWith(LANG + ":")).map(k => {
        const p = k.split(":");
        return { slot: p[1] + ":" + p.slice(2, -1).join(":"), text: m.lines[k].text, file: m.lines[k].file };
    }).filter(t => fs.existsSync(path.join(ROOT, t.file)));
    JSON.parse(vm.runInContext("JSON.stringify(__takes.map(function (t) { return [t.slot, voWords(t.text)]; }))", ctx))
        .forEach(x => { (have[x[0]] = have[x[0]] || []).push(x[1]); });
    REDO.forEach(id => { if (!list.some(l => l.id === id)) throw new Error("--redo: нет такой реплики: " + id); });
    return {
        all: list.length,
        todo: list.map(l => {
            const slot = l.who + ":" + l.id, takes = have[slot];
            const why = !takes ? "новая" : (takes.includes(l.words) ? (REDO.includes(l.id) ? "брак" : "") : "текст изменён");
            return why && (!ONLY.length || ONLY.includes(l.id)) ? Object.assign(l, { why }) : null;
        }).filter(Boolean)
    };
}
/* everything that has made the voice shout, or would be read aloud */
function checkLine(l) {
    const bad = [];
    const tags = l.send.match(/\[[^\]]*\]/g) || [];
    const words = l.send.replace(/\[[^\]]*\]/g, " ");
    if (/!/.test(l.send)) bad.push("восклицательный знак");
    const caps = words.normalize("NFD").replace(/\u0301/g, "").normalize("NFC").match(/(?<![\p{L}\p{N}])\p{Lu}{2,}(?!\p{L})/gu);
    if (caps) bad.push("капс: " + caps.join(", "));
    tags.filter(t => !TAGS_OK.includes(t)).forEach(t => bad.push("тег не из списка: " + t));
    if (/<[^>]+>/.test(l.send)) bad.push("SSML");
    if (/нейкон|н[еэ]\u0301?йкон|neikon/iu.test(l.send.replace(/\u0301/g, ""))) bad.push("имя героя");
    if (/\[[^\]]*\]/.test(l.show || "")) bad.push("тег на экране");
    if (!/\p{L}/u.test(words)) bad.push("нет слов");
    return bad;
}
const chars = todo => todo.reduce((n, l) => n + l.send.length, 0);
const digest = todo => crypto.createHash("sha256").update(MODEL + JSON.stringify(SETTINGS) + JSON.stringify(todo.map(l => [l.id, l.who, l.fx, l.send]))).digest("hex");

function report(p) {
    let bad = 0;
    p.todo.forEach((l, n) => {
        const b = checkLine(l);
        if (b.length) bad++;
        console.log(String(n + 1).padStart(3) + ". " + l.id.padEnd(26) + (l.who === "alice" ? "Элис " : "герой") + "  " +
                    String(l.send.length).padStart(4) + "  " + l.why + (l.fx ? " · " + l.fx : ""));
        console.log("       " + l.send + (b.length ? "\n       ✗ " + b.join("; ") : ""));
    });
    const n = chars(p.todo);
    console.log("\nреплик в игре (" + LANG + "): " + p.all + " · уже записаны: " + (p.all - p.todo.length) + " · к записи: " + p.todo.length);
    console.log("модель " + MODEL + " · stability " + SETTINGS.stability + " · style " + SETTINGS.style);
    console.log("символов к списанию: " + n + " (предел: меньше " + LIMIT + ")");
    console.log("«!», КАПС, чужие теги, имя героя: " + (bad ? "НАЙДЕНЫ в " + bad + " репликах" : "нет"));
    return !bad && n < LIMIT;
}

/* ---- sound ------------------------------------------------------------- */
function ff(args, input) {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-nostdin"].concat(args), { input, maxBuffer: 1 << 28 });
    if (r.error) throw new Error("ffmpeg не запускается: " + r.error.message);
    if (r.status !== 0) throw new Error("ffmpeg: " + String(r.stderr).trim().split("\n").slice(-2).join(" "));
    return { out: r.stdout, err: String(r.stderr) };
}
/* integrated loudness, true peak, and the loudest 0.4 s */
function measure(file) {
    const e = ff(["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]).err;
    const last = re => { const m = e.match(re); return m ? parseFloat(m[m.length - 1].replace(/^[^-\d]*/, "")) : NaN; };
    const mom = (e.match(/ M:\s*-?[\d.]+/g) || []).map(s => parseFloat(s.slice(3)));
    return { I: last(/I:\s+-?[\d.]+ LUFS/g), TP: last(/Peak:\s+-?[\d.]+ dBFS/g), M: mom.length ? Math.max.apply(null, mom) : NaN };
}
/* one take to -16 LUFS with its peaks under -1.5 dBTP, as an mp3 file.
   Two passes of loudnorm, so the level is set for the whole line and not
   chased inside it; what the encoder adds on top is measured and taken off. */
function level(src, dst, pre) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vo-"));
    try {
        const wav = path.join(tmp, "a.wav"), mp3 = path.join(tmp, "a.mp3");
        ff(["-y", "-i", src].concat(pre || [], ["-ar", "44100", "-ac", "1", "-c:a", "pcm_s24le", wav]));
        const ln = "loudnorm=I=" + LOUD.I + ":TP=" + LOUD.TP + ":LRA=" + LOUD.LRA;
        const j = JSON.parse(ff(["-i", wav, "-af", ln + ":print_format=json", "-f", "null", "-"]).err.match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
        const two = Number.isFinite(parseFloat(j.input_i)) && Number.isFinite(parseFloat(j.target_offset))
            ? ln + ":measured_I=" + j.input_i + ":measured_TP=" + j.input_tp + ":measured_LRA=" + j.input_lra +
              ":measured_thresh=" + j.input_thresh + ":offset=" + j.target_offset + ":linear=true" : ln;
        let gain = 0, ceil = LOUD.TP, squeeze = 0, got = null;
        for (let i = 0; i < 9; i++) {
            const lim = Math.pow(10, ceil / 20).toFixed(4);
            /* the limiter works at 4x the rate, so it sees true peaks */
            const post = (squeeze ? "acompressor=threshold=-22dB:ratio=" + (1 + squeeze) + ":attack=6:release=160," : "") + two + ",volume=" + gain.toFixed(2) + "dB,aresample=176400,alimiter=limit=" + lim + ":level=false:attack=2:release=60,aresample=44100";
            ff(["-y", "-i", wav, "-af", post, "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "128k", "-map_metadata", "-1", mp3]);
            got = measure(mp3);
            const off = LOUD.I - got.I, over = got.TP - LOUD.TP;
            if (Math.abs(off) <= 0.4 && over <= 0.05 && !(got.M > LEAP)) break;
            /* one word leaping out of a quiet line: pressed down, then levelled again */
            if (Math.abs(off) <= 0.4 && got.M > LEAP) { squeeze++; gain = 0; continue; }
            if (Math.abs(off) > 0.4) gain += off;
            if (over > 0.05) ceil -= over + 0.05;
        }
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(mp3, dst + ".part");
        fs.renameSync(dst + ".part", dst);
        return got;
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
function filters(fx) {
    /* the silence at the head goes: a subtitle must not wait for it */
    const head = "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.06";
    if (fx === "static")
        return ["-filter_complex", "[0:a]" + head + "," + BUS + ",asplit=3[a][b][c];[a]atrim=0:0.32,asetpts=N/SR/TB[h];" +
            "[b]atrim=0.23:0.32,asetpts=N/SR/TB[st];[c]atrim=0.32,asetpts=N/SR/TB[t];[h][st][t]concat=n=3:v=0:a=1[v];" +
            "anoisesrc=r=44100:color=pink:amplitude=0.012[n];[v][n]amix=inputs=2:duration=first:normalize=0[out]", "-map", "[out]"];
    return ["-af", head + (fx === "bus" ? "," + BUS : "")];
}
const seconds = f => Math.round(fs.statSync(f).size * 8 / 128000 * 100) / 100;       // 128 kbps, constant
function saveManifest(m) {
    fs.writeFileSync(MANIFEST + ".part", JSON.stringify(m, null, 1) + "\n");
    fs.renameSync(MANIFEST + ".part", MANIFEST);
    manifestJs(ROOT);
}

/* ---- the voice ----------------------------------------------------------- */
function apiKey() {
    if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
    try { return String(JSON.parse(fs.readFileSync(path.join(ROOT, ".vo-local.json"), "utf8")).apiKey || ""); } catch (e) { return ""; }
}
async function say(l, key) {
    const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + VOICES[l.who] + "?output_format=mp3_44100_128", {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg" },
        body: JSON.stringify({ text: l.send, model_id: MODEL, voice_settings: SETTINGS })
    });
    const buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok) throw new Error("HTTP " + r.status + " " + buf.toString("utf8").slice(0, 400));
    if (buf.length < 2000) throw new Error("пустой ответ (" + buf.length + " Б)");
    return { buf, cost: parseInt(r.headers.get("character-cost") || "", 10) };
}
function store(l, raw) {
    const file = "voice/" + LANG + "/" + l.id.replace(/[^a-z0-9._-]/gi, "_") + ".mp3";
    const got = level(raw, path.join(ROOT, file), filters(l.fx));
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    const slot = LANG + ":" + l.who + ":" + l.id + ":";
    const hash = crypto.createHash("sha256").update(l.send + (l.fx ? "|fx:" + l.fx : "") + "|" + VOICES[l.who] + "|" + LANG).digest("hex").slice(0, 8);
    Object.keys(m.lines).filter(k => k.startsWith(slot)).forEach(k => {
        if (m.lines[k].file !== file) fs.rmSync(path.join(ROOT, m.lines[k].file), { force: true });
        delete m.lines[k];
    });
    m.lines[slot + hash] = Object.assign({ file, text: l.send, voice_id: VOICES[l.who], model: MODEL, lufs: LOUD.I },
                                         l.fx ? { fx: l.fx } : {}, { duration: seconds(path.join(ROOT, file)) });
    saveManifest(m);
    return got;
}
async function generate() {
    const p = plan();
    if (!report(p)) { console.error("\nсписок не прошёл проверку — ничего не отправлено"); process.exit(1); }
    if (!p.todo.length) return;
    let stamp = {};
    try { stamp = JSON.parse(fs.readFileSync(STAMP, "utf8")); } catch (e) {}
    if (stamp.digest !== digest(p.todo)) { console.error("\nсначала --dry-run с теми же параметрами: этот список он ещё не показывал"); process.exit(1); }
    const key = apiKey();
    if (!key) { console.error("\nнет ключа: ELEVENLABS_API_KEY"); process.exit(1); }
    fs.mkdirSync(RAW, { recursive: true });
    let spent = 0;
    console.log("");
    for (const l of p.todo) {
        /* a raw take of exactly this text is paid for already */
        const raw = path.join(RAW, crypto.createHash("sha256").update(l.send + "|" + VOICES[l.who]).digest("hex").slice(0, 16) + ".mp3");
        if (!fs.existsSync(raw)) {
            let r;
            try { r = await say(l, key); }
            catch (e) { console.error("  ✗ " + l.id + ": " + e.message + "\nостановлено; отправлено символов: " + spent); process.exit(1); }
            fs.writeFileSync(raw, r.buf);
            spent += l.send.length;
            console.log("  + " + l.id + " — " + l.send.length + " симв." + (Number.isFinite(r.cost) ? ", списано " + r.cost : ""));
        }
        const got = store(l, raw);
        console.log("    " + got.I.toFixed(1) + " LUFS, пик " + got.TP.toFixed(1) + " dBTP");
    }
    fs.rmSync(STAMP, { force: true });
    console.log("\nготово: " + p.todo.length + " реплик, отправлено символов: " + spent);
}

/* ---- what is on disk already --------------------------------------------- */
function takes() {
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    return { m, keys: Object.keys(m.lines).filter(k => (LANG === "all" || k.startsWith(LANG + ":")) && fs.existsSync(path.join(ROOT, m.lines[k].file))) };
}
function check() {
    const t = takes();
    let lo = 0, hi = -99, tp = -99, mom = -99, out = 0;
    t.keys.forEach(k => {
        const g = measure(path.join(ROOT, t.m.lines[k].file));
        lo = Math.min(lo, g.I); hi = Math.max(hi, g.I); tp = Math.max(tp, g.TP); mom = Math.max(mom, g.M);
        if (Math.abs(g.I - LOUD.I) > Math.max(1, TOL) || g.TP > -1.2 || g.M > LEAP + 1) { out++; console.log("  ✗ " + k + "  " + g.I + " LUFS, пик " + g.TP + " dBTP"); }
    });
    console.log(t.keys.length + " дублей (" + LANG + "): громкость " + lo.toFixed(1) + " … " + hi.toFixed(1) + " LUFS, максимальный пик " +
                tp.toFixed(1) + " dBTP, самые громкие 0,4 с " + mom.toFixed(1) + " LUFS, вне допуска: " + out);
    return out;
}
function normalize() {
    const t = takes();
    let done = 0;
    const leveled = [];
    t.keys.forEach(k => {
        const f = path.join(ROOT, t.m.lines[k].file), g = measure(f);
        /* in place already: another trip through the encoder would only cost quality */
        if (Math.abs(g.I - LOUD.I) > TOL || g.TP > LOUD.TP + (TOL > 0.5 ? 0.25 : 0.05) || g.M > LEAP + 0.3) { level(f, f); done++; leveled.push(k); }
    });
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    leveled.filter(k => m.lines[k]).forEach(k => {
        m.lines[k].lufs = LOUD.I;
        m.lines[k].duration = seconds(path.join(ROOT, m.lines[k].file));
    });
    saveManifest(m);
    console.log("выровнено: " + done + " из " + t.keys.length);
}

(async function main() {
    if (has("dry-run")) {
        const p = plan(), ok = report(p);
        if (ok) fs.writeFileSync(STAMP, JSON.stringify({ digest: digest(p.todo), chars: chars(p.todo) }));
        else { fs.rmSync(STAMP, { force: true }); process.exitCode = 1; }
        console.log(ok ? "\nможно: node tools/gen-vo.js --generate" + (REDO.length ? " --redo " + REDO.join(",") : "") + (LANG !== "ru" ? " --lang " + LANG : "") + (ONLY.length ? " --only " + ONLY.join(",") : "")
                       : "\nСТОП: так отправлять нельзя");
    } else if (has("generate")) await generate();
    else if (has("normalize")) { normalize(); check(); }
    else if (has("check")) process.exitCode = check() ? 1 : 0;
    else console.log("node tools/gen-vo.js --dry-run | --generate | --normalize | --check   (подробно — в начале файла)");
})().catch(e => { console.error(e.message); process.exit(1); });
