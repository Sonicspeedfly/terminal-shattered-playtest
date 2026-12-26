/* ============================================================
   TERMINAL: SHATTERED — new takes for changed lines, on a budget
   ------------------------------------------------------------
       node tools/gen-vo.js                        what is missing, checked and counted; sends nothing
       node tools/gen-vo.js --generate             make the missing takes
       node tools/gen-vo.js --manifest             write the list of all languages to tools/vo-todo.json
       node tools/gen-vo.js --normalize            level the takes already on disk
       node tools/gen-vo.js --check                measure every take: loudness and true peak
       node tools/gen-vo.js --dry-run --cycle42    the lines of CYCLE 42, checked and counted. They have a section
                                                   of their own in tools/vo-todo.json and nothing here can send them:
                                                   in the game they are subtitles over a quiet glyph (GameAudio.glyph)

       --lang ru            one language (ru by default), or `all`
       --safe               without the core's records of Standard and Bare Core
       --redo id,id         remake these lines too: a take with a fault in it
       --only id,id         just these of the list: hear one before paying for all
       --part               the balance is short: make as many as it lasts for
       --tol 0.5            --normalize leaves alone what is this close (LU)

   Only lines whose WORDS have no take are made (voWords() in
   js/core/23-voice-cache.js); the rest cost nothing. --generate sends only
   what stands word for word in tools/vo-todo.json (in the repository, to be
   read before paying) or in the last dry run, looks at the balance first,
   stops at the first refusal and never asks for the same line twice: every
   take is saved, raw and levelled, the moment it arrives, so the same
   command picks up where it stopped. Takes already there are not deleted:
   one that is replaced goes to tools/tts-cache/prev/.

   Why nobody shrieks any more. Eleven v4 reads capitals and "!" as an
   order to shout, and a low stability lets it slip into one by itself:
     · one model for everything: eleven_v4
     · stability 0.62 (never under 0.50), style 0.05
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
const holes = require("./voice-holes.js");                         // the words cut out of the core's memory

const ROOT = path.resolve(__dirname, "..");
const MANIFEST = path.join(ROOT, "assets", "audio", "vo", "manifest.json");
const RAW = path.join(ROOT, "tools", "tts-cache", "raw");          // gitignored: takes as they came
const MODEL = "eleven_v4";
const SETTINGS = { stability: 0.62, similarity_boost: 1.0, style: 0.05 };
const TODO = path.join(ROOT, "tools", "vo-todo.json");             // the list of what is missing, in the repository
const PREV = path.join(ROOT, "tools", "tts-cache", "prev");        // gitignored: takes that were replaced
const RATE = 0.45;                                                 // credits a character, by the last bills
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
const LANGS = val("lang", "ru") === "all" ? ["ru", "en", "tj", "tj_col"] : [val("lang", "ru")];
let LANG = LANGS[0];
const TOL = parseFloat(val("tol", "0.5")) || 0.5;
const REDO = val("redo", "").split(",").map(s => s.trim()).filter(Boolean);
const ONLY = val("only", "").split(",").map(s => s.trim()).filter(Boolean);
const STAMP = path.join(os.tmpdir(), "terminal-shattered-gen-vo.json");

/* ---- the list ---------------------------------------------------------- */
/* whole: everything that is missing, whatever --only, --redo and --safe say */
function plan(whole) {
    const ctx = sandbox();
    ctx.__lang = LANG;
    const list = JSON.parse(vm.runInContext(
        "JSON.stringify(voLineList(__lang).map(function (l) { const s = (l.tag ? l.tag + ' ' : '') + l.text;" +
        " return { id: l.lineId, who: l.speaker, fx: l.fx || '', show: l.show, send: s.normalize('NFC').replace(/\\s+/g, ' ').trim(), words: voWords(s) }; }))", ctx));
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    const have = {};
    const later = id => !whole && has("safe") && /^core\..*@(medium|hard)$/.test(id);
    ctx.__takes = Object.keys(m.lines).filter(k => k.startsWith(LANG + ":")).map(k => {
        const p = k.split(":");
        return { slot: p[1] + ":" + p.slice(2, -1).join(":"), text: m.lines[k].text, file: m.lines[k].file };
    }).filter(t => fs.existsSync(path.join(ROOT, t.file)));
    JSON.parse(vm.runInContext("JSON.stringify(__takes.map(function (t) { return [t.slot, voWords(t.text)]; }))", ctx))
        .forEach(x => { (have[x[0]] = have[x[0]] || []).push(x[1]); });
    REDO.forEach(id => { if (!list.some(l => l.id === id)) throw new Error("--redo: нет такой реплики: " + id); });
    let missing = 0;
    const todo = list.map(l => {
            const slot = l.who + ":" + l.id, takes = have[slot];
            const why = !takes ? "новая" : (takes.includes(l.words) ? (!whole && REDO.includes(l.id) ? "брак" : "") : "текст изменён");
            if (why) missing++;
            return why && !later(l.id) && (whole || !ONLY.length || ONLY.includes(l.id)) ? Object.assign(l, { why, lang: LANG }) : null;
        }).filter(Boolean);
    return { all: list.length, list, missing, todo };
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
/* one line as it will be sent: this is what is approved, letter for letter */
const mark = l => crypto.createHash("sha256").update([MODEL, JSON.stringify(SETTINGS), l.lang, l.id, l.who, l.fx, l.send].join("|")).digest("hex");
const count = (n, a, b, c) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);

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
    console.log("\nреплик в игре (" + LANG + "): " + p.all + " · уже записаны: " + (p.all - p.missing) + " · к записи: " + p.todo.length);
    console.log("модель " + MODEL + " · stability " + SETTINGS.stability + " · style " + SETTINGS.style);
    console.log("символов к отправке: " + n + " · примерно " + Math.ceil(n * RATE) + " кредитов по прошлым счетам");
    console.log("«!», КАПС, чужие теги, имя героя: " + (bad ? "НАЙДЕНЫ: " + count(bad, "реплика", "реплики", "реплик") : "нет"));
    return !bad;
}
/* CYCLE 42 (js/core/10e-cycle42.js): written for a voice, not recorded. The
   list for that day, in Russian; plan() does not know these lines, so
   --generate cannot send one by accident */
