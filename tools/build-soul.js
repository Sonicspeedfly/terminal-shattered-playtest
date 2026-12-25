/* ============================================================
   The soul crystal of the title screen, drawn in the hand of the studio's
   logo (assets/brand-mark.svg): uneven strokes in a few flat tones, hollow
   faces, worn white corners. Same seed, same drawing.

     node tools/build-soul.js        writes assets/soul/*.svg

     light.svg    what burns inside, bent anew by every face, and the crack
     body.svg     the faces and the edges, over the light
     shard-1..3   the piece that broke off, and two chips

   All five share one sheet (W x H), so they lie on each other as they are.
   Nothing moves in the files: styles.css, .boot-crystal, moves whole layers.
   ============================================================ */
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "assets", "soul");
const W = 240, H = 420;

let seed = 20;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const jit = a => (rnd() * 2 - 1) * a;
const f = n => String(Math.round(n * 10) / 10);

/* a closed line through the points, corners rounded as a brush rounds them */
function soft(p) {
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = p.length;
    const s = mid(p[n - 1], p[0]);
    let d = "M" + f(s[0]) + " " + f(s[1]);
    for (let i = 0; i < n; i++) { const m = mid(p[i], p[(i + 1) % n]); d += "Q" + f(p[i][0]) + " " + f(p[i][1]) + " " + f(m[0]) + " " + f(m[1]); }
    return d + "Z";
}
const flat = p => "M" + p.map(q => f(q[0]) + " " + f(q[1])).join("L") + "Z";

/* one pull of the brush from a to b; t0..t1 is the part of the way it covers */
function pull(a, b, w, rough, t0, t1) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
    const n = Math.max(3, Math.round(len * (t1 - t0) / 5)), L = [], R = [];
    let drift = 0;
    for (let i = 0; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n;
        drift = drift * 0.6 + jit(rough * 0.5);
        const h = w / 2 * (1 + jit(0.36)) * (i === 0 || i === n ? 0.72 : 1);
        const x = a[0] + dx * t + nx * drift, y = a[1] + dy * t + ny * drift;
        L.push([x + nx * h, y + ny * h]);
        R.unshift([x - nx * h, y - ny * h]);
    }
    return soft(L.concat(R));
}

const TONE = { deep: "#4b7e82", mid: "#8dc3bf", pale: "#d3f3ee", white: "#fbfffe" };
const fill = (d, c, o) => '<path fill="' + c + '" fill-opacity="' + o + '" d="' + d + '"/>';

/* an edge: a wide dull pull, the stroke itself, and light on part of it */
function edge(a, b, lit, w) {
    const at = rnd() * 0.35, to = at + 0.3 + rnd() * 0.35;
    return fill(pull(a, b, w * 1.55, 1.1, -0.01, 1.01), TONE.deep, 0.4) +
           fill(pull(a, b, w, 1.1, 0, 1), TONE.mid, f(0.55 + lit * 0.4)) +
           (lit > 0.25 ? fill(pull(a, b, w * 0.55, 0.7, at, Math.min(1, to)), TONE.pale, f(0.35 + lit * 0.6)) : "");
}
/* a plane of light: straight sides, but no ruler */
function plane(p, o) {
    const q = [];
    p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
        for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n + jit(0.9), a[1] + (b[1] - a[1]) * k / n + jit(0.9)]);
    });
    return fill(soft(q), TONE.pale, o);
}
/* a corner rubbed white */
function worn(p, r) {
    const q = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + jit(0.3); q.push([p[0] + Math.cos(a) * r * 0.85 * (0.7 + rnd() * 0.5), p[1] + Math.sin(a) * r * 1.35 * (0.7 + rnd() * 0.5)]); }
    return fill(soft(q), TONE.white, 0.92);
}
const page = (body, defs) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W * 2 + '" height="' + H * 2 + '">' +
    (defs ? "<defs>" + defs + "</defs>" : "") + body + "</svg>\n";

