/* ============================================================
   TERMINAL: SHATTERED — gameplay gifs for the pitch, shot by a script
   ------------------------------------------------------------
       node scripts/capture_pitch_gifs.mjs              all five and two stills, then the zip
       node scripts/capture_pitch_gifs.mjs 02 04        only these, then the zip
       node scripts/capture_pitch_gifs.mjs --zip        only the zip, from the gifs already there
       node scripts/capture_pitch_gifs.mjs 02 --draft   every fourth frame, a contact sheet instead of a gif
       node scripts/capture_pitch_gifs.mjs --zoom       the set for the deck, into pitch_assets/zoom/

   --zoom is the same film for a stream: the frames with the hall in them are
   lifted (LIFT below), the ones with code and windows stay as they are, and the
   gif starts at the frame that says the most, because a PDF or a preview shows
   only that one. The five gifs and the zip are not touched by it.

   Everything in the frames is the game itself: the script plays the local
   build in headless Chromium and presses the keys a player presses.

   A headless machine draws the hall at a few frames a second, so the page
   lives on a clock of our own (CLOCK below): between two pictures exactly
   1/20 s passes for the timers, the frames of the scene and the CSS
   animations, however long the picture takes. That is why the gifs are
   smooth. Film grain is off here and only here: it is new noise in every
   frame, and a gif cannot be small with it.

   Needs playwright and ffmpeg; with gifsicle the heavy takes stay at 1280 px. Nothing leaves this machine: every request
   that is not for the local server is refused.
   Results: pitch_assets/*.gif and pitch_assets/terminal_shattered_gameplay_gifs.zip
   (gitignored: they are for the deck, not for the site).
   ============================================================ */
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "pitch_assets");
const SAVES = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "pitch_saves.json"), "utf8"));
const W = 1280, H = 720, FPS = 20, MS = 1000 / FPS, MAX_MB = 6;
const argv = process.argv.slice(2);
const DRAFT = argv.includes("--draft"), ZOOM = argv.includes("--zoom"), LIT = path.join(OUT, "zoom");
/* the crop takes off the black edge of the tube: lifted, it would be a grey frame */
const TUBE = "crop=1200:676,scale=1280:720:flags=lanczos,setsar=1";
const LIFT = "format=yuv444p,eq=brightness=0.07:gamma=1.35:contrast=1.08,format=rgb24," + TUBE;
const ONLY = argv.filter(a => /^\d\d$/.test(a));

/* ---- the local build ---------------------------------------------------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
                ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
function serve() {
    const srv = http.createServer((q, r) => {
        const rel = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(ROOT, rel === "/" ? "index.html" : rel);
        if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
        fs.createReadStream(f).pipe(r);
    });
    return new Promise(ok => srv.listen(0, "127.0.0.1", () => ok(srv)));
}

/* ---- the clock ----------------------------------------------------------- */
/* Runs in the page before any of its scripts. Live until __cap.freeze(); after
   that time moves only by __cap.step(ms). */
