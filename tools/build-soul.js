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
        drift = drift * 0.6 + jit(rough * 0.32);
        const h = w / 2 * (1 + jit(0.3)) * (i === 0 || i === n ? 0.72 : 1);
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

/* ---------------- the crystal ----------------
   A six-sided prism with a point at each end, standing straight: the corners
   are a real solid's, turned by TURN and seen from above by LOOK. */
const AXIS = 128, TURN = -79, LOOK = 0.42;
const ring = (y, R) => [0, 1, 2, 3].map(k => {
    const a = (TURN + 60 * k) * Math.PI / 180;
    return [AXIS + R * Math.sin(a), y + R * LOOK * Math.cos(a)];
});
const to = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const on = (p, q, y) => to(p, q, (y - p[1]) / (q[1] - p[1]));                        // a point of an upright edge
const T = [AXIS, 10], Z = [AXIS, 410];
const [A, B, C, D] = ring(98, 50), [E, F, G, H_] = ring(280, 46);
const P = {
    T, A, B, C, D, E, F, G, H: H_, Z,
    b1: to(B, T, 0.2), b2: to(B, C, 0.26), b3: on(B, F, B[1] + 30), b4: to(B, A, 0.36),    // the front corner, rubbed to a facet
    n1: on(A, E, 162), n2: [91, 174], n3: [88, 191], n4: on(A, E, 208),              // where the piece is missing
    k1: [100, 180], k2: [97, 198]                                                   // and how deep it broke
};
const FACES = {      // corners, tone, how much of it, where the light inside shows
    topL:  { c: "T A b4 b1",            o: 0.17, d: [-30, 0], l: 0.55 },
    topM:  { c: "T b1 b2 C",            o: 0.05, d: [0, -14], l: 0.8 },
    topR:  { c: "T C D",                o: 0.26, d: [28, 0], l: 0.4 },
    gem:   { c: "b1 b2 b3 b4",          o: 0.34, d: [-14, -30], l: 0.9 },
    left1: { c: "A b4 b3 k1 n2 n1",     o: 0.13, d: [-39, 14], l: 0.7 },
    left2: { c: "k1 b3 F E n4 k2",      o: 0.12, d: [-39, 14], l: 0.8 },
    chip1: { c: "n1 n2 k1",             o: 0.3, d: [-34, 0], l: 0.9 },
    chip2: { c: "n2 n3 k2 k1",          o: 0.42, d: [-40, 0], l: 1 },
    chip3: { c: "n3 n4 k2",             o: 0.26, d: [-46, 0], l: 0.9 },
    mid:   { c: "b2 C G F b3",          o: 0.03, d: [0, 0], l: 1 },
    right: { c: "C D H G",              o: 0.18, d: [34, -18], l: 0.75 },
    botL:  { c: "E F Z",                o: 0.21, d: [-28, 34], l: 0.6 },
    botM:  { c: "F G Z",                o: 0.07, d: [0, 34], l: 0.8 },
    botR:  { c: "G H Z",                o: 0.28, d: [24, 22], l: 0.4 }
};
const pts = s => s.split(" ").map(k => P[k]);
const EDGES = [      // from, to, light on it, width
    ["C", "D", 0.4, 2.1], ["G", "H", 0.25, 2.1], ["T", "C", 0.45, 2.2], ["G", "Z", 0.35, 2.2],
    ["T", "D", 0.7, 3.1], ["D", "H", 0.45, 3.1], ["H", "Z", 0.35, 3.2], ["C", "G", 0.5, 2.7],
    ["E", "F", 0.5, 2.3], ["F", "G", 0.4, 2.2], ["F", "Z", 0.55, 2.5],
    ["A", "b4", 0.8, 2.5], ["b2", "C", 0.6, 2.3], ["T", "b1", 0.75, 2.6], ["b3", "F", 0.85, 3],
    ["b1", "b2", 0.8, 1.7], ["b2", "b3", 0.7, 1.7], ["b3", "b4", 0.7, 1.7], ["b4", "b1", 0.9, 1.7],
    ["T", "A", 0.95, 3.5], ["A", "n1", 0.9, 3.5], ["n4", "E", 0.8, 3.5], ["E", "Z", 0.65, 3.5],
    ["n1", "k1", 0.4, 1.3], ["n2", "k1", 0.6, 1.2], ["k1", "k2", 0.7, 1.5], ["n3", "k2", 0.5, 1.2], ["k2", "n4", 0.4, 1.3],
    ["n1", "n2", 0.85, 2.1], ["n2", "n3", 0.95, 2.2], ["n3", "n4", 0.8, 2.1]
];
let body = "";
for (const k in FACES) body += fill(flat(pts(FACES[k].c)), "#8fd8d0", FACES[k].o);
/* light lying on the glass, along the edges: the long wedge of the logo's left side, and its answers */
body += plane([[83, 218], [90, 208], [101, 262], [106, 294], [97, 292], [85, 280]], 0.24) + plane([[85, 224], [89, 216], [97, 276], [91, 276]], 0.26);
body += plane([[122, 28], [107, 98], [98, 104], [86, 98]], 0.2) + plane([[117, 40], [97, 99], [89, 96]], 0.2);
body += plane([[165, 114], [174, 100], [172, 176], [164, 214]], 0.13);
body += plane([[122, 124], [131, 124], [123, 184], [116, 198], [116, 152]], 0.1);
body += plane([[87, 296], [109, 306], [122, 380], [123, 394]], 0.12);
body += plane([[111, 104], [119, 118], [111, 140], [103, 116]], 0.3);
EDGES.forEach(e => { body += edge(P[e[0]], P[e[1]], e[2], e[3]); });
[["T", 3.3], ["A", 2.9], ["b1", 1.7], ["b2", 1.3], ["b3", 1.7], ["b4", 1.5], ["n2", 1.8], ["n4", 1.8], ["E", 2.6], ["F", 2.1], ["Z", 3.2], ["D", 2.6], ["C", 1.6], ["H", 1.9], ["G", 1.4]].forEach(v => { body += worn(P[v[0]], v[1]); });

