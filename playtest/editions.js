/* ============================================================
   TERMINAL: SHATTERED — two builds on one site
   ------------------------------------------------------------
   index.html is the build everybody gets. next.html is the one being
   worked on: its scripts lie in next/, everything heavy (voice, music,
   video) is shared. tools/two-editions.js puts such a site together.

     in     five quick clicks (taps) on the title in the menu; the menu
            comes back as the new build's and says so beside the title
     out    the same five clicks, or a reload, or simply playing: once a
            run has been closed, «Новая игра» is the usual build again

   So whoever presses nothing always starts the usual build. The new one
   keeps its own saved game (05c-session.js), and its reports carry its
   own number (feedback-config.js). A page without next.html beside it
   (a copy on a disk, the work branch) has nothing to switch to: the
   script is then not on the page at all.

   Classic script; both pages load the same file.
   ============================================================ */

    (function () {
        const NEXT = window.__EDITION === "next";
        const HERE = "index.html", THERE = "next.html";
        const CLICKS = 5, WITHIN = 2500;

        /* next.html is entered only by the clicks: they leave a mark in the
           address, and the page wipes it off at once. No mark, no new build */
        let armed = false;
        if (NEXT) {
            if (location.hash !== "#in") { location.replace(HERE); return; }
            try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { location.hash = ""; }
            armed = true;
        }

        function paint() {
            document.documentElement.classList.toggle("ed-next", armed);
        }
        const css = document.createElement("style");
        css.textContent = '.ed-next .boot-title::after{content:"новая сборка";display:inline-block;margin-left:.9em;font:400 11px/1.4 monospace;letter-spacing:.12em;color:#7fe3d4;text-shadow:none;vertical-align:middle}' +
                          ".boot-title{pointer-events:auto;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}";
        document.head.appendChild(css);
        paint();

        let taps = [];
        document.addEventListener("click", function (e) {
            const t = e.target;
            if (!t || !t.closest) return;
            if (t.closest(".boot-title")) {
                const now = Date.now();
                taps = taps.filter(function (x) { return now - x < WITHIN; });
                taps.push(now);
                if (taps.length < CLICKS) return;
                taps = [];
                if (!NEXT) location.replace(THERE + "#in");
                else if (armed) location.replace(HERE);
                else { armed = true; paint(); }
                return;
            }
            /* after a run in the new build: a new game is the usual one again */
            const b = t.closest('[data-action="pt-play"], [data-action="pt-sandbox"]');
            if (NEXT && !armed && b) {
                e.preventDefault();
                e.stopImmediatePropagation();
                location.replace(HERE + "#" + b.getAttribute("data-action").slice(3));
            }
        }, true);

        window.addEventListener("load", function () {
            if (NEXT) {
                const root = document.getElementById("demoGame");
                if (!root || typeof MutationObserver === "undefined") return;
                let was = false;
                new MutationObserver(function () {
                    const now = root.classList.contains("open");
                    if (was && !now) { armed = false; paint(); }
                    was = now;
                }).observe(root, { attributes: true, attributeFilter: ["class"] });
                return;
            }
            /* sent here from the new build's menu: go on with what was pressed */
            const m = /^#(play|sandbox)$/.exec(location.hash);
            if (!m) return;
            try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
            const btn = document.querySelector('[data-action="pt-' + m[1] + '"]');
            if (btn) btn.click();
        });
    })();
