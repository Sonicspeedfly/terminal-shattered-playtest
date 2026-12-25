/* ============================================================
TERMINAL: SHATTERED — playtest telemetry + post-session survey
Telemetry. Collected quietly in memory while the page is open —
no network until the player sends a survey: session id, start,
duration, language, how they came in (story / sandbox /
direct_feedback), the furthest stage (menu → prologue →
awakening → room → task_1…N → completed), difficulty, compile
attempts, hints, whether they watched the trailer, visited the
sandbox, opened the archive, the screen and a short user agent.
It listens to the demo's own event stream (dg:event, 06-demo.js)
and to VoidScene.stage() for the prologue and the wake-up.

The course of the game itself, step by step, is written down by
playtest/trace.js and rides along as telemetry.trace.

Survey. Opens by itself a few seconds after the ending, from the
menu's [ ОСТАВИТЬ ОТЗЫВ ] and with ?feedback=1. A minute to fill:
chips, three 1–5 ratings, tags, Steam intent, two open answers.
It says that the log goes with it and gives the log as a file.

Delivery (feedback-config.js): always a copy in localStorage
(ts_feedback_history; ts_feedback_outbox until the cloud has it);
the cloud collector if TELEMETRY_ENDPOINT_URL is set (text/plain,
no CORS preflight); the local server's /api/feedback in parallel,
silently ignored on a static host. What is read by people, the
letter and the .txt download, is written by playtest/report.js;
the .txt has the raw data at its end and analytics.html opens it.
============================================================ */

