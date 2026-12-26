/* ============================================================
   TERMINAL: SHATTERED — demo
   ------------------------------------------------------------
   The playable demo: stages, window manager, desktop apps, repair pane.

   Part 6/13 of the deck's script, loaded in order by index.html.
   These are classic scripts sharing one global lexical scope —
   see docs/ARCHITECTURE.md before moving anything between files.
   ============================================================ */

    const DG = (function () {
        /* every timer of the run is pausable (js/core/21a-clock.js) */
        const setTimeout = GameClock.setTimeout, clearTimeout = GameClock.clearTimeout;


        /* Locale-aware string lookup.  Delegates to the global `t()`
           defined alongside STRINGS; if for some reason it is not
           reachable yet (init race), fall back to the key itself. */
        function tx(key) {
            try {
                if (typeof t === "function") return t(key);
                if (typeof window !== "undefined"
                    && window.STRINGS
                    && window.settingsState
                    && window.STRINGS[window.settingsState.locale]
                    && window.STRINGS[window.settingsState.locale][key] != null) {
                    return window.STRINGS[window.settingsState.locale][key];
                }
            } catch (e) {}
            return key;
        }

        /* Pull a task field from i18n, as `demo.task.<id>.<field>`.
           Tries `strId` first, then the plain `id`: hints have to name
           real syntax and so exist once per language, while the title and
           Alice's line describe the room and are written once per task.
           Falls back to whatever is inline in the ladder table. */
        function taskField(task, field) {
            if (!task) return "";
            const ids = task.strId ? [task.strId, task.id] : [task.id];
            for (let i = 0; i < ids.length; i++) {
                const key = "demo.task." + ids[i] + "." + field;
                try {
                    if (typeof t === "function") {
                        const v = t(key);
                        if (v && v !== key) return withAnchors(v);
                    }
                    if (typeof window !== "undefined"
                        && window.STRINGS
                        && window.settingsState) {
                        const loc = window.STRINGS[window.settingsState.locale];
                        if (loc && loc[key] != null) return withAnchors(loc[key]);
                    }
                } catch (e) {}
            }
            return withAnchors(task[field] || "");
        }

        /* the seven, and the one outside them (05e-secret.js) */
        function taskById(id) {
            if (id === "room-shadow") return typeof Secret !== "undefined" ? Secret.task(state.diff) : null;
            return (state.tasks || []).filter(function (t) { return t.id === id; })[0] || null;
        }
        function solvedCount() {
            const r = VoidOS.world.repaired || {};
            return (state.tasks || []).filter(function (t) { return !!r[t.id]; }).length;
        }

        /* per-difficulty knobs */
        const PROFILES = {
            /* `lang` used to name the language each difficulty played in —
               Python / C++ / Pure C. One ladder now serves all three, so the
               field was both dead and misleading and has been dropped; the
               editor takes its language tag from the task itself. */
            easy: {
                label:        "EASY // SAFE MODE",
                sanityDecay:  0.15,
                fearGainBad:  8,
                fearGainGood: -4,
                ghostChance:  0.18,
                shakeChance:  0.15,
                shakeHard:    false,
                voice:        true,     // every difficulty speaks: the voice-over ships with the game
                bootDelay:    1800
            },
            medium: {
                label:        "MEDIUM // STANDARD",
                sanityDecay:  0.35,
                fearGainBad:  16,
                fearGainGood: -3,
                ghostChance:  0.45,
                shakeChance:  0.50,
                shakeHard:    false,
                voice:        true,     // every difficulty speaks: the voice-over ships with the game
                bootDelay:    2200
            },
            hard: {
                label:        "HARD // BARE CORE",
                sanityDecay:  0.60,
                fearGainBad:  28,
                fearGainGood: -2,
                ghostChance:  0.85,
                shakeChance:  0.90,
                shakeHard:    true,
                voice:        true,
                bootDelay:    2600
            }
        };
        /* CYCLE 42 (05i-cycle42.js) is Bare Core in everything it does not say
           otherwise: the same smoke, the same heeling hall, the same nerves */
        PROFILES.cycle42 = Object.assign({}, PROFILES.hard, { label: "CYCLE 42 // CORE REVISION" });
        function cyc() { return typeof Cycle !== "undefined" && Cycle.on() ? Cycle : null; }
        function bareCore() { return Cycle.base(state.diff) === "hard"; }

        /* Which anomaly a failed repair writes into the room. Chosen so the
           room breaks in the shape of the mistake: a loop that walks past
           its own range duplicates things, a condition that never lets go
           makes the door retry forever, a light told to stay off flickers,
           and anything that loses the room's record of itself makes the
           floor disagree with itself.

           Five kinds for six tasks, so one repeats -- `sessions` and
           `anchors` share `drift` on purpose: both are the room losing its
           grip on what it used to be. Documented in docs/GAME.md. */
        /* the fog file of any language: { ok, mode, track, lines, diag } */
        function ventRun(code) { return Vent.read(code, this.lang); }
        /* the list of pylons: { ok, mode, steps, bound, lines, diag } */
        function anchorRun(code) { return Anchors.read(code, this.lang, ANCHORS_NEED); }

        const TASK_GLITCH = {
            "room-lamp":     "flicker",
            "room-fog":      "ghost",
            "room-interlock": "dup",
            "room-door":     "loop",
            "room-sessions": "drift",
            "room-anchors":  "drift",
            "room-override": "loop"
        };

        /* ============================================================
           THE LADDER

           Difficulty picks the language, exactly as the difficulty screen
           promises: Python on EASY, C++ on MEDIUM, plain C on HARD. What
           it does not pick is how hard the *ideas* are. All three ladders
           ask the same seven questions in the same order, because the story
           depends on the room changing in the same way -- and because an
           off-by-one is an off-by-one whether it is written `range(1, 4)`
           or `panel = 1; panel < 4`. Nobody is asked to manage memory by
           hand on any difficulty.

           Two identities per task:
             `id`     the world identity. Quests, anomalies, /opt/room
                      paths and `world.repaired` all key off it, so it is
                      the same on every difficulty.
             `strId`  the localisation identity. Hints have to name real
                      syntax, so they differ per language. taskField()
                      prefers strId and falls back to id, which lets the
                      title and Alice's line be written once per task.

           Shape of the run: one config file to learn on, logic problems in
           the middle (one of which can only be solved by walking to the
           wall instruments), two story tasks carrying the twist, and an
           override that breaks the airlock open at the end.
           ============================================================ */
        /* ============================================================
           THE FAKE COMPILER
           ------------------------------------------------------------
           A failed repair used to say one of two sentences and a file
           name. No line, no column, no reason — on the one surface whose
           whole premise is a machine that answers you honestly. Worse, it
           lied in both directions: the branch-swap fix (which `room-door`
           *teaches* two tasks later) was reported as "the bug is still
           there", and a C build that reads past the end of its array was
           reported as "it compiles".

           So a failure is now an object, not a boolean:

             { line, col, severity: "error"|"warning",
               flag: "-Werror=array-bounds"|null,
               msg:  "array subscript is out of bounds",
               fn:   "main"|"<module>"|null,
               notes: [{line, col, msg}],
               run:   ["core: bind anchor01  ok", ...] }

           line/col are searched in the buffer the PLAYER is holding —
           never in task.code — so they stay right after any edit.

           Everything the pane prints is machine vocabulary and is NOT
           translated, same rule as ls/ps/dmesg (docs/ARCHITECTURE.md,
           "Локализация"). The plain-language explanation already has a
           home: the `?? для жюри` button.
           ============================================================ */

        /* Two digits, the way the gutter numbers its rows, so a diagnostic
           that says :06: points at the row marked 06. NOT called pad2 —
           07-deck.js already owns that global, and shadowing it is the
           exact trap docs/ARCHITECTURE.md warns about under "Голое имя
           функции, совпадающее с глобальным". */
        function edPad2(n) { return (n < 10 ? "0" : "") + n; }

        /* Match against code, not against the player's notes. Someone who
           comments the old line out instead of deleting it has fixed the
           bug; someone who writes the missing anchor names in a TODO has
           not. Block comments are blanked rather than removed so the line
           count — and therefore every diagnostic line number — is
           unchanged. `#` is only a comment on the Python ladder and in the
           room config; in C it would eat a preprocessor directive. */
        function stripComments(src, lang) {
            let s = String(src || "");
            s = s.replace(/\/\*[\s\S]*?\*\//g, function (m) {
                return m.replace(/[^\n]/g, " ");
            });
            s = s.replace(/\/\/[^\n]*/g, "");
            if (lang === "PYTHON" || lang === "ROOM-CFG") s = s.replace(/#[^\n]*/g, "");
            return s;
        }

        function findIn(code, re) {
            const lines = String(code || "").split("\n");
            const rx = new RegExp(re.source, (re.flags || "").replace("g", ""));
            for (let i = 0; i < lines.length; ++i) {
                const m = lines[i].match(rx);
                if (m) return { line: i + 1, col: m.index + 1, text: lines[i] };
            }
            return { line: 1, col: 1, text: lines[0] || "" };
        }

        function dg(raw, at, severity, flag, msg, extra) {
            const p = findIn(raw, at);
            const d = { line: p.line, col: p.col, text: p.text,
                        severity: severity, flag: flag || null, msg: msg };
            extra = extra || {};
            if (extra.fn)  d.fn  = extra.fn;
            if (extra.run) d.run = extra.run;
            if (extra.notes) {
                d.notes = extra.notes.map(function (n) {
                    const q = findIn(raw, n[0]);
                    return { line: q.line, col: q.col, msg: n[1] };
                });
            }
            return d;
        }

        /* The build command is not new data — it is already the first line
           of every task's success log, so a failed build echoes exactly the
           command a successful one would. */
        function buildCmd(task)  { return ((task.success && task.success[0]) || "$ build").replace(/^\$\s*/, ""); }
        function buildTool(task) { return buildCmd(task).split(/\s+/)[0]; }

        /* One renderer, two consumers: the pane under the editor and the
           terminal scrollback, so the reason survives closing the editor. */
        function diagLines(task, d) {
            const out  = [];
            const tool = buildTool(task);
            const at   = function (l, c) { return task.file + ":" + edPad2(l) + ":" + edPad2(c) + ": "; };
            out.push({ cls: "sev-cmd", text: "$ " + buildCmd(task) });

            if (tool === "python3") {
                /* Python has no static diagnostics — the honest shape is a
                   traceback with the real line, or a RuntimeWarning. */
                if (d.severity === "error") {
                    out.push({ cls: "sev-ctx",   text: "Traceback (most recent call last):" });
                    out.push({ cls: "sev-ctx",   text: '  File "' + task.file + '", line ' + d.line +
                                                       ", in " + (d.fn || "<module>") });
                    out.push({ cls: "sev-ctx",   text: "    " + String(d.text || "").trim() });
                    out.push({ cls: "sev-error", text: "RoomError: " + d.msg });
                } else {
                    out.push({ cls: "sev-warning",
                               text: task.file + ":" + d.line + ": RoomWarning: " + d.msg });
                }
            } else if (tool === "roomctl") {
                out.push({ cls: "sev-" + d.severity,
                           text: at(d.line, d.col) + d.severity + ": " + d.msg + " [roomctl]" });
            } else {                                   /* gcc / g++ */
                if (d.fn) out.push({ cls: "sev-ctx", text: task.file + ": In function '" + d.fn + "':" });
                out.push({ cls: "sev-" + d.severity,
                           text: at(d.line, d.col) + d.severity + ": " + d.msg +
                                 (d.flag ? " [" + d.flag + "]" : "") });
            }
            (d.notes || []).forEach(function (n) {
                out.push({ cls: "sev-note", text: at(n.line, n.col) + "note: " + n.msg });
            });
            if (d.severity === "error" && (tool === "gcc" || tool === "g++")) {
                out.push({ cls: "sev-error", text: "cc1: all warnings being treated as errors" });
                out.push({ cls: "sev-error", text: "make: *** [" + task.file + "] Error 1" });
            }
            (d.run || []).forEach(function (l) { out.push({ cls: "sev-run", text: l }); });
            return out;
        }

        /* ------------------------------------------------------------
           room-interlock — a semantic check, all three ladders.

           The rule is one sentence: RELEASE while the pressure is BELOW
           the vent limit, HOLD at the limit and above. That sentence has
           more than one correct spelling:

               if p <  L: release else: hold     <- canonical
               if p <= L: release else: hold
               if L >  p: release else: hold
               if p >  L: hold    else: release  <- branches swapped
               if p >= L: hold    else: release

           The old literal check knew only the first and told everyone else
           "the bug is still there" — which is the fix `room-door` asks for
           two tasks later. So read the snippet instead of matching it: pull
           the limit out of the assignment, pull (left, op, right) out of
           the condition, normalise it to pressure-first, and require the
           branch that runs on LOW pressure to be the release.

           NOTHING here may print the correct limit. It is rolled at boot
           and exists only on a plate in the room — docs/ARCHITECTURE.md,
           "Проверка, которой нет в таблице". The closure touches VoidOS
           only when ▶ is pressed, so the temporal-dead-zone rule holds.
           ------------------------------------------------------------ */
        function interlockCheck(d) {
            const q = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
            const P = "(?:" + q(d.press) + "\\s*\\(\\s*\\))";
            const CMP = new RegExp("(" + P + "|PRESSURE_LIMIT)\\s*(<=|>=|<|>)\\s*(" + P + "|PRESSURE_LIMIT)");
            const FLIP = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" };
            return function (src, raw) {
                const want    = VoidOS.world.gauges.vent;
                const chamber = VoidOS.world.gauges.pressure;

                /* --- 1. the number off the plate --- */
                if (/PRESSURE_LIMIT\s*=\s*\d+\s*,\s*\d/.test(src)) {
                    return dg(raw, /PRESSURE_LIMIT\s*=/, "error", "-Werror=room-literal",
                              "expected '.' in the vent limit, found ','");
                }
                const asg = src.match(/PRESSURE_LIMIT\s*=\s*([+-]?\d+(?:\.\d+)?)\s*[fF]?/);
                if (!asg) {
                    return dg(raw, /PRESSURE_LIMIT/, "error", "-Werror=room-literal",
                              "'PRESSURE_LIMIT' is not assigned a number", { fn: d.fn });
                }
                const got = parseFloat(asg[1]);
                if (Math.abs(got) < 1e-9) {
                    return dg(raw, /PRESSURE_LIMIT\s*=/, "error", "-Werror=room-placeholder",
                              "'PRESSURE_LIMIT' is still the 0.0 placeholder", {
                        fn: d.fn,
                        run: ["interlock: no limit to compare against",
                              "interlock: safety refuses to arm. barrier stays up."] });
                }
                if (Math.abs(got - chamber) < 1e-6) {
                    return dg(raw, /PRESSURE_LIMIT\s*=/, "error", "-Werror=room-literal",
                              "'PRESSURE_LIMIT' holds the chamber reading, not the valve limit", {
                        fn: d.fn,
                        run: ["interlock: " + got.toFixed(1) +
                              " bar is what the manometer says; the plate is on the valve"] });
                }
                if (Math.abs(got - want) > 0.001) {
                    return dg(raw, /PRESSURE_LIMIT\s*=/, "error", "-Werror=room-literal",
                              "'PRESSURE_LIMIT' does not match the vent valve plate", {
                        fn: d.fn,
                        run: ["interlock: refusing a limit the valve never stamped"] });
                }

                /* --- 2. the comparison, normalised to pressure-first --- */
                const c = src.match(CMP);
                if (!c) {
                    return dg(raw, /\bif\b/, "error", "-Werror=room-logic",
                              "no comparison between the chamber pressure and 'PRESSURE_LIMIT'",
                              { fn: d.fn });
                }
                const leftIsP  = c[1].indexOf("(") >= 0;
                const rightIsP = c[3].indexOf("(") >= 0;
                if (leftIsP === rightIsP) {
                    return dg(raw, CMP, "error", "-Werror=room-logic",
                              "comparison does not put the pressure against 'PRESSURE_LIMIT'",
                              { fn: d.fn });
                }
                const op = leftIsP ? c[2] : FLIP[c[2]];
                const lowTakesThen = (op === "<" || op === "<=");

                /* --- 3. which call runs when the pressure is low --- */
                const after = src.slice(src.indexOf(c[0]) + c[0].length);
                const iRel  = after.indexOf(d.release);
                const iHold = after.indexOf(d.hold);
                if (iRel < 0 || iHold < 0) {
                    return dg(raw, /\bif\b/, "error", "-Werror=room-logic",
                              "'" + (iRel < 0 ? d.release : d.hold) +
                              "' is gone — there is a pressure with no branch",
                              { fn: d.fn });
                }
                if (lowTakesThen !== (iRel < iHold)) {
                    return dg(raw, CMP, "error", "-Werror=room-logic",
                              "interlock releases at or above the vent limit; the valve plate says below", {
                        fn: d.fn,
                        run: ["interlock: pressure " + chamber.toFixed(1) + " bar -> " + d.hold,
                              "interlock: barrier stays up"] });
                }
                return null;
            };
        }

        /* ------------------------------------------------------------
           room-anchors — the file is run, not read: Anchors, 05g-run.js.
           Only the names are kept here.
           ------------------------------------------------------------ */
        /* The anchor names are rolled per run, like the vent limit. With
           fixed names `active = ["anchor03"]` answers itself — anyone, or
           any chatbot, fills in 01 and 02 without leaving the chair. Now
           the only copy of the set is /var/log/anchor.log, which exists
           once the player has read the plate on pylon 1. The ladders and
           the i18n hints are written with anchor01..03 / {A1}..{A3} and
           rewritten at run start. Sorted, so the log, the override key
           order and the hints all agree on "first", "second", "third". */
        let ANCHORS_NEED = ["anchor01", "anchor02", "anchor03"];

        /* Canonical, not rolled. The logs name these three and Neikon reads
           the logs aloud from takes made ahead — a different set per run
           would put one set on screen and none in his mouth. The puzzle is
           still finding them among nineteen in /dev/anchors. */
        const ANCHORS_CANON = ["anchor04", "anchor11", "anchor17"];
        function rollAnchors() {
            ANCHORS_NEED = (cyc() ? Cycle.ANCHORS : ANCHORS_CANON).slice();
            return ANCHORS_NEED.slice();
        }

        /* Two passes so a roll like [anchor03, ...] cannot be rewritten
           twice. `{A1}`..`{A3}` is the i18n spelling of the same thing,
           numbers only, because the hints say "01, 02 and 03". */
        function withAnchors(s) {
            if (typeof s !== "string") return s;
            return s.replace(/anchor0([123])/g, "\u0000$1")
                    .replace(/\u0000([123])/g, function (_, k) { return ANCHORS_NEED[k - 1]; })
                    .replace(/\{A([123])\}/g, function (_, k) { return ANCHORS_NEED[k - 1].replace("anchor", ""); });
        }

        /* ------------------------------------------------------------
           room-door — which call sits on the damaged-image path.
           The old regex started at `image_is_damaged` and never looked
           left of it, so negating the condition — a correct fix — was
           failed as "the bug is still there".
           ------------------------------------------------------------ */
        function doorCheck(d) {
            return function (src, raw) {
                const c = src.match(/if\s*\(?\s*(!|not\s+)?\s*image_is_damaged\s*\(\s*\)/);
                if (!c) {
                    return dg(raw, /\bif\b/, "error", "-Werror=room-logic",
                              "nothing tests 'image_is_damaged'", { fn: d.fn });
                }
                const after  = src.slice(src.indexOf(c[0]) + c[0].length);
                const iOpen  = after.indexOf(d.open);
                const iRetry = after.indexOf(d.retry);
                if (iOpen < 0 || iRetry < 0) {
                    /* The old text, "no path holds the door", sent players
                       looking for a door.hold() / door.halt() that does not
                       exist. Say what the controller actually exposes. */
                    return dg(raw, /else/, "error", "-Werror=room-logic",
                              "'" + (iOpen < 0 ? d.open : d.retry) + "' is gone; door0 is driven by '" +
                              d.open + "' and '" + d.retry + "' only, and both paths are needed",
                              { fn: d.fn });
                }
                const negated = !!c[1];
                const damagedOpens = negated ? (iRetry < iOpen) : (iOpen < iRetry);
                if (damagedOpens) {
                    return dg(raw, new RegExp(d.open.replace(".", "\\.") + "\\s*\\("),
                              "warning", "-Wroom-logic",
                              "'" + d.open + "' is on the damaged-image path", {
                        fn: d.fn,
                        run: ["door0: image damaged -> opening anyway",
                              "door0: reload -> damaged -> opening -> reload ...",
                              "doorctl: watchdog: door0 never settles"] });
                }
                return null;
            };
        }

        /* ------------------------------------------------------------
           room-override — does the loop push every key, and only keys
           that exist? The literal `i < 3` check rejected `i <= 2` and
           `i < count`, and the Python one rejected idiomatic
           `range(len(KEYS))`. Read the bound instead.
           ------------------------------------------------------------ */
        function overrideCheck(d) {
            return function (src, raw) {
                const m = src.match(d.listRe);
                const all = m ? (m[1].match(/"[^"]*"|'[^']*'/g) || []) : [];
                const n = all.length;
                /* python: range(a, b) | range(b);  c/c++: i = a; i < b | i <= b */
                const py = src.match(/range\s*\(\s*(?:(\d+)\s*,\s*)?([^)]+)\)/);
                const cc = src.match(/for\s*\([^;]*?(\w+)\s*=\s*(\d+)\s*;\s*\1\s*(<=|<)\s*([^;]+);/);
                let lo = 0, hi = n;
                if (cc) {
                    lo = parseInt(cc[2], 10);
                    hi = /size\(\)|sizeof|count/.test(cc[4]) ? n
                       : parseInt(cc[4], 10) + (cc[3] === "<=" ? 1 : 0);
                } else if (py) {
                    lo = py[1] ? parseInt(py[1], 10) : 0;
                    hi = /len\s*\(/.test(py[2]) ? n : parseInt(py[2], 10);
                }
                if (!isFinite(lo) || !isFinite(hi)) return null;
                if (hi > n) {
                    return dg(raw, new RegExp(d.keys + "\\s*\\["), "error", "-Werror=array-bounds",
                              "array subscript " + (hi - 1) + " is above array bounds of '" +
                              d.decl + "[" + n + "]'", {
                        fn: d.fn, notes: [[d.listRe, "while referencing '" + d.keys + "'"]] });
                }
                if (lo > 0 || hi < n) {
                    const pushed = all.slice(lo, hi).map(function (s) { return s.slice(1, -1); });
                    return dg(raw, cc ? /for\s*\(/ : /range\s*\(/, "warning", "-Wroom-bound",
                              "loop covers " + (hi - lo) + " of " + n + " keys in '" + d.keys + "'", {
                        fn: d.fn,
                        run: pushed.map(function (k) { return "lock: key " + k + " accepted"; })
                             .concat(["lock: sequence rejected — expected " + n +
                                      " keys, got " + pushed.length, "door0: SEALED"]) });
                }
                return null;
            };
        }

        const LADDER_PY = [
            {
                id:      "room-lamp",
                tier:    "intro",
                lang:    "ROOM-CFG",
                file:    "/opt/room/lamp.cfg",
                code:
                    "# /opt/room/lamp.cfg — северный светильник\n" +
                    "\n" +
                    "id       = lamp1\n" +
                    "power    = disabled\n" +
                    "level    = 0.85\n" +
                    "warmup   = 1.2\n",
                must:    [/power\s*=\s*enabled\b/i],
                mustNot: [/power\s*=\s*disabled\b/i],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /power\s*=\s*disabled/i, "error", null,
                                  "'power' is 'disabled'; refusing to bring lamp1 up");
                    },
                    partial: function (raw) {
                        return dg(raw, /power\s*=\s*\S+/i, "error", null,
                                  "unknown value for key 'power'",
                                  { notes: [[/power\s*=/i, "valid values: enabled, disabled"]] });
                    }
                },
                success: [
                    "$ roomctl apply /opt/room/lamp.cfg",
                    "lamp1: power enabled, level 0.85",
                    "lamp1: up"
                ],
                effect:  { lamp: "lamp1", on: true }
            },
            {
                id:      "room-fog",
                strId:   "room-fog-py",   // hints name real syntax
                tier:    "mid",
                lang:    "PYTHON",
                file:    "/opt/room/fog.py",
                code:
                    "# /opt/room/fog.py — взвесь в объёме\n" +
                    "# паспорт фильтров: /etc/filters.conf\n" +
                    "\n" +
                    "density = 0.11\n" +
                    "\n" +
                    "for f in filters.online():\n" +
                    "    density = density + 0.03\n" +
                    "\n" +
                    "room.set_fog(density)\n",
                run:     ventRun,          // executed, not read: 05g-run.js
                success: [
                    "$ python3 /opt/room/fog.py",
                    "filter 1: -0.03",
                    "filter 2: -0.03",
                    "filter 3: -0.03",
                    "volume: density 0.02 — видно стены"
                ],
                effect:  { fog: 0.02 }
            },
            {
                id:      "room-interlock",
                strId:   "room-interlock-py",   // hints name real syntax
                tier:    "mid",
                lang:    "PYTHON",
                file:    "/opt/room/interlock.py",
                code:
                    "# /opt/room/interlock.py — предохранитель перегородки\n" +
                    "# правило и предел выбиты на табличке у клапана.\n" +
                    "# в системе их нет.\n" +
                    "\n" +
                    "PRESSURE_LIMIT = 0.0\n" +
                    "\n" +
                    "if room.pressure() > PRESSURE_LIMIT:\n" +
                    "    interlock.release()\n" +
                    "else:\n" +
                    "    interlock.hold()\n",
                /* The limit is rolled at boot and written down nowhere on
                   disk, so the check is assembled from world state at the
                   moment the player presses RUN — and never prints it. */
                check: interlockCheck({ press: "room.pressure",
                                        release: "interlock.release",
                                        hold: "interlock.hold", fn: "<module>" }),
                success: [
                    "$ python3 /opt/room/interlock.py",
                    "interlock: pressure below vent limit",
                    "interlock: released",
                    "barrier: 4 panels down",
                    "lamp2: feed restored  (svc start lamp2)"
                ],
                effect:  { barrier: 0, interlock: true }
            },
            {
                id:      "room-door",
                strId:   "room-door-py",   // hints name real syntax
                tier:    "mid",
                lang:    "PYTHON",
                file:    "/opt/room/doorctl.py",
                code:
                    "# /opt/room/doorctl.py — контроллер двери\n" +
                    "\n" +
                    "if image_is_damaged():\n" +
                    "    door.open()\n" +
                    "else:\n" +
                    "    door.retry()\n",
                check: doorCheck({ open: "door.open", retry: "door.retry", fn: "<module>" }),
                success: [
                    "$ python3 /opt/room/doorctl.py",
                    "door0: image damaged -> holding",
                    "door0: retry loop stopped"
                ],
                effect:  { door: "halted" }
            },
            {
                id:      "room-sessions",
                strId:   "room-sessions-py",   // hints name real syntax
                tier:    "story",
                lang:    "PYTHON",
                file:    "/opt/room/sessions.py",
                code:
                    "# /opt/room/sessions.py — журнал сеансов\n" +
                    "# добавить запись в список: history.append(s)\n" +
                    "\n" +
                    "history = []\n" +
                    "\n" +
                    "for s in vault.sessions():\n" +
                    "    history = [s]\n" +
                    "\n" +
                    "core.remember(history)\n",
                must:    [/history\.append\s*\(\s*s\s*\)/],
                mustNot: [/history\s*=\s*\[\s*s\s*\]/],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /history\s*=\s*\[\s*s\s*\]/, "warning", "-Wroom-index",
                                  "'history' is rebound inside the loop; the previous value is discarded", { fn: "<module>",
                                  run: ["blackbox: 6 pre-crash frames recovered",
                                        "core: history restored — 1 frame (5 overwritten)"] });
                    },
                    partial: function (raw) {
                        return dg(raw, /history\s*=\s*\[\s*s\s*\]/, "error", "-Werror=room-index",
                                  "'history' is still rebound in the same loop", { fn: "<module>",
                                  notes: [[/history\s*\.\s*append\s*\(/, "the corrected write is here"]] });
                    }
                },
                success: [
                    "$ python3 /opt/room/sessions.py",
                    "blackbox: 6 pre-crash frames recovered",
                    "core: history restored — 6 frames",
                    "core: window: last 80 seconds before the breach"
                ],
                effect:  { sessions: true }
            },
            {
                id:      "room-anchors",
                strId:   "room-anchors-py",   // hints name real syntax
                tier:    "story",
                lang:    "PYTHON",
                file:    "/opt/room/anchors.py",
                code:
                    "# /opt/room/anchors.py — привязка комнаты к ядру\n" +
                    "# core0 держится на этих якорях\n" +
                    "\n" +
                    "active = [\"anchor03\"]\n" +
                    "\n" +
                    "for a in active:\n" +
                    "    core.bind(a)\n",
                run:     anchorRun,        // executed, not read: 05g-run.js
                success: [
                    "$ python3 /opt/room/anchors.py",
                    "core: bind anchor01  ok",
                    "core: bind anchor02  ok",
                    "core: bind anchor03  ok",
                    "core: coherence 100% — volume stable"
                ],
                effect:  { anchors: true }
            },
            {
                id:      "room-override",
                strId:   "room-override-py",   // hints name real syntax
                tier:    "hard",
                lang:    "PYTHON",
                file:    "/opt/room/override.py",
                code:
                    "# /opt/room/override.py — аварийный сброс замка шлюза\n" +
                    "# замок принимает якоря по порядку.\n" +
                    "\n" +
                    "KEYS = [\"anchor01\", \"anchor02\", \"anchor03\"]\n" +
                    "\n" +
                    "for i in range(1, len(KEYS)):\n" +
                    "    lock.push(KEYS[i])\n" +
                    "\n" +
                    "lock.commit()\n",
                check: overrideCheck({ keys: "KEYS", listRe: /KEYS\s*=\s*\[([^\]]*)\]/,
                                      decl: "list", fn: "<module>" }),
                success: [
                    "$ python3 /opt/room/override.py",
                    "lock: key anchor01 accepted",
                    "lock: key anchor02 accepted",
                    "lock: key anchor03 accepted",
                    "lock: sequence complete — protocol override",
                    "door0: OPEN"
                ],
                effect:  { unlocked: true }
            }
        ];

        const LADDER_CPP = [
            {
                id:      "room-lamp",
                tier:    "intro",
                lang:    "ROOM-CFG",
                file:    "/opt/room/lamp.cfg",
                code:
                    "# /opt/room/lamp.cfg — северный светильник\n" +
                    "\n" +
                    "id       = lamp1\n" +
                    "power    = disabled\n" +
                    "level    = 0.85\n" +
                    "warmup   = 1.2\n",
                must:    [/power\s*=\s*enabled\b/i],
                mustNot: [/power\s*=\s*disabled\b/i],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /power\s*=\s*disabled/i, "error", null,
                                  "'power' is 'disabled'; refusing to bring lamp1 up");
                    },
                    partial: function (raw) {
                        return dg(raw, /power\s*=\s*\S+/i, "error", null,
                                  "unknown value for key 'power'",
                                  { notes: [[/power\s*=/i, "valid values: enabled, disabled"]] });
                    }
                },
                success: [
                    "$ roomctl apply /opt/room/lamp.cfg",
                    "lamp1: power enabled, level 0.85",
                    "lamp1: up"
                ],
                effect:  { lamp: "lamp1", on: true }
            },
            {
                id:      "room-fog",
                strId:   "room-fog-cpp",   // hints name real syntax
                tier:    "mid",
                lang:    "C++",
                file:    "/opt/room/fog.cpp",
                code:
                    "// /opt/room/fog.cpp — взвесь в объёме\n" +
                    "// паспорт фильтров: /etc/filters.conf\n" +
                    "\n" +
                    "float density = 0.11f;\n" +
                    "\n" +
                    "for (auto &f : filters.online()) {\n" +
                    "    density = density + 0.03f;\n" +
                    "}\n" +
                    "\n" +
                    "room.set_fog(density);\n",
                run:     ventRun,          // executed, not read: 05g-run.js
                success: [
                    "$ g++ -O2 /opt/room/fog.cpp -o fog && ./fog",
                    "filter 1: -0.03",
                    "filter 2: -0.03",
                    "filter 3: -0.03",
                    "volume: density 0.02 — видно стены"
                ],
                effect:  { fog: 0.02 }
            },
            {
                id:      "room-interlock",
                strId:   "room-interlock-cpp",   // hints name real syntax
                tier:    "mid",
                lang:    "C++",
                file:    "/opt/room/interlock.cpp",
                code:
                    "// /opt/room/interlock.cpp — предохранитель перегородки\n" +
                    "// правило и предел выбиты на табличке у клапана.\n" +
                    "// в системе их нет.\n" +
                    "\n" +
                    "float PRESSURE_LIMIT = 0.0f;\n" +
                    "\n" +
                    "if (room.pressure() > PRESSURE_LIMIT) {\n" +
                    "    interlock.release();\n" +
                    "} else {\n" +
                    "    interlock.hold();\n" +
                    "}\n",
                /* The limit is rolled at boot and written down nowhere on
                   disk, so the check is assembled from world state at the
                   moment the player presses RUN — and never prints it. */
                check: interlockCheck({ press: "room.pressure",
                                        release: "interlock.release",
                                        hold: "interlock.hold", fn: "main" }),
                success: [
                    "$ g++ -O2 /opt/room/interlock.cpp -o interlock && ./interlock",
                    "interlock: pressure below vent limit",
                    "interlock: released",
                    "barrier: 4 panels down",
                    "lamp2: feed restored  (svc start lamp2)"
                ],
                effect:  { barrier: 0, interlock: true }
            },
            {
                id:      "room-door",
                strId:   "room-door-cpp",   // hints name real syntax
                tier:    "mid",
                lang:    "C++",
                file:    "/opt/room/doorctl.cpp",
                code:
                    "// /opt/room/doorctl.cpp — контроллер двери\n" +
                    "\n" +
                    "if (image_is_damaged()) {\n" +
                    "    door.open();\n" +
                    "} else {\n" +
                    "    door.retry();\n" +
                    "}\n",
                check: doorCheck({ open: "door.open", retry: "door.retry", fn: "main" }),
                success: [
                    "$ g++ -O2 /opt/room/doorctl.cpp -o doorctl && ./doorctl",
                    "door0: image damaged -> holding",
                    "door0: retry loop stopped"
                ],
                effect:  { door: "halted" }
            },
            {
                id:      "room-sessions",
                strId:   "room-sessions-cpp",   // hints name real syntax
                tier:    "story",
                lang:    "C++",
                file:    "/opt/room/sessions.cpp",
                code:
                    "// /opt/room/sessions.cpp — журнал сеансов\n" +
                    "// добавить запись в std::vector: history.push_back(s);\n" +
                    "\n" +
                    "std::vector<Session> history;\n" +
                    "\n" +
                    "for (auto &s : vault.sessions()) {\n" +
                    "    history = { s };\n" +
                    "}\n" +
                    "\n" +
                    "core.remember(history);\n",
                must:    [/history\.push_back\s*\(\s*s\s*\)/],
                mustNot: [/history\s*=\s*\{\s*s\s*\}/],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /history\s*=\s*\{\s*s\s*\}/, "warning", "-Wroom-index",
                                  "'history' is reassigned inside the loop; the previous contents are discarded", { fn: "main",
                                  run: ["blackbox: 6 pre-crash frames recovered",
                                        "core: history restored — 1 frame (5 overwritten)"] });
                    },
                    partial: function (raw) {
                        return dg(raw, /history\s*=\s*\{\s*s\s*\}/, "error", "-Werror=room-index",
                                  "'history' is still reassigned in the same loop", { fn: "main",
                                  notes: [[/history\s*\.\s*push_back\s*\(/, "the corrected write is here"]] });
                    }
                },
                success: [
                    "$ g++ -O2 /opt/room/sessions.cpp -o sessions && ./sessions",
                    "blackbox: 6 pre-crash frames recovered",
                    "core: history restored — 6 frames",
                    "core: window: last 80 seconds before the breach"
                ],
                effect:  { sessions: true }
            },
            {
                id:      "room-anchors",
                strId:   "room-anchors-cpp",   // hints name real syntax
                tier:    "story",
                lang:    "C++",
                file:    "/opt/room/anchors.cpp",
                code:
                    "// /opt/room/anchors.cpp — привязка комнаты к ядру\n" +
                    "// core0 держится на этих якорях\n" +
                    "\n" +
                    "std::vector<std::string> active = { \"anchor03\" };\n" +
                    "\n" +
                    "for (auto &a : active) {\n" +
                    "    core.bind(a);\n" +
                    "}\n",
                run:     anchorRun,        // executed, not read: 05g-run.js
                success: [
                    "$ g++ -O2 /opt/room/anchors.cpp -o anchors && ./anchors",
                    "core: bind anchor01  ok",
                    "core: bind anchor02  ok",
                    "core: bind anchor03  ok",
                    "core: coherence 100% — volume stable"
                ],
                effect:  { anchors: true }
            },
            {
                id:      "room-override",
                strId:   "room-override-cpp",   // hints name real syntax
                tier:    "hard",
                lang:    "C++",
                file:    "/opt/room/override.cpp",
                code:
                    "// /opt/room/override.cpp — аварийный сброс замка шлюза\n" +
                    "// замок принимает якоря по порядку.\n" +
                    "\n" +
                    "std::vector<std::string> KEYS = { \"anchor01\", \"anchor02\", \"anchor03\" };\n" +
                    "\n" +
                    "for (size_t i = 1; i < KEYS.size(); ++i) {\n" +
                    "    lock.push(KEYS[i]);\n" +
                    "}\n" +
                    "\n" +
                    "lock.commit();\n",
                check: overrideCheck({ keys: "KEYS", listRe: /KEYS\s*=\s*\{([^}]*)\}/,
                                      decl: "std::string", fn: "main" }),
                success: [
                    "$ g++ -O2 /opt/room/override.cpp -o override && ./override",
                    "lock: key anchor01 accepted",
                    "lock: key anchor02 accepted",
                    "lock: key anchor03 accepted",
                    "lock: sequence complete — protocol override",
                    "door0: OPEN"
                ],
                effect:  { unlocked: true }
            }
        ];

        const LADDER_C = [
            {
                id:      "room-lamp",
                tier:    "intro",
                lang:    "ROOM-CFG",
                file:    "/opt/room/lamp.cfg",
                code:
                    "# /opt/room/lamp.cfg — северный светильник\n" +
                    "\n" +
                    "id       = lamp1\n" +
                    "power    = disabled\n" +
                    "level    = 0.85\n" +
                    "warmup   = 1.2\n",
                must:    [/power\s*=\s*enabled\b/i],
                mustNot: [/power\s*=\s*disabled\b/i],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /power\s*=\s*disabled/i, "error", null,
                                  "'power' is 'disabled'; refusing to bring lamp1 up");
                    },
                    partial: function (raw) {
                        return dg(raw, /power\s*=\s*\S+/i, "error", null,
                                  "unknown value for key 'power'",
                                  { notes: [[/power\s*=/i, "valid values: enabled, disabled"]] });
                    }
                },
                success: [
                    "$ roomctl apply /opt/room/lamp.cfg",
                    "lamp1: power enabled, level 0.85",
                    "lamp1: up"
                ],
                effect:  { lamp: "lamp1", on: true }
            },
            {
                id:      "room-fog",
                strId:   "room-fog-c",   // hints name real syntax
                tier:    "mid",
                lang:    "C",
                file:    "/opt/room/fog.c",
                code:
                    "/* /opt/room/fog.c — взвесь в объёме */\n" +
                    "/* паспорт фильтров: /etc/filters.conf */\n" +
                    "\n" +
                    "float density = 0.11f;\n" +
                    "\n" +
                    "for (int i = 0; i < filters_online(); i++) {\n" +
                    "    density = density + 0.03f;\n" +
                    "}\n" +
                    "\n" +
                    "room_set_fog(density);\n",
                run:     ventRun,          // executed, not read: 05g-run.js
                success: [
                    "$ gcc -O2 /opt/room/fog.c -o fog && ./fog",
                    "filter 1: -0.03",
                    "filter 2: -0.03",
                    "filter 3: -0.03",
                    "volume: density 0.02 — видно стены"
                ],
                effect:  { fog: 0.02 }
            },
            {
                id:      "room-interlock",
                strId:   "room-interlock-c",   // hints name real syntax
                tier:    "mid",
                lang:    "C",
                file:    "/opt/room/interlock.c",
                code:
                    "/* /opt/room/interlock.c — предохранитель перегородки */\n" +
                    "/* правило и предел выбиты на табличке у клапана.   */\n" +
                    "/* в системе их нет.                                */\n" +
                    "\n" +
                    "float PRESSURE_LIMIT = 0.0f;\n" +
                    "\n" +
                    "if (room_pressure() > PRESSURE_LIMIT) {\n" +
                    "    interlock_release();\n" +
                    "} else {\n" +
                    "    interlock_hold();\n" +
                    "}\n",
                /* The limit is rolled at boot and written down nowhere on
                   disk, so the check is assembled from world state at the
                   moment the player presses RUN — and never prints it. */
                check: interlockCheck({ press: "room_pressure",
                                        release: "interlock_release",
                                        hold: "interlock_hold", fn: "main" }),
                success: [
                    "$ gcc -O2 /opt/room/interlock.c -o interlock && ./interlock",
                    "interlock: pressure below vent limit",
                    "interlock: released",
                    "barrier: 4 panels down",
                    "lamp2: feed restored  (svc start lamp2)"
                ],
                effect:  { barrier: 0, interlock: true }
            },
            {
                id:      "room-door",
                strId:   "room-door-c",   // hints name real syntax
                tier:    "mid",
                lang:    "C",
                file:    "/opt/room/doorctl.c",
                code:
                    "/* /opt/room/doorctl.c — контроллер двери */\n" +
                    "\n" +
                    "if (image_is_damaged()) {\n" +
                    "    door_open();\n" +
                    "} else {\n" +
                    "    door_retry();\n" +
                    "}\n",
                check: doorCheck({ open: "door_open", retry: "door_retry", fn: "main" }),
                success: [
                    "$ gcc -O2 /opt/room/doorctl.c -o doorctl && ./doorctl",
                    "door0: image damaged -> holding",
                    "door0: retry loop stopped"
                ],
                effect:  { door: "halted" }
            },
            {
                id:      "room-sessions",
                strId:   "room-sessions-c",   // hints name real syntax
                tier:    "story",
                lang:    "C",
                file:    "/opt/room/sessions.c",
                code:
                    "/* /opt/room/sessions.c — журнал сеансов */\n" +
                    "\n" +
                    "Session history[64];\n" +
                    "\n" +
                    "for (int i = 0; i < vault_sessions(); i++) {\n" +
                    "    history[0] = vault_session(i);\n" +
                    "}\n" +
                    "\n" +
                    "core_remember(history, vault_sessions());\n",
                must:    [/history\s*\[\s*i\s*\]\s*=/],
                mustNot: [/history\s*\[\s*0\s*\]\s*=/],
                diags: {
                    bug: function (raw) {
                        return dg(raw, /history\s*\[\s*0\s*\]\s*=/, "warning", "-Wroom-index",
                                  "array index is always 0 in a loop over 'i'", { fn: "main",
                                  run: ["blackbox: 6 pre-crash frames recovered",
                                        "core: history restored — 1 frame (5 overwritten)"] });
                    },
                    partial: function (raw) {
                        return dg(raw, /history\s*\[\s*0\s*\]\s*=/, "error", "-Werror=room-index",
                                  "'history[0]' is still assigned in the same loop", { fn: "main",
                                  notes: [[/history\s*\[\s*i\s*\]\s*=/, "the corrected write is here"]] });
                    }
                },
                success: [
                    "$ gcc -O2 /opt/room/sessions.c -o sessions && ./sessions",
                    "blackbox: 6 pre-crash frames recovered",
                    "core: history restored — 6 frames",
                    "core: window: last 80 seconds before the breach"
                ],
                effect:  { sessions: true }
            },
            {
                id:      "room-anchors",
                strId:   "room-anchors-c",   // hints name real syntax
                tier:    "story",
                lang:    "C",
                file:    "/opt/room/anchors.c",
                code:
                    "/* /opt/room/anchors.c — привязка комнаты к ядру */\n" +
                    "/* core0 держится на этих якорях.            */\n" +
                    "/* active[] и count обязаны сходиться: цикл идёт  */\n" +
                    "/* по count, а читает из active[]. если count     */\n" +
                    "/* больше длины массива — core_bind() получит то, */\n" +
                    "/* что лежит за его концом.                       */\n" +
                    "\n" +
                    "const char *active[] = { \"anchor03\" };\n" +
                    "int count = 1;                 /* элементов в active[] */\n" +
                    "\n" +
                    "for (int i = 0; i < count; i++) {\n" +
                    "    core_bind(active[i]);\n" +
                    "}\n",
                run:     anchorRun,        // executed, not read: 05g-run.js
                success: [
                    "$ gcc -O2 /opt/room/anchors.c -o anchors && ./anchors",
                    "core: bind anchor01  ok",
                    "core: bind anchor02  ok",
                    "core: bind anchor03  ok",
                    "core: coherence 100% — volume stable"
                ],
                effect:  { anchors: true }
            },
            {
                id:      "room-override",
                strId:   "room-override-c",   // hints name real syntax
                tier:    "hard",
                lang:    "C",
                file:    "/opt/room/override.c",
                code:
                    "/* /opt/room/override.c — аварийный сброс замка шлюза */\n" +
                    "/* замок принимает якоря по порядку. */\n" +
                    "\n" +
                    "const char *KEYS[] = { \"anchor01\", \"anchor02\", \"anchor03\" };\n" +
                    "\n" +
                    "for (int i = 0; i < 2; i++) {\n" +
                    "    lock_push(KEYS[i]);\n" +
                    "}\n" +
                    "\n" +
                    "lock_commit();\n",
                check: overrideCheck({ keys: "KEYS", listRe: /KEYS\s*\[\s*\]\s*=\s*\{([^}]*)\}/,
                                      decl: "const char *", fn: "main" }),
                success: [
                    "$ gcc -O2 /opt/room/override.c -o override && ./override",
                    "lock: key anchor01 accepted",
                    "lock: key anchor02 accepted",
                    "lock: key anchor03 accepted",
                    "lock: sequence complete — protocol override",
                    "door0: OPEN"
                ],
                effect:  { unlocked: true }
            }
        ];

        /* EASY / MEDIUM / HARD -> Python / C++ / C. */
        const TASKS_BY_DIFF = {
            easy:   LADDER_PY,
            medium: LADDER_CPP,
            hard:   LADDER_C
        };
        function ladderOf(diff) { return diff === "cycle42" ? Cycle.tasks(Cycle.info().lang) : TASKS_BY_DIFF[diff] || []; }

        const BOOT_LINES = [
            ["sys",  "[ boot ] /dev/core0 ........................ mounted"],
            ["sys",  "[ boot ] tty :: VT102 emulation ............ ok"],
            ["sys",  "[ boot ] CrystalCore Open Firmware 0.42 ...... ok"],
            ["warn", "[ warn ] lucidity.state :: 3 sectors unreadable"],
            ["sys",  "[ boot ] VoidOS kernel :: room driver ........ ok"],
            ["bad",  "[ !! ] uplink → cloud :: REFUSED (intended; offline mode)"],
            ["ok",   "[ boot ] terminal ready"]
        ];

        /* ASCII ghost templates — picked at random, painted in a random
           corner of the scene. Width-fixed monospace so they stay
           ghost-shaped even on weird zooms. */
        const GHOSTS = [
            "  _____\n /     \\\n| () () |\n \\  ^  /\n  |||||\n  |||||",
            "   ___\n  /   \\\n /     \\\n| @   @ |\n|   _   |\n \\_____/",
            "  ▄▄▄▄▄\n ▐ ●  ● ▌\n  ▀▀▀▀▀\n   ║║║\n   ╩╩╩",
            " /\\_/\\\n( ╳ ╳ )\n >   <\n  ~~~",
            "  ╔═══╗\n  ║ ▓ ║\n  ║░░░║\n  ╚═══╝\n   ███"
        ];

        /* engine state */
        const state = {
            stage:    "boot",
            diff:     "easy",
            profile:  PROFILES.easy,
            sanity:   100,
            fear:     0,
            /* The old text adventure scored a dozen command categories here.
               The shell in VoidOS is a real shell — what it types is not a
               menu choice — so the only thing still worth counting is how
               many repairs landed. Distance walked comes from the scene. */
            progress: { tasksSolved: 0 },
            seenTasks: {},
            logsTold: 0,
            history:  [],         // command history for ↑/↓ recall
            historyIdx: -1,
            decayTimer: null,
            ended:    false,
            // editor state
            assist:   Assist.preset("easy"),   // the four switches of this run (05b-assist.js)
            tasks:    [],         // tasks for the chosen difficulty
            taskIdx:  0,
            edOpen:   false,
            edHintShown: false,
            // repair pane state
            hintMode: "normal"    // "normal" | "jury" — verbosity of repair hints
        };

        /* ---- DOM refs (resolved at init) ---- */
        let elRoot, elPause, elBootLines, elEndTitle, elEndSub, elEndLog,
            elRestart, elExitEnd,
            elEditor, elEdLang, elEdFile, elEdTag, elEdTitle, elEdHint,
            elEdArea, elEdGutter, elEdStatus, elEdRun, elEdReset, elEdHintBtn,
            elEdHintNoobBtn, elEdClose,
            elEdView, elEdPop, elEdMemo, elEdModes, elEdOut, elEdOutHead, elEdOutCmd,
            /* the desk: VoidOS worked from the chair */
            elDesk, elTermOut, elTermIn, elTermForm, elTermPs, elDeskLeave,
            elDock, elWinLayer, elDeskClock, elDeskNudgeText,
            elMeterVolumeVal, elMeterAnomalyVal,
            /* void stage (3D awakening) */
            elVoidCanvas, elVoidLids, elVoidSub, elVoidHelp, elVoidCompass,
            elVoidDist, elVoidUse, elVoidTouch, elVoidStick, elVoidLook, elVoidObjective,
            /* os boot stage */
            elOsRoot, elOsPost, elOsKernel, elOsStatus, elOsProgress,
            elOsClock, elOsWin, elOsWinBody, elOsSkip;

        function $(sel) { return elRoot.querySelector(sel); }

        function init() {
            elRoot       = document.getElementById("demoGame");
            if (!elRoot) return;
            elPause      = document.getElementById("dgPause");
            elDesk           = elRoot.querySelector(".dg-desk");
            elTermOut        = document.getElementById("dgTermOut");
            elTermIn         = document.getElementById("dgTermIn");
            elTermForm       = document.getElementById("dgTermForm");
            elTermPs         = document.getElementById("dgTermPs");
            elDeskLeave      = document.getElementById("dgDeskLeave");
            elDock           = document.getElementById("dgDock");
            /* the game is one screen and never scrolls. A browser without
               overflow: clip scrolls it by itself to show a focused field */
            if (elRoot) elRoot.addEventListener("scroll", function () { elRoot.scrollTop = 0; elRoot.scrollLeft = 0; });
            elWinLayer       = document.getElementById("dgWinLayer");
            elDeskClock      = document.getElementById("dgDeskClock");
            elDeskNudgeText  = document.getElementById("dgDeskNudgeText");
            if (elDock) {
                elDock.querySelectorAll("[data-app]").forEach(function (b) {
                    b.addEventListener("click", function () {
                        launchApp(b.getAttribute("data-app"));
                    });
                });
            }
            elMeterVolumeVal = document.getElementById("dgMeterVolumeVal");
            elMeterAnomalyVal= document.getElementById("dgMeterAnomalyVal");
            elBootLines  = document.getElementById("dgBootLines");
            elEndTitle   = document.getElementById("dgEndTitle");
            elEndSub     = document.getElementById("dgEndSub");
            elEndLog     = document.getElementById("dgEndLog");
            elRestart    = document.getElementById("dgRestart");
            elExitEnd    = document.getElementById("dgExitEnd");
            // editor
            elEditor     = document.getElementById("dgEditor");
            elEdLang     = document.getElementById("dgEdLang");
            elEdFile     = document.getElementById("dgEdFile");
            elEdTag      = document.getElementById("dgEdTag");
            elEdTitle    = document.getElementById("dgEdTitle");
            elEdHint     = document.getElementById("dgEdHint");
            elEdArea     = document.getElementById("dgEdArea");
            elEdGutter   = document.getElementById("dgEdGutter");
            elEdStatus   = document.getElementById("dgEdStatus");
            elEdRun      = document.getElementById("dgEdRun");
            elEdReset    = document.getElementById("dgEdReset");
            elEdHintBtn  = document.getElementById("dgEdHintBtn");
            elEdHintNoobBtn = document.getElementById("dgEdHintNoobBtn");
            elEdClose    = document.getElementById("dgEdClose");
            elEdView     = document.getElementById("dgEdView");
            elEdPop      = document.getElementById("dgEdPop");
            elEdMemo     = document.getElementById("dgEdMemo");
            elEdModes    = document.getElementById("dgEdModes");
            elEdOut      = document.getElementById("dgEdOut");
            elEdOutHead  = document.getElementById("dgEdOutHead");
            elEdOutCmd   = document.getElementById("dgEdOutCmd");

            /* --- void (3D) stage --- */
            elVoidCanvas  = document.getElementById("dgVoidCanvas");
            elVoidLids    = document.getElementById("dgVoidLids");
            elVoidSub     = document.getElementById("dgVoidSub");
            elVoidHelp    = document.getElementById("dgVoidHelp");
            elVoidCompass = document.getElementById("dgVoidCompass");
            elVoidDist    = document.getElementById("dgVoidDist");
            elVoidObjective = document.getElementById("dgVoidObjective");
            elVoidUse     = document.getElementById("dgVoidUse");
            elVoidTouch   = document.getElementById("dgVoidTouch");
            elVoidStick   = document.getElementById("dgVoidStick");
            elVoidLook    = document.getElementById("dgVoidLook");
            if (elVoidUse)  elVoidUse.addEventListener("click", function () { VoidScene.interact(); });
            wireVoidTouch();

            /* --- OS boot stage --- */
            elOsRoot     = elRoot.querySelector(".dg-os");
            elOsPost     = document.getElementById("dgOsPost");
            elOsKernel   = document.getElementById("dgOsKernel");
            elOsStatus   = document.getElementById("dgOsStatus");
            elOsProgress = document.getElementById("dgOsProgress");
            elOsClock    = document.getElementById("dgOsClock");
            elOsWin      = document.getElementById("dgOsWin");
            elOsWinBody  = document.getElementById("dgOsWinBody");
            elOsSkip     = document.getElementById("dgOsSkip");
            if (elOsSkip) elOsSkip.addEventListener("click", skipOsBoot);

            wirePause();
            wireJournal();
            wireCore();
            wireSkips();
            if (elRestart) elRestart.addEventListener("click", function () { gotoStage("diff"); });
            if (elExitEnd) elExitEnd.addEventListener("click", close);
            const crSkip = document.getElementById("dgCrSkip");
            if (crSkip) crSkip.addEventListener("click", skipCredits);
            /* the survey exists in the playtest build only (feedback.js) */
            const fb = document.getElementById("dgFeedbackEnd");
            if (fb) {
                fb.hidden = typeof Feedback === "undefined";
                fb.addEventListener("click", function () { if (typeof Feedback !== "undefined") Feedback.open(); });
            }

            elRoot.querySelectorAll(".dg-diff-card").forEach(function (b) {
                b.addEventListener("click", function () { pickDifficulty(b.getAttribute("data-diff")); });
            });
            Assist.mount(document.getElementById("dgAssist"), function (diff, picked) { startGame(diff, picked); });
            wireCycle();
            if (elDeskLeave) elDeskLeave.addEventListener("click", standUp);


            // editor wiring
            if (elEdClose) elEdClose.addEventListener("click", closeEditor);
            if (elEdRun)   elEdRun.addEventListener("click", runEditor);
            if (elEdReset) elEdReset.addEventListener("click", resetEditor);
            if (elEdHintBtn) elEdHintBtn.addEventListener("click", function () {
                showEditorHint("alice", "full");
                const task = state.edTask || state.tasks[state.taskIdx];
                if (state.edOpen && task) sayStageHint(task);
            });
            if (elEdHintNoobBtn) elEdHintNoobBtn.addEventListener("click", function () { showDiagnostics(true); });
            wireSlots();
            if (elEdArea)  elEdArea.addEventListener("input", function () { refreshGutter(); });
            if (elEdArea)  commentGuard(elEdArea, function () { return state.diff === "easy" && !!state.edTask && /\.(conf|cfg)$/.test(state.edTask.file); },
                                        function () { if (elEdStatus) { elEdStatus.className = "ed-status bad"; elEdStatus.textContent = tx("demo.app.editor.hash"); } });
            if (elEdArea)  elEdArea.addEventListener("scroll", function () {
                if (elEdGutter) elEdGutter.scrollTop = elEdArea.scrollTop;
            });
            if (elEdArea)  elEdArea.addEventListener("keydown", function (e) {
                // editor own hotkeys
                // (same reason as the prompt: this event must not reach the
                //  document handler, which would read a stale stage and exit)
                if (e.key === "Escape") {
                    e.preventDefault(); e.stopPropagation(); closeEditor(); return;
                }
                if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.key === "s")) {
                    e.preventDefault(); runEditor(); return;
                }
                if (e.key === "Tab") {
                    // insert 4 spaces, do not jump focus
                    e.preventDefault();
                    const ta = elEdArea;
                    const start = ta.selectionStart, end = ta.selectionEnd;
                    ta.value = ta.value.slice(0, start) + "    " + ta.value.slice(end);
                    ta.selectionStart = ta.selectionEnd = start + 4;
                    refreshGutter();
                }
            });

            /* Escape unwinds one layer at a time and never leaves the game by
               itself. Repair pane → window → up from the desk; on foot (and
               anywhere there is nothing left to unwind) it opens the pause
               menu, and only the button in there goes back to the title. */
            /* A stray Ctrl+P anywhere inside the demo opens the browser's
               print dialog — a modal that freezes the presentation until
               someone finds the Cancel button. Inside a game there is
               nothing to print, so we swallow it; the terminal binds it to
               history like a real shell does. */
            /* passed out (airFaint): nothing he presses reaches the room, but
               the pause menu is always there */
            window.addEventListener("keydown", function (e) {
                if (!air.out || pauseOn || !elRoot.classList.contains("open")) return;
                if ((e.key === "Escape" || e.code === "KeyM") && !e.repeat) openPause();
                if (!e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); }
            }, true);
            document.addEventListener("keydown", function (e) {
                if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "p"
                    && elRoot.classList.contains("open")) {
                    e.preventDefault();
                    return;
                }
                if (!elRoot.classList.contains("open")) return;
                /* J: the journal, on foot and at the desk. Not in the middle of
                   typing: an empty prompt does not count, no command starts
                   with a j (nor with an «о», the same key). */
                if (e.code === "KeyJ" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    const el = e.target || {};
                    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || "") && el.type !== "checkbox" && el.type !== "range"
                                 && !(el === elTermIn && !el.value);
                    if (journalOn || (!typing && canJournal())) {
                        e.preventDefault();
                        if (journalOn) closeJournal(); else openJournal();
                        return;
                    }
                }
                /* M does the same on foot: a browser may keep Escape for itself
                   (full screen, a captured mouse) */
                if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey
                    && !journalOn && (pauseOn || state.stage === "void" || state.stage === "osboot")
                    && ((e.target || {}).type === "range" || !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || ""))) {
                    e.preventDefault();
                    if (pauseOn) closePause(); else openPause();
                    return;
                }
                if (e.key !== "Escape") return;
                if (pauseOn) {
                    e.preventDefault();
                    /* not the tail of the very Escape that opened it */
                    if (!e.repeat && performance.now() - pauseAt > 350) closePause();
                    return;
                }
                if (journalOn) { e.preventDefault(); if (!e.repeat) closeJournal(); return; }
                if (state.credits) { e.preventDefault(); if (!e.repeat) skipCredits(); return; }
                if (state.edOpen) { e.preventDefault(); if (!closeSlot()) closeEditor(); return; }
                if (state.stage === "desk") {
                    e.preventDefault();
                    // a focused window closes first, then the player stands up
                    if (!WM.closeTop()) standUp();
                    return;
                }
                e.preventDefault();
                /* the Escape that stood him up is not also a pause */
                if (e.repeat || Date.now() - stoodUpAt < 600) return;
                openPause();
            });
        }

        /* ============================================================
           THE PAUSE MENU
           ------------------------------------------------------------
           Everything stands still under it: the render loop keeps drawing
           the same frame, the game clock holds every timer, the audio
           context is suspended mid-word. «Продолжить» lets go of all of it
           exactly where it was; «Выйти в меню» is the only way out.
           ============================================================ */
        let pauseOn = false, pauseAt = 0, pauseFrom = null;
        function canPause() {
            return !pauseOn && !state.credits && elRoot.classList.contains("open") && state.stage !== "end";
        }
        function openPause() {
            if (!elPause || !canPause()) return;
            closeJournal();
            saveNow();
            pauseOn = true;
            pauseAt = performance.now();
            pauseFrom = document.activeElement;
            GameClock.hold();
            try { VoidScene.pause(true); } catch (e) {}
            try { Audio.hold(true); } catch (e) {}
            if (typeof GameAudio !== "undefined") GameAudio.hold(true);
            try { if (window.speechSynthesis) speechSynthesis.pause(); } catch (e) {}
            elRoot.classList.add("paused");
            const note = document.getElementById("dgPauseNote");
            if (note) note.textContent = pauseNote();
            const over = document.getElementById("dgPauseSkip");
            if (over) over.hidden = !introOn();
            showMouse();
            const main = document.getElementById("dgPauseMain"), q = document.getElementById("dgPauseAsk");
            if (main) main.hidden = false;
            if (q) q.hidden = true;
            elPause.hidden = false;
            const go = document.getElementById("dgPauseGo");
            if (go) go.focus();
            emitJury("pause", { on: true });
        }
        function showMouse() {
            const el = document.getElementById("dgPauseMouse"), v = document.getElementById("dgPauseMouseV");
            if (el) el.value = settingsState.mouse;
            if (v) v.textContent = settingsState.mouse + "%";
        }
        function closePause() {
            if (!pauseOn) return;
            pauseOn = false;
            elPause.hidden = true;
            elRoot.classList.remove("paused");
            try { Audio.hold(false); } catch (e) {}
            if (typeof GameAudio !== "undefined") GameAudio.hold(false);
            try { if (window.speechSynthesis) speechSynthesis.resume(); } catch (e) {}
            try { VoidScene.pause(false); } catch (e) {}
            GameClock.go();
            if (pauseFrom && pauseFrom.focus && pauseFrom !== document.body && document.contains(pauseFrom)) {
                try { pauseFrom.focus(); } catch (e) {}
            }
            pauseFrom = null;
            emitJury("pause", { on: false });
        }
        /* what leaving now would cost him, said before he leaves */
        function pauseNote() {
            if (window.__dgNoSave) return tx("demo.pause.note.sandbox");
            const inf = SaveGame.info();
            if (state.roomReached) {
                if (!savedOk || !inf) return tx("demo.pause.note.nosave");
                return tx("demo.pause.note.saved").replace("{n}", String(inf.solved)).replace("{total}", String(inf.total));
            }
            if (state.stage === "boot" || state.stage === "diff") return tx("demo.pause.note.start");
            return tx(inf ? "demo.pause.note.prologueOld" : "demo.pause.note.prologue");
        }
        function wirePause() {
            const on = function (id, fn) { const b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
            on("dgPauseGo", closePause);
            /* leaving is asked twice: what is kept is said before the answer */
            const ask = function (yes) {
                const main = document.getElementById("dgPauseMain"), q = document.getElementById("dgPauseAsk");
                if (!main || !q) return;
                main.hidden = yes; q.hidden = !yes;
                const f = document.getElementById(yes ? "dgPauseStay" : "dgPauseMenu");
                if (f) f.focus();
            };
            on("dgPauseMenu", function () {
                const n = document.getElementById("dgPauseAskNote");
                if (n) n.textContent = pauseNote();
                ask(true);
            });
            on("dgPauseStay", function () { ask(false); });
            on("dgPauseLeave", function () { closePause(); close(); });
            const hand = document.getElementById("dgPauseMouse");
            if (hand) hand.addEventListener("input", function () { setMouse(hand.value); showMouse(); });
            on("dgPauseBtn", openPause);                   // touch: there is no key to press
            on("dgDiffMenu", close);                        // nothing has begun yet
            if (elPause) elPause.addEventListener("keydown", function (e) {
                /* the buttons and the slider are the whole world while it is open */
                if (!/^(Tab|ArrowUp|ArrowDown)$/.test(e.key)) return;
                e.preventDefault();
                const b = Array.prototype.slice.call(elPause.querySelectorAll("button, input")).filter(function (x) { return !x.hidden && x.offsetParent; });
                const at = b.indexOf(document.activeElement), back = e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey);
                b[(at + (back ? b.length - 1 : 1)) % b.length].focus();
            });
            /* the tab or the phone put away mid-scene: it waits for him */
            document.addEventListener("visibilitychange", function () {
                if (!document.hidden) return;
                saveNow();
                if (window.__demoActive && (state.stage === "void" || state.stage === "osboot")) openPause();
            });
            window.addEventListener("pagehide", saveNow);
        }

        /* ============================================================
           THE NOTES
           ------------------------------------------------------------
           What he has found out, in his own plain words (05d-journal.js):
           not the station's logs. Written by itself after everything the
           player does; [+1] on the two buttons until it is opened. On foot
           the room stands still under it and the mouse comes back with the
           key that closes it.
           ============================================================ */
        let journalOn = false, journalMode = "", journalPage = "", journalBack = false, journalFrom = null, journalAt = 0, toastTimer = 0, toastWait = [], memoryTimer = 0;
        const elJournal = document.getElementById("dgJournal");
        const elJrBody = document.getElementById("dgJrBody");
        const elJrTitle = document.getElementById("dgJrTitle");
        function canJournal() {
            return !!elJournal && !pauseOn && !journalOn && !!state.roomReached && !state.ended && !state.endingPlayed
                && !state.credits && !CutsceneDirector.on() && !(state.beats > 0) && !air.out && /^(void|desk)$/.test(state.stage);
        }
        /* whatever has come true since: into the journal, onto the badge */
        function journalSync() {
            if (typeof Journal === "undefined" || !VoidOS.world || !VoidOS.world.visited) return;
            const w = VoidOS.world, fresh = Journal.sync(w), core = VoidOS.syncCore();
            const n = (journalOn ? 0 : Journal.unread(w)) + coreUnread();
            document.querySelectorAll("[data-journal-new]").forEach(function (b) {
                b.hidden = !n;
                b.textContent = "+" + n;
            });
            if (core.length) coreAfter = performance.now() + (core.indexOf(5) >= 0 && !cyc() ? CORE_READING : 0);
            if (!fresh.length && !core.length) return;
            saveSoon();
            if (state.roomReached && !journalOn) { toastWait = toastWait.concat(fresh, core.map(function (k) { return "core:" + k; })); journalToast(); }
        }
        /* one line at the top: the first of the new entries, not the text */
        function journalToast() {
            const el = document.getElementById("dgJrToast");
            if (!el || !toastWait.length) return;
            clearTimeout(toastTimer);
            /* not over a reading, a beat or the pause: a moment later */
            if (CutsceneDirector.on() || pauseOn || state.beats > 0) { toastTimer = setTimeout(journalToast, 900); return; }
            if (state.endingPlayed || state.ended || !/^(void|desk)$/.test(state.stage)) { toastWait = []; return; }
            const n = toastWait.length, w = VoidOS.world;
            const core = toastWait.some(function (id) { return /^core:/.test(id); });
            /* the first piece of the hidden file: named for what it is, and at the desk too */
            const secret = !w.caseTold && toastWait.some(Journal.inCase);
            if (secret) w.caseTold = true;
            toastWait = [];
            const smooth = core && !secret && state.diff === "easy";
            if (state.stage === "desk") {
                const b = elRoot.querySelector(".os-journal");
                if (b) { b.classList.remove("ping"); void b.offsetWidth; b.classList.add("ping"); }
                if (!secret && !smooth) { try { Audio.playClick(); } catch (e) {} return; }
            }
            el.innerHTML = "<b></b> <span></span> <kbd>J</kbd>";
            el.firstChild.textContent = "[+" + n + "]";
            el.children[1].textContent = tx(secret ? "demo.case.toast" : core ? "demo.core.toast." + state.diff : "demo.journal.toast");
            if (smooth && elRoot.classList.contains("touch")) el.children[1].textContent = el.children[1].textContent.replace(" (J)", "");
            el.classList.toggle("secret", secret);
            el.classList.toggle("side", smooth);
            el.classList.add("on");
            try { Audio.playClick(); } catch (e) {}
            toastTimer = setTimeout(function () { el.classList.remove("on"); }, smooth ? 9000 : secret || core ? 6500 : 4200);
        }
        function toastOff() {
            clearTimeout(toastTimer);
            toastWait = [];
            const el = document.getElementById("dgJrToast");
            if (el) el.classList.remove("on");
        }
        function jrEl(tag, cls, text) {
            const el = document.createElement(tag);
            if (cls) el.className = cls;
            if (text != null) el.textContent = text;
            return el;
        }
        /* a line that reads differently on this difficulty has a text of its own
           under id@easy, id@medium or id@hard (05f-depth.js) */
        function txd(id) {
            if (cyc() && Cycle.text(curLoc(), id) != null) return tx(id);       // its own wording comes first
            const deep = id + "@" + Cycle.base(state.diff), text = tx(deep);
            return text === deep ? tx(id) : text;
        }
        function goalText() {
            const id = VoidOS.questId();
            /* until he has sat down he knows only what he can see from the floor:
               a lit screen. What is on the disk he learns at the desk */
            const key = "demo.goal." + (id === "wake" && !state.osBooted ? "start" : id === "gauges" ? gaugeLeft() : id), text = tx(key);
            return text && text !== key ? text : VoidOS.questObjective();
        }
        /* one of the two instruments is read: the step names the other */
        function gaugeLeft() {
            const ex = VoidOS.world.examined || {};
            return !ex.gauge1 === !ex.gauge2 ? "gauges" : (ex.gauge1 ? "gauge2" : "gauge1");
        }
        function renderJournal() {
            const w = VoidOS.world;
            elJrBody.innerHTML = "";
            elJrBody.appendChild(jrEl("p", "jr-lead", tx(state.osBooted ? "demo.journal.lead" : "demo.journal.lead0")));
            const goal = jrEl("section", "jr-goal");
            goal.appendChild(jrEl("h3", "", tx("demo.journal.goal")));
            goal.appendChild(jrEl("p", "", goalText()));
            elJrBody.appendChild(goal);
            const core = coreCard();
            if (core) elJrBody.appendChild(core);
            Journal.list(w, txd).forEach(function (block) {
                if (block.items.every(function (it) { return Journal.inCase(it.id); })) return;      // cases of their own, below
                const sec = jrEl("section", "jr-sec jr-" + block.sec);
                /* her name is not known in this episode: the section is about a voice */
                sec.appendChild(jrEl("h3", "", tx("demo.journal.sec." + (block.sec === "alice" ? "voice" : block.sec))));
                const ul = jrEl("ul");
                block.items.forEach(function (it) {
                    const li = jrEl("li", it.fresh ? "fresh" : "");
                    if (it.fresh) li.appendChild(jrEl("i", "", tx("demo.journal.new")));
                    li.appendChild(document.createTextNode(it.text));
                    ul.appendChild(li);
                });
                sec.appendChild(ul);
                elJrBody.appendChild(sec);
            });
            Journal.caseFiles(w).forEach(function (file) { elJrBody.appendChild(caseCard(file)); });
            Journal.read(w);
        }
        /* The hidden file as a case (05d-journal.js, caseFile): what it is,
           how far he has got, and the one question he is on. */
        function caseCard(file) {
            const box = jrEl("section", "jr-case" + (file.closed ? " closed" : "")), head = jrEl("header");
            head.appendChild(jrEl("h3", "", tx("demo.journal.sec." + file.name)));
            head.appendChild(jrEl("span", "n", tx("demo.case.count").replace("{n}", file.done).replace("{m}", file.of)));
            box.appendChild(head);
            box.appendChild(jrEl("p", "jr-case-lead", tx(file.closed ? "demo.case.done" : file.name === "table" ? "demo.case.leadTable" : "demo.case.lead")));
            const ol = jrEl("ol");
            file.steps.forEach(function (st) {
                const li = jrEl("li", (st.done ? "done" : st.now ? "now" : "later") + (st.fresh ? " fresh" : ""));
                li.appendChild(jrEl("span", "mk", st.done ? "✓" : "?"));
                const say = jrEl("div");
                if (st.fresh) say.appendChild(jrEl("i", "", tx("demo.journal.new")));
                say.appendChild(document.createTextNode(onTouch(txd(st.text))));
                if (st.solve) {
                    say.appendChild(jrEl("p", "", tx("demo.jr.cipher")));
                    say.appendChild(jrEl("code", "abc", tx("demo.case.abc")));
                    say.appendChild(jrEl("p", "", tx("demo.case.where")));
                }
                if (/^(light|pane)$/.test(st.id) && st.done) {
                    const which = st.id === "pane" ? "lore2" : "lore", b = jrEl("button", "jr-more", tx("demo.secret." + which));
                    b.type = "button";
                    b.addEventListener("click", function () { openJournal(which); });
                    say.appendChild(b);
                }
                li.appendChild(say);
                ol.appendChild(li);
            });
            box.appendChild(ol);
            return box;
        }
        /* ---- the core's memory (05f-depth.js) ----
           After each of the seven repairs a piece of that night comes back, told
           the way this difficulty tells it. It opens by itself, but only at the
           desk and only into silence: nobody is speaking, the room is not
           playing its answer, the prompt is empty and he has let go of the keys.
           On foot it never opens: a line at the top and [J], when he wants it.
           On easy it never opens at all: Safe Mode only reports at the side that
           a fragment was smoothed over (journalToast), and the fragments wait in
           the notes and in /etc/core/parable.log. */
        const CORE_IDLE = 2400, CORE_QUIET = 700, CORE_READING = 18000;
        let coreAfter = 0, coreQuiet = 0, deskTouch = 0;
        function coreRead(n) { return !!VoidOS.world.visited[Depth.key(state.diff, n)]; }
        function coreUnread() {
            let k = 0;
            for (let n = 1; n <= Depth.OF; n++) if (Depth.due(VoidOS.world, n) && !coreRead(n)) k++;
            return k;
        }
        function coreTick() {
            const w = VoidOS.world, now = performance.now();
            const n = window.__demoActive && state.stage === "desk" && state.diff !== "easy" && w && w.visited ? Depth.next(w) : 0;
            /* with the hall filling up, nothing opens over his work */
            const smoke = VoidOS.vent() === "back";
            if (!n || smoke || !canJournal() || state.edOpen || state.aliceTalking || VoiceQueue.busy() || (elTermIn && elTermIn.value)) { coreQuiet = 0; return; }
            if (!coreQuiet) coreQuiet = now;
            if (now - coreQuiet < CORE_QUIET || now - deskTouch < CORE_IDLE || now < coreAfter) return;
            openJournal("core:" + n);
        }
        function wireCore() {
            const touch = function () { deskTouch = performance.now(); };
            ["pointerdown", "keydown", "wheel"].forEach(function (k) { elRoot.addEventListener(k, touch, { capture: true, passive: true }); });
            setInterval(coreTick, 250);
        }
        /* its place in the notes: what the seven leave behind */
        function coreCard() {
            const w = VoidOS.world, diff = state.diff, got = [];
            for (let n = 1; n <= Depth.OF; n++) if (Depth.due(w, n)) got.push(n);
            if (!got.length) return null;
            const box = jrEl("section", "jr-core " + diff), head = jrEl("header"), ol = jrEl("ol");
            head.appendChild(jrEl("h3", "", tx("demo.core.title." + diff)));
            head.appendChild(jrEl("span", "n", tx("demo.core.count").replace("{n}", got.length).replace("{m}", Depth.OF)));
            box.appendChild(head);
            box.appendChild(jrEl("p", "jr-case-lead", tx("demo.core.lead." + diff)));
            got.forEach(function (n) {
                const li = jrEl("li"), b = jrEl("button", "jr-more", n + ". " + Depth.piece(curLoc(), diff, n, w).t), read = coreRead(n);
                b.type = "button";
                b.addEventListener("click", function () { journalBack = true; openJournal("core:" + n); });
                if (diff === "easy") b.lastChild.textContent = Depth.piece(curLoc(), diff, n, w).t;
                if (!read) b.insertBefore(jrEl("i", "", tx("demo.journal.new")), b.firstChild);
                li.appendChild(b);
                if (read && diff !== "easy") li.appendChild(jrEl("p", "", tx("demo.core." + diff + "." + n)));
                ol.appendChild(li);
            });
            box.appendChild(ol);
            /* what he makes of it, once he has read one */
            if (diff === "easy" && got.some(coreRead)) box.appendChild(jrEl("p", "jr-core-own", tx("demo.core.own.easy")));
            return box;
        }
        /* The line of the real log under a smoothed fragment: bars, and for a
           blink now and then the words themselves (styles.css, .jr-seam). */
        function seamLine(n) {
            const sm = Depth.seam(VoidOS.coreLog(), n), p = jrEl("p", "jr-seam");
            p.setAttribute("aria-hidden", "true");
            p.appendChild(jrEl("b", "", sm.at));
            const line = jrEl("span");
            line.appendChild(jrEl("i", "", sm.text));
            sm.bars.split(" ").forEach(function (w) { const u = jrEl("u"); u.style.width = (w.length * 0.6).toFixed(1) + "em"; line.appendChild(u); });
            p.appendChild(line);
            return p;
        }
        function renderCore(n) {
            const w = VoidOS.world, diff = state.diff, piece = Depth.piece(curLoc(), diff, n, w);
            w.visited[Depth.key(diff, n)] = true;
            elJrBody.innerHTML = "";
            if (!cyc()) elJrBody.appendChild(jrEl("p", "jr-lead", VoidOS.coreHead()));       // CYCLE 42: the window's title says it already
            const h = jrEl("h3", "jr-core-t", piece.t);
            h.appendChild(jrEl("span", "", tx("demo.core.of." + diff).replace("{n}", n).replace("{m}", Depth.OF)));
            elJrBody.appendChild(h);
            piece.p.forEach(function (par, i) {
                const p = jrEl("p", "jr-core-p" + (/^\[.*\]$/.test(par) ? " shut" : ""));
                p.style.setProperty("--i", i);
                /* what she closed is a bar on the page, not a row of letters */
                par.split(/(█+)/).forEach(function (bit) {
                    if (bit.charAt(0) !== "█") { p.appendChild(document.createTextNode(bit)); return; }
                    const bar = jrEl("span", "bar");
                    bar.style.width = (bit.length * 0.62).toFixed(1) + "em";
                    bar.setAttribute("role", "img");
                    bar.setAttribute("aria-label", tx("demo.core.shut"));
                    p.appendChild(bar);
                });
                elJrBody.appendChild(p);
            });
            if (diff === "easy") elJrBody.appendChild(seamLine(n));
            try { GameAudio.record(diff); } catch (e) {}
            emitJury("core", { n: n, diff: diff });
        }
        /* no keyboard, no «(Esc)» */
        function onTouch(text) { return elRoot.classList.contains("touch") ? text.replace(/ \(Esc\)/g, "") : text; }
        /* A memory on its card is one text with its recording: the script line
           mem.lamp / mem.window of this difficulty, a paragraph per line. She
           reads it while the card is up, after whatever is being said already,
           and falls silent when he closes it. On hard the second one is dated;
           the date is not read.
           The seven pieces of the core are read the same way: which is "core:n",
           the script line core.n of this difficulty. One that has no recording
           (yet, or in this language) is only a page: nobody else reads for her. */
        const MEMORY_BREATH = 700;
        function memoryId(which) {
            const n = (/^core:(\d)$/.exec(which) || [])[1];
            if (cyc()) return n ? "c42.shard." + n : which === "lore2" ? "mem.window" : "mem.lamp";
            return (n ? "core." + n : which === "lore2" ? "mem.window" : "mem.lamp") + "@" +
                   (!n && state.diff === "easy" ? "medium" : state.diff);      // no allegory of its own on easy: the memory itself is not smoothed
        }
        function renderLore(which) {
            elJrBody.innerHTML = "";
            if (which === "lore2" && state.diff === "hard") {
                elJrBody.appendChild(jrEl("p", "jr-lore-n", tx("demo.secret.wake").replace("{N}", VoidOS.world.wakes || Depth.FIRST_WAKE + 1)));
            }
            tx(memoryId(which)).split("\n").forEach(function (par) { elJrBody.appendChild(jrEl("p", "jr-lore", par)); });
        }
        function sayMemory(which) {
            hushMemory();
            memoryTimer = setTimeout(function () {
                const id = memoryId(which), own = cyc() ? Cycle.text(curLoc(), id) : null;
                const x = own != null ? { sub: own } : hasScript() ? VO_SCRIPTS[curLoc()][id] : null;
                if (!x || !journalOn || journalPage !== which || typeof VoiceQueue === "undefined") return;
                VoiceQueue.say({ id: id, tag: "lore", text: x.sub, who: "alice", fallback: /^core/.test(which) ? "" : "neural", priority: "story_critical" });
            }, MEMORY_BREATH);
        }
        function hushMemory() {
            clearTimeout(memoryTimer);
            if (typeof VoiceQueue !== "undefined") VoiceQueue.purge(["lore"], 260);
        }
        function openJournal(mode) {
            const lore = mode === "lore" || mode === "lore2", core = +(/^core:(\d)$/.exec(mode || "") || [0, 0])[1];
            if (!elJournal || (!journalOn && !canJournal())) return;
            if (!core || !journalOn) journalBack = false;       // opened from the notes: closing it is a step back to them
            if (/^(lore|core)/.test(journalMode)) hushMemory();
            journalMode = core ? "core" : lore ? mode : "";
            journalPage = core || lore ? mode : "";
            if (core) renderCore(core); else if (lore) renderLore(mode); else renderJournal();
            elJrTitle.textContent = tx(core ? "demo.core.title." + state.diff : lore ? "demo.secret." + mode : "demo.journal.title");
            elJournal.classList.toggle("lore", lore);
            ["easy", "medium", "hard", "cycle42"].forEach(function (d) { elJournal.classList.toggle("core-" + d, !!core && d === state.diff); });
            const x = elJournal.querySelector("[data-journal-close]");
            x.firstChild.textContent = tx(core ? (journalBack ? "demo.core.back" : "demo.core.next." + state.diff) : lore ? "demo.secret.loreGo" : "demo.journal.close");
            elJrBody.scrollTop = 0;
            if (!journalOn) {
                journalOn = true;
                journalAt = performance.now();
                journalFrom = document.activeElement;
                toastOff();
                if (state.stage === "void") { try { VoidScene.pause(true); } catch (e) {} }
                elRoot.classList.add("journal-on");
                elJournal.hidden = false;
                try { Audio.playOpen(); } catch (e) {}
                emitJury("journal", { on: true });
            }
            elJrBody.focus({ preventScroll: true });
            if (journalPage) sayMemory(journalPage);
            journalSync();
            saveSoon();
        }
        function closeJournal() {
            if (!journalOn) return;
            if (journalBack) { openJournal(); return; }
            if (/^(lore|core)/.test(journalMode)) hushMemory();
            journalMode = journalPage = "";
            journalOn = false;
            deskTouch = performance.now();                      // the next piece does not open on the heels of this one
            elJournal.hidden = true;
            elRoot.classList.remove("journal-on");
            if (state.stage === "void" && voidActive) { try { VoidScene.pause(false); } catch (e) {} }
            if (journalFrom && journalFrom.focus && journalFrom !== document.body && document.contains(journalFrom)) {
                try { journalFrom.focus({ preventScroll: true }); } catch (e) {}
            }
            journalFrom = null;
            try { Audio.playClose(); } catch (e) {}
            journalSync();
        }
        function wireJournal() {
            if (!elJournal) return;
            document.querySelectorAll("[data-journal]").forEach(function (b) {
                b.addEventListener("click", function (e) { e.stopPropagation(); if (journalOn) closeJournal(); else openJournal(); });
            });
            elJournal.querySelector("[data-journal-close]").addEventListener("click", closeJournal);
            elJournal.addEventListener("click", function (e) { if (e.target === elJournal && performance.now() - journalAt > 300) closeJournal(); });
            elJournal.addEventListener("keydown", function (e) {
                if (e.key === "Enter" && journalMode && e.target === elJrBody && !e.repeat) { e.preventDefault(); closeJournal(); return; }
                if (e.key !== "Tab") return;                  // the card is the whole world while it is open
                const b = [elJrBody].concat(Array.prototype.slice.call(elJournal.querySelectorAll("button")));
                e.preventDefault();
                b[(b.indexOf(document.activeElement) + (e.shiftKey ? b.length - 1 : 1) + b.length) % b.length].focus();
            });
        }

        /* ---- the saved run (05c-session.js): written by itself ---------- */
        let saveTimer = 0, savedOk = true, playMark = 0;
        function canSave() {
            return !!state.roomReached && !state.ended && !state.endingPlayed && !window.__dgNoSave
                && window.__demoActive && /^(void|desk|osboot)$/.test(state.stage);
        }
        function saveSoon() {
            if (saveTimer || !canSave()) return;
            saveTimer = setTimeout(saveNow, 400);
        }
        function saveNow() {
            clearTimeout(saveTimer);
            saveTimer = 0;
            if (!canSave()) return;
            const now = GameClock.now();
            state.played = (state.played || 0) + (now - playMark);
            playMark = now;
            if (state.edOpen && state.edTask && elEdArea) state.drafts[state.edTask.id] = elEdArea.value;
            const run = {};
            RUN_KEYS.forEach(function (k) { run[k] = state[k]; });
            const kept = savedOk;
            savedOk = SaveGame.write({
                id: state.runId, diff: state.diff, cycle: cyc() ? Cycle.info() : undefined, assist: state.assist, touched: state.assistTouched || [], opened: !!state.assistOpened,
                anchors: state.anchors, total: state.tasks.length, played: Math.round(state.played),
                world: VoidOS.snapshot(), run: run, history: deskHistory.slice(-60), done: false
            });
            if (!savedOk && kept !== false) emitJury("save_fail", {});
        }
        /* what has been said and shown already, so that it is not said twice */
        const RUN_KEYS = ["osBooted", "saidBoot", "firstDeskHint", "wakeShown", "lampFails",
                          "seenTasks", "drafts", "fails", "walkStep", "airSaid"];

        /* Everything that can make noise on the slide deck, in one place, so
           entering and leaving the demo cannot forget a channel. */
        function silenceTheDeck() {
            /* Through the bus first, so neither engine can be forgotten. */
            try { if (typeof VoiceBus !== "undefined") VoiceBus.stopAll(); } catch (e) {}
            try { if (typeof stopCurrentVoice === "function") stopCurrentVoice(); } catch (e) {}
            try { if (typeof AliceVoice !== "undefined") AliceVoice.stop(); } catch (e) {}
            try {
                document.querySelectorAll("audio").forEach(function (a) {
                    try { a.pause(); a.currentTime = 0; } catch (e) {}
                });
            } catch (e) {}
        }

        function open(source) {
            if (!elRoot) init();
            if (!elRoot) return;
            elRoot.classList.add("open");
            elRoot.setAttribute("aria-hidden", "false");
            document.body.style.overflow = "hidden";
            // Block the slide deck from reacting while we're inside the demo:
            // its keyboard handler and ambient-Alice loop both check this flag.
            window.__demoActive = true;
            // Cut off every channel the slide deck could still be talking on:
            // the audio element, speech synthesis, and — as a backstop — any
            // <audio> the stream module has already lost the handle to.
            silenceTheDeck();
            // Pause the slide-deck ambient music so it doesn't argue with
            // the demo's audio cues. Save prior state to restore on close.
            try {
                state.musicWasOn = !!(window.settingsState && window.settingsState.musicOn);
                if (typeof Audio !== "undefined" && Audio.setMusicEnabled) Audio.setMusicEnabled(false);
            } catch (e) {}
            // Also gag the Alice ambient chatter loop while playing.
            state.chatterWasOn = (window.__chatterEnabled !== false);
            window.__chatterEnabled = false;
            if (typeof source !== "object" || !source || !source.save) gotoStage("boot");
        }
        /* «Продолжить» on the title screen: the room as he left it */
        function resumeRun() {
            const save = SaveGame.read();
            if (!save) return false;
            window.__dgNoSave = false;
            open({ save: save });
            startGame(save.diff, { flags: save.assist, touched: save.touched, opened: save.opened, cycle: save.cycle }, save);
            return true;
        }

        function close() {
            if (!elRoot) return;
            saveNow();
            emitJury("leave", {});
            closePause();
            CutsceneDirector.stop();
            elRoot.classList.remove(
                "open", "shake", "shake-hard", "speaking",
                "fearpulse", "fearbreach", "bad-ending", "fear-100", "in-cutscene", "in-ending"
            );
            recordShow(null); lockHud(null); proHint("");
            state.roomReached = false;
            elRoot.setAttribute("aria-hidden", "true");
            document.body.style.overflow = "";
            neikonHush();
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stop(0);
            window.__demoActive = false;
            // Restore slide-deck audio + chatter to whatever the user had.
            try {
                if (typeof Audio !== "undefined" && Audio.setMusicEnabled) {
                    Audio.setMusicEnabled(state.musicWasOn !== false);
                }
            } catch (e) {}
            if (state.chatterWasOn !== false) {
                window.__chatterEnabled = true;
            }
            try { Audio.stopAmbient(); } catch (e) {}
            if (state.decayTimer) { clearInterval(state.decayTimer); state.decayTimer = null; }
            if (state.fearTimer)  { clearInterval(state.fearTimer);  state.fearTimer  = null; }
            // Closing mid-intro must also kill the render loop and the boot
            // timeline — otherwise they keep running behind the slide deck.
            // Leaving from the desk has to put the player back on his feet in
            // the scene's own state too: `close()` never routes through
            // gotoStage, so without this the next run opened with the camera
            // still in the chair, sliding toward a stand pose that belonged to
            // a session that no longer existed.
            try { VoidScene.sit(false); VoidScene.rearm(); } catch (e) {}
            clearBeats();
            stopVoidStage();
            stopOsBoot();
            stopCredits(true);
            /* close() used to stop speech but not a recorded line — one call
               that cannot forget a channel is the whole point of this. */
            silenceTheDeck();
        }

        function gotoStage(name) {
            // Leaving the 3D scene or the OS boot must tear their timers and
            // their render loop down, or a skipped intro keeps burning a
            // requestAnimationFrame under the terminal for the whole session.
            if (state.stage === "desk" && name !== "desk") {
                try { VoidScene.sit(false); VoidScene.rearm(); } catch (e) {}
                arrivedHandled = false;
            }
            /* `osboot` counts as staying in the room: the boot screen is what
               the player sees *while sitting down*, and the scene has to
               survive it. Tearing it down here cost us both the live room
               behind the terminal (it froze on its last frame) and the
               player's position — coming back up re-ran start(), which
               replays the wake-up cinematic and drops him at the spawn
               point on the far side of the room. */
            if (state.stage === "void" && name !== "void"
                && name !== "desk" && name !== "osboot") stopVoidStage();
            if (state.stage === "void" && name !== "void") thoughtOff();      // the record card stays by the thing it was read off
            if (state.stage === "osboot" && name !== "osboot") stopOsBoot();
            /* VoidOS coming up under his hands: one line, the first time */
            if (name === "osboot" && !state.saidBoot) {
                state.saidBoot = true;
                setTimeout(function () { if (state.stage !== "osboot" && state.stage !== "desk") return;
                    if (hasScript()) sayScript("wake.05_boot", { priority: "inspection" }); else neikonReact("boot");
                    /* CYCLE 42: and somebody on the bus who has seen this before */
                    if (cyc()) {
                        sayScript42("c42.trace", "whisper", { gapAfter: VoiceQueue.GAP.glitch });
                    }
                }, 1400);
            }

            state.stage = name;
            elRoot.querySelectorAll(".dg-stage").forEach(function (s) {
                const id = s.getAttribute("data-stage");
                // the void stays lit behind the desk so the player can catch a
                // pylon coming on, or something walking in, while they type
                s.classList.toggle("on", id === name || (name === "desk" && id === "void"));
            });
            if (elRoot) elRoot.classList.toggle("at-desk", name === "desk");
            // The demo-jury checklist is gated by this attribute (CSS only
            // shows it during the "game" stage). Keeping it on the root
            // also makes the stage trivially debuggable from devtools.
            if (elRoot) elRoot.setAttribute("data-stage", name);
            emitJury("stage", { stage: name });
            if (name === "boot") runBootSequence();
            else if (name === "diff") resetDifficulty();   // the cards drive the next step
            else if (name === "void") {
                // the wake-up is a one-time cinematic; coming back from the
                // desk just picks the room up where it was left
                if (voidActive) resumeVoidStage(); else runVoidStage();
            }
            else if (name === "osboot") runOsBoot();
            else if (name === "desk") {
                try { VoidScene.sit(true); } catch (e) {}
                // the shell hands you a terminal, exactly as it did at boot
                openTerminalApp();
                refreshDeskPanels();
                if (!state.firstDeskHint) {
                    state.firstDeskHint = true;
                    hintArm(4500);
                }
                updateDeskPrompt();
                paintMonitor();
                // On a touch device, focusing the prompt right away throws the
                // on-screen keyboard over the scene before the player has read
                // anything — let them tap the prompt when they're ready.
                const skipFocus = typeof window.__dgSkipAutofocus === "function"
                    && window.__dgSkipAutofocus();
                /* he got up from the locked file to look for its clue: back to it */
                const lock = elRoot.querySelector(".np-lock input");
                if (lock) WM.raise("editor");
                if (!skipFocus) setTimeout(function () { if (lock) lock.focus(); else if (elTermIn) elTermIn.focus(); }, 260);
            }
            else if (name === "end")  { /* end-stage already populated */ }
        }

        function runBootSequence() {
            if (!elBootLines) return;
            elBootLines.innerHTML = "";
            let i = 0;
            const tick = function () {
                if (i >= BOOT_LINES.length) {
                    setTimeout(function () { gotoStage("diff"); }, 300);
                    return;
                }
                const entry = BOOT_LINES[i++];
                const ln = document.createElement("span");
                ln.className = "ln " + entry[0];
                ln.textContent = entry[1];
                elBootLines.appendChild(ln);
                setTimeout(tick, 240 + Math.random() * 140);
            };
            setTimeout(tick, 380);
            // quick boot glitch
            if (typeof Audio !== "undefined" && Audio.playGlitch) {
                try { Audio.playGlitch(0.6); } catch (e) {}
            }
        }

        /* EASY starts at once with every assist on. MEDIUM and HARD open the
           switch panel under the cards first (05b-assist.js): medium with the
           switches in view, hard with all of them off behind a quiet line. */
        function pickDifficulty(diff) {
            if (diff === "cycle42" && !Cycle.open()) { cycleKey(true); return; }
            elRoot.querySelectorAll(".dg-diff-card").forEach(function (c) {
                const on = c.getAttribute("data-diff") === diff;
                c.classList.toggle("on", on);
                c.setAttribute("aria-pressed", on ? "true" : "false");
            });
            const stage = elRoot.querySelector('.dg-stage[data-stage="diff"]');
            if (stage) stage.classList.toggle("picked", diff !== "easy");
            if (diff === "easy") { Assist.close(); startGame("easy"); return; }
            emitJury("preset_open", { preset: Assist.mode(diff), picked: diff });
            Assist.open(diff);
        }
        /* The card of CYCLE 42. Shut, it says what opens it and takes the access
           key; the word is Cycle.tryKey's. Open, it is a card like the others. */
        function paintCycle() {
            const box = document.getElementById("dgC42");
            if (!box) return;
            const on = Cycle.open(), key = document.getElementById("dgC42Key"), form = document.getElementById("dgC42Form"), say = document.getElementById("dgC42Say");
            box.classList.toggle("locked", !on);
            if (key) { key.hidden = false; key.setAttribute("aria-expanded", "false"); }
            if (form) { form.hidden = true; form.reset(); form.classList.remove("no"); }
            if (say) say.textContent = "";
        }
        function cycleKey(ask) {
            const box = document.getElementById("dgC42"), key = document.getElementById("dgC42Key"), form = document.getElementById("dgC42Form");
            if (!box || !form || !box.classList.contains("locked")) return;
            form.hidden = !ask;
            if (key) { key.hidden = ask; key.setAttribute("aria-expanded", ask ? "true" : "false"); }
            const f = document.getElementById("dgC42Code");
            if (ask && f) { f.focus(); f.select(); }
        }
        function wireCycle() {
            const key = document.getElementById("dgC42Key"), form = document.getElementById("dgC42Form"), f = document.getElementById("dgC42Code"),
                  say = document.getElementById("dgC42Say"), box = document.getElementById("dgC42");
            if (!box || !form || !f) return;
            const GA = function (what) { try { if (typeof GameAudio !== "undefined") { GameAudio.unlock(); GameAudio[what](); } } catch (e) {} };
            const tryIt = function (final) {
                if (Cycle.tryKey(f.value)) {
                    GA("degauss");
                    box.classList.add("degauss");
                    setTimeout(function () { box.classList.remove("degauss"); }, 1100);
                    paintCycle();
                    if (say) say.textContent = tx("demo.c42.open");
                    emitJury("cycle_key", { ok: true });
                    box.querySelector(".dg-diff-card").focus({ preventScroll: true });
                    return;
                }
                if (!final) return;
                GA("buzz");
                form.classList.remove("no"); void form.offsetWidth; form.classList.add("no");
                if (say) say.textContent = tx("demo.c42.keyNo");
                emitJury("cycle_key", { ok: false });
                f.select();
            };
            if (key) key.addEventListener("click", function () { cycleKey(true); });
            form.addEventListener("submit", function (e) { e.preventDefault(); tryIt(true); });
            f.addEventListener("input", function () { if (say) say.textContent = ""; tryIt(false); });       // the right word opens it at once
            f.addEventListener("keydown", function (e) {
                e.stopPropagation();
                if (e.key === "Escape") { e.preventDefault(); cycleKey(false); if (say) say.textContent = ""; if (key) key.focus(); }
            });
        }
        /* back on the choice screen: nothing chosen yet */
        function resetDifficulty() {
            paintCycle();
            elRoot.querySelectorAll(".dg-diff-card").forEach(function (c) {
                c.classList.remove("on");
                c.setAttribute("aria-pressed", "false");
            });
            const stage = elRoot.querySelector('.dg-stage[data-stage="diff"]');
            if (stage) stage.classList.remove("picked");
            Assist.close();
        }
        /* the four switches of this run: highlight, tokens, alice, diagnostics */
        function assistOn(flag) { return !!(state.assist && state.assist[flag]); }

        /* Which awakening this is: Depth.FIRST_WAKE were before the player, and
           every new run in this browser is one more. */
        function nextWake() {
            const KEY = "ts_wakes";
            let n = 0;
            try { n = Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0); } catch (e) {}
            if (!window.__dgNoSave) { try { localStorage.setItem(KEY, String(n + 1)); } catch (e) {} }
            return Depth.FIRST_WAKE + n + 1;
        }

        /* picked: { flags, touched, opened } from the switch panel; without
           it the preset's own flags stand (easy, and any scripted start) */
        function startGame(diff, picked, save) {
            const prof = Object.assign({}, PROFILES[diff] || PROFILES.easy);

            /* from here on, or from here on no longer, the texts and the numbers
               are those of CYCLE 42 */
            if (diff === "cycle42") Cycle.enter(picked && picked.cycle); else Cycle.leave();
            state.diff     = diff;
            if (elRoot) elRoot.dataset.diff = diff;
            state.assist   = Object.assign(Assist.preset(diff), picked && picked.flags);
            state.profile  = prof;
            state.sanity   = 100;
            state.fear     = 0;
            state.progress = { tasksSolved: 0 };
            state.history  = [];
            state.historyIdx = -1;
            state.ended    = false;
            // load tasks for this difficulty
            state.anchors  = rollAnchors();
            /* a run picked up from its save is graded against its own three names */
            if (save && save.anchors) ANCHORS_NEED = state.anchors = save.anchors.slice();
            state.assistTouched = (picked && picked.touched) || [];
            state.assistOpened  = !!(picked && picked.opened);
            state.resumed  = !!save;       // a run picked up from its save starts on his feet
            state.runId    = (save && save.id) || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
            state.roomReached = false;     // the first checkpoint: standing in the room
            state.played   = (save && save.played) || 0;
            playMark       = GameClock.now();
            state.tasks    = ladderOf(diff).map(function (t) {
                return Object.assign({}, t, {
                    code:    withAnchors(t.code),
                    success: (t.success || []).map(withAnchors)
                });
            });
            state.drafts   = {};
            state.wakeShown = state.woke = false;
            CutsceneDirector.stop();
            recordShow(null); lockHud(null); proHint("");
            if (elRoot) { elRoot.classList.remove("in-cutscene", "coolant", "has-read-sub"); readSub(""); }
            state.fails    = {};
            state.airSaid  = false;
            airReset();
            clearBeats();
            state.taskIdx  = 0;
            state.edOpen   = false;
            state.edDiag   = false;
            state.seenTasks = {};      // regions already shown in the System window
            state.logsTold = 0;        // new system logs the dock has already flashed for
            state.saidBoot = false;    // his line when VoidOS first boots
            filesAll = false;
            cycleCut(true);
            state.firstDeskHint = false;    // his line when VoidOS first boots
            state.aliceTalking = false;
            state.lampFails = {};      // one remark per lamp that refused to start
            // reset the jury walkthrough to the very first step
            state.walkStep = "help";
            state.edHintShown = false;
            state.osBooted = false;
            state.endingPlayed = false;
            if (elRoot) elRoot.classList.remove("in-ending");
            try { WM.closeAll(); } catch (e) {}
            elTermOut = elTermIn = elTermForm = elTermPs = null;
            deskHistory = []; deskHistIdx = -1;
            if (save && save.run) {
                RUN_KEYS.forEach(function (k) { if (save.run[k] !== undefined) state[k] = save.run[k]; });
                deskHistory = (save.history || []).slice();
                deskHistIdx = deskHistory.length;
            }

            /* boot the machine the player will actually be living in */
            wireVoidOs();
            VoidOS.boot(diff, state.tasks, { anchors: state.anchors, wakes: save ? 0 : cyc() ? Cycle.N : nextWake() });
            if (save) {
                VoidOS.restore(save.world);
                /* a run saved before there was smoke: the fans have only just come up */
                if (VoidOS.vent() === "back" && !VoidOS.world.smoke) VoidOS.world.smoke = Vent.AIR[diff].start;
                if (Vent.AIR[diff].still) VoidOS.world.smoke = 0;                   // and one from when easy and medium had it too
                state.taskIdx = state.progress.tasksSolved = solvedCount();
            }
            /* A replay starts from a fresh world but the scene still holds
               the last run's geometry, and boot() emits nothing to correct
               it. Sync once, up front. */
            try { pushWorldToScene(); } catch (e) {}
            // make sure editor is hidden between runs
            if (elEditor) elEditor.classList.remove("open", "solved");
            // clear any horror classes from a previous failed run
            if (elRoot) {
                elRoot.classList.remove(
                    "bad-ending", "fear-100", "fearpulse", "fearbreach",
                    "shake", "shake-hard", "speaking"
                );
            }
            refreshDeskPanels();
            updateDeskPrompt();

            // The run opens in the void: Neikon wakes on the floor, walks to
            // the terminal, boots it, and only then sits down to VoidOS.
            gotoStage("void");
            /* what the tester chose, for the playtest report */
            emitJury("start", {
                preset: Assist.mode(diff), assists: Object.assign({}, state.assist),
                touched: state.assistTouched, panelOpened: state.assistOpened, resumed: state.resumed,
                run: state.runId, sandbox: !!window.__dgNoSave, total: state.tasks.length,
                cycle: cyc() ? { lang: Cycle.LANG_NAME[Cycle.info().lang], how: Cycle.info().how, skip: Cycle.info().skip } : null
            });
        }

        function flashEditorGlitch() {
            if (!elEditor) return;
            elEditor.classList.add("possessed");
            setTimeout(function () {
                if (elEditor) elEditor.classList.remove("possessed");
            }, 240);
        }

        /* ============================================================
           VOID STAGE CONTROLLER
           ------------------------------------------------------------
           Owns everything around the 3D scene that is not the 3D scene:
           the eyelid wipe, the wake-up subtitles, the control legend,
           the waypoint chevron, the touch stick and the interact prompt.
           VoidScene itself only knows about geometry and input vectors.
           ============================================================ */
        let voidTimers = [];
        let voidActive = false;

        function voidClearTimers() {
            voidTimers.forEach(clearTimeout);
            voidTimers = [];
        }
        function voidLater(fn, ms) { voidTimers.push(setTimeout(fn, ms)); }

        /* How hard the scene is allowed to tear itself apart. Difficulty
           sets the ceiling; the deck's own video settings can only lower
           it, and epilepsy-safe mode clamps it near flat. */
        function voidGlitchAmount() {
            const byDiff = { easy: 0.2, medium: 0.7, hard: 1.0, cycle42: 1.0 };
            let g = byDiff[state.diff] != null ? byDiff[state.diff] : 0.6;
            const sg = window.settingsState || {};
            if (sg.glitch === "off") g = Math.min(g, 0.15);
            if (sg.epilepsy === "on") g = Math.min(g, 0.2);
            try {
                if (window.matchMedia
                    && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                    g = Math.min(g, 0.2);
                }
            } catch (e) {}
            return g;
        }

        function isTouchDevice() {
            try {
                return window.matchMedia("(hover: none) and (pointer: coarse)").matches
                    || ("ontouchstart" in window && window.innerWidth <= 900);
            } catch (e) { return false; }
        }

        function runVoidStage() {
            if (!elVoidCanvas || !VoidScene.supported()) {
                // No WebGL (old device, blocked driver) — the pitch must not
                // dead-end here, so hand straight over to the OS boot.
                gotoStage("osboot");
                return;
            }
            voidClearTimers();
            neikonHush();                            // a replay starts from his first thought
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stop(0);
            voidActive = true;
            arrivedHandled = false;

            const sg = window.settingsState || {};
            if (elVoidLids) elVoidLids.style.setProperty("--lid", "0");
            if (elVoidUse)  elVoidUse.classList.remove("on");
            if (elVoidHelp) elVoidHelp.classList.remove("on");
            if (elVoidCompass) elVoidCompass.classList.remove("on");
            if (elVoidSub)  elVoidSub.textContent = "";
            if (elVoidTouch) elVoidTouch.classList.toggle("on", isTouchDevice());
            elRoot.classList.toggle("touch", isTouchDevice());
            if (elVoidHelp) {
                const k = elVoidHelp.querySelector(".k");
                if (k) k.innerHTML = tx(isTouchDevice() ? "demo.void.help_touch_html"
                                                       : "demo.void.help_html");
            }

            /* The way in: the second floor of the Base, then waking a floor below
               (04-void-scene.js, «THE PROLOGUE»). ?skipPrologue=1 starts on
               his feet, where the wake-up would have left him. */
            const intro = proSkipped() || state.resumed || (cyc() && Cycle.info().skip) ? "skip" : "prologue";
            if (elRoot) elRoot.dataset.intro = intro;            // no running in the corridor, so no line about it either
            if (typeof GameAudio !== "undefined") GameAudio.unlock();
            if (typeof VoiceManager !== "undefined") VoiceManager.warmup();
            /* the corridor and the wake-up, decoded before their cue */
            if (intro === "prologue") VoiceQueue.preload(COR_LINES.concat(["wake.01_floor", "wake.01_dream", "wake.02_look_room", "wake.03_look_crt"]));

            const started = VoidScene.start(elVoidCanvas, {
                glitch:   voidGlitchAmount(),
                scan:     sg.crt === "off" ? 0 : (sg.crt === "dim" ? 0.45 : 1),
                vignette: sg.vignette === "off" ? 0.25 : 1,
                mood:     Depth.mood(state.diff),        // -1 a tale by moonlight · 0 · 1 the bare core
                intro:    intro,
                /* what is written on the doors and on the two wall instruments */
                plates:   { jack: tx("demo.plate.jack"), jason: tx("demo.plate.jason"), zoum: tx("demo.plate.zoum") },
                labels:   { gauge1: tx("demo.label.gauge1").replace("{p}", VoidOS.world.gauges.pressure.toFixed(1)).split("|"),
                            gauge2: txd("demo.label.gauge2").replace("{v}", VoidOS.world.gauges.vent.toFixed(1)).split("|"),
                            fusebox: tx("demo.label.fusebox").split("|"), sheet: tx("demo.label.sheet"),
                            niche: cyc() ? tx("demo.label.niche").split("|") : null },
                /* CYCLE 42 (05i-cycle42.js): the cabinet behind the east wall, a
                   fifth scratch, forty-one marks in the corridor, lights in the window */
                cycle:    cyc() ? { width: Cycle.NICHE_W, notches: Cycle.CIPHER.shift, tally: Cycle.N - 1 } : null,
                onWake:   onVoidWake,
                onMove:   onVoidMove,
                onArrive: onVoidArrive,
                onLock:   onVoidLock,
                onInteract: onVoidExamine,
                onPrologue: onPrologue,
                beat: function () { return typeof GameAudio !== "undefined" ? GameAudio.sinceBeat() : NaN; },
                onWakeSeq:  onWakeSeq,
                onStep:     function (side, w) { if (typeof GameAudio !== "undefined") GameAudio.step(side, w); },
                onPose:     function (p) { if (typeof GameAudio !== "undefined") GameAudio.setListener(p); }
            });
            if (!started) { gotoStage("osboot"); return; }
            /* the scene has just put its hall back to new: tell it again how his
               stands (the fans, the smoke, the rings, the floor) */
            try { pushWorldToScene(); } catch (e) {}
            /* The click that began the run (a difficulty card, «Начать»,
               «Продолжить») takes the mouse too. Asked for later, when he is on
               his feet, the browser wants another click, and a line across the
               middle of the corridor had to say so. */
            if (VoidScene.grab) VoidScene.grab();

            if (state.resumed) {
                /* picked up from the save: the room is as he left it, and he knows it */
                if (elVoidLids) elVoidLids.style.setProperty("--lid", "1");
                roomSoundOn();
                if (typeof GameAudio !== "undefined") GameAudio.settleRoom();
                state.roomReached = true;
                resumeVoidStage();
                proHint(tx("demo.resume.toast").replace("{n}", String(state.taskIdx)).replace("{total}", String(state.tasks.length)), 5200, true);
                saveSoon();
            } else if (intro === "skip") {
                if (elVoidLids) elVoidLids.style.setProperty("--lid", "1");
                roomSoundOn();
                if (typeof GameAudio !== "undefined") GameAudio.settleRoom();
                roomTimeline(1500);
            } else {
                /* he comes to on the second floor: the lids and the blur are
                   driven by onPrologue("rising") until he is on his feet */
                if (elVoidLids) { elVoidLids.classList.add("wake-seq"); elVoidLids.style.setProperty("--lid", "0"); }
                if (elVoidCanvas) elVoidCanvas.style.filter = "blur(10px)";
                risen = {}; corChain = Promise.resolve();
                if (typeof GameAudio !== "undefined") { GameAudio.startCorridor(); GameAudio.heart(58, 0.5); }
            }
            logEvent("sys", tx("demo.void.log_wake"));
        }

        /* ---- the prologue, as the demo hears it ------------------------- */

        let proGen = 0;                         // bumps at the fall and on leaving: stale lines stay silent
        let proSubTimer = 0;
        const proLast = {};
        function proRation(what, ms) {
            const now = Date.now();
            if (now - (proLast[what] || 0) < ms) return false;
            proLast[what] = now;
            return true;
        }
        /* ?skipPrologue=1, or window.__skipPrologue set by a shell that
           opens the demo straight into the room (the playtest's sandbox) */
        function hasScript() {
            return typeof VO_SCRIPTS !== "undefined" && !!VO_SCRIPTS[curLoc()];
        }
        function curLoc() {
            return (window.settingsState && window.settingsState.locale) || "ru";
        }
        /* a scripted line: spoken in turn, its subtitle up while it sounds */
        function sayScript(id, how) {
            const x = hasScript() ? VO_SCRIPTS[curLoc()][id] : null;
            if (!x || typeof VoiceQueue === "undefined") return;
            how = how || {};
            const text = tx(id);
            const who = x.who === "op" ? "neikon" : "alice";
            /* at the desk most of these stand in a window already; `desk` asks
               for the strip under it, taken away by the same line only */
            const strip = function () { const el = elRoot.querySelector(".dg-read-sub"); if (el && el.textContent === text) readSub(""); };
            const show = function () {
                if (state.stage === "void") proSub(text, x.who === "whisper" ? "whisper" : who, how.hold || 7000);
                else if (how.desk && state.stage === "desk") { readSub(text, x.who === "whisper" ? "whisper" : who); setTimeout(strip, how.hold || 5200); }
            };
            VoiceQueue.say({
                tag: /^whisper\./.test(id) ? "whisper" : "",
                gapAfter: /^whisper\./.test(id) ? VoiceQueue.GAP.glitch : 0,
                text: neikonSpoken(text), who: who, fallback: "neural",
                priority: how.priority || "story_critical",
                onStart: show, onDrop: show, onEnd: function () { strip(); if (how.onEnd) how.onEnd(); }
            });
        }
        /* his spoken hint for the region he is stuck on */
        function sayStageHint(task) {
            const n = state.tasks.indexOf(task) + 1;
            /* his voice names the numbers: not before he has read them */
            if (n > 0 && clueOf(task).ok) sayScript("hint.stage" + n, { priority: "inspection" });
        }
        /* ---- the cutscene director ----------------------------------------
           The one owner of "the camera is not his right now". Every scene goes
           through open(): the wake-up, his own door, reading a thing, the two
           instruments. One at a time; opening one ends the other.

             mode()   FREE_ROAM | CUTSCENE_LOCKED | UI_MODAL
             open()   hides the HUD, takes the Space bar (skip) and gives the
                      scene, whose steps are promises:
                        line()   over when its sound is, or with no sound when
                                 there was time to read it. The breath before
                                 the next one is the queue's (VOICE_GAP)
                        look()   turn the camera, over when it has got there
                        wait()   a beat of silence
                        until()  something in the room has happened
                      Skipped or left, everything still to come resolves at once.
             end      by itself, skipped, or stopped from outside; onEnd(how)
                      runs once: "done" | "skip" | "left". Except when it is
                      left (another scene or the stage's end takes over), the
                      camera goes back through VoidScene.release(): standing,
                      no roll, his yaw and pitch where the camera looks, the
                      first jump of the mouse thrown away.

           While a scene has the camera the mouse is not listened to at all
           (VoidScene.owns). */
        const CutsceneDirector = (function () {
            let scene = null;
            function open(o) {
                o = o || {};
                stop();
                VoiceQueue.action();                       // a hint does not talk into a scene; none starts while it is on
                const me = scene = { skipped: false, wake: null, onEnd: o.onEnd || null };
                const onKey = function (e) {
                    if (pauseOn || e.repeat || (o.keys || ["Space"]).indexOf(e.code) < 0) return;
                    e.preventDefault(); e.stopPropagation();
                    me.skipped = true;
                    VoiceQueue.skipStep();
                    if (me.wake) me.wake();
                };
                document.addEventListener("keydown", onKey, true);
                elRoot.classList.add("in-cutscene");
                me.alive = function () { return scene === me && voidActive; };
                me.end = function (how) {
                    if (me.over) return;
                    me.over = true;
                    document.removeEventListener("keydown", onKey, true);
                    if (scene === me) { scene = null; elRoot.classList.remove("in-cutscene"); }
                    if (me.wake) me.wake();
                    if (how !== "left" && voidActive) {
                        if (o.pose) VoidScene.direct(o.pose(), 0);      // it ends there whether he saw it all or not
                        VoidScene.release();
                    }
                    if (me.onEnd) me.onEnd(how || (me.skipped ? "skip" : "done"));
                };
                me.wait = function (ms) {
                    return new Promise(function (go) {
                        if (me.skipped || !me.alive()) { go(); return; }
                        const id = setTimeout(done, ms);
                        function done() { clearTimeout(id); me.wake = null; go(); }
                        me.wake = done;
                    });
                };
                /* `most`: a stalled tab must not hold him here for ever */
                me.until = function (ready, most) {
                    const last = GameClock.now() + (most || 8000);
                    const next = function () {
                        if (me.skipped || !me.alive() || ready() || GameClock.now() > last) return null;
                        return me.wait(40).then(next);
                    };
                    return Promise.resolve().then(next);
                };
                /* `to`: a pose (VoidScene.aim, wakeFace) or a thing of the room by
                   its id, whose place the scene knows (VoidScene.focus) */
                me.look = function (to, sec) {
                    if (me.skipped || !me.alive()) return Promise.resolve();
                    if (typeof to === "string") sec = VoidScene.focus(to, sec);
                    else VoidScene.direct(to, sec);
                    return me.until(VoidScene.settled, sec * 3000 + 1500);
                };
                /* show(played) puts the line on screen; the default is his or her subtitle */
                me.line = function (id, who, show, opts, gapAfter) {
                    if (me.skipped || !me.alive()) return Promise.resolve();
                    const text = tx(id);
                    return VoiceQueue.playStep({
                        id: id, subtitle: text, speaker: who, opts: opts, gapAfter: gapAfter,
                        onStart: function (played) {
                            if (me.skipped || !me.alive()) return;
                            proSub(text, who);
                            if (show) show(played, text);
                        }
                    });
                };
                return me;
            }
            function stop() { if (scene) scene.end("left"); }
            return {
                open: open, stop: stop,
                on: function () { return !!scene; },
                mode: function () {
                    if (pauseOn || journalOn || !voidActive || state.stage !== "void") return "UI_MODAL";
                    return scene && !VoidScene.owns() ? "CUTSCENE_LOCKED" : VoidScene.mode();
                }
            };
        })();

        /* ---- waking, in three beats ----------------------------------------
           1. The body. Lids, a ceiling out of focus, the elbow, the floor
              under his hands, up on his feet: «Где это я?..» goes on over all
              of it (stepWake, onWakeSeq). Then the corridor: a dream, he thinks.
           2. The room. Something hits the partition from behind; it lights up
              along the top, his head goes there, and he says what it is.
           3. The way. The hum on his right: the picture comes sharp on the
              monitor, he says it, the head comes level, and it is his.
           The camera waits for the voice and the voice for the camera. Beats
           2 and 3 were taken out in build 3 to give the mouse back sooner;
           without them he got up already knowing where to go. */
        function wakeCutscene() {
            if (CutsceneDirector.on() || !VoidScene.direct) return;
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            let bangs = 0;
            const bang = function () {
                if (!me.alive() || me.skipped) return;
                VoidScene.knock(true);
                if (GA) GA.bang(bangs ? 0.6 : 1);
                bangs++;
            };
            const focusPull = function (px, sec) {
                if (!elVoidCanvas) return;
                elVoidCanvas.style.transition = sec ? "filter " + sec + "s ease-out" : "";
                elVoidCanvas.style.filter = px ? "blur(" + px + "px)" : "";
            };
            const me = CutsceneDirector.open({
                pose: VoidScene.wakeFace,
                onEnd: function (how) {
                    VoidScene.knockEnd();
                    focusPull(0, 0);
                    if (elVoidLids) { elVoidLids.classList.remove("wake-seq"); elVoidLids.style.setProperty("--lid", "1"); }
                    if (how === "left" || !voidActive) return;
                    proSub("");
                    if (GA) { GA.settleRoom(); GA.muffle(18000, 0.5); GA.heart(0); }
                    state.wakeShown = true;
                    roomTimeline(-1);
                }
            });
            VoidScene.wakeHold();
            proHint("");
            VoiceQueue.preload(["wake.01_floor", "wake.01_dream", "wake.02_look_room", "wake.03_look_crt"]);
            me.until(function () { return VoidScene.wakeT() > 2.9; }, 9000)
                .then(function () { return me.line("wake.01_floor", "neikon", function () { state.woke = true; }); })
                .then(function () { return me.until(function () { return VoidScene.wakeT() > VoidScene.WAKE_UP + 0.1; }, 20000); })
                /* the corridor was a dream to him: he puts it aside, and iron on
                   iron is what is real (the voice comes back with the first lamp) */
                .then(function () { return me.line("wake.01_dream", "neikon"); })
                .then(function () { proSub(""); return me.wait(350); })
                .then(function () { bang(); return me.wait(320); })
                .then(function () {
                    const there = me.look(VoidScene.aim("barrier"), 1.5);
                    return me.wait(1150).then(function () { bang(); return there; });
                })
                .then(function () { return me.wait(250); })
                .then(function () {
                    const again = setTimeout(bang, 2100);
                    return me.line("wake.02_look_room", "neikon").then(function () { clearTimeout(again); proSub(""); });
                })
                .then(function () { return me.wait(350); })
                .then(function () { VoidScene.knockEnd(); focusPull(0.01, 1.7); return me.look(VoidScene.aim("crt"), 1.7); })
                .then(function () { return me.wait(280); })
                .then(function () { return me.line("wake.03_look_crt", "neikon"); })
                .then(function () { proSub(""); return me.look(VoidScene.wakeFace(), 0.9); })
                .then(function () { return me.wait(150); })
                .catch(function () {})
                .then(function () { me.end(); });
        }
        /* a plain subtitle at the bottom for what he says over a file or plate */
        function readSub(text, who) {
            let el = elRoot.querySelector(".dg-read-sub");
            if (!el) { el = document.createElement("div"); el.className = "dg-read-sub"; elRoot.appendChild(el); }
            if (text) {                                  // while it fades it keeps its words
                el.textContent = text;
                el.setAttribute("data-label", speakerOf(who));
                el.classList.toggle("alice", who === "alice");
                el.classList.toggle("whisper", who === "whisper");
            }
            el.classList.toggle("on", !!text);
            elRoot.classList.toggle("has-read-sub", !!text);
        }
        function readSubNow() {
            const el = elRoot.querySelector(".dg-read-sub");
            return el && el.classList.contains("on") ? el.textContent : "";
        }
        /* Whatever is heard is on screen in words. Most lines put themselves
           up (proSub, a card, a window); this looks at the one that is sounding
           now, wherever the player is (the boot screen, the desk, the hall),
           and if its words are nowhere on screen it puts them up itself, over
           everything else, for as long as the voice goes on. */
        let cap = null;                  // { text, void } put up from here
        function captionTick() {
            const flat = function (s) { return String(s || "").replace(/[^\p{L}\d]+/gu, " ").trim().toLowerCase(); };
            const l = !pauseOn && !state.credits && !state.ended ? VoiceQueue.line() : null;
            const words = l ? String(l.text).replace(/^\s*\p{Ll}/u, function (c) { return c.toUpperCase(); }) : "";      // an objective is written small
            const drop = function () {
                if (!cap) return;
                if (cap.void) { if (elVoidSub && elVoidSub.textContent === cap.text) proSub(""); }
                else if (readSubNow() === cap.text) readSub("");
                cap = null;
            };
            if (!l || !flat(l.text) || l.tag === "lore") { drop(); return; }        // a memory is read off the page that is open
            const inVoid = state.stage === "void", up = elVoidSub && elVoidSub.classList.contains("on");
            if (cap && (cap.text !== words || cap.void !== inVoid)) drop();
            if (flat(readSubNow()) === flat(l.text)) return;
            if (inVoid) {
                const rec = elRoot.querySelector(".dg-record.on:not(.past)");
                if (rec || (up && flat(elVoidSub.textContent).indexOf(flat(l.text)) >= 0)) return;
                if (!up) { cap = { text: words, void: true }; proSub(words, l.tag === "whisper" ? "whisper" : l.who); return; }
                cap = null;                                  // something else is being read there: the strip under it
            }
            cap = cap || { text: words, void: false };
            readSub(words, l.tag === "whisper" ? "whisper" : l.who);
        }
        function glitchWarning() {
            const el = document.createElement("div");
            el.className = "dg-glitch-flash";
            el.textContent = tx("demo.end.flash");
            elRoot.appendChild(el);
            setTimeout(function () { el.remove(); }, 450);
        }
        /* the body's own signals: heavy blinks in the memory, coolant in the lungs */
        let blinkAt = 0, coughAt = 0;
        setInterval(function () {
            if (!window.__demoActive || !elRoot || pauseOn) return;
            const now = Date.now();
            if (voidActive && !CutsceneDirector.on() && risen.up && VoidScene.stage && VoidScene.stage() === "corridor") {
                if (now > blinkAt) {
                    if (blinkAt) {
                        elRoot.classList.add("pro-blink");
                        setTimeout(function () { elRoot.classList.remove("pro-blink"); }, 420);
                    }
                    blinkAt = now + 4500 + Math.random() * 3500;
                }
            } else blinkAt = 0;
            const w = VoidOS.world;
            try { airTick(); } catch (e) {}
            const smoke = (w && w.smoke) || 0;
            const fog = !!(voidActive && state.stage === "void" && !air.out && !CutsceneDirector.on() && w && w.lamps && w.lamps.lamp1 &&
                           w.repaired && !w.repaired["room-fog"]);
            elRoot.classList.toggle("coolant", fog);
            if (bareCore()) { coughTick(now, smoke); return; }
            /* on foot always; at the desk once it is down to his face */
            if (!(fog || (smoke > 0.35 && !air.out && state.stage === "desk" && VoidOS.vent() === "back")) || state.beats > 0) coughAt = 0;
            else if (!coughAt) coughAt = now + 4000;
            else if (now > coughAt && !VoiceQueue.busy()) {
                coughAt = now + 14000 - 8000 * smoke;
                if (typeof GameAudio !== "undefined") GameAudio.gasp();
            }
        }, 250);

        /* Bare Core: the soot is in his throat from the first minute. A dry cough
           while there is air, a fit at half of it, choking at the end, and less
           and less time between them. Never over a line, never in the notes. */
        function coughTick(now, smoke) {
            const w = VoidOS.world, there = voidActive && /^(void|desk)$/.test(state.stage) && w && w.repaired && !w.repaired["room-fog"];
            if (there && typeof GameAudio !== "undefined") GameAudio.chest().catch(function () {});
            const on = there && smoke > 0.08 && (VoidOS.vent() === "back" || smoke > 0.3) &&
                       !air.out && !journalOn && !(state.beats > 0) && !CutsceneDirector.on();
            if (!on) { coughAt = 0; return; }
            if (VoiceQueue.busy()) { coughAt = Math.max(coughAt, now + 900); return; }
            if (!coughAt) coughAt = now + 2600;
            if (now < coughAt) return;
            const thick = smoke + (Math.random() - 0.5) * 0.2, c = coughNow(thick < 0.34 ? 1 : (thick < 0.68 ? 2 : 3));
            coughAt = now + (c ? c.sec * 1000 : 0) + (11000 - 7000 * smoke) * (0.8 + 0.4 * Math.random());
        }
        /* it is heard, and it bends him: the desk dips, the edges close in; on
           foot the head goes down and comes back by itself, the look stays his */
        function coughNow(depth) {
            if (typeof GameAudio === "undefined") return null;
            const c = GameAudio.cough(depth);
            if (!c) { GameAudio.gasp(); return null; }               // the clips are not here yet
            if (stillPicture()) return c;
            const px = [0, 2.5, 4, 6][c.depth], span = c.sec * 1000 + 300, dip = [{ offset: 0, transform: "none" }], shut = [{ offset: 0, opacity: 0 }];
            c.hits.forEach(function (h, i) {
                const at = h * 1000, next = i + 1 < c.hits.length ? c.hits[i + 1] * 1000 : span, k = 1 - 0.09 * i;
                const down = at + 70, up = Math.min(next, at + 330);
                [[at, 0], [down, k], [up, 0]].forEach(function (f) {
                    const o = Math.min(1, f[0] / span);
                    if (o <= dip[dip.length - 1].offset) return;
                    dip.push({ offset: o, transform: f[1] ? "translateY(" + (px * f[1]).toFixed(1) + "px) rotate(" + ((i % 2 ? -0.05 : 0.05) * px / 4).toFixed(3) + "deg)" : "none" });
                    shut.push({ offset: o, opacity: f[1] * [0, 0.30, 0.50, 0.75][c.depth] });
                });
                if (state.stage === "void" || state.beats > 0) setTimeout(function () { try { VoidScene.jolt(k * [0, 0.4, 0.7, 1][c.depth]); } catch (e) {} }, at);
            });
            dip.push({ offset: 1, transform: "none" }); shut.push({ offset: 1, opacity: 0 });
            if (state.stage === "desk" && elDesk && elDesk.animate) elDesk.animate(dip, { duration: span });
            const edge = elRoot.querySelector(".dg-smoke .squeeze");
            if (edge && edge.animate) edge.animate(shut, { duration: span });
            return c;
        }
        const stillPicture = function () { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
        /* his pulse, at the edges of what he sees */
        function pulseSeen(gap) {
            const edge = elRoot && elRoot.querySelector(".dg-smoke .throb");
            if (!edge || !edge.animate || stillPicture()) return;
            const k = Math.max(0, Math.min(1, ((VoidOS.world.smoke || 0) - 0.12) / 0.78));
            edge.animate([{ opacity: 0 }, { opacity: 0.16 + 0.50 * k, offset: 0.14 }, { opacity: 0.05 + 0.15 * k, offset: 0.36 },
                          { opacity: 0.10 + 0.32 * k, offset: 0.50 }, { opacity: 0 }], { duration: Math.max(300, gap * 2400), easing: "ease-out" });
        }

        /* the room after waking: each thought on what he actually sees */
        const WAKE_IDLE = 55000;         // ms before he tells himself to go to the light
        const WAKE_NEAR = 2.8;           // m from the monitor: he is there already
        function watchWake() {
            const said = {};
            if (state.wakeShown) said["wake.02_look_room"] = said["wake.03_look_crt"] = true;
            const began = Date.now();
            const facing = function (x, z) {
                const p = VoidScene.pose();
                const yaw = Math.atan2(-(x - p.x), -(z - p.z));
                return Math.abs(Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))) < 0.42;
            };
            const say = function (key) {
                said[key] = true;
                if (key === "wake.02_look_room") {           // what he is about to speak of has to be there
                    VoidScene.knock(true);
                    if (typeof GameAudio !== "undefined") GameAudio.bang(0.8);
                    voidLater(VoidScene.knockEnd, 7000);
                }
                voidSay(key, 0, 6500);
            };
            const look = function () {
                if (state.osBooted || arrivedHandled) return;
                const age = Date.now() - began;
                /* he is getting on by himself: at the monitor, or looking a thing over */
                if (voidActive && VoidScene.pose && !said["wake.04_idle"]) {
                    const p = VoidScene.pose(), t = VoidScene.terminalPos();
                    if (Math.hypot(p.x - t[0], p.z - t[2]) < WAKE_NEAR || Object.keys(VoidOS.world.examined || {}).length) said["wake.04_idle"] = true;
                }
                if (voidActive && state.stage === "void" && VoidScene.pose && !VoiceQueue.busy() && !CutsceneDirector.on() && age > 1500) {
                    const t = VoidScene.terminalPos();
                    if (!said["wake.02_look_room"] && facing(0, -VoidOS.world.room.d + 2.4)) say("wake.02_look_room");
                    else if (!said["wake.03_look_crt"] && (said["wake.02_look_room"] || age > 8000) && facing(t[0], t[2])) say("wake.03_look_crt");
                    else if (!said["wake.04_idle"] && age > WAKE_IDLE) say("wake.04_idle");
                }
                if (!said["wake.04_idle"] || !said["wake.03_look_crt"] || !said["wake.02_look_room"]) voidLater(look, 350);
            };
            voidLater(look, 1500);
        }
        function proSkipped() {
            if (window.__skipPrologue) return true;
            try { return /^(1|true|yes)$/i.test(new URLSearchParams(location.search).get("skipPrologue") || ""); }
            catch (e) { return false; }
        }
        /* a diegetic subtitle: who says it is in its colour, not in a label */
        function speakerOf(who) {
            /* nobody has told him her name: she is a voice, on the second floor one on the circuit */
            const names = { ru: ["ГОЛОС", "ОПЕРАТОР", "ШЁПОТ В ШИНЕ", "ГОЛОС В КОНТУРЕ"], en: ["VOICE", "OPERATOR", "WHISPER ON THE BUS", "VOICE ON THE CIRCUIT"],
                            tj: ["ОВОЗ", "ОПЕРАТОР", "ПИЧИРРОС ДАР ШИНА", "ОВОЗ ДАР КОНТУР"] };
            const n = who === "alice" && !state.roomReached ? 3 : ["alice", "neikon", "whisper"].indexOf(who);
            return (names[curLoc()] || names.tj)[n] || "";
        }
        function proSub(text, who, ms) {
            if (!elVoidSub) return;
            clearTimeout(proSubTimer);
            elVoidSub.textContent = text || "";
            elVoidSub.classList.remove("plate", "pro-alice", "pro-neikon", "pro-whisper", "torn", "own");
            if (who) elVoidSub.classList.add("pro-" + who);
            elVoidSub.setAttribute("data-label", speakerOf(who));
            elVoidSub.classList.toggle("on", !!text);
            if (ms) proSubTimer = setTimeout(function off() {
                if (stillSaid(text)) { proSubTimer = setTimeout(off, 250); return; }
                elVoidSub.classList.remove("on");
            }, ms);
        }
        /* the voice is still on these words: the clock does not take them down */
        function stillSaid(text) {
            const l = typeof VoiceQueue !== "undefined" ? VoiceQueue.line() : null, flat = function (t) { return String(t || "").replace(/[^\p{L}\d]+/gu, " ").trim().toLowerCase(); };
            return !!l && flat(l.text) === flat(text);
        }
        /* the walking hint, on its own line: a voice may be speaking over it */
        let proHintTimer = 0;
        function proHint(text, ms, top) {
            if (!elRoot) return;
            let el = elRoot.querySelector(".dg-pro-hint");
            if (!el) { el = document.createElement("div"); el.className = "dg-pro-hint"; elRoot.appendChild(el); }
            clearTimeout(proHintTimer);
            if (text) el.textContent = text;
            if (text) el.classList.toggle("top", !!top);
            el.classList.toggle("on", !!text);
            if (text && ms) proHintTimer = setTimeout(function () { el.classList.remove("on"); }, ms);
        }

        /* ---- the second floor ------------------------------------------- */
        const COR_LINES = ["cor.stand", "cor.floor", "cor.anyone", "cor.locked", "cor.burnt", "cor.yours", "pro.m4"];
        let risen = {}, corChain = Promise.resolve();
        /* Said while he walks: one after another; his legs are his own.
           Hers come from far ahead (farVoice). */
        function corSay(id, who) {
            const gen = proGen;
            corChain = corChain.then(function () {
                if (gen !== proGen || !voidActive) return null;
                const text = tx(id);
                return VoiceQueue.playStep({
                    id: id, subtitle: text, speaker: who, opts: who === "alice" ? farVoice(9) : undefined,
                    onStart: function () {
                        if (gen !== proGen || !voidActive) return;
                        proSub(text, who);
                    }
                });
            }).catch(function () {}).then(function () {
                /* whatever became of the line, its words leave the screen and
                   the way on is open: his door waits for this chain */
                if (gen !== proGen) return;
                if (voidActive) proSub("");
            });
        }
        /* She is not in the corridor with him: she calls from the hall at the
           far end of it. The place is ahead of him along the corridor whichever
           way he is looking, so when he turns to a door she is at his ear, and
           the take loses its lows and its top on the way and comes back off
           the walls (22-game-audio.js, opts.far). */
        function farVoice(metres) {
            const p = VoidScene.pose();
            return { far: 1, pos: [0, 1.5, p.z - metres], reverb: 0.42 };
        }

        /* ---- skipping: the way in, and one line of it --------------------
           The way in is skipped by the button, by holding Enter (the mouse is
           his head in there, so a button alone could not be reached), or from
           the pause menu. One line: X, or the button that is up while
           somebody is speaking. */
        const SKIP_HOLD = 750;                  // ms Enter is held
        let skipFrom = 0;
        function introOn() {
            return voidActive && state.stage === "void" && !state.roomReached && !state.endingPlayed;
        }
        function skipIntro() {
            if (!introOn()) return;
            proGen++;
            corChain = Promise.resolve();
            CutsceneDirector.stop();
            VoiceQueue.stop(120);
            VoiceQueue.skipStep();
            voidClearTimers();
            elRoot.classList.remove("in-cutscene", "pro-blink");
            elRoot.dataset.intro = "";
            proSub(""); proHint("");
            if (elVoidLids) { elVoidLids.classList.remove("wake-seq"); elVoidLids.style.setProperty("--lid", "0"); }
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (GA) { GA.stopCorridor(0.3); GA.restore(0.3); GA.heart(0); GA.windStop(0.1); }
            logEvent("sys", tx("demo.intro.skipped"));
            emitJury("intro_skip", {});
            state.wakeShown = false;
            state.roomReached = true;                    // introOn() is false from here: the button goes
            setTimeout(function () {
                if (!voidActive) return;
                VoidScene.skipIntro();
                if (elVoidCanvas) elVoidCanvas.style.filter = "";
                if (elVoidLids) elVoidLids.style.setProperty("--lid", "1");
                roomSoundOn();
                if (GA) GA.settleRoom();
                roomTimeline(state.woke ? -1 : 1200);    // cut short in the middle of the rise: he has asked where he is already
            }, 260);
        }
        /* the line that is sounding stops now; whatever waits behind it goes on */
        function hushLine() {
            if (!VoiceQueue.speaking()) return;
            VoiceQueue.purge(["read"], 90);
            if (!VoiceQueue.skipStep()) VoiceQueue.fade(90);
            proSub(""); readSub("");
            if (elVoidSub) elVoidSub.classList.remove("on", "plate");
        }
        function wireSkips() {
            const skip = document.getElementById("dgIntroSkip"), hush = document.getElementById("dgVoiceStop"),
                  pause = document.getElementById("dgPauseSkip");
            if (skip) skip.addEventListener("click", skipIntro);
            if (hush) hush.addEventListener("click", hushLine);
            if (pause) pause.addEventListener("click", function () { closePause(); skipIntro(); });
            document.addEventListener("keydown", function (e) {
                if (!elRoot.classList.contains("open") || pauseOn || e.ctrlKey || e.metaKey || e.altKey) return;
                if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "")) return;
                /* Tab is under his finger while he walks; X still works */
                if (e.code === "Tab" && !e.defaultPrevented) {
                    if (VoiceQueue.speaking()) { e.preventDefault(); if (!e.repeat) hushLine(); return; }
                    if (state.stage === "void" && !journalOn) e.preventDefault();       // a moment late: it must not go hunting for buttons
                }
                if (e.code === "KeyX" && !e.repeat) { e.preventDefault(); hushLine(); return; }
                if (e.code === "Enter" && introOn() && e.target !== skip) { e.preventDefault(); if (!skipFrom) skipFrom = performance.now(); }
            });
            document.addEventListener("keyup", function (e) { if (e.code === "Enter") skipFrom = 0; });
            window.addEventListener("blur", function () { skipFrom = 0; });
            setInterval(function () {
                if (!window.__demoActive) return;
                const on = introOn();
                if (!on || pauseOn) skipFrom = 0;
                const k = skipFrom ? Math.min(1, (performance.now() - skipFrom) / SKIP_HOLD) : 0;
                if (skip) { skip.hidden = !on; skip.style.setProperty("--hold", k.toFixed(2)); }
                if (hush) hush.hidden = pauseOn || !!state.credits || !VoiceQueue.speaking() || !/^(void|desk|osboot)$/.test(state.stage);
                if (hush && !hush.hidden) {                          // with something typed, Tab finishes the word instead
                    const f = document.activeElement || {};
                    hush.classList.toggle("nokey", f.tagName === "TEXTAREA" ? !f.readOnly : f.tagName === "INPUT" && f.id !== elTermIn.id || f === elTermIn && !!f.value.trim());
                }
                captionTick();
                if (k >= 1) { skipFrom = 0; skipIntro(); }
            }, 60);
        }

        /* coming to against the wall: lids, focus, breath, on the scene's clock */
        function onRising(t) {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            const once = function (key, at, fn) { if (!risen[key] && t >= at) { risen[key] = true; fn(); } };
            let lid;
            if (t < 0.45) lid = 0;
            else if (t < 1.25) lid = 0.34 * ssm((t - 0.45) / 0.8);
            else if (t < 1.75) lid = 0.34 + Math.sin(t * 17) * 0.02;
            else if (t < 2.05) lid = 0.34 - 0.30 * ssm((t - 1.75) / 0.3);
            else if (t < 2.25) lid = 0.04;
            else lid = 0.04 + 0.96 * ssm((t - 2.25) / 0.6);
            if (elVoidLids) elVoidLids.style.setProperty("--lid", lid.toFixed(3));
            const blur = 10 * (1 - ssm((t - 1.6) / 3.2));
            if (elVoidCanvas) elVoidCanvas.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "";
            once("breath", 0.5, function () { if (GA) GA.gasp(); });
            once("cloth", 1.3, function () { if (GA) GA.rustle(0.7); });
            once("line", 1.5, function () { corSay("cor.stand", "neikon"); corSay("cor.floor", "alice"); });
            once("wall", 2.8, function () { if (GA) { GA.palm(); GA.rustle(1.2); } });
            once("foot", 3.6, function () { if (GA) GA.step(-1, 0.7); });
            once("foot2", 4.5, function () { if (GA) GA.step(1, 0.55); });
        }
        /* His own door, the end of the corridor: played for him from the moment
           he comes up to it (the scene has his legs and his head, pro.hold).
             the plate   he stops, his eyes find it, half a step closer, and he
                         says what he sees
             the voice   «Твоя комната» comes from the dark ahead: his head goes
                         there on her second sentence…
             the door    …and back to the door on «раньше ты до неё…»
           Then nothing for a moment, and the door and the floor before it
           come apart into an empty mesh. He goes through it. */
        function ownDoorScene() {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            const me = CutsceneDirector.open(), there = function () { return me.alive() && !me.skipped && VoidScene.stage() === "corridor"; };
            VoiceQueue.preload(["cor.burnt", "cor.yours"]);
            me.wait(1650)
                .then(function () { if (there()) VoidScene.shot("step", 1.1); return me.wait(900); })
                .then(function () { return me.line("cor.burnt", "neikon"); })
                .then(function () {
                    return me.line("cor.yours", "alice", function (played, text) {
                        eyesOn("cor.yours", text, played, text.length * 72, function (to) { if (there()) VoidScene.shot(to, to === "voice" ? 0.95 : 1.1); });
                    }, farVoice(6));
                })
                .then(function () { proSub(""); return me.wait(700); })
                .catch(function () {})
                .then(function () {
                    me.end();
                    if (!voidActive || VoidScene.stage() !== "corridor") return;
                    /* his door first: it cracks from the burnt plate outwards
                       and drops out of its own mesh. He watches it go, then
                       the same runs across the floor to his feet */
                    proSub("");
                    if (GA) { GA.crack(1.5); GA.creak(); GA.heart(112, 0.9); }
                    shake(false);
                    VoidScene.cue("crack");
                    VoidScene.shot("leaf", 0.5);
                    setTimeout(function () {
                        if (!voidActive || VoidScene.stage() !== "corridor") return;
                        if (GA) { GA.shatter(0.8); GA.crack(1.2); }
                        VoidScene.shot("floor", 0.55);
                    }, 900);
                    setTimeout(function () { if (voidActive) VoidScene.cue("fall"); }, 2050);
                });
        }
        function onPrologue(name, d) {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (name === "rising") { onRising(d.t); return; }
            if (/^(door|own-door|lost|fall|ready)$/.test(name)) emitJury("prologue", { name: name, n: d && d.n });
            if (name === "fall") elRoot.dataset.intro = "";
            if (name === "up") {
                risen.up = true;
                if (elVoidLids) { elVoidLids.classList.remove("wake-seq"); elVoidLids.style.setProperty("--lid", "1"); }
                if (elVoidCanvas) elVoidCanvas.style.filter = "";
                if (GA) GA.heart(64, 0.5);
                proHint(tx(isTouchDevice() ? "demo.pro.hint_touch" : "demo.pro.hint"));
                return;
            }
            if (name === "moving") { proHint(tx(isTouchDevice() ? "demo.pro.hint_touch" : "demo.pro.hint"), 2600); return; }
            /* steps go quiet under a voice */
            if (name === "step") { if (GA) GA.step(d.side, (0.55 + 0.45 * (d.weight || 1)) * (GA.ducked ? 0.45 : 1)); return; }
            if (name === "compile") { if (GA && proRation("compile", 1200)) GA.compile(); return; }
            if (name === "shatter") { if (GA && d.near && proRation("shatter", 800)) GA.shatter((d.walls ? 0.7 : 0.8) * (GA.ducked ? 0.5 : 1)); return; }
            /* a name coming apart while he looks at it; the doorway behind it follows */
            if (name === "name") {
                if (GA) { GA.crackle(0.2); setTimeout(function () { if (voidActive) GA.warmth(d.n - 1); }, 260); }
                return;
            }
            /* he has not got any further for a while: the way, once more */
            if (name === "lost") { if (!CutsceneDirector.on()) proHint(tx(isTouchDevice() ? "demo.pro.hint_touch" : "demo.pro.hint"), 5000); return; }
            /* past a door that used to open: after the second one he asks */
            if (name === "door") {
                if (GA) GA.heart(66 + d.n * 4, 0.5);
                if (d.n === 1 && cyc()) corSay("cor.marks", "neikon");       // the tally on the wall between the first door and the second
                if (d.n === 2) { corSay("cor.anyone", "neikon"); corSay("cor.locked", "alice"); }
                return;
            }
            if (name === "own-door") {
                proHint("");
                if (GA) GA.heart(80, 0.6);
                corChain.then(function () { if (voidActive && VoidScene.stage() === "corridor") ownDoorScene(); });
                return;
            }
            if (name === "fall") {
                proGen++; CutsceneDirector.stop(); proSub("");
                VoidOS.world.heard = Object.assign({}, VoidOS.world.heard, { corridor: true });     // for the journal
                shake(true);
                if (GA) { GA.fall(); GA.gasp(); GA.windStart(0.7); GA.heart(0); }
                return;
            }
            if (name === "black") {
                /* the ground: one blow, and nothing. No fade on either side */
                if (GA) { GA.windStop(0.02); GA.cut(true); GA.impact(); }
                shake(true);
                if (elVoidLids) { elVoidLids.classList.add("wake-seq"); elVoidLids.style.setProperty("--lid", "0"); }
                /* then, in the dark, she is close by; he opens his eyes when
                   she has finished */
                const gen = proGen, last = tx("pro.m4");
                setTimeout(function () {
                    if (gen !== proGen || !voidActive) return;
                    VoiceQueue.playStep({
                        id: "pro.m4", subtitle: last, speaker: "alice", opts: { reverb: 0.12 },
                        onStart: function () { if (gen === proGen && voidActive) proSub(last, "alice"); }
                    }).then(function () {
                        if (gen !== proGen || !voidActive) return;
                        proSub("");
                        VoidScene.cue("wake");
                    });
                }, 950);
                return;
            }
            if (name === "wake-start") {
                if (GA) { GA.restore(0.3); GA.muffle(18000, 0); GA.heart(74); }
                roomSoundOn();
                if (elVoidCanvas) elVoidCanvas.style.filter = "blur(9px)";
                if (hasScript()) wakeCutscene();
                return;
            }
            if (name === "gasp")  { if (GA) GA.gasp(); return; }
            if (name === "elbow") { if (GA) GA.rustle(0.9); return; }
            if (name === "palm")  { if (GA) GA.palm(); return; }
            if (name === "rise")  { if (GA) { GA.rustle(1.2); GA.muffle(18000, 2.7); GA.heart(68); } return; }
            if (name === "look")  { if (GA) GA.heart(0); return; }
            if (name === "line")  { if (!hasScript()) voidSay("demo.void.sub1", 0, 6000); return; }
            if (name === "ready") {
                if (elVoidLids) { elVoidLids.classList.remove("wake-seq"); elVoidLids.style.setProperty("--lid", "1"); }
                if (elVoidCanvas) elVoidCanvas.style.filter = "";
                if (GA) GA.settleRoom();
                roomTimeline(-1);
            }
        }
        /* the eyelids and the blur, on the wake sequence's own clock: a heavy
           half-open on a swimming ceiling, shut again, a gasp and wide open.
           The focus comes back by halves: the picture clears as he sits up,
           swims again when he gets to his feet, and a last thread of it stays
           until his eyes find the monitor (wakeCutscene). */
        function onWakeSeq(t) {
            let lid;
            if (t < 0.6) lid = 0;
            else if (t < 1.3) lid = 0.35 * ssm((t - 0.6) / 0.7);
            else if (t < 1.65) lid = 0.35 + Math.sin(t * 19) * 0.025;
            else if (t < 2.05) lid = 0.35 - 0.32 * ssm((t - 1.65) / 0.4);
            else if (t < 2.4) lid = 0.03;
            else if (t < 6.3) lid = 0.03 + 0.97 * ssm((t - 2.4) / 0.25);
            else if (t < 6.9) lid = 1 - 0.9 * Math.sin(Math.PI * (t - 6.3) / 0.6);       // one heavy blink, sitting
            else lid = 1;
            if (elVoidLids) elVoidLids.style.setProperty("--lid", lid.toFixed(3));
            const up = VoidScene.WAKE_UP;
            let blur = 9 - 6.5 * ssm((t - 2.4) / 4.2);
            blur += 2.6 * ssm((t - 8.0) / 1.2);
            blur -= 4.3 * ssm((t - 9.4) / (up - 9.4));
            if (elVoidCanvas) elVoidCanvas.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "";
        }
        function ssm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
        function roomSoundOn() {
            try { Audio.playGlitch(); Audio.startAmbient(); } catch (e) {}
            if (typeof GameAudio !== "undefined") GameAudio.startRoom(VoidScene.terminalPos());
        }
        /* Everything that used to run off the first frame of the room now
           runs off the moment he is on his feet. `first` is when his first
           thought comes (-1: already said, on the wake-up's own cue).
           After the wake-up he says only that one: the door ahead and the
           monitor on the right (sub2, sub3) are what the camera has just
           shown while he looked round, and saying them again was too much.
           Without the wake-up (?skipPrologue=1) nobody showed them, so
           there he still says them. */
        function roomTimeline(first) {
            state.roomReached = true;               // the run's first checkpoint
            saveSoon();
            const base = first < 0 ? 0 : first;
            if (hasScript()) {
                if (first >= 0) voidSay("wake.01_floor", first, 6000);
                watchWake();
            } else if (first >= 0) {
                voidSay("demo.void.sub1", first, 6000);
                voidSay("demo.void.sub2", base + 7500, 6500);
                voidSay("demo.void.sub3", base + 15500, 6500);
            }
            /* On his feet after the wake-up (first < 0) the first objective
               comes in 1.8 s and he says it there and then: the hint
               scheduler waits for a quiet moment, and on the floor of an
               empty room that left 23 s of nothing. */
            voidLater(function () {
                if (elVoidHelp) elVoidHelp.classList.add("on");
                if (elVoidCompass) elVoidCompass.classList.add("on");
                if (elVoidObjective) elVoidObjective.classList.add("on");
                syncQuestGuide();
                if (!hasScript() && first < 0 && elVoidObjective && voidActive) neikonSay(VoidOS.questObjective());
            }, first < 0 ? 1800 : base + 4200);
            /* If nobody has moved after a while, nudge harder — the jury is
               not necessarily a gamer and should never feel stuck. */
            voidLater(function () {
                if (voidActive && !arrivedHandled && voidBestDist > 6.5) {
                    if (!hasScript()) voidSay("demo.void.nudge", 0, 4200);
                    if (elVoidCompass) elVoidCompass.classList.add("urge");
                }
            }, base + 24000);
        }

        /* Returning to the void after sitting: no eyelids, no camera reset,
           no "you wake up" lines — just hand the controls back and re-point
           the chevron at whatever the investigation now wants. */
        function resumeVoidStage() {
            voidClearTimers();                       // no stale wake-up lines
            if (elVoidLids)      elVoidLids.style.setProperty("--lid", "1");
            if (elVoidHelp)      elVoidHelp.classList.add("on");
            if (elVoidCompass)   elVoidCompass.classList.add("on");
            if (elVoidObjective) elVoidObjective.classList.add("on");
            if (elVoidSub)       elVoidSub.classList.remove("on", "plate");
            syncQuestGuide();
        }

        /* A wake-up thought: an ambient line in the one queue. Its subtitle
           goes up when its sound starts; if the player has moved on first
           (an [E], a command) the voice is dropped and only the text shows.
           It still counts as his thought, so the desk does not say it again. */
        function voidSay(key, delay, hold) {
            voidLater(function () {
                if (!elVoidSub || !voidActive) return;
                const text = tx(key);
                const s = neikonSpoken(text);
                neikonThought = s; neikonLast = s;
                let shown = false;
                const show = function () {
                    if (shown || !elVoidSub || !voidActive) return;
                    shown = true;
                    elVoidSub.textContent = text;
                    elVoidSub.classList.remove("pro-alice", "pro-neikon", "pro-whisper", "torn", "own", "plate");
                    elVoidSub.classList.add("on");
                    voidLater(function off() {
                        if (stillSaid(text)) { voidLater(off, 250); return; }
                        if (elVoidSub && elVoidSub.textContent === text) elVoidSub.classList.remove("on");
                    }, hold);
                };
                const has = typeof VoiceManager !== "undefined" && VoiceManager.has(key);
                VoiceQueue.say({
                    id: has ? key : null, text: s, who: "neikon", fallback: "neural",
                    priority: "ambient_hint",
                    onStart: show,
                    onDrop: function (why) { if (why === "action") show(); }
                });
            }, delay);
        }

        /* ---- Neikon's voice ---------------------------------------------
           His thoughts — the wake-up lines, the objective, the desk's hint
           line — read by ElevenLabs as Egor T (NeuralVoice, speaker
           "neikon"). ElevenLabs or nothing: Piper's voices are female and
           the browser's is anyone's, and a wrong voice is worse than the
           silent text he had before. Every line goes through the one voice
           queue (js/core/24-voice-queue.js): one line live at a time, the
           next on the last one's 'ended'. A hint or a thought is an
           ambient line, cleared by the player's next action; what answers
           the player (a plate, a file, a reaction) is an inspection line;
           Alice's return, the bridge and the transmission are story lines
           and nothing cuts them. */
        let neikonLast = "";           // the last line he was given (spoken or not)
        let neikonThought = "";        // the last thought, ignoring read-outs in between

        /* a trailing command (": run /home/operator/recover.sh") and code marks
           are for the eyes; read aloud they are noise */
        function neikonSpoken(text) {
            return String(text || "").replace(/:\s*[^:]*\/\S*\s*$/, "").replace(/`/g, "").trim();
        }
        /* `queued`: a read-out, or a thought coming back off the queue —
           neither counts as a new thought. Without that, every file he
           read made the objective line on the desk "new" again, and he
           repeated it after each one. */
        /* `who`: "neikon" (default) — or "alice" for her own words inside a
           log he is reading (neikonRead), said in her voice in their place */
        /* how: { priority, interrupt, onStart(played), onEnd(natural), onDrop(why) }; true when the queue took it */
        function neikonSay(text, queued, who, how) {
            who = who === "alice" ? "alice" : "neikon";
            how = how || {};
            const s = neikonSpoken(text);
            if (!/\p{L}/u.test(s)) return;
            /* her return (recover.sh) is hers: he waits it out */
            if (state.aliceTalking && who === "neikon") return;
            if (!queued) {
                if (s === neikonThought) return;
                neikonThought = s;
            }
            if (s === neikonLast) return;
            neikonLast = s;
            if (!window.__demoActive) return;
            /* A line that ships with the project (a hint, an objective — see
               23-voice-cache.js) plays from disk and needs no server: that is
               what keeps him speaking on a static copy of the deck. Anything
               else (a read-out of a file) is made by serve.js ("neural"). */
            VoiceQueue.say({
                text: s, who: who, fallback: "neural",
                priority: how.priority || (queued ? "inspection" : "ambient_hint"),
                tag: how.tag,
                interrupt: !!how.interrupt,
                onStart: how.onStart,
                onEnd: function (natural) {
                    if (how.onEnd) how.onEnd(natural);
                    if (natural && !VoiceQueue.busy()) hintAfterSpeech();
                },
                onDrop: how.onDrop
            });
            return true;
        }
        /* his lines go (Alice's stay): a replay, her return, the ending */
        function neikonHush() {
            neikonLast = "";
            neikonThought = "";
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stopWho("neikon", 120);
            hintPending = "";
            clearTimeout(hintTimer);
        }
        /* The player did something new — an [E], a command, a file, a
           compile: what was waiting to be said is about the past, and a
           hint that is playing fades so the answer comes now. */
        function playerActed() {
            if (typeof VoiceQueue !== "undefined") VoiceQueue.action();
        }
        /* every command the room is given, typed or clicked */
        function osDo(cmd) {
            playerActed();
            return VoidOS.exec(cmd);
        }

        /* ---- when he says the next step out loud ----------------------
           The objective in the void and the hint line at the desk change
           the moment the player does something, and he used to say the new
           one on the spot: the player had just run a command or read a
           plate and was still looking at the result when he was told what
           to do next — no room to think, no feeling of working it out.
           Now a changed hint only waits (hintPending). It is said
             • a few seconds after he has finished reading something aloud
               (a note, a log, a plate) — the natural pause after reading;
             • or when the player has done nothing for a while: HINT_IDLE_DESK
               at the terminal, HINT_IDLE_VOID on foot.
           Anything the player does — a key in the terminal, a command, a
           step — starts that wait over (hintActivity). The text on screen
           still updates at once; only the voice waits. */
        const HINT_IDLE_DESK = 30000;
        const HINT_IDLE_VOID = 22000;
        const HINT_AFTER_READ = 3500;
        let hintPending = "";          // the next step, not yet said aloud
        let hintTimer = 0;
        function hintOffer(text) {
            const s = neikonSpoken(text);
            if (!/\p{L}/u.test(s) || s === neikonThought) { if (s === neikonThought) hintPending = ""; return; }
            if (s === hintPending) return;            // the same hint again: keep the wait already running
            hintPending = s;
            hintArm(state.stage === "desk" ? HINT_IDLE_DESK : HINT_IDLE_VOID);
        }
        function hintArm(ms) {
            clearTimeout(hintTimer);
            if (hintPending) hintTimer = setTimeout(hintSay, ms);
        }
        /* the player is busy: give him time */
        function hintActivity() {
            if (hintPending) hintArm(state.stage === "desk" ? HINT_IDLE_DESK : HINT_IDLE_VOID);
        }
        /* he has just finished saying something (a read-out): a pause, then the hint */
        function hintAfterSpeech() {
            if (hintPending) hintArm(HINT_AFTER_READ);
        }
        function hintSay() {
            if (!hintPending || !window.__demoActive) return;
            if (VoiceQueue.busy() || CutsceneDirector.on() || journalOn || air.out) { hintArm(3000); return; }   // nor over what he is reading
            const s2 = hintPending;
            hintPending = "";
            neikonSay(s2);
        }

        /* ---- Neikon reading aloud ------------------------------------
           The notes, the logs and the plates are his own handwriting, so
           he reads them out as he finds them — the player can listen
           instead of parsing a wall of terminal text. Only what a person
           would say goes in: paths, shell commands, `//` machine comments,
           timestamps and session ids are for the eyes. The lines are
           joined into prose because the files wrap mid-sentence, and a
           line break read aloud is a pause in the wrong place. Same voice
           and queue as his thoughts, so it is ElevenLabs or silence. */
        const NEIKON_READS = /^\/(home\/operator\/(readme\.txt|notes\/0[123]-[^/]+\.txt)|var\/log\/(blackbox|anchor|core)\.log)$/;
        const NEIKON_READ_MAX = 1100;   // serve.js takes 1200 characters a line

        function neikonReadable(lines) {
            const loc = (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
            const word = { ru: "якорь", en: "anchor", tj: "лангар", tj_col: "лангар" }[loc] || "anchor";
            let s = [].concat(lines).map(function (l) { return String(l == null ? "" : l); })
                .filter(function (l) { return !/^\s*(\/|\$|#!)/.test(l) && !/root@|\s--\w/.test(l); })
                .map(function (l) {
                    return l.replace(/^\s*\[[^\]]*\]\s*/, "")                  // [t-0412] / [  2.33]
                            .replace(/^\s*ve-\d+(\s*\.\.\s*ve-\d+)?\s+/, "")   // session ids
                            .replace(/\banchor0?(\d+)\b/g, word + " $1")
                            .replace(/\/(?:[\w.-]+\/)+([\w.-]+)/g, "$1")      // /etc/void.conf -> void.conf
                            .replace(/\bcore0\b/g, loc === "en" ? "the core" : "ядро")
                            .replace(/\*+|:{2,}|[«»<>]/g, " ")
                            .replace(/\s+/g, " ").trim();
                })
                .filter(function (l) { return /\p{L}/u.test(l); })
                .join(" ");
            if (s.length > NEIKON_READ_MAX) {
                const cut = s.slice(0, NEIKON_READ_MAX);
                const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
                s = end > 200 ? cut.slice(0, end + 1) : cut;
            }
            return s;
        }
        /* Read in turns (VoiceManager.readSegments, 23-voice-cache.js): his
           reading, and where the log gives the words to Alice — the
           core0 lines of the anchor journal, the quoted lines of
           core.log — she says them, in her voice, right there; then he
           reads on. The turns come off his queue one after another. */
        /* A read-out answers what the player just did: whatever was playing
           fades, and the turns of this one follow each other with no TTL
           (they are one answer) — until the player opens another file. */
        let aloudNow = null;           // the file being read aloud: { path, left }
        function neikonRead(lines, path) {
            const segs = typeof VoiceManager !== "undefined" && VoiceManager.readSegments ? VoiceManager.readSegments(lines) : null;
            const run = aloudNow = { path: path || "", left: segs ? segs.length : 1 };
            const past = function () { if (--run.left <= 0 && aloudNow === run) aloudNow = null; };
            playerActed();
            neikonLast = "";
            /* the first turn replaces what was being said; the rest follow it */
            let first = true;
            const turn = function (text, who) {
                const taken = neikonSay(text, true, who, {
                    priority: "inspection", interrupt: first, tag: "read",
                    onStart: function () { if (hasScript()) readSub(text, who); },
                    onEnd: function () { readSub(""); past(); },
                    onDrop: past           // cut short by the player: neither said nor put up
                });
                if (!taken) past();
                first = false;
            };
            if (segs) { segs.forEach(function (seg) { turn(seg.text, seg.who); }); return; }
            const s = neikonReadable(lines);
            if (s) turn(s, "neikon"); else past();
        }
        /* A file is opened to be read, and nobody speaks over it: his retelling
           and her lines inside it (core.log, the anchor journal) are one
           reading, in the order of the page, and it waits for «▶ мысли вслух».
           What was still being read off another file falls silent here. */
        function fileOpened(path) {
            if (!aloudNow || aloudNow.path === path) return;
            aloudNow = null;
            VoiceQueue.purge(["read"], 260);
        }
        /* The recorded retelling of the black box says more than the file does on
           easy; outside Russian it also says who stood there, which is hard's. */
        function maySayAloud(path) {
            if (!NEIKON_READS.test(path) || !hasScript()) return false;
            return !/blackbox\.log$/.test(path) || bareCore() || (state.diff === "medium" && curLoc() === "ru");
        }
        function aloudBtn(path, body) {
            if (!maySayAloud(path)) return null;
            if (cyc() && !VoiceManager.readSegments(String(body).split(/\r?\n/)).length) return null;       // the file says something else this time
            const b = document.createElement("button");
            b.type = "button";
            b.className = "say-btn";
            b.textContent = "▶ " + tx("demo.read.aloud");
            b.addEventListener("click", function () { neikonRead(String(body).split(/\r?\n/), path); });
            return b;
        }
        /* `cat notes/01-room.txt` from ~ -> /home/operator/notes/01-room.txt */
        function deskAbsPath(p) {
            const abs = p.charAt(0) === "/" ? p
                      : (VoidOS.cwd() + "/" + p).replace(/^~/, "/home/operator");
            const out = [];
            abs.replace(/^~/, "/home/operator").split("/").forEach(function (seg) {
                if (!seg || seg === ".") return;
                if (seg === "..") out.pop(); else out.push(seg);
            });
            return "/" + out.join("/");
        }

        let voidBestDist = 999;
        let arrivedHandled = false;
        /* With the mouse captured the browser keeps Escape for itself: the page
           only sees the lock go. So a lock he dropped (byHim — not a cutscene,
           not sitting down) is that Escape, and opens the pause menu. */
        function onVoidLock(on, byHim) {
            if (!on && byHim && state.stage === "void" && Date.now() - stoodUpAt > 600) openPause();
            if (elVoidHelp) elVoidHelp.classList.toggle("locked", on);
            if (on) lookHint(false);
        }
        /* The browser may refuse the mouse (its own Escape, no click yet).
           Then a small faint line at the very bottom says how to get it back. */
        let looseAt = 0;
        function lookHint(on) {
            if (!elRoot) return;
            let el = elRoot.querySelector(".dg-look-hint");
            if (!on && !el) return;
            if (!el) { el = document.createElement("div"); el.className = "dg-look-hint"; elRoot.appendChild(el); }
            if (on) el.textContent = tx("demo.look.hint");
            el.classList.toggle("on", !!on);
        }
        setInterval(function () {
            if (!window.__demoActive || !elRoot) return;
            /* a shot whose scene is gone gives the camera back, whatever ended it */
            if (voidActive && !CutsceneDirector.on() && !pauseOn && !air.out && VoidScene.directed && VoidScene.directed()) VoidScene.release();
            const loose = voidActive && state.stage === "void" && !pauseOn && !journalOn && !isTouchDevice()
                && VoidScene.owns && VoidScene.owns() && !VoidScene.locked();
            if (!loose) { looseAt = 0; lookHint(false); return; }
            if (!looseAt) looseAt = Date.now();
            else if (Date.now() - looseAt > 900) lookHint(true);
        }, 200);

        function onVoidWake(t, wake) {
            if (!elVoidCanvas) return;
            // the canvas itself carries the "eyes not focusing yet" haze
            elVoidCanvas.style.opacity = String(0.15 + 0.85 * wake);
        }

        let hintLastDist = -1;
        function onVoidMove(dist, bearing, target) {
            /* called every frame on foot: only a real step counts as activity */
            if (Math.abs(dist - hintLastDist) > 0.05) { hintLastDist = dist; hintActivity(); }
            voidBestDist = Math.min(voidBestDist, dist);
            if (thoughtAt) {
                const p = VoidScene.pose();
                if (Math.hypot(p.x - thoughtAt.x, p.z - thoughtAt.z) > 1.6) { thoughtAt = null; recordShow(null); }
            }
            if (elVoidDist) elVoidDist.textContent = dist.toFixed(1) + " m";
            /* АВТО-ВХОД В КОРИДОР: если шлюз открыт и игрок подошёл к порогу ближе 2.8 м — запускаем финал! */
            if (target && target.id === "door" && (VoidOS.world.door === "open" || VoidOS.world.unlocked)) {
                if (dist < 2.8) {
                    playEnding();
                    return;
                }
            }

            let near = (typeof target !== "undefined" && target) ? target : null;
            /* У открытого шлюза скрываем плашку [E], но оставляем готовность к шагу */
            if (near && near.id === "door" && VoidOS.world.door === "open") {
                near = null;
            }
            const inReach = !!near;

            if (elVoidUse && near) {
                const key = near.id === "terminal"
                    ? (state.osBooted ? "demo.void.sit" : "demo.void.use")
                    : ("demo.void.examine." + (near.id === "nook" ? "nook." + VoidOS.nook() : /^(door|gauge1|gauge2|pylon3|fusebox|niche)$/.test(near.id) ? near.id : "pylon"));
                const lbl = elVoidUse.querySelector("[data-i18n]");
                if (lbl && lbl.getAttribute("data-i18n") !== key) {
                    lbl.setAttribute("data-i18n", key);
                    lbl.textContent = tx(key);
                }
            }
            if (elVoidCompass) {
                const arrow = elVoidCompass.querySelector(".arrow");
                if (arrow) arrow.style.transform = "rotate(" + (-bearing * 180 / Math.PI) + "deg)";
                elVoidCompass.classList.toggle("near", dist < 4);
                // Once you are close enough to press the button, the waypoint
                // has done its job — and on a phone the two share a slot.
                elVoidCompass.classList.toggle("on", !inReach);
            }
            if (elVoidUse) elVoidUse.classList.toggle("on", inReach);
        }

        function onVoidArrive() {
            if (arrivedHandled) return;
            arrivedHandled = true;
            // second and later visits: the machine is already up, just sit down
            if (state.osBooted) {
                if (elVoidUse) elVoidUse.classList.remove("on");
                gotoStage("desk");
                return;
            }
            if (elVoidUse) elVoidUse.classList.remove("on");
            if (elVoidCompass) elVoidCompass.classList.remove("on", "urge");
            if (elVoidHelp) elVoidHelp.classList.remove("on");
            if (elVoidLids) elVoidLids.style.setProperty("--lid", "0.0");
            try { Audio.playGlitch(); } catch (e) {}
            logEvent("ok", tx("demo.void.log_power"));
            state.osBooted = true;
            voidLater(function () { gotoStage("osboot"); }, 720);
        }

        /* The player walked up to something out in the void and pressed E.
           VoidOS decides what that means; we surface it as a subtitle and
           leave a copy in the terminal so it is not lost when they sit. */
        function onVoidExamine(id) {
            playerActed();
            emitJury("look", { id: id });
            /* Если нажали на открытый шлюз — сразу в финал! */
            if (id === "door" && (VoidOS.world.door === "open" || VoidOS.world.unlocked)) {
                playEnding();
                return;
            }
            if (CutsceneDirector.on()) return;       // already reading
            /* the two instruments make one sentence. He walks to each of them;
               at the one he comes to second he has both numbers (readSecond) */
            const ex = VoidOS.world.examined || {}, other = PAIR[id], fresh = !ex[id];
            plateNow = !!hasScript();
            const res = VoidOS.examine(id);
            const first = plateNow && other && res && res.cls === "out" && fresh && ex[other] ? VoidOS.examine(other) : null;
            plateNow = false;
            if (!res) return;
            try { Audio.playClick(); } catch (e) {}
            if (res.state === "draw") { drawPane(); return; }
            /* anything legible is read in two steps, with the camera on it;
               a dark plate or a fogged dial is one line and no camera */
            if (first) { readSecond(id, res, first); return; }
            if (hasScript() && res.cls !== "sys" && res.lines && res.lines.length > 1) { readThing(id, res); return; }
            if (res.lines && res.lines.length) {
                showVoidText(res.lines, id);
                deskPrint(res.cls || "out", ["", "// " + id, ""].concat(res.lines));
                neikonRead(res.lines);
            }
            syncQuestGuide();
        }

        /* ---- things in the room: what is on them, then what he makes of it ---
           Phase A is the thing: the camera steps up to it and the words on it
           are put up as a quotation, «[НА ТАБЛИЧКЕ]: …», mono italic on a
           plate; the two instruments he also reads out, flat. A silence of
           0.8 s. Phase B is him: the head and the feet are the player's again,
           and an ordinary line in the other type says what it means. Space or
           [E] skips phase A. Walking off takes the card away, not his voice. */
        let plateNow = false;
        function recordShow(src, text, tag) {
            if (!elRoot) return;
            let el = elRoot.querySelector(".dg-record");
            if (!src) { if (el) el.classList.remove("on", "past"); return; }
            if (!el) {
                el = document.createElement("div");
                el.className = "dg-record";
                el.setAttribute("aria-live", "polite");
                el.innerHTML = '<span class="rec-src"></span><p><b class="rec-tag"></b> <q></q></p>';
                elRoot.appendChild(el);
            }
            el.querySelector(".rec-src").textContent = src;
            el.querySelector(".rec-tag").textContent = tx(tag || "demo.record.tag");
            el.querySelector("q").textContent = text;
            el.classList.remove("past");
            el.classList.add("on");
        }
        /* Each thing with everything that belongs to it: `a` its own words read
           aloud, `b` what he answers (`half`: while the other instrument is
           not read yet; a thought, not said), `settle` ms for the eyes before
           the words, `pause` ms after them. Its place in the room is the
           scene's (VoidScene.focus, by the same id). */
        const THINGS = {
            gauge1:  { a: "read.plate.gauge1.a", b: "read.plate.gauge1.b", settle: 250, pause: 780 },
            gauge2:  { a: "read.plate.gauge2.a", b: "read.plate.gauge2.b", half: "demo.think.valve", settle: 250, pause: 830 },
            pylon1:  { b: "read.plate.pylon1.0" },
            pylon2:  { b: "read.plate.pylon2.0" },
            pylon3:  { b: "read.plate.pylon3.0" },
            fusebox: { b: "sec.notch" },
            /* the table: at the wall he looks at its end, past the wall he bends
               over the sheet and straightens up again */
            niche:   { b: "c42.niche" },                         // CYCLE 42 only: nothing else puts it in the hall
            nook:    { wall: "sec.wall", sheet: "sec.sheet", dark: "sec.dark", think: "demo.think.nook.", tag: "demo.record.table",
                       at: { sheet: "sheet", dark: "lamp", done: "sheet" }, look: 1300 },
            door:    { loop: "read.world.doorLook.0" }           // held, lock: thought, not said
        };
        function plateWords(lines) {
            return lines.slice(1).map(function (l) { return l.replace(/\s*[.…]?$/, ""); }).join(". ") + (/→$/.test(lines[lines.length - 1]) ? "" : ".");
        }
        /* Where his eyes go while he speaks, tied to the words themselves: at
           the words after `after` he looks at the thing they name. `at` is the
           same place in the Russian recording, in seconds (new take, new
           number); in another language or with no sound it is reckoned from
           how far into the text it is. */
        const EYES = {
            /* «Твоя дверь. | Странно видеть тебя здесь… | раньше ты до неё…»: at his own door, in the corridor */
            "cor.yours":           [{ after: /\. /, to: "voice" }, { after: /… /, to: "leaf" }],
            /* «…это то, что внутри сейчас. А в скрипт нужен предел — | он на табличке клапана» */
            "read.plate.gauge1.b": [{ after: /— /, at: 5.75, to: "gauge2" }],
            /* «Это предел. | А сколько в отсеке сейчас, покажет манометр…» */
            "demo.think.valve":    [{ after: /\. /, to: "gauge1" }],
            /* «| Значит, в скрипт пишу три и семь. | И знак — „меньше“. Тогда замок отпустит» */
            "read.plate.gauge2.b": [{ after: /^/, at: 0, to: "gauge2" }, { after: /\. /, at: 3.15, to: "gauge1" }]
        };
        function eyesOn(id, text, played, readMs, go) {
            const taken = played && curLoc() === "ru";
            (EYES[id] || []).forEach(function (c) {
                const m = c.after.exec(text);
                if (!m) return;
                voidLater(function () { go(c.to); }, taken && c.at != null ? c.at * 1000 : (m.index + m[0].length) / text.length * readMs);
            });
        }
        /* the words read off a thing on this difficulty, if it has its own */
        function readId(id) {
            const deep = id + "@" + Cycle.base(state.diff);
            return id && !(cyc() && Cycle.text(curLoc(), id) != null) && VO_SCRIPTS[curLoc()] && VO_SCRIPTS[curLoc()][deep] ? deep : id;
        }
        function thingOf(id) { const t = THINGS[id] || {}; return t.a ? Object.assign({}, t, { a: readId(t.a) }) : t; }
        function readThing(id, res) {
            readingId = id;
            const lines = res.lines, t = thingOf(id), src = lines[0];
            const words = plateWords(lines);
            const half = t.half && !(VoidOS.world.examined || {})[PAIR[id]] ? t.half : "";
            const voiced = half ? "" : (t.b || t[res.state] || "");
            const at = (t.at && t.at[res.state]) || id, tag = t.a ? "" : t.tag || "demo.record.obj";
            const thought = tx(half || voiced || (t.think ? t.think + res.state : res.state === "lock" ? "demo.think.lock." + (state.diff === "hard" ? "last" : "first") : "demo.think.held"));
            playerActed();
            VoiceQueue.purge(["read", "react"], 150);
            VoiceQueue.preload([t.a, voiced].filter(Boolean));
            clearTimeout(voidTextTimer);
            thoughtOff();
            proSub("");
            const me = CutsceneDirector.open({
                keys: ["Space", "KeyE", "Enter"],
                pose: at !== id ? function () { return VoidScene.poseAt(id); } : null,
                onEnd: function (how) {
                    if (how === "left") { recordShow(null); return; }
                    if (how === "skip") recordShow(src, words, tag);      // perhaps before it was up
                    elRoot.querySelector(".dg-record").classList.add("past");
                    ownThought(thought, voiced, half || (PAIR[id] && id === "gauge1" ? voiced : ""));
                    syncQuestGuide();
                    saveSoon();
                }
            });
            deskPrint("out", ["", "// " + src].concat(lines.slice(1)));
            deskPrint("ai", "// " + thought);
            me.look(at)
                .then(function () { return me.wait(at !== id ? t.look : t.settle || 250); })      // a picture is looked at first
                .then(function () {
                    if (!me.alive() || me.skipped) return null;
                    if (t.a) return me.line(t.a, "neikon", function () { proSub(""); recordShow(src, words); }, null, VoiceQueue.GAP.reading);
                    recordShow(src, words, tag);
                    return me.wait(Math.min(5200, 1500 + words.length * 38));
                })
                .then(function () { return me.wait(t.pause || 800); })
                .then(function () { return at !== id ? me.look(id) : null; })
                .catch(function () {})
                .then(function () { me.end(); });
        }
        /* ---- the table: the window ------------------------------------------
           The end of the second secret (05e-secret.js, Table). He bends over
           the sheet, the pen goes: the frame, a breath, the bars and the sill.
           Then light falls on the paper from the left. He looks up, and there
           it is in the wall. She speaks only after he has seen it. The memory
           opens as he straightens up. Only Space skips it: [E] is what he has
           just pressed. */
        const DRAW_S = 5.2;
        function drawPane() {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            playerActed();
            VoiceQueue.purge(["read", "react"], 150);
            VoiceQueue.preload(["sec.window", memoryId("lore2")]);
            clearTimeout(voidTextTimer);
            thoughtOff();
            proSub("");
            let shown = false;
            const done = function () {
                VoidScene.paneFinish(); VoidOS.drawPane();
                if (!shown && GA && GA.reply) GA.reply();          // it is in the wall: the core answers that very moment
                shown = true;
            };
            const me = CutsceneDirector.open({
                pose: function () { return VoidScene.poseAt("nook"); },
                onEnd: function (how) {
                    proSub("");
                    if (how === "left") return;
                    done();
                    syncQuestGuide();
                    saveNow();
                    voidLater(function () { if (state.stage === "void" && canJournal()) openJournal("lore2"); }, 450);
                }
            });
            me.look("sheet")
                .then(function () { return me.wait(700); })
                .then(function () {
                    if (!me.alive() || me.skipped) return null;
                    VoidScene.pane(DRAW_S);
                    if (GA) GA.pen(DRAW_S);
                    return me.wait(DRAW_S * 1000 + 200);
                })
                .then(function () {
                    if (!me.alive() || me.skipped) return null;
                    done();
                    return me.wait(900);
                })
                .then(function () { return me.look("pane"); })
                .then(function () { return me.wait(1300); })
                .then(function () { return me.line("sec.window", "alice"); })
                /* CYCLE 42: for a fraction of a second there is something out there */
                .then(function () { return cyc() ? me.wait(900).then(function () {
                    if (!me.alive() || me.skipped) return null;
                    glimpse();
                    return me.wait(1000).then(function () { return me.line("c42.window", "alice"); });
                }) : null; })
                .then(function () { return me.wait(1300); })
                .then(function () { return me.look("nook"); })
                .catch(function () {})
                .then(function () { me.end(); });
        }
        /* CYCLE 42: a wood at night and a few far lights behind the bars he drew,
           gone before he can look at them (VoidScene.glimpse). The first time is
           in the scene above; after that whenever he stops before the window */
        const pane42 = { at: -1e9, since: 0 };         // the first look is never too early
        const paneInSight = function () {
            const p = VoidScene.pose(), q = VoidScene.poseAt("pane"), w = -VoidOS.world.room.w / 2, dx = w - p.x, dz = -1.30 - p.z;
            const off = Math.atan2(-dx, -dz) - p.yaw;
            return !!q && Math.hypot(dx, dz) < 5.2 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.38 && Math.abs(p.pitch) < 0.5;
        };
        function glimpse() {
            const w = VoidOS.world;
            if (!VoidScene.glimpse) return;
            VoidScene.glimpse();
            try { if (typeof GameAudio !== "undefined") { GameAudio.crackle(0.16); GameAudio.warmth(1); } } catch (e) {}
            pane42.at = GameClock.now();
            if (!w.glimpse) { w.glimpse = true; emitJury("glimpse", {}); saveSoon(); }
        }
        setInterval(function () {
            if (!window.__demoActive || !cyc() || !voidActive || state.stage !== "void" || pauseOn || journalOn || CutsceneDirector.on() || state.endingPlayed
                || !VoidOS.world.pane || !paneInSight()) { pane42.since = 0; return; }
            const now = GameClock.now(), seen = VoidOS.world.glimpse;
            if (!pane42.since) pane42.since = now;
            if (now - pane42.since < 1100 || now - pane42.at < 24000 || VoiceQueue.busy()) return;
            glimpse();
            if (!seen) setTimeout(function () { if (voidActive && state.stage === "void") sayScript42("c42.window", "alice"); }, 900);
        }, 220);
        /* a line of that mode outside a scene: the text and its quiet sign */
        function sayScript42(id, who, how) {
            how = how || {};
            const text = tx(id), show = function () {
                if (state.stage === "void") proSub(text, who, 6500);
                else if (state.stage === "desk" || state.stage === "osboot") readSub(text, who);
            };
            const over = function () { if (readSubNow() === text) readSub(""); if (how.onEnd) how.onEnd(); };
            VoiceQueue.say(Object.assign({ id: id, text: text, who: who === "neikon" ? "neikon" : "alice", tag: who === "whisper" ? "whisper" : "", priority: "story_critical",
                                           gapAfter: how.gapAfter || 0, onStart: show, onEnd: over, onDrop: over }));
        }

        /* ---- the walls travel ------------------------------------------------
           A new width or length in void.conf. At the desk his head goes there
           and he watches it; on foot it is heard. The first time the hall gets
           wider he says what that means. */
        const wall = { t: 0, creaked: false };
        function roomMoved(d) {
            const w = VoidOS.world, GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            wall.t = 0; wall.creaked = false;
            logEvent("warn", "room :: " + ({ w: "width", d: "depth", h: "height" }[d.field] || "geometry") + " " + d.from + " -> " + d.to);
            const says = d.field === "w" && d.to > d.from && !d.slip && !w.heard.move;
            const first = function () { if (says && !w.heard.move) { w.heard.move = true; sayScript("sec.move", { desk: true }); } };
            if (d.field !== "h" && !d.slip && state.stage === "desk" && !(state.beats > 0)) {
                playRoomReactionBeat({
                    kind: "walls", target: d.field === "w" ? "nook" : "door", after: first,
                    sound: function (GA, n) { if (n === "act") GA.groan(); if (n === "set") { GA.thud(); shake(false); } }
                });
                return;
            }
            try { if (GA) { GA.groan(); if (d.field !== "h") setTimeout(function () { try { GA.thud(); } catch (e) {} }, 2300); } } catch (e) {}
            shake(false);
            if (says) setTimeout(first, 1200);
        }
        /* hard: a width that no pylon holds goes back by itself (Table.slips).
           The clock stands while he is in there, and never leaves him less than
           a few seconds to walk out */
        function wallTick(dt) {
            const w = VoidOS.world, GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (!Table.slips(w)) { wall.t = 0; wall.creaked = false; return; }
            if (w.room.w > Table.WAS && state.stage === "void" && VoidScene.pose().x < 1.2 - Table.WAS / 2) { wall.t = Math.min(wall.t, Table.HOLD - 7); wall.creaked = false; return; }
            wall.t += dt;
            if (wall.t > Table.HOLD - 5 && !wall.creaked) { wall.creaked = true; if (GA) GA.creak(); }
            if (wall.t < Table.HOLD || VoiceQueue.busy()) return;
            deskPrint("bad", ["", VoidOS.roomSlip()]);
            if (!w.heard.slip && state.stage === "void") { w.heard.slip = true; readingId = ""; ownThought(tx("demo.think.slip")); }
            saveSoon();
        }

        /* ---- the second of the two instruments ------------------------------
           The gauge says what is, the valve plate says what may be, and only
           the two together say what to write. The first one he walks to is
           read like anything else. At the second he reads what is on it, and
           then puts the two together, looking at the one he is speaking of:
           the limit, then the pressure (EYES). Which of them he came to first
           makes no difference in here. No lens and no flight: he turns his
           head. Space or [E] skips to what he makes of it. */
        const PAIR = { gauge1: "gauge2", gauge2: "gauge1" }, PAIR_SAYS = "read.plate.gauge2.b";
        function readSecond(id, res, otherRes) {
            readingId = id;
            const thought = tx(PAIR_SAYS), t = thingOf(id), src = res.lines[0], words = plateWords(res.lines);
            deskPrint("out", ["", "// " + src].concat(res.lines.slice(1)));
            deskPrint("ai", "// " + thought);
            playerActed();
            VoiceQueue.purge(["read", "react"], 150);
            VoiceQueue.preload([t.a, PAIR_SAYS]);
            clearTimeout(voidTextTimer);
            thoughtOff();
            proSub("");
            /* both plates stay up while he works it out, in the order he read them */
            const card = function () {
                recordShow(otherRes.lines[0] + "  +  " + src, plateWords(otherRes.lines) + " " + words);
                elRoot.querySelector(".dg-record").classList.add("past");
            };
            const me = CutsceneDirector.open({
                keys: ["Space", "KeyE", "Enter"],
                onEnd: function (how) {
                    if (how === "skip" && !me.said) { card(); ownThought(thought, PAIR_SAYS); }
                    else { recordShow(null); proSub(""); }
                    if (how === "left") return;
                    syncQuestGuide();
                    saveSoon();
                }
            });
            me.look(id)
                .then(function () { return me.wait(t.settle); })
                .then(function () {
                    return me.line(t.a, "neikon", function () { proSub(""); recordShow(src, words); }, null, VoiceQueue.GAP.reading);
                })
                .then(function () { return me.wait(t.pause); })          // his eyes stay on it to the end of the pause
                .then(function () {
                    if (!me.alive() || me.skipped) return null;
                    card();
                    return me.line(PAIR_SAYS, "neikon", function (played) {
                        me.said = true;
                        proSub("— " + thought, "neikon");
                        elVoidSub.classList.add("own");
                        eyesOn(PAIR_SAYS, thought, played, Math.max(1800, thought.length * 55), function (to) {
                            if (me.alive() && !me.skipped) VoidScene.focus(to);
                        });
                    });
                })
                .then(function () { return me.until(VoidScene.settled, 2500); })
                .then(function () { return me.wait(400); })
                .catch(function () {})
                .then(function () { me.end(); });
        }
        /* Phase B. The recording if there is one, and the words on screen until
           it ends or until there was time to read them. */
        let thoughtRun = 0, thoughtTimer = 0, thoughtAt = null;
        /* What is written on a thing stays up as long as he stands by it and
           looks at it. The clock only says when it may go; it goes when he
           has turned away. fn runs once. */
        let gazeTimer = 0;
        function afterGaze(id, ms, fn) {
            clearTimeout(gazeTimer);
            const look = function () {
                if (state.stage === "void" && voidActive && id && (pauseOn || journalOn || VoidScene.gazeOn(id))) { gazeTimer = setTimeout(look, 300); return; }
                fn();
            };
            gazeTimer = setTimeout(look, ms);
        }
        let readingId = "";              // the thing the card is about
        function thoughtOff() {
            thoughtRun++;
            clearTimeout(gazeTimer);
            clearTimeout(thoughtTimer);
            thoughtAt = null;
            recordShow(null);
            if (elVoidSub && elVoidSub.classList.contains("own")) proSub("");
        }
        function ownThought(text, id, eyes) {
            const run = ++thoughtRun;
            let heard = false;
            /* he speaks of the other one: a look over there, if he is still
               standing here and has not turned to something else */
            const look = function (played) {
                const from = thoughtAt;
                if (eyes) eyesOn(eyes, text, played, Math.max(2600, text.length * 60), function (to) {
                    const p = VoidScene.pose();
                    if (!mine() || !from || state.stage !== "void" || Math.hypot(p.x - from.x, p.z - from.z) > 0.5) return;
                    if (Math.abs(Math.atan2(Math.sin(p.yaw - from.yaw), Math.cos(p.yaw - from.yaw))) < 0.35) VoidScene.glance(to);
                });
            };
            const mine = function () { return run === thoughtRun; };
            const show = function () {
                if (!mine() || state.stage !== "void") return;
                clearTimeout(voidTextTimer);
                proSub("— " + text, "neikon");
                elVoidSub.classList.add("own");
            };
            const thing = readingId;
            const over = function () { if (mine()) thoughtOff(); };
            const hold = function () { show(); clearTimeout(thoughtTimer); afterGaze(thing, Math.max(2600, text.length * 60), over); };
            thoughtAt = VoidScene.pose ? VoidScene.pose() : null;
            if (!id || state.aliceTalking) { hold(); look(false); return; }
            neikonLast = "";
            VoiceQueue.say({
                id: id, text: text, who: "neikon", fallback: "neural", priority: "inspection", interrupt: true, tag: "read",
                onStart: function (played) { heard = played === true; if (heard) show(); else hold(); look(heard); },
                onEnd: function () { if (heard) afterGaze(thing, 700, over); else hold(); },
                onDrop: hold
            });
        }

        /* A longer read-out in the void: the subtitle line can only hold a
           sentence, so a plate is shown as a small panel the player
           dismisses by walking away. */
        let voidTextTimer = null;
        /* id: the thing it is written on; it stays up while he looks at it */
        function showVoidText(lines, id) {
            if (!elVoidSub) return;
            if (voidTextTimer) clearTimeout(voidTextTimer);
            elVoidSub.textContent = [].concat(lines).join("\n");
            elVoidSub.classList.remove("pro-alice", "pro-neikon", "pro-whisper", "torn", "own");
            elVoidSub.classList.add("on", "plate");
            const text = elVoidSub.textContent;
            const off = function () {
                if (id && state.stage === "void" && voidActive && (pauseOn || journalOn || VoidScene.gazeOn(id)) && elVoidSub.textContent === text) { voidTextTimer = setTimeout(off, 300); return; }
                if (elVoidSub && elVoidSub.textContent === text) elVoidSub.classList.remove("on", "plate");
            };
            voidTextTimer = setTimeout(off, Math.max(9000 + lines.length * 400, text.length * 60));
        }

        /* keep the chevron, the reachable targets and the objective line
           in step with wherever the investigation currently is */
        function syncQuestGuide() {
            const w = VoidOS.world;
            try {
                VoidScene.setGuide(VoidOS.questWhere());
                /* Everything can be walked up to. In the dark a pylon or a
                   dial answers "too dark to read" — that line is what sends
                   him back to the terminal for light, so it has to be said,
                   not hidden behind a missing prompt. */
                ["pylon1", "pylon2", "pylon3", "gauge1", "gauge2", "door", "fusebox", "nook"].forEach(function (id) {
                    VoidScene.setInteractable(id, !/^pylon/.test(id) || VoidOS.pylonsAwake());
                });
                VoidScene.setInteractable("niche", !!cyc());          // the scene knows whether the wall is out of its way
            } catch (e) {}
            if (elVoidObjective) {
                /* on screen: what to do, plainly. Said aloud: the same step as he
                   would think it (the recorded q.* lines), and only once the
                   line is on screen and at a natural moment (hintOffer). */
                elVoidObjective.textContent = goalText();
                if (state.stage === "void" && elVoidObjective.classList.contains("on")) hintOffer(VoidOS.questObjective());
            }
            journalSync();
        }

        function stopVoidStage() {
            voidActive = false;
            airReset();
            proGen++;
            CutsceneDirector.stop();
            voidClearTimers();
            voidBestDist = 999;
            try { VoidScene.stop(); } catch (e) {}
            if (typeof GameAudio !== "undefined") GameAudio.stopAll();
            clearTimeout(proSubTimer);
            if (elVoidLids) elVoidLids.classList.remove("wake-seq");
            if (elVoidCanvas) { elVoidCanvas.style.opacity = ""; elVoidCanvas.style.filter = ""; }
        }

        /* ---- virtual stick + look pad (touch) ---- */
        function wireVoidTouch() {
            if (!elVoidStick || !elVoidLook) return;
            let stickId = null, cx = 0, cy = 0;
            const knob = elVoidStick.querySelector("i");
            const R = 46;

            const stickStart = function (e) {
                const tch = e.changedTouches[0];
                stickId = tch.identifier;
                const r = elVoidStick.getBoundingClientRect();
                cx = r.left + r.width / 2; cy = r.top + r.height / 2;
                elVoidStick.classList.add("live");
                e.preventDefault();
            };
            const stickMove = function (e) {
                if (stickId === null) return;
                for (let i = 0; i < e.changedTouches.length; i++) {
                    const tch = e.changedTouches[i];
                    if (tch.identifier !== stickId) continue;
                    let dx = tch.clientX - cx, dy = tch.clientY - cy;
                    const d = Math.hypot(dx, dy);
                    /* pulled well over the rim: he runs (not in the corridor). The rim lights up */
                    const run = VoidScene.stage() !== "corridor" && d > R * (elVoidStick.classList.contains("run") ? 1.3 : 1.5);
                    elVoidStick.classList.toggle("run", run);
                    if (d > R) { dx = dx / d * R; dy = dy / d * R; }
                    if (knob) knob.style.transform = "translate(" + dx + "px," + dy + "px)";
                    VoidScene.setMove(-dy / R, dx / R, run);
                    e.preventDefault();
                }
            };
            const stickEnd = function (e) {
                for (let i = 0; i < e.changedTouches.length; i++) {
                    if (e.changedTouches[i].identifier !== stickId) continue;
                    stickId = null;
                    elVoidStick.classList.remove("live", "run");
                    if (knob) knob.style.transform = "";
                    VoidScene.setMove(0, 0);
                }
            };
            elVoidStick.addEventListener("touchstart", stickStart, { passive: false });
            elVoidStick.addEventListener("touchmove",  stickMove,  { passive: false });
            elVoidStick.addEventListener("touchend",   stickEnd);
            elVoidStick.addEventListener("touchcancel", stickEnd);

            let lookId = null, lx = 0, ly = 0;
            elVoidLook.addEventListener("touchstart", function (e) {
                const tch = e.changedTouches[0];
                lookId = tch.identifier; lx = tch.clientX; ly = tch.clientY;
                e.preventDefault();
            }, { passive: false });
            elVoidLook.addEventListener("touchmove", function (e) {
                for (let i = 0; i < e.changedTouches.length; i++) {
                    const tch = e.changedTouches[i];
                    if (tch.identifier !== lookId) continue;
                    VoidScene.addLook((tch.clientX - lx) * 0.0055, (tch.clientY - ly) * 0.0055);
                    lx = tch.clientX; ly = tch.clientY;
                    e.preventDefault();
                }
            }, { passive: false });
            const lookEnd = function (e) {
                for (let i = 0; i < e.changedTouches.length; i++) {
                    if (e.changedTouches[i].identifier === lookId) lookId = null;
                }
            };
            elVoidLook.addEventListener("touchend", lookEnd);
            elVoidLook.addEventListener("touchcancel", lookEnd);
        }

        /* ============================================================
           OS BOOT STAGE
           ------------------------------------------------------------
           What the terminal does once Neikon switches it on: open
           firmware POST → a Linux-style kernel ring buffer → a
           graphical splash → a desktop shell that opens the Terminal
           app by itself and hands the session to the game stage.

           Kernel and firmware text stays in English on purpose — that
           is what a real ring buffer looks like on any machine in any
           country. Only the human-facing chrome is localised.
           ============================================================ */
        const OS_POST = [
            "CRYSTALCORE OPEN FIRMWARE  v2.31-void   (c) 2027",
            "",
            "CPU0: CRYSTAL-RISC 8 core  @ ?.??GHz        [ UNSTABLE ]",
            "MEM : 0x00000000-0xFFFFFFFF   8192 MiB      [ 3 BAD BLOCKS ]",
            "NVME0: core0.img    1.4 TiB            [ CORRUPTED ]",
            "TTY0: /dev/core0                            [ PRESENT ]",
            "",
            "no keyboard detected — falling back to void input",
            "booting /boot/vmlinuz-6.9.0-void ..."
        ];

        /* how much of the core's memory this run is told (05f-depth.js) */
        const OS_FILTER = "core0: memory filter = ";
        const OS_FILTERS = { easy: "SAFE (records are retold)", medium: "STANDARD (parts closed by core0)", hard: "OFF", cycle42: "BROKEN (direct buffer access)" };
        const OS_KERNEL = [
            ["0.000000", "Linux version 6.9.0-void (operator@void-safe) #1 SMP PREEMPT_DYNAMIC", ""],
            ["0.000318", "Command line: root=/dev/core0 ro quiet splash void.recover=1", ""],
            ["0.004102", "BIOS-provided physical RAM map: 3 regions unreadable", "warn"],
            ["0.041233", "Memory: 8192M available, 96M reserved for CORE_BUS", ""],
            ["0.088401", "ACPI: no tables found — this machine does not exist", "warn"],
            ["0.132900", "Detected 8 CPU cores, clock source drifting", "warn"],
            ["0.402118", "devtmpfs: mounted", "ok"],
            ["0.559034", "crystalfs: mounting /dev/core0 on / ...", ""],
            ["0.741260", "crystalfs: journal replay: 41 orphaned inodes recovered", "ok"],
            ["0.998145", "core0: loading personality state ...", ""],
            ["1.203771", "core0: lucidity checksum MISMATCH (0xDEAD != 0xC0DE)", "bad"],
            ["1.204002", "core0: continuing in degraded mode", "warn"],
            ["1.204117", OS_FILTER, "warn"],
            ["1.377918", "snd_void: audio bus up, 1 sink (piper-tts)", "ok"],
            ["1.601234", "voidnet: no carrier — offline by design", "ok"],
            ["1.884560", "systemd-void[1]: Starting Crystal Display Manager ...", ""],
            ["2.114872", "systemd-void[1]: Started Memory Leak Watchdog", "ok"],
            ["2.339015", "systemd-void[1]: FAILED to start Reality Anchor Service", "bad"],
            ["2.339918", "systemd-void[1]: Dependency failed for host_layer.target", "warn"],
            ["2.660440", "crystal-shell: compositor up (software, no gpu)", "ok"],
            ["2.884001", "systemd-void[1]: Reached target Graphical Interface.", "ok"]
        ];

        /* CYCLE 42: the machine has been here before, and it shows for a moment */
        const OS_AGAIN = [["0.998700", "demo.c42.iteration", "bad again"], ["0.998912", "kbd0: input buffer is not empty: 42 lines, hand: operator", "warn"]];

        const OS_SPLASH_STEPS = [
            "demo.os.step.fs",
            "demo.os.step.session",
            "demo.os.step.shell",
            "demo.os.step.alice"
        ];

        const OS_SHELL_TYPE = [
            { txt: "operator@void-safe:~$ ", cls: "ps" },
            { txt: "core --recover --tty /dev/core0", cls: "cmd", type: true },
            { txt: "", cls: "" },
            { txt: "[ core0 ] link established. signal 12%.", cls: "ai" },
            { txt: "[ core0 ] ...signal weak... anyone on the bus?", cls: "ai" },
            { txt: "", cls: "" },
            { txt: "handing over to /bin/ash ...", cls: "sys" }
        ];

        const OS_SHELL_AGAIN = OS_SHELL_TYPE.slice(0, 5).concat([
            { txt: "[ core0 ] keyboard buffer is not empty. whose hand is this?", cls: "ai" }
        ], OS_SHELL_TYPE.slice(5));

        let osTimers = [];
        function osClear() { osTimers.forEach(clearTimeout); osTimers = []; }
        function osLater(fn, ms) { osTimers.push(setTimeout(fn, ms)); }

        function osPhase(name) {
            if (!elOsRoot) return;
            elOsRoot.querySelectorAll(".dg-os-phase").forEach(function (p) {
                p.classList.toggle("on", p.getAttribute("data-phase") === name);
            });
        }

        function runOsBoot() {
            if (!elOsRoot) { gotoStage("desk"); return; }
            osClear();
            osSkipped = false;

            if (elOsPost)    elOsPost.textContent = "";
            if (elOsKernel)  elOsKernel.textContent = "";
            if (elOsWinBody) elOsWinBody.innerHTML = "";
            if (elOsWin)     elOsWin.classList.remove("on");
            if (elOsProgress) elOsProgress.style.width = "0%";
            osPhase("post");
            logEvent("sys", tx("demo.os.log_boot"));

            /* ---- phase 1 :: firmware POST ---- */
            let i = 0;
            const postTick = function () {
                if (osSkipped) return;
                if (i >= OS_POST.length) { osLater(kernelPhase, 380); return; }
                elOsPost.textContent += OS_POST[i++] + "\n";
                osLater(postTick, 110 + Math.random() * 90);
            };
            postTick();

            /* ---- phase 2 :: kernel ring buffer ---- */
            const kernelPhase = function () {
                if (osSkipped) return;
                osPhase("kernel");
                let k = 0;
                const at = OS_KERNEL.findIndex(function (r) { return /loading personality/.test(r[1]); }) + 1;
                const rows = cyc() ? OS_KERNEL.slice(0, at).concat(OS_AGAIN.map(function (r) { return [r[0], /^demo\./.test(r[1]) ? tx(r[1]) : r[1], r[2]]; }), OS_KERNEL.slice(at)) : OS_KERNEL;
                const tick = function () {
                    if (osSkipped) return;
                    if (k >= rows.length) { osLater(splashPhase, 520); return; }
                    const row = rows[k++];
                    const ln = document.createElement("span");
                    ln.className = "kl " + (row[2] || "");
                    ln.textContent = "[ " + ("      " + row[0]).slice(-10) + "] " + row[1] + (row[1] === OS_FILTER ? OS_FILTERS[state.diff] || OS_FILTERS.easy : "");
                    elOsKernel.appendChild(ln);
                    elOsKernel.parentNode.scrollTop = elOsKernel.parentNode.scrollHeight;
                    if (/again/.test(row[2])) { try { GameAudio.crackle(0.2); } catch (e) {} }
                    osLater(tick, /again/.test(row[2]) ? 900 : 105 + Math.random() * 80);
                };
                tick();
            };

            /* ---- phase 3 :: graphical splash ---- */
            const splashPhase = function () {
                if (osSkipped) return;
                osPhase("splash");
                let s = 0;
                const total = OS_SPLASH_STEPS.length;
                const tick = function () {
                    if (osSkipped) return;
                    if (s >= total) { osLater(shellPhase, 480); return; }
                    if (elOsStatus) elOsStatus.textContent = tx(OS_SPLASH_STEPS[s]);
                    if (elOsProgress) elOsProgress.style.width = Math.round(((s + 1) / total) * 100) + "%";
                    s++;
                    osLater(tick, 620);
                };
                tick();
            };

            /* ---- phase 4 :: desktop shell ---- */
            const shellPhase = function () {
                if (osSkipped) return;
                osPhase("shell");
                if (elOsClock) {
                    const d = new Date();
                    elOsClock.textContent = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
                }
                osLater(function () {
                    if (osSkipped) return;
                    if (elOsWin) elOsWin.classList.add("on");
                    osLater(typeShell, 480);
                }, 700);
            };

            /* the shell types its own first command, then we are in the game */
            const typeShell = function () {
                if (osSkipped) return;
                let li = 0;
                const script = cyc() ? OS_SHELL_AGAIN : OS_SHELL_TYPE;
                const nextLine = function () {
                    if (osSkipped) return;
                    if (li >= script.length) {
                        osLater(function () { if (!osSkipped) gotoStage("desk"); }, 900);
                        return;
                    }
                    const item = script[li++];
                    const span = document.createElement("span");
                    span.className = "ol " + (item.cls || "");
                    elOsWinBody.appendChild(span);
                    if (!item.type) {
                        span.textContent = item.txt;
                        elOsWinBody.scrollTop = elOsWinBody.scrollHeight;
                        osLater(nextLine, item.txt ? 460 : 160);
                        return;
                    }
                    let c = 0;
                    const typeTick = function () {
                        if (osSkipped) return;
                        span.textContent = item.txt.slice(0, ++c);
                        elOsWinBody.scrollTop = elOsWinBody.scrollHeight;
                        if (c < item.txt.length) osLater(typeTick, 42);
                        else osLater(nextLine, 560);
                    };
                    typeTick();
                };
                nextLine();
            };
        }

        let osSkipped = false;
        function skipOsBoot() {
            osSkipped = true;
            osClear();
            gotoStage("desk");
        }
        function stopOsBoot() { osSkipped = true; osClear(); }

        /* ------------------------------------------------------------ */
        /*  RENDERING                                                   */
        /* ------------------------------------------------------------ */
        /* ------------------------------------------------------------ */
        /*  JURY / EVENT FAN-OUT                                        */
        /* ------------------------------------------------------------ */
        function emitJury(type, extra) {
            try {
                const detail = Object.assign({
                    type:       type,
                    stage:      state.stage,
                    diff:       state.diff,
                    corruption: VoidOS.world.corruption,
                    repaired:   Object.keys(VoidOS.world.repaired || {}).length,
                    totalTasks: state.tasks.length
                }, extra || {});
                window.dispatchEvent(new CustomEvent("dg:event", { detail: detail }));
            } catch (e) { /* ignore */ }
        }
        function logEvent(cls, text) {
            emitJury("log", { cls: cls, text: text });
        }

        /* ------------------------------------------------------------ */
        /*  HORROR PRIMITIVES                                           */
        /*  Kept from the old demo, but nothing scripts them any more —  */
        /*  they fire off the anomaly count, which the player raises     */
        /*  themselves by breaking things.                               */
        /* ------------------------------------------------------------ */
        function shake(hard) {
            if (!elRoot) return;
            elRoot.classList.remove("shake", "shake-hard");
            void elRoot.offsetWidth; // force reflow → restart animation
            elRoot.classList.add(hard ? "shake-hard" : "shake");
            setTimeout(function () { elRoot.classList.remove("shake", "shake-hard"); }, 800);
        }
        function spawnGhost() {
            const host = elDesk && elDesk.classList.contains("on") ? elDesk : elRoot;
            if (!host) return;
            const g = document.createElement("pre");
            g.className = "dg-ghost";
            g.textContent = GHOSTS[Math.floor(Math.random() * GHOSTS.length)];
            g.style.left = (8 + Math.random() * 60) + "%";
            g.style.top  = (10 + Math.random() * 55) + "%";
            g.style.fontSize = (10 + Math.random() * 6).toFixed(0) + "px";
            host.appendChild(g);
            setTimeout(function () { g.remove(); }, 1500);
        }

        /* ============================================================
           WINDOW MANAGER  —  the graphical half of VoidOS
           ------------------------------------------------------------
           Everything the shell can do, the mouse can do too. A juror who
           has never opened a terminal can light a pylon from the Система
           window; a programmer can type `svc start lamp1`. Both go
           through the same VoidOS calls, so the room answers identically.

           Windows drag by their title bar, stretch by any side or corner,
           fill the desk on □ or a double click on the bar, raise on click,
           close on ✕ or Escape; each app keeps the size it was given for as
           long as the page is open. On a phone they tile full-screen instead — dragging a
           400 px window around a 375 px screen helps nobody.
           ============================================================ */
        const WM = (function () {
            const open = {};           // app id -> { el, body }
            let zTop = 10;
            let layer = null;
            /* the apps that are mostly text have the reader's A− / A+ */
            const READING = /^(terminal|editor|logs|files|journal|system|alice)$/;

            function isPhone() {
                try { return window.matchMedia("(max-width: 820px)").matches; }
                catch (e) { return false; }
            }

            function raise(id) {
                const w = open[id];
                if (!w) return;
                w.el.style.zIndex = String(++zTop);
                Object.keys(open).forEach(function (k) {
                    open[k].el.classList.toggle("focused", k === id);
                });
                syncDock();
            }

            function close(id) {
                const w = open[id];
                if (!w) return false;
                w.el.remove();
                delete open[id];
                syncDock();
                return true;
            }

            /* Escape closes the top-most window; returns false when there is
               nothing left, so the caller knows to stand up instead. */
            function closeTop() {
                let best = null, bz = -1;
                Object.keys(open).forEach(function (k) {
                    const z = parseInt(open[k].el.style.zIndex || "0", 10);
                    if (z > bz) { bz = z; best = k; }
                });
                if (!best || best === "terminal") return false;       // the shell itself: Escape stands him up
                close(best);
                return true;
            }

            function syncDock() {
                if (!elDock) return;
                elDock.querySelectorAll("[data-app]").forEach(function (b) {
                    b.classList.toggle("active", !!open[b.getAttribute("data-app")]);
                });
            }

            /* A pointer moves in window pixels, a style is written in the
               interface's own (CSS zoom, 11b-ui-scale.js). */
            function scale() { return typeof UIScale !== "undefined" ? UIScale.get() : 1; }
            const MIN_W = 340, MIN_H = 220;
            const kept = {};                    // app id -> { x, y, w, h, max }

            function room() { return { w: layer.offsetWidth, h: layer.offsetHeight }; }
            function place(win, g) {
                const r = room();
                g.w = Math.max(Math.min(MIN_W, r.w), Math.min(r.w, g.w));
                g.h = Math.max(Math.min(MIN_H, r.h), Math.min(r.h, g.h));
                g.x = Math.max(120 - g.w, Math.min(r.w - 120, g.x));   // a strip of the title bar stays reachable
                g.y = Math.max(0, Math.min(r.h - g.h, g.y));           // the bottom never leaves: the line one types in is there
                win.style.width = g.w + "px"; win.style.height = g.h + "px";
                win.style.left = g.x + "px";  win.style.top = g.y + "px";
            }
            function geo(win) { return { x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight }; }
            /* most of the desk, and a cascade so that a second window never
               lands exactly on the first */
            function firstGeo(id) {
                const r = room(), n = Object.keys(open).length;
                const wide = { terminal: 0.72, editor: 0.66, logs: 0.70, files: 0.52, system: 0.50, alice: 0.44, journal: 0.70 }[id] || 0.6;
                const w = Math.min(r.w - 24, Math.max(520, Math.min(1180, r.w * wide)));
                const h = Math.min(r.h - 20, Math.max(360, r.h * (id === "alice" ? 0.5 : 0.82)));
                const slack = { x: Math.max(0, r.w - w - 24), y: Math.max(0, r.h - h - 12) };
                return { x: 12 + (n * 46) % (slack.x + 1), y: 10 + (n * 34) % (slack.y + 1), w: w, h: h };
            }
            function setMax(id, on) {
                const w = open[id];
                if (!w || isPhone()) return;
                const win = w.el, was = win.classList.contains("max");
                if (on === was) return;
                if (on) {
                    w.back = geo(win);
                    win.classList.add("max");
                    const r = room();
                    win.style.left = "0px"; win.style.top = "0px";
                    win.style.width = r.w + "px"; win.style.height = r.h + "px";
                } else {
                    win.classList.remove("max");
                    place(win, w.back || firstGeo(id));
                }
                const b = win.querySelector(".win-max");
                if (b) { b.title = tx(on ? "demo.win.restore" : "demo.win.max"); b.setAttribute("aria-label", b.title); }
            }

            /* one pointer, one job: move the window, or pull a side or corner
               (dir: some of "nsew"; "" = move) */
            function hold(id, handle, dir) {
                let on = null;
                handle.addEventListener("pointerdown", function (e) {
                    const w = open[id];
                    if (!w || isPhone() || e.button || e.target.closest("button")) return;
                    if (w.el.classList.contains("max")) return;
                    on = { px: e.clientX, py: e.clientY, g: geo(w.el), k: 1 / scale() };
                    handle.setPointerCapture(e.pointerId);
                    w.el.classList.add("dragging", "settled");
                    e.preventDefault();
                    raise(id);
                });
                handle.addEventListener("pointermove", function (e) {
                    if (!on || !open[id]) return;
                    const dx = (e.clientX - on.px) * on.k, dy = (e.clientY - on.py) * on.k, r = room();
                    const g = Object.assign({}, on.g);
                    if (!dir) { g.x += dx; g.y += dy; }
                    if (dir.indexOf("e") >= 0) g.w = Math.min(r.w - g.x, g.w + dx);
                    if (dir.indexOf("s") >= 0) g.h = Math.min(r.h - g.y, g.h + dy);
                    if (dir.indexOf("w") >= 0) { const d = Math.max(-g.x, Math.min(g.w - MIN_W, dx)); g.x += d; g.w -= d; }
                    if (dir.indexOf("n") >= 0) { const d = Math.max(-g.y, Math.min(g.h - MIN_H, dy)); g.y += d; g.h -= d; }
                    place(open[id].el, g);
                });
                const end = function (e) {
                    if (!on) return;
                    on = null;
                    if (open[id]) { open[id].el.classList.remove("dragging"); kept[id] = geo(open[id].el); }
                    try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
                };
                handle.addEventListener("pointerup", end);
                handle.addEventListener("pointercancel", end);
            }
            /* the browser window or the interface scale changed under them */
            function refit() {
                if (!layer || isPhone()) return;
                const r = room();
                if (!r.w || !r.h) return;
                Object.keys(open).forEach(function (id) {
                    const win = open[id].el;
                    if (win.classList.contains("max")) { win.style.width = r.w + "px"; win.style.height = r.h + "px"; }
                    else {
                        const g = geo(win);                 // whole on the screen again, not just its title bar
                        g.x = Math.max(0, Math.min(g.x, r.w - Math.min(g.w, r.w)));
                        g.y = Math.max(0, Math.min(g.y, r.h - Math.min(g.h, r.h)));
                        place(win, g);
                    }
                });
            }
            window.addEventListener("resize", function () { setTimeout(refit, 0); });

            function spawn(id, title, cls) {
                layer = layer || document.getElementById("dgWinLayer");
                if (!layer) return null;
                if (open[id]) { raise(id); return open[id]; }

                const win = document.createElement("div");
                win.className = "os-window " + (cls || "");
                win.setAttribute("data-app", id);
                win.addEventListener("animationend", function (e) { if (e.target === win) win.classList.add("settled"); });

                const bar = document.createElement("div");
                bar.className = "os-win-bar";
                bar.innerHTML = '<span class="os-win-title"></span>'
                              + (READING.test(id) ? '<span class="ui-code" role="group"><button type="button" data-ui-code="-1">A−</button>'
                                                  + '<b data-ui-code="now"></b><button type="button" data-ui-code="1">A+</button></span>' : "")
                              + '<button type="button" class="win-max"></button><button type="button" class="win-close">✕</button>';
                bar.querySelector(".os-win-title").textContent = title;
                const size = bar.querySelector(".ui-code");
                if (size) {
                    size.setAttribute("aria-label", tx("ui.code"));
                    size.querySelector("b").textContent = typeof UIScale !== "undefined" ? UIScale.code() : "";
                    size.firstChild.title = tx("ui.code.less"); size.lastChild.title = tx("ui.code.more");
                }
                const mx = bar.querySelector(".win-max"), x = bar.querySelector(".win-close");
                mx.title = tx("demo.win.max"); mx.setAttribute("aria-label", mx.title);
                x.title = tx("demo.win.close"); x.setAttribute("aria-label", x.title);
                mx.addEventListener("click", function () { setMax(id, !win.classList.contains("max")); });
                x.addEventListener("click", function () { close(id); });
                bar.addEventListener("dblclick", function (e) { if (!e.target.closest("button")) setMax(id, !win.classList.contains("max")); });

                const body = document.createElement("div");
                body.className = "os-win-body";

                win.appendChild(bar);
                win.appendChild(body);
                layer.appendChild(win);

                hold(id, bar, "");
                ["n", "s", "e", "w", "nw", "ne", "sw", "se"].forEach(function (dir) {
                    const h = document.createElement("i");
                    h.className = "rz " + dir;
                    h.setAttribute("aria-hidden", "true");
                    win.appendChild(h);
                    hold(id, h, dir);
                });
                if (!isPhone()) place(win, kept[id] ? Object.assign({}, kept[id]) : firstGeo(id));
                win.addEventListener("pointerdown", function () { raise(id); });

                open[id] = { el: win, body: body };
                raise(id);
                try { Audio.playOpen(); } catch (e) {}
                return open[id];
            }

            function closeAll() {
                Object.keys(open).forEach(close);
                zTop = 10;
            }
            function get(id) { return open[id]; }

            return { spawn: spawn, close: close, closeTop: closeTop,
                     closeAll: closeAll, raise: raise, get: get, syncDock: syncDock,
                     maximize: setMax, refit: refit };
        })();

        /* ---------- apps ------------------------------------------- */
        function appTitle(id) { return tx("demo.app." + id); }

        function launchApp(id) {
            emitJury("app", { id: id });
            if (id === "terminal") return openTerminalApp();
            if (id === "files")    return openFilesApp();
            if (id === "editor")   return WM.get("editor") ? WM.raise("editor") : openEditorApp(null);   // what is open in it stays
            if (id === "system")   return openSystemApp();
            if (id === "logs")     return openLogsApp();
            if (id === "alice")    return openAliceApp();
        }

        /* --- Terminal ------------------------------------------------ */
        function openTerminalApp() {
            const w = WM.spawn("terminal", appTitle("terminal"), "app-terminal");
            if (!w) return;
            if (w.body.dataset.built) { if (elTermIn) elTermIn.focus(); return; }
            w.body.dataset.built = "1";
            w.body.innerHTML =
                '<div class="desk-out" id="dgTermOut" aria-live="polite"></div>' +
                '<div class="desk-lesson" id="dgTermLesson"></div>' +
                '<form class="desk-in" id="dgTermForm" autocomplete="off" onsubmit="return false;">' +
                '<span class="ps" id="dgTermPs">operator@void-safe:~$</span>' +
                '<input class="desk-input" id="dgTermIn" type="text" autocomplete="off" ' +
                'autocapitalize="off" spellcheck="false" maxlength="120"></form>';
            elTermOut  = document.getElementById("dgTermOut");
            elTermIn   = document.getElementById("dgTermIn");
            elTermForm = document.getElementById("dgTermForm");
            elTermPs   = document.getElementById("dgTermPs");
            elTermIn.placeholder = tx("demo.desk.placeholder");
            elTermForm.addEventListener("submit", deskSubmit);
            elTermIn.addEventListener("keydown", onDeskKey);
            document.getElementById("dgTermLesson").addEventListener("click", onLessonClick);
            /* a phone on its side has no room for the page and the output at once */
            try { if (window.matchMedia("(max-height: 480px)").matches && !Object.keys(VoidOS.world.typed || {}).length) VoidOS.world.termFold = true; } catch (e) {}
            renderLesson();
            /* The shell speaks Latin only. A Russian keyboard left on RU types
               "ды" for "ls" and the player sees "command not found" with no
               idea why — so the moment a Cyrillic letter lands in the prompt,
               a tag next to it says which key to press. */
            const lay = document.createElement("span");
            lay.className = "desk-layout";
            lay.textContent = tx("demo.desk.layoutRu");
            elTermForm.appendChild(lay);
            elTermIn.addEventListener("input", function () {
                lay.classList.toggle("on", /[А-Яа-яЁё]/.test(elTermIn.value) && !/^\s*unlock\s/i.test(elTermIn.value));      // a password may be Russian
            });
            updateDeskPrompt();
            deskPrint("sys", [tx("demo.desk.term.hello")]);
                        const bootHint = {
                ru: [
                    "[ recovery ] записка на диске:  cat readme.txt   | файлы:  ls   | команды:  help",
                    "[ crystal-ui ] то же самое мышью: значки «Файлы», «Система», «Системные логи» слева"
                ],
                en: [
                    "[ recovery ] summary on disk:  cat readme.txt   | files:  ls   | commands:  help",
                    "[ crystal-ui ] the same with the mouse: the icons Files, System, System logs on the left"
                ],
                tj: [
                    "[ recovery ] маълумотнома дар диск:  cat readme.txt   | файлҳо:  ls   | фармонҳо:  help",
                    "[ crystal-ui ] ҳамин бо муш: нишонаҳои «Файлҳо», «Система», «Логҳои система» дар чап"
                ],
                tj_col: [
                    "[ recovery ] маълумотнома дар диск:  cat readme.txt   | файлҳо:  ls   | фармонҳо:  help",
                    "[ crystal-ui ] тугмаҳои «Файлҳо», «Система» ва «Журналҳо» бо мушак ҳам кушода мешаванд"
                ]
            }[curLoc()] || [
                "[ recovery ] summary on disk:  cat readme.txt   | files:  ls   | commands:  help",
                "[ crystal-ui ] the same with the mouse: the icons Files, System, System logs on the left"
            ];
            deskPrint("warn", [bootHint[0]]);
            deskPrint("sys",  [bootHint[1]]);
            if (cyc() && !Object.keys(VoidOS.world.repaired).length) deskPrint("ai", ["", "// " + tx("c42.trace")]);      // what the bus said while the screen came up
            const skip = typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus();
            if (!skip) setTimeout(function () { elTermIn.focus(); }, 120);
        }

        /* --- Files :: browse the volume, open what you find ---------- */
        let filesCwd = "/home/operator";
        /* The strip between the output and the prompt: one command at a time,
           from his notebook (05b-assist.js, LESSONS). The learned ones stay as
           tabs; a click writes the command into the prompt, Enter is his. */
        let lessonDrawn = "";
        function renderLesson() {
            const el = document.getElementById("dgTermLesson"), w = VoidOS.world;
            if (!el || !w) return;
            const les = Assist.lessons(w, VoidOS.cwd()), page = les.page;
            const open = !w.termFold && (!!page || !w.termDone);
            const key = [open, page && page.put, les.known.length, w.termFold, w.termDone, curLoc()].join("|");
            if (lessonDrawn === key && el.firstChild) return;
            lessonDrawn = key;
            el.innerHTML = "";
            el.classList.toggle("open", open);
            const head = jrEl("div", "ls-head");
            head.appendChild(jrEl("b", "", tx("demo.term.head")));
            const tabs = jrEl("span", "ls-tabs");
            les.known.forEach(function (l) {
                const b = jrEl("button", "", l.put.replace(/^(\w+).*/, l.id === "path" ? l.put : "$1"));
                b.type = "button";
                b.title = tx(l.text).replace(/<[^>]+>/g, "");
                b.dataset.put = l.put;
                tabs.appendChild(b);
            });
            if (page && !open) {                              // folded: the page he is on, so that he knows there is one
                const b = jrEl("button", "new", page.put.trim().split(" ")[0]);
                b.type = "button"; b.dataset.fold = "0";
                tabs.appendChild(b);
            }
            head.appendChild(tabs);
            if (page || !w.termDone || w.termFold) {
                const f = jrEl("button", "ls-fold", tx(open ? "demo.term.hide" : "demo.term.show"));
                f.type = "button"; f.dataset.fold = open ? "1" : "0";
                f.setAttribute("aria-expanded", open ? "true" : "false");
                head.appendChild(f);
            }
            el.appendChild(head);
            if (!open) return;
            const body = jrEl("div", "ls-page"), p = jrEl("p");
            p.innerHTML = tx(page ? page.text : "demo.term.done");
            body.appendChild(p);
            if (page) {
                const b = jrEl("button", "ls-put");
                b.type = "button"; b.dataset.put = page.put;
                b.appendChild(jrEl("code", "", page.put));
                b.appendChild(jrEl("span", "", tx("demo.term.put")));
                body.appendChild(b);
                body.appendChild(jrEl("small", "", tx("demo.term.enter")));
            }
            el.appendChild(body);
            if (elTermOut) elTermOut.scrollTop = elTermOut.scrollHeight;
        }
        function onLessonClick(e) {
            const b = e.target.closest("button");
            if (!b || !elTermIn) return;
            if (b.dataset.fold) { VoidOS.world.termFold = b.dataset.fold === "1"; renderLesson(); saveSoon(); }
            if (b.dataset.put) { elTermIn.value = b.dataset.put; hintActivity(); }
            elTermIn.focus({ preventScroll: true });
        }

        let filesSay = "";              // why the script did not start; the list is redrawn under it
        function openFilesApp(path) {
            const w = WM.spawn("files", appTitle("files"), "app-files");
            if (!w) return;
            filesSay = "";
            if (path) filesCwd = path;
            renderFiles(w.body);
        }
        let filesAll = false;                 // CYCLE 42: the hidden sectors are shown as well
        function renderFiles(body) {
            const listing = VoidOS.list(filesCwd, filesAll && !!cyc());
            body.innerHTML = "";

            const bar = document.createElement("div");
            bar.className = "fm-bar";
            const up = document.createElement("button");
            up.type = "button"; up.className = "fm-up"; up.textContent = "↑ " + tx("demo.app.files.up");
            up.disabled = filesCwd === "/";
            up.addEventListener("click", function () {
                filesCwd = filesCwd.replace(/\/[^/]+$/, "") || "/";
                filesSay = "";
                renderFiles(body);
            });
            const crumb = document.createElement("span");
            crumb.className = "fm-path";
            crumb.textContent = filesCwd;
            bar.appendChild(up); bar.appendChild(crumb);
            if (cyc()) {
                const all = jrEl("button", "fm-all" + (filesAll ? " on" : ""), tx(filesAll ? "demo.c42.hiddenOff" : "demo.c42.hidden"));
                all.type = "button";
                all.setAttribute("aria-pressed", filesAll ? "true" : "false");
                all.addEventListener("click", function () { filesAll = !filesAll; playerActed(); emitJury("hidden_shown", { on: filesAll }); renderFiles(body); });
                bar.appendChild(all);
            }
            body.appendChild(bar);

            const say = document.createElement("p");
            say.className = "fm-say";
            say.setAttribute("aria-live", "polite");
            say.textContent = filesSay;
            const list = document.createElement("ul");
            list.className = "fm-list";
            (listing || []).forEach(function (row) {
                const li = document.createElement("li");
                li.className = "fm-row " + row.kind + (row.broken ? " broken" : "") + (row.locked ? " locked" : "") + (row.hidden ? " hid" : "");
                li.innerHTML = '<span class="ic">' + (row.kind === "dir" ? "▸" : (row.kind === "dev" ? "◈" : (row.locked ? "■" : "▤"))) + '</span>'
                             + '<span class="nm"></span>'
                             + '<span class="mt">' + (row.broken && !row.locked ? "CORRUPT" : row.meta) + '</span>';
                li.querySelector(".nm").textContent = row.name;
                if (row.runnable) {                         // started from the list as well, without opening it
                    li.classList.add("script");
                    const go = runBtn(row.path, function (text) { filesSay = text; renderFiles(body); });
                    go.classList.add("fm-run");
                    li.insertBefore(go, li.querySelector(".mt"));
                }
                li.addEventListener("click", function () {
                    if (row.kind === "dir") {
                        filesCwd = row.path;
                        filesSay = "";
                        renderFiles(body);
                    } else if (row.taskId && !row.locked) {
                        osDo("edit " + row.path);
                    } else {
                        openEditorApp(row.path);
                    }
                });
                list.appendChild(li);
            });
            if (!listing || !listing.length) {
                const li = document.createElement("li");
                li.className = "fm-empty";
                li.textContent = "(empty)";
                list.appendChild(li);
            }
            body.appendChild(list);
            body.appendChild(say);
        }

        /* A script started by the mouse, from the list of files or from its own
           text: the same as `run <path>`, and the terminal shows it that way.
           say(text): where a refusal is told */
        function runBtn(path, say, named) {
            const b = document.createElement("button");
            b.type = "button"; b.className = "os-run" + (named ? " named" : "");
            b.textContent = named ? tx("demo.app.recover.run").replace("{f}", path.split("/").pop()) : "▶ " + tx("demo.app.editor.run");
            b.addEventListener("click", function (e) {
                e.stopPropagation();
                if (state.beats > 0) return;                // the camera is in the room
                deskEcho("run " + path);
                const res = osDo("run " + path);
                deskPrint(res.cls, res.lines);
                if (res.cls === "bad" || res.cls === "sys") { say(res.lines[res.lines.length - 1].replace(/^\/\/ /, "")); return; }
                /* it talks in the terminal: that window comes forward */
                WM.close("editor"); WM.close("files");
                openTerminalApp();
            });
            return b;
        }

        /* ---- what follows # in a config ----------------------------------
           A note for whoever reads the file, dimmed so that the values stand
           out. The textarea keeps its own text, unseen; the same text lies
           under it in two colours. */
        function commentLayer(ta) {
            const box = jrEl("div", "np-layer"), back = jrEl("pre", "np-back");
            back.setAttribute("aria-hidden", "true");
            const paint = function () {
                back.innerHTML = ta.value.split("\n").map(function (line) {
                    const c = commentAt(line);
                    return esc(line.slice(0, c)) + (c < line.length ? '<span class="cm">' + esc(line.slice(c)) + "</span>" : "");
                }).join("\n") + "\n";
                back.scrollTop = ta.scrollTop;
            };
            ta.addEventListener("input", paint);
            ta.addEventListener("scroll", function () { back.scrollTop = ta.scrollTop; });
            box.appendChild(back); box.appendChild(ta);
            paint();
            /* the rows must break in the same places */
            if (typeof ResizeObserver === "function") new ResizeObserver(function () { back.style.width = ta.clientWidth + "px"; }).observe(ta);
            return box;
        }
        /* …and on easy it cannot be edited: the number in an explanation looks
           just like the number to change. on(): is it locked now; say(): why
           nothing happened. A click into it puts the caret after the value. */
        function commentGuard(ta, on, say) {
            /* the row at p: { from, to, hash (−1: none), whole: nothing before the # } */
            const row = function (p) {
                const v = ta.value, from = v.lastIndexOf("\n", p - 1) + 1, nl = v.indexOf("\n", p), to = nl < 0 ? v.length : nl;
                const line = v.slice(from, to), c = commentAt(line);
                return { from: from, to: to, hash: c < line.length ? from + c : -1, whole: c < line.length && !line.slice(0, c).trim(), line: line, c: c };
            };
            const inside = function (p) { const r = row(p); return r.hash >= 0 && (p > r.hash || r.whole); };
            const touches = function (a, b) {
                for (let p = a; p < b;) {
                    const r = row(p);
                    if (r.hash >= 0 && b > r.hash && a < Math.max(r.to, r.hash + 1)) return true;
                    if (b > r.to && ta.value[r.to] === "\n" && a <= r.to && r.hash >= 0) return true;
                    p = r.to + 1;
                }
                return false;
            };
            ta.addEventListener("beforeinput", function (e) {
                const t = e.inputType || "", a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
                if (!on() || /^history/.test(t)) return;
                let bad;
                if (a !== b) bad = touches(a, b);
                else if (/^delete/.test(t)) {
                    if (/Forward/.test(t)) {
                        const r = row(a);
                        bad = inside(a) || (r.hash >= 0 && (/Line/.test(t) || !v.slice(a, r.hash).trim() && (/Word/.test(t) || r.hash === a))) || (a === r.to && a < v.length && row(a + 1).whole);
                    } else {
                        const r = row(a);
                        bad = (a > r.from ? inside(a) && !(r.whole && a <= r.hash) : a > 0 && (row(a - 1).hash >= 0 || r.whole));
                    }
                } else bad = inside(a) && !(/LineBreak|Paragraph/.test(t) && (a === row(a).to || a === row(a).from));
                if (bad) { e.preventDefault(); say(); }
            });
            ta.addEventListener("mouseup", function () {
                if (!on() || ta.selectionStart !== ta.selectionEnd) return;
                const r = row(ta.selectionStart);
                if (r.hash < 0 || r.whole || ta.selectionStart <= r.hash) return;
                const p = r.from + r.line.slice(0, r.c).replace(/\s+$/, "").length;
                ta.setSelectionRange(p, p);
            });
        }

        /* --- Notepad :: read, and write where the volume allows ------ */
        function openEditorApp(path) {
            const w = WM.spawn("editor", appTitle("editor"), "app-editor");
            if (!w) return;
            if (path) playerActed();
            let file = path ? VoidOS.openFile(path) : null;
            if (file && file.locked) { renderLock(w.body, file.path); refreshDeskPanels(); return; }
            /* a region the story has not reached stays shut here too */
            if (file && file.taskId && !VoidOS.taskUnlocked(file.taskId)) file = null;
            w.body.innerHTML = "";
            if (file) fileOpened(file.path);
            if (file) { refreshDeskPanels(); syncQuestGuide(); }

            const head = document.createElement("div");
            head.className = "np-bar";
            head.innerHTML = '<span class="np-path"></span>';
            head.querySelector(".np-path").textContent = path || tx("demo.app.editor.empty");
            const aloud = file && aloudBtn(file.path, file.body);
            if (aloud) head.appendChild(aloud);
            const launch = file && file.runnable && runBtn(file.path, function (text) { status.textContent = text; status.classList.add("no"); }, state.diff === "easy");
            if (launch && state.diff !== "easy") head.appendChild(launch);
            w.body.appendChild(head);

            const ta = document.createElement("textarea");
            ta.className = "np-area";
            ta.spellcheck = false;
            ta.value = file ? file.body : "";
            ta.readOnly = !file || file.readonly;
            const conf = !!file && /\.(conf|cfg)$/.test(file.path);
            w.body.appendChild(conf ? commentLayer(ta) : ta);
            if (conf && !ta.readOnly) commentGuard(ta, function () { return state.diff === "easy"; },
                                                   function () { status.textContent = tx("demo.app.editor.hash"); status.classList.add("no"); });
            if (launch && state.diff === "easy") {               // the whole width under the text: nobody has to look for how a script is started
                const row = jrEl("div", "np-launch");
                row.appendChild(launch);
                w.body.appendChild(row);
            }

            const foot = document.createElement("div");
            foot.className = "np-foot";
            const status = document.createElement("span");
            status.className = "np-status";
            status.textContent = !file ? tx("demo.app.editor.pick")
                               : (file.readonly ? tx("demo.app.editor.ro") : tx("demo.app.editor.rw"));
            foot.appendChild(status);
            if (file && !file.readonly) {
                const save = document.createElement("button");
                save.type = "button"; save.className = "np-save";
                save.textContent = tx("demo.app.editor.save");
                save.addEventListener("click", function () {
                    const res = VoidOS.writeFile(path, ta.value);
                    status.textContent = res;
                    status.classList.remove("no");
                    refreshDeskPanels();
                });
                foot.appendChild(save);
            }
            w.body.appendChild(foot);
        }

        /* /etc/shadow_core.* asks for a word (05e-secret.js). The word opens it
           as a repair like the others. */
        function renderLock(body, path) {
            body.innerHTML = "";
            const box = document.createElement("form");
            box.className = "np-lock";
            box.innerHTML = '<b></b><code></code><p></p><dl></dl><span class="row"><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24"><button type="submit"></button></span><span class="under"><button type="button" class="notes"></button><i aria-live="polite"></i></span>';
            box.querySelector("b").textContent = tx("demo.secret.title");
            box.querySelector("code").textContent = path;
            box.querySelector("p").textContent = tx("demo.secret.lead");
            const inp = box.querySelector("input"), say = box.querySelector("i");
            inp.placeholder = tx("demo.secret.input");
            inp.setAttribute("aria-label", tx("demo.secret.input"));
            box.querySelector("button").textContent = tx("demo.secret.go");
            /* what he has brought to it so far; the reading of the word stays his */
            const paint = function () {
                const w = VoidOS.world, dl = box.querySelector("dl");
                const word = !!w.visited["/home/operator/notes/00-old.txt"], key = !!(w.examined || {}).fusebox;
                dl.innerHTML = "";
                dl.appendChild(jrEl("dt", "ttl", tx("demo.secret.have")));
                [["word", word, word && VoidOS.lockWord()], ["shift", key, key && tx("demo.secret.steps").replace("{n}", Secret.shift())]].forEach(function (r) {
                    const dd = jrEl("dd", r[1] ? "have" : "none");
                    dd.appendChild(jrEl("span", "", tx("demo.secret." + r[0])));
                    dd.appendChild(jrEl("b", "", r[1] ? r[2] : tx("demo.secret.none")));
                    dl.appendChild(dd);
                });
                if (word && key) dl.appendChild(jrEl("dd", "abc", tx("demo.case.abc")));
            };
            box.paintClues = paint;
            paint();
            const more = box.querySelector(".notes");
            more.textContent = tx("demo.secret.notes");
            more.addEventListener("click", function () {
                openJournal();
                const c = elJrBody && elJrBody.querySelector(".jr-case");
                /* only the card's own scroll: scrollIntoView would move the whole desk */
                if (c) elJrBody.scrollTop = c.offsetTop - elJrBody.offsetTop;
            });
            box.addEventListener("submit", function (e) {
                e.preventDefault();
                if (!inp.value.trim()) return;
                playerActed();
                if (!VoidOS.unlock(inp.value)) {
                    emitJury("lock_miss", { word: inp.value });
                    say.textContent = tx("demo.secret.no");
                    box.classList.remove("no"); void box.offsetWidth; box.classList.add("no");
                    try { Audio.playGlitch(0.4); } catch (err) {}
                    inp.select();
                    return;
                }
                WM.close("editor");
            });
            body.appendChild(box);
            if (!(typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus())) setTimeout(function () { inp.focus(); }, 60);
        }

        /* --- Система :: the room, as controls -------------------------
           This is the window that makes the pitch land with a non-coder:
           the same services the shell exposes, but as switches, and the
           fog as a slider. Flip one and the void changes behind you. */
        function openSystemApp() {
            const w = WM.spawn("system", appTitle("system"), "app-system");
            if (!w) return;
            renderSystem(w.body);
        }
        function renderSystem(body) {
            const world = VoidOS.world;
            body.innerHTML = "";

            const svcWrap = document.createElement("div");
            svcWrap.className = "sys-block";
            svcWrap.innerHTML = '<span class="ttl">' + tx("demo.desk.services") + "</span>";
            [["lamp0", world.lamps.lamp0], ["lamp1", world.lamps.lamp1], ["lamp2", world.lamps.lamp2]]
                /* lamp2 is behind the partition: not on the list until it is down */
                .filter(function (row) { return !VoidOS.svcHidden(row[0]); })
                .forEach(function (row) {
                    const line = document.createElement("div");
                    line.className = "sys-row";
                    line.innerHTML = '<b>' + row[0] + '</b><i class="' + (row[1] ? "up" : "down") + '">'
                                   + (row[1] ? "UP" : "DOWN") + "</i>";
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.textContent = row[1] ? tx("demo.sys.stop") : tx("demo.sys.start");
                    btn.addEventListener("click", function () {
                        osDo("svc " + (row[1] ? "stop" : "start") + " " + row[0]);
                        renderSystem(body);
                    });
                    line.appendChild(btn);
                    svcWrap.appendChild(line);
                });

            const doorLine = document.createElement("div");
            doorLine.className = "sys-row";
            doorLine.innerHTML = '<b>door0</b><i class="' +
                (world.door === "open" ? "up" : (world.door === "loop" ? "loop" : "down")) + '">' +
                (world.door === "loop" ? "LOOPING" : world.door.toUpperCase()) + "</i>";
            const dbtn = document.createElement("button");
            dbtn.type = "button";
            dbtn.textContent = world.door === "loop" ? tx("demo.sys.halt") : tx("demo.sys.retry");
            dbtn.addEventListener("click", function () {
                osDo("svc " + (world.door === "loop" ? "stop" : "restart") + " door0");
                renderSystem(body);
            });
            doorLine.appendChild(dbtn);
            svcWrap.appendChild(doorLine);
            /* CYCLE 42: the pylons answer the monitor by their system names */
            VoidOS.pylonRows().forEach(function (p) {
                const line = jrEl("div", "sys-row");
                line.appendChild(jrEl("b", "", p.name));
                line.appendChild(jrEl("i", p.state === "up" ? "up" : p.state === "dead" ? "loop" : "down", p.state === "up" ? "UP" : p.state === "dead" ? "NO ANSWER" : "DOWN"));
                svcWrap.appendChild(line);
            });
            body.appendChild(svcWrap);

            const fog = document.createElement("div");
            fog.className = "sys-block";
            fog.innerHTML = '<span class="ttl">' + tx("demo.sys.fog") + "</span>";
            const slider = document.createElement("input");
            slider.type = "range"; slider.min = "5"; slider.max = "140"; slider.step = "1";
            slider.value = String(Math.round(world.fog * 1000));
            slider.className = "sys-slider";
            slider.disabled = true;      // telemetry: shows the density, does not set it
            const val = document.createElement("span");
            val.className = "sys-val";
            val.textContent = world.fog.toFixed(3);
            slider.addEventListener("input", function () {
                const v = (parseInt(slider.value, 10) / 1000);
                val.textContent = v.toFixed(3);
                osDo("set fog.density " + v);
            });
            fog.appendChild(slider);
            fog.appendChild(val);
            body.appendChild(fog);

            const dmg = document.createElement("div");
            dmg.className = "sys-block";
            dmg.innerHTML = '<span class="ttl">' + tx("demo.desk.regions") + "</span>";
            /* one region at a time, in story order (VoidOS.taskUnlocked) */
            const open = (world.tasks || []).filter(function (t) { return VoidOS.taskUnlocked(t.id); });
            open.forEach(function (t) { state.seenTasks[t.id] = true; });
            markSystemFresh();
            open.forEach(function (t) {
                const done = !!world.repaired[t.id];
                const line = document.createElement("div");
                line.className = "sys-row";
                line.innerHTML = '<b>' + (done ? "✓" : "✕") + "</b><i class='" + (done ? "up" : "down") + "'>"
                               + t.file + "</i>";
                if (!done) {
                    const rb = document.createElement("button");
                    rb.type = "button";
                    rb.textContent = tx("demo.sys.repair");
                    rb.addEventListener("click", function () { osDo("edit " + t.file); });
                    line.appendChild(rb);
                }
                dmg.appendChild(line);
            });
            body.appendChild(dmg);

            const an = document.createElement("div");
            an.className = "sys-block anomaly";
            an.innerHTML = '<span class="ttl">' + tx("demo.desk.anomaly") + "</span>"
                         + '<div class="sys-meter"><i style="width:' +
                           Math.min(100, world.corruption / 45 * 100) + '%"></i></div>'
                         + '<span class="sys-val">' + Math.round(world.corruption) + " / 45</span>";
            body.appendChild(an);
        }

        /* An icon in the dock with something behind it that he has not looked at
           yet: it glows, with the same +N in the corner as the notes have. */
        function markIcon(app, n) {
            const btn = elDock && elDock.querySelector('[data-app="' + app + '"]');
            if (!btn) return null;
            let b = btn.querySelector(".os-new");
            if (!b) { b = jrEl("b", "jr-new os-new"); btn.appendChild(b); }
            b.hidden = !n;
            b.textContent = "+" + n;
            btn.classList.toggle("fresh", n > 0);
            if (!n) btn.classList.remove("ping");
            return btn;
        }
        /* System: a region has opened that has not been seen in its window.
           The first one lay broken before he woke: that is not news. */
        function markSystemFresh() {
            const fresh = (VoidOS.world.tasks || []).slice(1).filter(function (t) {
                return VoidOS.taskUnlocked(t.id) && !VoidOS.world.repaired[t.id] && !state.seenTasks[t.id];
            });
            markIcon("system", WM.get("system") ? 0 : fresh.length);
        }
        /* System logs: a file has come that has not been opened, whether the
           window is open or not. Found on foot, it is told when he sits down.
           Lines added to the anomaly log are marked in the list only: they come
           with every mistake and would bury the files the story is in. */
        function markLogsFresh() {
            const n = VoidOS.logsNew().files.length;
            markIcon("logs", n);
            if (n < state.logsTold) state.logsTold = n;
            if (n > state.logsTold) flashLogs();
        }
        /* the flash waits until the dock is in front of him: a repair ends with
           the editor over it, and then the room shows what has changed */
        let logsFlash = 0;
        function flashLogs() {
            clearTimeout(logsFlash);
            if (state.stage !== "desk" || state.ended || !elDock) return;       // sitting down asks again
            if (state.edOpen || state.beats > 0 || CutsceneDirector.on() || pauseOn || journalOn) { logsFlash = setTimeout(flashLogs, 400); return; }
            logsFlash = setTimeout(function () {
                const n = VoidOS.logsNew().files.length, btn = elDock.querySelector('[data-app="logs"]');
                if (state.stage !== "desk" || !btn || n <= state.logsTold) return;
                state.logsTold = n;
                btn.classList.remove("ping"); void btn.offsetWidth; btn.classList.add("ping");
                try { Audio.playClick(); } catch (e) {}
            }, 500);
        }

        /* --- Журналы -------------------------------------------------- */
        function openLogsApp() {
            const w = WM.spawn("logs", appTitle("logs"), "app-logs");
            if (!w) return;
            renderLogs(w.body);
        }
        /* the station's own records, raw: a list of what is in /var/log and the
           one that is open. Opening one here is `cat`: it counts as read. */
        let logsCur = "/var/log/kern.log";
        function openLog(path) {
            const f = VoidOS.openFile(path);
            if (!f) return;
            logsCur = f.path;
            playerActed();
            fileOpened(f.path);
            refreshDeskPanels();
            syncQuestGuide();
        }
        function renderLogs(body) {
            const rows = (VoidOS.list("/var/log") || []).filter(function (r) { return r.kind !== "dir"; });
            const f = rows.some(function (r) { return r.path === logsCur; }) ? VoidOS.readFile(logsCur) : null;
            /* what has come since he last looked: a whole file, or lines in one */
            const fresh = VoidOS.logsNew();
            const chip = function (r) {
                return fresh.files.indexOf(r.path) >= 0 ? tx("demo.journal.new")
                    : r.name === "anomaly.log" && fresh.lines > 0 ? "+" + fresh.lines : "";
            };
            /* the desk refreshes often: what is being read stays where it is */
            const mark = rows.map(function (r) { return r.name + (VoidOS.world.visited[r.path] ? "" : "*") + chip(r); }).join() + "|" + logsCur + "|" + (f ? f.body.length : 0) + curLoc();
            if (body.getAttribute("data-mark") === mark) return;
            body.setAttribute("data-mark", mark);
            body.innerHTML = "";
            const nav = document.createElement("div");
            nav.className = "lg-list";
            nav.innerHTML = '<span class="ttl"></span>';
            nav.firstChild.textContent = tx("demo.logs.lead");
            rows.forEach(function (r) {
                const b = document.createElement("button");
                b.type = "button";
                const what = chip(r);
                b.className = "lg-row" + (r.path === logsCur ? " cur" : "") + (what ? " fresh" : VoidOS.world.visited[r.path] ? "" : " unread");
                b.textContent = r.name;
                if (what) b.appendChild(jrEl("i", "", what));
                b.addEventListener("click", function () { openLog(r.path); });
                nav.appendChild(b);
            });
            const pane = document.createElement("div");
            pane.className = "lg-pane";
            pane.innerHTML = '<span class="ttl"></span><pre></pre>';
            pane.firstChild.textContent = f ? f.path : "/var/log";
            pane.lastChild.textContent = f ? f.body : "";
            const aloud = f && aloudBtn(f.path, f.body);
            if (aloud) pane.insertBefore(aloud, pane.lastChild);
            body.appendChild(nav);
            body.appendChild(pane);
        }

        /* --- ALICE ---------------------------------------------------- */
        function openAliceApp() {
            const w = WM.spawn("alice", appTitle("alice"), "app-alice");
            if (!w) return;
            renderAlice(w.body);
        }
        function renderAlice(body) {
            const alive = VoidOS.world.aliceState === "alive";
            body.innerHTML = "";
            const box = document.createElement("div");
            box.className = "alice-app " + (alive ? "alive" : "dead");
            if (!alive) {
                box.innerHTML = '<p class="err">/dev/core0 — NO CARRIER</p>'
                              + '<p class="sub">' + tx("demo.app.alice.dead") + "</p>";
            } else {
                box.innerHTML = '<p class="ok">/dev/core0 — LINK UP · lucidity 89%</p>'
                              + '<p class="line">' + tx("demo.desk.alice1") + "</p>"
                              + '<p class="line">' + tx("demo.desk.alice2") + "</p>";
            }
            body.appendChild(box);
        }

        /* --- keep every open window honest about the world ----------- */
        function refreshApps() {
            const f = WM.get("files");   if (f) renderFiles(f.body);
            const s = WM.get("system");  if (s) renderSystem(s.body);
            const l = WM.get("logs");    if (l) renderLogs(l.body);
            const a = WM.get("alice");   if (a) renderAlice(a.body);
            const n = elRoot.querySelector(".np-lock");
            if (n && n.paintClues) n.paintClues();
            renderLesson();
        }

        /* ------------------------------------------------------------ */
        /*  THE DESK  —  VoidOS, worked from the chair                  */
        /* ------------------------------------------------------------ */
        let deskHistory = [], deskHistIdx = -1;

        function deskPrint(cls, lines) {
            if (!elTermOut) return;
            [].concat(lines).forEach(function (text) {
                const ln = document.createElement("span");
                ln.className = "tl " + (cls || "out");
                ln.textContent = text;
                elTermOut.appendChild(ln);
            });
            elTermOut.scrollTop = elTermOut.scrollHeight;
            paintMonitor();
        }

        /* ЙЦУКЕН → QWERTY, key by key (the same physical keys) */
        const RU_KEYS = "йцукенгшщзхъфывапролджэячсмитьбю.ЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭЯЧСМИТЬБЮ,ёЁ\"№;:?";
        const EN_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,./QWERTYUIOP{}ASDFGHJKL:\"ZXCVBNM<>?`~@#$^&";
        function ruToLatin(s) {
            return String(s).split("").map(function (c) {
                const i = RU_KEYS.indexOf(c);
                return i < 0 ? c : EN_KEYS.charAt(i);
            }).join("");
        }

        function deskEcho(line) {
            if (!elTermOut) return;
            const ln = document.createElement("span");
            ln.className = "tl echo";
            ln.textContent = VoidOS.cwd().replace("/home/operator", "~") + " $ " + line;
            elTermOut.appendChild(ln);
            elTermOut.scrollTop = elTermOut.scrollHeight;
        }

        function deskSubmit(e) {
            if (e) e.preventDefault();
            if (!elTermIn || state.beats > 0) return;     // the camera is in the room
            hintActivity();
            let raw = elTermIn.value;
            elTermIn.value = "";
            const lay = elTermForm && elTermForm.querySelector(".desk-layout");
            if (lay) lay.classList.remove("on");
            if (!raw.trim()) return;
            /* asked for help the way a person asks for it */
            if (/^\s*(помощь|помоги|справка|команды|хелп|кӯмак|ёрӣ|фармонҳо|\?)\s*$/i.test(raw)) raw = "help";
            /* typed on a RU layout: say what the same keys spell on EN */
            if (/[А-Яа-яЁё]/.test(raw) && !/^\s*unlock\s/i.test(raw)) {
                const latin = ruToLatin(raw);
                if (latin !== raw && /^[ -~]+$/.test(latin)) {
                    deskEcho(raw);
                    deskPrint("warn", [tx("demo.desk.layoutMean") + latin]);
                    elTermIn.value = latin;
                    return;
                }
            }
            deskHistory.push(raw);
            deskHistIdx = deskHistory.length;
            deskEcho(raw);

            const known = !!Assist.lessons(VoidOS.world, VoidOS.cwd()).page;
            const res = osDo(raw);
            emitJury("cmd", { line: raw, ok: res.cls !== "bad", said: res.cls === "bad" && res.lines ? String(res.lines[0] || "") : "" });
            if (res.cls !== "bad") {
                (res.did || [raw]).forEach(function (l) { Assist.note(VoidOS.world, l); });
                if (!known) VoidOS.world.termDone = true;       // the closing words have been read
            }
            renderLesson();
            if (res.signal === "clear") { elTermOut.innerHTML = ""; if (!res.lines.length) { paintMonitor(); return; } }
            if (res.signal === "exit")  { standUp(); return; }
            if (res.signal === "look")  { standUp(); return; }
            if (res.lines && res.lines.length) deskPrint(res.cls, res.lines);
            else paintMonitor();
            const catArg = (res.as || raw).trim().match(/^cat\s+(\S+)\s*$/);     // `less readme.txt` is this as well
            if (catArg && res.cls !== "bad") {
                const path = deskAbsPath(catArg[1]), body = res.lines.join("\n"), aloud = aloudBtn(path, body);
                fileOpened(path);
                if (aloud && elTermOut) { elTermOut.appendChild(aloud); elTermOut.scrollTop = elTermOut.scrollHeight; }
            }
            updateDeskPrompt();
            renderLesson();
            refreshDeskPanels();
            /* the list is longer than the window: read it from its first line */
            const said = elTermOut.querySelectorAll(".tl.echo");
            if (/^\s*help\b/i.test(raw) && said.length) elTermOut.scrollTop = said[said.length - 1].offsetTop - elTermOut.offsetTop;
        }

        function updateDeskPrompt() {
            if (elTermPs) elTermPs.textContent =
                "operator@void-safe:" + VoidOS.cwd().replace("/home/operator", "~") + "$";
        }

        function deskHistoryStep(delta) {
            if (!deskHistory.length) return;
            deskHistIdx = Math.max(0, Math.min(deskHistory.length, deskHistIdx + delta));
            elTermIn.value = deskHistory[deskHistIdx] || "";
        }

        function onDeskKey(e) {
            const ctrl = e.ctrlKey || e.metaKey;
            hintActivity();

            /* Readline bindings, because anyone who has used a shell reaches
               for them without thinking. Ctrl+P especially: unhandled, the
               browser answers it with the print dialog, which is a modal
               window landing on top of a live pitch. */
            if (ctrl && e.key.toLowerCase() === "p") { e.preventDefault(); deskHistoryStep(-1); return; }
            if (ctrl && e.key.toLowerCase() === "n") { e.preventDefault(); deskHistoryStep(+1); return; }

            if (e.key === "ArrowUp")   { e.preventDefault(); deskHistoryStep(-1); return; }
            if (e.key === "ArrowDown") { e.preventDefault(); deskHistoryStep(+1); return; }
            if (e.key === "Tab") {
                e.preventDefault();
                const val = elTermIn.value;
                if (!val.trim() && VoiceQueue.speaking()) { hushLine(); return; }
                const parts = val.split(/\s+/);
                const last = parts[parts.length - 1] || "";
                const opts = parts.length <= 1
                    ? VoidOS.complete(last)
                    : VoidOS.pathComplete(last);
                if (opts.length === 1) {
                    parts[parts.length - 1] = opts[0];
                    elTermIn.value = parts.join(" ") + (parts.length <= 1 ? " " : "");
                } else if (opts.length > 1) {
                    deskPrint("sys", "  " + opts.join("   "));
                }
                return;
            }
            if (e.key === "Escape") {
                /* stopPropagation is load-bearing, not decoration. The
                   prompt has focus during play, so a real Escape bubbles
                   from here up to the document-level handler — which reads
                   `state.stage`, finds it is no longer "desk" because this
                   line just changed it, falls through its last branch and
                   closes the whole demo. The player asked to stand up and
                   got thrown back to the slide deck. Let the event die
                   here. */
                e.preventDefault();
                e.stopPropagation();
                /* a card is up and the prompt has taken the keys back: the card first */
                if (journalOn) { if (!e.repeat) closeJournal(); return; }
                if (!WM.closeTop()) standUp();
                return;
            }

            /* --- line editing, readline-style --- */
            const el = elTermIn;
            const caret = el.selectionStart;
            if (ctrl) {
                const k = e.key.toLowerCase();
                if (k === "l") {                       // clear the screen
                    e.preventDefault();
                    elTermOut.innerHTML = "";
                    paintMonitor();
                    return;
                }
                if (k === "c") {                       // abandon this line
                    if (!el.value) return;             // empty line: let copy work
                    e.preventDefault();
                    deskEcho(el.value + "^C");
                    el.value = "";
                    deskHistIdx = deskHistory.length;
                    return;
                }
                if (k === "a") { e.preventDefault(); el.setSelectionRange(0, 0); return; }
                if (k === "e") { e.preventDefault(); el.setSelectionRange(el.value.length, el.value.length); return; }
                if (k === "u") {                       // kill to start of line
                    e.preventDefault();
                    el.value = el.value.slice(caret);
                    el.setSelectionRange(0, 0);
                    return;
                }
                if (k === "k") {                       // kill to end of line
                    e.preventDefault();
                    el.value = el.value.slice(0, caret);
                    return;
                }
                if (k === "w") {                       // kill the word behind the caret
                    e.preventDefault();
                    const head = el.value.slice(0, caret).replace(/\s*\S+\s*$/, "");
                    const tail = el.value.slice(caret);
                    el.value = head + tail;
                    el.setSelectionRange(head.length, head.length);
                    return;
                }
                if (k === "d") {                       // EOF on an empty line = stand up
                    if (el.value) return;
                    e.preventDefault();
                    standUp();
                    return;
                }
            }
            if (e.key === "Home") { e.preventDefault(); el.setSelectionRange(0, 0); return; }
            if (e.key === "End")  { e.preventDefault(); el.setSelectionRange(el.value.length, el.value.length); return; }
        }

        /* --- live side panels: services + damaged regions --- */
        function refreshDeskPanels() {
            const w = VoidOS.world;
            if (elMeterVolumeVal) {
                const dmg = (state.tasks || []).filter(function (t) { return !w.repaired[t.id]; }).length;
                elMeterVolumeVal.textContent = dmg ? ("degraded · " + dmg) : "clean";
                elMeterVolumeVal.className = dmg ? "bad" : "ok";
            }
            if (elMeterAnomalyVal) {
                elMeterAnomalyVal.textContent = Math.round(w.corruption) + " / 45";
                elMeterAnomalyVal.className = w.corruption > 44 ? "bad"
                                            : (w.corruption > 20 ? "warn" : "ok");
            }
            if (elDeskNudgeText) {
                elDeskNudgeText.textContent = goalText();
                nudgeRun();
                /* this also runs while a run is being set up, before the void;
                   the voice waits for a natural moment (hintOffer) */
                if (state.stage === "desk") hintOffer(deskNudge());
            }
            journalSync();
            if (elDeskClock) {
                const d = new Date();
                elDeskClock.textContent =
                    ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
            }
            refreshApps();
            markSystemFresh();
            markLogsFresh();
        }

        /* easy: the step that is a command has its button in the strip as well.
           Typing it works as before */
        const RECOVER = "/home/operator/recover.sh";
        function nudgeRun() {
            const bar = elDeskNudgeText.parentNode, due = state.diff === "easy" && VoidOS.questId() === "recover";
            const old = bar.querySelector(".os-run");
            if (old && (!due || old.dataset.loc !== curLoc())) old.remove();
            if (!due || bar.querySelector(".os-run")) return;
            const b = runBtn(RECOVER, function (text) { elDeskNudgeText.textContent = text; }, true);
            b.dataset.loc = curLoc();
            bar.appendChild(b);
        }
        /* The same step in his own words, for the voice. What is written on the
           desk is goalText(): where to click, what to open. */
        function deskNudge() {
            const wy = VoidOS.world;
            if (wy && wy.visited && !wy.visited["/home/operator/readme.txt"]
                && !Object.keys(wy.repaired || {}).length && !(wy.lamps && wy.lamps.lamp1)) {
                return tx("demo.desk.nudge.start");
            }
            /* the investigation owns the hint line now — one objective,
               phrased as Neikon thinking, never as a quest marker */
            const obj = VoidOS.questObjective();
            if (obj && obj !== "—") return obj;
            const w = VoidOS.world;
            if (w.aliceState === "alive")            return tx("demo.desk.nudge.done");
            if (VoidOS.allRepaired())                return tx("demo.desk.nudge.recover");
            if (Object.keys(w.repaired).length)      return tx("demo.desk.nudge.more");
            if (w.corruption > 30)                   return tx("demo.desk.nudge.anomaly");
            if (w.visited["/home/operator/readme.txt"]) return tx("demo.desk.nudge.explore");
            return tx("demo.desk.nudge.start");
        }

        /* --- the monitor across the room shows this session --- */
        let monCanvas = null, monCtx = null;
        function ensureMonitor() {
            if (monCanvas) return;
            monCanvas = document.createElement("canvas");
            monCanvas.width = 384; monCanvas.height = 288;
            monCtx = monCanvas.getContext("2d");
            try { VoidScene.setScreen(monCanvas); } catch (e) {}
        }
        function paintMonitor() {
            ensureMonitor();
            if (!monCtx) return;
            const w = VoidOS.world;
            const cor = Math.min(1, w.corruption / 100);
            const now = Date.now();
            monCtx.fillStyle = "#02090c";
            monCtx.fillRect(0, 0, 384, 288);
            monCtx.font = "13px 'Courier New', monospace";
            monCtx.textBaseline = "top";
            if (!state.osBooted) {
                /* switched on, nothing loaded: one dim cursor */
                if (Math.floor(now / 530) % 2) {
                    monCtx.fillStyle = "rgba(90,170,150,0.55)";
                    monCtx.fillRect(10, 12, 9, 15);
                }
                try { VoidScene.refreshScreen(); } catch (e) {}
                return;
            }
            if (now < (state.faultUntil || 0)) {
                const red = Math.floor(now / 140) % 2;
                monCtx.fillStyle = red ? "#5c0d08" : "#5a3a05";
                monCtx.fillRect(0, 0, 384, 288);
                monCtx.fillStyle = red ? "#ff6a50" : "#ffbd4a";
                monCtx.fillText("!! RELAY TRIP — power refused", 56, 134);
                try { VoidScene.refreshScreen(); } catch (e) {}
                return;
            }

            monCtx.fillStyle = cor > 0.45 ? "#ff5a5a" : "#5be7ff";
            monCtx.fillText("operator@void-safe:" + VoidOS.cwd().replace("/home/operator", "~"), 10, 10);
            monCtx.fillStyle = "rgba(120,170,190,0.5)";
            monCtx.fillRect(10, 28, 364, 1);

            monCtx.fillStyle = "#cfe9f2";
            monCtx.fillText("$ " + (w.lastLine || "").slice(0, 40), 10, 40);

            monCtx.fillStyle = cor > 0.45 ? "rgba(255,140,140,0.9)" : "rgba(120,235,165,0.9)";
            (w.lastOut || []).slice(-6).forEach(function (l, i) {
                monCtx.fillText(String(l).slice(0, 42), 10, 64 + i * 18);
            });

            monCtx.fillStyle = cor > 0.45 ? "#ff5a5a" : "#6effb3";
            monCtx.fillText("anomaly " + Math.round(w.corruption) + "/45", 10, 262);
            if (VoidOS.vent() === "back") {                          // the air, while the fans take it away
                const pct = airPercent();
                monCtx.fillStyle = pct < 45 ? "#ff5a5a" : (pct < 75 ? "#ffbd4a" : "#6effb3");
                monCtx.fillText("air " + pct + "%", 300, 262);
            }
            if (coreSpeaking()) {
                monCtx.fillStyle = "#02090c";
                monCtx.fillRect(0, 196, 384, 60);
                monCtx.strokeStyle = "#5be7ff";
                monCtx.lineWidth = 2;
                monCtx.beginPath();
                const ph = now / 90;
                for (let x = 10; x <= 374; x += 4) {
                    const env = Math.sin((x - 10) / 364 * Math.PI);
                    const y = 226 + env * (14 * Math.sin(x * 0.07 + ph) + 8 * Math.sin(x * 0.19 - ph * 1.7));
                    if (x === 10) monCtx.moveTo(x, y); else monCtx.lineTo(x, y);
                }
                monCtx.stroke();
            }
            try { VoidScene.refreshScreen(); } catch (e) {}
        }
        function coreSpeaking() {
            return typeof VoiceQueue !== "undefined" && VoiceQueue.activeWho() === "alice";
        }
        /* repaint only while something on the glass moves, and once after */
        let monMoving = false;
        setInterval(function () {
            if (!window.__demoActive || !voidActive) return;
            const moving = !state.osBooted || Date.now() < (state.faultUntil || 0) || coreSpeaking();
            if (moving || monMoving) paintMonitor();
            monMoving = moving;
        }, 90);

        /* --- sitting down / standing up --- */
        function sitDown() {
            if (state.stage === "desk") return;
            gotoStage("desk");
        }
        let stoodUpAt = 0;
        function standUp() {
            if (state.stage !== "desk" || state.beats > 0 || air.out) return;
            stoodUpAt = Date.now();
            gotoStage("void");
            /* on his feet with the mouse already in hand: no click needed */
            try { VoidScene.stand(); } catch (e) {}
        }

        /* ---- the room reacting, on camera ------------------------------
           The desk and the editor fade (300 ms, .room-beat), VoidScene turns
           the head to the thing (400 ms), the thing happens, the camera and
           the desk come back. With wait:true the scene holds the OLD look of
           the fixture until VoidScene.beatGo(), so call it before the world
           changes. Sounds hang on the beat's phases. */
        let beatTimers = [];
        function playRoomReactionBeat(spec) {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            let over = false;
            const dim = function (on) { if (elRoot) elRoot.classList.toggle("room-beat", on); };
            const finish = function () {
                if (over) return;
                over = true;
                state.beats = Math.max(0, (state.beats || 0) - 1);
                if (!state.beats) {
                    if (spec.stay) standUp();
                    dim(false);
                    if (state.stage === "desk" && elTermIn && !state.edOpen &&
                        !(typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus())) elTermIn.focus();
                    else backToCode();
                }
                if (spec.after) spec.after();
            };
            const sound = function (name, info) { try { if (GA && spec.sound) spec.sound(GA, name, info); } catch (e) {} };
            state.beats = (state.beats || 0) + 1;
            VoiceQueue.purge(["read"], 150);    // file narration does not talk over the room
            const ok = voidActive && VoidScene.roomBeat && VoidScene.roomBeat({
                kind: spec.kind, target: spec.target, fromFog: spec.fromFog, fromH: spec.fromH, wait: spec.wait, stay: spec.stay,
                mode: spec.mode, track: spec.track, good: spec.good, fromSmoke: spec.fromSmoke, fromVent: spec.fromVent,
                steps: spec.steps, fromBound: spec.fromBound, fromSunk: spec.fromSunk, fromSwim: spec.fromSwim, fromLean: spec.fromLean, soft: spec.soft,
                onPhase: function (name, info) {
                    if (name === "out") { dim(true); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
                    sound(name, info);
                },
                onDone: finish
            });
            if (!ok) { finish(); return false; }          // no 3D room: nothing to watch
            /* a stalled render loop must never leave the desk locked */
            beatTimers.push(setTimeout(function () { if (!over) emitJury("stuck", { what: "beat " + spec.kind }); finish(); }, 20000));
            return true;
        }
        function clearBeats() {
            beatTimers.forEach(clearTimeout);
            beatTimers = [];
            state.beats = 0;
            if (elRoot) elRoot.classList.remove("room-beat");
        }

        /* what each repaired region does to the room */
        const TASK_BEATS = {
            "room-lamp":      { kind: "power", target: "lamp1", sound: sootSound },      // easy, medium: LAMP_ALONE
            "room-fog":       { kind: "vent", target: "fans", mode: "clear", sound: ventSound },
            "room-interlock": { kind: "interlock", target: "barrier",
                                sound: function (GA, n) { if (n === "act") GA.thud(); } },
            "room-door":      { kind: "door", target: "door",
                                sound: function (GA, n) { if (n === "halt") GA.groan(); } },
            "room-anchors":   { kind: "anchors", target: "pylon1", mode: "clear", sound: anchorSound },
            "room-sessions":  { kind: "alert", target: "pylon1",
                                sound: function (GA, n) { if (n === "act") GA.arc(); } },
            "room-override":  { kind: "override", target: "door", stay: true,
                                sound: function (GA, n) { if (n === "act") GA.thud(); if (n === "slide") GA.slam(); } },
            /* the one outside the seven: the light warms, the ceiling goes up */
            "room-shadow":    { kind: "shadow", target: [0, 3.0, -16],
                                sound: function (GA, n) { if (n === "act") GA.memoryFlash(); } }
        };

        /* easy, medium: the lamp and nothing else; the fans wait for his code */
        const LAMP_ALONE = { kind: "lamp", target: "lamp1", sound: function (GA, n) { if (n === "key") GA.arc(); } };

        /* ---- the air -------------------------------------------------------
           Hard only. The lamp and the exhaust hang on one line: he lights the
           hall, and the fans start the wrong way round and hit him with soot
           (sootSound). How fast it comes is Vent.AIR (05g-run.js): two minutes,
           and he comes to with his face on the keys, his code untouched. On
           easy and medium the fans stand still, there is only the old fog of
           the coolant.

           It stands still whenever he is not free to do anything about it: in
           the pause menu, over the notes, while the room is on camera, and
           until his own line about the fans has been said. There is no counter
           on screen: the edge of the smoke comes down, the pulse goes up, and
           the monitor gives the air in per cent. */
        const air = { wait: false, from: 0, last: 0, at: 0, out: 0, gen: 0, show: null, mode: "", droning: 0, pulse: 0, pct: -1, css: -1, seen: -1e9, full: 0, saved: 0, dread: 0, breath: 0, word: null };
        function airReset() {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (GA) airQuiet(GA);
            if (GA && (air.out || air.pulse)) { GA.heart(0); if (air.out) GA.muffle(18000, 0.4); }      // left while he was out
            air.gen++;
            air.word = null;
            moor.last = ""; moor.groan = -1;                        // the pylons' own, with the rest of the hall
            Object.assign(air, { wait: true, from: GameClock.now() + 3500, last: GameClock.now() + 20000, at: 0, out: 0, show: null, mode: "", droning: 0, pulse: 0, pct: -1, css: -1, seen: -1e9, full: 0 });
            if (!elRoot) return;
            const f = elRoot.querySelector(".dg-faint");
            if (f) f.className = "dg-faint";
            elRoot.classList.remove("smoky");
            airVeil(0);
        }
        /* the beat with the fans is over and he is talking: the clock starts after it */
        function airStarted() {
            if (airRule().still) return;
            air.wait = true;
            air.from = GameClock.now() + 600;
            air.last = GameClock.now() + 22000;
            deskPrint("bad", ["vent: K3 closed, fans 1-3 up", "vent: flow is IN, expected OUT"]);
            logEvent("bad", "vent :: fans 1-3 running backwards");
        }
        function airHeld(now) {
            if (!air.wait) return false;
            if (now < air.from || (VoiceQueue.busy() && now < air.last)) return true;
            air.wait = false;
            return false;
        }
        const airRule = function () { return Vent.AIR[state.diff] || Vent.AIR.easy; };
        const airPercent = function () { return Math.max(0, Math.round((1 - (VoidOS.world.smoke || 0)) * 100)); };
        /* four times a second, from the ticker of the body's signals */
        function airTick() {
            const w = VoidOS.world, GA = typeof GameAudio !== "undefined" ? GameAudio : null, now = GameClock.now();
            const rule = airRule();
            const here = voidActive && /^(void|desk|osboot)$/.test(state.stage) && !CutsceneDirector.on() && !state.endingPlayed && !state.credits;
            const vent = here ? VoidOS.vent() : "off", dt = air.at ? Math.min(0.6, (now - air.at) / 1000) : 0;
            air.at = now;
            if (air.out) return;                                     // he is out: airFaint has the room
            if (here && state.stage !== "osboot" && !journalOn && !(state.beats > 0) && !document.hidden) { anchorTick(dt, now); wallTick(dt); }
            if (here && state.stage !== "osboot" && !journalOn && !(state.beats > 0) && !document.hidden && (vent !== "back" || !airHeld(now))) {
                const was = w.smoke || 0, next = Vent.drift(was, vent, state.diff, w.faints, dt);
                if (next !== was) {
                    w.smoke = next;
                    try { pushWorldToScene(); } catch (e) {}
                    if (now - air.saved > 8000) { air.saved = now; saveSoon(); }
                }
                if (vent === "back" && rule.faint && next >= 1) {
                    /* not in the middle of a sentence */
                    if (!air.full) air.full = now;
                    if (!VoiceQueue.busy() || now - air.full > 9000) { airFaint(); return; }
                } else air.full = 0;
            }
            airSigns(here ? (state.beats > 0 ? VoidScene.smoke() : w.smoke || 0) : 0, vent, rule, GA, now);
        }
        function airVeil(smoke) {
            const veil = elRoot && elRoot.querySelector(".dg-smoke");
            if (!veil) return;
            if (smoke > 0) veil.style.setProperty("--smoke", smoke.toFixed(4)); else veil.style.removeProperty("--smoke");
        }
        /* everything he knows it by */
        function airSigns(smoke, vent, rule, GA, now) {
            const bad = vent === "back";
            /* every quarter of a second, however little it grew: the sheet glides after
               the number (styles.css, .dg-smoke), and a number that waits makes it stop */
            if (smoke !== air.css) { air.css = smoke; airVeil(smoke); }
            if (smoke > 0.02) air.seen = now;
            elRoot.classList.toggle("smoky", now - air.seen < 1600);       // the last of it is still going up
            elRoot.classList.toggle("mist", !!rule.low);
            const pct = bad || smoke > 0.02 ? airPercent() : -1;
            if (pct !== air.pct) {
                /* Bare Core: the monitor sounds at a half, a quarter and a tenth */
                const past = air.pct < 0 || pct < 0 || !bad || !bareCore() ? -1 : [50, 25, 10].findIndex(function (n) { return air.pct > n && pct <= n; });
                if (past >= 0 && GA) {
                    GA.lowAir(past + 1);
                    const c = document.getElementById("dgDeskAirChip");
                    if (c) { c.classList.remove("low"); void c.offsetWidth; c.classList.add("low"); }
                }
                air.pct = pct;
                const chip = document.getElementById("dgDeskAirChip"), val = document.getElementById("dgMeterAirVal");
                if (chip) chip.hidden = pct < 0;
                if (val) { val.textContent = pct + "%"; val.className = pct < 45 ? "bad" : (pct < 75 ? "warn" : "ok"); }
                paintMonitor();
            }
            if (GA) airWeighs(smoke, bad, GA);
            if (!GA || state.beats > 0) return;                      // a beat has its own sounds (ventSound)
            const drone = bad ? 0.35 + 0.75 * smoke : 0;
            if (Math.abs(drone - air.droning) > 0.03 || (!drone && air.droning)) { air.droning = drone; GA.exhaust(drone); }
            const over = bad ? smoke - rule.heart : -1;
            const pulse = over < 0 ? 0 : Math.round((68 + (bareCore() ? 64 : 24) * over / (rule.top - rule.heart)) / 6) * 6;
            if (pulse !== air.pulse) { air.pulse = pulse; if (bareCore()) GA.heart(pulse, 0.40 + 0.60 * smoke, true, pulseSeen); else GA.heart(pulse, 0.4); }
            /* his own words for it, once: the line has been in the script all along */
            if (bad && smoke > 0.5 && !state.airSaid && state.diff !== "easy" && !VoiceQueue.busy()) {
                state.airSaid = true;
                neikonSay(tx("demo.desk.nudge.anomaly"), true, "neikon", {
                    priority: "inspection", onStart: function () { if (state.stage === "void") showVoidText([tx("demo.desk.nudge.anomaly")]); }
                });
            }
        }
        /* Bare Core: strings under the drone, and his breathing. Both follow the
           smoke that is on screen, so when the fans turn round they let go with it. */
        function airWeighs(smoke, bad, GA) {
            const on = bareCore() && (bad || state.beats > 0) && smoke > 0.02;
            const dread = on ? smoke * (journalOn ? 0.5 : 1) : 0, breath = on && !journalOn ? Math.max(0, (smoke - 0.13) / 0.77) : 0;
            if (Math.abs(dread - air.dread) > 0.012 || (!dread && air.dread)) { air.dread = dread; GA.dread(dread); }
            if (Math.abs(breath - air.breath) > 0.02 || (!breath && air.breath)) { air.breath = breath; GA.breathe(breath); }
        }
        function airQuiet(GA) { air.dread = air.breath = 0; GA.hush(); GA.breathe(0); GA.dread(0); }
        /* hard: no air left. Not the end of the run and not a window over it:
           the picture swims, goes, and comes back over the keyboard. */
        function airFaint() {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null, w = VoidOS.world, me = ++air.gen;
            const mine = function () { return me === air.gen && voidActive && air.out; };
            const lid = elRoot.querySelector(".dg-faint"), onFoot = state.stage === "void";
            air.out = 1;
            air.show = w.smoke;                                       // the hall stays as it was until it is dark
            w.smoke = airRule().start;                                // the save gets the air he wakes up in
            w.faints = (w.faints || 0) + 1;
            emitJury("faint", { n: w.faints, onFoot: onFoot });
            saveNow();
            hintPending = "";
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
            if (lid) lid.className = "dg-faint going";
            if (GA) { GA.breathe(0); air.breath = 0; coughNow(3); GA.muffle(360, 1.2); GA.heart(48); GA.exhaust(0.12); }
            if (onFoot) {
                const p = VoidScene.pose();
                VoidScene.direct({ x: p.x, y: 0.62, z: p.z, yaw: p.yaw + 0.22, pitch: 0.42, roll: 0.55 }, 1.35);
            }
            setTimeout(function () {
                if (!mine()) return;
                if (GA) airQuiet(GA);
                air.show = null;
                try { pushWorldToScene(); } catch (e) {}
                airVeil(w.smoke);
                if (onFoot) {
                    /* he comes to in the chair; getting up, he stands beside it */
                    if (GA) GA.thud();
                    VoidScene.direct({ x: 2.4, z: -5.6, yaw: 0, pitch: 0, roll: 0 }, 0);
                    VoidScene.release();
                    gotoStage("desk");
                }
                deskPrint("bad", ["vent: watchdog, no input from operator", "vent: K3 cycled, fans restarted, flow is IN"]);
                deskPrint("ai", tx(onFoot ? "demo.smoke.faintFoot" : "demo.smoke.faint"));
                logEvent("bad", "operator :: no input, vent cycled by watchdog");
                if (state.edOpen && elEdStatus) { elEdStatus.className = "ed-status"; elEdStatus.textContent = tx("demo.smoke.faint"); }
            }, 1500);
            setTimeout(function () {
                if (!mine()) return;
                if (lid) lid.className = "dg-faint coming";
                if (GA) { GA.gasp(); GA.muffle(18000, 1.6); GA.heart(84); }
                setTimeout(function () { if (mine()) coughNow(2); }, 700);
            }, 3700);
            setTimeout(function () {
                if (!mine()) return;
                if (lid) lid.className = "dg-faint";
                if (GA) { GA.heart(0); }
                Object.assign(air, { out: 0, at: 0, full: 0, droning: 0, pulse: 0, pct: -1, css: -1, mode: "", wait: true, from: GameClock.now() + 2500, last: GameClock.now() + 9000 });
                if (state.edOpen) backToCode(); else if (elTermIn && !(typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus())) elTermIn.focus();
            }, 5700);
        }
        /* the hands go back to the file they were taken from */
        function backToCode() {
            if (!state.edOpen || !elEdArea || elEdArea.hidden) return;
            if (typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus()) return;
            try { elEdArea.focus({ preventScroll: true }); } catch (e) {}
        }
        /* Fog code that ran. The lamp was switched off by hand: the script calls
           for current, and the line closes. */
        function ventCurrent() {
            if (VoidOS.world.lamps.lamp1) return;
            VoidOS.applyEffect({ lamp: "lamp1", on: true });
            deskPrint("sys", "vent: no current on K3, line closed, lamp1 up");
        }
        /* A repair that is not one: the hall shows what the code does to it. The
           same mistake twice running is heard, not watched again. */
        function ventAnswer(room) {
            const w = VoidOS.world, from = w.smoke || 0, GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            ventCurrent();
            if (room.mode === "worse") w.smoke = Vent.worsen(from, state.diff);
            const again = air.mode === room.mode;
            air.mode = room.mode;
            if (again || state.stage !== "desk") {
                if (GA) { if (room.mode === "trip") GA.breaker(); else GA.fanTurn(-1, room.mode === "worse"); }
                try { pushWorldToScene(); } catch (e) {}
                return;
            }
            playRoomReactionBeat({ kind: "vent", target: "fans", mode: room.mode, good: room.good, fromSmoke: from, fromVent: VoidOS.vent(), wait: true, sound: ventSound });
            setTimeout(function () { try { VoidScene.beatGo(); } catch (e) {} }, 850);
        }
        /* Bare Core, the lamp: the light holds, and then the fans go off like a
           door. The soot reaches him, he coughs, and only after that is there
           a voice in the speakers. */
        function sootSound(GA, name, info) {
            if (name === "kick") { GA.slam(); GA.bang(0.7); if (!stillPicture()) VoidScene.jolt(0.5); return; }
            if (name === "soot") {
                const c = coughNow(2);
                setTimeout(airWord, (c ? c.sec * 1000 : 900) + 650);
                return;
            }
            if (name === "thins") { air.droning = 0.42; GA.exhaust(0.42); return; }
            ventSound(GA, name, info);
        }
        /* what was waiting for the end of the cough, once */
        function airWord() {
            const say = air.word;
            air.word = null;
            if (say && voidActive) say();
        }
        function ventSound(GA, name, info) {
            const s = airRule().still ? 0 : 0.35 + 0.75 * (VoidOS.world.smoke || 0);       // the drone they go back to
            if (name === "key") GA.arc();
            if (name === "tick") GA.fanTurn(-1);
            if (name === "fan") {
                GA.fanTurn(info.dir, info.hard);
                if (info.dir < 0) air.droning = info.hard ? 0.8 + 0.25 * info.i : s * (air.droning > s * 0.9 ? 1 : (info.i + 1) / 3);
                else if (info.of) { const last = info.i + 1 >= info.of; air.droning = last ? 0 : air.droning * 0.55; if (last) GA.fans(); }
                GA.exhaust(air.droning);
            }
            if (name === "race")  GA.exhaust(1.5, true);
            if (name === "bang")  { GA.breaker(); GA.exhaust(0); air.droning = 0; }
            if (name === "again") { GA.arc(); if (s) GA.fanTurn(-1); air.droning = s; GA.exhaust(s); }
            if (name === "done")  air.droning = -1;                  // the ticker sets it right
        }

        /* ---- the pylons ----------------------------------------------------
           From the moment they wake (task 6) until all three hold, the hall is
           not itself: Anchors.HALL (05g-run.js) says how, one way for each
           difficulty. Only the hall: nobody pushes the player, turns his head
           or slows him down. Pylon 3 was never switched off (anchor.log), so its
           ring burns and the other two blink. What his list did last stays with
           the room (world.bound, world.sunk): two rings burn, and the third
           pylon stands dark in its hollow until he comes back to the file. */
        const moor = { last: "", groan: -1, saved: 0 };
        const hallRule = function () { return Anchors.HALL[state.diff] || Anchors.HALL.easy; };
        const unmoored = function () { return VoidOS.pylonsAwake() && !(VoidOS.world.repaired || {})["room-anchors"]; };
        /* what the scene has to hold until it is looking */
        function anchorNow() {
            const w = VoidOS.world;
            return { fromBound: w.bound.slice(), fromSunk: w.sunk.slice(), fromSwim: unmoored() ? hallRule().swim || 0 : 0, fromLean: unmoored() ? w.lean || 0 : 0, soft: !!hallRule().soft };
        }
        /* hard: it heels over while he walks and while he thinks */
        function anchorTick(dt, now) {
            const w = VoidOS.world, GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (!unmoored() || !hallRule().sec) { moor.groan = -1; return; }
            const was = w.lean || 0;
            w.lean = Anchors.heel(was, state.diff, dt);
            if (w.lean !== was) {
                try { pushWorldToScene(); } catch (e) {}
                if (now - moor.saved > 8000) { moor.saved = now; saveSoon(); }
            }
            const at = Math.floor(w.lean * 6);
            if (moor.groan < 0) moor.groan = at;
            else if (at > moor.groan && !VoiceQueue.busy()) { moor.groan = at; if (GA) GA.groan(); }
        }
        /* a list that is not a repair: the hall does what it says. The same
           mistake twice running is heard, not watched again. */
        function anchorAnswer(room) {
            const w = VoidOS.world, from = anchorNow(), GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            if (room.bound) {
                w.bound = room.bound.slice();
                w.sunk = room.bound.map(function (b) { return room.mode === "trip" || (room.mode === "part" && !b) ? 1 : 0; });
            }
            w.lean = Anchors.heave(w.lean, state.diff);
            const key = room.mode + ":" + room.steps.join(), again = moor.last === key;
            moor.last = key;
            if (again || state.stage !== "desk") {
                if (GA) { if (room.mode === "trip") { GA.breaker(); GA.bang(0.8); } else if (room.mode === "lost") GA.breaker(); else GA.groan(); }
                try { pushWorldToScene(); } catch (e) {}
                return;
            }
            playRoomReactionBeat(Object.assign({ kind: "anchors", target: "pylon1", mode: room.mode, steps: room.steps, wait: true, sound: anchorSound }, from));
            try { pushWorldToScene(); } catch (e) {}
            setTimeout(function () { try { VoidScene.beatGo(); } catch (e) {} }, 850);
        }
        function anchorSound(GA, name, info) {
            if (name === "ring")  GA.memoryFlash();
            if (name === "seek")  GA.crackle(0.35);                    // a ring closing on nothing
            if (name === "out")   return;                              // the desk fading: every beat has it
            if (name === "let")   GA.breaker();                        // the rings let go
            if (name === "race")  { GA.buzz(); GA.crackle(1.1); }
            if (name === "tear")  { GA.breaker(); GA.bang(1); }
            if (name === "sag")   GA.groan();
            if (name === "level") GA.bang(0.45);
            if (name === "tick")  GA.creak();
        }

        /* --- VoidOS → world, sound, panels --- */

        /* The single seam between the operating system and the renderer.
           Every field the scene is allowed to know has to be listed here;
           leave one out and the room keeps rendering a stale copy of
           itself, which is how the barrier managed to stay invisible while
           the world underneath it was changing correctly. */
        function pushWorldToScene() {
            const w = VoidOS.world;
            VoidScene.setWorld({
                fog: w.fog, corruption: w.corruption, door: w.door,
                pane: w.pane, vent: VoidOS.vent(), smoke: air.show != null ? air.show : w.smoke || 0, mist: !!airRule().low,
                lamps: w.lamps, alice: w.aliceState === "alive",
                glitches: w.glitches, room: w.room, warm: w.warm, bare: Depth.bare(w),
                anchors: !!(w.repaired && w.repaired["room-anchors"]),
                bound: unmoored() ? w.bound : null, sunk: unmoored() ? w.sunk : null, fault: unmoored(), soft: !!hallRule().soft,
                swim: unmoored() ? hallRule().swim || 0 : 0, lean: unmoored() ? w.lean || 0 : 0
            });
        }

        let osWired = false;
        function wireVoidOs() {
            if (osWired) return;
            osWired = true;
            VoidOS.onChange(function (kind, data) {
                const w = VoidOS.world;
                try {
                    pushWorldToScene();
                } catch (e) {}

                if (kind === "world") {
                    // every change to the room gets a sound, because the room
                    // is the only feedback channel the player has out there
                    if (data.what === "lampFail") {
                        /* the ballast catches, buzzes, and the lamp drops again */
                        if (data.id === "lamp1" && state.stage === "desk" && !state.beats) {
                            /* the camera goes up to it: stutter, arcs, breaker */
                            playRoomReactionBeat({ kind: "fail", target: "lamp1", sound: function (GA, n, info) {
                                if (n === "act") GA.buzz();
                                if (n === "key") { if (info.last) GA.breaker(); else GA.arc(); }
                            } });
                        } else if (!state.beats) {
                            try { VoidScene.lampFail(data.id); } catch (e) {}
                            try { GameAudio.buzz(); } catch (e) {}
                        }
                        logEvent("bad", "svc " + data.id + " -> power refused");
                        state.faultUntil = Date.now() + 1600;
                        state.lampFails = state.lampFails || {};
                        if (!state.lampFails[data.id]) {
                            state.lampFails[data.id] = true;
                            setTimeout(function () { neikonReact(data.id === "lamp2" ? "lamp2Fail" : "lampFail"); }, 700);
                        }
                    } else if (data.what === "lamp") {
                        try { data.on ? Audio.playOpen() : Audio.playClose(); } catch (e) {}
                        logEvent(data.on ? "ok" : "warn", "svc " + data.id + " -> " + (data.on ? "up" : "down"));
                    } else if (data.what === "room") {
                        roomMoved(data);
                    } else if (data.what === "barrier" && data.panels === 0 && !state.beats) {
                        try { GameAudio.thud(); } catch (e) {}
                    } else if (data.what === "door") {
                        try { Audio.playTransition(0.5); } catch (e) {}
                        logEvent("warn", "door0 -> " + data.state);
                    } else if (data.what === "alice") {
                        try { Audio.playOpen(); } catch (e) {}
                    } else if (data.what === "memoryAnchor") {
                        logEvent("ok", "core0 :: commit_memory_anchor() :: 0x2A held");
                        emitJury("anchor", {});
                    } else if (data.what === "secretOpen") {
                        /* the word fitted: she would rather it had not */
                        const path = Secret.task(state.diff).file;
                        logEvent("warn", path + " :: unlocked");
                        try { GameAudio.memoryFlash(); } catch (e) {}
                        sayScript("sec.open", { desk: true });
                        setTimeout(function () { if (state.stage === "desk" && !state.edOpen) osDo("edit " + path); }, 700);
                    }
                }
                try { Audio.setAmbientIntensity(w.corruption / 100); } catch (e) {}
                if (kind === "corruption" && data.delta > 0) {
                    try { Audio.playGlitch(0.5 + data.delta / 30); } catch (e) {}
                    if (w.corruption > 30) shake(w.corruption > 60);
                    if (w.corruption > 45 && Math.random() < 0.6) spawnGhost();
                    if (data.reason) logEvent("bad", data.reason);
                    if (w.corruption >= 100) endRun("lose", { reason: "anomaly" });
                }
                if (kind === "glitch") {
                    if (data.kind === "cleared") {
                        logEvent("ok", "geometry :: restored after " + data.cause);
                    } else {
                        try { Audio.playGlitch(1.0); } catch (e) {}
                        shake(true);
                        logEvent("bad", "geometry :: " + data.kind + " (" + data.cause + ")");
                    }
                }
                if (kind === "quest") {
                    syncQuestGuide();
                    markSystemFresh();
                    try { Audio.playOpen(); } catch (e) {}
                    logEvent("ok", "objective :: " + data.next);
                }
                if (kind === "remember") {
                    if (!plateNow) showVoidText([data.line]);        // else the plate itself is being read
                    deskPrint("ai", [data.line]);
                }
                if (kind === "doorOpen") {
                    logEvent("ok", "door0 :: opened by hand");
                    playEnding();
                }
                if (kind === "edit") {
                    const task = taskById(data.taskId);
                    if (task) openEditor(task);
                }
                if (kind === "recover") {
                    runRecovery();
                }
                if (kind === "notepad") openEditorApp(data.path);        // nano, vim: a file that is no repair
                if (state.edDiag) showDiagnostics(false);
                refreshDeskPanels();
                paintMonitor();
                saveSoon();
            });
        }

        /* The header of the end-of-run report, shared by both endings.
           Two of these numbers used to be nonsense: `steps` was a counter
           from the old text adventure that nothing has incremented since
           the demo became a room you walk through, and `commands hit`
           printed the *names* of the progress fields — a juror was shown
           the literal word "tasksSolved". Both now come from what actually
           happened during the run. */
        function reportBeats(prof) {
            let paces = 0;
            try { paces = Math.round(VoidScene.walked() / 0.75); } catch (e) {}
            const beats = [];
            beats.push(tx("demo.report.title")  + prof.label);
            beats.push(tx("demo.report.assists") + Assist.count(state.assist) + " / " + Assist.FLAGS.length +
                       (Assist.count(state.assist) ? "  (" + Assist.list(state.assist) + ")" : ""));
            beats.push(tx("demo.report.steps")  + paces);
            beats.push(tx("demo.report.tasks")  + state.taskIdx + " / " + state.tasks.length);
            const w = VoidOS.world, light = !!w.repaired["room-shadow"];
            beats.push(tx("demo.report.secret") + ((light ? 1 : 0) + (w.pane ? 1 : 0)) + " / 2, " +
                       tx("demo.report." + (light ? "secretYes" : w.secretOpen ? "secretOpen" : "secretNo")) + ", " +
                       tx("demo.report." + (w.pane ? "tableYes" : w.examined.sheet ? "tableSeen" : "tableNo")));
            beats.push(tx("demo.report.sanity") + Math.round(state.sanity));
            beats.push(tx("demo.report.fear")   + Math.round(state.fear));
            beats.push(tx("demo.report.cmds")   + deskHistory.length);
            beats.push("");
            return beats;
        }

        /* the payoff: Alice rebuilt, the room answers all at once */
        function runRecovery() {
            VoidOS.aliceAlive();
            /* she is back; the airlock still is not: its bolts hold until
               the override (stage 7) */
            playRoomReactionBeat({ kind: "fail", target: "door",
                sound: function (GA, n, info) { if (n === "key" && info.last) GA.breaker(); } });
            try { Audio.playTransition(1.2); } catch (e) {}
            deskPrint("ok", [
                "recover.sh: regions verified.",
                "recover.sh: rebuilding image ... done.",
                "svc: core up."
            ]);
            /* Her first words back. Both lines, in full: only the first used
               to be voiced while both were printed, and Neikon's next
               objective came in over it — the take sounded cut off. Now he
               is hushed and held (state.aliceTalking) until she is done. */
            neikonHush();
            state.aliceTalking = true;
            /* never longer than this, whatever the voice does */
            setTimeout(function () { state.aliceTalking = false; }, 60000);
            setTimeout(function () {
                const tags = { ru: ["[ГОЛОС ЯДРА]", "[ОПЕРАТОР]"], en: ["[CORE VOICE]", "[OPERATOR]"] }[curLoc()] || ["[ОВОЗИ ЯДРО]", "[ОПЕРАТОР]"];
                deskPrint("ai who", tags[0]);
                deskPrint("ai", tx("demo.desk.alice1"));
                if (hasScript()) {
                    deskPrint("sys who", tags[1]);
                    deskPrint("sys", tx("demo.desk.nudge.done"));
                    deskPrint("ai who", tags[0]);
                }
                deskPrint("ai", tx("demo.desk.alice2"));
                /* two story lines, one after the other in the queue */
                speakAsAlice(tx("demo.desk.alice1"), { pitch: 1.0, rate: 0.92, gapAfter: VoiceQueue.GAP.glitch });
                if (hasScript()) {
                    sayScript("demo.desk.nudge.done");
                }
                speakAsAlice(tx("demo.desk.alice2"), { pitch: 1.0, rate: 0.92, onEnd: function () {
                    state.aliceTalking = false;
                    hintAfterSpeech();
                } });
            }, 900);
            /* Getting her back is not the ending any more — the door is.
               Hand the player their feet back and let them walk to it. */
            setTimeout(function () {
                deskPrint("sys", [tx("demo.desk.goDoor")]);
                syncQuestGuide();
            }, 2600);
        }


        /* ============================================================
           THE ENDING
           ------------------------------------------------------------
           He walks out through the airlock and it drops behind him. What is
           going wrong is one thing, and everybody in the scene says it: the
           lock no longer listens to Alice and is pulling its current out of
           the floor. She lets go of it and it will not let go of her; she is
           losing the link to the circuit, and him with it; he tells her to
           drop the door and hold the floor; there is nothing left to hold it
           with. The meter on screen counts the same power down, the lamps and
           the cracks run on it (VoidScene.setPower).

           Both of them are frightened, and it has to be heard: raised voices,
           short words, over the room (opts.loud). Nobody shrieks.
           ============================================================ */
        const END_LINES = [
            /* line, who, where he looks (shot, s), the floor's power after it;
               loss: how much of her voice the failing link takes away;
               noise: what the lock and the slab do meanwhile.
               The breath between two of them is the queue's (VOICE_GAP) */
            { id: "demo.end.ask",   who: "neikon", power: 0.92 },
            { id: "demo.end.lock",  who: "alice",  shot: ["lock", 1.6],  power: 0.64, noise: ["buzz"] },
            { id: "demo.end.let",   who: "neikon", power: 0.52, noise: ["creak"] },
            { id: "demo.end.lost",  who: "alice",  shot: ["door", 1.0],  power: 0.31, noise: ["arc"], loss: 1 },
            { id: "demo.end.hold",  who: "neikon", shot: ["floor", 0.8], power: 0.17, noise: ["crack"] },
            { id: "demo.end.gone",  who: "alice",  shot: ["gap", 1.5],   power: 0.06, noise: ["breaker", "creak"], loss: 0.5 }
        ];
        /* the lock's own read-out: what it holds, and what that costs the floor */
        function lockHud(power) {
            if (!elRoot) return;
            let el = elRoot.querySelector(".dg-lock-hud");
            if (power == null) { if (el) el.remove(); return; }
            if (!el) {
                el = document.createElement("div");
                el.className = "dg-lock-hud";
                el.innerHTML = '<div class="lk"></div><div class="fl"><span></span><i><b></b></i><em></em></div>';
                elRoot.appendChild(el);
            }
            const pc = Math.round(power * 100);
            el.querySelector(".lk").textContent = tx("demo.end.hud.lock");
            el.querySelector(".fl span").textContent = tx("demo.end.hud.floor");
            el.querySelector(".fl em").textContent = pc + " %";
            el.querySelector(".fl b").style.width = pc + "%";
            el.classList.toggle("low", power < 0.35);
        }
        function endTalk() {
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            const on = function () { return voidActive && state.endingPlayed; };
            lockHud(1);
            let chain = Promise.resolve();
            END_LINES.forEach(function (l, n) {
                chain = chain.then(function () {
                    if (!on()) return null;
                    const text = tx(l.id);
                    return VoiceQueue.playStep({
                        id: l.id, subtitle: text, speaker: l.who, opts: { loud: true, loss: l.loss || 0 },
                        onStart: function () {
                            if (!on()) return;
                            proSub(text, l.who);
                            if (l.loss === 1 && elVoidSub) { elVoidSub.classList.add("torn"); elVoidSub.setAttribute("data-text", text); }
                            if (l.shot) VoidScene.endShot(l.shot[0], l.shot[1]);
                            VoidScene.setPower(l.power);
                            lockHud(l.power);
                            if (GA) { (l.noise || []).forEach(function (s) { GA[s](0.6); }); GA.heart(96 + n * 12); }
                            if (n >= 2) shake(n === 5);
                            if (l.who === "alice") logEvent("bad", "core0 :: " + text);
                        }
                    });
                });
            });
            chain.then(function () {
                if (!on()) return;
                VoidScene.setPower(0);
                lockHud(0);
                glitchWarning();
                /* count from a painted frame, so a stall cannot eat the warning */
                requestAnimationFrame(function () { requestAnimationFrame(function () {
                    setTimeout(function () { if (on()) VoidScene.endCue("fall"); }, 420);
                }); });
            });
        }
        function playEnding() {
            if (state.endingPlayed) return;
            state.endingPlayed = true;

            /* strip the HUD: no compass, no objective, no prompts */
            [elVoidUse, elVoidCompass, elVoidHelp, elVoidObjective].forEach(function (el) {
                if (el) el.classList.remove("on");
            });
            if (elVoidSub) elVoidSub.classList.remove("plate");
            if (elVoidTouch) elVoidTouch.classList.remove("on");

            try { Audio.setAmbientIntensity(0); } catch (e) {}

            /* He walks out onto the bridge himself (VoidScene.playBridge);
               the controls go only when the airlock comes down behind him. */
            VoiceQueue.preload(END_LINES.map(function (l) { return l.id; }));
            const GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            neikonHush();
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stop(250);     // nothing from the room follows him out
            const play = VoidScene.playBridge || VoidScene.playCutscene;
            if (elRoot) elRoot.classList.add("in-ending");
            play({
                onBeat: function (name) {
                    if (/^(onBridge|talk|fall)$/.test(name)) emitJury("ending", { name: name });
                    if (name === "onBridge") {
                        logEvent("warn", "sector :: corridor B, 14 m");
                    }
                    if (name === "slam") {
                        if (GA) GA.slam();
                        shake(true);
                        logEvent("bad", "door0 :: sealed behind");
                    }
                    if (name === "talk") endTalk();
                    if (name === "crack") {
                        if (GA) GA.crack(1);
                        shake(false);
                        logEvent("bad", "sector :: floor is not solid");
                    }
                    if (name === "fall") {
                        proSub("");
                        lockHud(null);
                        shake(true);
                        if (GA) { GA.crack(1.6); GA.windStart(); GA.fall(); GA.gasp(); }
                        try { Audio.playGhost(); } catch (e) {}
                    }
                    if (name === "fall" && cyc()) cycleCut();
                    if (name === "black") {
                        VoiceQueue.stop(300);
                        lockHud(null);
                        if (elVoidSub) elVoidSub.classList.remove("on", "torn");
                        if (GA) GA.windStop(1.4);
                    }
                },
                onDone: function () {
                    stopVoidStage();
                    /* any of the other three played to here opens CYCLE 42 for good */
                    if (state.diff !== "cycle42") Cycle.unlock("played");
                    if (!window.__dgNoSave) SaveGame.finish();      // over already here, so a tab closed on the credits counts; «Продолжить» comes back to the open airlock
                    const roll = function () { cycleCut(true); runCredits(function () { endRun("cliff", {}); }); };
                    if (cyc()) setTimeout(function () { if (state.endingPlayed && !state.ended) roll(); }, 2600); else roll();
                }
            });
        }
        /* CYCLE 42, the fall: the snapshot is being thrown away under him. With
           nothing to hold it the bar runs to its end and the count goes up by
           one; with the memory anchor it stops halfway. The floor goes either
           way. */
        function cycleCut(off) {
            let el = elRoot && elRoot.querySelector(".dg-c42-cut");
            if (off) { if (el) el.remove(); return; }
            if (!elRoot || el) return;
            const kept = Cycle.ending(VoidOS.world) === "anchor", GA = typeof GameAudio !== "undefined" ? GameAudio : null;
            el = jrEl("div", "dg-c42-cut");
            el.appendChild(jrEl("b", "", tx("demo.c42.reset")));
            el.appendChild(jrEl("i")).appendChild(jrEl("u"));
            elRoot.appendChild(el);
            void el.offsetWidth;
            el.classList.add(kept ? "held" : "run");
            logEvent(kept ? "ok" : "bad", kept ? "snapshot :: reset intercepted by memory_anchor" : "snapshot :: reset 0x2A -> 0x2B");
            emitJury("cycle_ending", { ending: Cycle.ending(VoidOS.world) });
            if (kept) setTimeout(function () {
                if (!el.isConnected) return;
                el.classList.add("stop");
                el.firstChild.textContent = tx("demo.c42.hold");
                if (GA) GA.memoryFlash();
            }, 2300);
        }

        /* ------------------------------------------------------------ */
        /*  CREDITS                                                     */
        /*  Black, one column rolling up at a reading pace: who made    */
        /*  it, who tested it (js/core/12-credits.js), and the          */
        /*  difficulty's epilogue last. Music: the file if it ships,    */
        /*  GameAudio's own theme if not. On HARD the roll is followed  */
        /*  by an intercepted transmission — «Цикл 42», Alice's voice.  */
        /* ------------------------------------------------------------ */
        const CREDITS_MUSIC = "assets/audio/credits_theme.mp3";
        const CREDITS_SPEED = 38;          // px per second
        let credits = null;                // { raf, done, music, ended }
        function runCredits(done) {
            const box = document.getElementById("dgCredits");
            const roll = document.getElementById("dgCrRoll");
            if (!box || !roll) { done(); return; }
            stopCredits(true);
            state.credits = true;
            const body = document.getElementById("dgCrBody");
            const epi = document.getElementById("dgCrEpi");
            if (body) body.textContent = tx("demo.cr.body");
            const thanks = document.getElementById("dgCrThanks");
            if (thanks && typeof PlaytestCredits !== "undefined") thanks.replaceChildren(PlaytestCredits.block());
            if (epi) epi.textContent = tx("demo.cr.epi." + (cyc() && Cycle.ending(VoidOS.world) === "anchor" ? "anchor" : state.diff || "easy"))
                .replace("{lang}", cyc() ? Cycle.LANG_NAME[Cycle.info().lang] : "");
            const sec = document.getElementById("dgCrSecret");
            if (sec) sec.classList.remove("on");
            box.classList.add("on");
            box.setAttribute("aria-hidden", "false");
            emitJury("credits", { diff: state.diff });
            credits = { raf: 0, done: done, music: null, ended: false, timer: 0 };

            /* the theme: a real file wins, the synthesizer fills in */
            const synth = function () { if (typeof GameAudio !== "undefined") GameAudio.startTheme(); };
            try {
                const a = new window.Audio(CREDITS_MUSIC);
                const s = window.settingsState || {};
                const m = Number.isFinite(s.volMaster) ? s.volMaster / 100 : 0.7;
                const mu = Number.isFinite(s.volMusic) ? s.volMusic / 100 : 0.55;
                a.volume = s.musicOn === false ? 0 : Math.max(0, Math.min(1, m * mu));
                a.addEventListener("error", function () { if (credits && credits.music === a) { credits.music = null; synth(); } });
                credits.music = a;
                const p = a.play();
                if (p && p.catch) p.catch(function () { if (credits && credits.music === a) { credits.music = null; synth(); } });
            } catch (e) { synth(); }

            const h = box.clientHeight || window.innerHeight;
            const total = h + roll.offsetHeight + 40;
            const t0 = performance.now();
            const tick = function (now) {
                if (!credits) return;
                const y = Math.min(total, (now - t0) / 1000 * CREDITS_SPEED);
                roll.style.transform = "translate(-50%, " + (-y) + "px)";
                if (y >= total) { creditsRolled(); return; }
                credits.raf = requestAnimationFrame(tick);
            };
            credits.raf = requestAnimationFrame(tick);
        }
        /* the roll is over: on HARD the transmission, then the end screen */
        function creditsRolled() {
            if (!credits || credits.ended) return;
            credits.ended = true;
            const run = credits;           // a skipped run's timers must not touch the next one
            cancelAnimationFrame(credits.raf);
            const meta = cyc() ? "c42." + Cycle.ending(VoidOS.world) : !hasScript() ? "" : (state.diff === "hard"
                ? (VoidOS.deepScan() ? "meta.hard_complete" : "meta.hard_incomplete")
                : "meta." + (state.diff === "medium" ? "medium" : "easy"));
            if (!meta && state.diff !== "hard") { finishCredits(); return; }
            const sec = document.getElementById("dgCrSecret");
            const txt = document.getElementById("dgCrSecretText");
            if (!sec || !txt) { finishCredits(); return; }
            emitJury("secret", { id: meta || "cycle42" });
            sec.classList.add("on");
            /* CYCLE 42 has a transmission of its own: hers if the trace has held,
               the machine's if the snapshot went round again */
            const own = cyc() ? Cycle.ending(VoidOS.world) : "", mute = own === "reset";
            sec.classList.toggle("machine", mute);
            const lines = own ? (mute ? [tx("demo.c42.restart") + "\n" + tx("demo.c42.restartSub")] : [tx("c42.epilogue")]) : [tx(meta || "demo.cr.secret")];
            if (!own && hasScript() && VoidOS.world.repaired && VoidOS.world.repaired["room-shadow"]) lines.push(tx("sec.post"));
            if (!own && hasScript() && VoidOS.world.pane) lines.push(tx("sec.post2"));
            try { if (typeof GameAudio !== "undefined") GameAudio.stopTheme(1.2); } catch (e) {}
            if (credits.music) { try { credits.music.pause(); } catch (e) {} }
            const say = function (at) {
                if (credits !== run) return;
                if (at >= lines.length) { finishCredits(); return; }
                const line = lines[at];
                let n = 0;
                const type = function () {
                    if (credits !== run) return;
                    txt.textContent = line.slice(0, ++n) + (n < line.length ? "▌" : "");
                    if (n < line.length) credits.timer = setTimeout(type, 38);
                };
                txt.textContent = "";
                credits.timer = setTimeout(type, 700);
                let left = 2;                                  // the voice and the reading time
                const one = function () { if (--left === 0) setTimeout(function () { say(at + 1); }, 1600); };
                setTimeout(one, 900 + line.length * 38 + 3000);
                setTimeout(function () {
                    if (credits !== run) return;
                    if (mute) { one(); return; }                   // nobody says this one
                    try { speakAsAlice(line, { pitch: 0.9, rate: 0.85, onEnd: one }); } catch (e) { one(); }
                }, 900);
            };
            say(0);
        }
        function finishCredits() {
            if (!credits) return;
            const done = credits.done;
            stopCredits(false);
            if (done) done();
        }
        /* Esc / the skip button: first to the transmission, again to the end screen */
        function skipCredits() {
            if (!credits) return;
            if (!credits.ended) {
                const roll = document.getElementById("dgCrRoll");
                if (roll) roll.style.transform = "translate(-50%, -300vh)";
                creditsRolled();
                return;
            }
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stop(120);
            finishCredits();
        }
        function stopCredits(silent) {
            const box = document.getElementById("dgCredits");
            if (credits) {
                cancelAnimationFrame(credits.raf);
                clearTimeout(credits.timer);
                if (credits.music) { try { credits.music.pause(); } catch (e) {} }
            }
            credits = null;
            state.credits = false;
            try { if (typeof GameAudio !== "undefined") GameAudio.stopTheme(silent ? 0.1 : 1.5); } catch (e) {}
            if (box) { box.classList.remove("on"); box.setAttribute("aria-hidden", "true"); }
        }

        /* --- editor mechanics --- */
        function openEditor(task) {
            if (!elEditor || !task || !VoidOS.taskUnlocked(task.id)) return;
            state.edOpen = true;
            /* Remember WHICH task is on screen. `edit <path>` opens any
               region, but every editor function used to read
               state.tasks[state.taskIdx] — so opening a region out of order
               showed one file and graded another. Invisible while a failure
               was just "[ fail ] try again"; the build pane names the file,
               so it would have named the wrong one. */
            state.edTask = task;
            state.edHintShown = false;
            state.edDiag = false;
            state.edFile = null;
            renderClueFile();
            if (elEdLang)   elEdLang.textContent = task.lang;
            if (elEdFile)   elEdFile.textContent = task.file;
            if (elEdTag)    elEdTag.textContent  = task.secret ? tx("demo.secret.tag")
                : tx("demo.ed.tagWord") + " " + (Math.max(0, state.tasks.indexOf(task)) + 1) + "/" + state.tasks.length;
            if (elEdTitle)  elEdTitle.textContent = taskField(task, "title");
            assistButtons();
            if (elEdHint)   elEdHint.innerHTML = '<span class="ed-how">' + editorPrompt() + "</span>";
            /* Alice first nudges; the full explanation is one press or one
               failed build away (showEditorHint) */
            if (assistOn("alice")) showEditorHint("", "short");
            /* The interlock task sends the player out to a wall plate and
               back; reopening used to throw their half-done fix away. */
            if (elEdArea)   elEdArea.value = (state.drafts && state.drafts[task.id]) || task.code;
            if (elEdStatus) {
                elEdStatus.className = "ed-status";
                elEdStatus.textContent = tx("demo.ed.statusIdle");
            }
            clearDiagnostics();
            state.edMemo = false;
            renderMemo();
            refreshGutter();
            edGlitchArm();
            elEditor.classList.add("open");
            elEditor.classList.remove("solved", "failed");
            elEditor.setAttribute("aria-hidden", "false");
            // Same reasoning as the desk prompt: on touch, let the player
            // read the task + hint before the keyboard covers half the sheet.
            if (!(typeof window.__dgSkipAutofocus === "function" && window.__dgSkipAutofocus())) {
                setTimeout(function () {
                    if (!state.edOpen) return;
                    const chip = elEdView && !elEdView.hidden && elEdView.querySelector(".ed-chip");
                    if (chip) chip.focus({ preventScroll: true }); else if (elEdArea) elEdArea.focus();
                }, 320);
            }
            deskPrint("sys", tx("demo.ed.openLine") + task.file + "  // " + taskField(task, "title"));
            emitJury("edit_open", { taskId: task.id, file: task.file });
        }

        function closeEditor() {
            if (!elEditor) return;
            if (state.edTask && elEdArea && state.drafts) {
                state.drafts[state.edTask.id] = elEdArea.value;
            }
            if (state.edOpen && state.edTask) emitJury("edit_close", { taskId: state.edTask.id });
            saveSoon();
            closeSlot();
            state.edOpen = false;
            state.edTask = null;
            elEditor.classList.remove("open", "solved");
            elEditor.setAttribute("aria-hidden", "true");
            if (elTermIn && !(typeof window.__dgSkipAutofocus === "function"
                              && window.__dgSkipAutofocus())) {
                elTermIn.focus();
            }
        }

        function resetEditor() {
            if (!state.edOpen) return;
            const task = state.edTask || state.tasks[state.taskIdx];
            if (!task) return;
            if (state.drafts) delete state.drafts[task.id];
            emitJury("edit_reset", { taskId: task.id });
            if (elEdArea) elEdArea.value = task.code;
            if (elEdStatus) {
                elEdStatus.className = "ed-status";
                elEdStatus.textContent = tx("demo.ed.statusReset");
            }
            clearDiagnostics();
            closeSlot();
            refreshGutter();
        }

        /* ---- the assists in the editor (05b-assist.js) ------------------ */

        /* a switched-off help has no button either */
        function assistButtons() {
            if (elEdHintBtn)     elEdHintBtn.hidden = !assistOn("alice");
            if (elEdHintNoobBtn) elEdHintNoobBtn.hidden = !assistOn("diagnostics");
        }
        function editorPrompt() {
            const parts = [];
            if (assistOn("tokens"))      parts.push(tx("demo.ed.prompt.tokens"));
            if (assistOn("alice"))       parts.push(tx("demo.ed.prompt.alice"));
            if (assistOn("diagnostics")) parts.push(tx("demo.ed.prompt.diag"));
            if (!parts.length)           parts.push(tx("demo.ed.prompt.bare").replace("{lang}", cyc() ? { py: "python", cpp: "cpp", c: "c" }[Cycle.info().lang] : ""));
            parts.push(tx("demo.ed.prompt.run"));
            return parts.join("<br>");
        }
        /* what he has read so far: the panel offers a number or a name from
           the room only after he has seen it there */
        function patchContext() {
            const w = VoidOS.world, log = !!w.visited["/var/log/anchor.log"];
            return {
                pressure: w.gauges.pressure, vent: w.gauges.vent, anchors: ANCHORS_NEED.slice(), both: state.diff === "easy",
                seen: { pressure: !!w.examined.gauge1, vent: !!w.examined.gauge2,
                        warmth: !!w.visited["/etc/core/personality.cfg"],
                        anchors: [1, 2, 3].map(function (n) { return log || !!w.examined["pylon" + n]; }) }
            };
        }
        /* What this task needs from the room or from a file, and whether he
           has it (Assist.clue). Until he does, a hint only shows the way. */
        function clueOf(task) { return task ? Assist.clue(task.id, VoidOS.world) : { ok: true }; }
        function clueHtml(c, noText) {
            const f = c.file ? c.file.split("/").pop() : "";
            return '<span class="ed-clue">' + (noText ? "" : txd(c.key) + "<br>") +
                (c.file ? '<button type="button" data-clue="file">' + tx("demo.clue.openFile").replace("{f}", f) + "</button> " : "") +
                (c.walk ? '<button type="button" data-clue="walk">' + tx("demo.clue.stand") + "</button>" : "") + "</span>";
        }
        /* the file is read right here, beside the code: the same reading as
           `cat` or Notepad (it counts for the journal, with the same button to hear it) */
        function readClue(path) {
            const f = VoidOS.openFile(path);
            if (!f) return;
            playerActed();
            fileOpened(f.path);
            state.edFile = f.path;
            refreshDeskPanels();
            syncQuestGuide();
            closeSlot();
            emitJury("hint", { mode: "clue", taskId: state.edTask && state.edTask.id });
            if (assistOn("alice")) showEditorHint("", "short"); else renderClueFile();
            refreshGutter();
        }
        function renderClueFile() {
            const side = elEdHint && elEdHint.parentNode;
            if (!side) return;
            let card = side.querySelector(".ed-paper");
            const f = state.edFile ? VoidOS.readFile(state.edFile) : null;
            if (!f) { if (card) card.remove(); return; }
            if (!card) { card = document.createElement("div"); card.className = "ed-paper"; side.insertBefore(card, elEdHint); }
            card.innerHTML = '<b></b><pre></pre>';
            card.firstChild.textContent = f.path;
            card.lastChild.textContent = f.body.replace(/\s+$/, "");
            const aloud = aloudBtn(f.path, f.body);
            if (aloud) card.insertBefore(aloud, card.lastChild);
        }
        /* ---- the "tokens" assist: the choice is made in the line itself ----
           With it on, the pane shows the code as text with every doubtful
           place a button standing in its line: [ density + 0.03 ▾ ]. A click
           opens the ways to fill it right there, each written out as the
           whole line it would make; pointing at one shows it in the code at
           once, a click puts it in. «Вписать руками» is the same code in the
           plain text area — both edit one string, elEdArea.value, and the
           build judges only that. */
        let slotOpen = null;               // { id, chip } of the open popup
        function slotsOn() { return assistOn("tokens") && !!state.edTask && !state.edHand; }
        function slotList(code) {
            return assistOn("tokens") && state.edTask ? Assist.slots(state.edTask.id, code, patchContext()) : [];
        }
        function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
        function commentAt(line) {
            const m = /(^|\s)(#|\/\/|\/\*)/.exec(line);
            return m ? m.index + m[1].length : line.length;
        }
        /* the code as rows; `tried` = { id, code } while an option is pointed at */
        function renderSlots(tried) {
            if (!elEdView) return;
            const hasSlots = state.edOpen && assistOn("tokens") && !!state.edTask;
            if (elEdModes) {
                elEdModes.hidden = !hasSlots;
                elEdModes.querySelectorAll("button").forEach(function (b) {
                    const on = (b.getAttribute("data-ed-mode") === "hand") === !!state.edHand;
                    b.classList.toggle("on", on);
                    b.setAttribute("aria-pressed", on ? "true" : "false");
                });
            }
            const on = hasSlots && !state.edHand;
            elEdView.hidden = !on;
            if (elEdArea) elEdArea.hidden = on;
            if (elEdGutter) elEdGutter.hidden = on;
            if (!on) return;
            const code = tried ? tried.code : elEdArea.value;
            const marks = assistOn("highlight") ? edMarks(state.edTask, elEdArea.value) || {} : {};
            const list = slotList(code).filter(function (x) { return x.at >= 0; }).sort(function (a, b) { return a.at - b.at; });
            const keep = { top: elEdView.scrollTop, left: elEdView.scrollLeft, focus: document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute("data-slot") };
            let at = 0, html = "";
            code.split("\n").forEach(function (line, i) {
                const n = i + 1, end = at + line.length;
                let row = "", from = at;
                const cm = at + commentAt(line);
                const text = function (a, b) {
                    if (a >= b) return "";
                    if (b <= cm) return esc(code.slice(a, b));
                    if (a >= cm) return '<span class="cm">' + esc(code.slice(a, b)) + "</span>";
                    return esc(code.slice(a, cm)) + '<span class="cm">' + esc(code.slice(cm, b)) + "</span>";
                };
                list.forEach(function (sl) {
                    if (sl.at < at || sl.at > end) return;
                    row += text(from, sl.at);
                    row += '<button type="button" class="ed-chip' + (marks[n] ? " bad" : "") + (slotOpen && slotOpen.id === sl.id ? " open" : "") +
                           (tried && tried.id === sl.id ? " try" : "") + '" data-slot="' + sl.id + '" aria-haspopup="listbox" title="' + esc(tx(sl.label)) + '">' +
                           "<i>[ </i><b>" + (esc(code.slice(sl.at, sl.at + sl.len)) || "…") + "</b><i> ▾ ]</i></button>";
                    from = sl.at + sl.len;
                });
                row += text(from, end);
                html += '<div class="ln' + (marks[n] ? " mk" : "") + '"><span class="no">' + (n < 10 ? "0" + n : n) + '</span><span class="tx">' + row + "</span></div>";
                at = end + 1;
            });
            /* a place he has rewritten by hand into something with no slot */
            if (!tried && slotList(code).some(function (x) { return x.at < 0; }))
                html += '<div class="ln"><span class="no"></span><span class="tx"><span class="cm">' + esc(tx("demo.patch.gone")) + "</span></span></div>";
            elEdView.innerHTML = html;
            elEdView.scrollTop = keep.top; elEdView.scrollLeft = keep.left;
            if (slotOpen) slotOpen.chip = elEdView.querySelector('[data-slot="' + slotOpen.id + '"]');
            else if (keep.focus) { const c = elEdView.querySelector('[data-slot="' + keep.focus + '"]'); if (c) c.focus({ preventScroll: true }); }
        }
        function openSlot(id) {
            const task = state.edTask;
            const sl = task && slotList(elEdArea.value).filter(function (x) { return x.id === id; })[0];
            if (!sl || sl.at < 0 || !elEdPop) return;
            slotOpen = { id: id, chip: null };
            renderSlots();
            const code = elEdArea.value, n = Assist.lineOf(code, sl.at);
            elEdPop.innerHTML = "";
            const head = document.createElement("p");
            head.className = "pp-head";
            head.textContent = tx("demo.patch.line").replace("{n}", n) + ": " + tx(sl.label);
            elEdPop.appendChild(head);
            /* what the choice rests on is not found yet: the way to it instead */
            const c = clueOf(task), closed = !c.ok && task.id !== "room-interlock" && task.id !== "room-anchors";
            if (closed) {
                const p = document.createElement("div");
                p.innerHTML = '<p class="pp-wait">' + esc(tx("demo.clue.lock")) + "</p>" + clueHtml(c);
                elEdPop.appendChild(p);
            } else sl.opts.forEach(function (o) {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "pp-opt";
                b.setAttribute("role", "option");
                if (o.locked) {
                    b.classList.add("locked");
                    b.setAttribute("aria-disabled", "true");
                    b.innerHTML = '<span class="pp-line">🔒 ' + esc(tx(o.locked)) + "</span>";
                    elEdPop.appendChild(b);
                    return;
                }
                const on = sl.multi ? sl.on.indexOf(o.v) >= 0 : sl.cur === o.v;
                const next = Assist.patch(code, sl, o.v);
                /* the whole line as it would read */
                const a = next.lastIndexOf("\n", sl.at - 1) + 1, z = next.indexOf("\n", sl.at);
                const len = sl.len + next.length - code.length, end = z < 0 ? next.length : z;
                b.classList.toggle("on", on);
                b.setAttribute("aria-selected", on ? "true" : "false");
                b.setAttribute("data-v", o.v);
                b.setAttribute("data-now", tx(sl.multi ? "demo.slot.in" : "demo.slot.now"));
                b.innerHTML = '<span class="pp-line">' + esc(next.slice(a, sl.at).replace(/^\s+/, "")) + "<u>" + esc(next.slice(sl.at, sl.at + len) || " ") + "</u>" +
                              esc(next.slice(sl.at + len, end)) + "</span>" + (o.say ? "<small>" + esc(tx(o.say)) + "</small>" : "");
                if (sl.multi) b.insertAdjacentHTML("afterbegin", '<span class="pp-line">' + (on ? "☑ " : "☐ ") + "<b>" + esc(o.v) + "</b></span>");
                const tryIt = function () { if (slotOpen && !sl.multi) renderSlots({ id: id, code: next }); };
                b.addEventListener("mouseenter", tryIt);
                b.addEventListener("focus", tryIt);
                b.addEventListener("click", function () { applyToken(task, sl, o.v); });
                elEdPop.appendChild(b);
            });
            if (!closed && !c.ok) elEdPop.insertAdjacentHTML("beforeend", clueHtml(c, true));
            const foot = document.createElement("div");
            foot.className = "pp-foot";
            foot.innerHTML = '<button type="button" data-act="hand"></button><button type="button" data-act="close"></button>';
            foot.firstChild.textContent = tx("demo.slot.hand");
            foot.lastChild.textContent = tx(sl.multi ? "demo.slot.done" : "demo.slot.keep");
            foot.firstChild.addEventListener("click", function () { edHand(true, sl.at, sl.len); });
            foot.lastChild.addEventListener("click", closeSlot);
            elEdPop.appendChild(foot);
            elEdPop.hidden = false;
            placePop();
            const first = elEdPop.querySelector(".pp-opt.on") || elEdPop.querySelector(".pp-opt:not(.locked)") || foot.lastChild;
            first.focus({ preventScroll: true });
            renderSlots();
        }
        /* under the slot; over it when there is no room under */
        function placePop() {
            const chip = slotOpen && slotOpen.chip;
            if (!chip || !elEdPop) return;
            const box = elEditor.getBoundingClientRect(), k = box.width / (elEditor.offsetWidth || 1) || 1;
            const c = chip.getBoundingClientRect(), W = elEditor.offsetWidth, H = elEditor.offsetHeight;
            const x = (c.left - box.left) / k, top = (c.top - box.top) / k, bottom = (c.bottom - box.top) / k;
            const w = elEdPop.offsetWidth;
            const below = H - bottom - 18, above = top - 18;
            const h0 = Math.min(elEdPop.scrollHeight + 2, 460);
            const down = below >= h0 || below >= above;
            elEdPop.style.maxHeight = Math.max(140, Math.min(460, down ? below : above)) + "px";
            const h = elEdPop.offsetHeight;
            elEdPop.style.left = Math.max(12, Math.min(W - w - 12, x)) + "px";
            elEdPop.style.top = (down ? bottom + 6 : Math.max(8, top - 6 - h)) + "px";
        }
        function closeSlot() {
            if (!slotOpen) return false;
            const id = slotOpen.id;
            slotOpen = null;
            if (elEdPop) { elEdPop.hidden = true; elEdPop.innerHTML = ""; }
            renderSlots();
            const c = elEdView && elEdView.querySelector('[data-slot="' + id + '"]');
            if (c && state.edOpen) c.focus({ preventScroll: true });
            return true;
        }
        /* the keyboard: the same code in the text area, the caret where the slot was */
        function edHand(on, at, len) {
            closeSlot();
            state.edHand = on;
            refreshGutter();
            if (!on || !elEdArea) return;
            elEdArea.focus();
            if (at >= 0) elEdArea.setSelectionRange(at, at + (len || 0));
        }
        function wireSlots() {
            if (elEdView) elEdView.addEventListener("click", function (e) {
                const c = e.target.closest(".ed-chip");
                if (!c) { closeSlot(); return; }
                const id = c.getAttribute("data-slot");
                if (slotOpen && slotOpen.id === id) closeSlot(); else { closeSlot(); openSlot(id); }
            });
            if (elEdView) elEdView.addEventListener("scroll", placePop);
            if (elEdModes) elEdModes.addEventListener("click", function (e) {
                const b = e.target.closest("[data-ed-mode]");
                if (b) edHand(b.getAttribute("data-ed-mode") === "hand");
            });
            if (elEditor) elEditor.addEventListener("click", function (e) {
                const b = e.target.closest("[data-clue]");
                if (!b || !state.edTask) return;
                const c = clueOf(state.edTask);
                if (b.getAttribute("data-clue") === "file" && c.file) readClue(c.file);
                else { closeEditor(); standUp(); }
            });
            if (elEditor) elEditor.addEventListener("pointerdown", function (e) {
                if (slotOpen && !e.target.closest(".ed-pop") && !e.target.closest(".ed-chip")) closeSlot();
            });
            if (elEdPop) {
                elEdPop.addEventListener("mouseleave", function () { if (slotOpen) renderSlots(); });
                elEdPop.addEventListener("keydown", function (e) {
                    if (!/^(ArrowUp|ArrowDown|Home|End)$/.test(e.key)) return;
                    e.preventDefault();
                    const b = Array.prototype.slice.call(elEdPop.querySelectorAll("button:not(.locked)")), at = b.indexOf(document.activeElement);
                    const to = e.key === "Home" ? 0 : e.key === "End" ? b.length - 1 : (at + (e.key === "ArrowUp" ? b.length - 1 : 1)) % b.length;
                    b[to].focus();
                });
            }
            if (elEditor) elEditor.addEventListener("keydown", function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && e.target !== elEdArea) { e.preventDefault(); runEditor(); }
            });
            const memo = document.getElementById("dgEdMemoBtn");
            if (memo) memo.addEventListener("click", function () { state.edMemo = !state.edMemo; renderMemo(); if (state.edMemo) emitJury("hint", { mode: "memo", taskId: state.edTask && state.edTask.id }); });
            window.addEventListener("ui-scale", function () { WM.refit(); if (state.edOpen) { refreshGutter(); setTimeout(placePop, 0); } });      // 11b-ui-scale.js loads after this file
        }
        function applyToken(task, sl, value) {
            if (!state.edOpen || state.edTask !== task) return;
            const next = Assist.patch(elEdArea.value, sl, value);
            if (next == null) return;
            if (next !== elEdArea.value) {
                elEdArea.value = next;
                try { Audio.playClick(); } catch (e) {}
                emitJury("token", { taskId: task.id, slot: sl.id });
                if (elEdStatus) {
                    elEdStatus.className = "ed-status warn";
                    elEdStatus.textContent = tx("demo.patch.done").replace("{n}", Assist.lineOf(next, sl.at));
                }
                saveSoon();
            }
            if (sl.multi) { const top = elEdPop.scrollTop; openSlot(sl.id); elEdPop.scrollTop = top; const b = elEdPop.querySelector('[data-v="' + value + '"]'); if (b) b.focus({ preventScroll: true }); refreshGutter(); return; }
            closeSlot();
            refreshGutter();
        }

        /* [ ПОЧЕМУ ТАК ]: a page of the notebook he kept while he was teaching
           himself to program — why counting starts at 0, what one turn of the
           loop does, = against ==, and how this very language writes it
           (demo.memo.*, 10d-ui-strings.js). It explains the notation and never
           the fix, so it is there on every difficulty. How he met the language
           is written on the first page he opens (world.memoIntro: sheet ->
           task) and stays on that page; the others go straight to the point. */
        function renderMemo() {
            const btn = document.getElementById("dgEdMemoBtn"), task = state.edTask;
            const page = task && Assist.memoPage(task.id, task.lang);
            if (btn) { btn.hidden = !page; btn.classList.toggle("on", !!page && !!state.edMemo); btn.setAttribute("aria-pressed", state.edMemo ? "true" : "false"); }
            if (!elEdMemo) return;
            elEdMemo.hidden = !page || !state.edMemo;
            if (elEdMemo.hidden) return;
            const intro = VoidOS.world.memoIntro || (VoidOS.world.memoIntro = {});
            if (!intro[page.sheet]) { intro[page.sheet] = task.id; saveSoon(); }
            elEdMemo.innerHTML = (intro[page.sheet] === task.id ? '<p class="mm-sheet">' + tx(page.sheet) + "</p>" : "") +
                page.notes.map(memoText).join("|").split("|").map(function (p) { return "<p>" + p + "</p>"; }).join("");
        }
        /* {live}: the condition with the numbers he has read off the walls in it,
           under both signs. What he has not read yet stands there as a question */
        function memoText(key) {
            return txd(key).replace("{live}", function () {
                const w = VoidOS.world, ex = w.examined || {}, a = ex.gauge1 ? w.gauges.pressure : null, b = ex.gauge2 ? w.gauges.vent : null;
                const num = function (k, v) { return "[" + tx("demo.memo.live." + k).replace("{v}", v == null ? "?" : v.toFixed(1)) + "]"; };
                const none = tx("demo.memo.live.none").replace("{what}", tx("demo.memo.live." + (a == null && b == null ? "both" : a == null ? "gauge1" : "gauge2")));
                return '<span class="mm-live">' + ["<", ">"].map(function (op) {
                    const known = a != null && b != null, yes = known && (op === "<" ? a < b : a > b);
                    return '<span class="' + (known ? (yes ? "yes" : "no") : "") + '"><code>room.pressure()</code> <b>' + esc(num("now", a)) + "</b> <code>" + esc(op) +
                           "</code> <code>PRESSURE_LIMIT</code> <b>" + esc(num("cap", b)) + "</b><i>→ " + esc(known ? tx("demo.memo.live." + (yes ? "true" : "false")) : none) + "</i></span>";
                }).join("") + "</span>";
            });
        }
        /* the faulty rows as bands behind the code; `local` attachment makes
           them scroll with the text */
        function paintMarks(marks) {
            if (!elEdArea) return;
            const rows = Object.keys(marks || {}).map(Number).filter(Boolean);
            if (!rows.length) { elEdArea.style.backgroundImage = ""; return; }
            const cs = getComputedStyle(elEdArea);
            const lh = parseFloat(cs.lineHeight) || 25.6, pad = parseFloat(cs.paddingTop) || 10;
            const band = "linear-gradient(90deg, rgba(255,196,107,0.30), rgba(255,196,107,0.07))";
            elEdArea.style.backgroundImage = rows.map(function () { return band; }).join(",");
            elEdArea.style.backgroundSize = rows.map(function () { return "100% " + lh + "px"; }).join(",");
            elEdArea.style.backgroundPosition = rows.map(function (n) { return "0 " + (pad + (n - 1) * lh) + "px"; }).join(",");
            elEdArea.style.backgroundRepeat = "no-repeat";
            elEdArea.style.backgroundAttachment = "local";
        }

        /* [ ДИАГНОСТИКА КОНТУРА ]: what the room's sensors say right now.
           It replaced the old "?? for the jury" button, which typed the
           answer out; this shows the state the code acts on and leaves
           the fix to the player. Numbers only he has read off the walls
           appear here — the rest says where to look. */
        function showDiagnostics(open) {
            if (!state.edOpen || !elEdHint || !assistOn("diagnostics")) return;
            if (open) { state.edDiag = true; emitJury("hint", { mode: "diag", taskId: state.edTask && state.edTask.id }); }
            if (!state.edDiag) return;
            const d = VoidOS.diagnostics();
            const onoff = function (v) {
                return v == null ? '<i class="dz-off">' + tx("demo.diag.hidden") + "</i>"
                     : (v ? '<i class="dz-up">UP</i>' : '<i class="dz-down">DOWN</i>');
            };
            const num = function (v, unit) {
                return v == null ? '<i class="dz-off">' + tx("demo.diag.readWall") + "</i>"
                                 : '<i class="dz-up">' + v.toFixed(1) + " " + unit + "</i>";
            };
            const rows = [
                ["lamp0", onoff(d.lamps.lamp0)],
                ["lamp1", onoff(d.lamps.lamp1) + " <small>lamp.cfg power=" + d.lampCfg + "</small>"],
                ["lamp2", onoff(d.lamps.lamp2)],
                ["fog.density", '<i class="' + (d.fog > 0.05 ? "dz-down" : "dz-up") + '">' + d.fog.toFixed(3) + "</i>"
                                + " <small>fans " + d.fans + "</small>"],
                ["chamber.pressure", num(d.pressure, "bar")],
                ["valve.limit", num(d.vent, "bar")],
                ["interlock", '<i class="' + (d.interlock === "released" ? "dz-up" : "dz-down") + '">' + d.interlock.toUpperCase() + "</i>"
                              + " <small>barrier " + d.barrier + "/4</small>"],
                ["door0", '<i class="' + (d.door === "loop" ? "dz-down" : "dz-up") + '">' + d.door.toUpperCase() + "</i>"],
                ["room", '<i>' + d.room.w + " × " + d.room.d + " × " + d.room.h + " m</i>"],
                ["anomaly", '<i class="' + (d.corruption > 20 ? "dz-down" : "dz-up") + '">' + d.corruption + " / 45</i>"]
            ];
            elEdHint.innerHTML = '<strong class="dz-head">' + tx("demo.diag.head") + "</strong>"
                + '<div class="dz-grid">' + rows.map(function (r) {
                    return "<span>" + r[0] + "</span>" + "<span>" + r[1] + "</span>";
                }).join("") + "</div>";
        }

        /* Alice's word on the open task. "short": one nudge, when the file
           opens; otherwise the whole explanation in plain words. `mode` is
           what the player pressed ("" = the game showed it by itself). */
        function showEditorHint(mode, depth) {
            if (!state.edOpen || !assistOn("alice")) return;
            state.edDiag = false;
            state.edHintDepth = depth || "full";
            if (mode) emitJury("hint", { mode: mode, taskId: state.edTask && state.edTask.id });
            const task = state.edTask || state.tasks[state.taskIdx];
            if (!task) return;
            renderClueFile();
            const c = clueOf(task);
            state.edHintShown = true;
            if (!c.ok) {
                if (elEdHint) elEdHint.innerHTML = '<strong class="al-who">' + tx("demo.ed.labelAlice") + "</strong> " + txd(c.key) + clueHtml(c, true);
                return;
            }
            const body = depth === "short"
                ? (taskField(task, "hint")     || taskField(task, "hintNoob") || tx("demo.ed.noHint"))
                : (taskField(task, "hintNoob") || taskField(task, "hint")     || tx("demo.ed.noHint"));
            if (elEdHint) elEdHint.innerHTML = '<strong class="al-who">' + tx("demo.ed.labelAlice") + "</strong> " + body +
                (depth === "short" ? '<span class="ed-how">' + editorPrompt() + "</span>" : "");
        }

        /* The highlight assist: which lines are still wrong — the line the build
           would stop on, and the lines its notes point at. Re-asked on every
           edit, so the mark moves on to the next problem once one is fixed. */
        function edMarks(task, code) {
            if (!task) return null;
            let d = null;
            try { d = gradeTask(task, code); } catch (e) { d = null; }
            if (!d || !d.line) return {};
            const m = {};
            m[d.line] = true;
            (d.notes || []).forEach(function (n) { if (n.line) m[n.line] = true; });
            return m;
        }

        /* HARD (C): the editor is on a dying volume. Every so often the sheet
           tears for a fifth of a second — chromatic split, a skew, the line
           numbers scrambled — and settles. The code itself is never touched:
           it is the screen that is failing, not the player's work. */
        let edGlitchTimer = 0;
        function edGlitchArm() {
            clearTimeout(edGlitchTimer);
            if (!bareCore() || !state.edOpen) return;
            edGlitchTimer = setTimeout(function () {
                if (!state.edOpen || !elEditor) return;
                elEditor.classList.add("glitch");
                const keep = elEdGutter ? elEdGutter.innerHTML : "";
                if (elEdGutter) elEdGutter.textContent = keep.replace(/<[^>]+>/g, "").replace(/\d/g, function () {
                    return "0123456789#%&"[Math.floor(Math.random() * 13)];
                });
                try { if (typeof GameAudio !== "undefined") GameAudio.buzz(); } catch (e) {}
                setTimeout(function () {
                    if (elEditor) elEditor.classList.remove("glitch");
                    refreshGutter();
                    edGlitchArm();
                }, 200);
            }, 9000 + Math.random() * 8000);
        }

        function refreshGutter() {
            if (!elEdArea || !elEdGutter) return;
            // The textarea uses `white-space: pre`, so visual line == \n count.
            // We match line-for-line — no soft-wrap math needed.
            const lines = (elEdArea.value || "").split("\n").length;
            const marks = assistOn("highlight") ? edMarks(state.edTask, elEdArea.value) : null;
            let g = "";
            for (let i = 1; i <= lines; ++i) {
                const n = (i < 10 ? "0" + i : "" + i);
                g += (marks && marks[i] ? '<b class="mk">' + n + "</b>" : n) + "\n";
            }
            elEdGutter.innerHTML = g;
            renderSlots();
            if (elEditor) elEditor.classList.toggle("marked", !!marks && Object.keys(marks).length > 0);
            paintMarks(marks);
            // keep gutter scroll in sync with textarea so numbers stay glued
            // to the same rows even when the user scrolls the code area
            elEdGutter.scrollTop = elEdArea.scrollTop;
        }

        function clearDiagnostics() {
            if (elEdOut)     { elEdOut.innerHTML = ""; elEdOut.classList.remove("on"); }
            if (elEdOutHead) elEdOutHead.classList.remove("on");
            if (elEdOutCmd)  elEdOutCmd.textContent = "";
        }

        function renderDiagnostics(task, d) {
            if (!elEdOut) return;
            elEdOut.innerHTML = "";
            diagLines(task, d).forEach(function (l) {
                const s = document.createElement("span");
                s.className = "ed-out-line " + l.cls;
                s.textContent = l.text;
                elEdOut.appendChild(s);
            });
            /* the diagnostics assist: the same error in plain words, on top */
            if (assistOn("diagnostics")) {
                const p = document.createElement("span");
                p.className = "ed-out-line ed-out-plain";
                p.textContent = tx("demo.plain.head") + " " + tx(Assist.plainKey(d)).replace("{n}", d.line);
                elEdOut.insertBefore(p, elEdOut.firstChild);
            }
            elEdOut.classList.add("on");
            elEdOut.scrollTop = 0;
            if (elEdOutHead) elEdOutHead.classList.add("on");
            if (elEdOutCmd)  elEdOutCmd.textContent = task.file + ":" + edPad2(d.line);
            if (elEditor) {
                elEditor.classList.add("failed");
                setTimeout(function () { if (elEditor) elEditor.classList.remove("failed"); }, 900);
            }
        }

        /* The verdict on a draft: null when it is right, else the located
           diagnostic the build pane shows. Pure — nothing is printed, nothing
           counted — so the highlight assist can ask it on every keystroke
           which line is still wrong (edMarks). */
        function gradeTask(task, code) {
            /* Matched against code, not against the player's notes. */
            const src = stripComments(code, task.lang);

            /* a file the room executes: the verdict is what it did */
            if (task.run) return task.run(code).diag;

            /* A task may ship `check(src, raw)`: it returns null when the
               code is right, and a located diagnostic when it is not. The
               tasks that still use the regex triple get theirs wrapped, so
               whichever pattern tripped still produces a line number.

               `check` also replaces the old `mustFrom` for room-interlock.
               The invariant it defended is unchanged: the vent limit is
               rolled at boot, read out of world state at the moment ▶ is
               pressed, and never printed anywhere — see
               docs/ARCHITECTURE.md, "Проверка, которой нет в таблице". */
            let diag = null;
            if (typeof task.check === "function") {
                try { diag = task.check(src, code, dg) || null; }
                catch (e) {
                    diag = dg(code, /^/, "error", null, "internal compiler error", { fn: "main" });
                }
            } else {
                for (let i = 0; i < (task.mustNot || []).length && !diag; ++i) {
                    if (task.mustNot[i].test(src)) {
                        diag = (task.diags && task.diags.bug)
                             ? task.diags.bug(code, src)
                             : dg(code, task.mustNot[i], "error", null,
                                  "the reported defect is still present");
                    }
                }
                const must = task.must || [];
                for (let i = 0; i < must.length && !diag; ++i) {
                    if (!must[i].test(src)) {
                        diag = (task.diags && task.diags.partial)
                             ? task.diags.partial(code, src)
                             : dg(code, /^/, "error", null,
                                  "the fix does not do what the file asks for");
                    }
                }
            }
            return diag;
        }

        function runEditor() {
            emitJury("compile", {});                 // every attempt, solved or not (playtest telemetry)
            if (!state.edOpen) return;
            const task = state.edTask || state.tasks[state.taskIdx];
            if (!task) return;
            const code = (elEdArea.value || "");

            const fail = function (msg) {
                if (elEdStatus) {
                    elEdStatus.className = "ed-status bad";
                    elEdStatus.textContent = msg;
                }
            };
            const okay = function (msg) {
                if (elEdStatus) {
                    elEdStatus.className = "ed-status ok";
                    elEdStatus.textContent = msg;
                }
            };

            if (!VoidOS.taskUnlocked(task.id) || state.beats > 0 || air.out) return;
            playerActed();
            /* easy: with one instrument read there is nothing to compare yet. He is
               sent to the other one, and it does not count as a miss */
            if (state.diff === "easy" && task.id === "room-interlock" && !clueOf(task).ok) {
                fail(tx("demo.goal." + gaugeLeft()));
                if (assistOn("alice")) showEditorHint("", "full");
                return;
            }
            const room = task.run ? task.run(code) : null;       // what the hall will do with it
            const diag = room ? room.diag : gradeTask(task, code);
            emitJury("verdict", { taskId: task.id, file: task.file, ok: !diag, mode: room ? room.mode : "", diag: diag,
                                  plain: diag ? Assist.plainKey(diag) : "", code: code, from: task.code, hand: !slotsOn() });

            if (diag) {
                fail(tx(diag.severity === "warning" ? "demo.ed.failRun" : "demo.ed.failBuild"));
                renderDiagnostics(task, diag);
                onTaskFailed(task, diag, room);
                return;
            }
            clearDiagnostics();
            okay(tx("demo.ed.okBuild") + task.lang);
            onTaskSolved(task, room);
        }

        function onTaskFailed(task, diag, room) {
            const prof = state.profile;
            deskPrint("bad", tx("demo.ed.buildFail") + task.file);
            /* The same lines the pane under the editor shows, so the
               scrollback keeps the reason and the player can re-read it
               after the editor is closed. Machine vocabulary, untranslated,
               same rule as ls/ps/dmesg (docs/ARCHITECTURE.md).

               The generic "check your fix" line only prints when there is
               genuinely nothing to say. A blind sentence on top of a real
               diagnostic is the plaque this replaced. */
            if (diag) {
                diagLines(task, diag).forEach(function (l) { deskPrint("bad", l.text); });
            } else {
                deskPrint("bad", tx("demo.ed.buildFailHint"));
            }
            logEvent("bad", "compile FAIL :: " + task.id +
                     (diag ? " :: " + task.file + ":" + edPad2(diag.line) + ": " + diag.msg : ""));
            /* what does not build never reached the room, and the room does not pay for it */
            const ran = !room || room.mode !== "none";
            if (ran) VoidOS.repairFailed(task.id);
            state.fails = state.fails || {};
            state.fails[task.id] = (state.fails[task.id] || 0) + 1;
            /* the hint assist: the whole explanation after the first miss, and
               he thinks it through out loud on every second one */
            if (assistOn("alice")) {
                showEditorHint("", "full");
                if (state.fails[task.id] % 2 === 0) sayStageHint(task);
            }
            /* the room takes the damage the bug describes */
            const kind = task.id === "room-anchors" ? (room.mode === "trip" && !hallRule().soft ? "drift" : null)
                       : (room ? { worse: "ghost", trip: "flicker" }[room.mode] : TASK_GLITCH[task.id]);
            if (kind && VoidOS.spawnGlitch(kind, task.id)) {
                deskPrint("bad", [tx("demo.glitch." + kind)]);
            }
            if (ran) {
                shake(prof.shakeHard);
                if (Math.random() < prof.ghostChance) spawnGhost();
                if (Math.random() < prof.ghostChance * 0.5) spawnGhost();
            }
            if (room && ran) (task.id === "room-anchors" ? anchorAnswer : ventAnswer)(room);
            if (typeof Audio !== "undefined" && Audio.playGlitch) {
                try { Audio.playGlitch(0.9); } catch (e) {}
            }
        }

        function onTaskSolved(task, room) {
            const prof = state.profile;
            elEditor.classList.add("solved");
            // print the simulated success log into the main screen
            deskPrint("ok", tx("demo.ed.buildOk") + task.file + "  ::  ok");
            let told = task.success || [];
            if (room) told = [told[0]].concat(room.lines, told[told.length - 1]);      // the steps are the ones he wrote
            told.forEach(function (l) { deskPrint("sys", l); });
            deskPrint("lore", taskField(task, "lore") || tx("demo.ed.loreFallback"));
            logEvent("ok", "solved :: " + task.id);
            /* and the room answers, on camera: the beat is armed before the
               world changes, so the fixture still looks as it did */
            const beat = task.id === "room-lamp" && airRule().still ? LAMP_ALONE : TASK_BEATS[task.id];
            const whisper = { "room-lamp": 1, "room-fog": 2, "room-interlock": 3, "room-door": 4 }[task.id];
            const word = function () {
                sayScript("whisper.stage" + whisper);
                if (hasScript()) VoidOS.world.heard = Object.assign({}, VoidOS.world.heard, { whisper: true });
            };
            air.word = beat && beat.kind === "power" ? word : null;          // she speaks when he can hear her again
            if (task.id === "room-fog") ventCurrent();
            if (beat) {
                playRoomReactionBeat(Object.assign({}, beat, {
                    wait: true, fromFog: VoidOS.world.fog, fromH: (VoidOS.world.room || {}).h,
                    fromSmoke: VoidOS.world.smoke, fromVent: VoidOS.vent(), track: room && room.track, steps: room && room.steps
                }, task.id === "room-anchors" ? anchorNow() : {}, {
                    after: task.secret ? afterSecret : function () { airWord(); neikonReact(task.id); if (task.id === "room-lamp") airStarted(); }
                }));
            }
            VoidOS.repairDone(task.id, task.file);
            /* the lamp's line is the fans' line too: on hard they come up, backwards */
            if (task.id === "room-lamp") { air.wait = true; air.from = Infinity; VoidOS.world.smoke = Vent.AIR[state.diff].start; }
            VoidOS.applyEffect(task.effect);
            if (whisper && !air.word) setTimeout(word, 1100);
            if (beat) {
                setTimeout(function () {
                    if (state.edOpen) closeEditor();
                    try { VoidScene.beatGo(); } catch (e) {}
                }, 900);
            }
            if (!task.secret) state.progress.tasksSolved++;
            /* a fast player: what was still waiting from earlier stages is not said late */
            VoiceQueue.purge(["whisper", "react", "read"]);
            /* Count what the world says is repaired rather than blindly
               stepping the pointer. `edit <path>` lets a region be solved
               out of order — docs/GAME.md says the quest chain deliberately
               skips ahead — and `state.taskIdx++` would then have counted a
               task the player never touched, both in the end-of-run report
               and in the "everything is clean" check. */
            state.taskIdx = solvedCount();
            // walkthrough — first successful compile = "compile", second = "compile2"

            emitJury("task_solved", { taskId: task.id, solved: state.progress.tasksSolved });

            /* Neikon says what he sees once he has seen it (the beat's
               `after`); a region with no fixture to watch, straight away.
               Alice's voice belongs to the logs and to recover.sh. */
            if (!beat) setTimeout(function () { neikonReact(task.id); }, 900);

            if (task.secret) {
                /* not one of the seven: nothing about what is left to fix */
            } else if (state.taskIdx >= state.tasks.length) {
                deskPrint("ok", tx("demo.ed.allDone"));
                deskPrint("ok", [tx("demo.ed.allDoneHint_plain")]);
            } else {
                deskPrint("sys", tx("demo.ed.nextHint"));
                deskPrint("sys", [tx("demo.ed.nextHint_plain")]);
            }
            // auto-close editor after solving so player sees the success log
            if (!beat) setTimeout(function () {
                if (state.edOpen) closeEditor();
            }, 1200);
        }

        /* The first light is on: a word from her, then what she remembers — on
           a card, his to close (THE JOURNAL keeps it). */
        function afterSecret() {
            saveNow();
            let shown = false, tries = 0;
            coreAfter = Math.max(coreAfter, performance.now() + 14000);      // the core's own pieces let this one go first
            const card = function () {
                if (shown || !voidActive || state.stage !== "desk") return;
                /* another card or the pause is up: when that is closed */
                if (!canJournal()) { if (++tries < 40) setTimeout(card, 700); return; }
                shown = true;
                openJournal("lore");
            };
            if (typeof VoiceQueue !== "undefined") VoiceQueue.stop(200);      // nothing older talks over this
            const held = cyc() && VoidOS.world.memoryAnchor;                   // CYCLE 42: and a word about the trace
            sayScript("sec.done", { desk: true, onEnd: function () {
                if (held) sayScript42("c42.anchor", "alice", { onEnd: function () { setTimeout(card, 500); } }); else setTimeout(card, 400);
            } });
            setTimeout(card, held ? 16000 : 8000);
        }

        /* the answer to what the player just did: an inspection line; in the
           room its subtitle goes up when the voice does */
        function neikonReact(key) {
            const text = tx("demo.react." + key);
            if (!text || text === "demo.react." + key) return;
            deskPrint("ai", "// " + text);
            neikonLast = "";
            neikonSay(text, true, "neikon", {
                priority: "inspection", tag: /^room-/.test(key) ? "react" : "",
                onStart: function () { if (state.stage === "void") showVoidText([text]); }
            });
        }

        /* ------------------------------------------------------------ */
        /*  ALICE VOICE                                                 */
        /* ------------------------------------------------------------ */
        /* Her lines are story lines in the one queue: they wait for nothing
           to finish but the line before, and nothing low cuts them.
           A studio recording of the line still wins (AliceVoice plays it);
           without one, her take shipped with the project (23-voice-cache.js)
           plays from disk — on any host, in every language — and only then
           the server or the browser's synthesizer. opts.onEnd runs once,
           when she is done or the line was dropped. */
        function speakAsAlice(text, opts) {
            const o = Object.assign({}, opts || {});
            const userOnEnd = o.onEnd;
            delete o.onEnd;
            let ended = false;
            const end = function () {
                if (ended) return;
                ended = true;
                elRoot.classList.remove("speaking");
                if (userOnEnd) { try { userOnEnd(); } catch (e) {} }
            };
            const loc = (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
            const recorded = !!(o.clip && typeof VOICE_CLIPS !== "undefined" && VOICE_CLIPS[loc] && VOICE_CLIPS[loc][o.clip]);
            VoiceQueue.say({
                text: text, who: "alice", noTake: recorded,
                opts: { gain: o.volume != null ? o.volume : 1, reverb: 0.12 },
                fallback: "alice", aliceOpts: o, gapAfter: o.gapAfter,
                priority: o.priority || "story_critical",
                onStart: function (played) {
                    if (!played) return;
                    elRoot.classList.add("speaking");
                    if (typeof Audio !== "undefined" && Audio.playGlitch) {
                        try { Audio.playGlitch(1.6); } catch (e) {}
                    }
                },
                onEnd: end, onDrop: end
            });
        }


        /* ------------------------------------------------------------ */
        /*  END RUN                                                     */
        /* ------------------------------------------------------------ */
        /* the words of the end screen; again when the language changes */
        function paintEnd(result, opts) {
            const key = { cliff: "cliff", win: "win", partial: "partial", walked_away: "walked" }[result] || "lose";
            const won = key === "cliff" || key === "win";
            const fill = function (s) {
                return s.replace("{n}", String(state.taskIdx)).replace("{total}", String(state.tasks.length))
                        .replace("{N}", String((VoidOS.world && VoidOS.world.wakes) || Depth.FIRST_WAKE + 1));
            };
            const kept = key === "cliff" && !!cyc() && Cycle.ending(VoidOS.world) === "anchor", alt = kept ? ".anchor" : "";
            const badge = document.getElementById("dgEndBadge");
            if (badge) {
                badge.hidden = !kept;
                badge.firstElementChild.textContent = kept ? tx("demo.c42.badge") : "";
                badge.lastElementChild.textContent = kept ? tx("demo.c42.badgeSub") : "";
            }
            if (elEndTitle) {
                elEndTitle.textContent = fill(txd("demo.end." + key + ".title" + alt));
                elEndTitle.parentElement.classList.toggle("win",  won);
                elEndTitle.parentElement.classList.toggle("lose", !won);
            }
            if (elEndSub) elEndSub.textContent = fill(txd("demo.end." + key + ".sub" + alt));
            const deep = document.getElementById("dgEndDepth");
            if (deep) {
                deep.innerHTML = "";
                deep.className = "dg-end-depth " + state.diff;
                deep.hidden = key !== "cliff";
                if (key === "cliff") endDepth(deep);
            }
            if (elEndLog) {
                const beats = reportBeats(state.profile);
                if (key !== "cliff") {
                    beats.push(tx("demo.end." + key + ".tag"));
                    beats.push(tx("demo.end." + key + ".body" + (key !== "lose" ? "" : opts.reason === "fear" ? "_fear" : opts.reason === "sanity" ? "_sanity" : "_broken")));
                }
                elEndLog.textContent = beats.join("\n").trim();
            }
        }
        /* What this difficulty leaves him with: a torn page, seven questions or
           seven answers, and where the rest of it is told. */
        function endDepth(box) {
            const diff = state.diff;
            box.appendChild(jrEl("h3", "", tx("demo.end.depth.head." + diff)));
            if (diff === "easy") box.appendChild(jrEl("p", "", tx("demo.end.depth.easy")));
            else {
                const ol = jrEl("ol");
                for (let n = 1; n <= Depth.OF; n++) ol.appendChild(jrEl("li", "", tx("demo.core." + diff + "." + n)));
                box.appendChild(ol);
            }
            box.appendChild(jrEl("p", "next", tx("demo.end.depth.next." + (cyc() && Cycle.ending(VoidOS.world) === "anchor" ? "anchor" : diff))));
        }
        function endRun(result, opts) {
            /* The run ends once. `state.ended` was written but never read,
               and corruption is clamped at 100 in VoidOS while still emitting
               a delta on every later corrupt() call — so the onChange branch
               that watches for >= 100 re-entered here on every further
               anomaly and replayed the whole scare: more ghosts, more shakes,
               and ALICE's line starting again on top of itself. That is the
               "her phrase plays twice" report. */
            if (state.ended) return;
            opts = opts || {};
            state.ended = true;
            emitJury("end", { result: result, reason: opts.reason || "" });
            if (state.decayTimer) { clearInterval(state.decayTimer); state.decayTimer = null; }
            if (state.fearTimer)  { clearInterval(state.fearTimer);  state.fearTimer  = null; }
            const prof = state.profile;
            // five results now: "win" (all tasks + healthy), "partial" (some
            // tasks fixed but bailed early), "walked_away" (exit / no tasks),
            // "lose" (sanity/fear blew up), "abandoned" (closed early).
            const cliff = result === "cliff";
            const won   = result === "win" || cliff;
            const half  = result === "partial";
            const walk  = result === "walked_away";
            const lost  = result === "lose";

            // For losing endings we run a heavy scare sequence BEFORE the
            // end stage shows — the right meter actually punishes the player
            // visually for letting it climb.
            if (lost) {
                playBadEndingScare(opts.reason || "broken");
            } else if (walk) {
                playWalkAwayScare();
            }

            // Remember last result for live re-render on locale change
            state.lastEnd = { result: result, opts: opts };

            const showEndStage = function () {
                paintEnd(result, opts);
                gotoStage("end");
            };

            // For losing endings we wait for the scare to play out a bit
            // before flipping to the end stage so the player feels the
            // crash, not just sees a screen.
            if (lost) setTimeout(showEndStage, 1900);
            else      showEndStage();
        }

        /* ------------------------------------------------------------ */
        /*  BAD-ENDING SCARE                                            */
        /*  Triggered when sanity hits 0 or fear hits 100. Heavier than */
        /*  anything else in the demo — multiple ghosts, deep red       */
        /*  flashes, full-screen shake, optional whisper on HARD.       */
        /* ------------------------------------------------------------ */
        function playBadEndingScare(reason) {
            if (!elRoot) return;
            elRoot.classList.add("bad-ending");
            elRoot.classList.add("fear-100");
            // flood the room with ghosts — 6 in a quarter-second burst
            try {
                for (let i = 0; i < 6; ++i) {
                    setTimeout(spawnGhost, i * 60 + Math.random() * 80);
                }
            } catch (e) {}
            // hard shake + repeated glitch bursts
            shake(true);
            try { Audio.playGlitch(1.6); } catch (e) {}
            setTimeout(function () { shake(true); try { Audio.playGlitch(1.2); } catch (e) {} }, 280);
            setTimeout(function () { shake(true); try { Audio.playGlitch(1.6); } catch (e) {} }, 620);
            setTimeout(function () { shake(true); try { Audio.playGlitch(0.9); } catch (e) {} }, 1100);
            // floor the terminal with horror printouts (translated)
            deskPrint("bad", tx("demo.scare.kpanic"));
            deskPrint("bad", tx("demo.scare.alice1"));
            deskPrint("bad", tx("demo.scare.kernStat")
                            .replace("{s}", String(Math.round(state.sanity)))
                            .replace("{f}", String(Math.round(state.fear))));
            setTimeout(function () { deskPrint("bad", tx("demo.scare.alice2"));  }, 700);
            setTimeout(function () { deskPrint("bad", tx("demo.scare.kernEnd")); }, 1200);
            // HARD only: heavy whisper through speech synthesis
            if (state.profile && state.profile.voice && AliceVoice && AliceVoice.available) {
                try {
                    speakAsAlice(tx("demo.scare.voice"), { pitch: 0.25, rate: 0.6, volume: 0.8, clip: "demo.scare.voice" });
                } catch (e) {}
            }
        }

        function playWalkAwayScare() {
            if (!elRoot) return;
            // a smaller "ghost of regret" — three slow ghosts, no shake,
            // a single low whisper if voice is enabled. We want it to feel
            // *quiet* and *cold*, not loud.
            try {
                setTimeout(spawnGhost, 60);
                setTimeout(spawnGhost, 360);
                setTimeout(spawnGhost, 720);
            } catch (e) {}
            deskPrint("warn", tx("demo.walk.alice"));
            deskPrint("sys",  tx("demo.walk.sys"));
            if (state.profile && state.profile.voice && AliceVoice && AliceVoice.available) {
                try { speakAsAlice(tx("demo.walk.voice"), { pitch: 0.42, rate: 0.7, volume: 0.7, clip: "demo.walk.voice" }); } catch (e) {}
            }
        }

        /* boot the engine */
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", init);
        } else {
            init();
        }

        /* Live re-render of every dynamic demo string when the slide-deck
           locale changes (applyLocale() in the deck calls this).  Static
           HTML labels are already updated by applyLocale() via the
           data-i18n attributes; here we cover the runtime-set strings:
           - the HUD hint text
           - the input placeholder (already handled by data-i18n-placeholder
             but we double-check in case the DOM mutation missed it)
           - the end-stage title/sub/log if we are currently on it
           - the prompt placeholder
           - any boot-stage lines (only matters during the 2-sec boot
             window; for completeness we just clear and reinject) */
        function syncLocale() {
            try {
                // The filesystem is the script, so switching language has to
                // rewrite the files themselves — otherwise the player flips to
                // Tajik and readme.txt is still talking to them in Russian.
                try { VoidOS.relocalize(); } catch (e) { /* not booted yet */ }
                refreshDeskPanels();
                Assist.paint();
                // Refresh input placeholder defensively.
                if (elTermIn) elTermIn.placeholder = tx("demo.desk.placeholder");
                // If the editor is open, refresh task title & default hint
                // line so they switch language without the player having to
                // reopen the editor.
                if (state.edOpen) {
                    const task = state.edTask || state.tasks[state.taskIdx];
                    if (task) {
                        if (elEdTitle) elEdTitle.textContent = taskField(task, "title");
                        // Re-render whichever hint variant is currently shown
                        if (state.edDiag) showDiagnostics(false);
                        else if (state.edHintShown) showEditorHint("", state.edHintDepth);
                        else if (elEdHint) elEdHint.innerHTML = '<span class="ed-how">' + editorPrompt() + "</span>";
                        renderMemo();
                        closeSlot();
                        refreshGutter();
                    }
                }
                // If we are on the end stage, re-render the result panel in
                // the new locale without re-running the scare.
                if (state.stage === "end" && state.lastEnd) {
                    paintEnd(state.lastEnd.result, state.lastEnd.opts || {});
                }
            } catch (e) { /* ignore */ }
        }

        return {
            open:  open,
            resume: resumeRun,
            close: close,
            syncSettings: function () { /* the quick-fx mirror lived in the old HUD */ },
            syncLocale:   syncLocale
        };
    })();

    window.__openDemoGame  = DG.open;
    window.__resumeDemoGame = DG.resume;
    window.__closeDemoGame = DG.close;
    window.__demoSyncSettings = DG.syncSettings;
    window.__demoSyncLocale   = DG.syncLocale;
    /* legacy hooks (anything still calling the old playground API
       just opens the new demo so nothing breaks) */
    window.__runLeakDemo   = function () { DG.open(); };
    window.__resetLeakDemo = function () { /* no-op */ };
    window.__runPlayground = function () { DG.open(); };
    window.__resetPlayground = function () { /* no-op */ };
    window.__pgTab         = function () { /* no-op */ };
    window.__pgVoiceToggle = function () { /* no-op */ };

    /* ============================================================
       SLIDE ROUTER
       ============================================================ */
    const stageEl   = document.getElementById("stage");

    window.addEventListener("beforeunload", function (e) {
    if (window.__demoActive) {
        e.preventDefault();
        e.returnValue = "";
    }
});
