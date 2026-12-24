/* ============================================================
   TERMINAL: SHATTERED — the game clock (pausable timers)
   ------------------------------------------------------------
   The pause menu has to stop everything that is waiting to happen:
   the next line in the voice queue, a subtitle's reading time, a
   light that is about to come on. So the modules that run the game
   take their setTimeout / clearTimeout from here (each one shadows
   the two names in its own scope) and hold() freezes the lot with
   the time each still had left; go() starts them again.

   now() is milliseconds of play: it does not move while held.
   ============================================================ */

    const GameClock = (function () {
        const live = new Map();       // id -> { fn, left, at, native }
        let seq = 0;
        let held = false, heldAt = 0, lost = 0;

        function real() { return performance.now(); }
        function arm(id, x) {
            x.at = real();
            x.native = window.setTimeout(function () { live.delete(id); x.fn(); }, x.left);
        }
        function set(fn, ms) {
            const id = ++seq;
            const x = { fn: fn, left: Math.max(0, +ms || 0), at: 0, native: 0 };
            live.set(id, x);
            if (!held) arm(id, x);
            return id;
        }
        function clear(id) {
            const x = live.get(id);
            if (!x) return;
            window.clearTimeout(x.native);
            live.delete(id);
        }
        function hold() {
            if (held) return;
            held = true;
            heldAt = real();
            live.forEach(function (x) {
                window.clearTimeout(x.native);
                x.left = Math.max(0, x.left - (heldAt - x.at));
            });
        }
        function go() {
            if (!held) return;
            held = false;
            lost += real() - heldAt;
            live.forEach(function (x, id) { arm(id, x); });
        }
        return {
            setTimeout: set, clearTimeout: clear, hold: hold, go: go,
            now: function () { return (held ? heldAt : real()) - lost; },
            get held() { return held; }
        };
    })();
