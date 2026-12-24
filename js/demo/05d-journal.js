/* ============================================================
   TERMINAL: SHATTERED — his notes («ПАМЯТЬ // ЗАМЕТКИ», key J)
   ------------------------------------------------------------
   /var/log is the station talking to itself. This is the player's side:
   what he has found so far, in plain words, sorted by what it is about.
   Nothing here is typed by hand and nothing is told ahead: every entry
   has a rule over the world (VoidOS.world), and it is written down the
   moment the rule comes true.

     world.journal      ids in the order they were found (saved)
     world.journalRead  how many of them he has already seen (the [+1])

   Texts are demo.jr.<id> in js/core/10d-ui-strings.js. The window, the
   key J and the badge are wired in 06-demo.js (THE NOTES).

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Journal = (function () {
        const SECTIONS = ["num", "room", "alice", "past", "secret"];
        const HOME = "/home/operator/", LOG = "/var/log/";

        /* s(path) read · e(id) examined · f(taskId) repaired */
        const RULES = [
            { id: "wake",      sec: "past",  when: function () { return true; } },
            { id: "corridor",  sec: "past",  when: function (w) { return !!w.heard.corridor; } },
            { id: "guide",     sec: "alice", when: function (w) { return !!w.heard.corridor; } },
            { id: "readme",    sec: "room",  when: function (w, s) { return s(HOME + "readme.txt"); } },
            { id: "note1",     sec: "room",  when: function (w, s) { return s(HOME + "notes/01-room.txt"); } },
            { id: "lamp",      sec: "room",  when: function (w, s, e, f) { return f("room-lamp"); } },
            { id: "whisper",   sec: "alice", when: function (w) { return !!w.heard.whisper; } },
            { id: "filters",   sec: "num",   when: function (w, s) { return s("/etc/filters.conf"); } },
            { id: "fog",       sec: "room",  when: function (w, s, e, f) { return f("room-fog"); } },
            { id: "gauge1",    sec: "num",   when: function (w, s, e) { return e("gauge1"); } },
            { id: "gauge2",    sec: "num",   when: function (w, s, e) { return e("gauge2"); } },
            { id: "interlock", sec: "room",  when: function (w, s, e, f) { return f("room-interlock"); } },
            { id: "note2",     sec: "room",  when: function (w, s) { return s(HOME + "notes/02-door.txt"); } },
            { id: "door",      sec: "room",  when: function (w, s, e, f) { return f("room-door"); } },
            { id: "note3",     sec: "alice", when: function (w, s) { return s(HOME + "notes/03-core.txt"); } },
            { id: "corelog",   sec: "alice", when: function (w, s) { return s(LOG + "core.log"); } },
            { id: "recorder",  sec: "num",   when: function (w, s) { return s(LOG + "recorder.log"); } },
            { id: "blackbox",  sec: "past",  when: function (w, s) { return s(LOG + "blackbox.log"); } },
            { id: "pylon3",    sec: "num",   when: function (w, s, e) { return e("pylon3"); } },
            { id: "pylon1",    sec: "num",   when: function (w, s, e) { return e("pylon1"); } },
            { id: "pylon2",    sec: "num",   when: function (w, s, e) { return e("pylon2"); } },
            { id: "anchorlog", sec: "past",  when: function (w, s) { return s(LOG + "anchor.log"); } },
            { id: "anchors",   sec: "room",  when: function (w, s, e, f) { return f("room-anchors"); } },
            { id: "alive",     sec: "alice", when: function (w) { return w.aliceState === "alive" && !!w.heard.corridor; } },
            { id: "alive0",    sec: "alice", when: function (w) { return w.aliceState === "alive" && !w.heard.corridor; } },
            { id: "lock",      sec: "num",   when: function (w, s, e) { return e("lock") || s(LOG + "lock.log"); } },
            { id: "open",      sec: "room",  when: function (w, s, e, f) { return f("room-override"); } },
            /* the file outside the seven */
            { id: "old",       sec: "secret", when: function (w, s) { return s(HOME + "notes/00-old.txt"); } },
            { id: "notches",   sec: "secret", when: function (w, s, e) { return e("fusebox"); } },
            { id: "shut",      sec: "secret", when: function (w, s, e) { return e("shadow") && !w.secretOpen; } },
            { id: "cipher",    sec: "secret", when: function (w, s, e) { return s(HOME + "notes/00-old.txt") && e("fusebox"); } },
            { id: "opened",    sec: "secret", when: function (w) { return !!w.secretOpen; } },
            { id: "light",     sec: "secret", when: function (w, s, e, f) { return f("room-shadow"); } }
        ];
        const BY_ID = {};
        RULES.forEach(function (r) { BY_ID[r.id] = r; });

        /* write down whatever has come true; returns the new ids */
        function sync(w) {
            if (!w || !w.visited) return [];
            w.heard = w.heard || {};
            w.journal = w.journal || [];
            const s = function (p) { return !!w.visited[p]; };
            const e = function (id) { return !!(w.examined || {})[id]; };
            const f = function (id) { return !!(w.repaired || {})[id]; };
            const fresh = [];
            RULES.forEach(function (r) {
                if (w.journal.indexOf(r.id) < 0 && r.when(w, s, e, f)) { w.journal.push(r.id); fresh.push(r.id); }
            });
            return fresh;
        }
        function unread(w) { return Math.max(0, ((w && w.journal) || []).length - ((w && w.journalRead) || 0)); }
        function read(w) { w.journalRead = (w.journal || []).length; }

        /* a dot for the decimal: that is how the figure is typed into the code */
        function fill(text, w) {
            const g = w.gauges || {}, a = w.anchors || [];
            return text.replace(/\{pressure\}/g, Number(g.pressure || 0).toFixed(1)).replace(/\{vent\}/g, Number(g.vent || 0).toFixed(1))
                       .replace(/\{A([123])\}/g, function (_, n) { return a[n - 1] || ""; });
        }
        /* [{ sec, items: [{ id, text, fresh }] }], newest first in a section */
        function list(w, tr) {
            const seen = w.journalRead || 0;
            return SECTIONS.map(function (sec) {
                const items = [];
                (w.journal || []).forEach(function (id, n) {
                    if (BY_ID[id] && BY_ID[id].sec === sec) items.unshift({ id: id, text: fill(tr("demo.jr." + id), w), fresh: n >= seen });
                });
                return { sec: sec, items: items };
            }).filter(function (b) { return b.items.length; });
        }

        return { sync: sync, unread: unread, read: read, list: list, SECTIONS: SECTIONS, ids: RULES.map(function (r) { return r.id; }) };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Journal;
