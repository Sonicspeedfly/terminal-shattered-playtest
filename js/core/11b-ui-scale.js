/* ============================================================
   TERMINAL: SHATTERED — how large the interface is
   ------------------------------------------------------------
   Two sizes, both the player's own:

     the interface   100 / 125 / 150 %. Every layer of the page but the
                     3D picture is drawn through CSS `zoom: var(--ui)`
                     (styles.css, "INTERFACE SCALE"). Left alone it is
                     "auto": a window 2000 px wide or more opens at 125 %,
                     3200 px or more at 150 %.
     the reading     the type in the code, the notepad, the logs, the
                     journal and the terminal: var(--code), 13–28 px,
                     16 to begin with. A− / A+ in the window's title bar.

   Ctrl+= / Ctrl+- change the first, Ctrl+0 goes back to auto. The page
   takes those keys from the browser on purpose: its own zoom would scale
   the 3D picture as well.

   Everything here is kept in localStorage: ts.uiScale, ts.codeSize.
   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const UIScale = (function () {
        const STEPS = [1, 1.25, 1.5];
        const CODE = [13, 14, 15, 16, 17, 19, 21, 24, 28], CODE_DEF = 16;
        const root = document.documentElement;
        let mode = "auto", code = CODE_DEF, now = 1;

        function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
        function write(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

        function small() { return window.innerWidth <= 820 || window.innerHeight <= 480; }
        function auto() {
            const w = window.innerWidth, h = window.innerHeight;
            if (w >= 3200 && h >= 1400) return 1.5;
            return w >= 2000 ? 1.25 : 1;
        }
        /* A phone keeps 100 %: its own layout is already laid out for the hand. */
        function value() { return small() ? 1 : mode === "auto" ? auto() : Number(mode) || 1; }

        /* `100vw` inside a zoomed layer is zoomed as well in some engines and
           not in others; what it has to be divided by is measured, once. */
        let vuFactor = null;
        function vu(z) {
            if (z === 1) return 1;
            if (vuFactor === null) {
                const box = document.createElement("div"), in_ = document.createElement("div");
                box.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;zoom:2;";
                in_.style.cssText = "width:10vw;height:1px;";
                box.appendChild(in_);
                (document.body || root).appendChild(box);
                /* local pixels: 10vw of the window if it was scaled, half of it if not */
                vuFactor = in_.offsetWidth > window.innerWidth * 0.075 ? 1 : 0;
                box.remove();
            }
            return vuFactor ? z : 1;
        }

        function apply() {
            const z = value(), changed = z !== now;
            now = z;
            root.style.setProperty("--ui", String(z));
            root.style.setProperty("--ui-inv", String(1 / z));
            root.style.setProperty("--ui-vu", String(vu(z)));
            root.style.setProperty("--code", code + "px");
            /* the room a window has, in the interface's own pixels */
            root.classList.toggle("ui-narrow", window.innerWidth / z < 1000);
            root.classList.toggle("ui-mid", window.innerWidth / z < 1500);
            root.classList.toggle("ui-short", window.innerHeight / z < 620);
            document.querySelectorAll("[data-ui-scale]").forEach(function (n) {
                const v = n.getAttribute("data-ui-scale");
                if (v === "now") { n.textContent = Math.round(z * 100) + "%"; return; }
                n.classList.toggle("on", v === mode);
                n.setAttribute("aria-pressed", v === mode ? "true" : "false");
            });
            document.querySelectorAll("[data-ui-code='now']").forEach(function (n) { n.textContent = String(code); });
            if (typeof settingsState !== "undefined") settingsState.uiScale = mode;
            window.dispatchEvent(new CustomEvent("ui-scale", { detail: { scale: z, code: code, changed: changed } }));      // windows, gutters and the menu follow it
        }

        function set(v) {
            mode = v === "auto" || STEPS.indexOf(Number(v)) < 0 ? "auto" : String(Number(v));
            write("ts.uiScale", mode === "auto" ? null : mode);
            apply();
            toast();
        }
        function step(d) {
            const at = STEPS.indexOf(value());
            set(STEPS[Math.max(0, Math.min(STEPS.length - 1, (at < 0 ? 0 : at) + d))]);
        }
        function bump(d) {
            const at = CODE.indexOf(code);
            code = CODE[Math.max(0, Math.min(CODE.length - 1, (at < 0 ? CODE.indexOf(CODE_DEF) : at) + d))];
            write("ts.codeSize", code === CODE_DEF ? null : String(code));
            apply();
        }

        let toastEl = null, toastTimer = 0;
        function toast() {
            if (!document.body) return;
            if (!toastEl) {
                toastEl = document.createElement("div");
                toastEl.className = "ui-toast";
                toastEl.setAttribute("role", "status");
                document.body.appendChild(toastEl);
            }
            const T = function (k) { try { return t(k); } catch (e) { return k; } };
            toastEl.textContent = T("ui.scale") + ": " + Math.round(now * 100) + "%" + (mode === "auto" ? " · " + T("ui.scale.auto") : "");
            toastEl.classList.add("on");
            clearTimeout(toastTimer);
            toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1400);
        }

        mode = STEPS.indexOf(Number(read("ts.uiScale"))) >= 0 ? String(Number(read("ts.uiScale"))) : "auto";
        code = CODE.indexOf(Number(read("ts.codeSize"))) >= 0 ? Number(read("ts.codeSize")) : CODE_DEF;

        window.addEventListener("resize", apply);
        document.addEventListener("click", function (e) {
            const b = e.target.closest && e.target.closest("[data-ui-step],[data-ui-scale],[data-ui-code]");
            if (!b || b.tagName !== "BUTTON") return;
            if (b.hasAttribute("data-ui-step")) step(Number(b.getAttribute("data-ui-step")));
            else if (b.hasAttribute("data-ui-scale")) set(b.getAttribute("data-ui-scale"));
            else bump(Number(b.getAttribute("data-ui-code")));
        });
        /* capture: the shell's own Ctrl keys must not see these first */
        window.addEventListener("keydown", function (e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
            const d = e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+" || e.key === "=" ? 1
                    : e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-" ? -1
                    : e.code === "Digit0" || e.code === "Numpad0" ? 0 : null;
            if (d === null) return;
            e.preventDefault(); e.stopPropagation();
            if (d) step(d); else set("auto");
        }, true);

        apply();
        return {
            STEPS: STEPS, get: value, mode: function () { return mode; }, code: function () { return code; },
            set: set, step: step, bump: bump, apply: apply
        };
    })();
