/* ============================================================
   Two builds on one site (playtest/editions.js explains what for)

     node tools/two-editions.js <usual> <new> <folder>

   <usual>, <new>  git revisions; <folder> is emptied of nothing: it must
   not exist yet. The result:

     index.html …      the usual build, untouched but for one script
     next.html         the new build's page
     next/…            its scripts and styles, only those that differ
     assets/ voice/    shared; what the new build adds is added
     analytics.html, serve.js, tools/   the new build's: they read both
   ============================================================ */
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");

const [usual, fresh, out] = process.argv.slice(2);
if (!usual || !fresh || !out) { console.error("node tools/two-editions.js <usual> <new> <folder>"); process.exit(1); }
if (fs.existsSync(out)) { console.error(out + " already exists"); process.exit(1); }

const git = (...a) => execFileSync("git", a, { maxBuffer: 1 << 29 });
const tree = rev => {
    const t = {};
    git("ls-tree", "-r", "-z", rev).toString("utf8").split("\0").forEach(l => {
        const m = /^(\d+) blob (\w+)\t(.+)$/.exec(l);
        if (m) t[m[3]] = m[2];
    });
    return t;
};
const put = (file, data) => { const p = path.join(out, file); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
const blob = sha => git("cat-file", "blob", sha);

fs.mkdirSync(out, { recursive: true });
execFileSync("sh", ["-c", 'git archive "$1" | tar -x -C "$2"', "sh", usual, out]);
fs.rmSync(path.join(out, "next"), { recursive: true, force: true });

const a = tree(usual), b = tree(fresh);
const moved = [], shared = [];
Object.keys(b).forEach(f => {
    if (a[f] === b[f] || f === "index.html" || f === "README.md" || /^(docs|\.github)\//.test(f)) return;
    if (/^(assets|voice|tools)\//.test(f) || f === "serve.js" || f === "analytics.html" || f === "playtest/editions.js") {
        put(f, blob(b[f]));
        if (/^(assets|voice)\//.test(f)) shared.push((a[f] ? "~ " : "+ ") + f);
        return;
    }
    if (/^(js|playtest)\/|\.(css|js)$/.test(f)) { put("next/" + f, blob(b[f])); moved.push(f); }
    else console.warn("left out: " + f);
});

/* a page of the new build finds its own scripts in next/, the rest where it was */
const point = html => html.replace(/\b(src|href)="(?:\.\/)?([^":?#]+)"/g, (all, k, f) => moved.includes(f) ? k + '="next/' + f + '"' : all);
const EDITIONS = '<script src="playtest/editions.js" defer></script>\n';
const withSwitch = html => {
    const s = html.replace(/(<script src="[^"]*playtest\/playtest\.js" defer><\/script>\n)/, "$1" + EDITIONS);
    if (s === html) throw new Error("no place for editions.js");
    return s;
};
const old = blob(a["index.html"]).toString("utf8");
put("index.html", old.includes("playtest/editions.js") ? old : withSwitch(old));
put("next.html", withSwitch(point(blob(b["index.html"]).toString("utf8")))
    .replace("<head>\n", '<head>\n<script>window.__EDITION = "next";</script>\n'));
put("analytics.html", point(blob(b["analytics.html"]).toString("utf8")));

/* the usual build plays from the same voice list: nothing may go missing from it */
const list = rev => { try { return Object.keys(JSON.parse(git("show", rev + ":assets/audio/vo/manifest.json")).lines); } catch (e) { return []; } };
const now = new Set(list(fresh)), lost = list(usual).filter(k => !now.has(k));
if (lost.length) { console.error("the new voice list lacks lines of the usual build:\n" + lost.join("\n")); process.exit(1); }

console.log("in next/ (" + moved.length + "):\n  " + moved.join("\n  "));
if (shared.length) console.log("shared, added or changed (" + shared.length + "):\n  " + shared.join("\n  "));