const Telemetry = (function () {
    const RANK = { menu: 0, prologue: 1, awakening: 2, room: 3 };
    const DIFF = { easy: "python", medium: "cpp", hard: "c" };
    function uuid() {
        try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
        return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            return (c === "x" ? r : (r & 3 | 8)).toString(16);
        });
    }
    function uaSummary() {
        const u = navigator.userAgent || "";
        const b = (u.match(/(Edg|OPR|YaBrowser|Firefox|Chrome|Version)\/(\d+)/) || []);
        const name = { Edg: "Edge", OPR: "Opera", YaBrowser: "Yandex", Firefox: "Firefox", Chrome: "Chrome", Version: "Safari" }[b[1]] || "?";
        const os = /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Windows/.test(u) ? "Windows"
                 : /Mac OS/.test(u) ? "macOS" : /Linux/.test(u) ? "Linux" : "?";
        return name + " " + (b[2] || "") + " · " + os + (/Mobi/.test(u) ? " · mobile" : "");
    }
    function rankOf(stage) {
        if (stage === "completed") return 1000;
        const m = /^task_(\d+)$/.exec(stage);
        return m ? 3 + +m[1] : (RANK[stage] != null ? RANK[stage] : -1);
    }

    const t = {
        sessionId: uuid(),
        startedAt: new Date().toISOString(),
        lang: "ru",
        entryMode: "",
        furthestStageReached: "menu",
        difficultyMode: "",
        /* what the tester chose on the difficulty screen (05b-assist.js) */
        preset: "",                 // safe | standard | bare-core
        assists: null,              // { highlight, tokens, alice, diagnostics } as the run started
        assistsTouched: [],         // which switches were moved by hand
        assistPanelOpened: false,   // the switches were in view at the start
        presetsBrowsed: [],         // presets opened on the way, in order
        tokenPatches: 0,            // tokens clicked into the code
        runs: [],                   // one record per started run
        compileAttempts: 0,
        hintsUsed: 0,
        tasksSolved: 0,
        ending: "",
        trailerWatched: false,
        sandboxVisited: false,
        secretsOpened: false,
        screen: (screen.width || 0) + "x" + (screen.height || 0),
        userAgentSummary: uaSummary()
    };
    const t0 = Date.now();

    function reach(stage) {
        if (rankOf(stage) > rankOf(t.furthestStageReached)) t.furthestStageReached = stage;
    }
    function setEntry(mode) { if (!t.entryMode) t.entryMode = mode; }
    function mark(flag) { if (flag in t) t[flag] = true; }

    window.addEventListener("dg:event", function (e) {
        const d = e.detail || {};
        const run = t.runs[t.runs.length - 1];
        if (d.type === "preset_open") t.presetsBrowsed.push(d.preset);
        else if (d.type === "start") {
            /* only a started run has a difficulty: before that the game's
               state still holds its default */
            t.difficultyMode = DIFF[d.diff] || d.diff;
            t.preset = d.preset || "";
            t.assists = Object.assign({}, d.assists);
            t.assistsTouched = (d.touched || []).slice();
            t.assistPanelOpened = !!d.panelOpened;
            t.runs.push({ at: new Date().toISOString(), difficulty: t.difficultyMode, preset: t.preset, assists: t.assists,
                          touched: t.assistsTouched, resumed: !!d.resumed, compile: 0, hints: 0, tokens: 0, solved: 0, ending: "" });
        }
        else if (d.type === "compile") { t.compileAttempts++; if (run) run.compile++; }
        else if (d.type === "hint" && d.mode !== "clue") { t.hintsUsed++; if (run) run.hints++; }      // a clue is a file he reads, not a hint
        else if (d.type === "token") { t.tokenPatches++; if (run) run.tokens++; }
        else if (d.type === "task_solved") {
            t.tasksSolved = d.solved || t.tasksSolved + 1;
            if (run) run.solved = t.tasksSolved;
            reach("task_" + t.tasksSolved);
        }
        else if (d.type === "end") { t.ending = d.result || ""; if (run) run.ending = t.ending; reach("completed"); }
        else if (d.type === "stage" && (d.stage === "osboot" || d.stage === "desk")) reach("room");
        if (/^(start|end|leave)$/.test(d.type)) logSession();
    });
    /* The local log: every session that started a run, whether or not the
       tester ever sends the survey. While the page is open it rewrites one
       record of its own (PlayReport.NOW + id), so a write costs the same
       however long the day has been; the next page moves it into the list
       (ts_playtest_sessions), the last 100. analytics.html on the same
       address reads both. The list has a ceiling: the save must always fit. */
    const ROOM = 1200000;
    function record() {
        const cfg = window.FEEDBACK_CONFIG || {};
        return { sessionId: t.sessionId, submittedAt: new Date().toISOString(), build: cfg.BUILD || "", telemetry: snapshot(), answers: null };
    }
    /* over the ceiling the oldest lose their timeline first, then go whole */
    function fit(list, room) {
        const out = [];
        let used = 0;
        for (let i = list.length - 1; i >= 0 && out.length < 100; i--) {
            let x = list[i], n = JSON.stringify(x).length;
            if (used + n > room) { x = slim(x); n = JSON.stringify(x).length; }
            if (used + n > room) break;
            used += n;
            out.unshift(x);
        }
        return out;
    }
    function slim(x) {
        const tr = x && x.telemetry && x.telemetry.trace;
        return tr ? Object.assign({}, x, { telemetry: Object.assign({}, x.telemetry, { trace: Object.assign({}, tr, { events: [] }) }) }) : x;
    }
    function logSession() {
        if (!t.runs.length || typeof PlayReport === "undefined") return;
        const text = JSON.stringify(record()), key = PlayReport.NOW + t.sessionId;
        try { localStorage.setItem(key, text); }
        catch (e) {
            try { localStorage.setItem(PlayReport.SESSIONS, JSON.stringify(fit(PlayReport.stored(), ROOM / 4))); localStorage.setItem(key, text); } catch (x) {}
        }
    }
    /* the pages that are closed now: from their own records into the list */
    function tidy() {
        if (typeof PlayReport === "undefined") return;
        try {
            const old = [];
            for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf(PlayReport.NOW) === 0) old.push(k); }
            if (!old.length) return;
            const list = fit(PlayReport.stored(), ROOM);
            old.forEach(function (k) { localStorage.removeItem(k); });
            localStorage.setItem(PlayReport.SESSIONS, JSON.stringify(list));
        } catch (e) {}
    }
    tidy();
    /* earlier visits of the run he is in: one save, several evenings */
    function earlier() {
        if (typeof Trace === "undefined" || typeof PlayReport === "undefined") return [];
        const past = PlayReport.stored().filter(function (x) { return x.sessionId !== t.sessionId && x.telemetry && x.telemetry.trace && x.telemetry.trace.runs.length; });
        let id = Trace.run && Trace.run.id;
        /* back only to leave a report: the run he played here last */
        if (!Trace.run && past.length) { const r = past[past.length - 1].telemetry.trace.runs; id = r[r.length - 1].id; }
        return id ? past.filter(function (x) { return x.telemetry.trace.runs.some(function (r) { return r.id === id; }); }).slice(-6) : [];
    }
    window.addEventListener("pagehide", logSession);
    document.addEventListener("visibilitychange", function () { if (document.hidden) logSession(); });
    /* now and then, when the page has nothing better to do: a tab that
       crashes leaves its last ten seconds unwritten and no more */
    setInterval(function () {
        if (typeof Trace === "undefined" || !Trace.dirty || !window.__demoActive) return;
        if (window.requestIdleCallback) requestIdleCallback(logSession, { timeout: 4000 }); else logSession();
    }, 10000);
    /* the prologue and the wake-up are inside the 3D scene: ask it */
    setInterval(function () {
        try {
            const st = typeof VoidScene !== "undefined" && VoidScene.stage ? VoidScene.stage() : "";
            const root = document.getElementById("demoGame");
            if (!root || !root.classList.contains("open") || root.getAttribute("data-stage") !== "void") return;
            if (st === "corridor") reach("prologue");
            else if (st === "wake") reach("awakening");
            else if (st === "free") reach("room");
        } catch (e) {}
    }, 1000);

    function snapshot() {
        const loc = (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
        return Object.assign({}, t, { lang: loc, entryMode: t.entryMode || "direct_feedback",
                                      durationSec: Math.round((Date.now() - t0) / 1000),
                                      trace: typeof Trace !== "undefined" ? Trace.snapshot() : null });
    }
    return { reach: reach, setEntry: setEntry, mark: mark, snapshot: snapshot, record: record, earlier: earlier, slim: slim, get id() { return t.sessionId; } };
})();

