/* ============================================================
   TERMINAL: SHATTERED — the words cut out of the core's memory, heard
   ------------------------------------------------------------
   On Standard the seven pieces of the core have words blacked out on the
   page (05f-depth.js). In the recording there was only a pause there, and
   a pause sounds like she forgot what to say. This puts the cut itself in:
   her last syllable sticks and crumbles, the record tears, it stops dead,
   and she goes on.

       punch(id, raw, wav)   raw take in, the same take with the cuts out;
                             false if this line has none

   tools/gen-vo.js calls it before levelling, so a new take goes through
   here too. After editing the table or the sounds, from the takes already
   recorded and with nothing sent:

       node tools/gen-vo.js --holes

   tools/voice-holes.json: for a line, the take it was measured on (the
   first eight digits of the file's sha256) and its cuts, in seconds of the
   raw take: [where her voice stops, where it comes back, bars on the page].
   "closed" instead of a number is a whole passage that is shut. A take that
   ends on a cut has no second number (null).

   tools/voice-holes/*.mp3: four tears made with ElevenLabs sound effects.
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const DIR = path.join(__dirname, "voice-holes");
const TABLE = path.join(__dirname, "voice-holes.json");
const SR = 44100;
const TEARS = ["chop", "tear", "hit", "loop"];
const AFTER = 0.14;                 // silence between the stop and her next word
const table = () => JSON.parse(fs.readFileSync(TABLE, "utf8"));
const at = s => Math.round(s * SR);

function read(file, af) {
    const r = spawnSync("ffmpeg", ["-v", "error", "-nostdin", "-i", file].concat(af ? ["-af", af] : [], ["-ac", "1", "-ar", String(SR), "-f", "f32le", "-"]), { maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error("ffmpeg: " + String(r.stderr).slice(-200));
    return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3)));
}
function write(file, x) {
    const r = spawnSync("ffmpeg", ["-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_f32le", file], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) });
    if (r.status !== 0) throw new Error("ffmpeg: " + String(r.stderr).slice(-200));
}
const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
/* how loud she speaks in this take: the level of the louder half of it */
function voiceLevel(x) {
    const n = at(0.03), v = [];
    for (let i = 0; i + n <= x.length; i += n) v.push(rms(x, i, i + n));
    v.sort((p, q) => q - p);
    const top = v.slice(0, Math.ceil(v.length * 0.4));
    return Math.sqrt(top.reduce((s, r) => s + r * r, 0) / top.length);
}
/* a tear without the quiet it ends in: the cut is to stop dead */
function dense(x) {
    const n = at(0.01), v = [];
    for (let i = 0; i + n <= x.length; i += n) v.push(rms(x, i, i + n));
    const loud = Math.max.apply(null, v);
    let e = v.length;
    while (e > 1 && v[e - 1] < loud * 0.12) e--;
    return x.slice(0, e * n);
}
/* the same numbers every time: a file is not to change by itself */
function dice(seed) {
    let h = crypto.createHash("sha256").update(seed).digest().readUInt32LE(0);
    return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
}
const edge = (i, n, a, b) => Math.min(1, i / a, (n - 1 - i) / b);

/* her last syllable, stuck: the same grain again and again, closer together
   and coarser every time */