/* ---------------- the crystal ---------------- */
const P = {
    T: [148, 10], A: [93, 102], B: [123, 132], C: [159, 110], D: [181, 64],
    n1: [88, 152], n2: [103, 168], n3: [98, 197], n4: [81, 222],             // where the piece is missing
    k1: [115, 176], k2: [109, 208],                                         // and how deep it broke
    E: [75, 284], F: [111, 320], G: [152, 298], H: [177, 236], Z: [117, 411],
    J: [117, 236], S: [133, 308]
};
const FACES = {      // corners, tone, how much of it, where the light inside shows
    topL:  { c: "T A B",                o: 0.16, d: [-20, 8], l: 0.5 },
    topM:  { c: "T B C",                o: 0.05, d: [6, -14], l: 0.75 },
    topR:  { c: "T C D",                o: 0.24, d: [30, 0], l: 0.4 },
    left1: { c: "A B k1 n2 n1",         o: 0.13, d: [-29, 18], l: 0.6 },
    left2: { c: "k1 B J F E n4 k2",     o: 0.11, d: [-29, 18], l: 0.8 },
    chip1: { c: "n1 n2 k1",             o: 0.3, d: [-20, 0], l: 0.9 },
    chip2: { c: "n2 n3 k2 k1",          o: 0.42, d: [-24, 0], l: 1 },
    chip3: { c: "n3 n4 k2",             o: 0.26, d: [-30, 0], l: 0.9 },
    mid:   { c: "B C G S J",            o: 0.03, d: [0, 0], l: 1 },
    fork:  { c: "J S F",                o: 0.2, d: [-7, 40], l: 0.85 },
    right: { c: "C D H G",              o: 0.17, d: [31, -22], l: 0.7 },
    botL:  { c: "E F Z",                o: 0.2, d: [-34, 34], l: 0.6 },
    botM:  { c: "F S G Z",              o: 0.07, d: [2, 36], l: 0.8 },
    botR:  { c: "G H Z",                o: 0.27, d: [20, 20], l: 0.4 }
};
const pts = s => s.split(" ").map(k => P[k]);
const EDGES = [      // from, to, light on it, width
    ["C", "D", 0.35, 2.2], ["G", "H", 0.2, 2.2], ["T", "C", 0.4, 2.2], ["G", "Z", 0.3, 2.2],
    ["T", "D", 0.75, 3.2], ["D", "H", 0.4, 3.2], ["H", "Z", 0.3, 3.4], ["C", "G", 0.45, 2.7],
    ["E", "F", 0.45, 2.5], ["F", "S", 0.3, 2], ["S", "G", 0.3, 2], ["J", "S", 0.6, 2], ["F", "Z", 0.5, 2.6],
    ["A", "B", 0.8, 2.7], ["B", "C", 0.6, 2.4], ["T", "B", 0.7, 2.7], ["B", "F", 0.85, 3.3],
    ["T", "A", 0.95, 3.8], ["A", "n1", 0.9, 3.8], ["n4", "E", 0.75, 3.8], ["E", "Z", 0.6, 3.8],
    ["n1", "k1", 0.4, 1.4], ["n2", "k1", 0.6, 1.3], ["k1", "k2", 0.7, 1.6], ["n3", "k2", 0.5, 1.3], ["k2", "n4", 0.4, 1.4],
    ["n1", "n2", 0.85, 2.2], ["n2", "n3", 0.95, 2.4], ["n3", "n4", 0.8, 2.2]
];
let body = "";
for (const k in FACES) body += fill(flat(pts(FACES[k].c)), "#8fd8d0", FACES[k].o);
/* light lying on the glass: the long wedge of the logo's left side, and its answers */
body += plane([[80, 240], [87, 226], [103, 288], [108, 314], [97, 303], [84, 276]], 0.26) + plane([[82, 246], [87, 238], [98, 290], [92, 288]], 0.3);
body += plane([[143, 24], [121, 82], [113, 116], [100, 103]], 0.17) + plane([[139, 32], [118, 76], [108, 98], [102, 101]], 0.22);
body += plane([[164, 108], [178, 78], [176, 150], [167, 190]], 0.12);
body += plane([[129, 134], [139, 128], [130, 214], [124, 226]], 0.1);
body += plane([[84, 300], [108, 324], [113, 372], [112, 388]], 0.12);
EDGES.forEach(e => { body += edge(P[e[0]], P[e[1]], e[2], e[3]); });
[["T", 3.4], ["A", 3.2], ["B", 2.4], ["n2", 2.2], ["n4", 2], ["E", 2.6], ["F", 2.3], ["Z", 3.2], ["D", 2.6], ["C", 1.6], ["H", 1.8]].forEach(v => { body += worn(P[v[0]], v[1]); });

