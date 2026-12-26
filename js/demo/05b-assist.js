/* ============================================================
   TERMINAL: SHATTERED — entry-level presets and assists
   ------------------------------------------------------------
   Three presets decide who sets the help, four flags are the help:

     highlight    the faulty line is marked in the gutter and in the code
     tokens       the doubtful place in the code is a button in its own line:
                  [ density + 0.03 ▾ ], a click opens the ways to fill it
     alice        Alice explains the task in plain words, and he says the
                  hint out loud when the player keeps missing
     diagnostics  [ ДИАГНОСТИКА КОНТУРА ]: the room's sensors, and what a
                  build error means, in plain words

     easy    SAFE MODE   everything on, no questions, straight in
     medium  STANDARD    the switches open at once; the player sets them
     hard    BARE CORE   everything off; the switches sit behind a quiet
                         «Параметры допуска», and nothing is set for him

   This file is the data and the pure text work (which token stands
   where, how a click rewrites the code), plus the switch panel on the
   difficulty screen. What each flag does in the editor is 06-demo.js:
   assistOn("highlight") in refreshGutter, assistOn("tokens") in
   renderSlots / openSlot, assistOn("alice") in showEditorHint /
   onTaskFailed, assistOn("diagnostics") in showDiagnostics.

   The pages about the terminal's commands (LESSONS below) are not one of the
   flags: every difficulty has them, on hard the strip starts folded.

   No help runs ahead of the player: what a task needs from the room or
   from a file (clue() below) has to be found first. Until then the hint
   says where to look, and the slot keeps its choices to itself.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Assist = (function () {
        const FLAGS = ["highlight", "tokens", "alice", "diagnostics"];
        const PRESETS = {
            easy:   { mode: "safe",      flags: true },
            medium: { mode: "standard",  flags: false },
            hard:   { mode: "bare-core", flags: false },
            cycle42: { mode: "cycle42",  flags: false, burnt: true }          // 05i-cycle42.js: the switches cannot be thrown
        };

        function preset(diff) {
            const p = PRESETS[diff] || PRESETS.easy, out = {};
            FLAGS.forEach(function (f) { out[f] = p.flags; });
            return out;
        }
        function mode(diff) { return (PRESETS[diff] || PRESETS.easy).mode; }
        function count(flags) { return FLAGS.filter(function (f) { return !!(flags && flags[f]); }).length; }
        /* { highlight: true, … } → "highlight, tokens" (or "none") */
        function list(flags) {
            return FLAGS.filter(function (f) { return !!(flags && flags[f]); }).join(", ") || "none";
        }

        /* ------------------------------------------------------------
           The slots of a task.

           slots(taskId, code, ctx) → [{ id, label, at, len, cur, opts }]
             at/len   where the token stands in the code right now
             cur      the text standing there
             opts     [{ v, say }] or [{ locked: "<i18n key>" }]
                      say = what this choice does (never which one is right)
           A slot the player has rewritten by hand into something else is
           still a slot as long as the line is there; when the line itself
           is gone it comes back with at = -1.

           ctx: { both: the sign is offered only once both instruments are read,
                  seen: { pressure, vent, anchors: [bool × 3], warmth },
                  pressure, vent, anchors: [name × 3] }
           Numbers and names that live in the room are offered only once he
           has read them there: the slot saves the typing, not the walk.
           ------------------------------------------------------------ */
        const DECOYS = ["anchor09", "anchor13"];
        function cLike(code) { return /;/.test(code); }

        function find(code, re) {
            const m = re.exec(code);
            return m ? { at: m.index + m[1].length, len: m[2].length, cur: m[2] } : { at: -1, len: 0, cur: "" };
        }
        function slot(id, code, re, opts, extra) {
            return Object.assign({ id: id, label: "demo.patch." + id, opts: opts }, find(code, re), extra || {});
        }
        /* [[value, what it does], …] */
        function vals(list) { return list.map(function (v) { return { v: v[0], say: "demo.say." + v[1] }; }); }

        const BUILD = {
            "room-lamp": function (code) {
                return [slot("power", code, /(\bpower[ \t]*=[ \t]*)([^\s#]*)/, vals([["disabled", "disabled"], ["standby", "standby"], ["enabled", "enabled"]]))];
            },
            "room-fog": function (code) {
                const f = cLike(code) ? "f" : "";
                return [slot("step", code, /(\n[ \t]+density[ \t]*=[ \t]*)([^\n;#/]*[^\s;#/])/,
                             vals([["density + 0.03" + f, "fogAdd"], ["density - 0.03" + f, "fogSub"], ["0.02" + f, "fogSet"]]))];
            },
            "room-interlock": function (code, ctx) {
                const f = cLike(code) ? "f" : "";
                const num = function (v) { return Number(v).toFixed(1) + f; };
                return [
                    slot("limit", code, /(\bPRESSURE_LIMIT[ \t]*=[ \t]*)([^\s;#/]*)/, [
                        { v: "0.0" + f, say: "demo.say.blank" },
                        ctx.seen.pressure ? { v: num(ctx.pressure), say: "demo.say.gauge1" } : { locked: "demo.patch.lockGauge1" },
                        ctx.seen.vent ? { v: num(ctx.vent), say: "demo.say.gauge2" } : { locked: "demo.patch.lockGauge2" }
                    ]),
                    slot("sign", code, /(pressure\(\)[ \t]*)(<=|>=|==|<|>)(?=[ \t]*PRESSURE_LIMIT)/,
                         !ctx.seen.vent ? [{ locked: "demo.patch.lockGauge2" }]
                         : ctx.both && !ctx.seen.pressure ? [{ locked: "demo.patch.lockGauge1" }]      // easy: nothing to compare with yet
                         : vals([[">", "gt"], ["<", "lt"], ["==", "eq"]]))
                ];
            },
            "room-door": function (code) {
                const p = /door_\w+/.test(code) ? "door_" : "door.";
                const calls = vals([[p + "open()", "open"], [p + "retry()", "retry"]]);
                return [
                    slot("branchDamaged", code, /(image_is_damaged[^\n]*\n[ \t]*)(door[._]\w*\(\))/, calls),
                    slot("branchElse", code, /(\belse\b[^\n]*\n[ \t]*)(door[._]\w*\(\))/, calls)
                ];
            },
            "room-sessions": function (code) {
                if (/Session\s+history\s*\[/.test(code)) {
                    return [slot("cell", code, /(\n[ \t]+)(history\[[^\]\n]*\])(?=[ \t]*=)/, vals([["history[0]", "cell0"], ["history[i]", "cellI"]]))];
                }
                return cLike(code)
                    ? [slot("write", code, /(\n[ \t]+)(history[^\n;]*)(?=;)/, vals([["history = { s }", "rebind"], ["history.push_back(s)", "append"]]))]
                    : [slot("write", code, /(\n[ \t]+)(history[^\n#]*[^\s#])/, vals([["history = [s]", "rebind"], ["history.append(s)", "append"]]))];
            },
            "room-anchors": function (code, ctx) {
                const at = find(code, /(\bactive[^\n=]*=[ \t]*[\[{][ \t]*)([^\]}\n]*?)(?=[ \t]*[\]}])/);
                const on = (at.cur.match(/"[^"]*"|'[^']*'/g) || []).map(function (s) { return s.slice(1, -1); });
                const opts = [];
                (ctx.anchors || []).forEach(function (a, i) {
                    if (ctx.seen.anchors[i] || on.indexOf(a) >= 0) opts.push({ v: a });
                    else opts.push({ locked: "demo.patch.lockAnchor" });
                });
                /* the wrong names only once he can tell them from the right ones */
                if (ctx.seen.anchors.every(Boolean)) DECOYS.forEach(function (a) { opts.push({ v: a }); });
                opts.sort(function (a, b) { return a.v && b.v ? (a.v < b.v ? -1 : 1) : (a.v ? -1 : b.v ? 1 : 0); });
                const out = [Object.assign({ id: "anchors", label: "demo.patch.anchors", multi: true, on: on, opts: opts }, at)];
                if (/\bint\s+count\b/.test(code)) {
                    out.push(slot("count", code, /(\bcount[ \t]*=[ \t]*)([^\s;]*)(?=;)/, vals([["1", "count1"], ["2", "count2"], ["3", "count3"]])));
                }
                return out;
            },
            "room-override": function (code) {
                if (/\brange\s*\(/.test(code)) {
                    return [slot("range", code, /(\bin[ \t]+)(range\([^\n]*\))(?=[ \t]*:)/,
                                 vals([["range(1, len(KEYS))", "range1"], ["range(0, len(KEYS))", "range0"], ["range(0, 4)", "range4"]]))];
                }
                return /size_t/.test(code)
                    ? [slot("start", code, /(\bsize_t[ \t]+i[ \t]*=[ \t]*)([^\s;]*)(?=;)/, vals([["1", "start1"], ["0", "start0"], ["2", "start2"]]))]
                    : [slot("stop", code, /(\bi[ \t]*<=?[ \t]*)([^\s;]*)(?=;)/, vals([["2", "stop2"], ["3", "stop3"], ["4", "stop4"]]))];
            },
            /* the secret node (05e-secret.js) */
            "room-shadow": function (code, ctx) {
                const f = cLike(code) ? "f" : "", no = /\bFalse\b|\bTrue\b/.test(code) ? ["False", "True"] : ["false", "true"];
                return [
                    slot("warmth", code, /(\bwarmth[ \t]*=[ \t]*)([^\s;#/]*)/, [
                        { v: "0.0" + f, say: "demo.say.warm0" },
                        ctx.seen.warmth ? { v: "0.82" + f, say: "demo.say.warm82" } : { locked: "demo.patch.lockWarmth" },
                        ctx.seen.warmth ? { v: "0.94" + f, say: "demo.say.warm9" } : null
                    ].filter(Boolean)),
                    slot("here", code, /(is_here\(\)[ \t]*==[ \t]*)(\w+)/, vals([[no[0], "isFalse"], [no[1], "isTrue"]]))
                ];
            }
        };
        /* ------------------------------------------------------------
           What a task needs from outside its own file. clue(id, world) →
             { ok, key, file, walk }
             key    the line that sends him there (demo.clue.*)
             file   the file that holds it, if it is on the disk
             walk   it is in the room: he has to stand up
           ------------------------------------------------------------ */
        const CLUE_FILE = {
            "room-lamp":     "/home/operator/readme.txt",
            "room-fog":      "/etc/filters.conf",
            "room-door":     "/home/operator/notes/02-door.txt",
            "room-sessions": "/var/log/recorder.log",
            "room-override": "/var/log/lock.log",
            "room-shadow":   "/etc/core/personality.cfg"
        };
        function clue(id, w) {
            const key = "demo.clue." + id, seen = w.visited || {}, ex = w.examined || {};
            if (id === "room-interlock") {
                const p = !!ex.gauge1, v = !!ex.gauge2;
                return { ok: p && v, key: key + (v && !p ? ".1" : p && !v ? ".2" : ""), walk: true };
            }
            if (id === "room-anchors") {
                const log = !!seen["/var/log/anchor.log"];
                return { ok: log || (!!ex.pylon1 && !!ex.pylon2), key: key, walk: true,
                         file: (w.remembered || {}).anchor ? "/var/log/anchor.log" : null };
            }
            const f = CLUE_FILE[id];
            if (!f) return { ok: true, key: key };
            /* the lock shows the same on its own panel */
            return { ok: !!seen[f] || (id === "room-override" && !!ex.lock), key: key, file: f };
        }
        /* the page of his notebook for this file (demo.memo.*): the sheet of
           the language, what is the same in all three, and how this one writes it */
        function memoPage(id, lang) {
            const k = { "room-lamp": "config", "room-fog": "loop", "room-interlock": "compare", "room-door": "branch",
                        "room-sessions": "list", "room-anchors": "names", "room-override": "zero", "room-shadow": "assign" }[id];
            if (!k) return null;
            const own = { PYTHON: "py", "C++": "cpp", C: "c" }[lang];
            return { sheet: "demo.memo.sheet." + (own || "cfg"),
                     notes: ["demo.memo." + k].concat(own ? ["demo.memo." + k + "." + own] : []) };
        }

        /* ------------------------------------------------------------
           The terminal, taught a page at a time.

           Nobody told the player that this is a shell, and one of the
           steps of the story is a command. So the strip over the prompt
           («Тетрадь: команды терминала», 06-demo.js renderLesson) holds one
           command at a time, in his own words (demo.term.<id>): the four
           that move him around the disk first, in this order, and each of
           the others when the room gives a reason for it.
             put    what the button writes into the prompt (Enter stays his)
             when   the page is due; none: from the start
             now    due pages of this kind go before the unfinished basics
           A page is learned when he has typed the command himself and the
           shell took it: world.typed, filled by note().
           ------------------------------------------------------------ */
        const HOME = "/home/operator";
        function from(cwd, name) { return cwd === HOME ? name : HOME + "/" + name; }
        const LESSONS = [
            { id: "ls",     put: function () { return "ls"; } },
            { id: "cat",    put: function (w, cwd) { return "cat " + from(cwd, "readme.txt"); } },
            { id: "cd",     put: function (w, cwd) { return /\/notes$/.test(cwd) ? "cd .." : "cd " + from(cwd, "notes"); } },
            { id: "path",   put: function () { return "ls /etc"; } },
            { id: "svc",    put: function () { return "svc list"; }, when: function (w) { return !!w.repaired["room-lamp"]; } },
            { id: "fsck",   put: function () { return "fsck"; }, when: function (w) { return Object.keys(w.repaired).length > 1; } },
            { id: "unlock", put: function () { return "unlock "; }, now: true,
              when: function (w) { return !!w.visited[HOME + "/notes/00-old.txt"] && !!(w.examined || {}).fusebox && !w.secretOpen; } },
            /* the west wall has been seen standing on a table; on hard he has to
               have come across the file with the sizes himself */
            { id: "set",    put: function () { return "set room.width "; }, now: true,
              when: function (w) { const e = w.examined || {}; return !!e.nook && !e.wide && (!/^(hard|cycle42)$/.test(w.diff) || !!w.visited["/etc/void.conf"]); } },
            { id: "run",    put: function () { return "run " + HOME + "/recover.sh"; }, now: true,
              when: function (w) { return w.aliceState !== "alive" && !!(w.tasks || []).length &&
                                          w.tasks.every(function (x) { return !!w.repaired[x.id] || x.id === "room-override"; }); } }
        ];
        /* { page: the one to show or null, known: [the learned ones] } */
        function lessons(w, cwd) {
            const typed = w.typed || {};
            const due = LESSONS.filter(function (l) { return !typed[l.id] && (!l.when || l.when(w)); });
            const page = due.filter(function (l) { return l.now; }).pop() || due[0] || null;
            const out = function (l) { return { id: l.id, put: l.put(w, cwd), text: "demo.term." + l.id }; };
            return { page: page && out(page), known: LESSONS.filter(function (l) { return typed[l.id]; }).map(out) };
        }
        /* a command he typed and the shell accepted */
        function note(w, line) {
            const p = String(line || "").trim().split(/\s+/), cmd = p[0].toLowerCase(), typed = w.typed || (w.typed = {});
            if (LESSONS.some(function (l) { return l.id === cmd; })) typed[cmd] = true;
            if (/^(ls|cat|cd)$/.test(cmd) && /^\//.test(p[1] || "")) typed.path = true;
        }
        /* the same page as plain text, for `man <command>` */
        function lessonText(id) {
            return LESSONS.some(function (l) { return l.id === id; }) ? T("demo.term." + id).replace(/<[^>]+>/g, "") : "";
        }

        function slots(taskId, code, ctx) {
            const f = BUILD[taskId];
            const c = Object.assign({ pressure: 0, vent: 0, anchors: [] }, ctx || {});
            c.seen = Object.assign({ pressure: false, vent: false, warmth: false, anchors: [false, false, false] }, c.seen || {});
            return f ? f(String(code || ""), c) : [];
        }
        /* the code with one token put in, or null when its line is gone */
        function patch(code, s, value) {
            if (!s || s.at < 0) return null;
            let put = value;
            if (s.multi) {
                const on = s.on.slice(), i = on.indexOf(value);
                if (i >= 0) on.splice(i, 1); else on.push(value);
                put = on.map(function (a) { return '"' + a + '"'; }).join(", ");
            }
            return code.slice(0, s.at) + put + code.slice(s.at + s.len);
        }
        function lineOf(code, at) { return at < 0 ? 0 : code.slice(0, at).split("\n").length; }

        /* What a build error means, by the flag it carries: an i18n key under
           demo.plain.*  Unflagged ones are the lamp's config. */
        function plainKey(diag) {
            if (diag && diag.plain) return "demo.plain." + diag.plain;      // the executor names its own (05g-run.js)
            const f = String((diag && diag.flag) || "").replace(/^-W(error=)?/, "");
            return "demo.plain." + ({ "room-filter": "filter", "room-literal": "literal", "room-placeholder": "literal", "room-logic": "logic",
                "room-index": "index", "array-bounds": "bounds", "room-bound": "bound", "room-coherence": "coherence",
                "room-decl": "decl" }[f] || "config");
        }

        /* ------------------------------------------------------------
           The switch panel on the difficulty screen.
           ------------------------------------------------------------ */
        let el = null, onStart = null, diff = "", flags = preset("medium"), touched = [], opened = false;
        let c42 = { lang: "", skip: false };           // CYCLE 42: the language is his to pick, nothing is picked for him
        const burnt = function () { return !!(PRESETS[diff] || {}).burnt; };

        function T(k) { try { return typeof t === "function" ? t(k) : k; } catch (e) { return k; } }
        function mount(root, start) {
            el = root;
            onStart = start;
            if (!el) return;
            el.addEventListener("change", function (e) {
                if (e.target && e.target.hasAttribute("data-c42-skip")) { c42.skip = !!e.target.checked; paint(); return; }
                if (burnt()) { paint(); return; }
                const f = e.target && e.target.getAttribute("data-assist");
                if (!f) return;
                flags[f] = !!e.target.checked;
                if (touched.indexOf(f) < 0) touched.push(f);
                paint();
            });
            el.addEventListener("click", function (e) {
                if (e.target.closest("[data-assist-more]")) { opened = !opened; paint(); return; }
                const l = e.target.closest("[data-c42-lang]");
                if (l) { c42.lang = l.getAttribute("data-c42-lang"); paint(); return; }
                if (e.target.closest("[data-assist-start]") && onStart && !(burnt() && !c42.lang)) onStart(diff, result());
            });
            /* one language at a time, by the arrow keys as well */
            el.addEventListener("keydown", function (e) {
                const l = e.target.closest && e.target.closest("[data-c42-lang]"), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                if (!l || !step) return;
                e.preventDefault();
                const all = Array.prototype.slice.call(el.querySelectorAll("[data-c42-lang]")), to = all[(all.indexOf(l) + step + all.length) % all.length];
                c42.lang = to.getAttribute("data-c42-lang");
                paint(); to.focus();
            });
        }
        /* medium: the switches at once; hard: the quiet line with a way in */
        function open(d) {
            if (!el) return;
            if (d !== diff) { flags = preset(d); touched = []; }
            diff = d;
            opened = d === "medium" || burnt();
            if (d === "cycle42") c42 = { lang: "", skip: false };
            el.hidden = false;
            el.setAttribute("data-mode", d);
            paint();
            const scroll = el.querySelector("[data-assist-start]");
            try { if (scroll) scroll.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
        }
        function close() {
            diff = ""; flags = preset("medium"); touched = []; opened = false;
            if (el) { el.hidden = true; el.removeAttribute("data-mode"); }
        }
        function paint() {
            if (!el || !diff) return;
            const put = function (sel, text) { const n = el.querySelector(sel); if (n) n.textContent = text; };
            put("[data-assist-head]", T("demo.assist.head." + diff));
            put("[data-assist-lead]", T("demo.assist.lead." + diff));
            put("[data-assist-count]", burnt() ? (c42.lang ? "" : T("demo.c42.langAsk")) : T("demo.assist.count").replace("{n}", count(flags)).replace("{m}", FLAGS.length));
            const own = el.querySelector("[data-assist-c42]"), go = el.querySelector("[data-assist-start]");
            if (own) {
                own.hidden = !burnt();
                own.querySelectorAll("[data-c42-lang]").forEach(function (b, i) {
                    const on = b.getAttribute("data-c42-lang") === c42.lang;
                    b.setAttribute("aria-checked", on ? "true" : "false");
                    b.tabIndex = on || (!c42.lang && !i) ? 0 : -1;
                });
                const sk = own.querySelector("[data-c42-skip]");
                if (sk) { sk.checked = c42.skip; sk.parentElement.querySelector(".st").textContent = T(c42.skip ? "demo.assist.on" : "demo.assist.off"); }
            }
            if (go) go.disabled = burnt() && !c42.lang;
            const more = el.querySelector("[data-assist-more]");
            if (more) {
                more.hidden = diff !== "hard";
                more.setAttribute("aria-expanded", opened ? "true" : "false");
            }
            const box = el.querySelector("[data-assist-list]");
            if (box) box.hidden = !opened;
            FLAGS.forEach(function (f) {
                const i = el.querySelector('[data-assist="' + f + '"]');
                if (!i) return;
                i.checked = !!flags[f];
                i.disabled = burnt();
                i.parentElement.classList.toggle("burnt", burnt());
                const st = i.parentElement.querySelector(".st");
                if (st) st.textContent = T(burnt() ? "demo.c42.burnt" : flags[f] ? "demo.assist.on" : "demo.assist.off");
            });
        }
        function result() {
            const r = { flags: Object.assign({}, flags), touched: touched.slice(), opened: opened };
            if (burnt()) r.cycle = { lang: c42.lang, skip: c42.skip };
            return r;
        }

        return {
            FLAGS: FLAGS, PRESETS: PRESETS, preset: preset, mode: mode, count: count, list: list,
            slots: slots, patch: patch, lineOf: lineOf, plainKey: plainKey, clue: clue, memoPage: memoPage,
            lessons: lessons, note: note, lessonText: lessonText, lessonIds: LESSONS.map(function (l) { return l.id; }),
            mount: mount, open: open, close: close, paint: paint
        };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Assist;
