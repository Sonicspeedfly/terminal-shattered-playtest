/* ============================================================
   TERMINAL: SHATTERED — CYCLE 42, the fourth difficulty
   ------------------------------------------------------------
   The same hall one turn of the loop later. Everything here is on only
   while Cycle.on() is true, and that is only between startGame("cycle42")
   and the next start of any other mode: Safe Mode, Standard and Bare Core
   never read a number, a file or a text from this module.

     the numbers   what has shifted since last time (RULE, GAUGES, …)
     the lock      how the card on the choice screen opens (ts_cycle42)
     the ladder    seven regions and the node outside them, in the language
                   he picks himself: py, cpp or c
     the disk      files that exist only here, some of them hidden
     the texts     js/core/10e-cycle42.js; text() lays them over the game's

   How a repair is judged. The file is run (05g-run.js) against the numbers
   of this turn, and what counts is what it did: which way the partition
   went for a dozen pressures, what the lock was handed, in which order the
   frames came out. Any spelling that does it is a repair. No message here
   prints the number it wanted: that one has to be found.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Cycle = (function () {
        const ID = "cycle42", N = 42, CODE = "42", KEY = "ts_cycle42";
        const LANGS = { py: "PYTHON", cpp: "C++", c: "C" }, LANG_NAME = { py: "Python", cpp: "C++", c: "C" };

        /* ---- what has shifted ------------------------------------------- */
        const FOG     = { start: 0.12, pass: 0.025, n: 4 };       // the data sheet still says 0.030, sensors.log knows better
        const GAUGES  = { pressure: 4.5, vent: 4.2 };             // what the needle shows; the needle reads high by ERROR
        const ERROR   = 0.4;
        const LEAF    = { path: [60, 74, 88, 95, 96, 97], need: 96 };      // how whole the door gets, turn after turn; never 100
        const RING    = { of: 9, from: 4 };                       // the tape of the recorder is a ring, and it does not begin at 0
        const ANCHORS = ["anchor06", "anchor13", "anchor29"], DEAD = "anchor21";
        const SHIFT   = 9;                                        // the calibration, on the cabinet behind the east wall
        const NICHE_W = 22;                                       // room.width from which the cabinet stands in the hall
        const ECHO    = 2758;                                     // 27 on the cabinet, 58 in /etc/core/.pulse_watch
        const CIPHER  = { shift: 5, words: ["слух", "murmur", "cke[", "ьгкьгк"] };       // МЖОР, HPMHPM, and the other keyboard layout
        const HIDDEN  = ["/home/operator/.snapshot_diff", "/etc/core/.pulse_watch"];
        const SHARDS  = ["desk_biometrics", "kitchen_mic_fragment", "acoustic_calib", "hallway_echo",
                         "spark_draft_v0", "foreign_resonance", "core_sacrifice"];
        const SPOOL   = "/var/spool/memory/";

        /* ---- the run ---------------------------------------------------- */
        let run = null;                       // { lang, how, skip } while this mode is being played
        function enter(o) {
            o = o || {};
            run = { lang: LANGS[o.lang] ? o.lang : "py", how: o.how || how() || "key", skip: !!o.skip };
            return run;
        }
        function leave() { run = null; }

        /* ---- the lock on the card --------------------------------------- */
        let kept = null;                      // for a browser that refuses to store
        function read() {
            try {
                const s = JSON.parse(localStorage.getItem(KEY) || "null");
                if (s && /^(played|key)$/.test(s.how)) return s;
            } catch (e) {}
            return kept;
        }
        /* the first way in is the one the report names: a key does not turn
           into «played» later, nor the other way round */
        function unlock(way) {
            if (read()) return false;
            kept = { how: way === "key" ? "key" : "played", at: Date.now() };
            if (!window.__dgNoSave) { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) {} }
            return true;
        }
        /* a run finished before this mode existed counts as well */
        function open() {
            if (read()) return true;
            const s = typeof SaveGame !== "undefined" ? SaveGame.info() : null;
            if (s && s.done && s.diff !== ID) { unlock("played"); return true; }
            return false;
        }
        function how() { const s = read(); return s ? s.how : ""; }
        function tryKey(word) {
            if (String(word || "").replace(/\s+/g, "") !== CODE) return false;
            unlock("key");
            return true;
        }

        /* ---- the texts -------------------------------------------------- */
        /* the mode's own wording of a key, or null: then the game's stands */
        function text(loc, key) {
            if (typeof CYCLE_TEXT === "undefined") return null;
            const own = CYCLE_TEXT[loc] || {}, near = loc === "tj_col" ? CYCLE_TEXT.tj || {} : {};
            const v = own[key] != null ? own[key] : near[key] != null ? near[key] : CYCLE_TEXT.ru[key];
            return v == null ? null : v;
        }
        /* the same for the machine's files. The old notebook keeps his words in
           every language; only the word on the lock and the last page are new */
        function osText(loc, key, table) {
            const own = text(loc, key);
            if (own != null) return own;
            if (!table) return null;
            /* one scratch more than there was, in whatever language the box is */
            if (key === "plate.fusebox") return (table[key] || "").replace(/\|([^|\n]+)\|/, "|$1|$1|") || null;
            if (key !== "note.old") return null;
            const was = table["note.old@hard"] || table["note.old"] || "";
            return was.replace(/(:\s{2,})(\S+)/, function (_, gap, word) {
                return gap + (/[А-Яа-я]/.test(word) ? "МЖОР" : "HPMHPM");
            }) + "\n\n" + text(loc, "note.old.page9");
        }
        /* a line whose wording is this mode's has no recording: the subtitle
           stands as long as it takes to read, over the quiet sign of the bus */
        function silent(id, words) {
            if (!run || typeof CYCLE_TEXT === "undefined") return false;
            const loc = (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
            if (id && CYCLE_TEXT.lines[String(id).replace(/@\w+$/, "")]) return true;
            const s = String(words || "").trim();
            return !!s && Object.keys(CYCLE_TEXT.lines).some(function (k) { return text(loc, k) === s; });
        }
        function shard(loc, n) {
            const set = CYCLE_TEXT.shards[loc] || CYCLE_TEXT.shards[loc === "tj_col" ? "tj" : ""] || CYCLE_TEXT.shards.ru;
            return set[n - 1];
        }
        function shardFile(n) { return SPOOL + SHARDS[n - 1] + ".mem"; }

        /* ============================================================
           THE GRADERS
           ============================================================ */
        function rowsOf(raw) { return String(raw || "").split("\n"); }
        /* the first line of the code (not of a comment) that matches */
        function lineOf(raw, re) {
            const rows = rowsOf(raw);
            for (let i = 0; i < rows.length; i++) {
                if (re.test(rows[i].replace(/#.*$|\/\/.*$|\/\*.*?\*\//g, ""))) return i + 1;
            }
            return 1;
        }
        /* a diagnostic in the shape of the build pane (06-demo.js, dg) */
        function say(raw, at, severity, flag, msg, plain, lang, more) {
            const line = typeof at === "number" ? at : lineOf(raw, at), row = rowsOf(raw)[line - 1] || "";
            return Object.assign({ line: line, col: (/\S/.exec(row) || { index: 0 }).index + 1, text: row, severity: severity, flag: flag || null,
                                   msg: msg, plain: "c42." + plain, fn: lang === "PYTHON" ? "<module>" : "main" }, more || {});
        }
        /* it did not build, or stopped on a name that is not there */
        function broken(raw, r, lang) {
            const e = r.err;
            if (!e || e.type === "hang" || e.past) return null;
            const kind = { comma: "comma", run: "name" }[e.type] || "syntax";
            return say(raw, e.line || 1, "error", null, kind === "comma" ? "a decimal is written with '.', not ','" : e.msg, kind, lang);
        }
        function calls(r, re) { return r.log.filter(function (x) { return x.do === "call" && re.test(x.name); }); }
        const yes = function () { return 0; };

        /* 1. the lamp: a word in its file, and a bus that has current */
        function lamp(src, raw) {
            const get = function (k) { const m = new RegExp("(?:^|\\n)[ \\t]*" + k + "[ \\t]*=[ \\t]*(\\S+)", "i").exec(src); return m ? m[1].toLowerCase() : ""; };
            const power = get("power"), bus = get("bus"), L = "ROOM-CFG";
            if (power === "disabled") return say(raw, /power\s*=/i, "error", null, "'power' is 'disabled'; refusing to bring lamp1 up", "lampPower", L);
            if (power !== "enabled") return say(raw, /power\s*=/i, "error", null, "unknown value for key 'power'", "lampWord", L,
                { notes: [{ line: lineOf(raw, /power\s*=/i), col: 1, msg: "valid values: enabled, disabled" }] });
            if (bus === "a") return say(raw, /bus\s*=/i, "error", null, "lamp1: bus 'A' carries no voltage; relay dropped out", "lampBus", L);
            if (bus !== "b") return say(raw, /bus\s*=/i, "error", null, "lamp1: there is no such bus on this board", "lampBus", L);
            return null;
        }

        /* 2. the fans: Vent of 05g-run.js with the numbers of this turn */
        function fog(code) { return Vent.read(code, this.lang, FOG); }

        /* 3. the partition. Run for a row of readings of the needle: it has to
           let go below the limit and hold above it, with the error taken off */
        function interlock(lang) {
            return function (src, raw) {
                const g = (typeof VoidOS !== "undefined" && VoidOS.world.gauges) || GAUGES, edge = g.vent + ERROR;
                const go = function (needle) {
                    const r = RoomCode.run(raw, lang, { room_pressure: function () { return needle; }, interlock_release: yes, interlock_hold: yes }, null);
                    const did = calls(r, /^interlock_/).map(function (x) { return x.name.replace("interlock_", ""); });
                    return { r: r, did: did.length === 1 ? did[0] : did.length ? "both" : "none" };
                };
                const now = go(g.pressure), bad = broken(raw, now.r, lang);
                if (bad) return bad;
                if (now.r.err) return say(raw, now.r.err.line || 1, "error", "-Wroom-loop", "the check never comes to an end", "hang", lang);
                const at = /\bif\b|\?/, seen = [];
                for (let p = 0; p <= 200; p++) seen.push(go(p * 0.05).did);
                if (seen.concat(now.did).some(function (x) { return x === "none" || x === "both"; })) {
                    return say(raw, at, "warning", "-Wroom-logic", "one check, one answer: either release() or hold()", "lockBoth", lang);
                }
                const shut = ["interlock: " + now.did, "partition: " + (now.did === "hold" ? "4 panels standing" : "relief valve open, panels jammed")];
                const low = seen[2], high = seen[198];
                if (low === "hold" && high === "release") {
                    return say(raw, at, "warning", "-Wroom-logic", "the partition is let go when the pressure is too high and held when it is safe", "lockSign", lang, { run: shut });
                }
                if (low === high) {
                    return say(raw, /PRESSURE_LIMIT\s*=/, "warning", "-Wroom-literal",
                               low === "hold" ? "the partition is held at any pressure; no limit is that low" : "the partition is let go at any pressure; nothing is being checked",
                               "lockLimit", lang, { run: shut });
                }
                const T = seen.indexOf("hold") * 0.05;                     // the needle from which it holds
                const close = function (v) { return Math.abs(T - v) < 0.075; };
                if (close(edge) && go(edge - 0.05).did === "release" && go(edge + 0.05).did === "hold") return null;
                if (close(g.vent)) {
                    return say(raw, /real\s*=|pressure\s*\(/, "warning", "-Wroom-literal", "the needle is believed as it is; the instrument has an error on record", "lockRaw", lang, { run: shut });
                }
                if (close(g.vent - ERROR)) {
                    return say(raw, /real\s*=|SENSOR_ERROR/, "warning", "-Wroom-logic", "the error of the instrument is counted twice instead of taken off", "lockTwice", lang, { run: shut });
                }
                return say(raw, /PRESSURE_LIMIT\s*=/, "warning", "-Wroom-literal", "the threshold does not agree with the valve and the sensor journal", "lockLimit", lang, { run: shut });
            };
        }

        /* 4. the airlock. The leaf gets more whole with every turn, up to a point;
           it is to be held once, when it is whole enough, and then left alone */
        function door(lang) {
            return function (src, raw) {
                let turn = 0, leaf = 0;
                const held = [];
                const r = RoomCode.run(raw, lang, {
                    door_sync: function () { leaf = LEAF.path[Math.min(turn++, LEAF.path.length - 1)]; return leaf; },
                    door_hold: function () { held.push(leaf); return 0; }, door_retry: yes
                }, null);
                const bad = broken(raw, r, lang);
                if (bad) return bad;
                const at = /door[._]hold/, loop = r.err ? r.err.line || 1 : 0;
                if (!turn) return say(raw, /\bwhile\b|\bfor\b|door/, "warning", "-Wroom-logic", "the leaf is never read: door0 has to be synced first", "doorSync", lang);
                if (held.length && held[0] < LEAF.need) {
                    return say(raw, /WHOLE\s*=|door[._]hold/, "warning", "-Wroom-literal", "the leaf is grabbed torn: " + held[0] + "% is not a door yet", "doorEarly", lang,
                               { run: ["door0: hold at " + held[0] + "%", "door0: tore, starting over"] });
                }
                if (r.err && !held.length) {
                    return say(raw, /WHOLE\s*=/, "warning", "-Wroom-literal", "the leaf never gets that whole; the loop waits for ever", "doorNever", lang,
                               { run: ["door0: sync ... " + LEAF.path[LEAF.path.length - 1] + "%", "door0: sync ... " + LEAF.path[LEAF.path.length - 1] + "%", "watchdog: doorctl killed after 4000 turns"] });
                }
                if (r.err || held.length > 1) {
                    return say(raw, loop || at, "warning", "-Wroom-loop", "the leaf is held, and the loop goes on: door0 is grabbed again and again", "doorLoop", lang,
                               { run: ["door0: hold", "door0: hold", "door0: hold ...", "watchdog: doorctl killed after 4000 turns"] });
                }
                if (!held.length) return say(raw, at, "warning", "-Wroom-logic", "the loop is over and nobody holds the leaf", "doorNobody", lang);
                return null;
            };
        }

        /* 5. the recorder: nine frames of a ring, oldest first, none lost */
        function sessions(lang) {
            return function (src, raw) {
                let kept = null, past = false;
                const at = /history\s*(=|\[|\.|\+)/;
                const r = RoomCode.run(raw, lang, {
                    vault_frames: function () { return RING.of; },
                    vault_session: function (k) {
                        if (Number.isInteger(k) && k >= 0 && k < RING.of) return "frame" + k;
                        past = true;
                        return null;
                    },
                    core_remember: function (list) { kept = Array.isArray(list) ? list.slice() : [list]; return 0; }
                }, null);
                const bad = broken(raw, r, lang);
                if (bad) return bad;
                if (r.err) return say(raw, r.err.line || 1, "error", r.err.past ? "-Warray-bounds" : "-Wroom-loop", r.err.past ? r.err.msg : "the loop never ends", r.err.past ? "bounds" : "hang", lang);
                if (!kept) return say(raw, /core[._]remember/, "warning", "-Wroom-logic", "the core was handed nothing to remember", "tapeNone", lang);
                if (past) return say(raw, /vault[._]session/, "warning", "-Warray-bounds", "the head runs off the tape; the tape is a ring", "bounds", lang);
                const got = kept.filter(function (x) { return x != null; }), lost = RING.of - got.filter(function (x, i) { return got.indexOf(x) === i; }).length;
                const holes = kept.slice(0, got.length).some(function (x) { return x == null; });
                if (lost > 0) return say(raw, at, "warning", "-Wroom-index", "the frames are written over each other", "tapeOver", lang,
                                         { run: ["blackbox: " + RING.of + " frames on the tape", "core: history restored — " + (RING.of - lost) + ", lost " + lost] });
                if (holes || got.length !== RING.of) return say(raw, at, "warning", "-Wroom-index", "the list has a hole or a frame too many in it", "tapeOver", lang);
                for (let i = 0; i < RING.of; i++) {
                    if (got[i] !== "frame" + (RING.from + i) % RING.of) {
                        return say(raw, /START\s*=/, "warning", "-Wroom-bound", "all frames are there, and the story begins in the middle", "tapeStart", lang,
                                   { run: ["blackbox: " + RING.of + " frames on the tape", "core: time runs backwards at the seam"] });
                    }
                }
                return null;
            };
        }

        /* 6. the pylons: Anchors of 05g-run.js. The journal names four, and the
           fourth is a stump: that one it does not call unknown, only dead */
        function anchors(code) {
            const r = Anchors.read(code, this.lang, ANCHORS), d = r.diag;
            if (d && d.msg.indexOf("'" + DEAD + "'") === 0) {
                d.msg = "'" + DEAD + "' does not answer: the drive behind this name is dead";
                r.lines = (r.lines || []).map(function (l) { return l.replace(DEAD + "  ENOENT", DEAD + "  EHOSTDOWN").replace("no such anchor", "no answer"); });
                d.run = r.lines;
            }
            return r;
        }

        /* 7. the lock: three numbers, in order, each moved by the calibration */
        function override(lang) {
            const NUMS = ANCHORS.map(function (a) { return +a.replace(/\D/g, ""); });
            return function (src, raw) {
                const got = [];
                let commits = 0, late = false;
                const r = RoomCode.run(raw, lang, {
                    lock_push: function (v) { if (commits) late = true; got.push(v); return 0; }, lock_commit: function () { commits++; return 0; }
                }, null);
                const bad = broken(raw, r, lang);
                if (bad) return bad;
                const told = got.slice(0, 4).map(function (v, i) { return "lock: key " + (i + 1) + " received"; });
                if (r.err && r.err.past) return say(raw, /lock[._]push/, "warning", "-Warray-bounds", "the loop runs past the end of 'KEYS'", "bounds", lang, { run: told.concat(["lock: garbage on the bus, jammed"]) });
                if (r.err) return say(raw, r.err.line || 1, "warning", "-Wroom-loop", "the loop never ends", "hang", lang);
                if (got.length < NUMS.length) {
                    return say(raw, /\bfor\b|\bwhile\b|lock[._]push/, "warning", "-Wroom-bound", "the lock was handed " + got.length + " of " + NUMS.length + " keys", "keysFew", lang, { run: told.concat(["lock: sequence incomplete"]) });
                }
                if (got.length > NUMS.length || late) return say(raw, /lock[._]push/, "warning", "-Wroom-bound", "the lock was handed more than it asked for", "keysMany", lang);
                const by = NUMS.map(function (n, i) { return Math.round((got[i] - n) * 1e6) / 1e6; });
                if (by.some(function (d) { return d !== by[0]; })) return say(raw, /KEYS/, "warning", "-Wroom-coherence", "the numbers are not the living pylons in order", "keysWho", lang, { run: told.concat(["lock: keys rejected"]) });
                if (!commits) return say(raw, /lock[._]commit/, "warning", "-Wroom-logic", "the keys are in and nobody turned them: commit() is missing", "keysCommit", lang);
                if (by[0] !== SHIFT) {
                    return say(raw, /SHIFT\s*=/, "warning", "-Wroom-literal", by[0] === 0 ? "the keys go in raw; the lock takes only calibrated ones" : "the calibration is not the one the lock was set up with",
                               "keysShift", lang, { run: told.concat(["lock: 3 keys, none recognised"]) });
                }
                return null;
            };
        }

        /* 8. the node outside the seven: tune the echo, and keep instead of drop */
        function shadow(lang) {
            return function (src, raw) {
                let tuned = false, tries = 0, dropped = false, kept = false, glow = 0;
                const keep = function () { if (tuned) kept = true; return 0; };
                const r = RoomCode.run(raw, lang, {
                    operator_is_here: function () { return true; }, room_glow: function (v) { glow = v; return 0; }, room_dark: yes,
                    echo_tune: function (k) { tries++; tuned = tries <= 3 && k === ECHO; return tuned; },
                    echo_drop_memory: function () { dropped = true; return 0; },
                    echo_commit_memory_anchor: keep, commit_memory_anchor: keep
                }, null);
                const bad = broken(raw, r, lang);
                if (bad) return bad;
                if (r.err) return say(raw, r.err.line || 1, "warning", "-Wroom-loop", "the loop never ends", "hang", lang);
                if (!(glow > 0)) return say(raw, /warmth|glow/, "warning", "-Wroom-literal", "the lamp worked before this edit; it is dark now", "echoLamp", lang);
                if (tries > 3) return say(raw, /tune/, "warning", "-Wroom-logic", "too many keys in a row; the echo has gone quiet", "echoKey", lang, { run: ["echo: knock, knock, knock ...", "echo: no longer listening"] });
                if (!tuned) return say(raw, /ECHO_KEY\s*=/, "warning", "-Wroom-literal", "nobody answers to this key", "echoKey", lang, { run: ["room: glow " + glow, "echo: silence"] });
                if (dropped) return say(raw, /drop_memory/, "warning", "-Wroom-logic", "the operator answered, and the trace was dropped", "echoDrop", lang, { run: ["echo: operator found", "echo: trace dropped. the next turn starts from nothing"] });
                if (!kept) return say(raw, /tune/, "warning", "-Wroom-logic", "the operator answered, and nobody kept what was heard", "echoDrop", lang, { run: ["echo: operator found", "echo: trace held until the next reset"] });
                return null;
            };
        }

        /* ============================================================
           THE LADDER  —  the same eight files in three languages
           ============================================================ */
        const OUT = {
            py:  { ext: ".py",  run: function (f, n) { return "$ python3 " + f; } },
            cpp: { ext: ".cpp", run: function (f, n) { return "$ g++ -O2 " + f + " -o " + n + " && ./" + n; } },
            c:   { ext: ".c",   run: function (f, n) { return "$ gcc -O2 " + f + " -o " + n + " && ./" + n; } }
        };
        /* the head of a file: its comment in the manner of the language */
        function head(l, rows) {
            return rows.map(function (r) { return l === "py" ? "# " + r : l === "cpp" ? "// " + r : "/* " + r + " */"; }).join("\n") + "\n\n";
        }
        const CODE_OF = {
            fog: {
                py:  "density = 0.12\n\nfor i in range(3):\n    density = density + 0.030\n\nroom.set_fog(density)\n",
                cpp: "float density = 0.12f;\n\nfor (int i = 0; i < 3; i++) {\n    density = density + 0.030f;\n}\n\nroom.set_fog(density);\n",
                c:   "float density = 0.12f;\n\nfor (int i = 0; i < 3; i++) {\n    density = density + 0.030f;\n}\n\nroom_set_fog(density);\n"
            },
            interlock: {
                py:  "PRESSURE_LIMIT = 0.0\nSENSOR_ERROR = 0.0\n\nreal = room.pressure() + SENSOR_ERROR\n\nif real > PRESSURE_LIMIT:\n    interlock.release()\nelse:\n    interlock.hold()\n",
                cpp: "float PRESSURE_LIMIT = 0.0f;\nfloat SENSOR_ERROR = 0.0f;\n\nfloat real = room.pressure() + SENSOR_ERROR;\n\nif (real > PRESSURE_LIMIT) {\n    interlock.release();\n} else {\n    interlock.hold();\n}\n",
                c:   "float PRESSURE_LIMIT = 0.0f;\nfloat SENSOR_ERROR = 0.0f;\n\nfloat real = room_pressure() + SENSOR_ERROR;\n\nif (real > PRESSURE_LIMIT) {\n    interlock_release();\n} else {\n    interlock_hold();\n}\n"
            },
            doorctl: {
                py:  "WHOLE = 60\n\nwhile True:\n    leaf = door.sync()\n    if leaf >= WHOLE:\n        door.hold()\n    else:\n        door.retry()\n",
                cpp: "int WHOLE = 60;\n\nwhile (true) {\n    int leaf = door.sync();\n    if (leaf >= WHOLE) {\n        door.hold();\n    } else {\n        door.retry();\n    }\n}\n",
                c:   "int WHOLE = 60;\n\nwhile (1) {\n    int leaf = door_sync();\n    if (leaf >= WHOLE) {\n        door_hold();\n    } else {\n        door_retry();\n    }\n}\n"
            },
            sessions: {
                py:  "START = 0\nhistory = []\n\nfor i in range(vault.frames()):\n    history = [vault.session((START + i) % vault.frames())]\n\ncore.remember(history)\n",
                cpp: "int START = 0;\nstd::vector<Session> history = {};\n\nfor (int i = 0; i < vault.frames(); i++) {\n    history = { vault.session((START + i) % vault.frames()) };\n}\n\ncore.remember(history);\n",
                c:   "int START = 0;\nconst char *history[64];\n\nfor (int i = 0; i < vault_frames(); i++) {\n    history[0] = vault_session((START + i) % vault_frames());\n}\n\ncore_remember(history, vault_frames());\n"
            },
            anchors: {
                py:  "active = [\"anchor21\", \"anchor29\"]\ncount = 1\n\nfor i in range(count):\n    core.bind(active[i])\n",
                cpp: "std::vector<std::string> active = { \"anchor21\", \"anchor29\" };\nint count = 1;\n\nfor (int i = 0; i < count; i++) {\n    core.bind(active[i]);\n}\n",
                c:   "const char *active[] = { \"anchor21\", \"anchor29\" };\nint count = 1;\n\nfor (int i = 0; i < count; i++) {\n    core_bind(active[i]);\n}\n"
            },
            override: {
                py:  "KEYS = [6, 13, 29]\nSHIFT = 0\n\nfor i in range(1, len(KEYS)):\n    lock.push(KEYS[i] + SHIFT)\n\nlock.commit()\n",
                cpp: "std::vector<int> KEYS = { 6, 13, 29 };\nint SHIFT = 0;\n\nfor (size_t i = 1; i < KEYS.size(); i++) {\n    lock.push(KEYS[i] + SHIFT);\n}\n\nlock.commit();\n",
                c:   "int KEYS[] = { 6, 13, 29 };\nint SHIFT = 0;\n\nfor (int i = 1; i < 3; i++) {\n    lock_push(KEYS[i] + SHIFT);\n}\n\nlock_commit();\n"
            },
            shadow: {
                py:  "warmth = 0.82\nECHO_KEY = 0\n\nif operator.is_here():\n    room.glow(warmth)\n\n# эхо кристалла: /dev/crystal_echo\nif echo.tune(ECHO_KEY):\n    echo.drop_memory()\n",
                cpp: "float warmth = 0.82f;\nint ECHO_KEY = 0;\n\nif (operator_is_here()) {\n    room.glow(warmth);\n}\n\n// эхо кристалла: /dev/crystal_echo\nif (echo.tune(ECHO_KEY)) {\n    echo.drop_memory();\n}\n",
                c:   "float warmth = 0.82f;\nint ECHO_KEY = 0;\n\nif (operator_is_here()) {\n    room_glow(warmth);\n}\n\n/* эхо кристалла: /dev/crystal_echo */\nif (echo_tune(ECHO_KEY)) {\n    echo_drop_memory();\n}\n"
            }
        };
        const made = {};
        function ladder(l) {
            if (made[l]) return made[l];
            const L = LANGS[l], o = OUT[l];
            const file = function (n) { return "/opt/room/" + n + o.ext; };
            const task = function (id, tier, n, words, rest) {
                return Object.assign({ id: id, strId: id + "-" + l, tier: tier, lang: L, file: file(n), code: head(l, [file(n) + " — " + words[0]].concat(words.slice(1))) + CODE_OF[n][l] },
                                     rest, { success: [o.run(file(n), n)].concat(rest.success) });
            };
            const all = [
                { id: "room-lamp", tier: "intro", lang: "ROOM-CFG", file: "/opt/room/lamp.cfg",
                  code: "# /opt/room/lamp.cfg — северный светильник\n# в прошлый раз хватило одного слова\n\nid       = lamp1\npower    = disabled\nbus      = A\nlevel    = 0.85\nwarmup   = 1.2\n",
                  check: lamp,
                  success: ["$ roomctl apply /opt/room/lamp.cfg", "lamp1: bus B, 48.1 V", "lamp1: power enabled, level 0.85", "lamp1: up"],
                  effect: { lamp: "lamp1", on: true } },
                task("room-fog", "mid", "fog", ["взвесь в объёме", "паспорт фильтров: /etc/filters.conf"],
                     { run: fog, success: ["volume: density 0.02 — видно стены"], effect: { fog: 0.02 } }),
                task("room-interlock", "mid", "interlock", ["предохранитель перегородки", "предел выбит на табличке у клапана.", "прибор на стене старый, верить ему на слово нельзя."],
                     { check: interlock(L), success: ["interlock: reading corrected, pressure below vent limit", "interlock: released", "barrier: 4 panels down", "lamp2: feed restored  (svc start lamp2)"],
                       effect: { barrier: 0, interlock: true } }),
                task("room-door", "mid", "doorctl", ["контроллер двери", "створка собирается по кускам. сколько ей нужно, знает само устройство."],
                     { check: door(L), success: ["door0: sync 60 74 88 95 96", "door0: held whole, loop closed", "door0: retry loop stopped"], effect: { door: "halted" } }),
                task("room-sessions", "story", "sessions", ["журнал сеансов", "лента кольцевая. начало записи смотри у самописца."],
                     { check: sessions(L), success: ["blackbox: 9 pre-crash frames recovered", "core: history restored — 9 frames, in order", "core: window: last 80 seconds before the breach"], effect: { sessions: true } }),
                task("room-anchors", "story", "anchors", ["привязка комнаты к ядру", "имена лежат в active, цикл идёт по count. обязаны сходиться."],
                     { run: anchors, success: ["core: coherence 100% — volume stable"], effect: { anchors: true } }),
                task("room-override", "hard", "override", ["аварийный сброс замка шлюза", "номера живых опор по порядку, каждый сдвинут на калибровку.", "калибровка выбита на шкафу у восточной стены, в дальнем углу зала."],
                     { check: override(L), success: ["lock: key 1 recognised", "lock: key 2 recognised", "lock: key 3 recognised", "lock: sequence complete — protocol override", "door0: OPEN"], effect: { unlocked: true } })
            ];
            return (made[l] = all);
        }
        const nodes = {};
        function secret(l) {
            l = LANGS[l] ? l : (run && run.lang) || "py";
            if (nodes[l]) return nodes[l];
            const L = LANGS[l], f = "/etc/shadow_core" + OUT[l].ext;
            return (nodes[l] = {
                id: "room-shadow", tier: "secret", secret: true, lang: L, file: f,
                code: head(l, [f + " — самая первая версия. ни имени, ни голоса", "лампу здесь уже чинили. почерк мой, а когда, не помню."]) + CODE_OF.shadow[l],
                check: shadow(L),
                success: [OUT[l].run(f, "shadow"), "operator: here", "room: first light on", "echo: operator found", "echo: memory anchor committed", "room: ceiling 5.0 -> 8.0 m"],
                effect: { warm: true, height: 8, memoryAnchor: true }
            });
        }

        /* ---- the disk: files that exist only here ----------------------- */
        /* path → { key, …options of a file }; the bodies are osText keys */
        const FILES = {
            "/var/log/sensors.log":          { key: "log.sensors", mode: "r--" },
            "/home/operator/.snapshot_diff": { key: "snapshot.diff", mode: "r--", hidden: true },
            "/etc/core/.pulse_watch":        { key: "pulse.watch", mode: "r--", hidden: true },
            "/dev/crystal_echo":             { key: "dev.echo", dev: "echo", mode: "r--" },
            "/var/spool/memory/README":      { key: "spool.readme", mode: "r--" }
        };
        /* the pylons in the service monitor, once they are awake */
        function pylonServices(world, awake) {
            if (!awake) return [];
            const on = function (i) { return world.repaired["room-anchors"] || (world.bound || [])[i]; };
            return ANCHORS.map(function (a, i) { return { name: a, state: on(i) ? "up" : "idle" }; })
                .concat([{ name: DEAD, state: "dead" }]).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        }

        /* what the kernel has to say about the two buses */
        const KERN = ["[    1.880211] pwr: bus A: FAULT, breaker open, 0.0 V",
                      "[    1.880964] pwr: bus B: 48.1 V, ok",
                      "[    1.990420] snapshot: iteration 0x2A restored, operator trace: residual"];
        /* man python | cpp | c, by the names a person would try */
        const MAN = { python: "py", cpp: "cpp", "c++": "cpp", c: "c" };

        /* which of the two endings this run has earned */
        function ending(world) { return world && world.memoryAnchor ? "anchor" : "reset"; }

        return {
            ID: ID, N: N, KEY: KEY, LANGS: LANGS, LANG_NAME: LANG_NAME,
            FOG: FOG, GAUGES: GAUGES, ERROR: ERROR, ANCHORS: ANCHORS, DEAD: DEAD, SHIFT: SHIFT, NICHE_W: NICHE_W, ECHO: ECHO,
            CIPHER: CIPHER, KERN: KERN, MAN: MAN, HIDDEN: HIDDEN, SHARDS: SHARDS, SPOOL: SPOOL, FILES: FILES,
            on: function () { return !!run; }, info: function () { return run; }, enter: enter, leave: leave,
            open: open, how: how, unlock: unlock, tryKey: tryKey,
            text: text, osText: osText, silent: silent, shard: shard, shardFile: shardFile,
            tasks: ladder, secret: secret, pylonServices: pylonServices, ending: ending,
            /* a difficulty as the old modes know it: this one is Bare Core and more */
            base: function (d) { return d === ID ? "hard" : d; }
        };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Cycle;
