/* ============================================================
   TERMINAL: SHATTERED — the saved run
   ------------------------------------------------------------
   One slot, in this browser's localStorage: nothing is sent anywhere
   and no other computer or browser can see it. The page stays static,
   so it works the same from GitHub Pages, serve.js or a folder.

   What is saved: the difficulty with its assist switches, the world of
   VoidOS (what is repaired, read, lit), the drafts in the editor and
   what has already been said. Not saved: the corridor — a run gets its
   first checkpoint when he stands up in the room with the terminal, so
   an older save survives until then.

   A finished run stays, marked `done`: «Продолжить» puts the player
   back in front of the open airlock, «Новая игра» picks a difficulty
   again. Runs from the sandbox (window.__dgNoSave) are never written.
   ============================================================ */

    const SaveGame = (function () {
        /* the build under test beside the usual one (playtest/editions.js) has a slot of its own */
        const KEY = window.__EDITION === "next" ? "ts_save_next" : "ts_save", V = 1;

        function read() {
            try {
                const s = JSON.parse(localStorage.getItem(KEY) || "null");
                if (!s || s.v !== V || !s.world || !/^(easy|medium|hard)$/.test(s.diff)) return null;
                return s;
            } catch (e) { return null; }
        }
        /* false: the browser refuses storage (a private window, a full disk) */
        function write(s) {
            try {
                localStorage.setItem(KEY, JSON.stringify(Object.assign({}, s, { v: V, at: Date.now() })));
                return true;
            } catch (e) { return false; }
        }
        function available() {
            try { localStorage.setItem(KEY + ".probe", "1"); localStorage.removeItem(KEY + ".probe"); return true; }
            catch (e) { return false; }
        }
        /* what the menu says about it: { diff, solved, total, at, played, done } or null */
        function info() {
            const s = read();
            if (!s) return null;
            return { diff: s.diff, solved: Object.keys(s.world.repaired || {}).filter(function (id) { return id !== "room-shadow"; }).length, total: s.total || 7,
                     at: s.at || 0, played: s.played || 0, done: !!s.done };
        }
        function finish() { const s = read(); if (s) { s.done = true; write(s); } }
        function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }

        return { read: read, write: write, info: info, finish: finish, clear: clear, available: available, KEY: KEY };
    })();