const Feedback = (function () {
    const OUTBOX = "ts_feedback_outbox", HISTORY = "ts_feedback_history";
    const S = {
        ru: {
            title: ">_ ОТЧЁТ ОПЕРАТОРА // PLAYTEST",
            lead: "минута — и следующая сборка станет лучше. всё, кроме оценок, по желанию.",
            callsign: "Позывной / имя или город", callsignPh: "ник, telegram, город…",
            status: "Статус прохождения",
            st_finished: "Прошёл до финала", st_stuck: "Остановился на задаче",
            st_sandbox: "Изучал Тестовый полигон", st_menu: "Оценил меню и трейлер",
            ratings: "Оценки",
            r_atmosphere: "Атмосфера, звук и визуал", r_clarity: "Понятность механики терминала без инструкций",
            r_hook: "Общий интерес к игре",
            liked: "Что зацепило сильнее всего?",
            tg_code: "Взлом реальности кодом", tg_atmo: "Атмосфера и саунд", tg_prologue: "Пролог и пробуждение",
            tg_alice: "Сюжет и Голос Ядра", tg_sandbox: "Тестовый полигон", tg_trailer: "Трейлер",
            steam: "Потенциал релиза в Steam",
            sm_yes: "Точно добавил бы в вишлист!", sm_maybe: "Интересно, но нужно доработать",
            sm_hard: "Слишком сложно с кодом", sm_no: "Не мой жанр",
            issues: "Где возникли затыки, непонимание задачи или технические баги?",
            memorable: "Какой момент запомнился больше всего и что бы вы улучшили в первую очередь?",
            send: "[ ОТПРАВИТЬ ОТЧЁТ ]", later: "[ позже ]",
            need: "поставьте три оценки — это единственное обязательное",
            done: ">_ ОТЧЁТ ПРИНЯТ В ЯДРО. СПАСИБО, ОПЕРАТОР",
            doneCloud: "отчёт отправлен разработчику.", copy: "[ Скопировать отчёт ]", copied: "[ скопировано ]", copyFail: "[ не вышло — скачайте файл ]", doneLocal: "отчёт сохранён.", doneQueued: "отправить не удалось: отчёт сохранён на этом устройстве и уйдёт позже. можно скопировать его и прислать вручную.",
            download: "[ Сохранить файлом (.txt) ]", close: "[ закрыть ]",
            log: "К отзыву приложится журнал игры: сколько вы пробыли на каждом шаге, что запускали, что сломалось, на каком устройстве. Имени и почты в нём нет.",
            logGet: "[ Сохранить журнал ]"
        },
        en: {
            title: ">_ OPERATOR REPORT // PLAYTEST",
            lead: "one minute, and the next build gets better. everything but the ratings is optional.",
            callsign: "Callsign / name or city", callsignPh: "nick, telegram, city…",
            status: "How far did you get",
            st_finished: "Reached the ending", st_stuck: "Stopped at a task",
            st_sandbox: "Explored the Test Polygon", st_menu: "Checked the menu and trailer",
            ratings: "Ratings",
            r_atmosphere: "Atmosphere, sound and visuals", r_clarity: "Terminal mechanics clear without instructions",
            r_hook: "Overall interest in the game",
            liked: "What hooked you most?",
            tg_code: "Hacking reality with code", tg_atmo: "Atmosphere and sound", tg_prologue: "Prologue and awakening",
            tg_alice: "Story & Core Voice", tg_sandbox: "Test Polygon", tg_trailer: "Trailer",
            steam: "Steam release potential",
            sm_yes: "I'd wishlist it for sure!", sm_maybe: "Interesting, needs more work",
            sm_hard: "Too hard with the code", sm_no: "Not my genre",
            issues: "Where did you get stuck, misunderstand a task or hit a bug?",
            memorable: "What moment stuck with you most, and what would you improve first?",
            send: "[ SEND REPORT ]", later: "[ later ]",
            need: "give the three ratings — that is the only required part",
            done: ">_ REPORT ACCEPTED INTO THE CORE. THANK YOU, OPERATOR",
            doneCloud: "the report was sent to the developer.", copy: "[ Copy the report ]", copied: "[ copied ]", copyFail: "[ failed — download the file ]", doneLocal: "the report is saved.", doneQueued: "sending failed: the report is saved on this device and goes out later. you can copy it and send it by hand.",
            download: "[ Save as a file (.txt) ]", close: "[ close ]",
            log: "A log of the game goes with your report: time on each step, what you ran, what broke, which device. No name and no e-mail in it.",
            logGet: "[ Save the log ]"
        }
    };
    const STATUSES = ["finished", "stuck", "sandbox", "menu"];
    const TAGS = ["code", "atmo", "prologue", "alice", "sandbox", "trailer"];
    const STEAM = ["yes", "maybe", "hard", "no"];
    const RATES = ["atmosphere", "clarity", "hook"];

    /* the letter: long enough for a whole evening, short enough for a mail
       program not to cut it off (Gmail folds at about 100 KB) */
    const LETTER = 45000;
    let el = null, open = false, sentThisSession = false, last = null, pending = null;

    /* the report in words; an old one, or a page without report.js, as it was */
    function words(item, o) {
        try { return PlayReport.text(item, Object.assign({ before: Telemetry.earlier() }, o)); } catch (e) { return JSON.stringify(item, null, 2); }
    }

    function L() {
        const loc = (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
        return loc === "en" ? S.en : S.ru;
    }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function store(key) { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { return []; } }
    function save(key, list) { try { localStorage.setItem(key, JSON.stringify(list.slice(-50))); } catch (e) {} }

    function guessStatus(tm) {
        if (tm.furthestStageReached === "completed") return "finished";
        if (/^(task_|room|awakening|prologue)/.test(tm.furthestStageReached)) return "stuck";
        if (tm.sandboxVisited) return "sandbox";
        return "menu";
    }

    function build() {
        const s = L(), tm = Telemetry.snapshot();
        el = document.createElement("div");
        el.className = "fb";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        const chips = function (name, keys, prefix, multi, pre) {
            return '<div class="fb-chips" data-name="' + name + '" data-multi="' + (multi ? 1 : 0) + '">' + keys.map(function (k) {
                return '<button type="button" class="fb-chip' + (pre === k ? " on" : "") + '" data-v="' + k + '">' + esc(s[prefix + k]) + '</button>';
            }).join("") + '</div>';
        };
        const rate = function (k) {
            let b = "";
            for (let i = 1; i <= 5; i++) b += '<button type="button" data-v="' + i + '">' + i + '</button>';
            return '<div class="fb-rate" data-name="' + k + '"><span>' + esc(s["r_" + k]) + '</span><div class="fb-dots">' + b + '</div></div>';
        };
        el.innerHTML =
            '<div class="fb-box">' +
              '<div class="fb-form">' +
                '<h2>' + esc(s.title) + '</h2><p class="fb-lead">' + esc(s.lead) + '</p>' +
                '<label class="fb-q">' + esc(s.callsign) + '<input type="text" name="callsign" maxlength="60" placeholder="' + esc(s.callsignPh) + '"></label>' +
                '<div class="fb-q">' + esc(s.status) + chips("status", STATUSES, "st_", false, guessStatus(tm)) + '</div>' +
                '<div class="fb-q">' + esc(s.ratings) + RATES.map(rate).join("") + '</div>' +
                '<div class="fb-q">' + esc(s.liked) + chips("liked", TAGS, "tg_", true) + '</div>' +
                '<div class="fb-q">' + esc(s.steam) + chips("steam", STEAM, "sm_", false) + '</div>' +
                '<label class="fb-q">' + esc(s.issues) + '<textarea name="issues" rows="3" maxlength="3000"></textarea></label>' +
                '<label class="fb-q">' + esc(s.memorable) + '<textarea name="memorable" rows="3" maxlength="3000"></textarea></label>' +
                '<p class="fb-log">' + esc(s.log) + ' <button type="button" class="fb-logget">' + esc(s.logGet) + '</button></p>' +
                '<div class="fb-need" hidden>' + esc(s.need) + '</div>' +
                '<div class="fb-actions"><button type="button" class="fb-send">' + esc(s.send) + '</button>' +
                '<button type="button" class="fb-later">' + esc(s.later) + '</button></div>' +
              '</div>' +
              '<div class="fb-done" hidden><div class="fb-done-title">' + esc(s.done) + '</div><p class="fb-done-sub"></p>' +
                '<div class="fb-actions"><button type="button" class="fb-copy">' + esc(s.copy) + '</button><button type="button" class="fb-dl">' + esc(s.download) + '</button>' +
                '<button type="button" class="fb-close">' + esc(s.close) + '</button></div></div>' +
            '</div>';
        el.addEventListener("click", function (e) {
            const chip = e.target.closest(".fb-chip");
            if (chip) {
                const box = chip.parentElement;
                if (box.dataset.multi !== "1") box.querySelectorAll(".fb-chip").forEach(function (c) { if (c !== chip) c.classList.remove("on"); });
                chip.classList.toggle("on");
                return;
            }
            const dot = e.target.closest(".fb-dots button");
            if (dot) {
                const v = +dot.dataset.v;
                dot.parentElement.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", +b.dataset.v <= v); });
                dot.closest(".fb-rate").dataset.value = v;
                el.querySelector(".fb-need").hidden = true;
                return;
            }
            if (e.target.closest(".fb-send")) submit();
            else if (e.target.closest(".fb-later") || e.target.closest(".fb-close")) close();
            else if (e.target.closest(".fb-dl")) download(last);
            else if (e.target.closest(".fb-logget")) download(Telemetry.record());
            else if (e.target.closest(".fb-copy")) copyReport(e.target.closest(".fb-copy"));
            else if (e.target === el) close();
        });
        /* the game listens on window: nothing typed here may walk or type into the terminal */
        el.addEventListener("keydown", function (e) {
            e.stopPropagation();
            if (e.key === "Escape") close();
        });
        document.body.appendChild(el);
    }

    function collect() {
        const pick = function (name) {
            return Array.prototype.map.call(el.querySelectorAll('.fb-chips[data-name="' + name + '"] .fb-chip.on'), function (c) { return c.dataset.v; });
        };
        const ratings = {};
        RATES.forEach(function (k) { const r = el.querySelector('.fb-rate[data-name="' + k + '"]'); ratings[k] = r && r.dataset.value ? +r.dataset.value : null; });
        return {
            callsign: el.querySelector('[name="callsign"]').value.trim(),
            status: pick("status")[0] || "",
            ratings: ratings,
            liked: pick("liked"),
            steam: pick("steam")[0] || "",
            issues: el.querySelector('[name="issues"]').value.trim(),
            memorable: el.querySelector('[name="memorable"]').value.trim()
        };
    }

    function submit() {
        const answers = collect();
        if (RATES.some(function (k) { return !answers.ratings[k]; })) { el.querySelector(".fb-need").hidden = false; return; }
        const cfg = window.FEEDBACK_CONFIG || {};
        const tm = Telemetry.snapshot();
        last = Object.assign({ sessionId: tm.sessionId, submittedAt: new Date().toISOString(), build: cfg.BUILD || "" },
                             { telemetry: tm, answers: answers });
        pending = Object.assign({}, last, { report: words(last, { max: LETTER }) });
        save(HISTORY, store(HISTORY).concat([Telemetry.slim(last)]));      // the timeline is in the session's own record
        save(OUTBOX, store(OUTBOX).concat([pending]));
        sentThisSession = true;
        el.querySelector(".fb-form").hidden = true;
        el.querySelector(".fb-done").hidden = false;
        const sub = el.querySelector(".fb-done-sub");
        sub.textContent = remote() ? "…" : L().doneLocal;
        flush().then(function (sent) {
            if (remote()) sub.textContent = sent ? L().doneCloud : L().doneQueued;
        });
        if (cfg.LOCAL_ENDPOINT && !window.__STATIC_HOST) {
            fetch(cfg.LOCAL_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pending) })
                .catch(function () {});   // a static host has no such route: fine
        }
        if (typeof Audio !== "undefined" && Audio.playOpen) try { Audio.playOpen(); } catch (e) {}
    }

    /* the choice made on the difficulty screen, readable in the letter itself */
    function presetLine(tm) {
        if (!tm || !tm.preset) return "";
        return tm.preset + " (" + tm.difficultyMode + ")" + (tm.runs && tm.runs.length > 1 ? " · запусков: " + tm.runs.length : "");
    }
    function assistLine(tm) {
        if (!tm || !tm.assists) return "";
        return Object.keys(tm.assists).map(function (k) {
            return k + ": " + (tm.assists[k] ? "on" : "off") + ((tm.assistsTouched || []).indexOf(k) >= 0 ? " (вручную)" : "");
        }).join(", ");
    }

    /* where a report goes besides this device */
    function targets() {
        const cfg = window.FEEDBACK_CONFIG || {}, list = [];
        if (cfg.TELEMETRY_ENDPOINT_URL) list.push(function (item) {
            return fetch(cfg.TELEMETRY_ENDPOINT_URL, { method: "POST", redirect: "follow",
                    headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(item) })
                    .then(function (r) { return r.ok; });
        });

        /* Доставка напрямую на sonicspeedfly@gmail.com через Web3Forms */
        const w3key = cfg.WEB3FORMS_KEY || "696e7d17-8fc4-4698-838a-04089e550748";
        if (w3key && location.protocol !== "file:") list.push(function (item) {
            const text = item.report || JSON.stringify(item, null, 2);
            const post = function (message) { return fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify({
                    access_key: w3key,
                    subject: "terminal:shattered playtest // " + (item.answers && item.answers.callsign || "Оператор") + " (" + item.sessionId.slice(0, 8) + ")",
                    from_name: (item.answers && item.answers.callsign) || "Оператор (terminal:shattered)",
                    callsign: (item.answers && item.answers.callsign) || "anonymous",
                    status: (item.answers && item.answers.status) || "",
                    ratings: JSON.stringify((item.answers && item.answers.ratings) || {}),
                    liked: ((item.answers && item.answers.liked) || []).join(", "),
                    steam: (item.answers && item.answers.steam) || "",
                    issues: (item.answers && item.answers.issues) || "",
                    memorable: (item.answers && item.answers.memorable) || "",
                    difficulty: presetLine(item.telemetry),
                    assists: assistLine(item.telemetry),
                    message: message
                })
            }); };
            return post(text)
            /* refused, and not for being too many: the letter may be too long
               for them. The first part of it says everything but the timeline */
            .then(function (r) { return !r.ok && r.status !== 429 && text.length > 9000 ? post(text.slice(0, 8000) + "\n(письмо обрезано, полный журнал в файле у игрока)") : r; })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) { return !!j && (j.success === true || String(j.success) === "true"); });
        });

        return list;
    }
    function remote() { return targets().length > 0; }


    /* send whatever is waiting; true if all of it went somewhere */
    function flush() {
        const to = targets(), box = store(OUTBOX), key = function (x) { return x.sessionId + x.submittedAt; };
        /* a browser that stores nothing still has the one just written */
        if (pending && !box.some(function (x) { return key(x) === key(pending); })) box.push(pending);
        if (!to.length) return Promise.resolve(false);     // keep it: it may go from a served copy
        if (!box.length) return Promise.resolve(true);
        return Promise.all(box.map(function (item) {
            return Promise.all(to.map(function (send) { return send(item).catch(function () { return false; }); }))
                .then(function (ok) { return ok.indexOf(true) >= 0 ? key(item) : null; });
        })).then(function (ids) {
            const sent = ids.filter(Boolean);
            if (pending && sent.indexOf(key(pending)) >= 0) pending = null;
            save(OUTBOX, store(OUTBOX).filter(function (x) { return sent.indexOf(key(x)) < 0; }));
            return sent.length === box.length;
        });
    }

    function copyReport(btn) {
        if (!last) return;
        const text = words(last, {});
        const say =function (ok) { btn.textContent = ok ? L().copied : L().copyFail; };
        const old = function () {
            const t = document.createElement("textarea");
            t.value = text; el.appendChild(t); t.select();
            let ok = false;
            try { ok = document.execCommand("copy"); } catch (e) {}
            t.remove(); say(ok);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(true); }, old);
        else old();
    }

    /* everything in one file: the words, and the raw data under them */
    function download(item) {
        if (!item) return;
        let text;
        try { text = PlayReport.file(item, Telemetry.earlier()); } catch (e) { text = JSON.stringify(item, null, 2); }
        const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
        a.href = url;
        a.download = "terminal-shattered-" + item.submittedAt.slice(0, 10) + "-" + item.sessionId.slice(0, 8) + ".txt";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
    }

    function openModal(opts) {
        opts = opts || {};
        if (open) return;
        if (opts.auto && sentThisSession) return;
        if (!opts.auto) Telemetry.setEntry("direct_feedback");
        try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
        if (el) el.remove();
        build();
        open = true;
        requestAnimationFrame(function () { el.classList.add("on"); });
        setTimeout(function () { const f = el.querySelector("input"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }, 200);
    }
    function close() {
        if (!el) return;
        open = false;
        el.classList.remove("on");
        const dead = el;
        setTimeout(function () { dead.remove(); }, 250);
        el = null;
        if (typeof Feedback !== "undefined" && Feedback.onClose) try { Feedback.onClose(); } catch (e) {}
    }

    /* the ending: give the end screen a moment, then ask */
    window.addEventListener("dg:event", function (e) {
        if (e.detail && e.detail.type === "end") setTimeout(function () { openModal({ auto: true }); }, 7000);
    });
    document.addEventListener("DOMContentLoaded", function () {
        setTimeout(flush, 4000);         // anything left from an offline session
        try {
            if (/^(1|true|yes)$/i.test(new URLSearchParams(location.search).get("feedback") || "")) setTimeout(function () { openModal(); }, 600);
        } catch (e) {}
    });

    return { open: openModal, close: close, flush: flush, get isOpen() { return open; }, onClose: null };
})();