function CLOCK() {
    const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), every: window.setInterval.bind(window) };
    let frozen = null, shift = 0, id = 1;
    const now = () => frozen === null ? real.now() - shift : frozen;
    const jobs = new Map(), frames = new Map();
    performance.now = now;
    const epoch = Date.now() - real.now();
    Date.now = () => Math.round(epoch + now());
    window.setTimeout = (f, ms, ...a) => { jobs.set(++id, { at: now() + (+ms || 0), n: id, f, a, every: 0 }); return id; };
    window.setInterval = (f, ms, ...a) => { jobs.set(++id, { at: now() + (+ms || 0), n: id, f, a, every: Math.max(1, +ms || 0) }); return id; };
    window.clearTimeout = window.clearInterval = n => { jobs.delete(n); };
    window.requestAnimationFrame = f => { frames.set(++id, f); return id; };
    window.cancelAnimationFrame = n => { frames.delete(n); };
    const call = (f, a) => { try { typeof f === "function" ? f(...a) : (0, eval)(f); } catch (e) { real.every && console.error("page " + (e && e.stack || e)); } };
    const next = t => { let b = null; for (const [k, j] of jobs) if (j.at <= t && (!b || j.at < b.j.at || (j.at === b.j.at && j.n < b.j.n))) b = { k, j }; return b; };
    const run = b => { if (b.j.every) b.j.at += b.j.every; else jobs.delete(b.k); call(b.j.f, b.j.a); };
    const draw = t => { const all = [...frames.values()]; frames.clear(); all.forEach(f => call(f, [t])); };
    real.every(() => { if (frozen !== null) return; const t = now(); for (let b = next(t), n = 0; b && n < 500; b = next(t), n++) { if (b.j.every) b.j.at = Math.max(b.j.at, t - b.j.every); run(b); } }, 4);
    const live = () => { if (frozen === null) draw(now()); real.raf(live); };
    real.raf(live);
    const held = new Set();
    const css = ms => document.getAnimations().forEach(a => {
        if (a.playState === "finished" || a.playState === "idle") { held.delete(a); return; }
        if (!held.has(a)) { held.add(a); a.pause(); if (a.currentTime === null) a.currentTime = 0; }
        const end = a.effect ? a.effect.getComputedTiming().endTime : 0, t = (+a.currentTime || 0) + ms;
        if (end !== Infinity && t >= end) { held.delete(a); a.finish(); } else a.currentTime = t;
    });
    window.__cap = {
        freeze() { if (frozen === null) frozen = now(); css(0); },
        async step(ms) {
            const to = frozen + ms;
            for (let b = next(to); b; b = next(to)) { frozen = Math.max(frozen, b.j.at); run(b); await null; }
            frozen = to;
            draw(to);
            css(ms);
            await new Promise(ok => real.raf(() => ok()));
        }
    };
    /* no real pointer lock: headless Chromium then sends itself mouse moves without end */
    let el = null;
    Object.defineProperty(Document.prototype, "pointerLockElement", { configurable: true, get() { return el; } });
    const tell = () => window.setTimeout(() => document.dispatchEvent(new Event("pointerlockchange")), 0);
    Element.prototype.requestPointerLock = function () { el = this; tell(); return Promise.resolve(); };
    Document.prototype.exitPointerLock = function () { if (el) { el = null; tell(); } };
    /* the grain of the last pass */
    const src = WebGLRenderingContext.prototype.shaderSource;
    WebGLRenderingContext.prototype.shaderSource = function (s, t) { return src.call(this, s, t.replace("* 0.045 * (1.0 + 0.6 * uMood)", "* 0.0")); };
}
/* a pointer to look at: a screenshot has none */
const HAND = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="26" viewBox="0 0 22 26"><path d="M2 1.5v18.2l4.7-4.3 3 7 3.6-1.6-3-6.8h6.5z" fill="#eafcff" stroke="#04121a" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

