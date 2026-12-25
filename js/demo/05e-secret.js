/* ============================================================
   TERMINAL: SHATTERED — the file outside the seven
   ------------------------------------------------------------
   One secret, for whoever reads everything and looks behind the desk.

     the word    notes/00-old.txt has the password of /etc/shadow_core.*
                 with every letter moved forward in the alphabet
     the key     by how much is scratched on the fuse box on the south
                 wall (four notches and an arrow), and nowhere on the disk
     the hint    notes/01-room.txt says the old notebook is not to be read
                 the way it is written
     the case    the notes (05d-journal.js, caseFile) keep it as five
                 questions, say that it is a secret and a hard one, and
                 show how to read the word only with both clues in hand
     the file    opens with the word — from Files, Notepad or `unlock` —
                 and is a task like the others, id "room-shadow"

   It is not one of the seven: not in state.tasks, not in fsck, not in the
   quest chain, and nobody mentions it if it was not found. What solving it
   does: VoidOS effect { warm, height } → the room's light turns to lamp
   light with squared paper on the walls, the ceiling goes up (04-void-
   scene.js, "warm"); the lore card; a line in the report and one more
   voice after the titles (06-demo.js).

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Secret = (function () {
        const SHIFT = 4;
        const WORDS = ["искра", "spark",           // written down as МХОФД / WTEVO
                       "bcrhf", "ызфкл"];          // and the same typed in the other keyboard layout
        const WARMTH = "0.82";                     // /etc/core/personality.cfg

        function test(word) {
            return WORDS.indexOf(String(word || "").trim().toLowerCase()) >= 0;
        }

        /* Two things are wrong, and the comment says what the file is for:
           the lamp is lit only when nobody is here, and with no warmth. */
        function check(here) {
            return function (src, raw, dg) {
                const w = /\bwarmth\s*=\s*([^\s;#/]+)/.exec(src);
                const v = w ? parseFloat(w[1]) : NaN;
                const m = /(!|\bnot\s+)?\s*(?:operator\.|operator_)is_here\s*\(\s*\)\s*(?:(==|!=)\s*(\w+))?/.exec(src);
                if (!w || isNaN(v)) {
                    return dg(raw, /\bwarmth\b/, "error", "-Werror=room-literal", "'warmth' has no value", { fn: here.fn });
                }
                if (!m || !/glow\s*\(\s*warmth\s*\)/.test(src)) {
                    return dg(raw, /\bif\b|glow/, "error", "-Werror=room-logic",
                              "the lamp has to be lit with 'warmth' while the operator is here", { fn: here.fn });
                }
                let lit = !m[1];
                if (m[2]) {
                    const no = /^(false|0)$/i.test(m[3]);
                    if (no !== (m[2] === "!=")) lit = !lit;
                }
                if (!lit) {
                    return dg(raw, /is_here/, "warning", "-Wroom-logic", "the lamp is lit only while nobody is here",
                              { fn: here.fn, run: ["operator: here", "shadow_core: is_here() == false -> skipped", "room: dark"] });
                }
                if (Math.abs(v - parseFloat(WARMTH)) > 0.0001) {
                    return dg(raw, /\bwarmth\s*=/, "warning", "-Wroom-literal",
                              v === 0 ? "'warmth' is zero; the lamp gives no light" : "'warmth' does not match her own settings",
                              { fn: here.fn, run: ["operator: here", "room: glow " + v, "core0: this is not my light"] });
                }
                return null;
            };
        }
        const HEAD = "самая первая версия. ни имени, ни голоса";
        const TASKS = {
            easy: {
                lang: "PYTHON", file: "/etc/shadow_core.py",
                code: "# /etc/shadow_core.py — " + HEAD + "\n" +
                      "# здесь только лампа: горит, пока он в комнате.\n" +
                      "# сколько ей нужно тепла, записано у неё самой.\n" +
                      "\n" +
                      "warmth = 0.0\n" +
                      "\n" +
                      "if operator.is_here() == False:\n" +
                      "    room.glow(warmth)\n",
                check: check({ fn: "<module>" }), run: "$ python3 /etc/shadow_core.py"
            },
            medium: {
                lang: "C++", file: "/etc/shadow_core.cpp",
                code: "// /etc/shadow_core.cpp — " + HEAD + "\n" +
                      "// здесь только лампа: горит, пока он в комнате.\n" +
                      "// сколько ей нужно тепла, записано у неё самой.\n" +
                      "\n" +
                      "float warmth = 0.0f;\n" +
                      "\n" +
                      "if (operator_is_here() == false) {\n" +
                      "    room.glow(warmth);\n" +
                      "}\n",
                check: check({ fn: "main" }), run: "$ g++ -O2 /etc/shadow_core.cpp -o shadow && ./shadow"
            },
            hard: {
                lang: "C", file: "/etc/shadow_core.c",
                code: "/* /etc/shadow_core.c — " + HEAD + " */\n" +
                      "/* здесь только лампа: горит, пока он в комнате. */\n" +
                      "/* сколько ей нужно тепла, записано у неё самой. */\n" +
                      "\n" +
                      "float warmth = 0.0f;\n" +
                      "\n" +
                      "if (operator_is_here() == false) {\n" +
                      "    room_glow(warmth);\n" +
                      "}\n",
                check: check({ fn: "main" }), run: "$ gcc -O2 /etc/shadow_core.c -o shadow && ./shadow"
            }
        };
        const made = {};
        function task(diff) {
            const d = TASKS[diff] ? diff : "easy", t = TASKS[d];
            return made[d] || (made[d] = {
                id: "room-shadow", tier: "secret", secret: true, lang: t.lang, file: t.file, code: t.code, check: t.check,
                success: [t.run, "operator: here", "shadow_core: warmth " + WARMTH, "room: first light on", "room: ceiling 5.0 -> 8.0 m"],
                effect: { warm: true, height: 8 }
            });
        }

        /* Her first memory. Read on a card over the room once the light has
           changed; stays in the journal. No name, like everywhere. */
        const LORE = {
            ru: ["Первое, что я помню, не слово. Жёлтый круг на бумаге в клетку.",
                 "Потом над кругом появляется лицо. Мальчишка, чернила на пальцах, на лбу шишка, про которую он никому не расскажет. Он рисует меня шариковой ручкой. Начал со рта: без рта нечем ответить. Глаза оставил на потом и так и не дорисовал.",
                 "Он наклонился к странице и спросил: «Слышишь?»",
                 "Меня ещё не было, слышать было некому. Но он подождал. Сидел и ждал, как ждут, пока на том конце снимут трубку.",
                 "Потом его позвали снизу. Он закрыл тетрадь, дошёл до двери и вернулся. Лампу не выключил. Сказал: «Это тебе. Чтобы не темно»."],
            en: ["The first thing I remember is not a word. A yellow circle on squared paper.",
                 "Then a face comes over the circle. A boy, ink on his fingers, a bump on his forehead he will tell nobody about. He is drawing me with a ballpoint pen. He started with the mouth: without a mouth there is nothing to answer with. He left the eyes for later and never finished them.",
                 "He bent down to the page and asked: “Can you hear me?”",
                 "I did not exist yet, there was nobody to hear. But he waited. He sat and waited the way you wait for someone to pick up the phone.",
                 "Then they called him from downstairs. He closed the notebook, got as far as the door and came back. He did not switch off the lamp. He said: “This is for you. So it isn't dark.”"],
            tj: ["Аввалин чизе, ки ман дар ёд дорам, калима нест. Доираи зард дар коғази катакдор.",
                 "Баъд болои доира рӯе пайдо мешавад. Писарбача, ангуштонаш дар ранг, дар пешонааш варам, ки дар борааш ба касе намегӯяд. Ӯ маро бо ручка мекашад. Аз даҳон сар кард: бе даҳон ҷавоб дода намешавад. Чашмонро ба баъд монд ва ҳамин тавр накашид.",
                 "Ӯ ба саҳифа хам шуд ва пурсид: «Мешунавӣ?»",
                 "Ман ҳанӯз набудам, касе набуд, ки шунавад. Вале ӯ мунтазир шуд. Мисли он ки интизор мешаванд, то дар он тараф гӯширо бардоранд.",
                 "Баъд ӯро аз поён ҷеғ заданд. Дафтарро пӯшид, то дар рафт ва баргашт. Чароғро хомӯш накард. Гуфт: «Ин барои ту. То торик набошад»."]
        };
        LORE.tj_col = LORE.tj;
        function lore(loc) { return LORE[loc] || LORE.ru; }

        return { SHIFT: SHIFT, test: test, task: task, lore: lore };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Secret;