function stick(out, from, x, cut, len, level, rnd) {
    const w = at(0.058);
    let best = Math.max(0, cut - at(0.19)), loud = 0;
    for (let i = best; i + w <= cut; i += at(0.004)) { const r = rms(x, i, i + w); if (r > loud) { loud = r; best = i; } }
    if (!loud) return;
    let t = 0;
    for (let k = 0; t < len; k++) {
        const u = t / len, n = Math.round(w * (1 - 0.5 * u)), hold = 1 + Math.round(u * 9), step = Math.pow(2, -(9 - 5 * u)) * loud * 6;
        const g = level / loud * (1 - 0.55 * u), back = k > 1 && rnd() < 0.25;
        for (let i = 0; i < n; i++) {
            const o = from + at(t) + i;
            if (o >= out.length) return;
            const j = i - i % hold, s = x[best + (back ? n - 1 - j : j)];
            out[o] += Math.round(s / step) * step * g * edge(i, n, 40, 60);
        }
        t += n / SR + 0.006 + rnd() * 0.016 * (1 + 2 * u);
    }
}
/* a piece of one of the tears, chopped so that no two cuts sound the same */
function tear(out, from, len, level, which, rnd, tears) {
    const src = tears[which % TEARS.length], room = Math.max(0, src.length - at(len) - 1);
    const s0 = Math.floor(rnd() * room * 0.5), n = Math.min(at(len), out.length - from);
    const r = rms(src, s0, Math.min(src.length, s0 + n)) || 1, gate = [];
    for (let t = at(0.05 + rnd() * 0.05); t < n; ) { const c = at(0.012 + rnd() * 0.022); gate.push([t, t + c]); t += c + at(0.05 + rnd() * 0.11); }
    for (let i = 0; i < n; i++) {
        const shut = gate.find(g => i >= g[0] && i < g[1]);
        let v = src[(s0 + i) % src.length] * level / r * edge(i, n, 30, 90);
        if (shut) v *= 0.06;
        out[from + i] += v;
    }
}
/* one cut, as long as its bars; a closed passage tears, almost comes back
   with the first sound of what follows, and tears again */
function glitch(x, cut, next, bars, level, n, rnd, tears) {
    if (bars !== "closed") {
        const len = Math.min(0.86, 0.40 + 0.034 * bars), out = new Float32Array(at(len));
        stick(out, 0, x, cut, len * 0.62, level * 0.95, rnd);
        tear(out, at(0.075), len - 0.075, level * 0.72, n, rnd, tears);
        return out;
    }
    const a = 0.52, hush = 0.075, peek = 0.10, b = 0.62, out = new Float32Array(at(a + hush + peek + 0.03 + b));
    stick(out, 0, x, cut, a * 0.7, level * 0.95, rnd);
    tear(out, at(0.075), a - 0.075, level * 0.72, n, rnd, tears);
    if (next != null) {
        const o = at(a + hush), m = at(peek), s = next + at(0.03);
        for (let i = 0; i < m && s + i < x.length; i++) out[o + i] += x[s + i - i % 5] * 0.8 * edge(i, m, 80, 80);
    }
    const c = at(a + hush + (next == null ? 0 : peek + 0.03));
    tear(out, c, b, level * 0.8, n + 1, rnd, tears);
    return next == null ? out.subarray(0, c + at(b)) : out;
}

function punch(id, raw, wav, quiet) {
    const row = table()[id];
    if (!row) return false;
    const sum = crypto.createHash("sha256").update(fs.readFileSync(raw)).digest("hex").slice(0, 8);
    if (sum !== row.take) {
        if (!quiet) console.error("  ! " + id + ": дубль другой (" + sum + "), дырки размечены по " + row.take + ". Глитч не поставлен, размерь заново: tools/voice-holes.json");
        return false;
    }
    const x = read(raw), tears = TEARS.map(n => dense(read(path.join(DIR, n + ".mp3"), "highpass=f=110,lowpass=f=8200")));
    const level = voiceLevel(x), rnd = dice(id), parts = [];
    let from = 0;
    row.cuts.forEach((c, k) => {
        const cut = at(c[0]), next = c[1] == null ? null : at(c[1]), piece = x.slice(from, cut);
        for (let i = 0; i < at(0.004); i++) piece[piece.length - 1 - i] *= i / at(0.004);
        parts.push(piece, glitch(x, cut, next, c[2], level, (row.first || 0) + k, rnd, tears), new Float32Array(at(next == null ? 0.05 : AFTER)));
        from = next == null ? x.length : next;
    });
    if (from < x.length) parts.push(x.slice(from));
    const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    parts.forEach(p => { all.set(p, o); o += p.length; });
    write(wav, all);
    return true;
}
module.exports = { punch, table };
