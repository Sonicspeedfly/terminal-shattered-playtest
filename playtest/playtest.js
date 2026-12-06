/* ============================================================
   TERMINAL: SHATTERED — playtest shell (game first)
   ------------------------------------------------------------
   The playtest build opens straight into the game's own title screen
   (the crystal, the rain, the void) — no deck, no slides, no loader.
   Its menu is replaced with what a playtester needs:

     [ НАЧАТЬ СЕССИЮ ]            the story: prologue → awakening →
                                  room and terminal → ending → survey
     [ ТЕСТОВЫЙ ПОЛИГОН ]         the AI bench (Ollama or simulation),
                                  the room without the prologue on any
                                  difficulty, and a badge: local PC
                                  backend or web standalone
     [ ТРЕЙЛЕР ]                  frameless cinema, ESC to come back;
                                  plays by itself after 60 s of idle
     [ СЕКРЕТНЫЕ ДАМПЫ // АРХИВ ] what used to live in the presentation:
                                  the pitch slides, the CH-104 broadcast,
                                  the classroom trial video, «Взаперти»,
                                  the cost sheet, the access panel, the
                                  architecture notes
     [ ОСТАВИТЬ ОТЗЫВ ]           the survey (feedback.js), also ?feedback=1

   Built into a playtest folder by tools/build-playtest.js, which adds
   this file, playtest.css, feedback-config.js and feedback.js to the
   game's own index.html and sets <body class="pt">.
   ============================================================ */

    const Playtest = (function () {
        const IDLE_ATTRACT_MS = 60000;
        const T = {
            ru: {
                play: "НАЧАТЬ СЕССИЮ", sandbox: "ТЕСТОВЫЙ ПОЛИГОН // SANDBOX", trailer: "ТРЕЙЛЕР",
                archive: "СЕКРЕТНЫЕ ДАМПЫ // АРХИВ", feedback: "ОСТАВИТЬ ОТЗЫВ", settings: "настройки",
                version: "playtest build · спасибо, что тестируете",
                back: "[ Вернуться в меню · ESC ]", toMenu: "✕ в меню",
                sbTitle: ">_ ТЕСТОВЫЙ ПОЛИГОН",
                sbLead: "проверить отдельные механики без сюжета: комнату и задачи терминала на любой сложности, ИИ-стенд голосового ядра.",
                sbRoom: "КОМНАТА И ТЕРМИНАЛ БЕЗ ПРОЛОГА", sbStory: "ПОЛНЫЙ ПРОЛОГ НА ЭТОЙ СЛОЖНОСТИ", sbAi: "ИИ-СТЕНД ЯДРА (Ollama)",
                sbDiff: "сложность / язык ядра",
                badgeProbe: "проверяю окружение…",
                badgeLocal: "ЛОКАЛЬНЫЙ ПК · сервер подключён", badgeAiOn: "ИИ: Ollama онлайн",
                badgeAiOff: "ИИ: Ollama не запущена — стенд в симуляции",
                badgeWeb: "WEB STANDALONE · без сервера: ИИ в симуляции, озвучка с диска",
                arTitle: ">_ CLASSIFIED // VOIDOS ARCHIVES",
                arLead: "то, что раньше пряталось в презентации. открывайте что хотите.",
                arCh104: "CH-104 // первая трансляция для жюри", arTrial: "видеофиксация апробации в классе",
                arLocked: "«взаперти» // голос из-за двери", arCost: "смета проекта", arPanel: "служебная панель",
                arSlides: "дампы питча // слайды", arArch: "архитектура voidos // заметки разработчика",
                reader: ">_ ДАМП", lang: "язык"
            },
            en: {
                play: "START SESSION", sandbox: "TEST POLYGON // SANDBOX", trailer: "TRAILER",
                archive: "SECRET DUMPS // ARCHIVE", feedback: "LEAVE FEEDBACK", settings: "settings",
                version: "playtest build · thank you for testing",
                back: "[ Back to menu · ESC ]", toMenu: "✕ to menu",
                sbTitle: ">_ TEST POLYGON",
                sbLead: "try single mechanics without the story: the room and the terminal tasks on any difficulty, the core's AI bench.",
                sbRoom: "ROOM AND TERMINAL, NO PROLOGUE", sbStory: "FULL PROLOGUE ON THIS DIFFICULTY", sbAi: "CORE AI BENCH (Ollama)",
                sbDiff: "difficulty / kernel language",
                badgeProbe: "checking the environment…",
                badgeLocal: "LOCAL PC · server connected", badgeAiOn: "AI: Ollama online",
                badgeAiOff: "AI: Ollama not running — bench in simulation",
                badgeWeb: "WEB STANDALONE · no server: AI simulated, voice from disk",
                arTitle: ">_ CLASSIFIED // VOIDOS ARCHIVES",
                arLead: "what used to hide in the presentation. open anything.",
                arCh104: "CH-104 // the first broadcast to the jury", arTrial: "classroom trial footage",
                arLocked: "«locked in» // a voice behind the door", arCost: "project cost sheet", arPanel: "access panel",
                arSlides: "pitch dumps // slides", arArch: "voidos architecture // developer notes",
                reader: ">_ DUMP", lang: "language"
            },
            tj: { play: "ОҒОЗИ СЕССИЯ", sandbox: "ПОЛИГОНИ САНҶИШӢ // SANDBOX", trailer: "ТРЕЙЛЕР",
                  archive: "ДАМПҲОИ ПИНҲОНӢ // АРХИВ", feedback: "ФИКР ГУЗОРЕД", settings: "танзимот" }
        };
        T.tj_col = T.tj;
        const DIFFS = [["easy", "Python"], ["medium", "C++"], ["hard", "C"]];

        let menuMode = true, idleTimer = 0, cine = null, drawer = null, sbDiff = "medium";

        function loc() { return (typeof settingsState !== "undefined" && settingsState.locale) || "ru"; }
        function s(k) { const l = T[loc()] || T.ru; return l[k] != null ? l[k] : (T.ru[k] != null ? T.ru[k] : k); }
        function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
        function sfx(n, a) { if (typeof Audio !== "undefined" && Audio[n]) try { Audio[n](a); } catch (e) {} }

        /* ---- the menu --------------------------------------------------- */

        function renderMenu() {
            const menu = document.getElementById("bootMenu");
            if (!menu) return;
            const item = function (act, key, cls) {
                return '<li><button class="boot-btn' + (cls ? " " + cls : "") + '" data-action="pt-' + act + '"><span class="arrow">&gt;</span><span>' +
                       esc(s(key)) + '</span></button></li>';
            };
            menu.innerHTML = item("play", "play", "pt-primary") + item("sandbox", "sandbox") + item("trailer", "trailer") +
                             item("archive", "archive") + item("feedback", "feedback") +
                             '<li class="pt-minor"><button class="boot-btn" data-action="pt-settings"><span class="arrow">&gt;</span><span>' + esc(s("settings")) +
                             '</span></button><button class="boot-btn pt-lang" data-action="pt-lang"><span>' + esc(loc().replace("_col", "·col").toUpperCase()) + '</span></button></li>';
            const ver = document.querySelector(".boot-version");
            if (ver) ver.textContent = s("version");
            document.title = "terminal: shattered — playtest";   // the deck names the tab after itself
        }

        function onMenuClick(e) {
            const btn = e.target.closest(".boot-btn");
            if (!btn || !/^pt-/.test(btn.dataset.action || "")) return;
            e.stopPropagation();                 // the menu click sound comes from 11-settings already
            const a = btn.dataset.action.slice(3);
            if (a === "play") startSession(false);
            else if (a === "sandbox") openSandbox();
            else if (a === "trailer") openTrailer(false);
            else if (a === "archive") openArchive();
            else if (a === "feedback") { if (typeof Feedback !== "undefined") Feedback.open(); }
            else if (a === "settings") { if (typeof renderSettingsPopup === "function") renderSettingsPopup(); }
            else if (a === "lang") cycleLang();
        }

        function cycleLang() {
            const order = ["ru", "en", "tj", "tj_col"];
            const next = order[(order.indexOf(loc()) + 1) % order.length];
            settingsState.locale = next;
            try { localStorage.setItem("ts.locale", next); } catch (e) {}
            if (typeof applySettings === "function") applySettings();
            renderMenu();
        }

        /* ---- the game ------------------------------------------------------ */

        function showMenu(on) {
            menuMode = on;
            const boot = document.getElementById("bootscreen");
            if (boot) boot.style.display = on ? "" : "none";
            if (on) { renderMenu(); armIdle(); } else clearTimeout(idleTimer);
        }

        /* skipPrologue: straight into the room (the sandbox); diff: pick the
           difficulty card for the player once the demo offers it */
        function startSession(skipPrologue, diff) {
            closeDrawer();
            if (typeof Telemetry !== "undefined") Telemetry.setEntry(skipPrologue ? "sandbox" : "story");
            window.__skipPrologue = !!skipPrologue;
            sfx("stopMusic");
            showMenu(false);
            if (typeof window.__openDemoGame !== "function") return;
            window.__openDemoGame();
            const root = document.getElementById("demoGame");
            const close = document.getElementById("dgClose");
            if (close) close.textContent = s("toMenu");
            if (diff && root) {
                let tries = 0;
                const pick = function () {
                    if (root.getAttribute("data-stage") === "diff") {
                        const card = root.querySelector(".dg-diff-card." + diff);
                        if (card) card.click();
                        return;
                    }
                    if (++tries < 80) setTimeout(pick, 150);
                };
                pick();
            }
        }

        /* the demo closed (its ✕, or Escape at the end): back to the menu */
        function watchDemo() {
            const root = document.getElementById("demoGame");
            if (!root || typeof MutationObserver === "undefined") return;
            let was = false;
            new MutationObserver(function () {
                const now = root.classList.contains("open");
                if (was && !now) { window.__skipPrologue = false; showMenu(true); }
                was = now;
            }).observe(root, { attributes: true, attributeFilter: ["class"] });
        }

        /* ---- trailer --------------------------------------------------- */

        function openTrailer(attract) {
            if (cine) return;
            closeDrawer();
            if (!attract && typeof Telemetry !== "undefined") Telemetry.mark("trailerWatched");
            clearTimeout(idleTimer);
            const small = Math.min(screen.width || 0, screen.height || 0) < 600;
            cine = document.createElement("div");
            cine.className = "pt-cine" + (attract ? " attract" : "");
            cine.innerHTML = '<video playsinline preload="auto" poster="assets/video/trailer.poster.jpg" src="assets/video/trailer.' +
                             (small ? "480" : "720") + '.mp4"></video><button type="button" class="pt-back">' + esc(s("back")) + '</button>';
            document.body.appendChild(cine);
            const v = cine.querySelector("video");
            sfx("stopMusic");
            if (attract) v.muted = true;
            else {
                const m = (typeof settingsState !== "undefined" && Number.isFinite(settingsState.volMaster)) ? settingsState.volMaster : 70;
                v.volume = Math.max(0, Math.min(1, m / 100));
            }
            v.play().catch(function () { v.muted = true; v.play().catch(function () {}); });
            v.addEventListener("ended", closeTrailer);
            cine.querySelector(".pt-back").addEventListener("click", closeTrailer);
            requestAnimationFrame(function () { if (cine) cine.classList.add("on"); });
        }
        function closeTrailer() {
            if (!cine) return;
            const c = cine;
            cine = null;
            const v = c.querySelector("video");
            try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) {}
            c.classList.remove("on");
            setTimeout(function () { c.remove(); }, 300);
            armIdle();
        }

        /* the menu sitting idle for a minute plays the trailer, muted, as an
           attract loop; anything the visitor does ends it */
        function armIdle() {
            clearTimeout(idleTimer);
            if (!menuMode) return;
            idleTimer = setTimeout(function () {
                const busy = cine || drawer || (typeof Feedback !== "undefined" && Feedback.isOpen) ||
                             document.querySelector(".boot-popup-back.open, .ji, .ev:not([hidden]), .aisb.open");
                if (menuMode && !busy) openTrailer(true); else armIdle();
            }, IDLE_ATTRACT_MS);
        }
        function onActivity(e) {
            if (cine && cine.classList.contains("attract")) {
                if (e && e.type === "keydown") { e.preventDefault(); e.stopPropagation(); }
                closeTrailer();
                return;
            }
            if (menuMode && !cine) armIdle();
        }

        /* ---- drawers: sandbox, archive, reader --------------------------- */

        function openDrawer(cls, html) {
            closeDrawer();
            drawer = document.createElement("div");
            drawer.className = "pt-drawer " + cls;
            drawer.innerHTML = '<div class="pt-panel">' + html + '<button type="button" class="pt-back">' + esc(s("back")) + '</button></div>';
            drawer.addEventListener("click", function (e) {
                if (e.target === drawer || e.target.closest(".pt-back")) closeDrawer();
            });
            document.body.appendChild(drawer);
            requestAnimationFrame(function () { if (drawer) drawer.classList.add("on"); });
            return drawer;
        }
        function closeDrawer() {
            if (!drawer) return;
            const d = drawer;
            drawer = null;
            d.classList.remove("on");
            setTimeout(function () { d.remove(); }, 250);
        }

        function openSandbox() {
            if (typeof Telemetry !== "undefined") Telemetry.mark("sandboxVisited");
            const d = openDrawer("pt-sandbox",
                '<h2>' + esc(s("sbTitle")) + '</h2><p class="pt-lead">' + esc(s("sbLead")) + '</p>' +
                '<div class="pt-badge" data-state="probe">' + esc(s("badgeProbe")) + '</div>' +
                '<div class="pt-label">' + esc(s("sbDiff")) + '</div>' +
                '<div class="pt-diffs">' + DIFFS.map(function (x) {
                    return '<button type="button" data-diff="' + x[0] + '"' + (x[0] === sbDiff ? ' class="on"' : "") + '>' + x[1] + '</button>';
                }).join("") + '</div>' +
                '<div class="pt-list">' +
                  '<button type="button" data-go="room">&gt; ' + esc(s("sbRoom")) + '</button>' +
                  '<button type="button" data-go="story">&gt; ' + esc(s("sbStory")) + '</button>' +
                  '<button type="button" data-go="ai">&gt; ' + esc(s("sbAi")) + '</button>' +
                '</div>');
            d.addEventListener("click", function (e) {
                const df = e.target.closest("[data-diff]");
                if (df) {
                    sbDiff = df.dataset.diff;
                    d.querySelectorAll("[data-diff]").forEach(function (b) { b.classList.toggle("on", b === df); });
                    return;
                }
                const go = e.target.closest("[data-go]");
                if (!go) return;
                sfx("playClick");
                if (go.dataset.go === "room") startSession(true, sbDiff);
                else if (go.dataset.go === "story") { if (typeof Telemetry !== "undefined") Telemetry.setEntry("sandbox"); startSession(false, sbDiff); }
                else if (go.dataset.go === "ai" && typeof AiSandbox !== "undefined") { closeDrawer(); AiSandbox.open(); }
            });
            probeBackend(d.querySelector(".pt-badge"));
        }

        /* Local PC (serve.js answers) or a static page on the web; and with
           a server, whether Ollama is up for the AI bench */
        function timed(url, ms) {
            const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
            const id = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
            return fetch(url, { cache: "no-store", signal: ctl ? ctl.signal : undefined })
                .then(function (r) { clearTimeout(id); return r.status; }, function () { clearTimeout(id); return 0; });
        }
        function probeBackend(badge) {
            if (!badge) return;
            if (!/^https?:$/.test(location.protocol) || window.__STATIC_HOST) { badge.dataset.state = "web"; badge.textContent = s("badgeWeb"); return; }
            timed("api/tts/info", 2500).then(function (st) {
                if (st !== 200) { badge.dataset.state = "web"; badge.textContent = s("badgeWeb"); return; }
                return timed("api/ollama/version", 2500).then(function (o) {
                    badge.dataset.state = o === 200 ? "ai" : "local";
                    badge.textContent = s("badgeLocal") + " · " + (o === 200 ? s("badgeAiOn") : s("badgeAiOff"));
                });
            });
        }

        function openArchive() {
            const items = [
                ["ch104", "arCh104"], ["trial", "arTrial"], ["locked", "arLocked"],
                ["slides", "arSlides"], ["arch", "arArch"], ["cost", "arCost"], ["panel", "arPanel"]
            ];
            const d = openDrawer("pt-archive",
                '<h2>' + esc(s("arTitle")) + '</h2><p class="pt-lead">' + esc(s("arLead")) + '</p>' +
                '<div class="pt-list">' + items.map(function (x, i) {
                    return '<button type="button" data-open="' + x[0] + '"><span class="pt-idx">0x' + (0x10 + i).toString(16).toUpperCase() +
                           '</span> ' + esc(s(x[1])) + '</button>';
                }).join("") + '</div>');
            d.addEventListener("click", function (e) {
                const it = e.target.closest("[data-open]");
                if (!it) return;
                if (typeof Telemetry !== "undefined") Telemetry.mark("secretsOpened");
                sfx("playOpen");
                openSecret(it.dataset.open);
            });
        }

        function openSecret(id) {
            if (id === "slides") return openSlides();
            if (id === "arch") return openNotes();
            closeDrawer();
            try {
                if (id === "ch104" && typeof JuryIntro !== "undefined") { sfx("stopMusic"); JuryIntro.run({}); }
                else if (id === "trial" && typeof Evidence !== "undefined") Evidence.open();
                else if (id === "locked" && typeof VoiceExtras !== "undefined") VoiceExtras.fireSecret();
                else if (id === "cost" && typeof Backstage !== "undefined") Backstage.openCost();
                else if (id === "panel" && typeof Backstage !== "undefined") Backstage.openPanel();
            } catch (e) { console.warn("[playtest] archive:", e); }
        }

        /* the pitch, as dumps: every slide's title and body, read in place */
        function openSlides() {
            const list = (typeof SLIDES !== "undefined" && SLIDES) || [];
            const d = openDrawer("pt-reader",
                '<h2>' + esc(s("arSlides")) + '</h2><div class="pt-tabs">' + list.map(function (sl, i) {
                    return '<button type="button" data-i="' + i + '"' + (i === 0 ? ' class="on"' : "") + '>' + String(i).padStart(2, "0") + '</button>';
                }).join("") + '</div><div class="pt-doc body-text"></div>');
            const show = function (i) {
                const sl = list[i] || {};
                d.querySelector(".pt-doc").innerHTML = '<h3>' + esc(sl.title || "") + '</h3><div class="pt-sub">' + esc(sl.sub || "") + '</div>' + (sl.body || "");
                d.querySelectorAll(".pt-tabs button").forEach(function (b) { b.classList.toggle("on", +b.dataset.i === i); });
            };
            d.addEventListener("click", function (e) { const b = e.target.closest(".pt-tabs button"); if (b) show(+b.dataset.i); });
            show(0);
        }
        function openNotes() {
            const d = openDrawer("pt-reader", '<h2>' + esc(s("arArch")) + '</h2><pre class="pt-doc pt-md">…</pre>');
            fetch("docs/ARCHITECTURE.md").then(function (r) { return r.ok ? r.text() : ""; }).then(function (txt) {
                const pre = d.querySelector(".pt-md");
                if (pre) pre.textContent = txt || "—";
            }).catch(function () {});
        }

        /* ---- start ------------------------------------------------------- */

        function init() {
            document.body.classList.add("pt");
            /* the deck's loader trailer (16b-trailer.js) is not used here: keep it
               from pre-loading its video at the title screen (not saved to settings) */
            if (typeof settingsState !== "undefined") settingsState.juryIntro = "off";
            renderMenu();
            const menu = document.getElementById("bootMenu");
            if (menu) menu.addEventListener("click", onMenuClick, true);
            watchDemo();
            /* the old deck's CH-104 ghost and its 104 code start the deck's
               loader; in the playtest the broadcast lives in the archive */
            window.addEventListener("keydown", function (e) {
                if (menuMode && /^[0-9]$/.test(e.key) && !/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || "")) e.stopImmediatePropagation();
            }, true);
            window.addEventListener("keydown", function (e) {
                if (e.key === "Escape") {
                    if (cine) { e.preventDefault(); closeTrailer(); return; }
                    if (drawer) { e.preventDefault(); closeDrawer(); return; }
                }
                onActivity(e);
            }, true);
            ["pointerdown", "pointermove", "wheel", "touchstart"].forEach(function (ev) {
                window.addEventListener(ev, onActivity, { passive: true, capture: true });
            });
            /* the language can change from the settings popup too */
            let shown = loc();
            setInterval(function () { if (loc() !== shown) { shown = loc(); renderMenu(); } }, 700);
            if (typeof Feedback !== "undefined") Feedback.onClose = function () { if (menuMode) armIdle(); };
            armIdle();
        }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
        else init();

        return { start: startSession, trailer: openTrailer, sandbox: openSandbox, archive: openArchive, relabel: renderMenu };
    })();
