/* ============================================================
   TERMINAL: SHATTERED — a playtest in words
   ------------------------------------------------------------
   Takes what trace.js wrote down (and the survey, if there was one)
   and makes one text of it, in Russian: it is read by the studio, not
   by the player. The same text goes into the letter, into the file
   the player can keep and into analytics.html, which is why nothing
   here needs the game: no DOM, no i18n, runs under node as well.

     PlayReport.text(item, { before: [items], max: 45000 })
     PlayReport.file(item, before)     the same as a file: words, then the raw data
     PlayReport.many([items])          a whole day in one file
     PlayReport.read(text)             the items back out of such a file

   item = { sessionId, submittedAt, build, telemetry: { …, trace }, answers }
   `before`: earlier visits of the same run (one save, several evenings).

   How hard a step was is counted by the rules in HARD and said with
   its reasons. The norms in minutes are the studio's own guess: change
   them here when real players have shown better ones.
   ============================================================ */

const PlayReport = (function () {

    /* minutes a step should take: easy, medium, hard, cycle 42 */
    const STEPS = [
        ["corridor",  "Коридор пролога",                               [2, 2, 2, 3]],
        ["wake",      "Сесть за терминал и прочитать readme.txt",      [2, 3, 3, 4]],
        ["lamp",      "Задача 1. Северный светильник",                 [2, 3, 4, 6], "room-lamp"],
        ["fog",       "Задача 2. Вентиляция",                          [3, 5, 8, 12], "room-fog"],
        ["gauges",    "Прочитать два прибора в зале",                  [2, 3, 3, 5]],
        ["interlock", "Задача 3. Перегородка",                         [3, 5, 8, 14], "room-interlock"],
        ["doorctl",   "Задача 4. Контроллер шлюза",                    [3, 5, 8, 12], "room-door"],
        ["sessions",  "Задача 5. Чёрный ящик",                         [3, 5, 8, 12], "room-sessions"],
        ["seen",      "Прочитать blackbox.log",                        [1, 2, 2, 2]],
        ["plate1",    "Подойти к первой опоре",                        [2, 2, 2, 2]],
        ["anchor",    "Прочитать anchor.log",                          [1, 2, 2, 2]],
        ["plate2",    "Запустить lamp2 и подойти ко второй опоре",     [2, 3, 4, 4]],
        ["anchors",   "Задача 6. Опоры",                               [3, 5, 8, 12], "room-anchors"],
        ["recover",   "Запустить recover.sh",                          [1, 2, 2, 2]],
        ["override",  "Задача 7. Замок шлюза",                         [3, 5, 8, 20], "room-override"],
        ["door",      "Выйти в шлюз",                                  [1, 1, 1, 1]]
    ];
    const TASK = { "room-shadow": "Скрытая задача" };
    const STEP = {};
    STEPS.forEach(function (s) { STEP[s[0]] = s; if (s[3]) TASK[s[3]] = s[1]; });

    const DIFF = { easy: "лёгкая (Python)", medium: "средняя (C++)", hard: "высокая (C)", cycle42: "ЦИКЛ 42 // РЕВИЗИЯ ЯДРА" };
    const DN = { easy: 0, medium: 1, hard: 2, cycle42: 3 };
    /* CYCLE 42: the seven shards by number, his two dot-files, the way in, the two endings */
    const SHARD = ["датчик кресла", "кухня", "заметка о звуке", "жилой коридор", "листок в клетку", "чужой кристалл", "последняя миллисекунда"];
    const DOT = ["/home/operator/.snapshot_diff", "/etc/core/.pulse_watch"];
    const WAY = { key: "по ключу допуска 42", played: "после прохождения другой сложности" };
    const CYCLE_END = { anchor: "СЕКРЕТНАЯ, «СОХРАНЁННЫЙ СЛЕД // ЦИКЛ РАЗОРВАН»", reset: "обычная, снапшот ушёл на перезапуск" };
    const PLACE = {
        loading: "загрузка страницы", menu: "главное меню", settings: "настройки", trailer: "трейлер", archive: "архив", sandbox: "полигон", feedback: "форма отзыва",
        boot: "заставка запуска", diff: "выбор сложности", corridor: "коридор пролога", wake: "пробуждение на полу", hall: "зал, на ногах", osboot: "загрузка VoidOS",
        desk: "терминал", editor: "редактор кода", notes: "окно заметок", scene: "сцена, камерой управляет игра", pause: "пауза", ending: "финал", credits: "титры", end: "итоговый экран"
    };
    const THING = { terminal: "терминал", pylon1: "первая опора", pylon2: "вторая опора", pylon3: "третья опора", gauge1: "прибор давления", gauge2: "табличка клапана",
                    fusebox: "щиток у южной стены", nook: "стол в западной стене", door: "шлюз", niche: "шкаф калибровки за восточной стеной" };
    const FLAG = { highlight: "подсветка строк", tokens: "код по выбору", alice: "подсказки голосом", diagnostics: "ошибки простыми словами" };
    const HINT = { alice: "подсказка", memo: "«почему так»", diag: "диагностика", clue: "улика из файла" };
    const APP = { terminal: "терминал", files: "файлы", editor: "блокнот", system: "система", logs: "журналы", alice: "ядро" };
    /* the player's mistakes, by the key the game explains them with (demo.plain.*) */
    const MISTAKE = {
        config: "значение, с которым светильник не включится", filter: "фильтр прибавляет дым, а должен убавлять", literal: "не то число: предел написан на табличке клапана",
        logic: "условие и действие не сходятся", index: "каждая новая запись стирает прошлую", bounds: "цикл выходит за конец списка", bound: "цикл обходит не все элементы",
        coherence: "в списке якорей чего-то не хватает или есть лишнее", decl: "переменная задана не так", syntax: "код не собрался: скобка, двоеточие, точка с запятой или отступ",
        comma: "запятая в числе на месте точки", name: "имя, которого программа не знает (опечатка)", call: "посчитал, но залу не отдал: нет строки с set_fog",
        const: "вписал готовое число, фильтр ничего не забрал", start: "считает не от плотности зала", hang: "цикл не кончается, вентиляторы сорвались", over: "фильтры забрали лишнее, автомат отключил",
        part: "воздух чище, но мало", moorPart: "в списке не все опоры", moorLost: "опоры с таким именем нет", moorList: "отдал ядру весь список разом", moorCall: "до ядра список не дошёл",
        moorHang: "цикл не кончается, кольца сорвало",
        "c42.lampPower": "светильник оставлен выключенным", "c42.lampWord": "значение, с которым светильник не включится", "c42.lampBus": "вспомнил прошлый ответ: слово верное, а шина A обесточена",
        "c42.lockLimit": "не тот порог: он на табличке клапана", "c42.lockRaw": "поверил манометру, погрешность из sensors.log не учёл", "c42.lockTwice": "погрешность прибавлена, а её надо вычесть",
        "c42.lockSign": "перегородка отпускается при опасном давлении", "c42.lockBoth": "и отпускает, и держит, или ни того ни другого",
        "c42.doorEarly": "хватает створку рваной, порог низкий", "c42.doorNever": "ждёт целую створку, такой она не бывает", "c42.doorLoop": "створка поймана, а цикл хватает её снова: нет выхода",
        "c42.doorNobody": "цикл кончился, створку никто не держит", "c42.doorSync": "створку ни разу не прочитал",
        "c42.tapeOver": "кадры пишутся один поверх другого", "c42.tapeStart": "кадры целы, но лента начата не с начала", "c42.tapeNone": "ядру нечего запоминать",
        "c42.bounds": "вышел за конец списка", "c42.hang": "цикл не кончается",
        "c42.keysFew": "замку отдано меньше трёх чисел", "c42.keysMany": "замку отдано больше трёх чисел", "c42.keysWho": "числа не живых опор или не по порядку",
        "c42.keysCommit": "числа вставлены, ключ не повёрнут", "c42.keysShift": "калибровка не та: она на шкафу за восточной стеной",
        "c42.echoKey": "ключ эха не подошёл", "c42.echoDrop": "эхо ответило, а след выброшен: нужен commit_memory_anchor", "c42.echoLamp": "погасил лампу, которая горела",
        "c42.comma": "запятая в числе на месте точки", "c42.name": "имя, которого программа не знает (опечатка)", "c42.syntax": "код не собрался: скобка, двоеточие, точка с запятой или отступ"
    };
    const MODE = { none: "зал не тронут", part: "зал: сделано наполовину", worse: "зал: стало хуже", trip: "зал: автомат отключил", idle: "зал: ничего не изменилось", lost: "зал: кольца погасли" };
    const TROUBLE = {
        js: ["БАГ", "ошибка в коде игры"], promise: ["БАГ", "ошибка в коде игры (обещание без ответа)"], file: ["БАГ", "файл не загрузился"], webgl: ["БАГ", "пропала 3D-картинка"],
        stuck: ["БАГ", "сцена застряла"], save: ["БАГ", "сохранение не записалось"], console: ["ВНИМ", "предупреждение игры"], freeze: ["ТОРМОЗ", "картинка замерла"],
        slow: ["ТОРМОЗ", "мало кадров в секунду"], foreign: ["ЧУЖОЕ", "ошибка расширения браузера, игра ни при чём"]
    };
    const STATUS = { finished: "прошёл до финала", stuck: "остановился на задаче", sandbox: "изучал полигон", menu: "оценил меню и трейлер" };
    const LIKED = { code: "взлом реальности кодом", atmo: "атмосфера и саунд", prologue: "пролог и пробуждение", alice: "сюжет и голос ядра", sandbox: "полигон", trailer: "трейлер" };
    const STEAM = { yes: "точно в вишлист", maybe: "интересно, но доработать", hard: "слишком сложно с кодом", no: "не мой жанр" };
    const END = { cliff: "дошёл до финала", win: "победа", partial: "ушёл раньше срока", walked_away: "ушёл от терминала", lose: "проигрыш" };

    /* ---- small words ------------------------------------------------------ */

    function two(n) { return (n < 10 ? "0" : "") + n; }
    function clock(sec) { sec = Math.max(0, Math.round(sec || 0)); const h = Math.floor(sec / 3600); return (h ? h + ":" : "") + two(Math.floor(sec / 60) % 60) + ":" + two(sec % 60); }
    function long(sec) { sec = Math.round(sec || 0); return sec < 60 ? sec + " с" : Math.floor(sec / 60) + " мин" + (sec % 60 ? " " + sec % 60 + " с" : ""); }
    function many(n, one, few, lot) { const a = n % 100, b = n % 10; return n + " " + (a > 10 && a < 15 ? lot : b === 1 ? one : b > 1 && b < 5 ? few : lot); }
    function date(iso) { const d = new Date(iso); return isNaN(d) ? String(iso || "?") : two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear() + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }
    /* the difficulty, and for CYCLE 42 the language he took it in */
    function diffName(diff, cycle) { return (DIFF[diff] || diff) + (cycle && cycle.lang ? ", язык " + cycle.lang : ""); }
    function stepName(k) { return STEP[k] ? STEP[k][1] : k || "?"; }
    function taskName(id) { return TASK[id] || id || "?"; }
    function mistake(f) { const k = String(f.plain || "").replace("demo.plain.", ""); return f.asis ? "запустил файл, ничего не изменив" : MISTAKE[k] || f.msg || "не принято"; }
    function traceOf(x) { return (x && x.telemetry && x.telemetry.trace) || null; }

    /* ---- one run, put together from every visit it took ---------------------- */

    function gather(item, before) {
        const now = traceOf(item), all = (before || []).map(traceOf).filter(Boolean).concat(now ? [now] : []);
        /* the visit that holds the run: this one, or the last before it when
           he has come back only to leave his report */
        const from = all.filter(function (tr) { return tr.runs.length; }).pop();
        const lastRun = from && from.runs[from.runs.length - 1];
        if (!lastRun) return { visits: all, run: null, others: [], from: null };
        const m = { id: lastRun.id, diff: lastRun.diff, assists: lastRun.assists, touched: lastRun.touched, sandbox: lastRun.sandbox, total: lastRun.total, end: "", steps: {}, tasks: {}, places: {},
                    reads: [], cmds: 0, badCmds: 0, faints: 0, notes: 0, lockMiss: 0, anomaly: 0, walked: 0, solved: 0, secret: "", table: "", parts: 0,
                    cycle: lastRun.cycle || null, c42: null, cycleEnd: "", hiddenShown: false, cli: [] };
        const others = [];
        all.forEach(function (tr) {
            tr.runs.forEach(function (r) {
                if (r !== lastRun && (r.id !== m.id || !m.id)) { others.push(r); return; }
                m.parts++;
                ["cmds", "badCmds", "faints", "notes", "lockMiss", "walked"].forEach(function (k) { m[k] += r[k] || 0; });
                m.anomaly = Math.max(m.anomaly, r.anomaly || 0);
                m.solved = Math.max(m.solved, r.solved || 0);
                m.end = r.end || m.end;
                m.secret = r.secret || m.secret;
                m.table = r.table || m.table;
                m.skipped = m.skipped || r.skipped;
                m.c42 = r.c42 || m.c42; m.cycleEnd = r.cycleEnd || m.cycleEnd; m.hiddenShown = m.hiddenShown || !!r.hiddenShown;
                m.cli = m.cli.concat(r.cli || []);
                (r.reads || []).forEach(function (p) { if (m.reads.indexOf(p) < 0) m.reads.push(p); });
                Object.keys(r.places || {}).forEach(function (p) { m.places[p] = (m.places[p] || 0) + r.places[p]; });
                Object.keys(r.steps || {}).forEach(function (k) {
                    const a = m.steps[k] || (m.steps[k] = { sec: 0 }), b = r.steps[k];
                    ["sec", "code", "walk", "idle", "emptyE", "faints"].forEach(function (f) { if (b[f]) a[f] = (a[f] || 0) + b[f]; });
                    if (b.done) a.done = b.done;
                });
                Object.keys(r.tasks || {}).forEach(function (k) {
                    const a = m.tasks[k] || (m.tasks[k] = { tries: 0, opens: 0, resets: 0, tokens: 0, hints: {}, fails: [] }), b = r.tasks[k];
                    ["tries", "opens", "resets", "tokens"].forEach(function (f) { a[f] += b[f] || 0; });
                    Object.keys(b.hints || {}).forEach(function (h) { a.hints[h] = (a.hints[h] || 0) + b.hints[h]; });
                    a.fails = a.fails.concat(b.fails || []);
                    a.ok = a.ok || b.ok; a.okAt = b.okAt || a.okAt; a.file = b.file || a.file; a.okCode = b.okCode || a.okCode;
                });
            });
        });
        return { visits: all, run: m, others: others, from: from, past: from !== now };
    }

    /* ---- how hard it was ------------------------------------------------------ */

    /* points: 0–1 easy, 2–3 as meant, 4–5 hard, 6 and more very hard */
    function hard(k, run, stopAt) {
        const s = run.steps[k], def = STEP[k], id = def[3], t = id && run.tasks[id], norm = def[2][DN[run.diff] || 0] * 60;
        if (!s && !(t && t.tries)) return null;
        const why = [], sec = (s && s.sec) || 0;
        /* running the file as it lay there is looking, not failing */
        const looked = t ? t.fails.filter(function (f) { return f.asis; }).length : 0, bad = t ? t.fails.length - looked : 0;
        let p = 0;
        if (bad) { p += bad < 3 ? 1 : bad < 6 ? 2 : 3; why.push(many(bad, "неудачный запуск", "неудачных запуска", "неудачных запусков")); }
        if (looked) why.push("запускал нетронутый файл " + many(looked, "раз", "раза", "раз"));
        const same = t && bad ? Math.max.apply(null, [0].concat(t.fails.map(function (f) { return f.same || 1; }))) : 0;
        if (same >= 3) { p++; why.push("одна и та же ошибка " + many(same, "раз", "раза", "раз") + " подряд"); }
        if (sec > 2 * norm) { p += 2; why.push("вдвое дольше нормы (" + long(norm) + ")"); } else if (sec > norm) { p++; why.push("дольше нормы (" + long(norm) + ")"); }
        if (t && t.hints.alice) { p++; why.push("просил подсказку " + many(t.hints.alice, "раз", "раза", "раз")); }
        if (t && t.resets) { p++; why.push("сбрасывал файл к началу"); }
        if (s && s.faints) { p += 2; why.push(many(s.faints, "обморок", "обморока", "обмороков")); }
        if (s && s.emptyE > 2) { p++; why.push("жал [E] впустую " + many(s.emptyE, "раз", "раза", "раз")); }
        if (s && s.idle > 60) why.push("без движения " + long(s.idle));
        const done = id ? !!(t && t.ok) : k === "corridor" ? Object.keys(run.steps).length > 1 : !!(s && s.done) || (k === "door" && !!run.end);
        const open = !done && (stopAt === k || (t && t.tries));
        /* he left here. With mistakes or past the norm the step beat him;
           with neither he simply had to go */
        const beaten = open && p > 0;
        if (beaten) p = Math.max(p + 2, 4);
        else if (open) why.push("ушёл отсюда сам, своих ошибок не сделал, пробыл меньше нормы (" + long(norm) + ")");
        return { k: k, name: def[1], id: id, sec: sec, tries: t ? t.tries : 0, done: done, open: open, p: p, why: why,
                 word: beaten ? (id ? "НЕ РЕШЕНО" : "НЕ ПРОЙДЕНО") : open ? "УШЁЛ ЗДЕСЬ" : p < 2 ? "ЛЕГКО" : p < 4 ? "НОРМАЛЬНО" : p < 6 ? "ТРУДНО" : "ОЧЕНЬ ТРУДНО" };
    }
    function verdict(rows, run) {
        const h = rows.filter(function (r) { return r.p >= 4; }), sec = rows.reduce(function (a, r) { return a + r.sec; }, 0);
        const norm = rows.reduce(function (a, r) { return a + STEP[r.k][2][DN[run.diff] || 0] * 60; }, 0);
        if (!rows.length) return "до игры не дошло";
        if (sec < 60 && !h.length) return "судить рано: играл меньше минуты";
        if (h.length > 2) return "было трудно: тяжёлых шагов " + h.length + " из " + rows.length;
        if (h.length) return "местами трудно: " + h.map(function (r) { return "«" + r.name + "»"; }).join(", ");
        if (rows.length > 4 && sec < norm * 0.4 && rows.every(function (r) { return r.p < 2; })) return "слишком легко: нигде не задержался, прошёл втрое быстрее нормы";
        return rows.every(function (r) { return r.p < 2; }) ? "легко, нигде не застрял" : "шёл ровно, без тяжёлых мест";
    }

    /* ---- the timeline in words -------------------------------------------------- */

    function line(e, tr) {
        const q = function (id) { return "«" + taskName(id).replace(/^Задача (\d)\. /, "$1. ") + "»"; };
        switch (e.k) {
            case "place": return ["МЕСТО", PLACE[e.place] || e.place];
            case "start": return ["ЭТАП", (e.sandbox ? "полигон" : e.resumed ? "продолжил сохранённую игру" : "новая игра") + ", сложность " + diffName(e.diff, e.cycle) + (e.cycle && !e.resumed ? ", вход " + (WAY[e.cycle.how] || e.cycle.how) : "") + (e.resumed ? ", на шаге «" + stepName(e.step) + "»" : "")];
            case "preset": return ["ДЕЛО", "открыл карточку сложности: " + (DIFF[e.diff] || e.diff)];
            case "prologue": return { door: ["ЭТАП", "коридор: прошёл дверь " + e.n], "own-door": ["ЭТАП", "коридор: дошёл до последней двери"], lost: ["ЗАТЫК", "коридор: стоит, не понимает, куда идти (игра повторила подсказку)"],
                                      fall: ["ЭТАП", "коридор кончился, падение"], ready: ["ЭТАП", "встал на ноги, управление у игрока"] }[e.name] || null;
            case "skip": return ["ДЕЛО", "пропустил вступление"];
            case "step": return ["ЭТАП", "шаг пройден: «" + stepName(e.done) + "». Дальше: «" + stepName(e.next) + "»"];
            case "edit_open": return ["ДЕЛО", "открыл в редакторе " + q(e.task)];
            case "edit_close": return ["ДЕЛО", "закрыл редактор, не решив " + q(e.task)];
            case "edit_reset": return ["ДЕЛО", "сбросил файл к началу: " + q(e.task)];
            case "solved": return ["КОД+", q(e.task) + ": сработало, попытка " + e.n];
            case "fail": return ["КОД-", q(e.task) + ": попытка " + e.n + ", " + mistake(e) + (e.line ? ", строка " + e.line : "") + (e.mode && MODE[e.mode] ? " (" + MODE[e.mode] + ")" : "") +
                                          (e.same > 1 ? ". Та же ошибка, раз подряд: " + e.same : "")];
            case "hint": return ["ПОМОЩЬ", "открыл: " + (HINT[e.mode] || e.mode) + (e.task ? ", " + q(e.task) : "")];
            case "cmd": return [e.ok ? "ДЕЛО" : "ОПЕЧ", "набрал: " + e.line + (e.ok ? "" : " (не принято: " + e.said + ")")];
            case "lock_miss": return ["ОПЕЧ", "закрытый файл: слово «" + e.word + "» не подошло"];
            case "read": return ["ДЕЛО", "прочитал " + e.path];
            case "look": return ["ДЕЛО", "осмотрел в зале: " + (THING[e.id] || e.id)];
            case "app": return ["ДЕЛО", "окно: " + (APP[e.id] || e.id)];
            case "core": return ["ДЕЛО", e.cycle ? "прочитал осколок памяти " + e.n + " (" + SHARD[e.n - 1] + ")" : "прочитал запись ядра " + e.n];
            case "lamp_fail": return ["ЗАЛ", "лампа не удержалась: " + e.id];
            case "glitch": return ["ЗАЛ", "аномалия после ошибки в коде (" + e.kind + ")"];
            case "faint": return ["ЗАЛ", "обморок от дыма, номер " + e.n + (e.onFoot ? ", на ногах" : ", за столом")];
            case "secret": return ["ЭТАП", "открыл закрытый файл (скрытая задача)"];
            case "room": return ["ЗАЛ", (e.slip ? "стена вернулась сама (опора 01 не держит): " : "изменил размер зала: ") + ({ w: "ширина", d: "длина", h: "высота" }[e.field] || e.field) + " " + e.from + " -> " + e.to];
            case "pane": return ["ЭТАП", "дорисовал окно на листе за стеной (вторая скрытая задача)"];
            case "cycle_key": return e.ok ? ["ДЕЛО", "ввёл ключ допуска, карточка «ЦИКЛ 42» открылась"] : ["ОПЕЧ", "ключ допуска к «ЦИКЛУ 42» не подошёл"];
            case "hidden": return ["ДЕЛО", e.on ? "«Файлы»: включил показ скрытых секторов" : "«Файлы»: убрал скрытые сектора"];
            case "glimpse": return ["ЭТАП", "увидел огни за нарисованным окном"];
            case "anchor": return ["ЭТАП", "закрепил след: commit_memory_anchor"];
            case "cycle_ending": return ["ЭТАП", "падение, концовка: " + (CYCLE_END[e.ending] || e.ending)];
            case "recover": return ["ЭТАП", "запустил recover.sh"];
            case "door": return ["ЭТАП", "открыл шлюз"];
            case "ending": return ["ЭТАП", { onBridge: "финал: вышел за шлюз", talk: "финал: разговор", fall: "финал: падение" }[e.name] || e.name];
            case "epilogue": return ["ЭТАП", "титры: последняя передача"];
            case "end": return ["КОНЕЦ", END[e.result] || e.result];
            case "leave": return ["КОНЕЦ", "вышел в меню. Был здесь: " + (PLACE[e.place] || e.place) + ", шаг «" + stepName(e.step) + "»"];
            case "idle": return ["ТИШИНА", long(e.sec) + " без единого действия, " + (PLACE[e.place] || e.place) + (e.step && e.place !== "corridor" ? ", шаг «" + stepName(e.step) + "»" : "")];
            case "wall": return ["ЗАТЫК", "жмёт «идти», а стоит " + e.sec + " с" + spot(e.pose)];
            case "empty": return ["ЗАТЫК", "жмёт [E], рядом ничего нет, раз: " + e.n + spot(e.pose)];
            case "bug": { const p = tr.problems[e.p]; return p ? [(TROUBLE[p.k] || ["ВНИМ"])[0], trouble(p)] : null; }
        }
        return [e.k, ""];
    }
    function spot(p) { return p ? ", точка зала x " + p.x + ", z " + p.z + (p.near ? ", рядом " + (THING[p.near] || p.near) : "") : ""; }
    function trouble(p) {
        return (TROUBLE[p.k] || ["", p.k])[1] + ": " + (p.k === "freeze" ? "до " + (p.ms / 1000).toFixed(1) + " с, " + (PLACE[p.src] || p.src) : p.k === "slow" ? PLACE[p.src] || p.src : p.msg + (p.src ? " [" + p.src + "]" : ""));
    }
    function howEnded(tr, sent) {
        const s = tr.stop;
        if (!s) return "";
        return { closed: "закрыл вкладку", hidden: "свернул вкладку и не вернулся", leave: "вышел в меню", end: "дошёл до конца" }[s.how] ||
               (sent ? "вкладка была открыта, когда ушёл отзыв" : "запись кончается без прощания: вкладка упала, погас компьютер или игра ещё открыта");
    }

    /* ---- the text ------------------------------------------------------------------ */

    const RULE = "------------------------------------------------------------";
    const LEGEND = [
        "Время в журнале считается от открытия страницы, минуты:секунды.",
        "",
        "Метки сбоев. Это чинить:",
        "  БАГ     сломалась игра: ошибка в коде, пропавший файл, зависшая сцена",
        "  ТОРМОЗ  картинка замерла дольше секунды или идёт ниже 25 кадров",
        "  ВНИМ    игра сама записала предупреждение, проверить",
        "  ЧУЖОЕ   ошибка расширения в браузере игрока, игра ни при чём",
        "Метки игрока. Игра при этом работает верно:",
        "  КОД-    запустил код, задача не решена",
        "  КОД+    запустил код, задача решена",
        "  ОПЕЧ    команда или слово не принято",
        "  ЗАТЫК   не понимает, куда идти или что нажать",
        "  ТИШИНА  30 секунд и больше без единого действия: думал, читал или отошёл",
        "  ПОМОЩЬ  открыл подсказку",
        "Остальное:",
        "  ЭТАП    сюжет сдвинулся         МЕСТО   перешёл в другое место",
        "  ДЕЛО    обычное действие        ЗАЛ     ответ комнаты на его код",
        "  КОНЕЦ   вышел или дошёл до финала",
        "",
        "Трудность шага считается баллами. Неудачные запуски: 1-2 дают 1 балл, 3-5 дают 2, больше дают 3.",
        "Ещё по баллу: одна ошибка трижды подряд, время выше нормы (вдвое выше: 2), просьба о подсказке,",
        "сброс файла, [E] впустую. Обморок: 2 балла. Запуск нетронутого файла баллов не даёт.",
        "0-1 ЛЕГКО, 2-3 НОРМАЛЬНО, 4-5 ТРУДНО, 6 и больше ОЧЕНЬ ТРУДНО.",
        "НЕ РЕШЕНО и НЕ ПРОЙДЕНО: застрял на этом шаге и вышел. УШЁЛ ЗДЕСЬ: вышел, но шаг его не держал.",
        "Нормы времени студия поставила на глаз. Они лежат в playtest/report.js, в списке STEPS."
    ];
    /* CYCLE 42: the tasks with their times, what he typed, and what he found */
    function cycleParts(run, head, put) {
        head("ЗАДАЧИ ЦИКЛА 42: ВРЕМЯ И ПОПЫТКИ");
        STEPS.filter(function (s) { return s[3]; }).concat([["", TASK["room-shadow"] + " (shadow_core, якорь памяти)", null, "room-shadow"]]).forEach(function (s) {
            const t = run.tasks[s[3]], st = run.steps[s[0]] || {}, was = ((run.c42 || {}).done || []).indexOf(s[3]) >= 0;
            if (!t && !st.sec) { put(s[1] + ": " + (was ? "решена раньше, в другой заход: его записи здесь нет" : "не открывал")); return; }
            const tries = (t && t.tries) || 0, bad = t ? t.fails.length : 0;
            put(s[1] + ": " + [st.sec ? long(st.sec) + (st.code ? ", из них в редакторе " + long(st.code) : "") : "", tries ? "запусков " + tries + ", неудачных " + bad : "код не запускал",
                t && t.opens > 1 ? "открывал файл " + many(t.opens, "раз", "раза", "раз") : "", t && t.ok ? "решена" + (t.okAt ? " в " + clock(t.okAt) : "") : "НЕ РЕШЕНА"].filter(Boolean).join(", "));
        });

        head("КОМАНДЫ В КОНСОЛИ (CLI)");
        if (!run.cli.length) put("Не набирал ни одной.");
        else {
            const names = {};
            run.cli.forEach(function (c) { const n = c[1].split(" ")[0]; names[n] = (names[n] || 0) + 1; });
            put("Чем пользовался: " + Object.keys(names).sort(function (a, b) { return names[b] - names[a]; }).map(function (n) { return n + " " + names[n]; }).join(", "));
            run.cli.slice(0, 120).forEach(function (c) { put(clock(c[0]).padStart(7) + "  $ " + c[1] + (c[2] ? "" : "   (не принято)")); });
            if (run.cli.length > 120) put("        ... и ещё " + (run.cli.length - 120) + ", полностью в данных ниже");
        }

        const c = run.c42 || {}, end = run.cycleEnd;
        const list = function (l) { return l.map(function (n) { return n + " " + SHARD[n - 1]; }).join(", "); };
        const read = c.read || [], left = (c.due || []).filter(function (n) { return read.indexOf(n) < 0; });
        head("[ СЕКРЕТЫ ЦИКЛА 42 ]");
        put("Осколки памяти:       прочитано " + read.length + " из 7" + (read.length ? " (" + list(read) + ")" : ""));
        if (left.length) put("                      расшифрованы, но не открыты: " + list(left));
        put("Стены (void.conf):    " + (c.wide ? "раздвинул, сейчас ширина " + c.width : "не трогал"));
        put("Дальняя ниша:         " + (c.niche ? "нашёл, шкаф калибровки осмотрел" : c.stood ? "шкаф уже стоял в зале, не подошёл" : "не нашёл"));
        put("Скрытые dot-файлы:    " + DOT.map(function (p) { return p.split("/").pop() + (c.hidden && c.hidden.indexOf(p) >= 0 ? " прочитал" : " не открыл"); }).join(", ") + (run.hiddenShown ? ". Показ скрытых секторов в «Файлах» включал" : ""));
        put("Нарисованное окно:    " + (c.window ? "дорисовал" + (c.glimpse ? ", огни за ним увидел" : ", огней за ним не видел") : "не дорисовал"));
        put("Эхо кристалла:        " + (c.echo ? "/dev/crystal_echo прочитал" : "не нашёл") + (c.open ? ", shadow_core открыл" : ", shadow_core заперт"));
        put("memory_anchor:        " + (c.anchor ? "СТАБИЛИЗИРОВАН" : "не закреплён"));
        put("Концовка:             " + (end ? CYCLE_END[end] || end : "до финала не дошёл"));
    }
    const DATA_HEAD = "ДАННЫЕ ДЛЯ ПРОГРАММЫ (JSON). Руками не править, analytics.html читает их отсюда";

    function text(item, opts) {
        opts = opts || {};
        const g = gather(item, opts.before), run = g.run, tm = (item && item.telemetry) || {}, tr = traceOf(item), out = [];
        const put = function () { Array.prototype.forEach.call(arguments, function (l) { out.push(l); }); };
        let part = 0;
        const head = function (name) { put("", RULE, ++part + ". " + name, RULE); };
        const a = item.answers;

        put("TERMINAL: SHATTERED // ЖУРНАЛ ИГРЫ");
        put("Игрок: " + ((a && a.callsign) || "без имени") + "   Запись: " + String(item.sessionId || "").slice(0, 8) + "   Сборка: " + (item.build || "?"));
        put("Отчёт собран: " + date(item.submittedAt) + "   Страница открыта: " + date((tr && tr.startedAt) || tm.startedAt));
        const env = (tr && tr.env) || {};
        put("Устройство: " + (tm.userAgentSummary || "?") + ", экран " + (tm.screen || "?") + (env.window ? ", окно " + env.window : "") + (env.touch ? ", палец" : ", мышь") + (env.gpu ? ", видеокарта " + env.gpu : ""));
        put("Что значат метки в скобках: часть «Обозначения», перед лентой.");
        put("Язык игры: " + (tm.lang || "?") + (env.from ? "   Откуда запущена: " + env.from : ""));

        const bugs = [], slow = [], other = [];
        g.visits.forEach(function (v, i) { v.problems.forEach(function (p) {
            (/^(js|promise|file|webgl|stuck|save)$/.test(p.k) ? bugs : /^(freeze|slow)$/.test(p.k) ? slow : other).push({ p: p, v: i, tr: v });
        }); });
        const st = g.from && g.from.stop, rows = run ? STEPS.map(function (s) { return hard(s[0], run, st && !run.end ? (st.place === "corridor" ? "corridor" : st.step) : ""); }).filter(Boolean) : [];

        /* --- 1 --- */
        head("КОРОТКО");
        if (!run) put("Игру не запускал: был только в меню.");
        else {
            const own = ["corridor", "hall", "desk", "editor", "notes"].reduce(function (x, p) { return x + (run.places[p] || 0); }, 0);
            const worst = rows.slice().sort(function (x, y) { return y.p - x.p || y.sec - x.sec; })[0];
            if (g.past) put("В этот раз игру не запускал. Ниже последняя запись с этого устройства, начата " + date(g.from.startedAt) + ".");
            if (run.cycle) put("Сложность:      " + diffName(run.diff, run.cycle) + ", помощь: модули выжжены, включить нельзя",
                               "Как вошёл:      " + (WAY[run.cycle.how] || run.cycle.how) + (run.cycle.skip ? ", коридор сна пропустил" : ", коридор сна прошёл"));
            else put("Сложность:      " + (DIFF[run.diff] || run.diff) + ", помощь: " + (run.assists ? Object.keys(run.assists).filter(function (k) { return run.assists[k]; }).map(function (k) { return FLAG[k] || k; }).join(", ") || "вся выключена" : "?") +
                ((run.touched || []).length ? " (менял сам: " + run.touched.map(function (k) { return FLAG[k] || k; }).join(", ") + ")" : ""));
            put("Прошёл:         " + many(run.solved, "задача", "задачи", "задач") + " из " + run.total + (run.end ? ", " + (END[run.end] || run.end) : ", до финала не дошёл") + (run.sandbox ? " (полигон, без сохранения)" : ""));
            put("Играл сам:      " + long(own) + (g.visits.length > 1 && run.parts > 1 ? ", заходов: " + run.parts : ""));
            if (st && !run.end) {
                put("Остановился:    " + clock(st.t) + ", " + (PLACE[st.place] || st.place) + (st.place === "corridor" ? "" : ", шаг «" + stepName(st.step) + "»") + (st.file ? ", файл " + st.file : "") + (st.pose ? spot(st.pose) : ""));
                put("Чем кончилось:  " + howEnded(g.from, !!a && !g.past) + (st.idle > 30 ? ", перед этим " + long(st.idle) + " без действий" : ""));
            }
            put("Трудность:      " + verdict(rows, run));
            if (worst && worst.p > 1) put("Труднее всего:  «" + worst.name + "», " + long(worst.sec) + (worst.why.length ? " (" + worst.why.join(", ") + ")" : ""));
        }
        put("Сбои игры:      " + (bugs.length ? bugs.length + ", список в части «Сбои игры»" : "не было") + (slow.length ? ". Были тормоза" : ""));

        /* --- the survey --- */
        if (a) {
            head("ЧТО ОТВЕТИЛ ИГРОК");
            const r = a.ratings || {};
            put("Атмосфера " + (r.atmosphere || "?") + "/5   Понятность терминала " + (r.clarity || "?") + "/5   Интерес " + (r.hook || "?") + "/5");
            put("Статус: " + (STATUS[a.status] || a.status || "не указал") + "   Steam: " + (STEAM[a.steam] || a.steam || "не указал"));
            put("Понравилось: " + ((a.liked || []).map(function (k) { return LIKED[k] || k; }).join(", ") || "не отметил"));
            put("Затыки и баги, его словами: " + (a.issues || "пусто"));
            put("Запомнилось, улучшить: " + (a.memorable || "пусто"));
        }

        /* --- how hard --- */
        if (rows.length) {
            head("ГДЕ БЫЛО ТРУДНО, ПО ШАГАМ");
            rows.forEach(function (r) {
                put("[" + r.word + "] " + r.name + ": " + long(r.sec) + (r.tries ? ", " + (r.done ? "решил с попытки " + r.tries : many(r.tries, "попытка", "попытки", "попыток") + ", не решил") : r.id && r.open ? ", код не запускал" : ""));
                if (r.why.length) put("    почему: " + r.why.join(", "));
            });
            const sh = run.tasks["room-shadow"];
            if (run.secret || sh || run.lockMiss) put("[СКРЫТОЕ] закрытый файл: " + (run.secret === "solved" ? "нашёл и решил" : run.secret ? "открыл, не решил" : "нашёл, не открыл") + (run.lockMiss ? ", неверных слов: " + run.lockMiss : ""));
            if (run.table) put("[СКРЫТОЕ] стол за стеной: " + { edge: "нашёл край стола, стену не двигал", wide: "раздвинул зал, до листа не дошёл",
                sheet: "нашёл лист, окно не дорисовал", solved: "нашёл и дорисовал окно" }[run.table]);
        }

        if (run && run.cycle) cycleParts(run, head, put);

        /* --- the game's own faults --- */
        head("СБОИ ИГРЫ");
        if (!bugs.length && !slow.length && !other.length) put("Не было. Ни одной ошибки в коде, все файлы загрузились, картинка не замирала.");
        else {
            if (!bugs.length) put("Багов не было: ни ошибок в коде игры, ни пропавших файлов.");
            bugs.concat(slow, other).forEach(function (x) {
                const p = x.p, i = x.tr.events.findIndex(function (e) { return e.k === "bug" && x.tr.problems[e.p] === p; });
                put("[" + (TROUBLE[p.k] || ["ВНИМ"])[0] + "] " + trouble(p));
                put("    когда: " + clock(p.t) + (p.n > 1 ? ", всего раз: " + p.n + ", последний " + clock(p.last) : "") + (g.visits.length > 1 ? ", заход " + (x.v + 1) : ""));
                put("    где: " + (PLACE[p.place] || p.place) + (p.step && !/^(menu|loading|diff|boot|corridor)$/.test(p.place) ? ", шаг «" + stepName(p.step) + "»" : ""));
                if (p.stack) put("    путь в коде: " + p.stack);
                const prev = i > 0 ? x.tr.events.slice(Math.max(0, i - 3), i).map(function (e) { const l = line(e, x.tr); return l && e.k !== "bug" ? l[1] : ""; }).filter(Boolean) : [];
                if (prev.length) put("    перед этим: " + prev.join("; "));
            });
        }
        const pf = (g.from && g.from.perf) || {}, perf = Object.keys(pf).filter(function (p) { return pf[p].avg; });
        if (perf.length) put("Кадров в секунду, в среднем: " + perf.map(function (p) { return (PLACE[p] || p) + " " + pf[p].avg + (pf[p].slow > 4 ? " (медленно " + long(pf[p].slow) + ")" : ""); }).join("; "));

        /* --- the player's mistakes --- */
        const tasks = run ? Object.keys(run.tasks).filter(function (id) { return run.tasks[id].fails.length; }) : [];
        if (run) {
            head("ОШИБКИ ИГРОКА В КОДЕ");
            if (!tasks.length) put("Не было: всё, что запускал, сработало с первого раза, либо код он не запускал.");
            tasks.forEach(function (id) {
                const t = run.tasks[id];
                put(taskName(id) + " (" + (t.file || "") + "): запусков " + t.tries + ", неудачных " + t.fails.length + (t.ok ? ", решена" : ", НЕ РЕШЕНА"));
                t.fails.forEach(function (f, i) {
                    put("  " + clock(f.t) + "  " + (i + 1) + ") " + mistake(f) + (f.line ? ", строка " + f.line : "") + (f.mode && MODE[f.mode] ? " (" + MODE[f.mode] + ")" : "") + (f.same > 1 ? ", то же самое, раз подряд: " + f.same : ""));
                    if (f.code && f.code.length) put("         его правка: " + f.code.join(" | "));
                    if (f.msg) put("         ответ игры: " + f.msg);
                });
                if (t.okCode && t.okCode.length) put("  решение: " + t.okCode.join(" | "));
            });
        }

        /* --- where the time went --- */
        if (run) {
            head("ВРЕМЯ ПО МЕСТАМ");
            Object.keys(run.places).filter(function (p) { return run.places[p] > 0; }).sort(function (x, y) { return run.places[y] - run.places[x]; }).forEach(function (p) { put(clock(run.places[p]) + "  " + (PLACE[p] || p)); });
            head("ПОМОЩЬ И ЧТЕНИЕ");
            const hints = {};
            Object.keys(run.tasks).forEach(function (id) { Object.keys(run.tasks[id].hints).forEach(function (h) { hints[h] = (hints[h] || 0) + run.tasks[id].hints[h]; }); });
            put("Подсказки: " + (Object.keys(hints).map(function (h) { return (HINT[h] || h) + " " + hints[h]; }).join(", ") || "не открывал"));
            put("Окно заметок: " + (run.notes ? "открывал, раз: " + run.notes : "не открывал") + (run.skipped ? "   Вступление пропустил" : ""));
            put("Команд в терминале: " + run.cmds + ", не принято " + run.badCmds + "   Обмороков: " + run.faints + "   Прошёл пешком: " + Math.round(run.walked) + " м");
            put("Прочитал файлов: " + run.reads.length + (run.reads.length ? " (" + run.reads.join(", ") + ")" : ""));
            if (g.others.length) put("Другие запуски в этих же заходах: " + g.others.map(function (r) { return diffName(r.diff, r.cycle) + ", решено " + (r.solved || 0) + (r.end ? ", " + (END[r.end] || r.end) : ""); }).join("; "));
        }

        /* --- the key to the marks, then the course of it --- */
        head("ОБОЗНАЧЕНИЯ");
        out.push.apply(out, LEGEND);
        head("ХОД ИГРЫ");
        const tape = [];
        g.visits.forEach(function (v, i) {
            if (g.visits.length > 1) tape.push("", "Заход " + (i + 1) + ", " + date(v.startedAt) + (i < g.visits.length - 1 ? ". Чем кончился: " + howEnded(v, false) : ""));
            v.events.forEach(function (e) { const l = line(e, v); if (l) tape.push(clock(e.t).padStart(7) + "  " + l[0].padEnd(6) + "  " + l[1]); });
            if (v.dropped) tape.push("         (записей было больше, мелких выброшено: " + v.dropped + ")");
        });
        if (!tape.length) tape.push("Записи хода нет: отчёт сделан старой сборкой.");

        const size = function (list) { return list.reduce(function (n, l) { return n + l.length + 1; }, 0); };
        if (opts.max && size(out) + size(tape) > opts.max) {        // the letter has a limit, the file has none
            const first = tape.slice(0, 40), tail = [];
            let room = opts.max - size(out) - size(first) - 120, n = tape.length;
            while (n > 40 && room > tape[n - 1].length) { n--; room -= tape[n].length + 1; tail.unshift(tape[n]); }
            out.push.apply(out, first.concat(["         (пропущено строк: " + (n - 40) + ", полная лента в файле у игрока)"], tail));
        } else out.push.apply(out, tape);

        return out.join("\n") + "\n";
    }
    function dataPart(items) {
        const bare = items.map(function (x) { const y = Object.assign({}, x); delete y.report; return y; });
        return ["", RULE, DATA_HEAD, RULE, JSON.stringify(bare)].join("\n") + "\n";
    }
    /* \ufeff: Notepad then knows the letters are Russian. An item that came
       with its words already written (a survey, over the net) keeps them */
    function file(item, before) {
        return "\ufeff" + (item.report || text(item, { before: before })) + dataPart([item].concat(before || []));
    }

    /* several players, one file: a list on top, then each in full, the data last */
    function all(items) {
        const out = ["TERMINAL: SHATTERED // ВСЕ ЗАПИСИ ОДНИМ ФАЙЛОМ", "Записей: " + items.length + "   Собрано: " + date(new Date().toISOString()), ""];
        const firstOf = {};
        items.forEach(function (it, i) {
            const g = gather(it), run = g.run, st = g.from && g.from.stop;
            const bugs = g.visits.reduce(function (n, v) { return n + v.problems.filter(function (p) { return /^(js|promise|file|webgl|stuck|save)$/.test(p.k); }).length; }, 0);
            out.push((i + 1) + ". " + date(it.submittedAt) + "  " + ((it.answers && it.answers.callsign) || String(it.sessionId || "").slice(0, 8)) + ": " +
                (run ? diffName(run.diff, run.cycle) + ", задач " + run.solved + " из " + run.total + ", " + (run.end ? END[run.end] || run.end : "остановился на шаге «" + (st && st.place === "corridor" ? stepName("corridor") : stepName(st && st.step)) + "»") : "журнала хода нет") +
                ", сбоев игры: " + bugs + (it.answers ? "" : ", без анкеты") + (run && run.id && firstOf[run.id] ? ", то же прохождение, что в записи " + firstOf[run.id] : ""));
            if (run && run.id && !firstOf[run.id]) firstOf[run.id] = i + 1;
        });
        items.forEach(function (it, i) { out.push("", "", "################  ЗАПИСЬ " + (i + 1) + " ИЗ " + items.length + "  ################", "", text(it)); });
        return "\ufeff" + out.join("\n") + "\n" + dataPart(items);
    }

    /* What this browser has kept: ts_playtest_sessions, the visits that are
       over, and one record of its own for every page still open. */
    const SESSIONS = "ts_playtest_sessions", NOW = "ts_playtest_now:";
    function stored() {
        const by = {}, list = [];
        const take = function (x) { if (x && x.sessionId) { if (!by[x.sessionId]) list.push(x.sessionId); by[x.sessionId] = x; } };
        try { JSON.parse(localStorage.getItem(SESSIONS) || "[]").forEach(take); } catch (e) {}
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k.indexOf(NOW) === 0) try { take(JSON.parse(localStorage.getItem(k))); } catch (e) {}
            }
        } catch (e) {}
        return list.map(function (id) { return by[id]; }).sort(function (a, b) { return String(a.submittedAt).localeCompare(String(b.submittedAt)); });
    }

    function read(txt) {
        const at = txt.lastIndexOf(DATA_HEAD);
        if (at < 0) return null;
        const from = txt.indexOf("[", at + DATA_HEAD.length);
        return JSON.parse(txt.slice(from, txt.lastIndexOf("]") + 1));
    }

    return { text: text, file: file, many: all, read: read, stored: stored, SESSIONS: SESSIONS, NOW: NOW, stepName: stepName, clock: clock };
})();

if (typeof module !== "undefined" && module.exports) module.exports = PlayReport;