/* ---------------- what burns inside ---------------- */
const CRACK = [[100, 180], [110, 189], [108, 198], [122, 210], [119, 220], [135, 233], [132, 243], [143, 256]];
const BRANCH = [[122, 210], [130, 203], [133, 192]];
const line = (p, w, c, o) => '<path fill="none" stroke="' + c + '" stroke-opacity="' + o + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="round" d="M' + p.map(q => f(q[0]) + " " + f(q[1])).join("L") + '"/>';
let light = "", defs = '<radialGradient id="h"><stop offset="0" stop-color="#eafffb" stop-opacity=".95"/><stop offset=".22" stop-color="#a6f3e8" stop-opacity=".7"/><stop offset=".55" stop-color="#4fb9b4" stop-opacity=".3"/><stop offset="1" stop-color="#1d6a70" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="c"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#d9fff8" stop-opacity=".85"/><stop offset="1" stop-color="#8ff0e4" stop-opacity="0"/></radialGradient>' +
    '<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>';
for (const k in FACES) {
    const F = FACES[k], x = 135 + F.d[0], y = 202 + F.d[1];
    defs += '<clipPath id="' + k + '"><path d="' + flat(pts(F.c)) + '"/></clipPath>';
    light += '<g clip-path="url(#' + k + ')" opacity="' + F.l + '"><g><ellipse cx="' + x + '" cy="' + y + '" rx="42" ry="152" fill="url(#h)"/><ellipse cx="' + x + '" cy="' + y + '" rx="9" ry="78" fill="url(#c)"/></g></g>';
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
    "shard-1.svg": page(shard([[54, 154], [65, 169], [62, 194], [52, 211], [43, 194], [44, 168]], [54, 179], [0, 2, 3, 5])),
    "shard-2.svg": page(shard([[47, 98], [55, 116], [47, 135], [39, 116]], [48, 119], [0, 1, 2, 3], 0.14)),
    "shard-3.svg": page(shard([[200, 304], [208, 322], [200, 344], [192, 322]], [201, 325], [0, 1, 2, 3], 0.14))
};
fs.mkdirSync(OUT, { recursive: true });
for (const n in files) { fs.writeFileSync(path.join(OUT, n), files[n]); console.log(n, files[n].length); }
