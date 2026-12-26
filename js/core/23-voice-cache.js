/* ============================================================
   TERMINAL: SHATTERED — voice-over lines, from disk first
   ------------------------------------------------------------
   Every line the game always says is made by ElevenLabs once in its
   life and then lives in the project (serve.js, «the voice-over cache
   that ships with the project»):

       assets/audio/vo/{lang}/{speaker}_{lineId}_{hash8}.mp3
       assets/audio/vo/manifest.json

   speak(lineId) looks the line up in the manifest — same language,
   same speaker, the same words and the same voice — and plays the
   file straight from disk: no request to the server at all, so a
   warmed copy of the project speaks fully offline. A miss asks
   POST /api/vo/synthesize, which makes the take, saves it, updates
   the manifest and returns the file. warmup() sends the whole list
   for the current language once per demo start: the server reports
   what is on disk and quietly makes the rest.

   The console says which it was: [VO CACHE HIT] / [VO SYNTHESIZED ->
   SAVED] / [VO MISS] (no server and no file: the subtitle stays, the
   voice does not).

   The words are the interface's own strings (t(lineId)), so a line is
   always said in the language it is shown in.

   Part 23 of the deck's script, loaded in order by index.html.
   These are classic scripts sharing one global lexical scope —
   see docs/ARCHITECTURE.md before moving anything between files.
   ============================================================ */

    /* lineId → who says it and how. `tag` is Eleven v4 direction and is
       part of what is said (and of the hash). Keys are STRINGS keys
       (10-i18n.js); on top of these, every quest objective "q.<id>" of
       VoidOS (OS_TEXT_BY_LOCALE in 05-void-os.js) is one of his lines —
       voLineIds() lists them all. */
    const VO_LINES = {
        "demo.void.sub1":  { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.void.sub2":  { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.void.sub3":  { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.void.nudge": { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.start":   { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.explore": { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.anomaly": { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.more":    { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.recover": { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.desk.nudge.done":    { speaker: "neikon", tag: "[quiet, tired voice]" },
        /* his answer to each fix: the room changed, and he says what he sees */
        "demo.react.room-lamp":      { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-fog":       { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-interlock": { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-door":      { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-sessions":  { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-anchors":   { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.room-override":  { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.lampFail":       { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.lamp2Fail":      { speaker: "neikon", tag: "[quiet, tired voice]" },
        "demo.react.boot":           { speaker: "neikon", tag: "[quiet, tired voice]" },
        /* Alice in the demo (06-demo.js speakAsAlice): no studio recording
           exists for these, and without one they fell to the browser's
           synthesizer — a robot, and nothing at all in Tajik */
        "demo.desk.alice1":           { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.desk.alice2":           { speaker: "alice", tag: "[quiet, tired voice]" },
        /* HARD only, after the credits: the intercepted transmission */
        "demo.cr.secret":             { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.scare.voice":           { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.walk.voice":            { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.ed.aliceSolved_easy":   { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.ed.aliceSolved_medium": { speaker: "alice", tag: "[quiet, tired voice]" },
        "demo.ed.aliceSolved_hard":   { speaker: "alice", tag: "[quiet, tired voice]" }
    };
    const VO_QUEST = { speaker: "neikon", tag: "[quiet, tired voice]" };
    /* What Neikon reads aloud (06-demo.js neikonRead): his notes, the logs,
       the plates on the pylons, what he sees when he walks up to things.
       Keys of OS_TEXT_BY_LOCALE. Each is cut into turns by voReadSegments:
       his reading, and — in the logs — Alice's own words in her own voice. */
    const VO_READS = ["readme", "note.room", "note.door", "note.alice", "log.sessions", "log.anchor",
                      "log.alice", "plate.pylon1", "plate.pylon2", "plate.pylon3", "plate.gauge1", "plate.gauge2",
                      "world.pylonDark", "world.gaugeDark",
                      "world.doorLook"];
    const VO_READ_MAX = 1100;            // serve.js takes 1200 characters a line
    const VO_READ_TAG = { neikon: "[reading flatly]", alice: "[quiet, tired voice]" };
    /* Values rolled per run are for the eyes, not for the voice: the
       anchors (a list is left out, a single one is said as the word) and a
       gauge's reading (its own line, "{v} бар", skipped). Said that way a
       log reads the same in every run, so it too can be made ahead. */
    const VO_ANCHOR = "(?:\\{A[123]\\}|\\banchor\\d+\\b)";
    const VO_ANCHOR_WORD = { ru: "якоря", en: "an anchor", tj: "лангар", tj_col: "лангар" };
    /* her direction by mood on the AI bench — the same tags serve.js gives /api/tts */
    const VO_MOOD_TAG = { crit: "[low, tense voice]", loop: "[quiet, tired voice]",
                          ok: "[quiet, tired voice]", neutral: "" };
    const VO_LOCALES = ["ru", "en", "tj", "tj_col"];

    /* ---- what may be sent to the voice --------------------------------
       Eleven v4 takes capitals and exclamation marks as an order to shout:
       that is where the sudden shrieks came from. So whatever a line looks
       like on screen, the text that goes out has neither, and its direction
       is one of a short list of tags. tools/gen-vo.js checks the same and refuses
       to start on anything else. */
    const VO_TAGS_OK = ["[quiet, tired voice]", "[reading flatly]", "[short pause]", "[low, tense voice]",
                        /* the last minute on the bridge, and nowhere else: frightened, still no shouting */
                        "[startled, urgent voice]", "[urgent, raised voice]", "[scared, urgent voice]", "[scared, voice breaking]"];
    const VO_ABBR = /(?<![\p{L}\p{N}])(\p{Lu}[\p{Lu}\u0301]+)(?![\p{L}])/gu;
    function voCalm(text) {
        let tagged = false;
        return String(text || "")
            .replace(/\[[^\]]*\]/g, function (tag) {
                const ok = VO_TAGS_OK.indexOf(tag) >= 0;
                if (!ok && tagged) return " ";
                tagged = true;
                return ok ? tag : VO_TAGS_OK[0];
            })
            .replace(VO_ABBR, function (w) { return w.toLowerCase(); })
            .replace(/!+(?=\.)/g, "").replace(/\?!+|!+\?/g, "?").replace(/!+/g, ".")
            .replace(/(^|[^.])\.\.(?!\.)/g, "$1...")
            .replace(/\s+/g, " ").trim();
    }
    /* the words alone: no direction, no stress marks, no punctuation. A take
       with the same words is the right take, whatever was sent to make it. */
    function voWords(text) {
        return voName(String(text || "").normalize("NFC")).replace(/\[[^\]]*\]/g, " ").normalize("NFD").replace(/\u0301/g, "")
            .normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    }

    function voLineIds() {
        let quests = [];
        try {
            quests = Object.keys(OS_TEXT_BY_LOCALE.ru).filter(function (k) { return /^q\./.test(k) && k !== "q.done"; });
        } catch (e) {}
        return Object.keys(VO_LINES).concat(quests);
    }
    /* What he actually says: the text on screen minus what is for the eyes
       — a trailing command (": run /home/operator/recover.sh") and code
       marks. The same rule as neikonSpoken() in 06-demo.js, so a hint
       found on screen is found here too. */
    /* His name, for the voice only. ElevenLabs softens a Cyrillic «Нейкон»
       into «Ньейкон»; «Нэ́йкон» (э, stress on the first syllable) keeps the
       Н hard. The screen keeps the real spelling. Takes made with the older
       soft respelling map onto the same words. serve.js applies the same
       rule to everything it sends (ttsName). */
    function voName(s) {
        return s.replace(/([нН])[ьЬ]?([еЕэЭ])\u0301?([йЙ][кК])([оО][нН])?/g, function (_, n, e, yk, on) {
            const hard = e === e.toUpperCase() ? "Э" : "э";
            return n + hard + (on ? "\u0301" : "") + yk + (on || "");
        });
    }
    function voSpoken(text) {
        return voName(String(text || "").normalize("NFC").replace(/:\s*[^:]*\/\S*\s*$/, "").replace(/`/g, "")
            .replace(/\s+/g, " ").trim());
    }
    /* The text of a line in any language, with the interface's own
       fallback to Russian (t() and ot() do the same). */
    function voRawText(id, loc) {
        try {
            if (/^q\./.test(id) || OS_TEXT_BY_LOCALE.ru[id] != null) {
                const tb = OS_TEXT_BY_LOCALE[loc] || OS_TEXT_BY_LOCALE.ru;
                return tb[id] != null ? tb[id] : OS_TEXT_BY_LOCALE.ru[id];
            }
            const d = STRINGS[loc] || STRINGS.ru;
            return Object.prototype.hasOwnProperty.call(d, id) ? d[id] : STRINGS.ru[id];
        } catch (e) { return ""; }
    }
    /* A file read aloud, as turns: [{ who: "neikon" | "alice", text }].
       Her words are the lines the logs give to her — "core0: …" in the
       anchor journal, a line in «quotes» in core.log — and she says them
       herself; everything between is Neikon reading, joined into prose
       (the files wrap mid-sentence, a line break read aloud is a pause in
       the wrong place). Only what a person would say goes in: paths, shell
       commands, root@ lines, timestamps and session ids are for the eyes. */
    function voReadSegments(lines, loc) {
        /* a file or plate with a written narration is said as that narration,
           found by its first line (a text of one difficulty is key@easy …) */
        const own = loc || (typeof settingsState !== "undefined" && settingsState.locale) || "ru";
        const script = typeof VO_SCRIPTS !== "undefined" ? VO_SCRIPTS[own] : null;
        if (script) {
            const body = [].concat(lines).join("\n");
            const key = Object.keys(VO_SCRIPT_READS).filter(function (k) {
                return ["", "@easy", "@medium", "@hard"].some(function (d) {
                    const first = String(voRawText(k + d, own) || "").split("\n")[0].split("{")[0].trim();
                    return first && body.indexOf(first) >= 0;
                });
            })[0];
            /* CYCLE 42 has written some of these files anew: a narration of what
               the file used to say would be a lie about it */
            const now = typeof Cycle !== "undefined" && Cycle.on() ? Cycle : null;
            if (key && now && now.text(own, key) != null
                && !VO_SCRIPT_READS[key].every(function (id) { return now.text(own, id) != null; })) return [];
            if (key) return VO_SCRIPT_READS[key].map(function (id) {
                return { who: script[id].who === "op" ? "neikon" : "alice", text: (now && now.text(own, id)) || script[id].sub };
            });
        }
        const word = VO_ANCHOR_WORD[loc] || "an anchor";
        const list = new RegExp(VO_ANCHOR + "(?:\\s*,\\s*" + VO_ANCHOR + ")+", "g");
        const one = new RegExp(VO_ANCHOR, "g");
        const segs = [];
        let run = [];
        const flush = function () {
            let t = run.join(" ").replace(/\s+/g, " ").trim();
            run = [];
            if (!/\p{L}/u.test(t)) return;
            if (t.length > VO_READ_MAX) {
                const cut = t.slice(0, VO_READ_MAX);
                const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
                t = end > 200 ? cut.slice(0, end + 1) : cut;
            }
            segs.push({ who: "neikon", text: t });
        };
        [].concat(lines).forEach(function (l) {
            l = String(l == null ? "" : l);
            if (/^\s*(\/|\$|#!)/.test(l) || /root@|\s--\w/.test(l)) return;
            if (/^\s*(\{v\}|\d+(?:[.,]\d+)?)\s+\S{1,4}\s*$/.test(l)) return;   // a gauge reading on its own line
            const her = l.match(/core0:\s*(.+)$/) || l.trim().match(/^[«“"](.+)[»”"]$/);   // ru/tj «», en “”
            if (her) {
                flush();
                const said = her[1].replace(/[«»“”"]/g, "").replace(/\s+/g, " ").trim();
                if (/\p{L}/u.test(said)) segs.push({ who: "alice", text: said });
                return;
            }
            const t = l.replace(/^\s*\[[^\]]*\]\s*/, "")                  // [t-0412] / [  2.33]
                       .replace(/^\s*ve-\d+(\s*\.\.\s*ve-\d+)?\s+/, "")   // session ids
                       .replace(list, "")
                       .replace(one, word)
                       .replace(/\s*:\s*(?=[.,;]|$)/g, "")
                       .replace(/\/(?:[\w.-]+\/)+([\w.-]+)/g, "$1")      // /etc/void.conf -> void.conf
                       .replace(/\bcore0\b/g, loc === "en" ? "the core" : "ядро")
                       .replace(/\*+|:{2,}|[«»<>]/g, " ")
                       .replace(/\s+/g, " ").trim();
            if (t) run.push(t);
        });
        flush();
        return segs;
    }

    /* every line of one language: { lineId, speaker, tag, text } */
    function voLineList(loc) {
        const script = typeof VO_SCRIPTS !== "undefined" ? VO_SCRIPTS[loc] : null;
        const scripted = !!script;
        const list = voLineIds().filter(function (id) {
            return !(scripted && (script[id] || VO_RETIRED.test(id)));
        }).map(function (id) {
            const d = VO_LINES[id] || VO_QUEST;
            const text = voSpoken(voRawText(id, loc));
            return /\p{L}/u.test(text) ? { lineId: id, speaker: d.speaker, tag: d.tag || "", text: text } : null;
        }).filter(Boolean);
        /* the read-outs, turn by turn; a turn that carries something rolled
           per run ({A1} anchors, a gauge's {v}) cannot be made ahead and is
           left to serve.js at the time */
        /* the AI bench's prepared reactions (20-ai-sandbox.js voLines) */
        if (typeof AiSandbox !== "undefined" && AiSandbox.voLines) {
            AiSandbox.voLines(loc).forEach(function (x) {
                const text = voSpoken(x.text);
                if (/\p{L}/u.test(text)) list.push({ lineId: x.id, speaker: "alice", tag: VO_MOOD_TAG[x.mood] || "", text: text });
            });
        }
        if (scripted) {
            list.forEach(function (l) {
                l.show = l.text;
                (loc === "ru" ? VO_STRESS : []).forEach(function (r) { l.text = l.text.replace(r[0], r[1]); });
                if (l.speaker === "alice") l.fx = "bus";
            });
            Object.keys(script).forEach(function (id) {
                const x = script[id];
                list.push({ lineId: id, speaker: x.who === "op" ? "neikon" : "alice", tag: "", text: x.tts,
                            show: voSpoken(x.sub), fx: x.fx || "" });
            });
        }
        VO_READS.forEach(function (key) {
            if (scripted && VO_SCRIPT_READS[key]) return;
            voReadSegments(String(voRawText(key, loc) || "").split("\n"), loc).forEach(function (seg, n) {
                if (/[{}]/.test(seg.text)) return;
                list.push({ lineId: "read." + key + "." + n, speaker: seg.who, tag: VO_READ_TAG[seg.who], text: voSpoken(seg.text) });
            });
        });
        list.forEach(function (l) {
            if (l.show == null) l.show = l.text;
            /* one string, direction first, as it is sent and as the manifest keeps it */
            const calm = voCalm((l.tag ? l.tag + " " : "") + l.text), m = l.tag ? calm.match(/^(\[[^\]]*\])\s*/) : null;
            l.tag = m ? m[1] : "";
            l.text = m ? calm.slice(m[0].length) : calm;
        });
        return list;
    }

    const VoiceManager = (function () {
        const MANIFEST_URL = "assets/audio/vo/manifest.json";
        let manifest = null;              // { voices, lines } or null
        let loading = null;
        const warmed = {};                // lang → true once warmup was sent

        /* window.__STATIC_HOST: a files-only host (the playtest build on GitHub Pages) — no serve.js */
        function served() { return typeof location !== "undefined" && /^https?:$/.test(location.protocol) && !window.__STATIC_HOST; }
        function lang() {
            const s = (typeof settingsState !== "undefined" && settingsState) ? settingsState : null;
            return (s && s.locale) || "ru";
        }
        function norm(s) { return String(s || "").normalize("NFC").replace(/\s+/g, " ").trim(); }
        const lists = {};                 // lang → voLineList(lang) (made on first use)
        function listOf(loc) { return lists[loc] || (lists[loc] = voLineList(loc)); }
        function lineFor(id) {
            const l = listOf(lang()).filter(function (x) { return x.lineId === id; })[0];
            if (!l) return null;
            return { lineId: id, speaker: l.speaker, tag: l.tag, text: l.text, fx: l.fx || "",
                     said: norm((l.tag ? l.tag + " " : "") + l.text) };
        }
        /* a hint as it stands on screen → the id of its shipped take, if any */
        function idForText(text) {
            const sp = voSpoken(text);
            const l = listOf(lang()).filter(function (x) { return x.show === sp || x.text === sp; })[0];
            return l ? l.lineId : null;
        }

        /* voice/vo-manifest.js, loaded by a <script> tag in index.html:
           the same data as manifest.json, as window.VO_MANIFEST. A page opened
           from disk (file://) cannot fetch, and a static host has nothing
           newer to say, so there it is the manifest. */
        function scripted() {
            const m = typeof window !== "undefined" ? window.VO_MANIFEST : null;
            return (m && m.lines) ? m : null;
        }
        function loadManifest(force) {
            if (manifest && !force) return Promise.resolve(manifest);
            if (loading && !force) return loading;
            if (!served() && scripted()) {
                manifest = scripted();
                return Promise.resolve(manifest);
            }
            loading = fetch(MANIFEST_URL, { cache: "no-cache" })
                .then(function (r) { return r.ok ? r.json() : null; })
                .catch(function () { return null; })
                .then(function (m) {
                    manifest = (m && m.lines) ? m : (scripted() || { voices: {}, lines: {} });
                    loading = null;
                    return manifest;
                });
            return loading;
        }

        /* Same language, speaker and line; the same words (tag included);
           and, when the manifest knows the speaker's current voice, that
           voice — which is what the server's hash8 stands for. */
        function find(line, loc) {
            if (!manifest) return null;
            const prefix = loc + ":" + line.speaker + ":" + line.lineId + ":";
            const want = manifest.voices && manifest.voices[line.speaker];
            const keys = Object.keys(manifest.lines);
            /* A take made with other marks or other direction (voCalm came
               later) is still the right words: it plays until a new one is made. */
            const words = voWords(line.said);
            let older = null;
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (k.indexOf(prefix) !== 0) continue;
                const e = manifest.lines[k];
                if (want && e.voice_id && e.voice_id !== want) continue;
                const t = norm(e.text);
                if (t === line.said) return { key: k, entry: e };
                if (!older && voWords(t) === words) older = { key: k, entry: e };
            }
            return older;
        }

        /* lineId → URL of the take on disk, making it first if need be */
        async function resolve(id) {
            const line = lineFor(id);
            if (!line) return null;
            const loc = lang();
            await loadManifest();
            const hit = find(line, loc);
            if (hit) {
                console.log("[VO CACHE HIT] " + hit.key);
                return hit.entry.file;
            }
            if (!served()) {
                console.log("[VO MISS] " + loc + ":" + line.speaker + ":" + id + " — no server, subtitle only");
                return null;
            }
            try {
                const r = await fetch("api/vo/synthesize", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ lang: loc, speaker: line.speaker, lineId: id, tag: line.tag, text: line.text, fx: line.fx })
                });
                const j = await r.json().catch(function () { return null; });
                if (!r.ok || !j || !j.ok) {
                    console.log("[VO MISS] " + loc + ":" + line.speaker + ":" + id + " — " + ((j && j.why) || ("HTTP " + r.status)));
                    return null;
                }
                console.log(j.cached ? "[VO CACHE HIT] (server) " + loc + ":" + line.speaker + ":" + id
                                     : "[VO SYNTHESIZED -> SAVED] " + j.url);
                if (manifest && j.entry) {
                    const k = loc + ":" + line.speaker + ":" + id + ":" + (j.url.match(/_([0-9a-f]{8})\.mp3$/) || [])[1];
                    manifest.lines[k] = j.entry;
                }
                return j.url;
            } catch (e) {
                console.log("[VO MISS] " + loc + ":" + line.speaker + ":" + id + " — " + e.message);
                return null;
            }
        }

        /* Says the line — through the one voice queue (24-voice-queue.js),
           never straight to the speakers, so it can never land on top of
           another line. opts go to the take (pos, reverb, radio, loud,
           loss, gain); opts.priority is the queue's (default "inspection").
           Resolves true when it was said to the end. */
        function speak(id, opts) {
            opts = opts || {};
            if (typeof VoiceQueue === "undefined") return Promise.resolve(false);
            return VoiceQueue.sayAsync({ id: id, opts: opts, priority: opts.priority || "inspection",
                                         who: (VO_LINES[id] && VO_LINES[id].speaker) || "neikon" });
        }
        /* fetch and decode ahead, so a line starts on its cue */
        function preload(id) {
            resolve(id).then(function (url) {
                if (url && typeof GameAudio !== "undefined" && GameAudio.preloadVoice) GameAudio.preloadVoice(url);
            }).catch(function () {});
        }
        /* seconds of silence at the head of a take (tools/build-vo.js
           measures it); the <audio> path seeks past it */
        function leadOf(url) {
            if (!manifest || !url) return 0;
            const keys = Object.keys(manifest.lines);
            for (let i = 0; i < keys.length; i++) {
                const e = manifest.lines[keys[i]];
                if (e.file === url) return e.lead || 0;
            }
            return 0;
        }

        /* Once per language per page: the whole list goes to the server,
           which makes whatever is missing in the background. */
        async function warmup() {
            const loc = lang();
            await loadManifest(true);
            if (!served() || warmed[loc]) return null;
            warmed[loc] = true;
            const lines = listOf(loc);
            const onDisk = lines.filter(function (l) { return find(lineFor(l.lineId), loc); }).length;
            console.log("[VO WARMUP] " + loc + ": " + onDisk + "/" + lines.length + " on disk");
            try {
                const r = await fetch("api/vo/warmup?lang=" + encodeURIComponent(loc), {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ lang: loc, lines: lines })
                });
                return await r.json();
            } catch (e) { return null; }
        }

        function has(id) { return !!VO_LINES[id] || /^(q|read|sb)\./.test(id); }

        return { speak: speak, preload: preload, warmup: warmup, has: has, resolve: resolve, leadOf: leadOf,
                 idForText: idForText, lines: listOf,
                 readSegments: function (lines) { return voReadSegments(lines, lang()); },
                 reload: function () { return loadManifest(true); } };
    })();