function cycle42() {
    const ctx = sandbox(), f = "js/core/10e-cycle42.js";
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
    const T = JSON.parse(vm.runInContext("JSON.stringify(CYCLE_TEXT)", ctx));
    /* the same treatment as their neighbours in the game: the bus, the torn
       bus for whispers, nothing for a memory and for the last transmission */
    const fx = (id, x) => x.who === "op" || /^mem\.|epilogue$|shard/.test(id) ? "" : x.who === "whisper" ? "static" : "bus";
    const row = (id, x, use) => {
        const l = { id: id + "@cycle42", lang: "ru", who: x.who === "op" ? "neikon" : "alice", fx: fx(id, x), send: x.tts.normalize("NFC").replace(/\s+/g, " ").trim(), use };
        l.show = (T.ru[id] && String(T.ru[id])) || l.send.replace(/\[[^\]]*\]\s*/g, "");
        return l;
    };
    return Object.keys(T.lines).map(id => row(id, T.lines[id], "subtitle")).concat(Object.keys(T.later || {}).map(id => row(id, T.later[id], "page")));
}
function reportCycle42() {
    const list = cycle42();
    let bad = 0;
    list.forEach((l, n) => {
        const b = checkLine(l);
        if (b.length) bad++;
        console.log(String(n + 1).padStart(3) + ". " + l.id.padEnd(32) + (l.who === "alice" ? "голос " : "герой ") + String(l.send.length).padStart(4) + (l.fx ? "  " + l.fx : "") + (l.use === "page" ? "  в игре это страница, а не реплика" : ""));
        console.log("       " + l.send + (b.length ? "\n       ✗ " + b.join("; ") : ""));
    });
    const n = chars(list);
    console.log("\nЦИКЛ 42, раздел на будущее: " + count(list.length, "реплика", "реплики", "реплик") + ", символов " + n + ", примерно " + Math.ceil(n * RATE) + " кредитов. Записано: 0");
    console.log("модель " + MODEL + " · stability " + SETTINGS.stability + " · style " + SETTINGS.style);
    console.log("«!», КАПС, чужие теги, имя героя: " + (bad ? "НАЙДЕНЫ: " + count(bad, "реплика", "реплики", "реплик") : "нет"));
    console.log("это был прогон без отправки. Сейчас в игре: субтитры и тихий глиф");
    return !bad;
}
/* the list for reading before paying: what is on screen, what is sent, why */
function writeTodo() {
    const lines = [], totals = {};
    let bad = 0;
    ["ru", "en", "tj", "tj_col"].forEach(lang => {
        LANG = lang;
        const p = plan(true);
        bad += p.todo.filter(l => checkLine(l).length).length;
        const late = p.todo.filter(l => /^core\..*@(medium|hard)$/.test(l.id));
        totals[lang] = { voiced: p.all, recorded: p.all - p.todo.length, missing: p.todo.length, chars: chars(p.todo),
                         ofThem_StandardAndBareCoreRecords: { missing: late.length, chars: chars(late) } };
        p.todo.forEach(l => lines.push({ lang, id: l.id, speaker: l.who === "alice" ? "core" : "operator", reason: l.why === "новая" ? "no take" : l.why === "брак" ? "faulty take" : "text changed",
                                         subtitleText: l.show, ttsPayload: l.send, chars: l.send.length, fx: l.fx || "", file: fileOf(l), mark: mark(l) }));
    });
    const c42 = cycle42(), late42 = { about: "CYCLE 42: written for a voice, not recorded. Subtitles over a quiet glyph for now. --generate never sends this section; read it with `node tools/gen-vo.js --dry-run --cycle42`.",
        total: { lines: c42.length, recorded: 0, chars: chars(c42) },
        lines: c42.map(l => ({ lang: "ru", id: l.id, speaker: l.who === "alice" ? "core" : "operator", use: l.use, subtitleText: l.show, ttsPayload: l.send, chars: l.send.length, fx: l.fx })) };
    bad += c42.filter(l => checkLine(l).length).length;
    if (bad) throw new Error("в списке " + bad + " реплик с «!», капсом или чужими тегами: манифест не записан");
    fs.writeFileSync(TODO, JSON.stringify({ about: "Takes that are missing. Written by `node tools/gen-vo.js --manifest`, made by `--generate`.",
        model: MODEL, voice_settings: SETTINGS, voices: { core: VOICES.alice, operator: VOICES.neikon }, loudnorm: "I=" + LOUD.I + ":TP=" + LOUD.TP + ":LRA=" + LOUD.LRA, totals, lines, cycle42: late42 }, null, 1) + "\n");
    Object.keys(totals).forEach(k => console.log(k.padEnd(7) + " реплик " + totals[k].voiced + " · записано " + totals[k].recorded + " · не хватает " + totals[k].missing + " · символов " + totals[k].chars +
        "  (из них записи Standard и Bare Core: " + totals[k].ofThem_StandardAndBareCoreRecords.missing + " · " + totals[k].ofThem_StandardAndBareCoreRecords.chars + ")"));
    console.log("записано: tools/vo-todo.json, строк " + lines.length + ", символов " + lines.reduce((n, l) => n + l.chars, 0));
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
        for (let i = 0; i < 12; i++) {
            const lim = Math.pow(10, ceil / 20).toFixed(4);
            /* the limiter works at 4x the rate, so it sees true peaks */
            const post = (squeeze ? "acompressor=threshold=-22dB:ratio=" + (1 + squeeze) + ":attack=6:release=160," : "") + two +
                /* a quiet take slips under that threshold: after loudnorm the level is known, so the leap is met there */
                (squeeze > 1 ? ",acompressor=threshold=-15dB:ratio=" + (squeeze * 2) + ":attack=12:release=220:detection=rms" : "") + ",volume=" + gain.toFixed(2) + "dB,aresample=176400,alimiter=limit=" + lim + ":level=false:attack=2:release=60,aresample=44100";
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
/* what is left on the account, in credits; null if it would not say */
async function balance(key) {
    try {
        const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": key } });
        const j = r.ok ? await r.json() : {};
        return Number.isFinite(j.character_limit) ? j.character_limit - j.character_count : null;
    } catch (e) { return null; }
}
const fileOf = l => "voice/" + LANG + "/" + l.id.replace(/[^a-z0-9._-]/gi, "_") + ".mp3";
function store(l, raw) {
    const file = fileOf(l), old = path.join(ROOT, file);
    if (fs.existsSync(old)) {
        const keep = path.join(PREV, LANG, path.basename(file, ".mp3") + "." + crypto.createHash("sha256").update(fs.readFileSync(old)).digest("hex").slice(0, 8) + ".mp3");
        fs.mkdirSync(path.dirname(keep), { recursive: true });
        fs.copyFileSync(old, keep);
    }
    const cut = path.join(os.tmpdir(), "vo-cut-" + process.pid + ".wav");
    const got = level(LANG === "ru" && holes.punch(l.id, raw, cut) ? cut : raw, path.join(ROOT, file), filters(l.fx));
    fs.rmSync(cut, { force: true });
    const m = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    const slot = LANG + ":" + l.who + ":" + l.id + ":";
    const hash = crypto.createHash("sha256").update(l.send + (l.fx ? "|fx:" + l.fx : "") + "|" + VOICES[l.who] + "|" + LANG).digest("hex").slice(0, 8);
    Object.keys(m.lines).filter(k => k.startsWith(slot)).forEach(k => { delete m.lines[k]; });       // the old file stays where it is
    m.lines[slot + hash] = Object.assign({ file, text: l.send, voice_id: VOICES[l.who], model: MODEL, lufs: LOUD.I },
                                         l.fx ? { fx: l.fx } : {}, { duration: seconds(path.join(ROOT, file)) });
    saveManifest(m);
    return got;
}
async function generate() {
    const p = plan();
    if (!report(p)) { console.error("\nсписок не прошёл проверку, ничего не отправлено"); process.exit(1); }
    if (!p.todo.length) { console.log("всё записано"); return; }
    const seen = new Set();
    [TODO, STAMP].forEach(f => { try { (JSON.parse(fs.readFileSync(f, "utf8")).lines || []).forEach(l => seen.add(l.mark)); } catch (e) {} });
    const strange = p.todo.filter(l => !seen.has(mark(l)));
    if (strange.length) {
        console.error("\nэтих реплик нет ни в tools/vo-todo.json, ни в последнем прогоне без отправки: " + strange.map(l => l.id).join(", ") +
                      "\nсначала посмотри список: node tools/gen-vo.js --lang " + LANG);
        process.exit(1);
    }
    const key = apiKey();
    if (!key) { console.error("\nнет ключа: ELEVENLABS_API_KEY"); process.exit(1); }
    const left = await balance(key), need = Math.ceil(chars(p.todo) * RATE);
    console.log("на балансе: " + (left == null ? "не ответили" : left + " кредитов") + " · нужно примерно " + need);
    if (left != null && left < need && !has("part")) { console.error("не хватит. Пополни баланс или добавь --part: запишется, на сколько хватит"); process.exit(1); }
    fs.mkdirSync(RAW, { recursive: true });
    let spent = 0;
    console.log("");
    for (const l of p.todo) {
        /* a raw take of exactly this text is paid for already */
        const raw = path.join(RAW, crypto.createHash("sha256").update(l.send + "|" + VOICES[l.who]).digest("hex").slice(0, 16) + ".mp3");
        if (l.why === "брак") fs.rmSync(raw, { force: true });       // asked for anew: the faulty one is not to be used again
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
    console.log("\nготово: " + count(p.todo.length, "реплика", "реплики", "реплик") + " (" + LANG + "), отправлено символов: " + spent);
}

/* the lines with words cut out, put together again from the takes on disk */
function punchAll() {
    LANG = "ru";
    const list = plan(true).list;
    Object.keys(holes.table()).forEach(id => {
        const l = list.find(x => x.id === id);
        const raw = l && path.join(RAW, crypto.createHash("sha256").update(l.send + "|" + VOICES[l.who]).digest("hex").slice(0, 16) + ".mp3");
        if (!raw || !fs.existsSync(raw)) { console.log("  ✗ " + id + ": исходного дубля нет в tools/tts-cache/raw"); return; }
        const got = store(l, raw);
        console.log("  + " + id + "  " + got.I.toFixed(1) + " LUFS, пик " + got.TP.toFixed(1) + " dBTP, громче всего " + got.M.toFixed(1));
    });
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
    if (has("cycle42")) {
        if (has("generate")) throw new Error("реплики «ЦИКЛА 42» пока не записываем: это раздел на будущее. Посмотреть: node tools/gen-vo.js --dry-run --cycle42");
        if (!reportCycle42()) process.exitCode = 1;
    }
    else if (has("generate")) { for (LANG of LANGS) await generate(); if (fs.existsSync(TODO)) writeTodo(); }
    else if (has("manifest")) writeTodo();
    else if (has("holes")) punchAll();
    else if (has("normalize")) { for (LANG of LANGS) { normalize(); check(); } }
    else if (has("check")) { for (LANG of LANGS) if (check()) process.exitCode = 1; }
    else {
        const lines = [];
        let ok = true, n = 0;
        for (LANG of LANGS) { const p = plan(); ok = report(p) && ok; n += chars(p.todo); p.todo.forEach(l => lines.push({ id: l.id, mark: mark(l) })); console.log(""); }
        if (ok) fs.writeFileSync(STAMP, JSON.stringify({ lines }));
        else { fs.rmSync(STAMP, { force: true }); process.exitCode = 1; }
        const same = argv.filter(x => !/^--(dry-run|part)$/.test(x)).join(" ");
        console.log(ok ? "это был прогон без отправки: " + count(lines.length, "реплика", "реплики", "реплик") + ", " + n + " символов. Записать: node tools/gen-vo.js --generate" + (same ? " " + same : "")
                       : "СТОП: так отправлять нельзя");
    }
})().catch(e => { console.error(e.message); process.exit(1); });
