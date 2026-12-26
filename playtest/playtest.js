/* ============================================================
   TERMINAL: SHATTERED — playtest shell (game first)
   ------------------------------------------------------------
   The playtest build opens straight into the game's own title screen
   (the crystal, the rain, the void) — no deck, no slides, no loader.
   Its menu is replaced with what a playtester needs:

     [ ПРОДОЛЖИТЬ ]               the saved run (05c-session.js), with what
                                  is in it said underneath; dimmed when
                                  there is none — the two always stand
                                  together
     [ НОВАЯ ИГРА ]               the story from the start, difficulty
                                  chosen again: prologue → awakening →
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

     [ БЛАГОДАРНОСТИ ]            the bottom row, next to the build number: the
                                  playtesters and the credits (js/core/12-credits.js)

   Built into a playtest folder by tools/build-playtest.js, which adds
   this file, playtest.css, feedback-config.js and feedback.js to the
   game's own index.html and sets <body class="pt">.
   ============================================================ */

    const Playtest = (function () {
        const IDLE_ATTRACT_MS = 60000;
        const T = {
            ru: {
                play: "НОВАЯ ИГРА", cont: "ПРОДОЛЖИТЬ", contNone: "сохранений пока нет", contDone: "эпизод пройден · вернёт к открытому шлюзу",
                contAt: "починено {n} из {total}", dEasy: "лёгкая", dMedium: "средняя", dHard: "высокая", dCycle: "ЦИКЛ 42", min: "мин",
                newTitle: "НОВАЯ ИГРА", newLead: "У вас есть незаконченное прохождение: {save}. Новая игра заменит его, когда вы дойдёте до комнаты с терминалом. До этого момента старое сохранение цело.",
                newGo: "НАЧАТЬ ЗАНОВО И ВЫБРАТЬ СЛОЖНОСТЬ", newCont: "ПРОДОЛЖИТЬ СТАРОЕ", sandbox: "ТЕСТОВЫЙ ПОЛИГОН // SANDBOX", trailer: "ТРЕЙЛЕР",
                archive: "СЕКРЕТНЫЕ ДАМПЫ // АРХИВ", feedback: "ОСТАВИТЬ ОТЗЫВ", settings: "настройки",
                version: "playtest build {n} · спасибо, что тестируете",
                back: "[ Вернуться в меню · ESC ]",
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
                play: "NEW GAME", cont: "CONTINUE", contNone: "no saved game yet", contDone: "episode finished · back to the open airlock",
                contAt: "{n} of {total} repaired", dEasy: "easy", dMedium: "medium", dHard: "hard", dCycle: "CYCLE 42", min: "min",
                newTitle: "NEW GAME", newLead: "You have an unfinished run: {save}. A new game replaces it once you reach the room with the terminal. Until then the old save is safe.",
                newGo: "START OVER AND PICK A DIFFICULTY", newCont: "CONTINUE THE OLD ONE", sandbox: "TEST POLYGON // SANDBOX", trailer: "TRAILER",
                archive: "SECRET DUMPS // ARCHIVE", feedback: "LEAVE FEEDBACK", settings: "settings",
                version: "playtest build {n} · thank you for testing",
                back: "[ Back to menu · ESC ]",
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
            tj: { play: "БОЗИИ НАВ", cont: "ИДОМА", contNone: "нигоҳдорӣ ҳанӯз нест", contDone: "эпизод ба охир расид · ба назди шлюзи кушода",
                  contAt: "{n} аз {total} таъмир шуд", dEasy: "осон", dMedium: "миёна", dHard: "душвор", dCycle: "ДАВРАИ 42", min: "дақ.",
                  newTitle: "БОЗИИ НАВ", newLead: "Шумо бозии нотамом доред: {save}. Бозии нав онро вақте иваз мекунад, ки ба ҳуҷраи терминал мерасед.",
                  newGo: "АЗ НАВ ОҒОЗ КАРДАН", newCont: "ИДОМАИ БОЗИИ КӮҲНА", back: "[ Ба меню · ESC ]", sandbox: "ПОЛИГОНИ САНҶИШӢ // SANDBOX", trailer: "ТРЕЙЛЕР",
                  archive: "ДАМПҲОИ ПИНҲОНӢ // АРХИВ", feedback: "ФИКР ГУЗОРЕД", settings: "танзимот" }
        };
        T.tj_col = T.tj;
        const DIFFS = [["easy", "Python"], ["medium", "C++"], ["hard", "C"]];

        let menuMode = true, idleTimer = 0, cine = null, drawer = null, backTo = null, sbDiff = "medium";

        function loc() { return (typeof settingsState !== "undefined" && settingsState.locale) || "ru"; }
        function s(k) { const l = T[loc()] || T.ru; return l[k] != null ? l[k] : (T.ru[k] != null ? T.ru[k] : k); }
        function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
        function sfx(n, a) { if (typeof Audio !== "undefined" && Audio[n]) try { Audio[n](a); } catch (e) {} }

        /* ---- the menu --------------------------------------------------- */

        /* still: the same menu in another language, not a new entrance */
        let shown = "";
        function renderMenu(still) {
            const menu = document.getElementById("bootMenu");
            if (!menu) return;
            const held = menu.contains(document.activeElement) ? document.activeElement.getAttribute("data-action") : "";
            shown = loc();
            menu.classList.toggle("pt-still", still === true);
            const item = function (act, key, cls, note, off) {
                return '<li><button class="boot-btn' + (cls ? " " + cls : "") + '" data-action="pt-' + act + '"' + (off ? " disabled" : "") +
                       '><span class="arrow">&gt;</span><span>' + esc(s(key)) + (note ? '<small class="pt-note">' + esc(note) + '</small>' : "") + '</span></button></li>';
            };
            const save = savedRun();
            menu.innerHTML = item("continue", "cont", save ? "pt-primary" : "pt-off", save ? saveLine(save) : s("contNone"), !save) +
                             item("play", "play", save ? "" : "pt-primary") + item("sandbox", "sandbox") + item("trailer", "trailer") +
                             item("archive", "archive") + item("feedback", "feedback") +
                             '<li class="pt-minor"><button class="boot-btn" data-action="pt-settings"><span class="arrow">&gt;</span><span>' + esc(s("settings")) +
                             '</span></button><button class="boot-btn pt-lang" data-action="pt-lang"><span>' + esc(loc().replace("_col", "·col").toUpperCase()) + '</span></button>' +
                             (thanksWord() ? '<button class="boot-btn pt-thx-in" data-action="pt-thanks"><span>' + esc(thanksWord().replace(/[\[\]]/g, "").trim()) + '</span></button>' : "") + '</li>';
            const again = held && menu.querySelector('[data-action="' + held + '"]');
            if (again) again.focus();
            renderFoot();
            document.title = "terminal: shattered — playtest";   // the deck names the tab after itself
        }

        /* the bottom row: who tested it and which build this is. On a phone the
           button stands in the last row of the menu instead (playtest.css) */
        function thanksWord() { return typeof PlaytestCredits !== "undefined" ? PlaytestCredits.word("button") : ""; }
        function renderFoot() {
            const boot = document.getElementById("bootscreen"), ver = document.querySelector(".boot-version");
            if (!boot || !ver) return;
            let foot = document.getElementById("ptFoot");
            if (!foot) {
                foot = document.createElement("div");
                foot.id = "ptFoot"; foot.className = "pt-foot";
                const btn = document.createElement("button");
                btn.type = "button"; btn.className = "pt-thx"; btn.dataset.action = "pt-thanks";
                btn.addEventListener("click", function () { sfx("playClick"); openThanks(); });
                foot.append(btn, ver);
                boot.appendChild(foot);
            }
            const n = String((window.FEEDBACK_CONFIG || {}).BUILD || "").replace(/^\D+/, "");
            ver.textContent = s("version").replace("{n}", n).replace("  ", " ");
            foot.firstChild.textContent = thanksWord();
            foot.firstChild.hidden = !thanksWord();
        }

        /* the run in this browser (05c-session.js) and how the menu puts it */
        function savedRun() { return typeof SaveGame !== "undefined" ? SaveGame.info() : null; }
        function saveLine(x) {
            const diff = s({ easy: "dEasy", medium: "dMedium", hard: "dHard", cycle42: "dCycle" }[x.diff]);
            const rest = x.done ? s("contDone") : s("contAt").replace("{n}", x.solved).replace("{total}", x.total);
            const min = Math.max(1, Math.round(x.played / 60000));
            return diff + " · " + rest + (x.done ? "" : " · " + min + " " + s("min"));
        }
        /* a new game never eats an unfinished one without saying so */
        function newGame() {
            const save = savedRun();
            if (!save || save.done) { startSession(false); return; }
            const d = openDrawer("pt-new",
                '<h2>&gt;_ ' + esc(s("newTitle")) + '</h2><p class="pt-lead">' + esc(s("newLead").replace("{save}", saveLine(save))) + '</p>' +
                '<div class="pt-list"><button type="button" data-new="go">&gt; ' + esc(s("newGo")) + '</button>' +
                '<button type="button" data-new="cont">&gt; ' + esc(s("newCont")) + '</button></div>');
            d.addEventListener("click", function (e) {
                const b = e.target.closest("[data-new]");
                if (!b) return;
                sfx("playClick");
                if (b.dataset.new === "go") startSession(false); else continueSession();
            });
            const first = d.querySelector("[data-new]");
            if (first) first.focus();
        }
        function continueSession() {
            closeDrawer();
            if (typeof window.__resumeDemoGame !== "function" || !savedRun()) { renderMenu(); return; }
            if (typeof Telemetry !== "undefined") Telemetry.setEntry("continue");
            window.__skipPrologue = false;
            sfx("stopMusic");
            showMenu(false);
            if (!window.__resumeDemoGame()) showMenu(true);
        }

        function onMenuClick(e) {
            const btn = e.target.closest(".boot-btn");
            if (!btn || !/^pt-/.test(btn.dataset.action || "")) return;
            e.stopPropagation();                 // the menu click sound comes from 11-settings already
            const a = btn.dataset.action.slice(3);
            if (a === "continue") continueSession();
            else if (a === "play") newGame();
            else if (a === "sandbox") openSandbox();
            else if (a === "trailer") openTrailer(false);
            else if (a === "archive") openArchive();
            else if (a === "feedback") { if (typeof Feedback !== "undefined") Feedback.open(); }
            else if (a === "settings") { if (typeof renderSettingsPopup === "function") renderSettingsPopup(); }
            else if (a === "lang") cycleLang();
            else if (a === "thanks") openThanks();
        }

        function cycleLang() {
            const order = ["ru", "en", "tj", "tj_col"];
            const next = order[(order.indexOf(loc()) + 1) % order.length];
            settingsState.locale = next;
            try { localStorage.setItem("ts.locale", next); } catch (e) {}
            if (typeof applySettings === "function") applySettings();
            renderMenu(true);
        }

        /* ---- the game ------------------------------------------------------ */

        function showMenu(on) {
            menuMode = on;
            const boot = document.getElementById("bootscreen");
            if (boot) boot.style.display = on ? "" : "none";
            if (on) { renderMenu(); armIdle(); } else clearTimeout(idleTimer);
        }

        /* skipPrologue: straight into the room (the sandbox); diff: pick the
           difficulty card for the player once the demo offers it. A sandbox
           run (either of the two) neither saves nor touches the saved game */
        function startSession(skipPrologue, diff, sandbox) {
            closeDrawer();
            if (typeof Telemetry !== "undefined") Telemetry.setEntry(skipPrologue ? "sandbox" : "story");
            window.__skipPrologue = !!skipPrologue;
            window.__dgNoSave = !!(skipPrologue || sandbox);
            sfx("stopMusic");
            showMenu(false);
            if (typeof window.__openDemoGame !== "function") return;
            window.__openDemoGame();
            const root = document.getElementById("demoGame");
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

        /* the demo closed (its pause menu, or the end screen): back to the menu */
        function watchDemo() {
            const root = document.getElementById("demoGame");
            if (!root || typeof MutationObserver === "undefined") return;
            let was = false;
            new MutationObserver(function () {
                const now = root.classList.contains("open");
                if (was && !now) { window.__skipPrologue = false; window.__dgNoSave = false; showMenu(true); }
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
            if (backTo && document.contains(backTo)) backTo.focus({ preventScroll: true });
            backTo = null;
        }

        /* the playtesters and the credits (js/core/12-credits.js), without the ending */
        function openThanks() {
            if (typeof PlaytestCredits === "undefined") return;
            const from = document.activeElement, d = openDrawer("pt-thanks", '<div class="pt-thanks-body" tabindex="0"></div>');
            const body = d.querySelector(".pt-thanks-body");
            body.append(PlaytestCredits.block(), PlaytestCredits.crew());
            d.setAttribute("role", "dialog");
            d.setAttribute("aria-label", PlaytestCredits.word("title"));
            body.focus({ preventScroll: true });
            backTo = from && from !== document.body ? from : null;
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
                else if (go.dataset.go === "story") { if (typeof Telemetry !== "undefined") Telemetry.setEntry("sandbox"); startSession(false, sbDiff, true); }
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

        /* The pitch and the developer notes were written for the jury and call
           both of them by name. In Episode 0 nobody has said the names yet, so
           in the archive they are struck out, as in any file let out early. */
        const NAMES = /ALICE_CORE|Alice|Элис(?=ро|$|[^А-Яа-яЁёӣӯҳҷқғ])|Алис[аыуое]й?(?![а-яё])|Neikon|Neykon|Н[еэ]йкон(?:а|у|ом|е|ай)?(?![а-яё])/gi;
        function strike(text) { return text.replace(NAMES, function (n) { return "█".repeat(Math.min(n.length, 6)); }); }
        function strikeIn(el) {
            const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            while (walk.nextNode()) {
                const n = walk.currentNode, clean = strike(n.nodeValue);
                if (clean !== n.nodeValue) n.nodeValue = clean;
            }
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
                strikeIn(d.querySelector(".pt-doc"));
                d.querySelectorAll(".pt-tabs button").forEach(function (b) { b.classList.toggle("on", +b.dataset.i === i); });
            };
            d.addEventListener("click", function (e) { const b = e.target.closest(".pt-tabs button"); if (b) show(+b.dataset.i); });
            show(0);
        }
        function openNotes() {
            const d = openDrawer("pt-reader", '<h2>' + esc(s("arArch")) + '</h2><pre class="pt-doc pt-md">…</pre>');
            fetch("docs/ARCHITECTURE.md").then(function (r) { return r.ok ? r.text() : ""; }).then(function (txt) {
                const pre = d.querySelector(".pt-md");
                if (pre) pre.textContent = strike(txt) || "—";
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
            setInterval(function () { if (loc() !== shown) renderMenu(true); }, 700);
            if (typeof Feedback !== "undefined") Feedback.onClose = function () { if (menuMode) armIdle(); };
            armIdle();
        }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
        else init();

        return { start: startSession, trailer: openTrailer, sandbox: openSandbox, archive: openArchive, relabel: renderMenu };
    })();
