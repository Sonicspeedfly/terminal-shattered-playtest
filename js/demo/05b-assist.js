/* ============================================================
   TERMINAL: SHATTERED — entry-level presets and assists
   ------------------------------------------------------------
   Three presets decide who sets the help, four flags are the help:

     highlight    the faulty line is marked in the gutter and in the code
     tokens       a patch panel under the code: ready tokens to click in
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
   renderPatch, assistOn("alice") in assistOpen / onTaskFailed,
   assistOn("diagnostics") in showDiagnostics / renderDiagnostics.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Assist = (function () {
        const FLAGS = ["highlight", "tokens", "alice", "diagnostics"];
        const PRESETS = {
            easy:   { mode: "safe",      flags: true },
            medium: { mode: "standard",  flags: false },
            hard:   { mode: "bare-core", flags: false }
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
           The patch panel's tokens.

           slots(taskId, code, ctx) → [{ id, label, at, len, cur, opts }]
             at/len   where the token stands in the code right now
             cur      the text standing there
             opts     [{ v }] or [{ locked: "<i18n key>" }]
           A slot the player has rewritten by hand into something else is
           still a slot as long as the line is there; when the line itself
           is gone it comes back with at = -1 and the panel says so.

           ctx: { seen: { pressure, vent, anchors: [bool × 3] },
                  pressure, vent, anchors: [name × 3] }
           Numbers and names that live in the room (2.6 / 3.7 / the anchors)
           are offered only once he has read them there: the panel saves the
           typing, not the walk.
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
        function vals(list) { return list.map(function (v) { return { v: v }; }); }

        const BUILD = {
            "room-lamp": function (code) {
                return [slot("power", code, /(\bpower[ \t]*=[ \t]*)([^\s#]*)/, vals(["disabled", "standby", "enabled"]))];
            },
            "room-fog": function (code) {
                const f = cLike(code) ? "f" : "";
                return [slot("step", code, /(\n[ \t]+density[ \t]*=[ \t]*)([^\n;#/]*[^\s;#/])/,
                             vals(["density + 0.03" + f, "density - 0.03" + f, "0.02" + f]))];
            },
            "room-interlock": function (code, ctx) {
                const f = cLike(code) ? "f" : "";
                const num = function (v) { return Number(v).toFixed(1) + f; };
                return [
                    slot("limit", code, /(\bPRESSURE_LIMIT[ \t]*=[ \t]*)([^\s;#/]*)/, [
                        { v: "0.0" + f },
                        ctx.seen.pressure ? { v: num(ctx.pressure) } : { locked: "demo.patch.lockGauge1" },
                        ctx.seen.vent ? { v: num(ctx.vent) } : { locked: "demo.patch.lockGauge2" }
                    ]),
                    slot("sign", code, /(pressure\(\)[ \t]*)(<=|>=|==|<|>)(?=[ \t]*PRESSURE_LIMIT)/, vals([">", "<", "=="]))
                ];
            },
            "room-door": function (code) {
                const p = /door_\w+/.test(code) ? "door_" : "door.";
                const calls = vals([p + "open()", p + "retry()"]);
                return [
                    slot("branchDamaged", code, /(image_is_damaged[^\n]*\n[ \t]*)(door[._]\w*\(\))/, calls),
                    slot("branchElse", code, /(\belse\b[^\n]*\n[ \t]*)(door[._]\w*\(\))/, calls)
                ];
            },
            "room-sessions": function (code) {
                if (/Session\s+history\s*\[/.test(code)) {
                    return [slot("cell", code, /(\n[ \t]+)(history\[[^\]\n]*\])(?=[ \t]*=)/, vals(["history[0]", "history[i]"]))];
                }
                return cLike(code)
                    ? [slot("write", code, /(\n[ \t]+)(history[^\n;]*)(?=;)/, vals(["history = { s }", "history.push_back(s)"]))]
                    : [slot("write", code, /(\n[ \t]+)(history[^\n#]*[^\s#])/, vals(["history = [s]", "history.append(s)"]))];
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
                    out.push(slot("count", code, /(\bcount[ \t]*=[ \t]*)([^\s;]*)(?=;)/, vals(["1", "2", "3"])));
                }
                return out;
            },
            "room-override": function (code) {
                if (/\brange\s*\(/.test(code)) {
                    return [slot("range", code, /(\bin[ \t]+)(range\([^\n]*\))(?=[ \t]*:)/,
                                 vals(["range(1, len(KEYS))", "range(0, len(KEYS))", "range(0, 4)"]))];
                }
                return /size_t/.test(code)
                    ? [slot("start", code, /(\bsize_t[ \t]+i[ \t]*=[ \t]*)([^\s;]*)(?=;)/, vals(["1", "0", "2"]))]
                    : [slot("stop", code, /(\bi[ \t]*<=?[ \t]*)([^\s;]*)(?=;)/, vals(["2", "3", "4"]))];
            }
        };

        function slots(taskId, code, ctx) {
            const f = BUILD[taskId];
            const c = Object.assign({ pressure: 0, vent: 0, anchors: [] }, ctx || {});
            c.seen = Object.assign({ pressure: false, vent: false, anchors: [false, false, false] }, c.seen || {});
            return f ? f(String(code || ""), c) : [];
        }
        /* the code with one token put in, or null when its line is gone */
        function patch(code, s, value) {
            if (!s || s.at < 0) return null;
            let put = value;
            if (s.multi) {
                const on = s.on.slice(), i = on.indexOf(value);
                if (i >= 0) on.splice(i, 1); else on.push(value);
                on.sort();
                put = on.map(function (a) { return '"' + a + '"'; }).join(", ");
            }
            return code.slice(0, s.at) + put + code.slice(s.at + s.len);
        }
        function lineOf(code, at) { return at < 0 ? 0 : code.slice(0, at).split("\n").length; }

        /* What a build error means, by the flag it carries: an i18n key under
           demo.plain.*  Unflagged ones are the lamp's config. */
        function plainKey(diag) {
            const f = String((diag && diag.flag) || "").replace(/^-W(error=)?/, "");
            return "demo.plain." + ({ "room-filter": "filter", "room-literal": "literal", "room-placeholder": "literal", "room-logic": "logic",
                "room-index": "index", "array-bounds": "bounds", "room-bound": "bound", "room-coherence": "coherence",
                "room-decl": "decl" }[f] || "config");
        }

        /* ------------------------------------------------------------
           The switch panel on the difficulty screen.
           ------------------------------------------------------------ */
        let el = null, onStart = null, diff = "", flags = preset("medium"), touched = [], opened = false;

        function T(k) { try { return typeof t === "function" ? t(k) : k; } catch (e) { return k; } }
        function mount(root, start) {
            el = root;
            onStart = start;
            if (!el) return;
            el.addEventListener("change", function (e) {
                const f = e.target && e.target.getAttribute("data-assist");
                if (!f) return;
                flags[f] = !!e.target.checked;
                if (touched.indexOf(f) < 0) touched.push(f);
                paint();
            });
            el.addEventListener("click", function (e) {
                if (e.target.closest("[data-assist-more]")) { opened = !opened; paint(); return; }
                if (e.target.closest("[data-assist-start]") && onStart) onStart(diff, result());
            });
        }
        /* medium: the switches at once; hard: the quiet line with a way in */
        function open(d) {
            if (!el) return;
            if (d !== diff) { flags = preset(d); touched = []; }
            diff = d;
            opened = d === "medium";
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
            put("[data-assist-count]", T("demo.assist.count").replace("{n}", count(flags)).replace("{m}", FLAGS.length));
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
                const st = i.parentElement.querySelector(".st");
                if (st) st.textContent = T(flags[f] ? "demo.assist.on" : "demo.assist.off");
            });
        }
        function result() { return { flags: Object.assign({}, flags), touched: touched.slice(), opened: opened }; }

        return {
            FLAGS: FLAGS, PRESETS: PRESETS, preset: preset, mode: mode, count: count, list: list,
            slots: slots, patch: patch, lineOf: lineOf, plainKey: plainKey,
            mount: mount, open: open, close: close, paint: paint
        };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Assist;
