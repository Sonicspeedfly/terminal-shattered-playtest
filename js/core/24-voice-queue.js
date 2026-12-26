/* ============================================================
   TERMINAL: SHATTERED — the one voice queue
   ------------------------------------------------------------
   Every spoken line in the game goes through here: the prologue's
   memories, the wake-up, plates and gauges read on [E], files read
   aloud, Neikon's reactions and hints, Alice's logs and her return,
   the bridge, the transmission after the credits. One line is live at
   a time — ever. The next one starts on the live one's 'ended' event
   (with a watchdog behind it) plus a breath (VOICE_GAP), and its
   subtitle is put up the moment its sound starts, not when it was
   asked for.

   The breath is counted from the end of the last line, so it is the
   same whether the next one was waiting already or is asked for by a
   scene a moment later, and a scene's own silence is not added to it.
   A line may ask for a longer one after itself (say({ gapAfter })):
   a reading, a glitch. Speech the player cut himself owes no breath.

   Priority, low to high:
     ambient_hint    the next step said aloud, the nudge, a wake-up line
     inspection      the answer to something the player did: a plate, a
                     gauge, a file, a failed device, a compile
     story_critical  the prologue, Alice coming back, the bridge, the
                     transmission

   A line that has started is heard to its end, however long it is, and a
   waiting line never expires. Only intent replaces speech: say() with
   `interrupt` (a new inspection or file opened) fades the live non-story
   line and clears the waiting ones; action() (any other command) clears
   hints only; a hint gives way to anything above it.

   The queue core (createVoiceQueue) knows nothing about the browser:
   time and playback come in as functions, which is what lets
   _dev_archive/verify_gates_and_audio.js run it in Node and check that
   two lines are never live at once.
   ============================================================ */

    const VOICE_PRIORITY = { ambient_hint: 0, inspection: 1, story_critical: 2 };
    const VOICE_GAP = {          // ms of silence between two lines
        same:    560,            // the same person goes on
        turn:    630,            // somebody else answers
        reading: 820,            // the words on a thing, then what he makes of them
        glitch: 1050,            // a line that comes torn out of the bus
        cut:     100             // the last one was cut off by the player
    };
    const VQ_FADE = 120;         // ms a pre-empted low line takes to fade out

    /* env: { now(), setTimeout(fn, ms), clearTimeout(id) }
       An item's play() returns a handle { started: Promise, ended:
       Promise<boolean natural>, stop(fadeMs) } or null (nothing to say). */
    function createVoiceQueue(env) {
        let queue = [];
        let active = null;
        let gapTimer = 0;
        let last = null;             // { at, who, natural, gap }: the line that ended last
        let seq = 0;
        const stats = { live: 0, maxLive: 0, started: 0, dropped: 0, faded: 0 };

        function rank(p) { return VOICE_PRIORITY[p] != null ? VOICE_PRIORITY[p] : 1; }

        function drop(it, why) {
            stats.dropped++;
            it.done = true;
            if (it.onDrop) { try { it.onDrop(why); } catch (e) {} }
        }
        /* take the waiting lines that match out of the queue */
        function clear(match, why) {
            queue = queue.filter(function (q) {
                if (!match(q)) return true;
                drop(q, why);
                return false;
            });
        }

        function finish(it, natural) {
            if (it.finished) return;
            it.finished = true;
            if (active === it) { active = null; stats.live--; }
            last = { at: env.now(), who: it.who, natural: !!natural, gap: it.gapAfter };
            if (it.onEnd) { try { it.onEnd(!!natural); } catch (e) {} }
            pump();
        }
        /* how much longer `next` has to hold its breath */
        function breath(next) {
            if (!last) return 0;
            const need = !last.natural ? VOICE_GAP.cut
                       : Math.max(last.gap || 0, last.who === next.who ? VOICE_GAP.same : VOICE_GAP.turn);
            return last.at + need - env.now();
        }

        function start(it) {
            active = it;
            stats.live++;
            stats.started++;
            if (stats.live > stats.maxLive) stats.maxLive = stats.live;
            let h = null;
            try { h = it.play ? it.play() : null; } catch (e) { h = null; }
            if (!h) {
                /* nothing to play (no take, no engine): the subtitle still goes up */
                if (it.onStart) { try { it.onStart(false); } catch (e) {} }
                finish(it, true);
                return;
            }
            it.handle = h;
            Promise.resolve(h.started).then(function (ok) {
                if (active === it && it.onStart) { try { it.onStart(!!ok); } catch (e) {} }
            });
            /* no timer here: the player behind the handle ends it on 'ended',
               on an error, or when its sound stops advancing */
            Promise.resolve(h.ended).then(function (nat) {
                finish(it, nat !== false);
            }, function () {
                finish(it, false);
            });
        }

        function pump() {
            if (active) return;
            if (gapTimer) { env.clearTimeout(gapTimer); gapTimer = 0; }      // somebody else may be next by now
            if (!queue.length) return;
            queue.sort(function (a, b) { return b.rank - a.rank || a.seq - b.seq; });
            const left = breath(queue[0]);
            if (left > 0) { gapTimer = env.setTimeout(function () { gapTimer = 0; pump(); }, left); return; }
            start(queue.shift());
        }

        /* fade the live line out (it finishes through its own 'ended') */
        function fadeActive(ms) {
            if (!active || !active.handle || active.fading) return;
            active.fading = true;
            stats.faded++;
            try { active.handle.stop(ms); } catch (e) {}
        }

        /* o: { play, priority, cut, interrupt, gapAfter,
                onStart(played), onEnd(natural), onDrop(why) } */
        function say(o) {
            const it = {
                play: o.play, priority: o.priority || "inspection", rank: rank(o.priority || "inspection"),
                seq: ++seq, who: o.who || "", gapAfter: o.gapAfter || 0,
                onStart: o.onStart, onEnd: o.onEnd, onDrop: o.onDrop, text: o.text || "", tag: o.tag || ""
            };
            if (o.cut) {
                /* a hard replacement of everything */
                clear(function () { return true; }, "cut");
                fadeActive(VQ_FADE);
            } else if (o.interrupt) {
                clear(function (q) { return q.rank < 2; }, "replaced");
                if (active && active.rank < 2) fadeActive(VQ_FADE);
            }
            queue.push(it);
            /* only a hint gives way to something above it */
            if (active && !active.fading && active.rank === 0 && it.rank > 0) fadeActive(VQ_FADE);
            pump();
            return it;
        }

        /* the player did something else: what was only a hint is moot */
        function action() {
            clear(function (q) { return q.rank === 0; }, "action");
            if (active && active.rank === 0) fadeActive(VQ_FADE);
        }

        /* everything, now (closing the demo, a hard cut to black) */
        function stop(fadeMs) {
            clear(function () { return true; }, "stop");
            if (active && active.handle) {
                const a = active;
                a.fading = true;
                try { a.handle.stop(fadeMs || 0); } catch (e) {}
                if (!fadeMs) finish(a, false);
            }
        }
        /* only one speaker's lines (Neikon hushed while Alice comes back) */
        function stopWho(who, fadeMs) {
            queue = queue.filter(function (q) {
                if (q.who !== who) return true;
                drop(q, "hush");
                return false;
            });
            if (active && active.who === who && active.handle) fadeActive(fadeMs || VQ_FADE);
        }

        /* lines marked with a tag: the waiting ones go; the live one only if asked */
        function purge(tags, fadeMs) {
            const hit = function (q) { return tags.indexOf(q.tag) >= 0; };
            clear(hit, "stale");
            if (fadeMs && active && hit(active)) fadeActive(fadeMs);
        }

        return {
            say: say, action: action, stop: stop, stopWho: stopWho, purge: purge, fade: fadeActive,
            busy: function () { return !!active || queue.length > 0; },
            speaking: function () { return !!active; },
            activeWho: function () { return active ? active.who : ""; },
            pending: function () { return queue.length; },
            stats: stats
        };
    }

    /* ---------------------------------------------------------------
       The browser side: what a line is played with.
         url / id → the shipped take (GameAudio.voiceHandle), lead from
                    the manifest when it has one
         else     → fallback: "neural" (serve.js: ElevenLabs / Piper),
                    "alice" (AliceVoice: studio clip, server, browser), or
                    nothing (the subtitle alone)
       --------------------------------------------------------------- */
    const VoiceQueue = (function () {
        /* pausable: the menu freezes the queue with everything else (21a-clock.js) */
        const setTimeout = GameClock.setTimeout, clearTimeout = GameClock.clearTimeout;
        const core = createVoiceQueue({
            now: function () { return GameClock.now(); },
            setTimeout: setTimeout, clearTimeout: clearTimeout
        });

        /* a handle that exists before we know what will play in it */
        function proxyHandle(open) {
            let startRes, endRes, inner = null, live = true;
            const h = {
                started: new Promise(function (r) { startRes = r; }),
                ended: new Promise(function (r) { endRes = r; }),
                stop: function (ms) {
                    if (!live) return;
                    if (inner) { inner.stop(ms); return; }
                    live = false; startRes(false); endRes(false);
                }
            };
            Promise.resolve().then(open).then(function (hh) {
                if (!hh) { if (live) { live = false; startRes(false); endRes(true); } return; }
                if (!live) { try { hh.stop(0); } catch (e) {} return; }   // stopped while it was opening
                inner = hh;
                Promise.resolve(hh.started).then(function (ok) { startRes(ok); });
                Promise.resolve(hh.ended).then(function (nat) { live = false; startRes(false); endRes(nat); });
            }, function () { if (live) { live = false; startRes(false); endRes(false); } });
            return h;
        }

        /* NeuralVoice / AliceVoice speak with an onEnd callback */
        function callbackHandle(begin, stopFn) {
            let startRes, endRes, live = true;
            const h = {
                started: new Promise(function (r) { startRes = r; }),
                ended: new Promise(function (r) { endRes = r; }),
                stop: function () {
                    if (!live) return;
                    live = false;
                    try { stopFn(); } catch (e) {}
                    startRes(false); endRes(false);
                }
            };
            /* speech engines give no position to watch: only a far-off ceiling
               keeps a lost callback from freezing the queue */
            const lost = setTimeout(function () { h.stop(0); }, 180000);
            const done = function () { if (!live) return; live = false; clearTimeout(lost); startRes(false); endRes(true); };
            Promise.resolve().then(function () { return begin(done); }).then(function (ok) {
                if (!live) return;
                if (ok) startRes(true);
                else { live = false; startRes(false); endRes(true); }   // nothing to say: move on, it is not an error
            }, function () { if (live) { live = false; startRes(false); endRes(false); } });
            return h;
        }

        function locale() {
            return (typeof settingsState !== "undefined" && settingsState && settingsState.locale) || "ru";
        }
        function muted() {
            return typeof settingsState !== "undefined" && settingsState && settingsState.sfxOn === false;
        }

        function fallbackHandle(o) {
            const text = String(o.text || "").trim();
            if (!text) return null;
            if (o.fallback === "neural" && typeof NeuralVoice !== "undefined") {
                return callbackHandle(function (done) {
                    return NeuralVoice.speak(text, { speaker: o.who === "alice" ? "alice" : "neikon", lang: locale(), onEnd: done });
                }, function () { NeuralVoice.stop(); });
            }
            if (o.fallback === "alice" && typeof AliceVoice !== "undefined") {
                const ao = Object.assign({}, o.aliceOpts || {});
                return callbackHandle(function (done) {
                    ao.onEnd = done;
                    return AliceVoice.speak(text, ao);
                }, function () { AliceVoice.stop(); });
            }
            return null;
        }

        /* CYCLE 42: a line that is written only there has no recording. The bus
           gives its quiet sign, and the line stands as long as it takes to read,
           muted or not (05i-cycle42.js, Cycle.silent) */
        function ownLine(o) { return typeof Cycle !== "undefined" && Cycle.on() && Cycle.silent(o.id, o.text); }
        function glyphHandle(o) {
            let over = 0;
            return callbackHandle(function (done) {
                if (!muted() && typeof GameAudio !== "undefined" && GameAudio.glyph) GameAudio.glyph(o.who === "alice" ? "core" : "op");
                over = setTimeout(done, Math.max(1700, String(o.text || "").length * 52));
                return true;
            }, function () { clearTimeout(over); });
        }

        function takeHandle(url, opts) {
            if (typeof GameAudio === "undefined" || !GameAudio.voiceHandle) return null;
            const o = Object.assign({}, opts || {});
            if (o.lead == null && typeof VoiceManager !== "undefined" && VoiceManager.leadOf) o.lead = VoiceManager.leadOf(url);
            return GameAudio.voiceHandle(url, o);
        }

        /* o: { text, who, id?, url?, noTake?, opts?, fallback?, aliceOpts?,
                priority, interrupt?, cut?, onStart?, onEnd?, onDrop? } */
        let sounding = null;            // the line that can be heard now: { text, who, tag }
        function say(o) {
            o = o || {};
            const me = { text: String(o.text || ""), who: o.who, tag: o.tag || "" };
            const gone = function () { if (sounding === me) sounding = null; };
            const play = function () {
                if (ownLine(o)) return glyphHandle(o);
                if (muted()) return null;
                if (o.url) return takeHandle(o.url, o.opts);
                /* noTake: a studio recording (AliceVoice's clip) wins over the take */
                const id = o.noTake ? null : (o.id || (typeof VoiceManager !== "undefined" && o.text ? VoiceManager.idForText(o.text) : null));
                if (id && typeof VoiceManager !== "undefined") {
                    return proxyHandle(function () {
                        return VoiceManager.resolve(id).then(function (url) {
                            return url ? takeHandle(url, o.opts) : fallbackHandle(o);
                        }, function () { return fallbackHandle(o); });
                    });
                }
                return fallbackHandle(o);
            };
            return core.say({
                play: play, priority: o.priority, who: o.who, text: o.text,
                cut: o.cut, interrupt: o.interrupt, tag: o.tag, gapAfter: o.gapAfter,
                onStart: function (played) { if (played === true) sounding = me; if (o.onStart) o.onStart(played); },
                onEnd: function (nat) { gone(); if (o.onEnd) o.onEnd(nat); },
                onDrop: function (why) { gone(); if (o.onDrop) o.onDrop(why); }
            });
        }
        /* resolves with `natural` when the line is over (or false if dropped) */
        function sayAsync(o) {
            return new Promise(function (resolve) {
                const userEnd = o.onEnd, userDrop = o.onDrop;
                say(Object.assign({}, o, {
                    onEnd: function (nat) { if (userEnd) userEnd(nat); resolve(nat); },
                    onDrop: function (why) { if (userDrop) userDrop(why); resolve(false); }
                }));
            });
        }
        /* One step of a cutscene. Resolves when the clip has ended, or when
           skipStep() cuts it. With no sound to wait for, it stays as long as
           the subtitle takes to read. */
        let step = null;
        function playStep(o) {
            return new Promise(function (resolve) {
                let done = false, started = false, timer = 0, heard = false;
                const readTime = function () { return Math.max(1800, String(o.subtitle || "").length * 55); };
                const finish = function () {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    if (step === me) step = null;
                    if (o.onEnd) o.onEnd();
                    resolve();
                };
                const start = function (played) {
                    if (started || done) return;
                    started = true;
                    heard = played === true;
                    if (o.onStart) o.onStart(heard);
                };
                /* no sound to wait for (no take, the voice switched off, a take
                   that would not load): the line stays as long as it takes to read */
                const hold = function () {
                    start(false);
                    clearTimeout(timer);
                    timer = setTimeout(finish, readTime());
                };
                const me = step = { skip: function () { core.stopWho(o.speaker, 80); finish(); } };
                timer = setTimeout(finish, 45000);
                say({
                    id: o.id, text: o.subtitle, who: o.speaker, fallback: "neural", priority: "story_critical",
                    opts: o.opts, gapAfter: o.gapAfter,
                    onStart: start,
                    onEnd: function () { if (heard) finish(); else hold(); },
                    onDrop: hold
                });
            });
        }
        function skipStep() { if (!step) return false; step.skip(); return true; }

        /* the lines of the coming stage, fetched and decoded before their cue */
        function preload(ids) {
            if (typeof VoiceManager === "undefined") return;
            [].concat(ids || []).forEach(function (id) { try { VoiceManager.preload(id); } catch (e) {} });
        }

        return {
            say: say, sayAsync: sayAsync, preload: preload, playStep: playStep, skipStep: skipStep,
            action: core.action, stop: core.stop, stopWho: core.stopWho, purge: core.purge, fade: core.fade,
            busy: core.busy, speaking: core.speaking, activeWho: core.activeWho, pending: core.pending,
            stats: core.stats, line: function () { return core.speaking() ? sounding : null; },
            PRIORITY: VOICE_PRIORITY, GAP: VOICE_GAP
        };
    })();
