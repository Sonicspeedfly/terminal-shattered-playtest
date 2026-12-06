/* ============================================================
   TERMINAL: SHATTERED — trailer at load, old broadcast as an egg
   ------------------------------------------------------------
   After «НОВАЯ ИГРА» the fake loader climbs to 24% and an unscheduled
   carrier hijacks it: the loader jitters and splits into colour, the
   whole screen breaks like glass and falls toward the viewer, and the
   trailer switches on behind it the way a CRT does — a line, then the
   picture. When it ends (or ESC / Enter) the picture collapses back
   into a dot and the loader dies into the usual kernel panic.

   The old five-act jury broadcast (16-jury-intro.js, «CH-104») is not
   gone — it is the thing you stumble on:
     • during the trailer the signal jams twice and a red CH-104 tag
       flickers in the corner for a few seconds — click it;
     • in the menu a «CH-104 · EXTERNAL CARRIER» ghost surfaces now and
       then at the edge of the screen — click it;
     • or type 104 in the menu or during the trailer.
   Each one shatters what is on screen (the trailer's frame, or the
   menu itself) and the old broadcast plays in its place.
   ?intro=legacy opens it straight away for a rehearsal.

   Copies: 1080p from this machine or the LAN, 720p or 480p over the
   internet by the browser's own link estimate; ?trailer=hd|720|480
   forces one. Built by assets/build-media.js from assets/video/trailer.mp4.
   If the signal never arrives, the loader just goes on, as before.

   Respects the a11y epilepsy mode and prefers-reduced-motion: no
   glass, no flashes, no jams — fades instead.

   Part 16b of the deck's script, loaded in order by index.html.
   These are classic scripts sharing one global lexical scope —
   see docs/ARCHITECTURE.md before moving anything between files.
   ============================================================ */

    const Trailer = (function () {
        const BASE = "assets/video/trailer";
        const VARIANTS = {
            hd:  BASE + ".mp4",
            720: BASE + ".720.mp4",
            480: BASE + ".480.mp4"
        };
        const LADDER = ["hd", "720", "480"];
        const STALL_MS    = 12000;            // the download has not moved this long → no trailer, loading goes on
        const MAX_WAIT_MS = 60000;            // …nor has it started by then (moving or not)
        const LEAD_S      = 8;                // seconds buffered ahead before the first frame
        const HIJACK_MS   = 1500;             // the loader's breakdown plays at least this long
        const JAMS        = [33, 61];         // seconds into the trailer where CH-104 breaks through
        const JAM_SHOW_MS = 4800;             // …and how long its tag stays there to be clicked
        const END_HOLD_MS = 1300;             // the last frame (the title card) holds before power-off
        const EGG_CODE    = "104";
        const GHOST_FIRST_MS = [20000, 34000];   // the menu's CH-104 ghost: first appearance
        const GHOST_EVERY_MS = [38000, 65000];   // …and between later ones
        const GHOST_SHOW_MS  = 5600;

        let video = null;                     // the trailer's <video> — made in the menu so it buffers early
        let picked = "";                      // which copy it holds
        let run = null;                       // the live run (null when none)
        let typed = "";                       // last digits typed (the 104 code)
        let ghostEl = null, ghostTimer = 0, ghostHide = 0;
        let lastWhy = "";                     // why the last trailer did not play (for the loader log)

        function tx(key, fallback) {
            try { const v = t(key); return v && v !== key ? v : fallback; } catch (e) { return fallback; }
        }
        function esc(s) {
            return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
                return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
            });
        }
        function calm() {
            return document.body.classList.contains("epilepsy-safe") ||
                   (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
        }
        function rnd(a, b) { return a + Math.random() * (b - a); }
        function masterVol() {
            const s = (typeof settingsState !== "undefined") ? settingsState : null;
            const m = (s && Number.isFinite(s.volMaster)) ? s.volMaster : 70;
            return Math.max(0, Math.min(1, m / 100));
        }
        function mmss(s) {
            s = Math.max(0, Math.floor(s || 0));
            return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
        }
        function param(name) {
            try { return (new URLSearchParams(location.search).get(name) || "").toLowerCase(); } catch (e) { return ""; }
        }

        /* On unless switched off in settings («ТРЕЙЛЕР ПРИ ЗАГРУЗКЕ»);
           ?intro=0 / ?intro=1 overrides for one load, ?intro=legacy
           plays the old broadcast instead. */
        function enabled() {
            const q = param("intro");
            if (q === "0" || q === "off" || q === "legacy" || q === "ch104") return false;
            if (q === "1" || q === "on" || q === "trailer") return true;
            return !(typeof settingsState !== "undefined" && settingsState.juryIntro === "off");
        }

        /* ---- picking a copy ------------------------------------------- */

        function nearHost() {
            if (location.protocol === "file:") return true;
            const h = location.hostname;
            return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h === "::1" || /\.local$/.test(h) ||
                   /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
        }
        function pickVariant() {
            const forced = param("trailer");
            if (VARIANTS[forced]) return forced;
            if (nearHost()) return "hd";
            const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (c) {
                if (c.saveData) return "480";
                if (/^(slow-2g|2g|3g)$/.test(c.effectiveType || "")) return "480";
                if (c.downlink) return c.downlink >= 5 ? "720" : "480";
            }
            return Math.min(screen.width || 0, screen.height || 0) < 600 ? "480" : "720";
        }
        /* one rung down after a load error; false when there is none left */
        function stepDown() {
            const i = LADDER.indexOf(picked);
            if (!video || i < 0 || i >= LADDER.length - 1) return false;
            picked = LADDER[i + 1];
            video.src = VARIANTS[picked];
            video.load();
            return true;
        }

        function ensureVideo() {
            if (video) return video;
            picked = pickVariant();
            video = document.createElement("video");
            video.className = "tr-video";
            video.playsInline = true;
            video.setAttribute("playsinline", "");
            video.setAttribute("webkit-playsinline", "");
            video.preload = "auto";
            video.src = VARIANTS[picked];
            return video;
        }
        /* start buffering while the menu is up */
        function prime() {
            if (run || !enabled()) return;
            ensureVideo();
        }
        /* Called from the «НОВАЯ ИГРА» click itself: a play() inside the
           gesture lets the trailer start with sound two seconds later
           even in browsers that want a gesture for every element. */
        function unlock() {
            if (!enabled() || (typeof JuryIntro !== "undefined" && JuryIntro.enabled())) return;
            const v = ensureVideo();
            if (v.__unlocked) return;
            v.__unlocked = true;
            v.volume = 0;
            try {
                const p = v.play();
                const back = function () {
                    if (run && run.playing) return;
                    v.pause();
                    try { v.currentTime = 0; } catch (e) {}
                };
                if (p && p.then) p.then(back, function () {}); else back();
            } catch (e) {}
        }
        function release() {
            if (!video) return;
            try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {}
            video.remove();
            video = null;
        }

        /* ---- sound ------------------------------------------------------ */

        /* Breaking glass, made on the spot: a bright noise crack, a low
           thump under it, then a scatter of small high pings as pieces
           land. Goes through the SFX bus, so the SFX switch and volume
           apply. */
        function glassSound(power) {
            if (typeof Audio === "undefined" || !Audio.getContext) return;
            if (Audio.isSfxEnabled && !Audio.isSfxEnabled()) return;
            let ctx, out;
            try { ctx = Audio.getContext(); out = Audio.getSfxNode(); } catch (e) { return; }
            if (!ctx || !out) return;
            power = power || 1;
            const t0 = ctx.currentTime + 0.01;

            const len = Math.floor(ctx.sampleRate * 0.7);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const bp = ctx.createBiquadFilter();
            bp.type = "highpass"; bp.frequency.value = 1800;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(0.42 * power, t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.05 * power, t0 + 0.12);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
            src.connect(bp).connect(g).connect(out);
            src.start(t0); src.stop(t0 + 0.7);

            const th = ctx.createOscillator(), tg = ctx.createGain();
            th.type = "sine";
            th.frequency.setValueAtTime(120, t0);
            th.frequency.exponentialRampToValueAtTime(38, t0 + 0.3);
            tg.gain.setValueAtTime(0.5 * power, t0);
            tg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
            th.connect(tg).connect(out);
            th.start(t0); th.stop(t0 + 0.36);

            for (let i = 0; i < 16; i++) {
                const at = t0 + 0.04 + Math.pow(Math.random(), 1.6) * 1.1;
                const o = ctx.createOscillator(), og = ctx.createGain();
                o.type = "sine";
                o.frequency.value = rnd(2400, 7200);
                const dur = rnd(0.05, 0.22);
                og.gain.setValueAtTime(0, at);
                og.gain.linearRampToValueAtTime(rnd(0.025, 0.07) * power, at + 0.003);
                og.gain.exponentialRampToValueAtTime(0.0005, at + dur);
                o.connect(og).connect(out);
                o.start(at); o.stop(at + dur + 0.02);
            }
        }
        function sfx(name, arg) {
            if (typeof Audio !== "undefined" && Audio[name]) try { Audio[name](arg); } catch (e) {}
        }

        /* ---- glass -------------------------------------------------------- */

        /* Cracks run out from (x, y); rings cross them further out, the last
           one past the corners. Each cell is one shard, as a polygon in
           viewport pixels. Some outer cells split in two along a diagonal. */
        function shardPolys(W, H, x, y, rings, cracks) {
            const n = cracks || 10 + Math.floor(Math.random() * 4);
            const angles = [];
            const off = Math.random() * Math.PI * 2;
            for (let i = 0; i < n; i++) angles.push(off + (i + rnd(0.2, 0.8)) / n * Math.PI * 2);
            const far = Math.hypot(W, H) * 1.05;
            const radii = [];
            const step = Math.min(W, H) * 0.55 / rings;
            for (let k = 1; k <= rings; k++) radii.push(step * k * rnd(0.85, 1.15) * (k === 1 ? 0.5 : 1));
            radii.push(far);
            const P = [[]];
            for (let i = 0; i < n; i++) P[0].push([x, y]);
            radii.forEach(function (r, k) {
                const row = [];
                for (let i = 0; i < n; i++) {
                    const rr = k === radii.length - 1 ? r : r * rnd(0.8, 1.2);
                    const a = angles[i] + (k === radii.length - 1 ? 0 : rnd(-0.06, 0.06));
                    row.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
                }
                P.push(row);
            });
            const polys = [];
            for (let k = 0; k < P.length - 1; k++) {
                for (let i = 0; i < n; i++) {
                    const j = (i + 1) % n;
                    if (k === 0) { polys.push([P[0][i], P[1][i], P[1][j]]); continue; }
                    const a = P[k][i], b = P[k][j], c = P[k + 1][j], d = P[k + 1][i];
                    if (k > 1 && Math.random() < 0.45) {
                        polys.push([a, b, c]);
                        polys.push([a, c, d]);
                    } else polys.push([a, b, c, d]);
                }
            }
            return { polys: polys, P: P, n: n };
        }

        function crackSvg(W, H, g) {
            let d = "";
            for (let i = 0; i < g.n; i++) {
                d += "M" + g.P[0][i][0].toFixed(1) + " " + g.P[0][i][1].toFixed(1);
                for (let k = 1; k < g.P.length; k++) d += "L" + g.P[k][i][0].toFixed(1) + " " + g.P[k][i][1].toFixed(1);
            }
            for (let k = 1; k < g.P.length - 1; k++) {
                for (let i = 0; i < g.n; i++) {
                    const j = (i + 1) % g.n;
                    d += "M" + g.P[k][i][0].toFixed(1) + " " + g.P[k][i][1].toFixed(1) +
                         "L" + g.P[k][j][0].toFixed(1) + " " + g.P[k][j][1].toFixed(1);
                }
            }
            return '<svg class="tr-cracks" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true">' +
                   '<path d="' + d + '"/></svg>';
        }

        /* Breaks the screen at (x, y). fill(shard) puts the picture into
           each piece. The crack shows first; the pieces nearest the hit
           go first and fall toward the viewer. Removes itself. */
        function shatter(fill, x, y, opts) {
            opts = opts || {};
            const W = window.innerWidth, H = window.innerHeight;
            const g = shardPolys(W, H, x, y, opts.rings || 3, opts.cracks);
            const box = document.createElement("div");
            box.className = "tr-glass";
            box.setAttribute("aria-hidden", "true");
            /* each piece is only as big as its own bounding box: full-screen
               pieces made the compositor push ~30 screens a frame */
            const shards = [];
            g.polys.forEach(function (p) {
                let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
                p.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
                const b = { x: Math.max(0, Math.floor(x0)), y: Math.max(0, Math.floor(y0)) };
                b.w = Math.min(W, Math.ceil(x1)) - b.x;
                b.h = Math.min(H, Math.ceil(y1)) - b.y;
                if (b.w < 2 || b.h < 2) return;
                const s = document.createElement("div");
                s.className = "tr-shard";
                s.style.left = b.x + "px"; s.style.top = b.y + "px";
                s.style.width = b.w + "px"; s.style.height = b.h + "px";
                s.style.clipPath = "polygon(" + p.map(function (q) {
                    return (q[0] - b.x).toFixed(1) + "px " + (q[1] - b.y).toFixed(1) + "px";
                }).join(",") + ")";
                fill(s, b, W, H);
                box.appendChild(s);
                shards.push({ el: s, p: p, b: b });
            });
            box.insertAdjacentHTML("beforeend", crackSvg(W, H, g) +
                '<div class="tr-impact" style="left:' + x.toFixed(0) + 'px;top:' + y.toFixed(0) + 'px"></div>');
            document.body.appendChild(box);

            const CRACK_MS = opts.crackMs != null ? opts.crackMs : 380;
            const diag = Math.hypot(W, H);
            let last = 0;
            shards.forEach(function (s) {
                let cx = 0, cy = 0;
                s.p.forEach(function (q) { cx += q[0]; cy += q[1]; });
                cx /= s.p.length; cy /= s.p.length;
                const dx = cx - x, dy = cy - y, dist = Math.hypot(dx, dy) || 1;
                const ux = dx / dist, uy = dy / dist;
                const delay = CRACK_MS + dist / diag * 520 + rnd(0, 110);
                const dur = rnd(950, 1450);
                last = Math.max(last, delay + dur);
                s.el.style.transformOrigin = (cx - s.b.x).toFixed(1) + "px " + (cy - s.b.y).toFixed(1) + "px";
                const nudge = rnd(2, 7);
                const fx = ux * rnd(60, 240), fy = uy * rnd(40, 200) + rnd(380, 820), fz = rnd(120, 620);
                const rx = rnd(-70, 70), ry = rnd(-70, 70), rz = rnd(-40, 40);
                try {
                    s.el.animate([
                        { transform: "translate3d(0,0,0)", opacity: 1, offset: 0 },
                        { transform: "translate3d(" + (ux * nudge).toFixed(1) + "px," + (uy * nudge).toFixed(1) + "px,0)", opacity: 1,
                          offset: Math.min(0.9, CRACK_MS / (delay + dur)) },
                        { transform: "translate3d(" + (ux * nudge).toFixed(1) + "px," + (uy * nudge).toFixed(1) + "px,0)", opacity: 1,
                          offset: delay / (delay + dur) },
                        { transform: "translate3d(" + fx.toFixed(0) + "px," + fy.toFixed(0) + "px," + fz.toFixed(0) + "px) rotateX(" +
                                     rx.toFixed(0) + "deg) rotateY(" + ry.toFixed(0) + "deg) rotateZ(" + rz.toFixed(0) + "deg)", opacity: 0 }
                    ], { duration: delay + dur, easing: "cubic-bezier(.5,0,.75,.35)", fill: "forwards" });
                } catch (e) { s.el.style.opacity = "0"; }
            });
            setTimeout(function () { box.classList.add("tr-glass-falling"); }, CRACK_MS);
            setTimeout(function () { box.remove(); }, last + 80);
            return last;
        }

        /* The picture in each shard is a copy of the element as it is now,
           frozen (CSS pauses every animation inside .tr-shard), so each
           piece is painted once and then only moved. opts.strip drops
           what is moving or hidden anyway (the menu's rain, its popup):
           thirty live copies of the menu ran at one frame a second. */
        function shatterNode(el, x, y, opts) {
            opts = opts || {};
            const frozen = el.cloneNode(true);
            frozen.removeAttribute("id");
            if (opts.strip) frozen.querySelectorAll(opts.strip).forEach(function (n) { n.remove(); });
            frozen.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
            frozen.classList.remove("tr-hijack");
            frozen.setAttribute("aria-hidden", "true");
            return shatter(function (s, b, W, H) {
                /* the copy is laid out at full screen size, shifted so this
                   piece shows its own part of it */
                const c = frozen.cloneNode(true);
                c.style.position = "absolute";
                c.style.inset = "auto";
                c.style.left = -b.x + "px"; c.style.top = -b.y + "px";
                c.style.width = W + "px"; c.style.height = H + "px";
                c.style.margin = "0";
                c.style.transform = "none";
                s.appendChild(c);
            }, x, y, opts);
        }
        /* …or a still of the video, letterboxed the way it was on screen */
        function shatterVideo(v, x, y, opts) {
            const W = window.innerWidth, H = window.innerHeight;
            let url = "";
            try {
                const c = document.createElement("canvas");
                c.width = W; c.height = H;
                const cx = c.getContext("2d");
                cx.fillStyle = "#000"; cx.fillRect(0, 0, W, H);
                const vw = v.videoWidth || 16, vh = v.videoHeight || 9;
                const k = Math.min(W / vw, H / vh), dw = vw * k, dh = vh * k;
                cx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
                url = c.toDataURL("image/jpeg", 0.86);
            } catch (e) {}
            return shatter(function (s, b) {
                s.classList.add("tr-shard-img");
                if (url) s.style.backgroundImage = "url(" + url + ")";
                s.style.backgroundSize = W + "px " + H + "px";
                s.style.backgroundPosition = -b.x + "px " + -b.y + "px";
            }, x, y, opts);
        }

        /* ---- the stage ---------------------------------------------------- */

        function build(r) {
            const el = document.createElement("div");
            el.className = "tr" + (calm() ? " tr-calm" : "");
            el.setAttribute("role", "dialog");
            el.setAttribute("aria-label", tx("tr.aria", "Трейлер игры"));
            el.innerHTML = '' +
                '<div class="tr-screen"></div>' +
                '<div class="tr-scan" aria-hidden="true"></div>' +
                '<div class="tr-noise" aria-hidden="true"></div>' +
                '<div class="tr-hud" aria-hidden="true"><span class="tr-rec"><i></i>CH-01 · INCOMING TRANSMISSION</span>' +
                    '<span class="tr-time">00:00</span></div>' +
                '<button type="button" class="tr-egg" tabindex="-1">' +
                    '<span class="tr-egg-rec"><i></i>CH-104 · EXTERNAL CARRIER</span>' +
                    '<span class="tr-egg-cta">' + esc(tx("tr.egg", "[ ПЕРЕХВАТИТЬ СИГНАЛ ]")) + '</span>' +
                '</button>' +
                '<div class="tr-pause" aria-hidden="true">❚❚</div>' +
                '<div class="tr-tap" hidden><button type="button">' + esc(tx("tr.tap", "[ ВКЛЮЧИТЬ ЗВУК — нажмите любую клавишу ]")) + '</button></div>' +
                '<div class="tr-foot">' +
                    '<div class="tr-bar"><i></i></div>' +
                    '<button type="button" class="tr-skip">' + esc(tx("tr.skip", "[ Пропустить трейлер · ESC ]")) + '</button>' +
                '</div>';
            el.querySelector(".tr-screen").appendChild(r.v);
            document.body.appendChild(el);
            return el;
        }

        function later(r, fn, ms) { const id = setTimeout(fn, ms); r.timers.push(id); return id; }

        /* the controls show while the mouse moves, then get out of the picture */
        function poke(r) {
            if (!r.root) return;
            r.root.classList.add("tr-ui");
            clearTimeout(r.uiTimer);
            r.uiTimer = setTimeout(function () { if (r.root) r.root.classList.remove("tr-ui"); }, 2600);
        }

        /* ---- the run ------------------------------------------------------ */

        /* hooks: { setStatus, addLine, overlay } from the loader (11-settings.js).
           Resolves "end" | "skip" | "legacy" | "unavailable". */
        function start(hooks) {
            if (run) return run.promise;
            hooks = hooks || {};
            const v = ensureVideo();
            const r = { hooks: hooks, v: v, timers: [], done: false, playing: false, jams: JAMS.slice(),
                        root: null, raf: 0, t0: Date.now() };
            run = r;
            r.promise = new Promise(function (resolve) { r.resolve = resolve; });

            sfx("stopMusic");
            if (hooks.setStatus) hooks.setStatus("!! INCOMING TRANSMISSION :: CH-01 !!");
            if (hooks.addLine) {
                hooks.addLine("[WARN] unscheduled carrier on the display bus", "warn");
                later(r, function () { hooks.addLine("[WARN] display bus: override requested", "warn"); }, 520);
            }
            if (hooks.overlay && !calm()) {
                hooks.overlay.classList.add("tr-hijack");
                sfx("playGlitch", 0.9);
            }

            r.onKey = function (e) { onKey(r, e); };
            window.addEventListener("keydown", r.onKey, true);
            r.onMove = function () { poke(r); };
            window.addEventListener("pointermove", r.onMove, true);

            waitForSignal(r).then(function (ok) {
                if (r.done) return;
                if (!ok) { finish(r, "unavailable"); return; }
                later(r, function () { breakIn(r); }, Math.max(0, (calm() ? 300 : HIJACK_MS) - (Date.now() - r.t0)));
            });
            return r.promise;
        }

        /* Waits until enough of the trailer is here to play without a
           stall, showing how much in the loader's status line. Gives up
           only when the download stops moving, not on a fixed clock. */
        function waitForSignal(r) {
            const v = r.v;
            return new Promise(function (resolve) {
                let got = -1, moved = Date.now();
                const t0 = Date.now();
                const onErr = function () {
                    if (stepDown()) { got = -1; moved = Date.now(); return; }
                    r.why = "trailer: no copy could be loaded";
                    finishWait(false);
                };
                const finishWait = function (ok) {
                    v.removeEventListener("error", onErr);
                    resolve(ok);
                };
                v.addEventListener("error", onErr);
                if (v.error) onErr();
                if (v.preload !== "auto") v.preload = "auto";
                const check = function () {
                    if (r.done) return finishWait(false);
                    const now = Date.now();
                    let ahead = 0;
                    try { ahead = v.buffered.length ? v.buffered.end(v.buffered.length - 1) - v.currentTime : 0; } catch (e) {}
                    const dur = v.duration > 0 && isFinite(v.duration) ? v.duration : 0;
                    if (v.readyState >= 4 || (v.readyState >= 3 && (ahead >= LEAD_S || (dur && v.currentTime + ahead >= dur - 0.5)))) {
                        return finishWait(true);
                    }
                    if (ahead > got + 0.05) { got = ahead; moved = now; }
                    if (now - moved > STALL_MS || now - t0 > MAX_WAIT_MS) {
                        r.why = "trailer stalled at " + (dur ? Math.round(ahead / dur * 100) + "%" : "…") + " (" + picked + ")";
                        return finishWait(false);
                    }
                    if (now - t0 > 2200 && r.hooks.setStatus) {
                        const pct = dur ? Math.min(99, Math.round(Math.min(1, ahead / LEAD_S) * 100)) : 0;
                        r.hooks.setStatus("ACQUIRING SIGNAL · CH-01 · " + pct + "%");
                    }
                    later(r, check, 200);
                };
                check();
            });
        }

        /* the loader breaks and falls; the screen comes on behind it */
        function breakIn(r) {
            if (r.done) return;
            const ov = r.hooks.overlay;
            r.root = build(r);
            const bind = function (sel, fn) { r.root.querySelector(sel).addEventListener("click", fn); };
            bind(".tr-skip", function () { finish(r, "skip"); });
            bind(".tr-egg", function (e) { legacy(r, e.clientX, e.clientY); });
            r.v.addEventListener("ended", r.onEnd = function () { later(r, function () { finish(r, "end"); }, END_HOLD_MS); });
            r.v.addEventListener("pause", r.onPause = function () { if (r.root) r.root.classList.toggle("tr-paused", r.playing && r.v.paused && !r.v.ended); });
            r.v.addEventListener("play", r.onPause);

            if (ov) ov.classList.remove("tr-hijack");
            if (calm()) {
                if (ov) ov.style.visibility = "hidden";
                r.root.classList.add("tr-fade-in");
                play(r);
            } else {
                if (ov) {
                    shatterNode(ov, window.innerWidth * rnd(0.42, 0.58), window.innerHeight * rnd(0.4, 0.5), { rings: 3 });
                    ov.style.visibility = "hidden";
                }
                glassSound(1);
                later(r, function () {
                    r.root.classList.add("tr-power");
                    sfx("playTransition", 0.45);
                    play(r);
                }, 760);
            }
            r.raf = requestAnimationFrame(function () { loop(r); });
        }

        function play(r) {
            const v = r.v;
            r.playing = true;
            v.muted = false;
            v.volume = masterVol();
            try { v.currentTime = 0; } catch (e) {}
            const p = v.play();
            if (p && p.catch) p.catch(function (err) {
                if (r.done) return;
                if (err && err.name === "NotAllowedError") {
                    /* no sound without a fresh gesture: play muted and ask */
                    v.muted = true;
                    v.play().catch(function () {});
                    const tap = r.root.querySelector(".tr-tap");
                    tap.hidden = false;
                    const go = function () {
                        tap.hidden = true;
                        window.removeEventListener("pointerdown", go, true);
                        r.unmute = null;
                        v.muted = false;
                        v.play().catch(function () {});
                    };
                    r.unmute = go;
                    window.addEventListener("pointerdown", go, true);
                } else {
                    r.why = (err && err.message) || "trailer would not play";
                    finish(r, "skip");
                }
            });
        }

        function loop(r) {
            if (r.done) return;
            const v = r.v, dur = v.duration > 0 && isFinite(v.duration) ? v.duration : 0;
            if (r.root) {
                r.root.querySelector(".tr-bar i").style.transform = "scaleX(" + (dur ? Math.min(1, v.currentTime / dur) : 0).toFixed(4) + ")";
                r.root.querySelector(".tr-time").textContent = mmss(v.currentTime) + " / " + mmss(dur);
                while (r.jams.length && v.currentTime > r.jams[0] + 1.5) r.jams.shift();   // seeked past it
                if (r.jams.length && v.currentTime >= r.jams[0] && !v.paused) { r.jams.shift(); jam(r); }
            }
            r.raf = requestAnimationFrame(function () { loop(r); });
        }

        /* the old carrier breaks through for a moment: the picture tears,
           and its tag sits in the corner long enough to be clicked */
        function jam(r) {
            const root = r.root;
            if (!calm()) {
                root.classList.remove("tr-jam"); void root.offsetWidth; root.classList.add("tr-jam");
                later(r, function () { root.classList.remove("tr-jam"); }, 620);
                sfx("playGlitch", 0.25);
            }
            const egg = root.querySelector(".tr-egg");
            egg.classList.add("on");
            r.eggOn = true;
            later(r, function () { egg.classList.remove("on"); r.eggOn = false; }, JAM_SHOW_MS);
        }

        function onKey(r, e) {
            if (run !== r || r.done) return;
            if (r.unmute && e.key !== "Escape") { e.preventDefault(); e.stopImmediatePropagation(); r.unmute(); return; }
            if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); finish(r, "skip"); return; }
            if (!r.root) return;               // still waiting for the signal: the loader's own keys stay
            poke(r);
            if (e.key === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); finish(r, "skip"); }
            else if (e.key === " ") {
                e.preventDefault(); e.stopImmediatePropagation();
                if (r.v.paused) r.v.play().catch(function () {}); else r.v.pause();
            } else if (/^[0-9]$/.test(e.key)) {
                e.stopImmediatePropagation();
                typed = (typed + e.key).slice(-EGG_CODE.length);
                if (typed === EGG_CODE) { typed = ""; legacy(r, window.innerWidth / 2, window.innerHeight / 2); }
            }
        }

        /* CH-104 wins: the frame on screen breaks, the old broadcast is under it */
        function legacy(r, x, y) {
            if (r.done || !r.root) return;
            const v = r.v;
            if (!calm()) {
                shatterVideo(v, x, y, { rings: 3, crackMs: 300 });
                glassSound(1.15);
                sfx("playGlitch", 0.5);
            }
            v.pause();
            r.root.classList.add("tr-gone");
            finish(r, "legacy");
        }

        function finish(r, outcome) {
            if (r.done) return;
            r.done = true;
            if (run === r) run = null;
            lastWhy = r.why || "";
            r.timers.forEach(clearTimeout);
            clearTimeout(r.uiTimer);
            cancelAnimationFrame(r.raf);
            window.removeEventListener("keydown", r.onKey, true);
            window.removeEventListener("pointermove", r.onMove, true);
            if (r.unmute) window.removeEventListener("pointerdown", r.unmute, true);
            if (r.onEnd) r.v.removeEventListener("ended", r.onEnd);
            if (r.onPause) { r.v.removeEventListener("pause", r.onPause); r.v.removeEventListener("play", r.onPause); }
            const ov = r.hooks.overlay;
            if (ov) ov.classList.remove("tr-hijack");
            const root = r.root;
            const done = function () {
                release();
                if (outcome !== "legacy" && ov) ov.style.visibility = "";
                r.resolve(outcome);
            };
            if (!root) { done(); return; }
            if (outcome === "legacy") {
                /* the black stage stays under the falling frame until the old
                   broadcast (z above it) has faded in */
                setTimeout(function () { root.remove(); }, 1800);
                done();
                return;
            }
            try { r.v.pause(); } catch (e) {}
            root.classList.add(calm() ? "tr-fade-out" : "tr-off");
            if (!calm()) sfx("playGlitch", 0.25);
            setTimeout(function () { root.remove(); done(); }, calm() ? 450 : 700);
        }

        function abort() { if (run) finish(run, "skip"); }

        /* ---- CH-104 in the menu -------------------------------------------- */

        function menuUp() {
            const boot = document.getElementById("bootscreen");
            const ov = document.getElementById("loadingOverlay");
            return !!boot && boot.style.display !== "none" && !boot.classList.contains("gone") &&
                   !(ov && ov.classList.contains("active")) && !run && !document.querySelector(".ji") &&
                   !document.querySelector(".boot-popup-back.open");
        }

        /* The menu breaks where it was hit and the old broadcast is behind:
           the loader starts under the falling pieces, CH-104 is armed for it. */
        function menuBreak(x, y) {
            if (!menuUp() || typeof JuryIntro === "undefined" || typeof startNewGame !== "function") return;
            hideGhost();
            JuryIntro.arm();
            const boot = document.getElementById("bootscreen");
            if (!calm() && boot) {
                shatterNode(boot, x, y, { rings: 2, cracks: 8, strip: ".boot-rain > *, .boot-popup-back" });
                glassSound(1.1);
            }
            startNewGame();
        }

        function scheduleGhost(first) {
            clearTimeout(ghostTimer);
            const w = first ? GHOST_FIRST_MS : GHOST_EVERY_MS;
            ghostTimer = setTimeout(showGhost, rnd(w[0], w[1]));
        }
        function showGhost() {
            scheduleGhost(false);
            if (!menuUp() || window.__ghostsEnabled === false || typeof JuryIntro === "undefined") return;
            if (!ghostEl) {
                ghostEl = document.createElement("button");
                ghostEl.type = "button";
                ghostEl.className = "tr-ghost";
                ghostEl.tabIndex = -1;
                ghostEl.innerHTML = '<span class="tr-egg-rec"><i></i>CH-104</span><b>EXTERNAL CARRIER</b>' +
                                    '<small>signal lost · 24% · retry?</small>';
                ghostEl.addEventListener("click", function (e) { menuBreak(e.clientX, e.clientY); });
                document.body.appendChild(ghostEl);
            }
            ghostEl.setAttribute("aria-label", tx("tr.ghost", "CH-104 — старая трансляция"));
            const W = window.innerWidth, H = window.innerHeight;
            const left = Math.random() < 0.5;
            ghostEl.style.left = (left ? rnd(12, Math.max(14, W * 0.12)) : rnd(W * 0.66, Math.max(W * 0.66, W - 250))).toFixed(0) + "px";
            ghostEl.style.top = rnd(H * 0.62, Math.max(H * 0.62, H - 110)).toFixed(0) + "px";
            ghostEl.classList.toggle("calm", calm());
            ghostEl.classList.remove("on"); void ghostEl.offsetWidth; ghostEl.classList.add("on");
            sfx("playGhost");
            clearTimeout(ghostHide);
            ghostHide = setTimeout(hideGhost, GHOST_SHOW_MS);
        }
        function hideGhost() {
            clearTimeout(ghostHide);
            if (ghostEl) ghostEl.classList.remove("on");
        }

        /* 104 typed in the menu */
        function onMenuKey(e) {
            if (run || !/^[0-9]$/.test(e.key)) return;
            const tg = e.target;
            if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
            if (!menuUp()) { typed = ""; return; }
            typed = (typed + e.key).slice(-EGG_CODE.length);
            if (typed === EGG_CODE) { typed = ""; menuBreak(window.innerWidth / 2, window.innerHeight / 2); }
        }

        if (typeof document !== "undefined") {
            document.addEventListener("DOMContentLoaded", function () {
                setTimeout(prime, 1200);
                scheduleGhost(true);
                window.addEventListener("keydown", onMenuKey);
            });
        }

        return { enabled: enabled, run: start, abort: abort, prime: prime, unlock: unlock,
                 shatterNode: shatterNode, glassSound: glassSound,
                 get active() { return !!run; }, get why() { return lastWhy; } };
    })();
