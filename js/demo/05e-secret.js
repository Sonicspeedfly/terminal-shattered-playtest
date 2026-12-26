/* ============================================================
   TERMINAL: SHATTERED — the file outside the seven
   ------------------------------------------------------------
   Two secrets, for whoever reads everything and looks behind the desk.
   The first one is a file:

     the word    notes/00-old.txt has the password of /etc/shadow_core.*
                 shifted; every letter goes FORWARD in the alphabet to be
                 read, the way the arrow on the box points. Whatever names
                 a direction (notebook, notes, lock window) says the same.
                 The word is one that reads without passing Ё or running
                 over the end of the alphabet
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

   The second one is Table, below: a piece of furniture the west wall was
   put down across, and the drawing on the far end of it.

     the edge    half a metre of the table sticks out of the wall in the corner to
                 the right of the fuse box; the cable along the wall runs
                 there, the way the arrow on the box points
     the page    notes/00-old.txt, page 8: he left the table and moved the
                 wall. Told straight on easy, half on medium, on hard only
                 that the table is where it was
     the size    room.width in /etc/void.conf, 16 now. The number is the
                 same four ("one number for everything"): 20 shows all of
                 the table, 18 only the corner of the sheet
     the sheet   the room he drew for her as a boy: a table, a lamp, a door,
                 and an empty place on the wall, "window later". It is this
                 hall: she put it together from that page
     the window  he can finish it once the lamp over it is lit, and that
                 lamp is the first secret. What he draws on the sheet stands
                 in the wall of the hall from then on. Behind the glass there
                 is clean paper: what is outside is not told in this episode

   What each of them opens is a memory on a card, read in her voice: the
   lines mem.lamp and mem.window of the script, three ways each (10b-script-
   ru.js, 10c-script-intl.js; a new line there is a new paragraph here). The
   same facts told as a tale, half told, and told straight. Her looks are
   not described anywhere in this episode, on purpose.
     hard        nothing holds the walls while pylon 01 is off: some twenty
                 seconds after he leaves the desk they go back (slips)

   The table, the walls that travel and the sheet are in 04-void-scene.js
   (TABLE, stepWalls, drawNook, paintSheet); [E] and the scene in 06-demo.js
   (THE TABLE); the second case of the notes in 05d-journal.js.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Secret = (function () {
        const SHIFT = 4;
        const WORDS = ["пульс", "pulse",           // written down as ЛПЗШН / LQHOA
                       "gekmc", "згдыу"];          // and the same typed in the other keyboard layout
        const WARMTH = "0.82";                     // /etc/core/personality.cfg

        /* CYCLE 42 has a word, a shift and a file of its own (05i-cycle42.js) */
        function other() { return typeof Cycle !== "undefined" && Cycle.on() ? Cycle : null; }
        function test(word) {
            if (other()) return other().CIPHER.words.indexOf(String(word || "").trim().toLowerCase()) >= 0;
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
            if (diff === "cycle42" && typeof Cycle !== "undefined") return Cycle.secret();
            const d = TASKS[diff] ? diff : "easy", t = TASKS[d];
            return made[d] || (made[d] = {
                id: "room-shadow", tier: "secret", secret: true, lang: t.lang, file: t.file, code: t.code, check: t.check,
                success: [t.run, "operator: here", "shadow_core: warmth " + WARMTH, "room: first light on", "room: ceiling 5.0 -> 8.0 m"],
                effect: { warm: true, height: 8 }
            });
        }

        return { SHIFT: SHIFT, shift: function () { return other() ? other().CIPHER.shift : SHIFT; }, test: test, task: task };
    })();

    const Table = (function () {
        const WAS = 16, SHOWS = 19.5, PART = 18;      // room.width: as he left it; all of the sheet; a corner of it
        const PAGE = {
            ru: {
                easy:   "Лист 8. Стол с рисунком её комнаты так и стоит в зале. Выносить я его не стал, придвинул к нему стену, теперь из неё торчит один край. Раньше зал был шире. На сколько метров шире, говорит то же число на щитке: одно на всё, два я бы не запомнил.",
                medium: "Лист 8. Стол из зала я не вынес, рука не поднялась. Придвинул стену, и его не видно. Число у меня на всё одно, два я бы не запомнил.",
                hard:   "Лист 8. Стол я не вынес. Он где стоял, там и стоит. А число у меня на всё одно, два я бы не запомнил."
            },
            en: {
                easy:   "Page 8. The table with the drawing of her room still stands in the hall. I did not carry it out, I moved the wall up to it, and now only its end sticks out. The hall used to be wider. How many metres wider, the same number on the fuse box says: one for everything, I would not remember two.",
                medium: "Page 8. I did not carry the table out of the hall, I could not bring myself to. I moved the wall, and it is out of sight. I have one number for everything, I would not remember two.",
                hard:   "Page 8. I did not carry the table out. It stands where it stood. And I have one number for everything, I would not remember two."
            },
            tj: {
                easy:   "Варақи 8. Миз бо расми ҳуҷраи ӯ то ҳол дар толор истодааст. Онро набаровардам, деворро ба он наздик кардам, акнун танҳо як нӯгаш намоён аст. Пештар толор васеътар буд. Чанд метр васеътар, ҳамон рақами қуттии сақичҳо мегӯяд: барои ҳама чиз якто, дуторо дар ёд намедоштам.",
                medium: "Варақи 8. Мизро аз толор набаровардам, дастам нарафт. Деворро наздик кардам, ва он наменамояд. Рақами ман барои ҳама чиз якто, дуторо дар ёд намедоштам.",
                hard:   "Варақи 8. Мизро набаровардам. Дар куҷо буд, ҳамон ҷо истодааст. Рақами ман барои ҳама чиз якто, дуторо дар ёд намедоштам."
            }
        };
        PAGE.tj_col = PAGE.tj;

        return {
            WAS: WAS, SHOWS: SHOWS, PART: PART, HOLD: 26,
            /* on hard the size is only held by a pylon that stands, or by her */
            slips: function (w) { return w.diff === "hard" && !w.pane && w.room.w !== WAS && !(w.repaired || {})["room-anchors"]; },
            page: function (loc, diff) { const p = PAGE[loc] || PAGE.ru; return p[diff] || p.easy; }
        };
    })();

    if (typeof module !== "undefined" && module.exports) { module.exports = Secret; module.exports.Table = Table; }