/* ---- one take ------------------------------------------------------------- */
class Take {
    constructor(page, dir) { this.p = page; this.dir = dir; this.n = 0; this.hall = []; this.open = 0; this.t = 0; this.at = [W * 0.55, H * 0.6]; this.on = false; }
    async start() {
        this.cdp = await this.p.context().newCDPSession(this.p);
        await this.p.evaluate(() => { window.__voidScale = 1; window.dispatchEvent(new Event("resize")); __cap.freeze(); });
        for (let i = 0; i < 3; i++) await this.step();
    }
    step() { return this.p.evaluate(ms => __cap.step(ms), MS); }
    /* time that is not in the gif: a cut. The hall is drawn small meanwhile, it is quicker */
    size(k) { return this.p.evaluate(k => { window.__voidScale = k; window.dispatchEvent(new Event("resize")); }, k); }
    async skip(sec) { await this.size(0.2); for (let i = 0; i < Math.round(sec * FPS); i++) await this.step(); await this.size(1); await this.step(); }
    async roll(sec) {
        for (let i = 0; i < Math.round(sec * FPS); i++) {
            await this.step();
            if (!DRAFT || this.t % 4 === 0) {
                const s = await this.cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
                fs.writeFileSync(path.join(this.dir, String(this.n++).padStart(4, "0") + ".png"), Buffer.from(s.data, "base64"));
                if (ZOOM) this.hall.push(await this.p.evaluate(() => { const g = document.getElementById("demoGame"); return g.dataset.stage === "void" || g.classList.contains("room-beat"); }));
            }
            this.t++;
        }
    }
    /* the frame a preview shows: the gif of the deck begins here */
    cover() { this.open = this.n; }
    async pointer(show) {
        await this.p.evaluate(([svg, on, x, y]) => {
            let c = document.getElementById("capHand");
            if (!c) { c = document.createElement("div"); c.id = "capHand"; c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none"; c.innerHTML = svg; document.documentElement.appendChild(c); }
            c.style.display = on ? "" : "none"; c.style.transform = `translate(${x}px,${y}px)`;
        }, [HAND, show, ...this.at]);
        this.on = show;
    }
    async move(x, y, sec) {
        const [x0, y0] = this.at, n = Math.max(1, Math.round(sec * FPS));
        for (let i = 1; i <= n; i++) {
            const k = i / n, e = k * k * (3 - 2 * k);
            this.at = [x0 + (x - x0) * e, y0 + (y - y0) * e];
            await this.p.mouse.move(...this.at);
            if (this.on) await this.pointer(true);
            await this.roll(1 / FPS);
        }
    }
    async box(sel) { const b = await this.p.locator(sel).first().boundingBox(); if (!b) throw new Error("не видно: " + sel); return b; }
    async click(sel, sec = 0.6, dx = 0.5, dy = 0.5) {
        const b = await this.box(sel);
        await this.move(b.x + b.width * dx, b.y + b.height * dy, sec);
        await this.p.mouse.down(); await this.roll(0.1); await this.p.mouse.up();
    }
    async type(text, sec = 0.07) { for (const c of text) { await this.p.keyboard.type(c); await this.roll(sec); } }
    /* the head turns, as a hand on the mouse turns it */
    async gaze(yaw, pitch, sec, between) {
        const pose = () => this.p.evaluate(() => VoidScene.pose()), from = await pose(), n = Math.max(1, Math.round(sec * FPS));
        for (let i = 1; i <= n + 2; i++) {
            const k = Math.min(1, i / n), e = k * k * (3 - 2 * k), q = await pose();
            const dy = from.yaw + (yaw - from.yaw) * e - q.yaw, dp = from.pitch + (pitch - from.pitch) * e - q.pitch, c = v => Math.max(-44, Math.min(44, v));
            await this.p.evaluate(([x, y]) => document.querySelector("#demoGame canvas").dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", bubbles: true, movementX: x, movementY: y })), [c(-dy * 380), c(-dp * 380)]);
            await this.roll(1 / FPS);
        }
    }
    /* until the game says so, on film or off it */
    async until(fn, arg, max = 12, film = false) {
        if (!film) await this.size(0.2);
        for (let i = 0; i < max * FPS; i++) {
            if (await this.p.evaluate(fn, arg)) { if (!film) { await this.size(1); await this.step(); } return; }
            await (film ? this.roll(1 / FPS) : this.step());
        }
        throw new Error("не дождался: " + fn);
    }
}
const stage = s => document.getElementById("demoGame").getAttribute("data-stage") === s;

/* into the game from a save, then to the desk */
async function resume(p, save, desk) {
    await p.evaluate(v => localStorage.setItem("ts_save", v), JSON.stringify(save));
    await p.reload(); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__voidScale = 0.25; document.querySelector('[data-action="pt-continue"]').click(); });
    await p.waitForFunction(stage, "void", { timeout: 30000 }); await p.waitForTimeout(900);
    if (!desk) return;
    await p.evaluate(() => VoidScene.direct({ x: 2.4, y: 1.62, z: -5.9, yaw: 0, pitch: -0.2 }, 0.01, true)); await p.waitForTimeout(300);
    await p.evaluate(() => VoidScene.release()); await p.waitForTimeout(250); await p.keyboard.press("KeyE");
    await p.waitForFunction(stage, "desk", { timeout: 30000 }); await p.waitForTimeout(1500);
}
async function command(p, line) { await p.focus("#dgTermIn").catch(() => {}); await p.keyboard.type(line); await p.keyboard.press("Enter"); await p.waitForTimeout(900); }

