/* ============================================================
   TERMINAL: SHATTERED — how large the interface is
   ------------------------------------------------------------
   The interface sizes itself. Every layer of the page but the 3D picture
   is drawn through CSS `zoom: var(--ui)` (styles.css, "INTERFACE SCALE"),
   and --ui follows the window: the layout is made for BASE_W x BASE_H,
   and a larger window gets the same picture, larger. A page cannot ask how
   many inches the monitor has, and need not: the windows, the letters and
   the buttons take the same share of any screen. Nothing to choose, no
   percentages on show, and it follows the window as it is resized, moved
   to another monitor or put on the full screen. Below BASE it stays 1.

   For whoever still wants it otherwise there are two notches off that,
   smaller and larger: Settings, Video, or Ctrl+= / Ctrl+- (Ctrl+0 goes
   back). The page takes those keys from the browser on purpose: its own
   zoom would scale the 3D picture as well.

   The type in the code, the notepad, the logs, the journal and the
   terminal has its own size on top: var(--code), 13-28 px, 16 to begin
   with. A- / A+ in the window's title bar.

   Kept in localStorage: ts.uiSize, ts.codeSize.
   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const UIScale = (function () {
        const BASE_W = 1720, BASE_H = 900, MAX = 4;
        const SIZES = { small: 0.85, auto: 1, large: 1.2 }, ORDER = ["small", "auto", "large"];
        const CODE = [13, 14, 15, 16, 17, 19, 21, 24, 28], CODE_DEF = 16;
        const root = document.documentElement;
        let mode = "auto", code = CODE_DEF, now = 1;

        function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
        function write(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

        function small() { return window.innerWidth <= 820 || window.innerHeight <= 480; }
        function auto() {
            const z = Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
            return Math.max(1, Math.min(MAX, Math.round(z * 20) / 20));      // in steps of 5 %, so that dragging the window's edge does not shimmer
        }
        /* A phone keeps 1: its own layout is already laid out for the hand. */
        function value() { return small() ? 1 : Math.round(auto() * SIZES[mode] * 100) / 100; }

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
            document.querySelectorAll("[data-ui-code='now']").forEach(function (n) { n.textContent = String(code); });
            if (typeof settingsState !== "undefined") settingsState.uiSize = mode;
            window.dispatchEvent(new CustomEvent("ui-scale", { detail: { scale: z, code: code, changed: changed } }));      // windows, gutters and the menu follow it
        }

        function set(v) {
            mode = SIZES[v] ? v : "auto";
            write("ts.uiSize", mode === "auto" ? null : mode);
            apply();
        }
        function step(d) {
            set(ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(mode) + d))]);
            toast();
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
            toastEl.textContent = T("ui.scale") + ": " + T("ui.scale." + mode);
            toastEl.classList.add("on");
            clearTimeout(toastTimer);
            toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1400);
        }

        /* Builds 3 and 4 kept a percentage here, chosen on some other window */
        write("ts.uiScale", null);
        mode = SIZES[read("ts.uiSize")] ? read("ts.uiSize") : "auto";
        code = CODE.indexOf(Number(read("ts.codeSize"))) >= 0 ? Number(read("ts.codeSize")) : CODE_DEF;

        window.addEventListener("resize", apply);
        document.addEventListener("click", function (e) {
            const b = e.target.closest && e.target.closest("[data-ui-code]");
            if (b && b.tagName === "BUTTON") bump(Number(b.getAttribute("data-ui-code")));
        });
        /* capture: the shell's own Ctrl keys must not see these first */
        window.addEventListener("keydown", function (e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
            const d = e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+" || e.key === "=" ? 1
                    : e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-" ? -1
                    : e.code === "Digit0" || e.code === "Numpad0" ? 0 : null;
            if (d === null) return;
            e.preventDefault(); e.stopPropagation();
            if (d) step(d); else { set("auto"); toast(); }
        }, true);

        apply();
        return {
            get: value, mode: function () { return mode; }, code: function () { return code; },
            set: set, step: step, bump: bump, apply: apply
        };
    })();
