#!/usr/bin/env node
/* The sounds of the smoke on Bare Core: tools/air/*.mp3 → assets/audio/sfx/air.js

       node tools/pack-air.js

   Coughs of three weights in the operator's own voice: text-to-speech with
   VOICES.neikon and the settings of tools/gen-vo.js, the text being a tag and
   small sounds («[coughs] Кха. Кха-кха. Кхм.»), so the man who coughs is the man
   who speaks. Heavy breathing through cloth and two beds of strings are made as
   sound effects (no words in them). They are cut to the sound itself, brought to one loudness and packed into one script, because a
   page opened from disk (file://) may load a script and may not fetch an mp3.
   js/core/22-game-audio.js (THE CHEST) loads it when Bare Core needs it and
   nobody else pays for it.

   `hits`: when each cough of a clip lands, in seconds. The picture moves with
   them. Needs ffmpeg. */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const SRC = path.join(__dirname, "air"), OUT = path.join(__dirname, "..", "assets", "audio", "sfx", "air.js"), SR = 44100;
/* rms: the loudest 0.2 s of the clip, dBFS. The hand is over his mouth: the top is taken off. */
const CLIPS = {
    cough1a: { rms: -17, low: 6500 }, cough1b: { rms: -17, low: 6500 }, cough1c: { rms: -17, low: 6500 },
    cough2a: { rms: -14, low: 7500 }, cough2b: { rms: -14, low: 7500 },
    cough3a: { rms: -13, low: 8500 }, cough3b: { rms: -13, low: 8500 },
    breath:  { rms: -18, low: 7000, loop: true },
    strings: { rms: -16, low: 6000, loop: true, high: 110 },
    strain:  { rms: -18, low: 9000, loop: true, high: 300 }
};
const run = function (args, input) { return cp.execFileSync("ffmpeg", ["-v", "error"].concat(args), { input: input, maxBuffer: 1 << 28 }); };
const floats = function (b) { return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const raw = ["-f", "f32le", "-ar", String(SR), "-ac", "1"];

/* the loudness of every 10 ms */
function levels(x, win) {
    const hop = Math.round(SR * 0.01), n = Math.round(SR * win), out = [];
    for (let i = 0; i + n <= x.length; i += hop) { let s = 0; for (let k = i; k < i + n; k++) s += x[k] * x[k]; out.push(Math.sqrt(s / n)); }
    return out;
}
function hitsOf(x) {
    const e = levels(x, 0.02), top = Math.max.apply(null, e), out = [];
    for (let i = 0; i < e.length; i++) {
        const before = i > 4 ? Math.min.apply(null, e.slice(Math.max(0, i - 9), i - 2)) : 0;
        if (e[i] > top * 0.22 && e[i] > before * 2.6 && (!out.length || i * 0.01 - out[out.length - 1] > 0.26)) out.push(+(i * 0.01).toFixed(2));
    }
    return out;
}
const clips = {};
Object.keys(CLIPS).forEach(function (name) {
    const o = CLIPS[name];
    let x = floats(run(["-i", path.join(SRC, name + ".mp3"), "-af", "highpass=f=" + (o.high || 85) + ",lowpass=f=" + o.low].concat(raw, ["-"])));
    if (!o.loop) {                                              // the silence round it goes
        const e = levels(x, 0.02), lim = Math.max.apply(null, e) * 0.012;
        let a = 0, b = e.length - 1;
        while (e[a] < lim) a++;
        while (e[b] < lim) b--;
        x = x.slice(Math.max(0, a - 1) * SR * 0.01, Math.min(x.length, (b + 6) * SR * 0.01));
        const f = Math.round(SR * 0.05);
        for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f;
    }
    const g = Math.pow(10, o.rms / 20) / Math.max.apply(null, levels(x, 0.2)), y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) y[i] = x[i] * g;
    const mp3 = run(raw.concat(["-i", "-", "-af", "alimiter=limit=0.89:attack=1:release=40:level=false", "-ac", "1", "-b:a", o.loop ? "72k" : "80k", "-f", "mp3", "-"]), Buffer.from(y.buffer));
    clips[name] = { sec: +(x.length / SR).toFixed(2), mp3: mp3.toString("base64") };
    if (!o.loop) clips[name].hits = hitsOf(x);
    console.log(name.padEnd(8), clips[name].sec + " s", Math.round(mp3.length / 1024) + " KB", clips[name].hits ? "hits " + clips[name].hits.join(" ") : "loop", "gain " + (20 * Math.log10(g)).toFixed(1) + " dB");
});
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, "/* made by tools/pack-air.js from tools/air/*.mp3: do not edit */\nwindow.__airPack = " + JSON.stringify(clips) + ";\n");
console.log("→ assets/audio/sfx/air.js", Math.round(fs.statSync(OUT).size / 1024) + " KB");