/* the hall without its hints: only what is in it */
const BARE = ".dg-void-help, .dg-void-objective, .dg-void-compass, .dg-void-use, .dg-void-journal, .dg-void-sub, .dg-jr-toast, .dg-pro-hint, .dg-voice-stop { visibility: hidden !important }";
async function sit(p, t) {
    await p.evaluate(() => VoidScene.direct({ x: 2.4, y: 1.62, z: -5.9, yaw: 0, pitch: -0.2 }, 0.01, true)); await t.skip(0.3);
    await p.evaluate(() => VoidScene.release()); await t.skip(0.25);
    await p.keyboard.press("KeyE");
    await t.until(stage, "desk"); await t.skip(1.4);
    await p.focus("#dgTermIn");
}
async function rise(p, t) {
    await p.evaluate(() => [...document.querySelectorAll(".os-panel button")].find(b => /esc/i.test(b.textContent)).click());
    await t.until(stage, "void"); await t.skip(1.6);
}
const bigger = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) document.querySelector('#dgEditor [data-ui-code="1"], .ed-head [data-ui-code="1"]').click(); }, n);
const picked = v => `#dgEdPop .pp-opt[data-v*="${v}"]`;

const SHOTS = {
    /* no gif: two pictures for the deck, the hall and the studio's mark */
    "00_stills": {
        query: "?skipPrologue=1", still: true,
        async play(p, t) {
            await resume(p, SAVES.conf, false);
            await p.addStyleTag({ content: BARE });
            await p.evaluate(() => VoidScene.direct({ x: 5.2, y: 1.62, z: -2.6, yaw: 0.72, pitch: 0.0 }, 0.01, true)); await p.waitForTimeout(500);
            await t.start(); await t.skip(1);
            const shot = n => p.screenshot({ path: path.join(ZOOM ? LIT : OUT, n) });
            await shot("still_hall.png");
            if (ZOOM) {
                /* the two instruments the third task is read from, then the desk with its windows apart */
                for (const id of ["gauge1", "gauge2"]) {
                    await p.evaluate(id => { VoidScene.direct({ x: id === "gauge1" ? -5.9 : 5.9, y: 1.62, z: id === "gauge1" ? -11 : -15 }, 0.01, true); }, id); await t.skip(0.3);
                    await p.evaluate(id => { const q = VoidScene.poseAt(id), k = id === "gauge1" ? -1 : 1; VoidScene.direct(Object.assign({}, q, { x: k * 6.75, z: id === "gauge1" ? -11 : -15, yaw: -k * Math.PI / 2, pitch: id === "gauge1" ? -0.2 : -0.13 }), 0.01, true); }, id); await t.skip(0.6);
                    await shot(id + ".png");
                }
                await p.evaluate(() => VoidScene.release()); await t.skip(0.3);
                await sit(p, t);
                for (const a of ["logs", "files", "system"]) { await p.evaluate(a => document.querySelector('.os-ico[data-app="' + a + '"]').click(), a); await t.skip(0.5); }
                await p.evaluate(() => {
                    const put = (c, x, y, w, h) => { const e = document.querySelector(".os-window" + c); if (e) Object.assign(e.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" }); };
                    put(".app-term", 10, 8, 610, 300); put(".app-system", 632, 8, 520, 300); put(".app-files", 10, 320, 500, 290); put(".app-logs", 522, 320, 630, 290);
                });
                await t.skip(0.6);
                await shot("still_voidos.png");
                for (const n of ["still_hall.png", "gauge1.png", "gauge2.png"]) { const f = path.join(LIT, n), g = f + ".lit.png"; ff(["-i", f, "-vf", LIFT, g]); fs.renameSync(g, f); }
                /* the studio's own trailer: the light and the mood the desktop build goes for */
                ff(["-ss", "62", "-i", path.join(ROOT, "assets/video/trailer.720.mp4"), "-frames:v", "1", "-vf", TUBE, path.join(LIT, "mood.png")]);
                return;
            }
            const q = await p.context().newPage();
            await q.goto(p.url().split("/index.html")[0] + "/index.html").catch(() => {});
            await q.setContent('<style>body{margin:0;background:transparent}img{display:block;width:1144px}</style><img src="/assets/crystalcore-logo.svg">');
            await q.waitForTimeout(600);
            await q.locator("img").screenshot({ path: path.join(OUT, "studio_mark.png"), omitBackground: true });
        }
    },
    /* the corridor of the prologue: the name on a door does not wait to be read */
    "01_prologue_glitch_doors": {
        async play(p, t) {
            await p.evaluate(() => { window.__voidScale = 0.25; });
            await p.click('[data-action="pt-play"]');
            await p.waitForFunction(stage, "diff", { timeout: 30000 });
            await p.click(".dg-diff-card.easy");
            await p.waitForFunction(() => VoidScene.stage() === "corridor", null, { timeout: 20000 });
            await p.keyboard.down("KeyW");
            await p.addStyleTag({ content: ".dg-intro-skip, .dg-pro-hint" + (ZOOM ? ", .dg-void-help" : "") + " { visibility: hidden !important }" });
            await p.waitForFunction(() => VoidScene.pose().z < -5.6, null, { timeout: 40000, polling: 50 });
            await t.start();
            await t.until(() => VoidScene.pose().z < -10.2, null, 6, true);
            await p.keyboard.up("KeyW");
            const at = await p.evaluate(() => { const d = VoidScene.qaState().doors[0], q = VoidScene.pose(); return [Math.atan2(q.x - d.x, q.z - d.z), Math.atan2(d.y - q.y, Math.hypot(d.x - q.x, d.z - q.z))]; });
            await t.gaze(at[0], at[1], 0.7);
            await t.until(() => VoidScene.qaAdvance === undefined || VoidScene.qaState().names[0].k > 0.05, null, 2, true);
            await t.roll(0.6); t.cover(); await t.roll(0.5);           // the light behind the glass, and somebody in it
            await p.keyboard.down("KeyW");
            await t.gaze(0, 0, 0.7);
            await t.roll(0.9);
        }
    },
    /* one word in a file, and the lamp in the hall is lit */
    "02_lamp_code_to_3d": {
        query: "?skipPrologue=1",
        async play(p, t) {
            await resume(p, SAVES.lamp, true);
            await command(p, "edit /opt/room/lamp.cfg");
            await bigger(p, 6);
            await t.start();
            t.at = [640, 380]; await t.pointer(true);
            await t.roll(0.4);
            await t.click("#dgEdView .ed-chip", 0.6);
            await t.roll(0.4);
            await t.click(picked("enabled"), 0.5);
            await t.roll(0.35);
            await t.click("#dgEdRun", 0.7);
            await t.roll(0.65);
            await t.pointer(false);
            await t.roll(3.4);
        }
    },
    /* the sign in the formula: the fans turn round and take the haze out */
    "03_fog_system_feedback": {
        query: "?skipPrologue=1",
        async play(p, t) {
            await resume(p, SAVES.fog, false);
            await p.addStyleTag({ content: BARE });
            const stand = () => p.evaluate(() => VoidScene.direct({ x: 3.2, y: 1.62, z: -3.2, yaw: 0.35, pitch: 0.02 }, 0.01, true));
            await stand(); await p.waitForTimeout(500);
            await t.start();
            await t.roll(1.1);                                          // the haze
            await sit(p, t);
            await p.keyboard.type("edit /opt/room/fog.py"); await p.keyboard.press("Enter"); await t.skip(0.9);
            await bigger(p, 6); await t.skip(0.2);
            t.at = [430, 420]; await t.pointer(true);
            t.cover();                                                  // the code itself
            await t.roll(0.25);
            await t.click("#dgEdView .ed-chip", 0.25);
            await t.roll(0.35);
            await t.click(picked("- 0"), 0.35);
            await t.roll(0.2);
            await t.click("#dgEdRun", 0.5);
            await t.roll(0.25);
            await t.pointer(false);
            await t.until(() => document.getElementById("demoGame").classList.contains("room-beat"));
            await t.skip(0.75);
            await t.roll(2.3);                                          // the fans, one after another
            await t.until(() => !document.getElementById("demoGame").classList.contains("room-beat"));
            await t.skip(0.6);
            await rise(p, t);
            await stand(); await t.skip(0.5);
            await t.roll(1.5);                                          // the same place, the air is clean
        }
    },
    /* a number in /etc/void.conf, and the walls move */
    "04_void_conf_reality_hack": {
        query: "?skipPrologue=1",
        async play(p, t) {
            await resume(p, SAVES.conf, true);
            await p.addStyleTag({ content: BARE });
            await command(p, "nano /etc/void.conf");
            await p.evaluate(() => { const w = document.querySelector(".app-editor"); w.querySelector(".win-max").click(); for (let i = 0; i < 5; i++) w.querySelector('[data-ui-code="1"]').click(); });
            await p.waitForTimeout(600);
            await p.evaluate(() => { const ta = document.querySelector(".np-area"), n = ta.value.split("\n").findIndex(l => /^room\.width/.test(l)); ta.scrollTop = Math.max(0, (n - 5) * parseFloat(getComputedStyle(ta).lineHeight)); ta.dispatchEvent(new Event("scroll")); });
            await t.start();
            t.at = [820, 420]; await t.pointer(true);
            const spot = await p.evaluate(() => {      // the number itself, by the layer under the text
                const walk = document.createTreeWalker(document.querySelector(".np-back"), NodeFilter.SHOW_TEXT);
                for (let n = walk.nextNode(); n; n = walk.nextNode()) {
                    const m = /room\.width\s*= /.exec(n.data);
                    if (!m) continue;
                    const r = document.createRange(), i = m.index + m[0].length;
                    r.setStart(n, i); r.setEnd(n, i + 2);
                    const q = r.getBoundingClientRect();
                    return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
                }
            });
            await t.roll(0.35);
            await t.move(spot.x, spot.y, 0.6);
            await p.mouse.dblclick(spot.x, spot.y);
            await t.roll(0.4);
            await t.type("28", 0.2);
            await t.roll(0.25);
            await t.click(".np-save", 0.6);
            await t.pointer(false);
            /* The game turns his head to the wall right away, from the chair. It
               reads better from beside that wall: the number goes back off film,
               he walks over, and the same change is filmed from there. */
            await t.until(() => VoidOS.world.room.w === 28);
            await t.skip(1.5);
            await t.until(() => !document.getElementById("demoGame").classList.contains("room-beat"));
            await t.skip(0.6);
            await rise(p, t);
            await p.evaluate(() => VoidOS.exec("set room.width 16"));
            await t.skip(4.2);
            await p.evaluate(() => VoidScene.direct({ x: -4.4, y: 1.62, z: -3.2, yaw: 0.62, pitch: -0.02 }, 0.01, true));
            await t.skip(0.4);
            await t.roll(0.45);
            await p.evaluate(() => VoidOS.exec("set room.width 28"));
            await t.roll(4.1);
        }
    },
    /* the desk: the memo on a comparison with the numbers from the hall, then the notes */
    "05_investigation_notes_ui": {
        query: "?skipPrologue=1",
        async play(p, t) {
            await resume(p, SAVES.notes, true);
            await p.evaluate(() => document.querySelector('.os-ico[data-app="files"]').click());
            await p.waitForTimeout(500);
            await p.evaluate(() => document.querySelector('.os-ico[data-app="system"]').click());
            await p.waitForTimeout(700);
            await t.start();
            t.at = [700, 460]; await t.pointer(true);
            await t.roll(0.7);
            await p.evaluate(() => VoidOS.exec("edit /opt/room/interlock.py"));
            await t.roll(0.6);
            await t.click("#dgEdMemoBtn", 0.5);
            await t.roll(0.3); t.cover(); await t.roll(2);
            await t.click(".os-journal", 0.7);
            await t.roll(1.3);
            for (let i = 0; i < 16; i++) { await p.evaluate(() => { const b = [...document.querySelectorAll(".dg-journal *")].find(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (b) b.scrollTop += 13; }); await t.roll(0.05); }
            await t.roll(0.7);
        }
    }
};

/* ---- frames to a gif -------------------------------------------------------- */
function ff(args) { const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y"].concat(args), { encoding: "utf8" }); if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr); }
const HAVE = spawnSync("gifsicle", ["--version"]).status === 0;
function gif(dir, dst) {
    /* finer first; the next ones only if the file is too heavy for a slide.
       [width, colours, dither, gifsicle --lossy]: gifsicle, if it is there, is
       what keeps a walk at full width, every pixel of which moves */
    const tries = HAVE ? [[W, 160, "bayer:bayer_scale=4", 0], [W, 128, "bayer:bayer_scale=5", 30], [W, 128, "bayer:bayer_scale=5", 80], [W, 96, "none", 80], [W, 96, "none", 160], [960, 96, "none", 90]]
                       : [[W, 160, "bayer:bayer_scale=4", 0], [W, 96, "bayer:bayer_scale=5", 0], [W, 64, "none", 0], [960, 96, "none", 0], [960, 48, "none", 0], [720, 64, "none", 0]];
    let made = "";
    for (const [w, colors, dither, lossy] of tries) {
        const raw = dst + ".raw.gif", key = [w, colors, dither].join();
        if (key !== made) {
            ff(["-framerate", String(FPS), "-i", path.join(dir, "%04d.png"), "-filter_complex",
                (w === W ? "" : "scale=" + w + ":-1:flags=lanczos,") + "split[a][b];[a]palettegen=max_colors=" + colors + ":stats_mode=diff[p];[b][p]paletteuse=dither=" + dither + ":diff_mode=rectangle",
                "-loop", "0", raw]);
            made = key;
        }
        if (lossy) { const r = spawnSync("gifsicle", ["-O3", "--lossy=" + lossy, raw, "-o", dst], { encoding: "utf8" }); if (r.status !== 0) throw new Error("gifsicle: " + r.stderr); }
        else fs.copyFileSync(raw, dst);
        const mb = fs.statSync(dst).size / 1048576;
        console.log("    " + w + " px, " + colors + " цветов, " + dither + (lossy ? ", lossy " + lossy : "") + ": " + mb.toFixed(2) + " МБ");
        if (mb <= MAX_MB) { fs.rmSync(raw, { force: true }); return mb; }
    }
    fs.rmSync(dst + ".raw.gif", { force: true });
    throw new Error("не ужался до " + MAX_MB + " МБ: " + dst);
}

/* the deck's gif: the hall lifted, the loop turned so that it begins at the cover */
function lift(dir, take) {
    const at = i => path.join(dir, String(i).padStart(4, "0") + ".png"), hall = take.hall.map((h, i) => h ? i : -1).filter(i => i >= 0), side = path.join(dir, "lit");
    if (hall.length) {
        fs.mkdirSync(path.join(side, "out"), { recursive: true });
        hall.forEach((i, k) => fs.copyFileSync(at(i), path.join(side, String(k).padStart(4, "0") + ".png")));
        ff(["-framerate", String(FPS), "-i", path.join(side, "%04d.png"), "-vf", LIFT, "-start_number", "0", path.join(side, "out", "%04d.png")]);
        hall.forEach((i, k) => fs.copyFileSync(path.join(side, "out", String(k).padStart(4, "0") + ".png"), at(i)));
        fs.rmSync(side, { recursive: true, force: true });
    }
    const turned = path.join(dir, "turned");
    fs.mkdirSync(turned);
    for (let i = 0; i < take.n; i++) fs.renameSync(at((i + take.open) % take.n), path.join(turned, String(i).padStart(4, "0") + ".png"));
    return turned;
}

const srv = await serve(), url = "http://127.0.0.1:" + srv.address().port;
fs.mkdirSync(ZOOM ? LIT : OUT, { recursive: true });
let bad = 0;
for (const [name, shot] of Object.entries(SHOTS)) {
    if (argv.includes("--zip") || (ONLY.length ? !ONLY.includes(name.slice(0, 2)) : ZOOM && name.startsWith("02"))) continue;      // the lamp is not in the deck
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pitch-")), t0 = Date.now();
    const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    try {
        const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: "ru-RU" })).newPage();
        const errs = [];
        p.on("pageerror", e => errs.push(e.message));
        await p.addInitScript(CLOCK);
        /* no sound in a gif: without the recordings the lines keep to the clock above */
        await p.route("**/*", r => { const u = r.request().url(); return (u.startsWith(url) && !/\.mp3(\?|$)|vo-manifest|vo\/manifest/.test(u)) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
        await p.goto(url + "/index.html" + (shot.query || "")); await p.waitForTimeout(1000);
        const take = new Take(p, dir);
        await shot.play(p, take);
        if (errs.length) { bad++; console.log("  ✗ ошибки страницы: " + errs.join(" | ")); }
        if (shot.still) { console.log(name + (ZOOM ? ": still_hall, gauge1, gauge2, still_voidos, mood" : ": still_hall.png, studio_mark.png")); continue; }
        console.log(name + ": " + take.n + " кадров, " + (take.t / FPS).toFixed(1) + " с игры, снято за " + Math.round((Date.now() - t0) / 1000) + " с");
        if (DRAFT) { ff(["-framerate", "5", "-i", path.join(dir, "%04d.png"), "-vf", "scale=426:-1,tile=5x" + Math.ceil(take.n / 5), "-frames:v", "1", path.join(OUT, name + ".draft.png")]); continue; }
        if (ZOOM) gif(lift(dir, take), path.join(LIT, name + ".gif"));
        else gif(dir, path.join(OUT, name + ".gif"));
    } catch (e) { bad++; console.log("  ✗ " + name + ": " + e.message.slice(0, 400)); }
    finally { await b.close(); if (process.env.KEEP) { fs.rmSync(process.env.KEEP + name, { recursive: true, force: true }); fs.cpSync(dir, process.env.KEEP + name, { recursive: true }); } fs.rmSync(dir, { recursive: true, force: true }); }
}
srv.close();
if (!DRAFT && !ZOOM) {
    const zip = path.join(OUT, "terminal_shattered_gameplay_gifs.zip"), gifs = Object.keys(SHOTS).filter(n => !SHOTS[n].still).map(n => n + ".gif").filter(f => fs.existsSync(path.join(OUT, f)));
    fs.rmSync(zip, { force: true });
    const r = spawnSync("python3", ["-c", "import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)\n[z.write(f) for f in sys.argv[2:]]\nz.close()", zip].concat(gifs), { cwd: OUT, encoding: "utf8" });
    if (r.status !== 0) throw new Error(r.stderr);
    console.log("архив: " + path.relative(ROOT, zip) + ", гифок " + gifs.length + ", " + (fs.statSync(zip).size / 1048576).toFixed(1) + " МБ");
}
process.exitCode = bad ? 1 : 0;