/* ---------------- what burns inside ---------------- */
const CRACK = [[115, 176], [124, 184], [121, 194], [134, 206], [131, 217], [146, 230], [143, 240], [152, 254]];
const BRANCH = [[134, 206], [142, 200], [145, 188]];
const line = (p, w, c, o) => '<path fill="none" stroke="' + c + '" stroke-opacity="' + o + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="round" d="M' + p.map(q => f(q[0]) + " " + f(q[1])).join("L") + '"/>';
let light = "", defs = '<radialGradient id="h"><stop offset="0" stop-color="#eafffb" stop-opacity=".95"/><stop offset=".22" stop-color="#a6f3e8" stop-opacity=".7"/><stop offset=".55" stop-color="#4fb9b4" stop-opacity=".3"/><stop offset="1" stop-color="#1d6a70" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="c"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#d9fff8" stop-opacity=".85"/><stop offset="1" stop-color="#8ff0e4" stop-opacity="0"/></radialGradient>' +
    '<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>';
for (const k in FACES) {
    const F = FACES[k], x = 134 + F.d[0], y = 204 + F.d[1];
    defs += '<clipPath id="' + k + '"><path d="' + flat(pts(F.c)) + '"/></clipPath>';
    light += '<g clip-path="url(#' + k + ')" opacity="' + F.l + '"><g transform="rotate(5 ' + x + " " + y + ')"><ellipse cx="' + x + '" cy="' + y + '" rx="44" ry="150" fill="url(#h)"/><ellipse cx="' + x + '" cy="' + y + '" rx="9" ry="78" fill="url(#c)"/></g></g>';
}
light += '<g filter="url(#b)">' + line(CRACK, 5, "#a6fff2", 0.5) + "</g>" + line(CRACK, 1.3, "#f4fffd", 0.9) + line(BRANCH, 0.9, "#e2fffa", 0.75);

/* ---------------- what came off ---------------- */
function shard(outer, mid, spokes, o) {
    let s = fill(flat(outer), "#8fd8d0", o || 0.2);
    outer.forEach((p, i) => { s += edge(p, outer[(i + 1) % outer.length], 0.4 + rnd() * 0.55, 2.4); });
    spokes.forEach(i => { s += edge(mid, outer[i], 0.55, 1.9); });
    return s + worn(outer[0], 2) + worn(mid, 1.6);
}
const files = {
    "light.svg": page(light, defs), "body.svg": page(body),
    "shard-1.svg": page(shard([[60, 146], [73, 164], [67, 193], [49, 220], [36, 188], [43, 160]], [54, 176], [0, 2, 3, 5])),
    "shard-2.svg": page(shard([[46, 92], [55, 110], [45, 130], [37, 112]], [47, 111], [0, 2, 3], 0.14)),
    "shard-3.svg": page(shard([[199, 306], [206, 322], [193, 350], [187, 328]], [197, 324], [0, 2, 3], 0.14))
};
fs.mkdirSync(OUT, { recursive: true });
for (const n in files) { fs.writeFileSync(path.join(OUT, n), files[n]); console.log(n, files[n].length); }
