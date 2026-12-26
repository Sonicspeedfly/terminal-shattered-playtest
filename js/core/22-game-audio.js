/* ============================================================
   TERMINAL: SHATTERED — the game's sound engine
   ------------------------------------------------------------
   Everything the prologue and the room sound like that is not a
   recording: built from oscillators, noise and filters on the spot,
   on the same Web Audio graph as the rest of the deck (01-audio.js),
   so the volume sliders and the SFX switch apply to all of it.

       sfxIn ─┬─ amb (duck: −7 dB under a voice) ─┐
              └─────────────────────────────────── lpS (muffle) → Audio SFX bus
       voiceIn ── lpV (muffle) → Audio voice bus
       tinnitus ──────────────────────────────── Audio SFX bus (inside the head:
                                                   the muffle does not reach it)

   muffle(hz) is the «through cotton wool» of waking up: both lowpasses
   start near 450 Hz and open to 18 kHz as Neikon gets to his feet.
   playVoice() is how a voice-over line is heard: a decoded buffer,
   optionally through an HRTF panner placed in the world, a long dark
   corridor's reverb and a memory's radio band; while it plays the
   ambience ducks −7 dB so every word reads. setListener() follows the
   camera, so the room's CRT whine sits on the desk.

   Part 22 of the deck's script, loaded in order by index.html.
   These are classic scripts sharing one global lexical scope —
   see docs/ARCHITECTURE.md before moving anything between files.
   ============================================================ */

    const GameAudio = (function () {
        const DUCK = 0.447;                 // −7 dB
        const OPEN_HZ = 18000;
        let ctx = null, sfxIn = null, amb = null, voiceIn = null, lpS = null, lpV = null;
        let noiseBuf = null, irBuf = null;
        let corridor = null, room = null;   // running ambience layers: { nodes, timers }
        let heartTimer = 0, heartBpm = 0, heartAt = -1;
        let ducks = 0;                      // voices playing right now
        const decoded = new Map();          // url → Promise<AudioBuffer>
        const voices = new Set();           // live voice sources, for stopAll()

        /* ---- the graph ---------------------------------------------------- */

        function ready() {
            if (typeof Audio === "undefined" || !Audio.getContext) return false;
            try { ctx = Audio.getContext(); } catch (e) { return false; }
            if (!ctx) return false;
            if (!sfxIn) {
                sfxIn = ctx.createGain();
                amb = ctx.createGain();
                voiceIn = ctx.createGain();
                lpS = ctx.createBiquadFilter(); lpS.type = "lowpass"; lpS.frequency.value = OPEN_HZ; lpS.Q.value = 0.5;
                lpV = ctx.createBiquadFilter(); lpV.type = "lowpass"; lpV.frequency.value = OPEN_HZ; lpV.Q.value = 0.5;
                amb.connect(sfxIn);
                sfxIn.connect(lpS).connect(Audio.getSfxNode());
                voiceIn.connect(lpV).connect(Audio.getVoiceNode());
            }
            return true;
        }
        /* the game starts from a click, so this is inside a gesture */
        function unlock() {
            if (typeof Audio !== "undefined" && Audio.resume) try { Audio.resume(); } catch (e) {}
            ready();
        }
        function now() { return ctx.currentTime; }
        function rnd(a, b) { return a + Math.random() * (b - a); }

        function noise() {
            if (noiseBuf) return noiseBuf;
            const n = Math.floor(ctx.sampleRate * 2);
            noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
            const d = noiseBuf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            return noiseBuf;
        }
        /* a long dark corridor: 2.6 s of decaying stereo noise, a 20 ms gap */
        function impulse() {
            if (irBuf) return irBuf;
            const len = Math.floor(ctx.sampleRate * 2.6), pre = Math.floor(ctx.sampleRate * 0.02);
            irBuf = ctx.createBuffer(2, len, ctx.sampleRate);
            for (let ch = 0; ch < 2; ch++) {
                const d = irBuf.getChannelData(ch);
                for (let i = pre; i < len; i++) {
                    const t = (i - pre) / ctx.sampleRate;
                    d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 2.3) * (0.6 + 0.4 * Math.exp(-t * 9));
                }
            }
            return irBuf;
        }

        /* one-shot building blocks; `out` defaults to the un-ducked SFX input */
        function env(g, t, peak, a, d) {
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
            g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
        }
        function tone(type, f0, f1, t, peak, a, d, out) {
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(f0, t);
            if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
            env(g, t, peak, a, d);
            o.connect(g).connect(out || sfxIn);
            o.start(t); o.stop(t + a + d + 0.05);
            return o;
        }
        function hiss(t, dur, type, f, q, peak, a, out, f1) {
            const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
            s.buffer = noise();
            s.loop = true;
            b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q;
            if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur);
            env(g, t, peak, a, Math.max(0.01, dur - a));
            s.connect(b).connect(g).connect(out || sfxIn);
            s.start(t, Math.random()); s.stop(t + dur + 0.05);
        }

        /* ---- master moves ------------------------------------------------- */

        /* «Through cotton wool»: both lowpasses to `hz` over `sec` seconds */
        function muffle(hz, sec) {
            if (!ready()) return;
            const t = now();
            [lpS, lpV].forEach(function (f) {
                f.frequency.cancelScheduledValues(t);
                f.frequency.setValueAtTime(Math.max(20, f.frequency.value), t);
                if (sec > 0) f.frequency.exponentialRampToValueAtTime(hz, t + sec);
                else f.frequency.setValueAtTime(hz, t);
            });
        }
        function duck(on) {
            if (!ready()) return;
            ducks = Math.max(0, ducks + (on ? 1 : -1));
            if (on) hush(); else breathTo(0.8);                      // nobody coughs over a line
            amb.gain.cancelScheduledValues(now());
            amb.gain.setTargetAtTime(ducks > 0 ? DUCK : 1, now(), ducks > 0 ? 0.06 : 0.25);
        }
        /* The end of the corridor: sound stops dead. restore() brings it back. */
        /* keepVoice: the world goes silent, and whoever is speaking finishes over the black */
        let voiceCut = false;
        function cut(keepVoice) {
            if (!ready()) return;
            const t = now();
            voiceCut = !keepVoice;
            (keepVoice ? [sfxIn] : [sfxIn, voiceIn]).forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); });
            stopCorridor(0);
            heart(0);
        }
        function restore(sec) {
            if (!ready()) return;
            const t = now();
            (voiceCut ? [sfxIn, voiceIn] : [sfxIn]).forEach(function (g) {
                g.gain.cancelScheduledValues(t);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(1, t + (sec || 0.4));
            });
        }

        /* ---- ambience ----------------------------------------------------- */

        /* the liminal space: a sub-bass you feel more than hear, a rumble
           under it, and now and then the structure groaning in metal */
        function startCorridor() {
            if (!ready() || corridor) return;
            const t = now(), nodes = [], out = ctx.createGain();
            out.gain.setValueAtTime(0.0001, t);
            out.gain.exponentialRampToValueAtTime(1, t + 2.5);
            out.connect(amb);
            [[36, "sine", 0.20], [54.5, "triangle", 0.06], [72.2, "sine", 0.03]].forEach(function (p) {
                const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
                o.type = p[1]; o.frequency.value = p[0];
                g.gain.value = p[2];
                lfo.frequency.value = rnd(0.05, 0.13); lg.gain.value = p[2] * 0.45;
                lfo.connect(lg).connect(g.gain);
                o.connect(g).connect(out);
                o.start(t); lfo.start(t);
                nodes.push(o, lfo);
            });
            const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), ng = ctx.createGain();
            s.buffer = noise(); s.loop = true;
            lp.type = "lowpass"; lp.frequency.value = 95;
            ng.gain.value = 0.35;
            s.connect(lp).connect(ng).connect(out);
            s.start(t);
            nodes.push(s);
            corridor = { out: out, nodes: nodes, timer: 0 };
            const groan = function () {
                if (!corridor) return;
                groanOnce(out);
                corridor.timer = setTimeout(groan, rnd(6500, 14000));
            };
            corridor.timer = setTimeout(groan, rnd(2500, 5000));
        }
        function groanOnce(out) {
            const t = now() + 0.02, dur = rnd(1.8, 3.2);
            const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
            o.type = "sawtooth";
            o.frequency.setValueAtTime(rnd(70, 110), t);
            o.frequency.linearRampToValueAtTime(rnd(48, 66), t + dur);
            bp.type = "bandpass"; bp.Q.value = 14;
            bp.frequency.setValueAtTime(rnd(280, 380), t);
            bp.frequency.exponentialRampToValueAtTime(rnd(150, 210), t + dur);
            env(g, t, 0.16, dur * 0.35, dur * 0.65);
            o.connect(bp).connect(g).connect(out);
            o.start(t); o.stop(t + dur + 0.1);
            /* a ringing beam somewhere far off */
            [rnd(390, 430), rnd(600, 640)].forEach(function (f, i) {
                tone("sine", f, f * 0.985, t + 0.3 + i * 0.12, 0.018, 0.05, dur * 0.9, out);
            });
        }
        function stopCorridor(sec) {
            if (!corridor || !ctx) return;
            const c = corridor, t = now();
            corridor = null;
            clearTimeout(c.timer);
            c.out.gain.cancelScheduledValues(t);
            c.out.gain.setValueAtTime(Math.max(0.0001, c.out.gain.value), t);
            if (sec > 0) c.out.gain.exponentialRampToValueAtTime(0.0001, t + sec);
            else c.out.gain.setValueAtTime(0, t);
            setTimeout(function () {
                c.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
                try { c.out.disconnect(); } catch (e) {}
            }, (sec || 0) * 1000 + 100);
        }

        /* The room: the transformer's mains hum and the 15.7 kHz line
           whistle of the fat CRT on the desk — placed AT the desk, so they
           grow and turn as you walk. */
        function startRoom(pos) {
            if (!ready() || room) return;
            const t = now(), nodes = [];
            const p = ctx.createPanner();
            p.panningModel = "HRTF"; p.distanceModel = "inverse";
            p.refDistance = 1.2; p.rolloffFactor = 1.3; p.maxDistance = 40;
            setPos(p, pos[0], pos[1], pos[2]);
            const out = ctx.createGain();
            out.gain.setValueAtTime(0.0001, t);
            out.gain.exponentialRampToValueAtTime(1, t + 3);
            p.connect(out).connect(amb);
            const gains = [];
            [[50, "sine", 0.05], [100, "sine", 0.03], [150, "triangle", 0.008], [15734, "sine", 0.006]].forEach(function (q) {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.type = q[1]; o.frequency.value = q[0]; g.gain.value = q[2];
                o.connect(g).connect(p);
                o.start(t);
                nodes.push(o);
                gains.push(g);
            });
            room = { out: out, nodes: nodes, gains: gains };
        }
        /* Once he is up and has looked round, the room stops announcing
           itself: the line whistle goes over 3 s (a constant 15.7 kHz for
           the whole game is a torment, not atmosphere) and the hum drops to
           a floor you notice only when it stops. */
        function settleRoom() {
            if (!room || !ctx) return;
            const t = now();
            room.gains.forEach(function (g, i) {
                g.gain.cancelScheduledValues(t);
                g.gain.setValueAtTime(g.gain.value, t);
                g.gain.linearRampToValueAtTime(i === 3 ? 0 : g.gain.value * 0.35, t + 3);
            });
        }
        function stopRoom() {
            if (!room || !ctx) return;
            const r = room, t = now();
            room = null;
            r.out.gain.cancelScheduledValues(t);
            r.out.gain.setTargetAtTime(0, t, 0.2);
            setTimeout(function () { r.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); }, 1200);
        }

        function setPos(p, x, y, z) {
            if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
            else p.setPosition(x, y, z);
        }
        /* the ears follow the camera: yaw/pitch as VoidScene uses them
           (forward = −sin yaw, sin pitch, −cos yaw) */
        function setListener(pose) {
            if (!ctx || !pose) return;
            const L = ctx.listener;
            const cp = Math.cos(pose.pitch || 0);
            const fx = -Math.sin(pose.yaw) * cp, fy = Math.sin(pose.pitch || 0), fz = -Math.cos(pose.yaw) * cp;
            try {
                if (L.positionX) {
                    const t = now();
                    L.positionX.setTargetAtTime(pose.x, t, 0.02); L.positionY.setTargetAtTime(pose.y, t, 0.02);
                    L.positionZ.setTargetAtTime(pose.z, t, 0.02);
                    L.forwardX.setTargetAtTime(fx, t, 0.02); L.forwardY.setTargetAtTime(fy, t, 0.02);
                    L.forwardZ.setTargetAtTime(fz, t, 0.02);
                    L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
                } else {
                    L.setPosition(pose.x, pose.y, pose.z);
                    L.setOrientation(fx, fy, fz, 0, 1, 0);
                }
            } catch (e) {}
        }

        /* ---- the body ----------------------------------------------------- */

        /* A weary, muffled step: a soft low thump and a little scuff, slow to
           attack, pitch and timing different every time. */
        function step(side, weight) {
            if (!ready()) return;
            const t = now() + rnd(0, 0.05), w = weight || 1, k = rnd(0.82, 1.18);
            const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
            const out = pan || sfxIn;
            if (pan) { pan.pan.value = (side || 0) * 0.08; pan.connect(sfxIn); }
            tone("sine", 64 * k, 36 * k, t, 0.26 * w, 0.028, 0.24, out);
            hiss(t, 0.16, "lowpass", 220 * k, 0.5, 0.11 * w, 0.035, out);
            hiss(t + rnd(0.08, 0.18), 0.22, "lowpass", 480 * k, 0.5, 0.022 * w, 0.09, out, 240);
        }

        /* lub-dub; bpm 0 stops it. Not ducked: it is his own body. `near`: in
           the ears, with a knock over the low end, which small speakers do not
           play at all. `onBeat` is called on every beat: the picture's part. */
        let heartVol = 1, heartOn = false, heartNear = false, heartCall = null;
        function heart(bpm, vol, near, onBeat) {
            heartVol = vol == null ? 1 : vol;
            heartNear = !!near; heartCall = onBeat || null;
            if (bpm && bpm === heartBpm && heartOn) return;          // the same pulse goes on
            heartBpm = bpm || 0;
            heartOn = false;
            clearTimeout(heartTimer);
            if (!heartBpm || !ready()) return;
            const beat = function () {
                if (!heartBpm) return;
                /* in the pause menu the context sleeps: beats asked for there
                   would all sound at once when it wakes */
                if (ctx.state === "running") {
                    heartAt = performance.now();
                    const t = now() + 0.01, gap = Math.min(0.32, 60 / heartBpm * 0.35);
                    tone("sine", 58, 40, t, 0.55 * heartVol, 0.012, 0.13);
                    tone("sine", 50, 36, t + gap, 0.38 * heartVol, 0.012, 0.16);
                    hiss(t, 0.05, "lowpass", 160, 0.7, 0.10 * heartVol, 0.006);
                    if (heartNear) {
                        tone("triangle", 172, 92, t, 0.30 * heartVol, 0.006, 0.10);
                        tone("triangle", 138, 78, t + gap, 0.19 * heartVol, 0.006, 0.12);
                        hiss(t, 0.045, "bandpass", 340, 1.1, 0.16 * heartVol, 0.004);
                    }
                    if (heartCall) try { heartCall(gap); } catch (e) {}
                }
                heartTimer = setTimeout(beat, 60000 / heartBpm);
            };
            heartOn = true;
            beat();
        }

        /* seconds since the last beat: the picture's edges move with it (NaN: no pulse) */
        function sinceBeat() { return heartOn && heartAt >= 0 ? (performance.now() - heartAt) / 1000 : NaN; }

        /* geometry giving way: cracks, a digital sweep, grit falling into nothing */
        function shatter(power) {
            if (!ready()) return;
            const t = now(), p = power || 1;
            for (let i = 0; i < 10; i++) {
                hiss(t + Math.random() * 0.35, rnd(0.015, 0.05), "highpass", rnd(2500, 6000), 0.8, rnd(0.06, 0.16) * p, 0.002);
            }
            tone("square", rnd(1600, 2200), 70, t + 0.05, 0.045 * p, 0.01, 0.38);
            tone("sine", 70, 32, t, 0.30 * p, 0.01, 0.5);
            for (let i = 0; i < 18; i++) {
                const at = t + 0.2 + Math.pow(Math.random(), 1.5) * 1.6;
                hiss(at, rnd(0.01, 0.025), "bandpass", rnd(3500, 8000), 3, rnd(0.015, 0.05) * p * (1 - (at - t) / 2.2), 0.002);
            }
        }
        /* a section compiling out of the dark: a quiet run of data blips */
        function compile() {
            if (!ready()) return;
            const t = now();
            for (let i = 0; i < 6; i++) tone("sine", rnd(900, 1500), rnd(1800, 2600), t + i * 0.055, 0.012, 0.004, 0.04, amb);
        }
        /* a memory hits: a rising rush and a sub boom */
        function memoryFlash() {
            if (!ready()) return;
            const t = now();
            hiss(t, 0.32, "bandpass", 300, 1.2, 0.22, 0.2, sfxIn, 4200);
            tone("sine", 64, 30, t + 0.18, 0.5, 0.01, 0.7);
        }
        /* a piece of the core's memory opens (05f-depth.js), by difficulty:
             easy     a music box that runs down before the tune ends
             medium   tape, and the words on it cut out by a tone
             hard     something very large underneath, and one bell */
        function record(depth) {
            if (!ready()) return;
            const t = now() + 0.03;
            if (depth === "easy") {
                [784, 988, 1175, 988, 880, 1047, 784].forEach(function (f, i) {
                    const at = t + i * 0.23 + i * i * 0.017;
                    tone("sine", f, f, at, 0.040, 0.004, 0.75);
                    tone("sine", f * 2.98, f * 2.98, at, 0.010, 0.002, 0.16);
                });
            } else if (depth === "medium") {
                hiss(t, 2.1, "bandpass", 1700, 0.7, 0.045, 0.12);
                [[0.32, 0.20], [0.86, 0.46], [1.62, 0.12]].forEach(function (b) { tone("sine", 1000, 1000, t + b[0], 0.018, 0.004, b[1]); });
                hiss(t + 2.0, 0.07, "highpass", 2600, 1, 0.06, 0.004);
            } else {
                tone("sine", 41, 55, t, 0.34, 1.1, 1.7);
                tone("triangle", 82, 82, t + 0.3, 0.05, 1.0, 1.5);
                [523, 1249, 1881].forEach(function (f, i) { tone("sine", f, f * 0.997, t + 1.05, 0.034 / (1 + i), 0.003, 2.4 - i * 0.6); });
            }
        }
        /* CYCLE 42: the sign of a line that has no recording. The tube takes a
           breath of current and says two notes very quietly: hers go up and hang
           in the glass, his are one low knock on the set. Never over a voice:
           the queue holds its turn (24-voice-queue.js) */
        function glyph(who) {
            if (!ready()) return;
            const t = now() + 0.02;
            hiss(t, 0.16, "bandpass", 5200, 5, 0.012, 0.03, undefined, 7400);
            if (who === "op") {
                tone("triangle", 196, 174.6, t + 0.05, 0.030, 0.006, 0.34);
                tone("sine", 98, 87.3, t + 0.05, 0.040, 0.008, 0.42);
                return;
            }
            [[659.3, 0.06, 0.026], [987.8, 0.19, 0.020]].forEach(function (n) {
                tone("sine", n[0] * 0.994, n[0], t + n[1], n[2], 0.02, 0.9);
                tone("sine", n[0] * 2.01, n[0] * 2.006, t + n[1], n[2] * 0.22, 0.008, 0.4);
            });
            tone("sawtooth", 15734 / 16, 15734 / 16, t, 0.0025, 0.05, 0.5);
        }
        /* the coil round an old tube being cleared: the hum swells, shudders and
           rings away (the access key on the card of CYCLE 42) */
        function degauss() {
            if (!ready()) return;
            const t = now() + 0.02;
            tone("sine", 100, 100, t, 0.34, 0.02, 0.85);
            tone("sawtooth", 100, 98, t, 0.055, 0.015, 0.6);
            tone("triangle", 200, 196, t + 0.02, 0.07, 0.02, 0.5);
            for (let i = 0; i < 9; i++) tone("square", 50, 50, t + 0.10 + i * 0.075, 0.05 * Math.pow(0.72, i), 0.006, 0.05);
            hiss(t, 0.05, "lowpass", 900, 0.9, 0.24, 0.002);
            hiss(t + 0.04, 0.9, "bandpass", 3100, 2.4, 0.020, 0.10, undefined, 900);
            tone("sine", 7800, 3900, t + 0.42, 0.006, 0.05, 0.9);
        }
        /* a second of the corridor as it was: a warm fifth, and somebody's room
           behind it. Quiet — it should be noticed after it has gone. n: 0…2 */
        function warmth(n) {
            if (!ready()) return;
            const t = now(), root = [196, 174.6, 220][n % 3];
            [1, 1.5, 2].forEach(function (k, i) { tone("sine", root * k, root * k, t + i * 0.05, 0.030 / (1 + i * 0.6), 0.35, 1.2); });
            hiss(t, 1.3, "lowpass", 520, 0.6, 0.035, 0.4);
        }
        /* a name coming apart in front of him: a dry, quiet digital crackle —
           a few clipped bits, a stutter, and it is over in `sec` */
        function crackle(sec) {
            if (!ready()) return;
            const t = now();
            const len = sec || 0.55;
            for (let i = 0; i < 16; i++) {
                const at = t + Math.pow(Math.random(), 0.8) * len;
                hiss(at, rnd(0.006, 0.018), "highpass", rnd(3200, 7600), 1.4, rnd(0.018, 0.045), 0.001);
                if (i % 4 === 0) tone("square", rnd(500, 1900), rnd(180, 700), at, 0.009, 0.001, rnd(0.02, 0.05));
            }
            tone("sine", 210, 96, t + len * 0.76, 0.03, 0.01, 0.35);
        }
        /* the core answers, softly: three notes that come up out of nothing, one
           over the other, and stay in the room for a while */
        function reply() {
            if (!ready()) return;
            const t = now() + 0.02;
            [[392.0, 0, 0.050], [587.3, 0.16, 0.040], [784.0, 0.38, 0.026]].forEach(function (n) {
                tone("sine", n[0], n[0], t + n[1], n[2], 0.14, 2.3);
                tone("sine", n[0] * 2.003, n[0] * 2.003, t + n[1], n[2] * 0.16, 0.10, 1.1);
            });
        }
        /* a ballpoint on paper over a table: short strokes, a lift between the
           frame and the bars. sec: as long as VoidScene.pane draws */
        function pen(sec) {
            if (!ready()) return;
            const t = now() + 0.02, len = sec || 5;
            for (let at = 0; at < len; ) {
                const u = at / len, d = rnd(0.07, 0.26);
                if (u > 0.43 && u < 0.56) { at = len * 0.565; continue; }
                hiss(t + at, d, "bandpass", rnd(2300, 4300), 1.1, rnd(0.030, 0.062), 0.012, undefined, rnd(1800, 3600));
                hiss(t + at, 0.012, "lowpass", 420, 1, 0.05, 0.001);         // the tip touching the board
                at += d + rnd(0.03, 0.15);
            }
            hiss(t + len + 0.35, 0.03, "lowpass", 700, 1, 0.09, 0.001);      // he puts it down
        }
        /* wood and steel giving way under a step: the floor's first warning */
        function creak() {
            if (!ready()) return;
            const t = now();
            tone("sawtooth", 92, 61, t, 0.05, 0.08, 0.55);
            tone("triangle", 148, 83, t + 0.12, 0.06, 0.05, 0.5);
            for (let i = 0; i < 6; i++) hiss(t + 0.1 + Math.random() * 0.6, rnd(0.01, 0.03), "bandpass", rnd(900, 2600), 3, rnd(0.03, 0.08), 0.002);
        }
        /* the floor under him goes: a falling roar, then cut() */
        function fall() {
            if (!ready()) return;
            const t = now();
            shatter(1.6);
            hiss(t, 0.6, "lowpass", 900, 0.8, 0.45, 0.08, sfxIn, 180);
            tone("sawtooth", 120, 30, t, 0.12, 0.05, 0.55);
        }

        /* The ground. A body landing on concrete: a low blow, the slap of the
           cloth, the breath knocked out, a few pieces of the floor coming
           down after him, and the ringing. Past sfxIn, which cut() has just
           shut: this is what is left when everything else stops. */
        function impact() {
            if (!ready()) return;
            const t = now() + 0.01, out = Audio.getSfxNode();
            tone("sine", 104, 27, t, 0.62, 0.003, 0.50, out);
            tone("triangle", 190, 58, t, 0.20, 0.002, 0.11, out);
            hiss(t, 0.16, "lowpass", 1300, 0.7, 0.42, 0.002, out, 260);
            hiss(t + 0.05, 0.32, "bandpass", 620, 1.2, 0.09, 0.03, out, 300);
            [0.24, 0.37, 0.46, 0.71].forEach(function (d, i) {
                hiss(t + d + rnd(0, 0.04), rnd(0.03, 0.07), "bandpass", rnd(700, 2100), 2.2, 0.10 - i * 0.02, 0.002, out);
            });
            tinnitus(5.5);
        }

        /* Waking up on the floor. The gasp is a formant sweep over breath
           noise; the rustle is cloth; the palm is a hand finding the floor. */
        function gasp() {
            if (!ready()) return;
            const t = now();
            hiss(t, 0.5, "bandpass", 900, 1.6, 0.30, 0.32, sfxIn, 2300);
            hiss(t, 0.45, "highpass", 3200, 0.7, 0.10, 0.3);
        }
        function rustle(sec) {
            if (!ready()) return;
            const t = now(), d = sec || 0.8, n = Math.round(d * 22);
            for (let i = 0; i < n; i++) {
                hiss(t + i * d / n + Math.random() * 0.03, rnd(0.03, 0.08), "bandpass", rnd(1800, 4200), 0.9, rnd(0.02, 0.06), 0.01);
            }
        }
        function palm() {
            if (!ready()) return;
            const t = now();
            tone("sine", 130, 60, t, 0.28, 0.004, 0.09);
            hiss(t, 0.04, "highpass", 1500, 0.7, 0.12, 0.002);
        }
        /* the ringing in the ears, sliding down and away; past the muffle */
        function tinnitus(sec) {
            if (!ready()) return;
            const t = now(), d = sec || 6;
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = "sine";
            o.frequency.setValueAtTime(7400, t);
            o.frequency.exponentialRampToValueAtTime(3400, t + d);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.028, t + 0.4);
            g.gain.exponentialRampToValueAtTime(0.0001, t + d);
            o.connect(g).connect(Audio.getSfxNode());
            o.start(t); o.stop(t + d + 0.05);
        }

        /* ---- the room answering the code --------------------------------- */

        /* A lamp told to start with its power line cut: the ballast catches,
           buzzes for 0.6 s and dies (svc start lamp1 before lamp.cfg). */
        function buzz() {
            if (!ready()) return;
            const t = now();
            const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
            o.type = "sawtooth"; o.frequency.value = 100;
            bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 1.2;
            g.gain.setValueAtTime(0.0001, t);
            for (let i = 0; i < 9; i++) {                       // stutters, not a tone
                const a = t + i * 0.065;
                g.gain.setValueAtTime(Math.random() < 0.75 ? rnd(0.05, 0.11) : 0.0001, a);
            }
            g.gain.setValueAtTime(0.0001, t + 0.6);
            o.connect(bp).connect(g).connect(sfxIn);
            o.start(t); o.stop(t + 0.65);
            hiss(t + 0.58, 0.05, "highpass", 2400, 0.8, 0.08, 0.002);   // the pop when it gives up
        }
        /* a relay arcing: one short, hard crackle */
        function arc() {
            if (!ready()) return;
            const t = now();
            tone("sawtooth", 118, 96, t, 0.07, 0.003, 0.09);
            for (let i = 0; i < 4; i++) hiss(t + i * 0.018, 0.012, "highpass", rnd(2500, 5500), 1.2, rnd(0.05, 0.11), 0.001);
        }
        /* the breaker throwing the lamp back into the dark */
        function breaker() {
            if (!ready()) return;
            const t = now();
            tone("sine", 66, 24, t, 0.75, 0.004, 0.8);
            tone("square", 130, 48, t, 0.07, 0.002, 0.18);
            hiss(t, 0.22, "lowpass", 520, 0.7, 0.35, 0.002);
        }
        /* ---- the exhaust running backwards (05g-run.js) ----
           One drone for all three fans while they blow the smoke in: a motor
           under load, the air it pushes, and the chop of the blades. level 0
           stops it; it grows with the smoke. `race`: past their limit. */
        let ex = null;
        function exhaust(level, race) {
            if (!(level > 0)) {
                if (!ex || !ctx) return;
                const old = ex, t = now();
                ex = null;
                old.out.gain.cancelScheduledValues(t);
                old.out.gain.setTargetAtTime(0, t, 0.35);
                old.all.forEach(function (n) { try { n.stop(t + 2); } catch (e) {} });
                return;
            }
            if (!ready()) return;
            const t = now();
            if (!ex) {
                const out = ctx.createGain(), chop = ctx.createGain(), lp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter();
                const a = ctx.createOscillator(), b = ctx.createOscillator(), blade = ctx.createOscillator(), depth = ctx.createGain();
                const air = ctx.createBufferSource(), airG = ctx.createGain(), motorG = ctx.createGain();
                out.gain.value = 0.0001;
                a.type = "triangle"; a.frequency.value = 30; b.type = "sawtooth"; b.frequency.value = 61;
                lp.type = "lowpass"; lp.frequency.value = 230; motorG.gain.value = 0.85;
                air.buffer = noise(); air.loop = true; bp.type = "bandpass"; bp.frequency.value = 380; bp.Q.value = 0.7; airG.gain.value = 0.55;
                blade.type = "sine"; blade.frequency.value = 6; depth.gain.value = 0.30; chop.gain.value = 0.70;
                a.connect(lp); b.connect(lp); lp.connect(motorG).connect(chop);
                air.connect(bp).connect(airG).connect(chop);
                blade.connect(depth).connect(chop.gain);
                chop.connect(out).connect(amb);
                ex = { out: out, a: a, b: b, blade: blade, bp: bp, all: [a, b, blade, air] };
                ex.all.forEach(function (n) { n.start(t); });
            }
            const k = Math.min(1.6, level), sp = race ? 2.6 : 1, slow = race ? 0.55 : 0.8;
            ex.out.gain.setTargetAtTime(0.035 + 0.075 * k, t, 0.6);
            ex.a.frequency.setTargetAtTime((42 + 9 * k) * sp, t, slow);
            ex.b.frequency.setTargetAtTime((85 + 18 * k) * sp, t, slow);
            ex.blade.frequency.setTargetAtTime((8 + 5 * k) * sp, t, slow);
            ex.bp.frequency.setTargetAtTime((360 + 260 * k) * (race ? 1.9 : 1), t, slow);
        }
        /* ---- the chest: smoke on Bare Core (06-demo.js, THE AIR) ----
           Recorded, not built: a cough made of noise is no cough. The clips are
           one script, made by tools/pack-air.js and loaded the first time Bare
           Core has smoke in the hall; it works from disk too.
             cough(1..3)    a dry one, a fit, choking → { sec, hits } or null
             breathe(0..1)  through cloth, quicker and harder with the smoke
             dread(0..1)    strings held under it: they open, climb a little and
                            a second, thin layer comes in on top
             lowAir(n)      the monitor's own warning: n short dull tones
             hush()         a line begins: the cough breaks off, the breath waits */
        const AIR_SRC = "assets/audio/sfx/air.js";
        let airLoad = null, airClips = null, lastCough = "", coughing = null, breath = null, bed = null;
        function chest() {
            if (airLoad) return airLoad;
            airLoad = new Promise(function (res, rej) {
                if (window.__airPack) { res(); return; }
                const el = document.createElement("script");
                el.src = AIR_SRC; el.async = true; el.onload = res; el.onerror = rej;
                document.head.appendChild(el);
            }).then(function () {
                if (!ready()) throw new Error("no audio");
                const pack = window.__airPack, out = {};
                return Promise.all(Object.keys(pack).map(function (k) {
                    const bin = atob(pack[k].mp3), b = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
                    return new Promise(function (ok, no) { ctx.decodeAudioData(b.buffer, ok, no); }).then(function (buf) {
                        out[k] = { buf: pack[k].hits ? buf : seam(buf, k === "breath" ? 0.12 : 1.2), hits: pack[k].hits || null };
                    });
                })).then(function () { airClips = out; window.__airPack = null; });
            });
            airLoad.catch(function () { airLoad = null; });          // the next smoke asks again
            return airLoad;
        }
        /* a loop without a join: its end is laid over its beginning */
        function seam(buf, sec) {
            const cutHead = Math.round(buf.sampleRate * 0.06), src = buf.getChannelData(0), f = Math.round(buf.sampleRate * sec);
            const n = src.length - cutHead * 2 - f, out = ctx.createBuffer(1, n, buf.sampleRate), d = out.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = src[cutHead + i];
            for (let i = 0; i < f; i++) {
                const k = i / f;
                d[i] = src[cutHead + i] * Math.sin(k * Math.PI / 2) + src[cutHead + n + i] * Math.cos(k * Math.PI / 2);
            }
            return out;
        }
        function cough(depth, vol) {
            if (!ready() || !airClips || ctx.state !== "running") return null;
            const n = Math.max(1, Math.min(3, Math.round(depth || 1)));
            const all = Object.keys(airClips).filter(function (k) { return k.indexOf("cough" + n) === 0; });
            const fresh = all.filter(function (k) { return k !== lastCough; }), k = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
            if (!k) return null;
            hush(0.05);
            lastCough = k;
            const c = airClips[k], t = now() + 0.02, src = ctx.createBufferSource(), g = ctx.createGain(), rate = rnd(0.95, 1.03);
            src.buffer = c.buf; src.playbackRate.value = rate;
            g.gain.value = (vol == null ? 1 : vol) * [0, 0.56, 0.72, 0.86][n];
            src.connect(g).connect(sfxIn);
            src.start(t);
            const mine = coughing = { src: src, g: g };
            const sec = c.buf.duration / rate;
            src.onended = function () { if (coughing === mine) { coughing = null; breathTo(0.5); } };
            breathTo(0.08);                                           // he cannot do both at once
            return { sec: sec, hits: c.hits.map(function (h) { return h / rate; }), depth: n };
        }
        function hush(sec) {
            if (!ctx) return;
            const c = coughing, t = now();
            coughing = null;
            if (c) {
                c.g.gain.cancelScheduledValues(t);
                c.g.gain.setTargetAtTime(0, t, (sec || 0.16) / 3);
                try { c.src.stop(t + (sec || 0.16) * 2); } catch (e) {}
            }
            breathTo(0.12);
        }
        /* what the breath may have right now: nothing under a cough or a line */
        function breathTo(sec) {
            if (!breath) return;
            breath.g.gain.setTargetAtTime(coughing || ducks > 0 ? 0 : 0.07 + 0.37 * breath.level, now(), sec);
        }
        function breathe(level) {
            if (!(level > 0)) {
                if (!breath || !ctx) return;
                const old = breath, t = now();
                breath = null;
                old.g.gain.cancelScheduledValues(t);
                old.g.gain.setTargetAtTime(0, t, 0.5);
                try { old.src.stop(t + 3); } catch (e) {}
                return;
            }
            if (!ready() || !airClips || !airClips.breath) return;
            if (!breath) {
                const src = ctx.createBufferSource(), g = ctx.createGain();
                src.buffer = airClips.breath.buf; src.loop = true; g.gain.value = 0.0001;
                src.connect(g).connect(sfxIn);
                src.start(now());
                breath = { src: src, g: g, level: 0 };
            }
            breath.level = Math.min(1, level);
            breath.src.playbackRate.setTargetAtTime(0.88 + 0.24 * breath.level, now(), 1.5);
            breathTo(0.8);
        }
        function dread(level) {
            if (!(level > 0)) {
                if (!bed || !ctx) return;
                const old = bed, t = now();
                bed = null;
                old.out.gain.cancelScheduledValues(t);
                old.out.gain.setTargetAtTime(0, t, 0.6);
                old.all.forEach(function (n) { try { n.stop(t + 4); } catch (e) {} });
                return;
            }
            if (!ready() || !airClips || !airClips.strings) return;
            const t = now(), k = Math.min(1, level);
            if (!bed) {
                const out = ctx.createGain(), lp = ctx.createBiquadFilter(), a = ctx.createBufferSource(), b = ctx.createBufferSource(), ga = ctx.createGain(), gb = ctx.createGain();
                out.gain.value = 0.0001; gb.gain.value = 0; lp.type = "lowpass"; lp.Q.value = 0.8; lp.frequency.value = 800;
                a.buffer = airClips.strings.buf; a.loop = true; b.buffer = airClips.strain.buf; b.loop = true;
                a.playbackRate.value = 0.80;
                a.connect(lp).connect(ga).connect(out); b.connect(gb).connect(out); out.connect(amb);
                a.start(t); b.start(t, 3);
                bed = { out: out, lp: lp, a: a, b: b, gb: gb, all: [a, b] };
                bed.out.gain.setTargetAtTime(0.21 + 0.24 * k, t, 1.6);
            } else bed.out.gain.setTargetAtTime(0.21 + 0.24 * k, t, 1.0);
            bed.lp.frequency.setTargetAtTime(1000 * Math.pow(5, k), t, 1.2);
            bed.a.playbackRate.setTargetAtTime(0.80 + 0.20 * k, t, 2.5);          // nearly four semitones from first to last
            bed.gb.gain.setTargetAtTime(Math.max(0, k - 0.30) * 1.0, t, 1.5);
        }
        function lowAir(n) {
            if (!ready()) return;
            const t = now() + 0.02;
            for (let i = 0; i < (n || 1); i++) {
                tone("square", 610, 604, t + i * 0.30, 0.040, 0.006, 0.15, amb);
                tone("triangle", 1220, 1208, t + i * 0.30, 0.030, 0.006, 0.12, amb);
            }
        }
        /* one fan taking its command: a relay, then the wheel. dir 1 the right
           way (it runs up clean), -1 backwards (it labours) */
        function fanTurn(dir, hard) {
            if (!ready()) return;
            const t = now();
            hiss(t, 0.03, "highpass", 2600, 0.8, 0.16, 0.002);
            tone("square", 150, 70, t, 0.05, 0.002, 0.07);
            if (dir > 0) {
                tone("triangle", 46, 128, t + 0.04, 0.075, 0.5, 1.5, amb);
                hiss(t + 0.1, 1.7, "bandpass", 500, 0.6, 0.075, 0.6, amb, 1500);
            } else {
                tone("sawtooth", hard ? 74 : 62, hard ? 128 : 34, t + 0.05, hard ? 0.050 : 0.034, 0.15, 0.9, amb);
                hiss(t + 0.05, 1.1, "lowpass", 420, 0.7, hard ? 0.20 : 0.12, 0.25, amb, 190);
            }
        }
        /* The fog fix: extract fans spinning up in the walls, then the air moving. */
        function fans() {
            if (!ready()) return;
            const t = now();
            [0, 0.35, 0.7].forEach(function (d, i) {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.type = "triangle";
                o.frequency.setValueAtTime(18 + i * 3, t + d);
                o.frequency.exponentialRampToValueAtTime(96 + i * 11, t + d + 2.4);
                g.gain.setValueAtTime(0.0001, t + d);
                g.gain.exponentialRampToValueAtTime(0.05, t + d + 1.6);
                g.gain.exponentialRampToValueAtTime(0.0001, t + d + 5.2);
                o.connect(g).connect(amb);
                o.start(t + d); o.stop(t + d + 5.3);
            });
            hiss(t + 0.6, 5.0, "bandpass", 500, 0.6, 0.07, 1.8, amb, 1400);
        }
        /* The partition coming down: hydraulics hiss, then the floor takes it. */
        function thud() {
            if (!ready()) return;
            const t = now();
            hiss(t, 1.3, "bandpass", 1800, 1.4, 0.10, 0.15, sfxIn, 500);
            tone("sine", 58, 26, t + 1.25, 0.55, 0.008, 0.9);
            tone("square", 140, 60, t + 1.25, 0.05, 0.004, 0.25);
            hiss(t + 1.25, 0.35, "lowpass", 700, 0.7, 0.20, 0.004);
        }
        /* The airlock hitting its stop behind the partition: far off, more in
           the chest than in the ear. k: how hard */
        function bang(k) {
            if (!ready()) return;
            const t = now();
            k = k || 1;
            tone("sine", 64, 30, t, 0.34 * k, 0.005, 0.9);
            tone("square", 170, 84, t, 0.028 * k, 0.003, 0.22);
            hiss(t, 0.4, "lowpass", 620, 0.8, 0.20 * k, 0.004);
            [410, 633].forEach(function (f, i) { tone("sine", f, f * 0.985, t + 0.03, 0.012 * k, 0.01, 1.4 + i * 0.3); });
        }
        /* The walls moving when void.conf changes the room: steel under load. */
        function groan() {
            if (!ready()) return;
            groanOnce(sfxIn);
            tone("sine", 41, 33, now() + 0.1, 0.22, 0.3, 1.6);
        }
        /* The airlock slamming shut behind him on the bridge. */
        function slam() {
            if (!ready()) return;
            const t = now();
            tone("sine", 72, 28, t, 0.7, 0.004, 1.1);
            tone("square", 210, 90, t, 0.06, 0.002, 0.3);
            hiss(t, 0.5, "lowpass", 1600, 0.7, 0.35, 0.003);
            [880, 1310].forEach(function (f, i) { tone("sine", f, f * 0.99, t + 0.05, 0.02, 0.01, 2.2 + i * 0.4); });
        }
        /* The bridge tiles fracturing under him. */
        function crack(power) {
            if (!ready()) return;
            const t = now(), p = power || 1;
            for (let i = 0; i < 7; i++) {
                hiss(t + i * rnd(0.03, 0.09), rnd(0.02, 0.05), "highpass", rnd(1200, 3200), 0.7, rnd(0.08, 0.18) * p, 0.002);
            }
            tone("sine", 95, 40, t, 0.28 * p, 0.005, 0.5);
        }
        /* Wind in the void below: a long rising roar until windStop(). */
        let wind = null;
        /* rise: seconds to full strength (a short drop has no time for more) */
        function windStart(rise) {
            if (!ready() || wind) return;
            const t = now();
            const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
            s.buffer = noise(); s.loop = true;
            b.type = "bandpass"; b.Q.value = 0.8;
            b.frequency.setValueAtTime(300, t);
            b.frequency.exponentialRampToValueAtTime(1500, t + (rise ? rise * 1.7 : 3.5));
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.32, t + (rise || 1.2));
            s.connect(b).connect(g).connect(Audio.getSfxNode());   // past the duck: it is the whole world now
            s.start(t);
            wind = { s: s, g: g };
        }
        function windStop(sec) {
            if (!wind) return;
            const w = wind, t = now(), d = sec == null ? 1.5 : sec;
            wind = null;
            w.g.gain.cancelScheduledValues(t);
            w.g.gain.setValueAtTime(Math.max(0.0001, w.g.gain.value), t);
            w.g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, d));
            try { w.s.stop(t + d + 0.05); } catch (e) {}
        }

        /* ---- the credits' theme, when assets/audio/credits_theme.mp3 is not there ----
           A slow minor progression (Am – F – C – Em) on detuned pads under a
           lowpass, with a sparse bell answering each chord. Runs until
           stopTheme(); costs a handful of oscillators per chord. */
        let theme = null;
        const THEME_CHORDS = [[220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [130.8, 196.0, 261.6], [164.8, 196.0, 246.9]];
        const THEME_BAR = 5.6;
        function startTheme() {
            if (!ready() || theme) return;
            const out = ctx.createGain(), lp = ctx.createBiquadFilter();
            lp.type = "lowpass"; lp.frequency.value = 1600; lp.Q.value = 0.4;
            out.gain.setValueAtTime(0.0001, now());
            out.gain.exponentialRampToValueAtTime(0.9, now() + 3);
            lp.connect(out).connect(Audio.getSfxNode());
            theme = { out: out, lp: lp, n: 0, timer: 0 };
            const bar = function () {
                if (!theme) return;
                const t = now() + 0.05, ch = THEME_CHORDS[theme.n++ % THEME_CHORDS.length];
                ch.forEach(function (f, i) {
                    [-4, 4].forEach(function (cents) {
                        const o = ctx.createOscillator(), g = ctx.createGain();
                        o.type = i === 0 ? "triangle" : "sine";
                        o.frequency.value = f * Math.pow(2, cents / 1200) * (i === 0 ? 0.5 : 1);
                        g.gain.setValueAtTime(0.0001, t);
                        g.gain.exponentialRampToValueAtTime(0.028, t + 1.6);
                        g.gain.setValueAtTime(0.028, t + THEME_BAR - 1.2);
                        g.gain.exponentialRampToValueAtTime(0.0001, t + THEME_BAR + 0.8);
                        o.connect(g).connect(lp);
                        o.start(t); o.stop(t + THEME_BAR + 0.9);
                    });
                });
                /* the bell: the chord's top note an octave up, twice */
                [1.4, 3.6].forEach(function (d, k) {
                    tone("sine", ch[2] * 2, ch[2] * 2, t + d, 0.02 - k * 0.006, 0.01, 2.4, lp);
                });
                theme.timer = setTimeout(bar, THEME_BAR * 1000);
            };
            bar();
        }
        function stopTheme(sec) {
            if (!theme) return;
            const th = theme, t = now(), d = sec == null ? 2.5 : sec;
            theme = null;
            clearTimeout(th.timer);
            th.out.gain.cancelScheduledValues(t);
            th.out.gain.setValueAtTime(Math.max(0.0001, th.out.gain.value), t);
            th.out.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, d));
            setTimeout(function () { try { th.out.disconnect(); } catch (e) {} }, (d + 1) * 1000);
        }

        /* ---- voices ------------------------------------------------------- */

        function load(url) {
            if (decoded.has(url)) return decoded.get(url);
            const p = fetch(url).then(function (r) {
                if (!r.ok) throw new Error("HTTP " + r.status);
                return r.arrayBuffer();
            }).then(function (b) {
                return new Promise(function (res, rej) { ctx.decodeAudioData(b, res, rej); });
            });
            decoded.set(url, p);
            p.catch(function () { decoded.delete(url); });
            return p;
        }

        /* ---- one line = one handle ---------------------------------------
           voiceHandle(url, opts) starts a take and returns at once:
             started  Promise — resolves when sound is actually coming out
             ended    Promise<boolean> — true when the take played to its
                      end, false when it was stopped, failed or timed out
             stop(ms) fade out over ms (0 = cut) and settle `ended` false
           24-voice-queue.js owns the only one that may be live at a time;
           nothing in the game calls this directly except through it.

           opts: pos [x,y,z] (world, HRTF) · reverb 0..1 · radio (memory band)
                 · far 0..1 (down a long corridor: soft band, two echoes)
                 · loud (pressed and lifted ~3 dB over the room: a
                 raised voice) · loss 0..1 (the link is going: from the middle
                 of the line the band narrows and the words start dropping out)
                 · gain · lead (seconds of silence at the head of
                 the file, from the manifest — the element path cannot look).

           Leading silence: ElevenLabs takes open with 60–160 ms of nothing
           and the mp3 decoder adds its own padding, so a line triggered on
           a cue started late. The Web Audio path finds the first audible
           sample in the decoded buffer (leadOf) and starts there; the
           element path seeks to the manifest's `lead`.

           A take plays to its own 'ended', whatever its length. Only a
           stream that makes no progress for 5 s is given up, so the queue
           can never freeze. */
        const LEAD_FLOOR = 0.0035;          // |sample| above this counts as speech (≈ −49 dBFS)
        const LEAD_KEEP = 0.015;            // start this much before the first sound, not on it
        const leads = new Map();            // url → seconds of silence at the head
        function leadOf(url, buf) {
            if (leads.has(url)) return leads.get(url);
            let first = buf.length;
            for (let c = 0; c < buf.numberOfChannels; c++) {
                const d = buf.getChannelData(c);
                const lim = Math.min(d.length, Math.floor(buf.sampleRate * 1.5));   // never skip more than 1.5 s
                for (let k = 0; k < lim && k < first; k++) {
                    if (d[k] > LEAD_FLOOR || d[k] < -LEAD_FLOOR) { first = k; break; }
                }
            }
            const s = first >= buf.length ? 0 : Math.max(0, first / buf.sampleRate - LEAD_KEEP);
            leads.set(url, s);
            return s;
        }

        /* A plain <audio> element, played as is. For a page opened from disk
           (file://): fetch() cannot read files there, and an element routed
           into Web Audio from a file:// page plays silence (its origin is
           opaque), so the element sings straight out at the voice volume
           from the settings. Ducking still works — the beds are ours. */
        const DISK = typeof location !== "undefined" && location.protocol === "file:";
        const preEls = new Map();           // url → a preloaded <audio> (preloadVoice)

        function makeHandle() {
            let startRes, endRes;
            const h = {
                started: new Promise(function (r) { startRes = r; }),
                ended: null, live: true, stopper: null,
                stop: function (ms) { if (h.stopper) h.stopper(ms || 0); else h.settle(false); }
            };
            h.ended = new Promise(function (r) { endRes = r; });
            h.begin = function () { startRes(true); };
            h.settle = function (natural) {
                if (!h.live) return;
                h.live = false;
                startRes(false);
                endRes(!!natural);
            };
            return h;
        }
        /* `position()` is how far the sound has got; null means "paused on
           purpose by nobody we know" and counts as not moving. The line is
           given up only after 5 s without any progress — never for being
           long. */
        const STALL_MS = 5000;
        function watchStall(h, position) {
            let last = null, since = Date.now();
            const id = setInterval(function () {
                if (Audio.isHeld && Audio.isHeld()) { since = Date.now(); return; }     // the pause menu, not a stall
                const p = position();
                if (p !== null && p !== last) { last = p; since = Date.now(); return; }
                if (Date.now() - since > STALL_MS) {
                    console.warn("[VO] stalled for " + STALL_MS + " ms — moving on");
                    h.stop(0);
                }
            }, 500);
            h.ended.then(function () { clearInterval(id); });
        }

        const liveEls = new Set();        // <audio> elements speaking now (opened from disk)
        /* the pause menu: the context stops through Audio.hold(); the elements by hand */
        function hold(on) {
            liveEls.forEach(function (el) {
                try { if (on) el.pause(); else { const p = el.play(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
            });
        }
        function elementHandle(url, opts) {
            const h = makeHandle();
            let el = preEls.get(url);
            preEls.delete(url);
            try { if (!el) el = new window.Audio(url); } catch (e) { h.settle(false); return h; }
            const vol = (typeof voiceVolume01 === "function") ? voiceVolume01() : 1;
            const level = Math.max(0, Math.min(1, vol * (opts.gain || 1) * (opts.far ? 0.72 : 1) * (opts.loud ? 1.35 : 1)));     // no filters here: only further off, or nearer
            el.volume = level;
            el.preload = "auto";
            const stub = { stop: function () { h.stop(0); } };
            voices.add(stub);
            liveEls.add(el);
            duck(true);
            h.ended.then(function () { voices.delete(stub); liveEls.delete(el); duck(false); });
            let fadeTimer = 0;
            h.stopper = function (ms) {
                if (!h.live) return;
                if (ms > 0 && !el.paused) {
                    const t0 = Date.now(), v0 = el.volume;
                    clearInterval(fadeTimer);
                    fadeTimer = setInterval(function () {
                        const k = Math.min(1, (Date.now() - t0) / ms);
                        el.volume = Math.max(0, v0 * (1 - k));
                        if (k >= 1) { clearInterval(fadeTimer); try { el.pause(); } catch (e) {} h.settle(false); }
                    }, 16);
                } else { try { el.pause(); } catch (e) {} h.settle(false); }
            };
            el.addEventListener("ended", function () { h.settle(true); });
            el.addEventListener("error", function () { console.warn("[VO] <audio> failed: " + url); h.settle(false); });
            el.addEventListener("playing", function () { h.begin(); }, { once: true });
            const go = function () {
                if (!h.live) return;
                if (opts.lead > 0) { try { el.currentTime = opts.lead; } catch (e) {} }
                const p = el.play();
                if (p && p.catch) p.catch(function (e) {
                    console.warn("[VO] <audio> blocked: " + url + " — " + (e && e.message));
                    h.settle(false);
                });
            };
            /* covers loading too: no metadata, no progress */
            watchStall(h, function () { return el.currentTime; });
            if (el.readyState >= 1) go(); else el.addEventListener("loadedmetadata", go, { once: true });
            return h;
        }

        function bufferHandle(url, opts) {
            const h = makeHandle();
            if (!ready()) { h.settle(false); return h; }
            let inner = null;                 // the elementHandle fallback, when it is the one playing
            h.stopper = function (ms) { if (inner) inner.stop(ms); else h.settle(false); };
            load(url).then(function (buf) {
                if (!h.live) return;          // stopped while it was loading: never starts
                const t = now() + 0.02;
                const lead = leadOf(url, buf);
                let head = ctx.createGain();
                const lvl = opts.gain || 1;
                head.gain.value = lvl;
                const out = ctx.createGain();   // the fade lives here
                out.gain.value = opts.loud ? 1.12 : 1;
                out.connect(voiceIn);
                let tail = head;
                if (opts.radio) {
                    const hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter();
                    hp.type = "highpass"; hp.frequency.value = 320;
                    bp.type = "peaking"; bp.frequency.value = 1700; bp.gain.value = 6; bp.Q.value = 0.8;
                    tail.connect(hp).connect(bp);
                    tail = bp;
                }
                /* the compressor lifts what it has pressed by itself, and
                   leaves the peaks lower than they were: louder, never clipped */
                if (opts.loud) {
                    const press = ctx.createDynamicsCompressor();
                    press.threshold.value = -13; press.knee.value = 4; press.ratio.value = 10;
                    press.attack.value = 0.002; press.release.value = 0.12;
                    tail.connect(press);
                    tail = press;
                }
                if (opts.loss) {
                    const len = buf.duration - lead, k = opts.loss;
                    const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), gate = ctx.createGain();
                    hp.type = "highpass"; lp.type = "lowpass";
                    [[hp, 60, 60 + 440 * k], [lp, 9000, 9000 - 6200 * k]].forEach(function (f) {
                        f[0].frequency.setValueAtTime(f[1], t);
                        f[0].frequency.setValueAtTime(f[1], t + len * 0.35);
                        f[0].frequency.exponentialRampToValueAtTime(f[2], t + len * 0.95);
                    });
                    /* the holes are shorter than a syllable: she breaks up, the words can still be made out */
                    for (let i = 0, at = t + len * 0.4; at < t + len * 0.94; i++, at += len * rnd(0.07, 0.13) / k) {
                        const w = rnd(0.035, 0.07);
                        gate.gain.setTargetAtTime(0.2, at, 0.004);
                        gate.gain.setTargetAtTime(1, at + w, 0.006);
                        hiss(at, w, "highpass", rnd(2600, 5200), 1.1, 0.05, 0.002);
                    }
                    tail.connect(hp).connect(lp).connect(gate);
                    tail = gate;
                }
                let sink = out;
                /* From the far end of a corridor: the air takes the top off
                   and the walls the bottom, and the last syllables come back
                   twice, duller each time. The words stay clear: the echo is
                   well under the voice. */
                if (opts.far) {
                    const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
                    hp.type = "highpass"; hp.frequency.value = 240; hp.Q.value = 0.5;
                    lp.type = "lowpass"; lp.frequency.value = 2500; lp.Q.value = 0.4;
                    head.gain.value = lvl * 1.5;                    // what the filters and the distance take
                    tail.connect(hp).connect(lp);
                    tail = lp;
                    const wait = ctx.createDelay(1), dull = ctx.createBiquadFilter(), back = ctx.createGain(), echo = ctx.createGain();
                    wait.delayTime.value = 0.21;
                    dull.type = "lowpass"; dull.frequency.value = 1400; dull.Q.value = 0.3;
                    back.gain.value = 0.34;
                    echo.gain.value = 0.22 * opts.far;
                    tail.connect(wait).connect(dull).connect(echo).connect(out);
                    dull.connect(back).connect(wait);
                }
                if (opts.pos) {
                    const p = ctx.createPanner();
                    p.panningModel = "HRTF"; p.distanceModel = "inverse";
                    p.refDistance = 1; p.rolloffFactor = 0.25;   // placed, not faded: 2.6 m costs ~3 dB, not 6
                    setPos(p, opts.pos[0], opts.pos[1], opts.pos[2]);
                    p.connect(out);
                    sink = p;
                }
                const dry = ctx.createGain();
                dry.gain.value = 1;
                tail.connect(dry).connect(sink);
                if (opts.reverb) {
                    const cv = ctx.createConvolver(), wet = ctx.createGain();
                    cv.buffer = impulse();
                    wet.gain.value = opts.reverb;
                    tail.connect(cv).connect(wet).connect(out);
                }
                const srcs = [];
                const a = ctx.createBufferSource();
                a.buffer = buf; a.connect(head); a.start(t, lead);
                srcs.push(a);
                duck(true);
                srcs.forEach(function (s) { voices.add(s); s.__finish = function () { h.settle(false); }; });
                h.ended.then(function () {
                    srcs.forEach(function (s) { voices.delete(s); });
                    duck(false);
                    /* a line that ended by itself rings out; one that was stopped is already silent */
                    setTimeout(function () { try { out.disconnect(); } catch (e) {} }, opts.far ? 2600 : 400);
                });
                h.stopper = function (ms) {
                    if (!h.live) return;
                    const n = now();
                    if (ms > 0) {
                        out.gain.cancelScheduledValues(n);
                        out.gain.setValueAtTime(out.gain.value, n);
                        out.gain.linearRampToValueAtTime(0, n + ms / 1000);
                        srcs.forEach(function (s) { try { s.stop(n + ms / 1000 + 0.01); } catch (e) {} });
                        setTimeout(function () { h.settle(false); }, ms + 15);
                    } else {
                        srcs.forEach(function (s) { try { s.stop(); } catch (e) {} });
                        h.settle(false);
                    }
                };
                a.onended = function () { h.settle(h.live); };
                setTimeout(function () { h.begin(); }, Math.max(0, (t - now()) * 1000));
                watchStall(h, function () {
                    /* past its own end with no 'ended' counts as frozen too */
                    return ctx.currentTime < t + buf.duration + 1 ? ctx.currentTime : null;
                });
            }).catch(function (e) {
                if (!h.live) return;
                /* fetch refused (a host without CORS, an odd proxy): the
                   element can still play the same file, unplaced */
                console.warn("[VO] Web Audio path failed: " + url + " — " + (e && e.message) + "; trying <audio>");
                inner = elementHandle(url, opts);
                inner.started.then(function (ok) { if (ok) h.begin(); });
                inner.ended.then(function (nat) { h.settle(nat); });
            });
            return h;
        }

        function voiceHandle(url, opts) {
            opts = opts || {};
            return DISK ? elementHandle(url, opts) : bufferHandle(url, opts);
        }
        /* fetch and decode ahead (or, from disk, let an element buffer it),
           so a line starts on its cue */
        function preloadVoice(url) {
            if (!url) return;
            if (DISK) {
                if (preEls.has(url) || preEls.size > 24) return;
                try { const el = new window.Audio(); el.preload = "auto"; el.src = url; preEls.set(url, el); } catch (e) {}
                return;
            }
            if (!ready()) return;
            load(url).then(function (buf) { leadOf(url, buf); }).catch(function () {});
        }
        /* the old call, kept for anything outside the game: resolves when said */
        function playVoice(url, opts) { return voiceHandle(url, opts).ended; }
        /* the element on its own (file://), as before */
        function playElement(url, opts) { return elementHandle(url, opts || {}).ended; }

        function stopVoices() {
            voices.forEach(function (s) { try { s.stop(); } catch (e) {} if (s.__finish) s.__finish(); });
            voices.clear();
        }
        function stopAll() {
            stopVoices();
            windStop(0.3);
            stopTheme(0.5);
            stopCorridor(0.4);
            stopRoom();
            heart(0);
            exhaust(0);
            hush(); breathe(0); dread(0);
            if (ctx) muffle(OPEN_HZ, 0);
        }

        return {
            unlock: unlock, ready: ready, muffle: muffle, duck: duck, cut: cut, restore: restore,
            startCorridor: startCorridor, stopCorridor: stopCorridor, startRoom: startRoom, stopRoom: stopRoom,
            settleRoom: settleRoom,
            setListener: setListener,
            step: step, heart: heart, sinceBeat: sinceBeat, shatter: shatter, compile: compile, memoryFlash: memoryFlash, fall: fall, impact: impact,
            gasp: gasp, creak: creak, reply: reply, pen: pen, rustle: rustle, palm: palm, tinnitus: tinnitus,
            buzz: buzz, arc: arc, breaker: breaker, fans: fans, exhaust: exhaust, chest: chest, cough: cough, breathe: breathe, dread: dread, lowAir: lowAir, hush: hush, fanTurn: fanTurn, thud: thud, bang: bang, groan: groan, slam: slam, crack: crack,
            windStart: windStart, windStop: windStop, startTheme: startTheme, stopTheme: stopTheme,
            playVoice: playVoice, voiceHandle: voiceHandle, preloadVoice: preloadVoice,
            stopVoices: stopVoices, stopAll: stopAll, hold: hold, warmth: warmth, crackle: crackle, record: record, glyph: glyph, degauss: degauss,
            get ducked() { return ducks > 0; }
        };
    })();
