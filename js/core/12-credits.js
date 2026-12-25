/* ============================================================
   КТО ТЕСТИРОВАЛ / who played it before everyone else
   ------------------------------------------------------------
   Добавить человека: одна новая строка в PLAYTEST_CREDITS.

     handle   позывной, как человек сам себя пишет
     note     за что именно спасибо, коротко, без точки в конце
     en, tj   та же строка для других языков; нет её — покажется note

   Из этого списка сами собираются три места:
     титры после финала        06-demo.js, runCredits
     окно [ БЛАГОДАРНОСТИ ]    playtest/playtest.js, кнопка у версии билда
     файл /etc/operators.thank 05-void-os.js, внутри VoidOS
   ============================================================ */
    const PLAYTEST_CREDITS = [
        {
            handle: "Андрей Дронин",
            note: "разбор первого прототипа, проверка ядра геймплея и честный взгляд на точки затыка",
            en: "took the first prototype apart, tested the core of the gameplay and said plainly where people get stuck",
            tj: "таҳлили прототипи аввал, санҷиши асоси бозӣ ва назари ростқавлона ба ҷойҳое, ки бозигар дармемонад"
        },
        {
            handle: "Diana Paw",
            note: "глубокая разведка зала в 2K, взлом обоих секретов контура и выверка визуальных швов",
            en: "scouted the hall in 2K to the last corner, broke both secrets of the circuit and checked the visual seams",
            tj: "ҷустуҷӯи амиқи толор дар 2K, кушодани ҳарду рози контур ва санҷиши дарзҳои тасвир"
        },
        {
            handle: "George_Fantasma (Фантазма)",
            note: "стресс-тест всех аварийных отказов системы, проверка динамики шага и окон VoidOS",
            en: "stress-tested every emergency failure of the system, checked the feel of the walk and the windows of VoidOS",
            tj: "стресс-тести ҳамаи нокомиҳои садамавии система, санҷиши қадамзанӣ ва равзанаҳои VoidOS"
        },
        {
            handle: "Alia (@TRAGEDYeternity)",
            note: "ранний закрытый QA-контур, проверка порога входа и читаемости интерфейса",
            en: "the early closed QA circuit, checked how easy it is to get in and how well the interface reads",
            tj: "контури барвақти пӯшидаи QA, санҷиши осонии оғоз ва хоноии интерфейс"
        }
    ];

    /* общая строка: все, кого нет в списке по имени */
    const PLAYTEST_EVERYONE = {
        handle: "CAGI",
        note: "Спасибо всем, кто играл на плейтестах CAGI и прислал телеметрию прохождения. Вы прошли этот зал первыми и показали, где темно.",
        en: "Thank you to everyone who played at the CAGI playtests and sent the telemetry of their run. You walked this hall first and showed us where it is dark.",
        tj: "Ташаккур ба ҳамаи онҳое, ки дар плейтестҳои CAGI бозӣ карданд ва телеметрияи бозиро фиристоданд. Шумо аз ин толор аввалин шуда гузаштед ва нишон додед, ки куҷо торик аст."
    };

    const PlaytestCredits = (function () {
        const TEXT = {
            ru: {
                title: "БЛАГОДАРНОСТЬ ЗА ПЛЕЙТЕСТ // ОПЕРАТОРЫ КОНТУРА", button: "[ БЛАГОДАРНОСТИ ]", crew: "ТИТРЫ",
                head: ["буфер ядра: сигнатуры операторов прошлых сессий", "сняты до сброса, пережили все перезагрузки"],
                sig: "сигнатура", mark: "пометка", all: "общая",
                tail: ["их пометки удержали контур Safe Mode от распада.", "только для чтения. не стирать."]
            },
            en: {
                title: "THANK YOU FOR THE PLAYTEST // OPERATORS OF THE CIRCUIT", button: "[ THANKS ]", crew: "CREDITS",
                head: ["core buffer: signatures of operators from past sessions", "taken before the reset, outlived every reboot"],
                sig: "signature", mark: "mark", all: "shared",
                tail: ["their marks kept the Safe Mode circuit from falling apart.", "read only. do not erase."]
            },
            tj: {
                title: "ТАШАККУР БАРОИ ПЛЕЙТЕСТ // ОПЕРАТОРҲОИ КОНТУР", button: "[ ТАШАККУР ]", crew: "ТИТРҲО",
                head: ["буфери ядро: имзоҳои операторҳои сессияҳои гузашта", "пеш аз партофт гирифта шуданд, ҳамаи бозоғозиҳоро паси сар карданд"],
                sig: "имзо", mark: "қайд", all: "умумӣ",
                tail: ["қайдҳои онҳо контури Safe Mode-ро аз пошхӯрӣ нигоҳ доштанд.", "танҳо барои хондан. нест накунед."]
            }
        };
        function lang() {
            const l = (typeof settingsState !== "undefined" && settingsState && settingsState.locale) || "ru";
            return l === "tj_col" ? "tj" : (TEXT[l] ? l : "ru");
        }
        function word(k) { return TEXT[lang()][k]; }
        function noteOf(x) { return x[lang()] || x.note; }

        function el(tag, cls, text) {
            const e = document.createElement(tag);
            if (cls) e.className = cls;
            if (text != null) e.textContent = text;
            return e;
        }
        /* the block itself, the same in the roll and in the window */
        function block() {
            const box = el("section", "op-thanks");
            box.appendChild(el("h3", "op-title", word("title")));
            const list = el("ul", "op-list");
            PLAYTEST_CREDITS.forEach(function (x) {
                const li = el("li");
                li.appendChild(el("b", "op-handle", x.handle));
                li.appendChild(el("span", "op-note", noteOf(x)));
                list.appendChild(li);
            });
            box.appendChild(list);
            box.appendChild(el("p", "op-all", noteOf(PLAYTEST_EVERYONE)));
            return box;
        }
        /* who made it: the sections of demo.cr.body, without its last one (that
           thanks those who reached the end, and the menu keeps quiet about it) */
        function crew() {
            const box = el("section", "op-crew");
            box.appendChild(el("h3", "op-title", word("crew")));
            const dl = el("dl");
            const own = (typeof settingsState !== "undefined" && settingsState && STRINGS[settingsState.locale]) || STRINGS.ru;
            own["demo.cr.body"].split("\n\n").slice(0, -1).forEach(function (part) {
                const rows = part.split("\n"), div = el("div");
                div.appendChild(el("dt", "", rows[0]));
                div.appendChild(el("dd", "", rows.slice(1).join(" ")));
                dl.appendChild(div);
            });
            box.appendChild(dl);
            return box;
        }

        /* /etc/operators.thank: hard lines, as a system writes them */
        function wrap(text, first, rest, width) {
            const out = [];
            let line = first, empty = true;
            text.split(" ").forEach(function (w) {
                if (!empty && line.length + 1 + w.length > width) { out.push(line); line = rest; empty = true; }
                line += (empty ? "" : " ") + w;
                empty = false;
            });
            out.push(line);
            return out;
        }
        function file() {
            const W = 68, sig = word("sig"), mark = word("mark"), pad = Math.max(sig.length, mark.length);
            const row = function (k) { return "  " + k + " ".repeat(pad - k.length) + " : "; };
            const out = ["# /etc/operators.thank"].concat(word("head").map(function (l) { return "# " + l; }));
            const put = function (id, name, note) {
                out.push("", "[" + id + "]", row(sig) + name);
                wrap(note, row(mark), " ".repeat(pad + 5), W).forEach(function (l) { out.push(l); });
            };
            PLAYTEST_CREDITS.forEach(function (x, i) { put("op-" + String(i + 1).padStart(2, "0"), x.handle, noteOf(x)); });
            put("op-**", PLAYTEST_EVERYONE.handle + ", " + word("all"), noteOf(PLAYTEST_EVERYONE));
            return out.concat("", word("tail").map(function (l) { return "# " + l; })).join("\n");
        }
        return { block: block, crew: crew, file: file, word: word };
    })();
