/* ============================================================
   TERMINAL: SHATTERED — the course of a playtest, written down
   ------------------------------------------------------------
   What the player did and when, how long each step held him, which
   runs of code failed and why, and what broke in the game itself.
   feedback.js puts it into the survey's report, report.js turns it
   into words. Nothing here is on screen, nothing is sent from here.

   Loaded before every other script, so an error in any of them is
   caught too; what failed even earlier waits in window.__early (the
   inline script in index.html).

   Where it hears things from:
     dg:event            the game's own event stream (06-demo.js)
     VoidOS.onChange     files read, steps done, anomalies
     once a second       where he is, for how long, how fast it runs
     error listeners     scripts, files, promises, WebGL, warnings

   data = {
     v, startedAt, env, dropped,
     events:   [{ t, k, … }]             the timeline, t in seconds of the page
     problems: [{ k, msg, src, n, t, … }] what went wrong in the game
     places:   { hall: seconds, … }
     perf:     { hall: { avg, min, slow }, … }   frames per second
     runs:     [{ id, diff, steps: { lamp: { sec, … } }, tasks: { "room-lamp": { tries, fails: […] } }, … }]
     stop:     where he is now, or was when the page went away
   }
   ============================================================ */

const Trace = (function () {
    const MAX_EVENTS = 900, MAX_PROBLEMS = 40, MAX_FAILS = 25;
    const IDLE = 30, WALL = 4, SLOW = 25, FREEZE = 1000;
    /* where a player is on his own: only there does time say how hard it was */
    const OWN = { corridor: 1, hall: 1, desk: 1, editor: 1, notes: 1 };

    const data = { v: 1, startedAt: new Date(performance.timeOrigin || Date.now()).toISOString(), env: {}, dropped: 0,
                   events: [], problems: [], places: {}, perf: {}, runs: [], stop: null };
    let run = null, quiet = false, how = "", place = "loading", real = "loading", shown = "", dirty = false;

    function now() { return Math.round(performance.now() / 100) / 10; }
    function cut(s, n) { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
    function el(id) { return document.getElementById(id); }
    function step() { try { return run && typeof VoidOS !== "undefined" ? VoidOS.questId() : ""; } catch (e) { return ""; } }

    /* ---- the timeline --------------------------------------------------- */

    /* over the limit the least telling lines go first, the oldest of them */
    const CHEAP = ["idle", "app", "look", "read", "place"];
    function add(k, d) {
        const e = Object.assign({ t: now(), k: k }, d || {});
        data.events.push(e);
        dirty = true;
        if (data.events.length > MAX_EVENTS) {
            let at = -1;
            for (let c = 0; c < CHEAP.length && at < 0; c++) at = data.events.findIndex(function (x) { return x.k === CHEAP[c]; });
            data.events.splice(at < 0 ? 1 : at, 1);
            data.dropped++;
        }
        return e;
    }

    /* ---- what breaks ---------------------------------------------------- */

    /* one record per kind of trouble, counted; the timeline gets the first */
    function problem(k, msg, src, more) {
        msg = cut(msg, 300); src = cut(src, 200);
        let p = data.problems.find(function (x) { return x.k === k && x.msg === msg && x.src === src; });
        if (p) { p.n++; p.last = now(); if (more && more.ms > (p.ms || 0)) p.ms = more.ms; dirty = true; return p; }
        if (data.problems.length >= MAX_PROBLEMS) { data.dropped++; return null; }
        p = Object.assign({ k: k, msg: msg, src: src, n: 1, t: now(), place: place, step: step() }, more || {});
        data.problems.push(p);
        add("bug", { p: data.problems.length - 1 });
        return p;
    }
    /* the file inside the game; never the folder on the player's own disk */
    function short(url) {
        const u = String(url || "").replace(/[?#].*$/, ""), h = /^https?:\/\/([^\/]+)/.exec(u);
        const m = /\/((?:js|playtest|assets|voice|docs)\/.*)$/.exec(u), name = m ? m[1] : u.split("/").pop() || "index.html";
        return h && h[1] !== location.host ? h[1] + "/" + name : name;
    }
    function stackOf(err) {
        return cut(String((err && err.stack) || "").split("\n").filter(function (l) { return /:\d+:\d+/.test(l); }).slice(0, 4).map(function (l) {
            const m = /^\s*(?:at )?(.*?)\s*[(@]?((?:https?|file|chrome-extension|moz-extension|safari-web-extension)[^)\s]*):(\d+):\d+\)?$/.exec(l);
            return m ? (m[1] ? m[1] + " " : "") + short(m[2]) + ":" + m[3] : l.trim();
        }).join(" < "), 400);
    }
    function onError(e) {
        const t = e.target;
        if (t && t !== window && t.tagName) {                       // a file that did not load
            const url = t.currentSrc || t.src || t.href || "";
            if (url) problem("file", short(url), t.tagName.toLowerCase());
            return;
        }
        if (/ResizeObserver loop/.test(e.message || "")) return;    // the browser's own remark, harmless
        const src = e.filename || "";
        problem(/^(chrome|moz|safari-web)-extension:/.test(src) || (!src && /^Script error/.test(e.message || "")) ? "foreign" : "js",
                e.message, short(src) + (e.lineno ? ":" + e.lineno : ""), { stack: stackOf(e.error) });
    }
    function onRejection(e) {
        const r = e.reason;
        problem("promise", (r && r.message) || r, r && r.name, { stack: stackOf(r) });
    }
    (window.__early || []).forEach(onError);
    window.__early = null;
    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("webglcontextlost", function () { problem("webgl", "видеокарта отобрала 3D-картинку (webglcontextlost)", ""); }, true);
    ["warn", "error"].forEach(function (lv) {
        const was = console[lv];
        console[lv] = function () {
            try { problem("console", Array.prototype.map.call(arguments, function (a) { return a && a.message ? a.message : String(a); }).join(" "), lv); } catch (e) {}
            return was.apply(console, arguments);
        };
    });

    /* ---- where he is ---------------------------------------------------- */

    function where() {
        const root = el("demoGame");
        if (!root || !root.classList.contains("open")) {
            if (typeof Feedback !== "undefined" && Feedback.isOpen) return "feedback";
            const lo = el("loadingOverlay");
            if (document.body.classList.contains("booting") && lo && lo.classList.contains("active")) return "loading";
            if (document.querySelector(".pt-cine")) return "trailer";
            if (document.querySelector(".pt-sandbox")) return "sandbox";
            if (document.querySelector(".pt-archive, .pt-reader, .ji, .ev:not([hidden])")) return "archive";
            if (document.querySelector(".boot-popup-back.open")) return "settings";
            return "menu";
        }
        const on = function (c) { return root.classList.contains(c); }, st = root.getAttribute("data-stage");
        if (on("paused")) return "pause";
        const cr = el("dgCredits");
        if (cr && cr.classList.contains("on")) return "credits";
        if (st === "void" || st === "desk") {
            if (on("in-ending")) return "ending";
            if (on("journal-on")) return "notes";
            if (on("room-beat") || on("in-cutscene")) return st === "void" && VoidScene.stage() !== "free" ? (VoidScene.stage() === "wake" ? "wake" : "scene") : "scene";
            if (st === "void") return { corridor: "corridor", wake: "wake" }[VoidScene.stage()] || "hall";
            const ed = el("dgEditor");
            return ed && ed.classList.contains("open") ? "editor" : "desk";
        }
        return st || "menu";
    }
    /* the thing in the hall he stands next to, and where that is */
    function pose() {
        try {
            const p = VoidScene.pose(), n = VoidScene.nearestTarget();
            return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), near: n ? n.id : "" };
        } catch (e) { return null; }
    }

    /* ---- hands on the keyboard and the mouse ------------------------------ */

    let input = performance.now(), idleOn = false;
    const held = {};
    function touch() {
        const t = performance.now(), sec = (t - input) / 1000;
        if (idleOn) add("idle", { sec: Math.round(sec), place: place, step: step() });
        idleOn = false;
        input = t;
    }
    ["pointerdown", "pointermove", "touchstart", "wheel", "keydown"].forEach(function (ev) {
        window.addEventListener(ev, touch, { passive: true, capture: true });
    });
    const WALK = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
    window.addEventListener("keydown", function (e) {
        if (WALK[e.code]) held[e.code] = true;
        /* [E] with nothing in reach: he expects something to be there */
        if (e.code === "KeyE" && !e.repeat && run && place === "hall" && !/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || "")) {
            try {
                if (!VoidScene.nearestTarget() && !VoidScene.directed()) {
                    const s = stepRec();
                    s.emptyE = (s.emptyE || 0) + 1;
                    if (s.emptyE % 5 === 3) add("empty", { n: s.emptyE, step: step(), pose: pose() });
                }
            } catch (x) {}
        }
    }, true);
    window.addEventListener("keyup", function (e) { delete held[e.code]; }, true);
    window.addEventListener("blur", function () { Object.keys(held).forEach(function (k) { delete held[k]; }); });

    /* ---- once a second ---------------------------------------------------- */

    let last = performance.now(), frames = 0, frameAt = 0, raf = 0;
    let slowRun = 0, wall = null, scene = 0;
    function frame(ts) {
        raf = requestAnimationFrame(frame);
        frames++;
        const gap = ts - frameAt;
        /* longer than a minute is a closed lid, not the game */
        if (frameAt && gap > FREEZE && gap < 60000 && !document.hidden && place !== "loading")
            problem("freeze", "картинка замерла", place, { ms: Math.round(gap) });
        frameAt = ts;
    }
    function stepRec() {
        const k = place === "corridor" ? place : step() || "door";
        return run.steps[k] || (run.steps[k] = { sec: 0, at: now() });
    }
    function tick() {
        const t = performance.now(), dt = Math.min(3, (t - last) / 1000), root = el("demoGame");
        last = t;
        if (document.hidden) { frames = 0; frameAt = 0; return; }
        const p = where();
        if (p !== place) {
            if (idleOn) { idleOn = false; add("idle", { sec: Math.round((t - input) / 1000), place: place, step: step() }); input = t; }
            place = p;
            if (p !== "pause" && p !== "scene") real = p;            // he pauses to leave: that is not where he was
            slowRun = 0; wall = null;
            Object.keys(held).forEach(function (k) { delete held[k]; });
            if (p !== "scene" && p !== shown) add("place", { place: shown = p });      // back from a scene he is where he was
        }
        data.places[p] = (data.places[p] || 0) + dt;
        const open = !!(root && root.classList.contains("open"));
        if (open && !raf) { frameAt = 0; frames = 0; raf = requestAnimationFrame(frame); }
        if (!open && raf) { cancelAnimationFrame(raf); raf = 0; }

        if (run && open) {
            run.places[p] = (run.places[p] || 0) + dt;
            if (OWN[p]) {
                const s = stepRec();
                s.sec += dt;
                if (t - input > IDLE * 1000) { idleOn = true; s.idle = (s.idle || 0) + dt; }
                if (p === "editor") s.code = (s.code || 0) + dt;
                else if (p === "hall") s.walk = (s.walk || 0) + dt;
            }
            if (!data.env.gpu && /^(corridor|wake|hall)$/.test(p)) card();
            speed(p, dt);
            if (!OWN[p]) { input = t; idleOn = false; }             // the game is speaking: he is not the one who is silent
            pushing(p, dt);
            /* the game holds the camera: it has to give it back */
            scene = p === "scene" ? scene + dt : 0;
            if (scene > 75 && scene - dt <= 75) problem("stuck", "сцена держит камеру дольше 75 секунд", step());
            dirty = true;
        }
    }
    function speed(p, dt) {
        const fps = frames / Math.max(0.2, dt);
        frames = 0;
        if (!/^(corridor|wake|hall|desk|editor|scene|ending)$/.test(p)) return;
        const r = data.perf[p] || (data.perf[p] = { sum: 0, n: 0, min: 999, slow: 0 });
        r.sum += fps; r.n++; r.min = Math.min(r.min, Math.round(fps));
        if (fps < SLOW) { r.slow += dt; if (++slowRun === 5) problem("slow", "меньше " + SLOW + " кадров в секунду", p); }
        else slowRun = 0;
    }
    /* the keys say «walk», the feet stand still */
    let walkedAt = 0;
    function pushing(p, dt) {
        if (p !== "hall") { wall = null; return; }
        let m = 0;
        try { m = VoidScene.walked(); } catch (e) { return; }
        const moving = Math.abs(m - walkedAt) > 0.02;
        walkedAt = m;
        if (!Object.keys(held).length || moving) {
            if (wall && wall.sec >= WALL) add("wall", { sec: Math.round(wall.sec), pose: wall.pose, step: step() });
            wall = null;
            return;
        }
        wall = wall || { sec: 0, pose: pose() };
        wall.sec += dt;
    }

    /* ---- the game's events ------------------------------------------------ */

    function task(id) {
        return run.tasks[id] || (run.tasks[id] = { tries: 0, ok: false, opens: 0, resets: 0, tokens: 0, hints: {}, fails: [] });
    }
    /* what he has in the file that was not there: number and text of each line.
       As many lines as before are compared one by one, so two lines that
       changed places are seen too; otherwise only what is new */
    function changed(code, from) {
        const a = String(code || "").split("\n"), b = String(from || "").split("\n"), was = {}, out = [];
        b.forEach(function (l) { was[l.trim()] = 1; });
        a.forEach(function (l, i) {
            const s = l.trim();
            if (s && (a.length === b.length ? s !== b[i].trim() : !was[s])) out.push((i + 1) + ": " + cut(l, 110));
        });
        return out.slice(0, 8);
    }
    function onGame(e) {
        const d = e.detail || {}, k = d.type;
        if (k === "log") return;
        if (k === "preset_open") { add("preset", { diff: d.picked || d.preset }); return; }
        if (k === "cycle_key") { add("cycle_key", { ok: !!d.ok }); return; }      // CYCLE 42, the access key on its card
        if (k === "start") {
            quiet = false;
            run = { id: d.run || "", diff: d.diff, preset: d.preset || "", assists: d.assists || null, touched: d.touched || [], resumed: !!d.resumed,
                    sandbox: !!d.sandbox, total: d.total || 7, t: now(), end: "", steps: {}, tasks: {}, places: {}, reads: [], cmds: 0, badCmds: 0, faints: 0, notes: 0 };
            if (d.cycle) { run.cycle = d.cycle; run.cli = []; }      // { lang, how, skip }, and every command he types
            data.runs.push(run);
            how = "";
            environment();
            add("start", { diff: d.diff, resumed: run.resumed, sandbox: run.sandbox, step: step(), cycle: d.cycle || undefined });
            return;
        }
        if (!run) return;
        if (k === "edit_open") { task(d.taskId).opens++; task(d.taskId).file = d.file; add("edit_open", { task: d.taskId }); }
        else if (k === "edit_close") { if (!task(d.taskId).ok) add("edit_close", { task: d.taskId }); }
        else if (k === "edit_reset") { task(d.taskId).resets++; add("edit_reset", { task: d.taskId }); }
        else if (k === "token") task(d.taskId).tokens++;
        else if (k === "verdict") verdict(d);
        else if (k === "task_solved") { task(d.taskId).ok = true; }
        else if (k === "hint") { if (d.taskId) { const h = task(d.taskId).hints; h[d.mode] = (h[d.mode] || 0) + 1; } add("hint", { mode: d.mode, task: d.taskId || "" }); }
        else if (k === "cmd") {
            run.cmds++;
            if (!d.ok) run.badCmds++;
            if (run.cli && run.cli.length < 200) run.cli.push([now(), cut(d.line, 90), d.ok ? 1 : 0]);
            add("cmd", { line: cut(d.line, 90), ok: !!d.ok, said: d.ok ? undefined : cut(d.said, 120) });
        }
        else if (k === "lock_miss") { run.lockMiss = (run.lockMiss || 0) + 1; add("lock_miss", { word: cut(d.word, 40) }); }
        else if (k === "app") add("app", { id: d.id });
        else if (k === "look") add("look", { id: d.id });
        else if (k === "core") add("core", { n: d.n, cycle: run.cycle ? 1 : undefined });
        else if (k === "journal") run.notes++;                      // the place «notes» is in the timeline already
        else if (k === "prologue" || k === "ending") add(k, { name: d.name, n: d.n });
        else if (k === "intro_skip") { run.skipped = true; add("skip", {}); }
        else if (k === "faint") {
            run.faints++;
            const s = stepRec();
            s.faints = (s.faints || 0) + 1;
            add("faint", { n: d.n, onFoot: !!d.onFoot });
        }
        else if (k === "stuck") { if (!document.hidden) problem("stuck", "ответ зала не закончился за 20 секунд", d.what); }
        else if (k === "save_fail") problem("save", "браузер не дал записать сохранение", "localStorage");
        else if (k === "secret") add("epilogue", { id: d.id });
        else if (k === "hidden_shown") { run.hiddenShown = run.hiddenShown || !!d.on; add("hidden", { on: !!d.on }); }
        else if (k === "glimpse") add("glimpse", {});
        else if (k === "anchor") add("anchor", {});
        else if (k === "cycle_ending") { run.cycleEnd = d.ending; add("cycle_ending", { ending: d.ending }); }
        else if (k === "end") { run.end = d.result || ""; how = "end"; add("end", { result: d.result, reason: d.reason || "" }); }
        else if (k === "leave") {
            if (!run.end) { how = "leave"; stop(); run.left = data.stop; add("leave", { place: real, step: step() }); }
        }
    }
    function verdict(d) {
        const t = task(d.taskId);
        t.tries++;
        t.file = d.file;
        const rec = { t: now(), n: t.tries, code: changed(d.code, d.from), hand: !!d.hand };
        if (!d.ok) {
            const g = d.diag || {};
            rec.mode = d.mode || "";
            rec.line = g.line || 0;
            rec.msg = cut(g.msg, 160);
            rec.at = cut(g.text, 110);
            rec.plain = d.plain || "";
            const prev = t.fails[t.fails.length - 1];
            if (d.code === d.from) rec.asis = true;
            rec.same = prev && prev.plain === rec.plain && prev.msg === rec.msg ? prev.same + 1 : 1;
            t.fails.push(rec);
            if (t.fails.length > MAX_FAILS) { t.fails.splice(1, 1); t.lost = (t.lost || 0) + 1; }
        } else { t.ok = true; t.okAt = rec.t; t.okCode = rec.code; }
        add(d.ok ? "solved" : "fail", { task: d.taskId, n: t.tries, line: rec.line, plain: rec.plain, mode: rec.mode, same: rec.same, asis: rec.asis });
    }

    /* files, steps, anomalies: the machine's own changes */
    function onOs(kind, d) {
        if (kind === "world" && d.what === "boot") { quiet = true; return; }       // a save being laid out is not play
        if (quiet || !run) return;
        if (kind === "read") {
            if (run.reads.indexOf(d.path) < 0) { run.reads.push(d.path); add("read", { path: d.path }); }
        }
        else if (kind === "quest") { const s = run.steps[d.done]; if (s) s.done = now(); add("step", { done: d.done, next: d.next }); }
        else if (kind === "corruption" && d.delta > 0) { run.anomaly = Math.max(run.anomaly || 0, Math.round(d.value)); }
        else if (kind === "glitch" && d.kind !== "cleared") add("glitch", { kind: d.kind });
        else if (kind === "world" && d.what === "lampFail") add("lamp_fail", { id: d.id });
        else if (kind === "world" && d.what === "secretOpen") { run.secret = "open"; add("secret", {}); }
        else if (kind === "world" && d.what === "room" && d.from !== undefined) add("room", { field: d.field, from: d.from, to: d.to, slip: d.slip ? true : undefined });
        else if (kind === "world" && d.what === "pane") { run.table = "solved"; add("pane", {}); }
        else if (kind === "recover") add("recover", {});
        else if (kind === "doorOpen") add("door", {});
    }

    /* ---- the machine it runs on -------------------------------------------- */

    function environment() {
        const e = data.env, s = typeof settingsState !== "undefined" ? settingsState : {};
        e.window = innerWidth + "x" + innerHeight;
        e.dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
        e.touch = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
        e.from = location.protocol === "file:" ? "папка на диске" : (window.__STATIC_HOST ? "сайт" : "локальный сервер");
        e.mouse = s.mouse; e.volume = s.volMaster; e.voice = s.voiceOn;
    }
    /* asked only while the hall is being drawn: on a canvas nobody has
       touched yet the question itself would make a context, a wrong one */
    function card() {
        try {
            const c = el("dgVoidCanvas"), gl = c && (c.getContext("webgl") || c.getContext("experimental-webgl")), x = gl && gl.getExtension("WEBGL_debug_renderer_info");
            data.env.gpu = gl ? cut(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER), 120) : "нет WebGL";
        } catch (err) { data.env.gpu = "?"; }
    }

    /* CYCLE 42: what he has found of the things that are nowhere else. Read off
       the world and not off the events, so an earlier evening counts too */
    function cycle(w, ex) {
        const been = function (p) { return !!w.visited[p]; };
        return {
            done: Object.keys(w.repaired || {}),
            due: Cycle.SHARDS.map(function (x, i) { return i + 1; }).filter(function (n) { return Depth.due(w, n); }),
            read: Cycle.SHARDS.map(function (x, i) { return i + 1; }).filter(function (n) { return been(Cycle.shardFile(n)); }),
            width: w.room.w, wide: !!ex.wide || w.room.w > 16, niche: !!ex.niche, stood: w.room.w >= Cycle.NICHE_W || !!ex.niche,
            hidden: Cycle.HIDDEN.filter(been), echo: been("/dev/crystal_echo"),
            window: !!w.pane, glimpse: !!w.glimpse, open: !!w.secretOpen, anchor: !!w.memoryAnchor
        };
    }

    /* ---- where it ended ----------------------------------------------------- */

    function stop() {
        const s = data.stop = { t: now(), how: how, place: real, step: step(), idle: Math.round((performance.now() - input) / 1000) };
        if (real === "hall" || real === "corridor") s.pose = pose();
        try {
            if (run && typeof VoidOS !== "undefined") {
                const w = VoidOS.world;
                run.solved = Object.keys(w.repaired || {}).filter(function (id) { return id !== "room-shadow"; }).length;
                if ((w.repaired || {})["room-shadow"]) run.secret = "solved";
                const ex = w.examined || {};
                run.table = w.pane ? "solved" : ex.sheet ? "sheet" : ex.wide ? "wide" : ex.nook ? "edge" : "";
                run.examined = Object.keys(ex);
                run.smoke = Math.round((w.smoke || 0) * 100);
                run.walked = Math.round(VoidScene.walked());
                if (run.cycle) run.c42 = cycle(w, ex);
            }
        } catch (e) {}
        const ed = real === "editor" && el("dgEdFile");
        if (ed) s.file = ed.textContent;
        return s;
    }
    /* "" in a stored record means the page never said goodbye: it crashed */
    window.addEventListener("pagehide", function () { if (how !== "end" && how !== "leave") how = "closed"; });
    window.addEventListener("pageshow", function (e) { if (e.persisted && how === "closed") how = ""; });
    document.addEventListener("visibilitychange", function () {
        frameAt = 0;
        if (document.hidden && !how) how = "hidden";
        else if (!document.hidden && how === "hidden") how = "";
    });

    function rounded(o) { const r = {}; Object.keys(o).forEach(function (k) { r[k] = typeof o[k] === "number" ? Math.round(o[k]) : o[k]; }); return r; }
    /* a copy fit to store and to send */
    function snapshot() {
        if (how !== "leave" && how !== "end") stop(); else if (data.stop) data.stop.how = how;
        if (how === "end" && (!data.stop || data.stop.how !== "end")) stop();
        dirty = false;
        if (!data.env.window) environment();
        const out = Object.assign({}, data, { sec: Math.round(performance.now() / 1000), places: rounded(data.places), perf: {} });
        Object.keys(data.perf).forEach(function (p) {
            const r = data.perf[p];
            out.perf[p] = { avg: Math.round(r.sum / Math.max(1, r.n)), min: r.min, slow: Math.round(r.slow) };
        });
        out.runs = data.runs.map(function (r) {
            const steps = {};
            Object.keys(r.steps).forEach(function (k) { steps[k] = rounded(r.steps[k]); });
            return Object.assign({}, r, { places: rounded(r.places), steps: steps });
        });
        return JSON.parse(JSON.stringify(out));
    }

    window.addEventListener("dg:event", function (e) { try { onGame(e); } catch (x) {} });
    document.addEventListener("DOMContentLoaded", function () {
        try { VoidOS.onChange(function (k, d) { try { onOs(k, d || {}); } catch (x) {} }); } catch (e) {}
        setInterval(function () { try { tick(); } catch (e) {} }, 1000);
    });

    return {
        snapshot: snapshot, problem: problem,
        get dirty() { return dirty; },
        get run() { return run; },
        get started() { return data.runs.length > 0; }
    };
})();
