/* ============================================================
   TERMINAL: SHATTERED — void scene
   ------------------------------------------------------------
   Hand-written WebGL: the empty space, the door, the pylons, the thing that walks.

   Part 4/13 of the deck's script, loaded in order by index.html.
   These are classic scripts sharing one global lexical scope —
   see docs/ARCHITECTURE.md before moving anything between files.
   ============================================================ */

    /* BEAT-CORE:BEGIN ============================================
       Room reaction beats: the timeline, with no WebGL in it.
       A beat is what the room does when code reaches it — a lamp that
       will not start, the fog going out through the fans, the partition
       on its rams, the anchor rings, the airlock. The desk fades, the
       camera turns to the thing, it happens on screen, the camera comes
       back. Nothing is narrated; the room shows it.

         wait   the visuals already hold the OLD state (the world changed
                under them at solve time); the camera is the player's
         out    BEAT_T.out s — the demo fades the desk/CRT away
         turn   beatTurnFor(angle) s — ease-in-out yaw/pitch to the fixture
         act    BEAT_ACT[kind] s — the thing itself
         hold   BEAT_T.hold s — a look at the result
         back   the same, a little quicker — back to the chair (or where
                he stood), the desk fades in, control returns

       Pure functions only between the BEGIN/END marks. */
    const BEAT_T = { out: 0.22, hold: 0.55 };
    const BEAT_ACT = { fail: 1.4, lamp: 1.6, fog: 2.0, interlock: 2.4, alert: 1.6, override: 2.6, door: 1.3, shadow: 3.6, walls: 3.7 };
    /* Two beats last as long as what they show. "power": the lamp catches and
       burns, and that looks like all of it; then the same current throws the
       exhaust fans over, backwards, and years of soot come out of the duct in
       one breath (`high`) before it thins to what the clock starts from. The
       head goes to the noise, not ahead of it. "vent": the
       player's own fog code, played by the fans step by step (05g-run.js). */
    const POWER_T = { fans: [2.2, 2.26, 2.36], lamp: 2.36, pan: 0.66, soot: 2.62, rise: 0.75, hits: 3.15, thins: 3.95, high: 0.62, end: 6.4 };
    const VENT_T = { first: 0.35, step: 0.68, all: 0.95, rest: 0.45, pan: 0.85, walls: 1.7,
                     worse: 2.3, idle: 1.8, part: 3.1, trip: 3.8, bang: 2.0, again: 3.0 };
    /* the length of one step of the code, and when the last one is over */
    function ventSteps(spec) {
        const n = Math.max(1, Math.min(6, (spec.track || [0, 1]).length - 1));
        const step = n === 1 ? VENT_T.all : Math.min(VENT_T.step, 2.7 / n);
        return { n: n, step: step, end: VENT_T.first + n * step + VENT_T.rest };
    }
    function beatActOf(spec) {
        if (spec.kind === "power") return POWER_T.end;
        if (spec.kind === "anchors") return ringPlan(spec).end;
        if (spec.kind !== "vent") return BEAT_ACT[spec.kind];
        if (spec.mode === "clear") return ventSteps(spec).end + VENT_T.pan + VENT_T.walls;
        return VENT_T[spec.mode] || VENT_T.idle;
    }
    /* The anchors: his list, played by the hall. The head goes to each pylon in
       the order he wrote them down, and its ring catches once he is looking.
       Then what became of it, in s after the last ring:
         clear  a look at the three together while the hall comes level
         part   to a pylon that was left out: its floor goes down
         lost   a ring closes on an empty place, twice, and all of them go out
         trip   the rings run away and tear off
         idle   what was lit goes out, and nothing comes after */
    const BEAT_SEG = 1.5, BEAT_PAN = 0.75, RING_ON = [0.60, 0.80], RING_CATCH = 0.45;
    const RING_T = { clear: 1.9, part: 2.6, lost: 3.5, trip: 2.9, idle: 1.4,
                     level: 0.75, sag: 0.85, seek: [0.55, 1.55], shut: 0.95, let: 2.6, race: 0.15, tear: 1.35 };
    function ringPlan(spec) {
        const steps = (spec.steps || [0, 1, 2]).filter(function (i) { return i >= 0; }), mode = spec.mode || "clear";
        const tail = steps.length ? steps.length * BEAT_SEG + 0.1 : 0;
        const from = spec.fromBound || [0, 0, 0], left = [0, 1, 2].filter(function (i) { return steps.indexOf(i) < 0; });
        /* where the head goes: { at (s), to (a target of beatTarget) } */
        const look = steps.map(function (i, k) { return { at: k * BEAT_SEG, to: "pylon" + (i + 1) }; });
        const lit = [0, 1, 2].filter(function (i) { return from[i]; });
        const last = mode === "part" ? "foot" + (left[0] + 1) : (mode === "idle" && lit.length < 2 ? "pylon" + ((lit[0] || 0) + 1) : "hall");
        look.push({ at: tail, to: last });
        return { mode: mode, steps: steps, left: left, from: from, tail: tail, end: tail + (RING_T[mode] || RING_T.idle), look: look,
                 on: steps.map(function (i, k) { return k * BEAT_SEG + RING_ON[k ? 1 : 0]; }) };
    }
    /* How long a turn of the head takes: a glance or half the way round. It
       used to be 0.4 s for any of them, 44 degrees in one frame. */
    function beatTurnFor(angle) { return 0.55 + 0.65 * Math.min(1, Math.abs(angle) / Math.PI); }
    /* the ballast catching and losing it: 0 → 1.9 → 0.15 → 2.3 → 0.1 → 1.4 → SNAP 0 */
    const BEAT_FAIL_KEYS = [[0, 0], [0.16, 1.9], [0.34, 0.15], [0.58, 2.3], [0.80, 0.1], [1.05, 1.4], [1.4, 0]];
    /* a starter that hums, flickers twice and locks into steady light */
    const BEAT_LAMP_KEYS = [[0, 0], [0.18, 0.95], [0.34, 0.05], [0.56, 1.05], [0.70, 0.08], [0.92, 0.85], [1.6, 0.85]];
    /* a lamp whose pylon has just dropped: it sags with it and comes back */
    const BROWN_KEYS = [[0, 0.85], [0.06, 0.12], [0.24, 0.60], [0.36, 0.06], [0.70, 0.40], [0.82, 0.10], [1.10, 0.85]];
    const BEAT_RAMP = 0.045;            // s a keyframe takes to reach its value (then it holds)

    function beatEaseInOut(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    /* a keyframe track: each value is reached in BEAT_RAMP s, then held;
       the last key is a snap */
    function beatKeys(keys, t) {
        if (t <= keys[0][0]) return keys[0][1];
        for (let i = 0; i < keys.length - 1; i++) {
            const a = keys[i], b = keys[i + 1];
            if (t < b[0]) return a[1];
            const next = keys[i + 2];
            if (!next || t < next[0]) {
                if (!next) return b[1];
                const u = Math.min(1, (t - b[0]) / BEAT_RAMP);
                return a[1] + (b[1] - a[1]) * u;
            }
        }
        return keys[keys.length - 1][1];
    }
    /* which phase a beat is in, s after it was let go; turn, back: how long
       the head takes to get there and home again */
    function beatPhaseAt(kind, t, turn, back) {
        const act = (typeof kind === "number" ? kind : BEAT_ACT[kind]) || 1.5;      // a kind, or its length in s
        const marks = [["out", BEAT_T.out], ["turn", turn], ["act", act], ["hold", BEAT_T.hold], ["back", back]];
        let s = 0;
        for (let i = 0; i < marks.length; i++) {
            if (t < s + marks[i][1]) return { phase: marks[i][0], u: (t - s) / marks[i][1], since: t - s };
            s += marks[i][1];
        }
        return { phase: "done", u: 1, since: t - s };
    }
    /* yaw/pitch that look from eye e at point p (forward = (−sin yaw, −cos yaw)) */
    function beatLookAngles(e, p) {
        const dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2];
        return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    }
    /* the same direction, the short way round from `from` */
    function beatNearYaw(from, to) { return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)); }
    /* The camera of a beat at phase ph: home is where it was (and goes
       back to), look where the act wants it. Returns null in wait/out/done
       (the camera is not the beat's). */
    function beatCamera(home, look, ph, endLook) {
        if (ph.phase === "turn") {
            const k = beatEaseInOut(ph.u);
            const y = beatNearYaw(home.yaw, look.yaw);
            return { yaw: home.yaw + (y - home.yaw) * k, pitch: home.pitch + (look.pitch - home.pitch) * k };
        }
        if (ph.phase === "act" || ph.phase === "hold") return { yaw: beatNearYaw(home.yaw, look.yaw), pitch: look.pitch };
        if (ph.phase === "back") {
            const from = endLook || look;
            const k = beatEaseInOut(ph.u);
            const y = beatNearYaw(home.yaw, from.yaw);
            return { yaw: y + (home.yaw - y) * k, pitch: from.pitch + (home.pitch - from.pitch) * k };
        }
        return null;
    }
    /* BEAT-CORE:END ============================================== */

    const VoidScene = (function () {

        /* ---------- minimal 4x4 matrix helpers (column-major) ------ */
        function mIdent() {
            return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
        }
        function mMul(a, b) {
            const o = new Float32Array(16);
            for (let c = 0; c < 4; c++) {
                for (let r = 0; r < 4; r++) {
                    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1]
                                 + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
                }
            }
            return o;
        }
        function mPerspective(fovy, aspect, near, far) {
            const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
            return new Float32Array([
                f / aspect, 0, 0, 0,
                0, f, 0, 0,
                0, 0, (far + near) * nf, -1,
                0, 0, 2 * far * near * nf, 0
            ]);
        }
        function mTranslate(x, y, z) {
            const m = mIdent(); m[12] = x; m[13] = y; m[14] = z; return m;
        }
        function mScale(x, y, z) {
            const m = mIdent(); m[0] = x; m[5] = y; m[10] = z; return m;
        }
        function mRotX(a) {
            const c = Math.cos(a), s = Math.sin(a), m = mIdent();
            m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m;
        }
        /* Cables hang from the lip and swing in the x-y plane, which needs
           a Z rotation — the file had only X and Y. Column-major, matching
           everything else here: column 0 = (c, s, 0, 0). */
        function mRotZ(a) {
            const c = Math.cos(a), s = Math.sin(a), m = mIdent();
            m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m;
        }

        function mRotY(a) {
            const c = Math.cos(a), s = Math.sin(a), m = mIdent();
            m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m;
        }
        /* first-person view matrix: rotZ(-roll) · rotX(-pitch) · rotY(-yaw) · T(-eye).
           Roll is the prologue's: a head that lists with every step, and a
           body lying on its side on the floor. Everywhere else it is 0. */
        function mView(eye, yaw, pitch, roll) {
            const v = mMul(mMul(mRotX(-pitch), mRotY(-yaw)),
                           mTranslate(-eye[0], -eye[1], -eye[2]));
            return roll ? mMul(mRotZ(-roll), v) : v;
        }

        /* ---------- GLSL ------------------------------------------- */
        const PRECISION = [
            "#ifdef GL_FRAGMENT_PRECISION_HIGH",
            "precision highp float;",
            "#else",
            "precision mediump float;",
            "#endif"
        ].join("\n");

        const NOISE = [
            "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }",
            "float noise(vec2 p){",
            "  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);",
            "  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),",
            "             mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y);",
            "}"
        ].join("\n");

        const VS_SCENE = [
            "attribute vec3 aPos;",
            "attribute vec2 aUV;",
            "uniform mat4 uProj, uView, uModel;",
            "varying vec2 vUV;",
            "varying vec3 vWorld;",
            /* the floor while the pylons do not hold it (stepFloor); the same
               sum is floorAt() in script, for what stands on it */
            "uniform float uBend;",                      // 1: this is the floor, drawn as a sheet
            "uniform vec4 uSag0, uSag1, uSag2;",         // a hollow: x, z, how far it reaches, how deep
            "uniform vec4 uSwim;",                       // how much, when, and the desk (x, z), which stays put
            "uniform vec3 uHall;",                       // half its width, the north wall, the south wall
            "float sag(vec4 s, vec2 p){ return -s.w * (1.0 - smoothstep(0.50, s.z, distance(p, s.xy))); }",
            "float bendAt(vec2 p){",
            "  float y = (sag(uSag0, p) + sag(uSag1, p) + sag(uSag2, p))",
            "          * smoothstep(0.0, 1.2, uHall.x - abs(p.x)) * smoothstep(0.0, 1.2, p.y - uHall.y);",      // the walls stand
            "  if (uSwim.x > 0.001) {",
            "    float calm = smoothstep(0.0, 2.4, uHall.x - abs(p.x)) * smoothstep(0.0, 2.4, p.y - uHall.y)",
            "               * smoothstep(0.0, 2.4, uHall.z - p.y) * smoothstep(1.2, 3.2, distance(p, uSwim.zw));",
            "    y += uSwim.x * calm * (0.11 * sin(p.x * 0.85 + p.y * 0.35 + uSwim.y * 0.9)",
            "                         + 0.08 * sin(p.y * 0.62 - p.x * 0.30 - uSwim.y * 0.7));",
            "  }",
            "  return y;",
            "}",
            "void main(){",
            "  vec4 w = uModel * vec4(aPos, 1.0);",
            "  if (uBend > 0.5) w.y += bendAt(w.xz);",
            "  vWorld = w.xyz;",
            "  vUV = aUV;",
            "  gl_Position = uProj * uView * w;",
            "}"
        ].join("\n");

        const FS_SCENE = [
            PRECISION,
            "varying vec2 vUV;",
            "varying vec3 vWorld;",
            "uniform int   uKind;",
            "uniform sampler2D uScreen;",
            "uniform float uHasScreen, uFogD, uCorrupt;",
            "uniform vec3  uL0, uL1, uL2;",              // lamp positions
            "uniform float uI0, uI1, uI2;",              // lamp intensities
            "uniform float uDoorMode;",                  // 0 loop · 1 halted · 2 open
            "uniform float uDrift, uLoopRush;",          // player-made anomalies         // 0 floor · 1 solid · 2 portal · 3 screen
            "uniform float uFloorEdgeZ;",                // the floor stops here. past it, nothing
            "uniform float uTime, uGlitch, uWake;",
            "uniform vec3  uLampTint;",                  // the corridor's emergency light
            "uniform sampler2D uSign;",                  // kind 10: a written plate
            "uniform float uSignGlow, uSignBurn;",
            "uniform float uWarm, uPaper;",              // the shadow core's light; which way a wall faces
            "uniform float uBare;",                      // how much of the wire shows through the walls (05f-depth.js)
            "uniform float uCompile;",                   // kind 9: 0 wireframe … 1 concrete
            "uniform float uSmoke, uSmokeTop, uSmokeLow;",   // the fans running backwards: how much of it, the ceiling, and does it lie on the floor
            "uniform vec3  uSmokeCol;",
            "uniform float uFlow;",                      // the floor swims: its lines go with it
            "uniform vec3  uHold0, uHold1, uHold2;",     // a pylon that holds lights the floor it holds: x, z, how much
            "uniform vec3  uColor, uCam, uLampA, uLampB;",
            NOISE,
            "float held(vec3 h){ vec2 q = vWorld.xz - h.xy; return h.z * exp(-dot(q, q) * 0.17); }",
            "void main(){",
            "  float dist = length(vWorld - uCam);",
            "  float fog  = exp(-dist * uFogD);",
            "  vec3 col = vec3(0.0);",
            "  float a = 1.0;",
            "  float unfog = 0.0;",                     // kind 9 wire glows through the fog

            /* ---- floor: grid lit by the two lamps -------------- */
            "  if (uKind == 0) {",
            "    vec2 g = vWorld.xz;",
            /*   The sector break. The floor quad is 120x120, so it used to
                 run 36 metres PAST the doorway — the player looked through
                 an open door at unbroken, lit, grid-ruled floor and then
                 fell through it. That is what a missing collider looks
                 like, and it is the whole reason the ending read as a bug.

                 The tear is displaced by the noise already compiled into
                 this shader so it reads as torn plating rather than as a
                 clipping plane. The amplitudes are load-bearing: maximum
                 deviation is 0.28 + 0.08 = 0.36, and with uFloorEdgeZ at
                 zN + 0.15 the most southern the tear can reach is
                 zN + 0.51 — still 0.19 m north of the walk clamp at
                 zN + 0.7 (step(), `-rm2.d + 3.1`). The player therefore
                 can never stand on floor that is not drawn. Change either
                 number and that inequality has to be re-checked. */
            "    float tear = uFloorEdgeZ",
            "              + (noise(vec2(vWorld.x * 0.42,  5.1)) - 0.5) * 0.56",
            "              + (noise(vec2(vWorld.x * 1.90, 17.3)) - 0.5) * 0.16;",
            "    if (vWorld.z < tear) discard;",
            /*   bad-compare anomaly: the grid shears against itself, as if
                 two versions of the floor disagree about where they are */
            "    if (uDrift > 0.5) {",
            "      g.x += sin(vWorld.z * 0.35 + uTime * 0.9) * 0.55;",
            "      g.y += cos(vWorld.x * 0.28 - uTime * 0.7) * 0.55;",
            "    }",
            "    if (uFlow > 0.001) {",
            "      g.x += uFlow * 0.30 * sin(vWorld.z * 0.42 + uTime * 0.55);",
            "      g.y += uFlow * 0.30 * sin(vWorld.x * 0.37 - uTime * 0.45);",
            "    }",
            "    float lw = 0.018 + dist * 0.0042;",
            "    vec2 f2 = abs(fract(g + 0.5) - 0.5);",
            "    float line = 1.0 - smoothstep(0.0, lw, min(f2.x, f2.y));",
            "    vec2 f3 = abs(fract(g * 0.2 + 0.5) - 0.5) / 0.2;",
            "    float major = 1.0 - smoothstep(0.0, lw * 1.6, min(f3.x, f3.y));",
            "    float d0 = length(vWorld.xz - uL0.xz);",
            "    float d1 = length(vWorld.xz - uL1.xz);",
            "    float d2 = length(vWorld.xz - uL2.xz);",
            "    float dB = length(vWorld.xz - uLampB.xz);",
            "    float l0 = uI0 / (1.0 + 0.30 * d0 * d0);",
            "    float l1 = uI1 / (1.0 + 0.26 * d1 * d1);",
            "    float l2 = uI2 / (1.0 + 0.26 * d2 * d2);",
            "    float lA = l0 + l1 + l2;",
            /*   1.35 saturated the tile directly under the threshold — the
                 third of the three layers that made the finale a white
                 card. With the floor now torn off there, what is left is
                 the lip, and it wants a rim of light, not a pool. */
            "    float doorGlow = (uDoorMode > 1.5 ? 0.42 : (uDoorMode > 0.5 ? 0.12 : 0.55));",
            "    float lB = doorGlow / (1.0 + 0.55 * dB * dB);",
            "    vec3 doorCol = uDoorMode > 1.5 ? vec3(0.55, 1.0, 0.92) : vec3(1.0, 0.28, 0.30);",
            "    vec3 lit = vec3(0.55, 0.92, 1.0) * lA * 2.6 + doorCol * lB * 1.5;",
            "    col = (vec3(0.10, 0.16, 0.20) * line + vec3(0.16, 0.32, 0.38) * major) * (0.35 + lA * 6.0);",
            "    col += lit * (0.06 + 0.55 * line);",
            "    float hold = held(uHold0) + held(uHold1) + held(uHold2);",
            "    col += vec3(0.26, 0.80, 1.0) * hold * (0.045 + 0.60 * line + 0.35 * major);",
            "    col *= 1.0 + clamp(vWorld.y * 1.7, -0.55, 0.25);",      // a hollow is darker, a swell catches the light
            /*   a wet-floor smear of the terminal's reflection */
            "    float smear = exp(-abs(vWorld.x - uL0.x) * 1.4) * exp(-abs(vWorld.z - uL0.z) * 0.10);",
            "    col += vec3(0.35, 0.85, 1.0) * smear * 0.30;",
            /*   the lip: shadowed underside, metal still hot where it tore */
            "    float lip = 1.0 - smoothstep(0.0, 0.70, vWorld.z - tear);",
            "    col = mix(col, col * 0.35, lip * 0.80);",
            "    col += vec3(1.00, 0.40, 0.14) * pow(lip,  2.0) * 0.35;",
            "    col += vec3(0.55, 1.00, 0.95) * pow(lip, 12.0) * 1.10;",
            "  }",

            /* ---- solid: matte body lit by the terminal --------- */
            "  else if (uKind == 1) {",
            "    float lA = uI0 / (1.0 + 0.22 * pow(length(vWorld - uL0), 2.0))",
            "             + uI1 / (1.0 + 0.20 * pow(length(vWorld - uL1), 2.0))",
            "             + uI2 / (1.0 + 0.20 * pow(length(vWorld - uL2), 2.0));",
            "    col = uColor * (0.16 + lA * 3.2);",
            "    col += vec3(0.30, 0.75, 0.95) * lA * 0.55;",
            "  }",

            /* ---- portal: the door that keeps failing to load --- */
            "  else if (uKind == 2) {",
            "    vec2 uv = vUV;",
            "    float band = floor(uv.y * 24.0);",
            "    float rush = 1.0 + uLoopRush * 5.0;",   /* runaway retry loop */
            "    float live = step(0.62, hash(vec2(band, floor(uTime * 6.0 * rush))));",
            "    float jit  = (hash(vec2(band, floor(uTime * 13.0 * rush))) - 0.5);",
            "    uv.x += jit * 0.22 * live * uGlitch;",
            "    float n  = noise(vec2(uv.x * 7.0, uv.y * 22.0 - uTime * 1.7));",
            "    float n2 = noise(vec2(uv.x * 31.0 + uTime, uv.y * 60.0));",
            "    vec3 base = mix(vec3(0.03, 0.10, 0.13), vec3(0.20, 0.85, 0.95), n * 0.75);",
            "    base += vec3(0.9, 0.15, 0.2) * step(0.86, n2) * uGlitch;",
            /*   edge halo so the frame reads as a doorway */
            "    vec2 e = abs(uv - 0.5) * 2.0;",
            "    float edge = smoothstep(0.72, 1.0, max(e.x, e.y));",
            "    base += vec3(0.35, 0.95, 1.0) * edge * 0.85;",
            /*   the whole thing drops out for a frame now and then */
            "    float alive = step(0.06, hash(vec2(floor(uTime * 9.0), 17.0)));",
            "    if (uDoorMode > 1.5) {",           /* open: a hole, not a slab.
                   The doorway has to read as an ABSENCE. It used to be a
                   near-white plane at alpha 0.95 — and the portal branch is
                   exempt from fog, so it never dimmed with distance either.
                   Everything past it is drawn opaque earlier in the frame,
                   so the only job left here is a rim bright enough to say
                   "this is the way out" and a centre transparent enough to
                   let the break show through. */
            "      float rim = smoothstep(0.80, 1.0, max(e.x, e.y));",
            "      vec3 core = vec3(0.006, 0.012, 0.016) + vec3(0.02, 0.05, 0.06) * n * 0.5;",
            "      col = core + vec3(0.30, 1.00, 0.92) * rim * 1.60;",
            "      a   = clamp(0.10 + rim * 0.92, 0.0, 1.0);",
            "    } else if (uDoorMode > 0.5) {",    /* halted: dead slab */
            "      col = vec3(0.04, 0.05, 0.06) + vec3(0.10, 0.16, 0.18) * edge;",
            "      a = 0.92;",
            "    } else {",
            "      col = base * (0.35 + 0.65 * alive);",
            "      a = (0.62 + 0.38 * alive) * (1.0 - edge * 0.15);",
            "    }",
            "  }",

            /* ---- screen: the CRT face, seen from the outside --- */
            /* ---- 5: the Void under the broken sector -------------
                 With the floor discarded past the tear the doorway would
                 otherwise show clearColor black, which is indistinguishable
                 from a rendering hole. This is black that MOVES, so it
                 reads as depth instead of as nothing. */
            "  else if (uKind == 5) {",
            "    vec2 p5 = vWorld.xz * 0.055;",
            "    float a1 = noise(p5 + vec2(uTime *  0.035, uTime * -0.021));",
            "    float a2 = noise(p5 * 2.7 - vec2(uTime * 0.052, uTime * 0.030));",
            "    float churn = pow(a1 * 0.65 + a2 * 0.35, 2.2);",
            "    col  = vec3(0.010, 0.014, 0.022) + vec3(0.030, 0.055, 0.085) * churn;",
            "    col += vec3(0.10, 0.26, 0.34) * pow(churn, 6.0) * 0.9;",
            "  }",
            /* ---- 6: a slab of the old floor, still falling --------
                 uKind 1 will not do: its lighting collapses to ~0 that far
                 from the lamps, so a solid slab would render at 16% of its
                 colour and be invisible. The grid is computed from world xz
                 so it visibly does not line up with the floor it fell off. */
            "  else if (uKind == 6) {",
            "    vec2 f6 = abs(fract(vWorld.xz + 0.5) - 0.5);",
            "    float lw6 = 0.030 + dist * 0.0040;",
            "    float line6 = 1.0 - smoothstep(0.0, lw6, min(f6.x, f6.y));",
            "    col = uColor * 0.55 + vec3(0.09, 0.15, 0.19) * line6;",
            "    float rim6 = 1.0 - smoothstep(0.0, 0.10,",
            "                  min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y)));",
            "    col += vec3(0.55, 0.95, 1.00) * rim6 * 0.22;",
            "    col *= 0.35 + 0.65 * exp(-max(0.0, -vWorld.y) * 0.045);",
            "  }",
            /* ---- 7: a conduit torn out of the lip, still live -----
                 The spark is a hash flicker keyed off floor(uTime * N): one
                 hash() per fragment, no particle system, no buffer, no
                 per-frame state. uColor.r carries the per-cable seed. */
            "  else if (uKind == 7) {",
            "    float seg = floor(vUV.y * 9.0);",
            "    float sp  = hash(vec2(seg, floor(uTime * 11.0 + uColor.r * 31.0)));",
            "    float arc = step(0.90, sp);",
            "    float hot = smoothstep(0.35, 1.0, vUV.y);",
            "    col  = vec3(0.05, 0.05, 0.06);",
            "    col += vec3(0.30, 0.85, 1.00) * hot * 0.25;",
            "    col += vec3(1.00, 0.92, 0.70) * arc * (0.5 + hot * 2.5);",
            "  }",
            /* ---- 8: the plate that used to hang beside the door ---
                 There is no font system in this project and the room is read
                 in four locales, so a plate with words would be wrong in
                 three of them and a real one would need a glyph atlas — a
                 new texture, which the no-allocation rule forbids. So it
                 says it in SHAPE: hazard chevrons, a bang in a triangle, and
                 two rows of type scorched past reading. */
            "  else if (uKind == 8) {",
            "    vec2 uv8 = vUV;",
            "    vec2 e8 = abs(uv8 - 0.5) * 2.0;",
            "    float border = step(0.78, max(e8.x, e8.y));",
            "    float stripe = step(0.5, fract((uv8.x + uv8.y) * 9.0));",
            "    vec3 plate = mix(vec3(0.09, 0.09, 0.08),",
            "                     mix(vec3(0.03, 0.03, 0.03), vec3(0.75, 0.62, 0.10), stripe),",
            "                     border);",
            "    vec2 c8 = (uv8 - vec2(0.5, 0.58)) / 0.30;",
            "    float w8 = 0.92 * clamp((1.0 - c8.y) / 1.75, 0.0, 1.0);",
            "    float tri   = step(-0.75, c8.y) * step(c8.y, 1.00) * step(abs(c8.x), w8);",
            "    float triIn = step(-0.60, c8.y) * step(c8.y, 0.80) * step(abs(c8.x), w8 - 0.20);",
            "    float ring  = tri - triIn;",
            "    float bar   = step(abs(c8.x), 0.11) * step(-0.18, c8.y) * step(c8.y, 0.52);",
            "    float dotm  = step(length(c8 - vec2(0.0, -0.38)), 0.13);",
            "    plate = mix(plate, vec3(0.86, 0.72, 0.07), max(ring, max(bar, dotm)));",
            "    float row8   = floor((uv8.y - 0.06) * 22.0);",
            "    float inRows = step(0.055, uv8.y) * step(uv8.y, 0.20)",
            "                 * step(0.16, uv8.x) * step(uv8.x, 0.84);",
            "    float glyph  = step(0.42, hash(vec2(floor(uv8.x * 34.0), row8)));",
            "    plate = mix(plate, vec3(0.55, 0.56, 0.52), glyph * inRows);",
            "    plate *= mix(1.0, 0.28, smoothstep(0.35, 0.95, noise(uv8 * 4.2 + 9.0)));",
            "    float lp = uI0 / (1.0 + 0.22 * pow(length(vWorld - uL0), 2.0))",
            "             + uI1 / (1.0 + 0.20 * pow(length(vWorld - uL1), 2.0))",
            "             + uI2 / (1.0 + 0.20 * pow(length(vWorld - uL2), 2.0));",
            "    col = plate * (0.20 + 2.40 * lp) + vec3(0.30, 0.95, 1.00) * 0.06;",
            "  }",
            /* ---- 9: the prologue corridor, compiling out of nothing ----
                 uCompile 0 → only the mesh: face edges and a 6×6 lattice in
                 cold cyan-emerald, everything else discarded. As it rises,
                 world-space voxels (40 cm) fill in with concrete in random
                 order, and the glow drains out of the lines. At 1 it is
                 plain concrete lit by the corridor's lamps (uL0..uL2). */
            "  else if (uKind == 9) {",
            "    vec3 cell9 = floor(vWorld * 2.5);",
            "    float h9 = hash(cell9.xz + cell9.y * 7.13);",
            "    float filled = step(h9, uCompile);",
            "    vec2 e9 = min(vUV, 1.0 - vUV);",
            "    float edge9 = 1.0 - smoothstep(0.0, 0.035 + dist * 0.003, min(e9.x, e9.y));",
            "    vec2 q9 = abs(fract(vUV * 6.0) - 0.5);",
            "    float lat9 = 1.0 - smoothstep(0.0, 0.05 + dist * 0.004, 0.5 - max(q9.x, q9.y));",
            "    float wire9 = max(edge9, lat9 * 0.7);",
            "    float lA9 = uI0 / (1.0 + 0.30 * pow(length(vWorld - uL0), 2.0))",
            "              + uI1 / (1.0 + 0.30 * pow(length(vWorld - uL1), 2.0))",
            "              + uI2 / (1.0 + 0.30 * pow(length(vWorld - uL2), 2.0));",
            "    vec3 conc = uColor * (0.70 + 0.55 * noise(vWorld.xz * 1.9 + vWorld.y * 3.1))",
            "              * (vec3(0.13, 0.15, 0.18) + uLampTint * lA9 * 3.0);",
            "    conc += vec3(0.95, 0.80, 0.60) * lA9 * 0.05;",
            "    vec3 wcol = mix(vec3(0.18, 1.00, 0.72), vec3(0.30, 0.82, 1.00), hash(cell9.xy + 3.0));",
            "    float live9 = 1.0 - uCompile;",
            "    if (filled < 0.5) {",
            "      if (wire9 < 0.35) discard;",
            "      col = wcol * wire9 * (0.75 + 1.1 * live9);",
            "      unfog = 0.7;",
            "    } else {",
            "      col = conc + wcol * wire9 * 0.6 * live9 * live9;",
            "    }",
            "  }",
            /* ---- 10: a sign — a name plate, an engraved label, a lit doorway.
                 uSignGlow is its own light; uSignBurn tears it in bands, so a
                 burnt plate never holds still long enough to be read ---- */
            "  else if (uKind == 10) {",
            "    vec2 uvS = vUV;",
            "    float bS = floor(uvS.y * 13.0);",
            "    float jS = step(0.72, hash(vec2(bS, floor(uTime * 9.0)))) * max(uSignBurn, 0.0);",
            "    uvS.x += (hash(vec2(bS, floor(uTime * 17.0) + 3.0)) - 0.5) * 0.16 * jS;",
            "    vec3 inkS = texture2D(uSign, vec2(uvS.x, 1.0 - uvS.y)).rgb;",
            "    if (uSignBurn < 0.0 && inkS.r + inkS.g + inkS.b < 0.10) discard;",      // -1: black is not there
            "    float lS = uI0 / (1.0 + 0.30 * pow(length(vWorld - uL0), 2.0))",
            "             + uI1 / (1.0 + 0.30 * pow(length(vWorld - uL1), 2.0))",
            "             + uI2 / (1.0 + 0.30 * pow(length(vWorld - uL2), 2.0));",
            "    col = inkS * (uSignGlow + lS * 0.9);",
            "    col += vec3(0.35, 0.75, 0.90) * jS * 0.22 * noise(vec2(uvS.x * 60.0, bS + uTime * 8.0));",
            "    unfog = 0.45;",
            "  }",
            /* ---- 11: a band of light: its own colour and nothing else ---- */
            "  else if (uKind == 11) { col = uColor; unfog = 0.75; }",
            "  else if (uKind == 4) {",           /* entity billboard */
            "    vec2 p = vUV - 0.5;",
            "    float body = smoothstep(0.5, 0.12, length(p * vec2(1.7, 1.0)));",
            "    float head = smoothstep(0.16, 0.02, length((p - vec2(0.0, 0.30)) * vec2(1.6, 1.0)));",
            "    float m = max(body * step(p.y, 0.26), head);",
            "    float tear = step(0.5, hash(vec2(floor(vUV.y * 40.0), floor(uTime * 14.0))));",
            "    m *= mix(1.0, tear, 0.35 * uGlitch);",
            "    col = mix(vec3(0.02, 0.0, 0.0), vec3(0.65, 0.05, 0.08), m);",
            "    col += vec3(1.0, 0.2, 0.2) * head * 0.8;",
            "    a = m * (0.55 + 0.45 * uCorrupt);",
            "  }",
            "  else {",
            "    vec2 uv = vUV;",
            "    float rows = 20.0;",
            "    float row  = floor(uv.y * rows + uTime * 1.6);",
            "    float len  = 0.25 + 0.7 * hash(vec2(row, 4.0));",
            "    float ink  = step(uv.x, len) * step(0.34, hash(vec2(floor(uv.x * 44.0), row)));",
            "    float scan = 0.55 + 0.45 * sin(uv.y * 190.0);",
            "    col = vec3(0.05, 0.30, 0.38);",
            "    col += vec3(0.45, 1.0, 1.0) * ink * 0.85;",
            "    col *= scan;",
            /*   cursor block on the current line */
            "    float cur = step(abs(uv.x - len - 0.02), 0.012)",
            "              * step(abs(fract(uv.y * rows) - 0.5), 0.34)",
            "              * step(0.5, fract(uTime * 1.6));",
            "    col += vec3(0.6, 1.0, 1.0) * cur;",
            "    col += vec3(0.10, 0.45, 0.60);",           // ambient face glow
            "    if (uHasScreen > 0.5) {",
            /*     the monitor really does show the session: sample the
                   2D canvas the shell renders its last activity onto */
            "      vec3 shot = texture2D(uScreen, vec2(uv.x, 1.0 - uv.y)).rgb;",
            "      col = shot * scan + vec3(0.02, 0.10, 0.13);",
            "    }",
            "  }",

            /* the hall is made of what she remembers, and with the filter off
               it shows: the wall wears through to the wire in slow patches */
            "  if (uBare > 0.0 && uPaper > 0.5) {",
            "    vec2 qb = uPaper < 1.5 ? vWorld.yz : (uPaper < 2.5 ? vWorld.xy : vWorld.xz);",
            "    vec2 fb = abs(fract(qb * 1.25 + 0.5) - 0.5);",
            "    float lb = 1.0 - smoothstep(0.0, 0.020 + dist * 0.0045, min(fb.x, fb.y));",
            "    float nb = 0.7 * noise(qb * 0.42 + vec2(uTime * 0.035, uTime * -0.02)) + 0.3 * noise(qb * 1.7 - uTime * 0.05);",
            "    float sb = smoothstep(1.0 - uBare, 1.18 - uBare, nb) * (1.0 - uWarm);",
            "    col = mix(col, col * 0.45, sb) + vec3(0.12, 0.72, 0.82) * lb * sb * 0.55;",
            "    unfog = max(unfog, 0.30 * lb * sb);",
            "  }",

            /* the shadow core (05e-secret.js): lamp light instead of the cold
               one, and the walls ruled in squares, like the page she was
               drawn on */
            "  if (uWarm > 0.0) {",
            "    float topc = max(col.r, max(col.g, col.b));",
            "    vec3 lamp = mix(col * vec3(1.75, 0.98, 0.94), vec3(1.10, 0.74, 0.72) * topc, 0.60);",      // daybreak: rose, not lamp oil
            "    if (uPaper > 0.5) {",
            "      vec2 qp = uPaper < 1.5 ? vWorld.yz : (uPaper < 2.5 ? vWorld.xy : vWorld.xz);",
            "      vec2 fp = abs(fract(qp * 2.0 + 0.5) - 0.5);",
            "      float ln = 1.0 - smoothstep(0.0, 0.03 + dist * 0.006, min(fp.x, fp.y));",
            "      lamp += vec3(0.86, 0.66, 0.72) * (0.030 + 0.11 * ln);",
            "    }",
            "    col = mix(col, lamp, uWarm);",
            "  }",
            "  if (uKind != 2) col *= mix(fog, 1.0, unfog);",
            /* What the fans blow in. The mist only takes light away; this has a
               colour of its own and an edge that moves: soot comes down from
               the ceiling, cold vapour climbs from the floor (uSmokeLow), and
               that edge is the clock of the scene. The ray is looked at in four
               places, so a man clear of the edge sees past it, and one with his
               head in it sees nothing. */
            "  if (uSmoke > 0.001) {",
            "    float yl = uSmokeLow > 0.5 ? mix(-0.55, 2.75, uSmoke) : mix(uSmokeTop + 0.7, 0.15, uSmoke);",
            "    yl += (noise(vWorld.xz * 0.22 + vec2(uTime * 0.09, uTime * 0.06)) + 0.5 * noise(vWorld.xz * 0.61 - uTime * 0.08) - 0.75) * 0.75;",
            "    float k = 0.0;",
            "    for (int i = 0; i < 4; i++) k += smoothstep(yl - 0.80, yl + 0.90, mix(uCam.y, vWorld.y, (float(i) + 0.5) * 0.25));",
            "    k *= 0.25;",
            "    if (uSmokeLow > 0.5) k = 1.0 - k;",
            "    k *= 0.72 + 0.56 * noise(vWorld.xz * 0.8 + vWorld.y * vec2(0.9, 0.6) + vec2(uTime * -0.16, uTime * 0.10));",
            "    float sm = 1.0 - exp(-dist * k * (0.20 + 0.42 * uSmoke));",
            "    vec3 mid = mix(uCam, vWorld, 0.6);",
            "    float ls = 0.30 + uI1 * 1.30 / (1.0 + 0.05 * dot(mid - uL1, mid - uL1)) + uI0 * 0.75 / (1.0 + 0.16 * dot(mid - uL0, mid - uL0));",
            "    col = mix(col, uSmokeCol * ls, sm * (uKind == 3 ? 0.55 : 1.0));",
            "  }",
            "  col *= mix(0.25, 1.0, uWake);",              // dim while the eyes adjust
            "  col = mix(col, vec3(col.r * 1.35, col.g * 0.45, col.b * 0.5), uCorrupt * 0.75);",
            "  gl_FragColor = vec4(col, a);",
            "}"
        ].join("\n");

        /* additive camera-facing billboard, used for light bloom */
        const VS_GLOW = [
            "attribute vec3 aPos;",
            "attribute vec2 aUV;",
            "uniform mat4 uProj, uView;",
            "uniform vec3 uCenter;",
            "uniform vec2 uSize;",
            "varying vec2 vUV;",
            "void main(){",
            "  vec3 r = vec3(uView[0][0], uView[1][0], uView[2][0]);",
            "  vec3 u = vec3(uView[0][1], uView[1][1], uView[2][1]);",
            "  vec3 w = uCenter + r * (aPos.x * uSize.x) + u * (aPos.y * uSize.y);",
            "  vUV = aUV;",
            "  gl_Position = uProj * uView * vec4(w, 1.0);",
            "}"
        ].join("\n");

        const FS_GLOW = [
            PRECISION,
            "varying vec2 vUV;",
            "uniform vec3  uColor;",
            "uniform float uIntensity;",
            "void main(){",
            "  float d = length(vUV - 0.5) * 2.0;",
            "  float f = pow(max(0.0, 1.0 - d), 2.4);",
            "  gl_FragColor = vec4(uColor * f * uIntensity, f);",
            "}"
        ].join("\n");

        /* a puff of that smoke: a quad facing him, torn at the edges by the same
           noise and turning slowly. Drawn over the room, not added to it. */
        const FS_PUFF = [
            PRECISION,
            "varying vec2 vUV;",
            "uniform vec3  uColor;",
            "uniform float uIntensity, uSeed, uTime;",
            NOISE,
            "void main(){",
            "  vec2 p = (vUV - 0.5) * 2.0;",
            "  float a = uSeed * 6.283 + uTime * 0.12 * (uSeed - 0.5), c = cos(a), s = sin(a);",
            "  vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c);",
            "  float n = noise(q * 1.9 + uSeed * 37.0 + uTime * 0.10) * 0.65 + noise(q * 4.7 - uTime * 0.16 + uSeed * 11.0) * 0.35;",
            "  float f = smoothstep(1.0, 0.15, length(p) + (n - 0.5) * 0.75);",
            "  gl_FragColor = vec4(uColor * (0.78 + 0.44 * n), clamp(f * uIntensity * (0.55 + 0.9 * n), 0.0, 1.0));",
            "}"
        ].join("\n");

        const VS_DUST = [
            "attribute vec3 aPos;",
            "uniform mat4 uProj, uView;",
            "uniform vec3 uCam;",
            "uniform float uTime;",
            "varying float vFade;",
            "void main(){",
            /* motes drift and wrap in a 44-unit box that follows the camera,
               so you are always inside the dust instead of walking out of it */
            "  vec3 p = aPos;",
            "  p.y += sin(uTime * 0.35 + aPos.x * 3.1) * 0.55;",
            "  p.x += cos(uTime * 0.22 + aPos.z * 2.3) * 0.45;",
            "  vec3 rel = p - uCam;",
            "  rel = mod(rel + 22.0, 44.0) - 22.0;",
            "  vec3 w = uCam + rel;",
            "  vec4 clip = uProj * uView * vec4(w, 1.0);",
            "  float d = length(rel);",
            "  vFade = exp(-d * 0.075) * 0.55;",
            "  gl_PointSize = clamp(46.0 / max(d, 0.8), 1.0, 3.5);",
            "  gl_Position = clip;",
            "}"
        ].join("\n");

        const FS_DUST = [
            PRECISION,
            "varying float vFade;",
            "uniform float uWarm;",
            "void main(){",
            "  vec2 c = gl_PointCoord - 0.5;",
            "  float f = max(0.0, 1.0 - length(c) * 2.0);",
            "  gl_FragColor = vec4(mix(vec3(0.55, 0.92, 1.0), vec3(1.0, 0.82, 0.80), uWarm) * f * vFade, f * vFade);",
            "}"
        ].join("\n");

        const VS_POST = [
            "attribute vec3 aPos;",
            "attribute vec2 aUV;",
            "varying vec2 vUV;",
            "void main(){ vUV = aUV; gl_Position = vec4(aPos.xy * 2.0, 0.0, 1.0); }"
        ].join("\n");

        const FS_POST = [
            PRECISION,
            "varying vec2 vUV;",
            "uniform sampler2D uTex;",
            "uniform float uTime, uGlitch, uWake, uScan, uVig, uFlash, uFade;",
            "uniform float uWarm;",              // a second of the old warmth, passing a door
            "uniform float uAberr, uVigX;",      // prologue: colour split on a stagger, the dark closing in
            "uniform float uDream;",             // …and the edges of the picture out of focus: half asleep
            "uniform float uMood;",              // -1 a tale by moonlight … 1 the bare core (05f-depth.js)
            NOISE,
            "void main(){",
            /* barrel warp — the void is being watched through a tube */
            "  vec2 uv = vUV - 0.5;",
            "  float r2 = dot(uv, uv);",
            "  uv *= 1.0 + r2 * 0.11;",
            "  uv += 0.5;",
            /* horizontal tear bands */
            "  float tear = step(0.985 - uGlitch * 0.03, hash(vec2(floor(uv.y * 55.0), floor(uTime * 12.0))));",
            "  uv.x += (hash(vec2(floor(uv.y * 55.0), floor(uTime * 12.0) + 1.0)) - 0.5) * 0.06 * tear * uGlitch;",
            "  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }",
            /* chromatic split, stronger at the edges and while waking */
            "  float split = (0.0016 + r2 * 0.010) * (0.6 + uGlitch) + (1.0 - uWake) * 0.012 + uAberr * (0.004 + r2 * 0.05);",
            "  vec3 col;",
            "  col.r = texture2D(uTex, uv + vec2(split, 0.0)).r;",
            "  col.g = texture2D(uTex, uv).g;",
            "  col.b = texture2D(uTex, uv - vec2(split, 0.0)).b;",
            "  if (uDream > 0.0) {",
            "    float edge = uDream * smoothstep(0.07, 0.34, r2), far = 0.004 + r2 * 0.030;",
            "    vec3 soft = texture2D(uTex, uv + vec2(far, 0.0)).rgb + texture2D(uTex, uv - vec2(far, 0.0)).rgb",
            "              + texture2D(uTex, uv + vec2(0.0, far)).rgb + texture2D(uTex, uv - vec2(0.0, far)).rgb;",
            "    col = mix(col, soft * 0.25, edge);",
            "  }",
            /* scanlines + a slow rolling bright bar */
            "  float sl = 0.86 + 0.14 * sin(uv.y * 900.0);",
            "  col *= mix(1.0, sl, uScan);",
            "  col += 0.035 * uScan * smoothstep(0.0, 1.0, sin(uv.y * 6.0 - uTime * 0.8));",
            /* vignette */
            "  float vig = 1.0 - smoothstep(0.35, 0.95, length(vUV - 0.5) * 1.35);",
            "  col *= mix(1.0, vig, uVig);",
            "  col *= mix(1.0, vig * vig * vig, clamp(uVigX, 0.0, 1.0));",
            /* film grain + interact flash */
            "  col += (hash(uv * 640.0 + fract(uTime)) - 0.5) * 0.045 * (1.0 + 0.6 * uMood);",
            "  float lumW = dot(col, vec3(0.30, 0.59, 0.11));",
            /* the same hall in two lights: on easy a moonlit night, the shadows
               blue and never quite shut, a halo round everything bright; on
               hard the colour drains out */
            "  if (uMood < 0.0) {",
            "    vec3 halo = vec3(0.0);",
            "    for (int i = 0; i < 8; i++) {",
            "      float an = float(i) * 0.7854, rr = mod(float(i), 2.0) < 0.5 ? 0.010 : 0.022;",
            "      halo += texture2D(uTex, uv + vec2(cos(an), sin(an) * 1.6) * rr).rgb;",
            "    }",
            "    halo *= 0.125;",
            "    float lumH = dot(halo, vec3(0.30, 0.59, 0.11));",
            /* the tube on the desk stays green: it is what he walks towards */
            "    float tube = smoothstep(0.10, 0.34, col.g - col.r);",
            "    vec3 tale = mix(col, vec3(0.92, 1.00, 1.42) * lumW, 0.62 - 0.50 * tube) + vec3(0.25, 0.27, 0.48) * lumH + vec3(0.007, 0.009, 0.024);",
            "    col = mix(col, tale, -uMood);",
            "  } else if (uMood > 0.0) {",
            "    vec3 raw = mix(vec3(lumW), col, 0.62) * vec3(0.92, 1.00, 1.07);",
            "    col = mix(col, max(raw * 1.14 - 0.014, 0.0), uMood);",
            "  }",
            "  col = mix(col, vec3(lumW) * vec3(1.55, 1.12, 0.70) + vec3(0.060, 0.034, 0.012), uWarm * 0.6);",
            /* sitting down: the tube wakes, a dark teal swell from the middle. Not
               white: he has been in the dark all this time */
            "  if (uFlash > 0.0) {",
            "    float puls = min(uFlash, 1.0); puls *= puls * (3.0 - 2.0 * puls);",
            "    float beam = 0.75 + 0.25 * sin(vUV.y * 620.0 + uTime * 30.0);",
            "    col = mix(col, col * 0.45 + vec3(0.010, 0.150, 0.165) * beam * (1.15 - 1.6 * r2), puls);",
            "  }",
            "  col *= (1.0 - uFade);",          /* the cutscene closes on black */
            "  gl_FragColor = vec4(col, 1.0);",
            "}"
        ].join("\n");

        /* ---------- GL plumbing ------------------------------------ */
        function compile(gl, type, src) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
                throw new Error("shader: " + gl.getShaderInfoLog(sh));
            }
            return sh;
        }
        function link(gl, vsSrc, fsSrc, attrs) {
            const p = gl.createProgram();
            gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc));
            gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
                throw new Error("link: " + gl.getProgramInfoLog(p));
            }
            const o = { p: p, a: {}, u: {} };
            (attrs || []).forEach(function (n) { o.a[n] = gl.getAttribLocation(p, n); });
            const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
            for (let i = 0; i < n; i++) {
                const info = gl.getActiveUniform(p, i);
                o.u[info.name] = gl.getUniformLocation(p, info.name);
            }
            return o;
        }
        function buffer(gl, data) {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
            return b;
        }

        /* interleaved pos(3) + uv(2) */
        const QUAD_XY = [
            -0.5, -0.5, 0,  0, 0,   0.5, -0.5, 0,  1, 0,   0.5, 0.5, 0,  1, 1,
            -0.5, -0.5, 0,  0, 0,   0.5,  0.5, 0,  1, 1,  -0.5, 0.5, 0,  0, 1
        ];
        /* the floor of the hall as a sheet of nx × nz cells, 1 × 1 across */
        function makeSheet(nx, nz) {
            const o = [], v = function (i, k) { o.push(i / nx - 0.5, 0, k / nz - 0.5, i / nx, k / nz); };
            for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { v(i, k); v(i + 1, k); v(i + 1, k + 1); v(i, k); v(i + 1, k + 1); v(i, k + 1); }
            return o;
        }
        const QUAD_XZ = [
            -0.5, 0, -0.5,  0, 0,   0.5, 0, -0.5,  1, 0,   0.5, 0, 0.5,  1, 1,
            -0.5, 0, -0.5,  0, 0,   0.5, 0,  0.5,  1, 1,  -0.5, 0, 0.5,  0, 1
        ];
        function makeCube() {
            const f = [
                [[-0.5,-0.5, 0.5],[0.5,-0.5, 0.5],[0.5,0.5, 0.5],[-0.5,0.5, 0.5]],
                [[ 0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5],[ 0.5,0.5,-0.5]],
                [[-0.5,-0.5,-0.5],[-0.5,-0.5, 0.5],[-0.5,0.5, 0.5],[-0.5,0.5,-0.5]],
                [[ 0.5,-0.5, 0.5],[ 0.5,-0.5,-0.5],[ 0.5,0.5,-0.5],[ 0.5,0.5, 0.5]],
                [[-0.5, 0.5, 0.5],[ 0.5, 0.5, 0.5],[ 0.5,0.5,-0.5],[-0.5,0.5,-0.5]],
                [[-0.5,-0.5,-0.5],[ 0.5,-0.5,-0.5],[ 0.5,-0.5,0.5],[-0.5,-0.5,0.5]]
            ];
            const uv = [[0,0],[1,0],[1,1],[0,1]], out = [];
            f.forEach(function (q) {
                [0, 1, 2, 0, 2, 3].forEach(function (i) {
                    out.push(q[i][0], q[i][1], q[i][2], uv[i][0], uv[i][1]);
                });
            });
            return out;
        }

        /* A cylinder (inner = 0) or a thick ring lying along X, outer radius
           0.5, depth 1: scaled and put flush on a side wall, it is a dial, a
           bezel, a bolt head or a recessed button. Same pos+uv layout. */
        function makeRound(inner, segs) {
            const out = [];
            const v = function (x, r, a) { out.push(x, Math.cos(a) * r, Math.sin(a) * r, 0, 0); };
            const quad = function (p) { [0, 1, 2, 0, 2, 3].forEach(function (i) { v(p[i][0], p[i][1], p[i][2]); }); };
            for (let i = 0; i < segs; i++) {
                const a = i / segs * Math.PI * 2, b = (i + 1) / segs * Math.PI * 2;
                quad([[-0.5, 0.5, a], [0.5, 0.5, a], [0.5, 0.5, b], [-0.5, 0.5, b]]);
                if (inner > 0) quad([[-0.5, inner, a], [0.5, inner, a], [0.5, inner, b], [-0.5, inner, b]]);
                [-0.5, 0.5].forEach(function (x) { quad([[x, inner, a], [x, 0.5, a], [x, 0.5, b], [x, inner, b]]); });
            }
            return out;
        }

        /* ---------- scene constants -------------------------------- */
        const TERMINAL = [2.35, 0, -7.4];      // ahead and to the right, as briefed
        /* The door is set into the north wall, so its z tracks the room
           depth — move the wall in the config and the door moves with it. */
        const DOOR     = [0.0, 0, -23.6];
        /* The two pylons /dev/lamp1 and /dev/lamp2 are standing out there
           in the dark from the first frame — unlit, unmentioned, and
           invisible until the player finds the service that owns them. */
        const PYLON1   = [-4.6, 0, -13.2];
        const PYLON2   = [ 4.8, 0, -19.4];
        /* Pylon 03 stands by the desk on lamp0 — the one he left burning
           (plate.pylon3). Three pylons in the config, three on the floor. */
        const PYLON3   = [ 3.95, 0, -8.75];
        /* Two instruments bolted to the side walls. They exist so the
           interlock puzzle cannot be solved from the chair: the numbers
           they carry are generated per run and written down nowhere else,
           so the only way to learn them is to stand up and walk over.
           Both sit well south of the barrier plane (z = -17.9) — they have
           to be readable while the partition is still up, because reading
           them is what lowers it. */
        const GAUGE1   = [-7.55, 0, -11.0];   // west wall: pressure dial
        const GAUGE2   = [ 7.55, 0, -15.0];   // east wall: vent rating plate
        const FUSEBOX  = [ 5.20, 0,   2.05];  // south wall, behind the desk: four notches (05e-secret.js)
        /* What the west wall stands on (05e-secret.js, Table). The hall was four
           metres wider once; the table stayed where it was, and the wall was put
           down across it. At 16 m its end sticks out of the concrete with a pen
           on it, at 20 all of it is in the room. NOOK is where [E] works: at the
           wall while there is a wall, at the drawing once there is none. */
        const TABLE    = { x0: -9.76, x1: -7.46, z: -1.30, w: 0.80, y: 0.76, sheet: -8.92, was: 8, stool: [-8.12, -0.42] };
        const NOOK     = [-7.45, 0, TABLE.z];
        /* CYCLE 42 only (opts.cycle, 05i-cycle42.js): the calibration cabinet by
           the east wall, in the far corner. The hall was wider when it was put
           there; at 16 m it is behind the concrete. Its middle, on the floor */
        const NICHE    = [10.60, 0, -21.40];
        const nicheStands = function () { return !!opts.cycle && wstate.room.w >= opts.cycle.width - 0.01; };
        const SEAT     = [2.47, 1.34, -6.42]; // eye pose when working the desk
        const EYE_H    = 1.62;
        const REACH    = 2.15;                 // interact radius

        /* Everything in the void the player can walk up to and press E on.
           `gate` is consulted by the demo — a pylon that is switched off is
           just a cold pole in the dark and offers nothing. */
        const TARGETS = [
            { id: "terminal", pos: TERMINAL, reach: 2.15 },
            { id: "pylon1",   pos: PYLON1,   reach: 2.60 },
            { id: "pylon2",   pos: PYLON2,   reach: 2.60 },
            { id: "pylon3",   pos: PYLON3,   reach: 1.90 },
            { id: "gauge1",   pos: GAUGE1,   reach: 2.40 },
            { id: "gauge2",   pos: GAUGE2,   reach: 2.40 },
            { id: "fusebox",  pos: FUSEBOX,  reach: 2.10 },
            { id: "nook",     pos: NOOK,     reach: 2.10 },
            { id: "niche",    pos: NICHE,    reach: 2.30, on: nicheStands },
            { id: "door",     pos: DOOR,     reach: 3.20 }
        ];
        let enabled = {
            terminal: true, pylon1: false, pylon2: false, pylon3: false,
            gauge1: false, gauge2: false, fusebox: false, nook: false, door: false
        };
        const SEAT_TIME = 0.55;                // seconds to sit down / stand up
        const DUST_N   = 260;

        /* Solid things on the floor plan, as circles. The radius is the
           drawn footprint's half-diagonal plus a body radius, so the player
           stops in FRONT of a pylon instead of putting his eye through the
           post. Until now only the desk pushed at all — the pylons and the
           wall instruments were drawn solid and walked straight through.

           The door is deliberately not in this list: the ending walks the
           camera through it (stepCutscene), and a collider there would stop
           the last beat of the episode dead. */
        const BODY_R = 0.42;
        const SOLIDS = [
            { p: TERMINAL, hx: 0.80 + 0.34, hz: 0.43 + 0.34 },     // desk, tower and bezel: a box, as drawn
            { p: PYLON1,   r: 0.55 + BODY_R },    // 0.78 base plate
            { p: PYLON2,   r: 0.55 + BODY_R },
            { p: PYLON3,   r: 0.55 + BODY_R },
            { p: GAUGE1,   r: 0.31 + BODY_R },    // housing is 0.62 deep
            { p: GAUGE2,   r: 0.31 + BODY_R },
            { p: [(TABLE.x0 + TABLE.x1) / 2, 0, TABLE.z], hx: (TABLE.x1 - TABLE.x0) / 2 + 0.34, hz: TABLE.w / 2 + 0.34 },
            { p: [TABLE.stool[0], 0, TABLE.stool[1]], r: 0.20 + BODY_R },
            { p: NICHE, hx: 0.25 + 0.34, hz: 0.52 + 0.34, on: nicheStands }
        ];

        /* Push a point out of every solid it is inside. Safe when the point
           is ALREADY deep inside one, which is the case the old code got
           wrong: `(nx - TERMINAL[0]) / (dTerm || 1)` is not an escape, it is
           a snap to the collider's own centre. Here the escape direction is
           the way he came in (the seed is last frame's position), and if even
           that is degenerate it is due south — a fixed fallback, because a
           direction picked per frame would buzz the camera between two
           answers instead of resolving. */
        function pushOut(px, pz, seedX, seedZ) {
            for (let i = 0; i < SOLIDS.length; i++) {
                const s = SOLIDS[i];
                if (s.on && !s.on()) continue;
                const ox = px - s.p[0], oz = pz - s.p[2];
                if (s.hx) {
                    /* out by the nearest side: he slides along it */
                    const inX = s.hx - Math.abs(ox), inZ = s.hz - Math.abs(oz);
                    if (inX <= 0 || inZ <= 0) continue;
                    if (inX < inZ) px = s.p[0] + (ox < 0 ? -s.hx : s.hx);
                    else pz = s.p[2] + (oz < 0 ? -s.hz : s.hz);
                    continue;
                }
                const d = Math.hypot(ox, oz);
                if (d >= s.r) continue;
                let ux, uz;
                if (d > 1e-4) { ux = ox / d; uz = oz / d; }
                else {
                    const bx = seedX - s.p[0], bz = seedZ - s.p[2];
                    const bl = Math.hypot(bx, bz);
                    if (bl > 1e-4) { ux = bx / bl; uz = bz / bl; }
                    else { ux = 0; uz = 1; }        // due south, always
                }
                px = s.p[0] + ux * s.r;
                pz = s.p[2] + uz * s.r;
            }
            return [px, pz];
        }

        /* ---------- module state ----------------------------------- */
        let gl = null, canvas = null, raf = 0, running = false;
        let progScene, progGlow, progPuff, progDust, progPost;
        let bufQuadXY, bufQuadXZ, bufCube, bufDust, bufDisc, bufRing, bufHoop, bufWide, bufSheet, discN = 0, ringN = 0, hoopN = 0, sheetN = 0;
        let fbo = null, fboTex = null, fboDepth = null, fboW = 0, fboH = 0;
        let cbLost = null, cbRestore = null;

        const cam = { x: 0, y: EYE_H, z: 0, yaw: 0, pitch: 0, roll: 0, bob: 0, bobPitch: 0, fov: 1.15 };
        /* the dazed walk: velocity with inertia, a barely-there slow drift,
           slow breathing. No bounce, no sway, no roll. */
        const BOB_AMP = 0.012, BREATH_W = 2 * Math.PI * 0.28;
        const HALL_SPEED = 2.4;          // m/s, at a walk
        const nod = { x: 0, v: 0 };
        const gait = { phase: 0, k: 0, rate: 1, vx: 0, vz: 0, y: 0, breath: 0, run: 0 };
        /* Shift, or the stick pulled over its rim: he runs, in the hall and
           on the bridge. Not in the corridor: he has only just got to his
           feet there, and it is said and shown at a walk. `gait.run` is how
           much of a run it is right now, 0 … 1: he breaks into it and falls
           out of it, he does not switch */
        const RUN = 1.75;                // times the walking speed
        const RUN_STRIDE = 1.3;          // of which this much is the longer step, the rest is the quicker one
        function wantsToRun() { return !pro.active && !!(input.keys.ShiftLeft || input.keys.ShiftRight || input.run); }
        /* THE controls, the corridor's and the hall's alike: the hand turns
           the head, the keys (or the pad) walk him where the head looks */
        function lookAbout(lookX, lookY) {
            cam.yaw = wrapYaw(cam.yaw - lookX);          // round and round: no stops, only folded into −π…π
            cam.pitch = clampPitch(cam.pitch - lookY);
        }
        function wantsToWalk() {
            const k = input.keys;
            return !!(k.KeyW || k.KeyA || k.KeyS || k.KeyD || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight ||
                      Math.hypot(input.f, input.s) > 0.05);
        }
        function walkAbout(speed, dt, soft) {
            const k = input.keys;
            let f = input.f, s = input.s;
            if (k.KeyW || k.ArrowUp)    f += 1;
            if (k.KeyS || k.ArrowDown)  f -= 1;
            if (k.KeyD || k.ArrowRight) s += 1;
            if (k.KeyA || k.ArrowLeft)  s -= 1;
            const mag = Math.hypot(f, s);
            if (mag > 1) { f /= mag; s /= mag; }
            gait.run = damp(gait.run, speed > 0 && mag > 0.05 && wantsToRun() ? 1 : 0, 6, dt);
            speed *= 1 + (RUN - 1) * gait.run;
            const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
            /* a tenth of a second to get going and to stop: weight, not mud */
            const rate = soft || (mag > 0.05 ? 9 : 11);
            gait.vx = damp(gait.vx, (-sy * f + cy * s) * speed, rate, dt);
            gait.vz = damp(gait.vz, (-cy * f - sy * s) * speed, rate, dt);
            return mag > 0.05;
        }
        /* exponential approach, the same at any frame rate */
        function damp(from, to, rate, dt) { return from + (to - from) * (1 - Math.exp(-rate * dt)); }
        const input = { f: 0, s: 0, run: false, look: [0, 0], keys: Object.create(null) };
        let opts = {};
        let t0 = 0, tNow = 0, wake = 0, flash = 0, arrived = false, locked = false;
        let walked = 0;                  // metres covered on foot, for the report

        /* mirror of VoidOS.world — the scene never writes to it, it only
           renders whatever the operating system currently believes */
        let wstate = {
            fog: 0.11, corruption: 0, door: "loop", alice: false,
            lamps: { lamp0: true, lamp1: false, lamp2: false },
            /* anomalies written into the room by the player's own code */
            glitches: { dup: 0, loop: 0, flicker: 0, ghost: 0, drift: 0 },
            /* The architecture itself, driven from /etc/void.conf. These
               defaults have to match VoidOS's fresh world: the player is
               standing in the room a good while before the OS boots and
               starts pushing updates, and the barrier is part of what he
               is meant to see when he opens his eyes. */
            room: { w: 16, d: 26, h: 5, barrier: 4 },
            /* the pylons while they do not all hold (Anchors.HALL, 05g-run.js) */
            fault: false, soft: false, bound: null, sunk: null, swim: 0, lean: 0
        };

        /* Fixed offsets, not random per frame — a duplicate door has to
           stay where it appeared, or it reads as flicker instead of as a
           second door. Deterministic, and exactly as long as the caps. */
        const DUP_OFFSETS = [
            [ 3.9, 0,  1.6, -0.22], [-4.4, 0,  2.4,  0.31],
            [ 1.8, 0, -3.1,  0.12], [-2.2, 0, -4.0, -0.40],
            [ 6.2, 0, -1.2,  0.55]
        ];
        /* ---------- what is on the other side ----------------------
           The sector past the north wall is gone: the floor tore off at the
           threshold and what is left of it is still falling. Same rule as
           the anomalies (docs/ARCHITECTURE.md, "Аномалии мира") — nothing
           here allocates a buffer, every draw is bufCube / bufQuadXZ /
           bufQuadXY with another matrix. Fixed tables, not per-frame
           randomness, so the drop is the same place every time you look.
           [dx, y, dz relative to the wall plane, rotY, rotX, sx, sy, sz] */
        /* torn conduit hanging out of the lip. [dx, ytop, dz, rotZ, len, seed] */

        const GHOST_OFFSETS = [
            [ 5.6, 0, -11.0], [-7.8, 0,  -9.2],
            [ 2.9, 0, -20.4], [-3.4, 0, -13.7]
        ];
        /* what is on screen of world.warm and room.height: both ease */
        let warmK = 0, hNow = 5, bareK = 0;
        /* On hard the wire stays, and there is more of it with every record. At
           medium it is a glimpse every dozen seconds: seen, and gone. */
        function bareNow(t) {
            if (!(opts.mood < 1)) return bareK;
            const p = (t + 5) % 13;
            return p < 1.6 ? bareK * Math.sin(p / 1.6 * Math.PI) : 0;
        }
        /* The walls travel: a new width or length in /etc/void.conf is where they
           are going, and wstate.room is where they are. At once only when nobody
           is there to see it: a saved game being opened, a scene that owns the
           hall. A beat holds them until the camera is on them (vo.holdRoom). */
        let roomGo = null, roomLive = 0;
        function roomTo(w, d) {
            const rm = wstate.room, at = roomGo || { w: rm.w, d: rm.d };
            if (w === at.w && d === at.d) return;
            if (roomLive < 1.5 || cut.active || bridge.active || pro.active || wk.active) { roomGo = null; rm.w = w; rm.d = d; return; }
            const far = Math.max(Math.abs(w - rm.w) / 2, Math.abs(d - rm.d));
            roomGo = { w: w, d: d, fw: rm.w, fd: rm.d, t: 0, dur: Math.max(1.4, Math.min(3.4, 1.0 + far * 0.8)) };
        }
        function stepWalls(dt) {
            roomLive += pro.active || wk.active ? 0 : dt;
            if (!roomGo || vo.holdRoom) return;
            const g = roomGo, rm = wstate.room;
            g.t += dt;
            const k = beatEaseInOut(g.t / g.dur);
            rm.w = g.fw + (g.w - g.fw) * k;
            rm.d = g.fd + (g.d - g.fd) * k;
            if (g.t >= g.dur) { rm.w = g.w; rm.d = g.d; roomGo = null; flash = Math.max(flash, 0.12); }
            syncGeometry();
        }
        function stepRoom(dt) {
            stepWalls(dt);
            stepPane(dt);
            const to = wstate.warm && !bridge.active ? 1 : 0;
            warmK = vo.warm != null ? vo.warm : damp(warmK, to, 1.6, dt);
            if (Math.abs(warmK - to) < 0.004 && vo.warm == null) warmK = to;
            const h = vo.h != null ? vo.h : wstate.room.h;
            hNow = Math.abs(h - hNow) < 0.01 ? h : damp(hNow, h, 1.5, dt);
            bareK = damp(bareK, wstate.bare || 0, 0.7, dt);
            stepKnock(dt);
            stepVent(dt);
            stepFloor(dt);
        }

        /* ---------- a hall that is not held ------------------------------
           Between the waking of the pylons and the last name in his list.
             sag   the floor goes down round a pylon that was left out
             swim  medium: slow swells under the whole of it, but for the
                   desk, the walls and the place he would trip over nothing
             lean  hard: the hall lies over to one side
           All of it is drawn: the feet keep their pace and the mouse its
           axes. Into a hollow he walks down, the swells do not rock him. */
        const HOLLOW = [{ r: 3.2, d: 0.85 }, { r: 3.2, d: 0.85 }, { r: 1.22, d: 0.26 }];      // pylon 3 stands by the desk
        const HEEL = 0.080;                                    // radians: as far as it lies over
        const sagNow = [0, 0, 0], ringSpin = [0, 0, 0], pylonY = [0, 0, 0];
        let swimNow = 0, swimT = 0, leanNow = 0, headOut = 0;
        function stepFloor(dt) {
            for (let i = 0; i < 3; i++) {
                const to = vo.sunk ? vo.sunk[i] : (wstate.sunk ? wstate.sunk[i] : 0);
                sagNow[i] = damp(sagNow[i], to, vo.jolt ? 9 : 2.6, dt);
                if (Math.abs(sagNow[i] - to) < 0.002) sagNow[i] = to;
                ringSpin[i] += dt * (0.9 + i * 0.25) * (1 + (vo.race || 0) * 9);
            }
            const sw = vo.swim != null ? vo.swim : wstate.swim, ln = vo.lean != null ? vo.lean : wstate.lean;
            swimNow = damp(swimNow, sw, 1.5, dt); if (Math.abs(swimNow - sw) < 0.002) swimNow = sw;
            leanNow = damp(leanNow, ln, 1.5, dt); if (Math.abs(leanNow - ln) < 0.0005) leanNow = ln;
            swimT += dt;
            headOut = rbeat.active && !rbeat.free ? rbeat.pull || 0 : damp(headOut, 0, 6, dt);
        }
        /* the shader's bendAt, for the three things that stand on it */
        function smooth(a, b, v) { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); }
        function sagAt(x, z) {
            if (!sagNow[0] && !sagNow[1] && !sagNow[2]) return 0;
            let y = 0;
            [PYLON1, PYLON2, PYLON3].forEach(function (p, i) {
                if (sagNow[i]) y -= HOLLOW[i].d * sagNow[i] * (1 - smooth(0.50, HOLLOW[i].r, Math.hypot(x - p[0], z - p[2])));
            });
            return y * smooth(0, 1.2, wstate.room.w / 2 - Math.abs(x)) * smooth(0, 1.2, z + wstate.room.d - 2.4);
        }
        function floorAt(x, z) {
            const step = smooth;
            let y = sagAt(x, z);
            if (swimNow > 0.001) {
                const rm = wstate.room;
                const calm = step(0, 2.4, rm.w / 2 - Math.abs(x)) * step(0, 2.4, z + rm.d - 2.4) * step(0, 2.4, 2.4 - z) * step(1.2, 3.2, Math.hypot(x - TERMINAL[0], z - TERMINAL[2]));
                y += swimNow * calm * (0.11 * Math.sin(x * 0.85 + z * 0.35 + swimT * 0.9) + 0.08 * Math.sin(z * 0.62 - x * 0.30 - swimT * 0.7));
            }
            return y;
        }
        /* The hall as it lies: everything in it, turned as one round the spot he
           stands on. Not a tilt of his head: he looks north and it lies to one
           side, he looks along the slope and it runs downhill. In the chair he
           lies over with it, so the monitor stays square to him. */
        function hallView(view) {
            const a = HEEL * leanNow * Math.max(1 - seated, headOut);
            if (Math.abs(a) < 0.0004) return view;
            return mMul(view, mMul(mMul(mTranslate(cam.x, 0, cam.z), mRotZ(a)), mTranslate(-cam.x, 0, -cam.z)));
        }

        /* ---------- the exhaust ------------------------------------------
           One air handler across the hall, hung from the beam between the desk
           and the partition: a steel box with three fans side by side in its
           front plate, and a duct from its back into the north wall. Straight
           on to the chair, so the three can be told apart and counted. The
           lamp's current is theirs too: on hard, when the light is on and it
           seems to be over, they turn over the wrong way.
             off    no current
             back   the wrong way round
             pull   the right way
             hard   back, and harder: a repair that made it worse
             race   back, past their limit, until the breaker goes
           Which way they blow is seen by the cloth strips on the grilles, and
           by a pilot lamp over each. With the current on, a cold service light
           burns inside the box: the blades go round dark against it. The scene only turns them; whether they
           turn is VoidOS's (world.vent). */
        const VBOX = { x: 0.52, z: -11.4, w: 4.95, d: 1.0, h: 1.36, gap: 1.6, dia: 1.12 }, PUFFS = 6;
        const FAN_X = [-1, 0, 1].map(function (k) { return VBOX.x + k * VBOX.gap; });
        const FAN_V = { off: 0, back: -5.4, pull: 3.4, hard: -12, race: -27 };
        const FAN_C = { back: [0.95, 0.10, 0.07], pull: [0.22, 1.0, 0.78], hard: [1.0, 0.10, 0.06], race: [1.0, 0.09, 0.05] };
        /* cold vapour on the floor (nobody has it now, 05g-run.js), soot under the ceiling (hard) */
        const MIST_C = [0.150, 0.198, 0.232], SOOT_C = [0.138, 0.146, 0.158];
        function smokeColor() {
            const c = wstate.mist ? MIST_C : SOOT_C, k = wstate.mist ? 1 : 1 - 0.45 * smokeNow;      // the thicker the soot, the less light in it
            return [c[0] * k, c[1] * k, c[2] * k];
        }
        /* where the box hangs under a ceiling of this height: { y of its middle, scale } */
        function ventBox(hh) {
            const k = Math.max(0, Math.min(1, (hh - 0.525 - 1.95) / VBOX.h));
            return { k: k, y: hh - 0.525 - VBOX.h * k / 2 };
        }
        const ventFits = function (zN) { return VBOX.z - VBOX.d - 0.8 > zN; };        // a hall made shorter in the conf
        const fans = [0, 1, 2].map(function (i) { return { a: i * 0.7, v: 0, puff: i * 0.31, out: 0, mode: "off", lit: 0, lift: 0 }; });
        let smokeNow = 0;
        function stepVent(dt) {
            const to = vo.smoke != null ? vo.smoke : (wstate.smoke || 0);
            smokeNow = vo.smoke != null ? to : damp(smokeNow, to, 1.4, dt);
            fans.forEach(function (f, i) {
                f.mode = (vo.fans && vo.fans[i]) || wstate.vent || "off";
                /* a heavy wheel: it takes a second to be stopped and turned back */
                f.v = damp(f.v, FAN_V[f.mode] || 0, f.mode === "race" ? 1.5 : (f.mode === "off" ? 1.1 : 2.6), dt);
                f.a = (f.a + f.v * dt) % (Math.PI * 2);
                f.puff += Math.max(-0.9, Math.min(1.2, -f.v * 0.055)) * dt;          // out of the head, or back into it
                const blows = f.v < -0.6 ? Math.min(1.35, -f.v / 7) : (f.v > 0.6 ? Math.min(1, smokeNow * 3) : 0);
                f.out = damp(f.out, blows, 1.7, dt);
                f.lit = damp(f.lit, f.mode === "off" ? 0 : 1, 9, dt);
                /* the strips: 1 straight out into the hall, 0 hanging, below 0 held to the grille */
                f.lift = damp(f.lift, f.v < 0 ? Math.min(1, -f.v / 5) : -0.10 * Math.min(1, f.v / 3), 3.2, dt);
            });
        }
        /* the height its edge is at: the lower one of the soot, the upper one of the vapour */
        function smokeEdge() { return wstate.mist ? -0.55 + 3.30 * smokeNow : hNow + 0.7 + (0.15 - hNow - 0.7) * smokeNow; }
        /* what is left of a light seen through the smoke (the shader's own sum,
           once per lamp instead of once per pixel) */
        function smokeThrough(p) {
            if (smokeNow < 0.004) return 1;
            const yl = smokeEdge();
            let k = 0;
            for (let i = 0; i < 4; i++) {
                const u = Math.max(0, Math.min(1, (cam.y + (p[1] - cam.y) * (i + 0.5) * 0.25 - yl + 0.80) / 1.7));
                k += u * u * (3 - 2 * u) * 0.25;
            }
            if (wstate.mist) k = 1 - k;
            return Math.exp(-Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z) * k * (0.20 + 0.42 * smokeNow));
        }
        let seated = 0, seatTarget = 0, standPose = null;
        /* svc start on a lamp whose power is cut: the bulb catches for
           LAMP_FAIL seconds, stutters and drops (VoidOS lampFail). */
        const LAMP_FAIL = 0.6;
        const lampFailT = { lamp1: 0, lamp2: 0 };
        /* How far each partition panel has sunk, 0 (up) … 1 (in the floor).
           The interlock used to pop all four out of existence in a frame;
           now they go down on hydraulics, one after another, in ~2.4 s. */
        const barrierSunk = [0, 0, 0, 0];
        const BARRIER_SPEED = 0.9;        // of a panel's height per second: all four down in ~2.2 s

        /* ---------- the room's own geometry, from /etc/void.conf ----------
           The walls are drawn from wstate.room, but the things bolted to
           them were constants for a 16 × 26 room: change room.width and
           the gauges hung in the air, change room.depth and the door, the
           sign and the far pylon floated in the fog past a wall that had
           moved. Every wall-anchored point is rewritten in place here (the
           arrays are shared with TARGETS and SOLIDS, so those follow). */
        function syncGeometry() {
            const rm = wstate.room;
            const hw = rm.w / 2, zN = -rm.d + 2.4;
            DOOR[2] = zN;                                   // set into the north wall
            GAUGE1[0] = -hw + 0.45;                         // on the west wall
            GAUGE2[0] =  hw - 0.45;                         // on the east wall
            /* south of the partition plane (zN + 5.2), north of the desk */
            const southMost = -9.2, northMost = zN + 6.4;
            GAUGE1[2] = Math.max(northMost, Math.min(southMost, -11.0));
            GAUGE2[2] = Math.max(northMost, Math.min(southMost, -15.0));
            PYLON1[0] = Math.max(-hw + 1.2, -4.6);
            PYLON1[2] = Math.max(northMost, Math.min(southMost, -13.2));
            PYLON2[0] = Math.min(hw - 1.2, 4.8);
            PYLON2[2] = zN + 4.2;                           // behind the partition, before the door
            NOOK[0] = Math.max(TABLE.sheet, Math.min(TABLE.x1, -hw + 0.4));
            NICHE[0] = Math.max(11, hw) - 0.15 - 0.25;      // its back to the wall, once the wall has let it out
            NICHE[2] = zN + 2.2;
        }
        let screenSrc = null, screenTex = null, screenDirty = false;
        /* the thing the anomaly count summons */
        const ent = { alive: false, x: DOOR[0], z: DOOR[2], t: 0 };

        /* The scripted ending. While `active`, the player has no input and
           the camera follows this timeline instead. Everything is driven
           off one clock so the beats cannot drift apart. */
        const cut = {
            active: false, t: 0, fade: 0, onBeat: null, onDone: null,
            from: null, faceYaw: 0, beats: {}
        };
        const CUT_END = 7.6;

        function playCutscene(opts) {
            opts = opts || {};
            cut.active = true;
            cut.t = 0;
            cut.fade = 0;
            cut.beats = {};
            cut.onBeat = opts.onBeat || null;
            cut.onDone = opts.onDone || null;
            cut.from = { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch };
            /* One yaw for the whole scene. The fall used to re-derive it from
               cut.from.yaw, which snapped the view back to wherever the player
               happened to be looking when he pressed E — a hard jump on the
               most dramatic beat if he approached the door from the side. */
            cut.faceYaw = Math.atan2(-(DOOR[0] - cam.x), -((DOOR[2] + 1.15) - cam.z));
            /* exitPointerLock does not drop the lock synchronously, so the
               mouse keeps banking look until pointerlockchange fires — and
               step() has already handed the camera to stepCutscene. */
            resetInput();
            dropLock();
        }

        /* ---------- THE CORRIDOR: the ending, on his own feet --------------
           Past the opened airlock the building seems to go on: 14 m of dark
           concrete with a dim doorway at the far end. At 7.5 m the airlock
           slams behind him and he turns to it. The lock is feeding itself
           from the floor's power: the demo runs that exchange (06-demo.js,
           playEnding), moving the camera with endShot() and draining the
           bridge with setPower(1 … 0) — the lamps brown out, the cracks
           spread, the tremor grows. endCue("fall") and the floor is gone.
           Beats go to opts.onBeat: "onBridge", "slam", "talk", "crack",
           "fall", "black"; onDone at the end. */
        const BRIDGE_LEN = 14, BRIDGE_W = 2.6, BRIDGE_SLAM_AT = 7.5, BRIDGE_TILE = 1.0;
        const BRIDGE_WAIT = 45;               // s — if he stalls out there, the door decides
        const BRIDGE_TALK = 60;               // s — the floor does not wait for a voice that never came
        const bridge = {
            active: false, t: 0, beats: {}, onBeat: null, onDone: null,
            slamT: -1, shot: null, power: 1, powerT: 1, cues: {}, hold: null, wire: false,
            fallT: -1, fade: 0, vy: 0, shut: 0, tiles: []
        };
        function playBridge(o) {
            o = o || {};
            bridge.active = true; bridge.t = 0; bridge.beats = {};
            bridge.onBeat = o.onBeat || null; bridge.onDone = o.onDone || null;
            bridge.slamT = -1; bridge.shot = null; bridge.power = 1; bridge.powerT = 1; bridge.cues = {}; bridge.hold = null; bridge.wire = false;
            bridge.fallT = -1; bridge.fade = 0; bridge.vy = 0; bridge.shut = 0;
            bridge.tiles = [];
            for (let i = 0; i < BRIDGE_LEN / BRIDGE_TILE; i++) bridge.tiles.push({ y: 0, vy: 0, drop: false, spin: 0 });
            Object.keys(enabled).forEach(function (k) { enabled[k] = false; });
            guideId = "bridge";
        }
        /* "fall": the last word has been said */
        function endCue(name) { bridge.cues[name] = true; }
        /* how much power the bridge has left, 1 … 0; it gets there in ~1 s */
        function setPower(k) { bridge.powerT = Math.max(0, Math.min(1, +k || 0)); }
        /* where he looks: "door" (the shut airlock), "lock" (closer, at the
           bolt bar), "floor" (between his feet), "gap" (down, past his toes) */
        function endShot(name, dur) {
            const h = bridge.hold;
            if (!h) return;
            const zN = -wstate.room.d + 2.4;
            const step = { door: 0, lock: 1.5, floor: 1.5, gap: 1.5 }[name] || 0;
            const eye = [h.x * (step ? 0.4 : 1), EYE_H, Math.min(zN - 3.2, h.z + step)];
            const at = name === "floor" ? [eye[0] * 0.5, 0, eye[2] + 1.15]
                     : (name === "gap" ? [eye[0], 0, eye[2] + 0.55]
                     : [DOOR[0], name === "lock" ? 1.62 : 1.75, zN - 0.2]);
            const a = beatLookAngles(eye, at);
            const from = { x: h.x, y: h.y, z: h.z, yaw: h.yaw, pitch: h.pitch };
            bridge.shot = { from: from, to: { x: eye[0], y: eye[1], z: eye[2], yaw: beatNearYaw(from.yaw, a.yaw), pitch: a.pitch },
                            k: 0, dur: Math.max(0.05, dur || 1) };
        }
        function bbeat(name) {
            if (bridge.beats[name]) return;
            bridge.beats[name] = true;
            if (bridge.onBeat) { try { bridge.onBeat(name); } catch (e) {} }
        }
        /* true while the ending owns the camera (the turn and the fall) */
        function stepBridge(dt) {
            bridge.t += dt;
            const zN = -wstate.room.d + 2.4;
            const p = zN - cam.z;                                  // metres past the airlock
            if (p > 0.4) bbeat("onBridge");
            /* by distance, or — if he stands there hesitating — by time.
               Never while he is still in the room. */
            if (bridge.slamT < 0 && p > 0.4 && (p >= BRIDGE_SLAM_AT || bridge.t > BRIDGE_WAIT)) { bridge.slamT = 0; bbeat("slam"); }
            if (bridge.slamT < 0) return false;
            if (!bridge.hold) {
                bridge.hold = { x: cam.x, y: cam.y, z: cam.z,
                                yaw: Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)), pitch: cam.pitch };
                resetInput();
            }
            bridge.slamT += dt;
            bridge.shut = Math.min(1, bridge.shut + dt * 5.5);     // it comes down fast
            const h = bridge.hold;
            if (bridge.fallT < 0) {
                /* the leaf comes down behind him: he turns to it */
                if (bridge.slamT > 0.35 && !bridge.beats.turned) { bridge.beats.turned = true; endShot("door", 1.25); }
                if (bridge.slamT > 1.35) bbeat("talk");
                const sh = bridge.shot;
                if (sh) {
                    sh.k = Math.min(1, sh.k + dt / sh.dur);
                    const e = sh.k * sh.k * (3 - 2 * sh.k), a = sh.from, b = sh.to;
                    ["x", "y", "z", "yaw", "pitch"].forEach(function (p) { h[p] = a[p] + (b[p] - a[p]) * e; });
                    if (sh.k >= 1) bridge.shot = null;
                }
                bridge.power += (bridge.powerT - bridge.power) * Math.min(1, dt * 2.2);
                /* the floor holds; the tremor grows as the power goes */
                const amp = (1 - bridge.power) * 0.013 + Math.max(0, 0.5 - bridge.slamT) * 0.07;
                cam.x = h.x + Math.sin(bridge.t * 31) * amp;
                cam.y = h.y + Math.sin(bridge.t * 47 + 1) * amp + Math.sin(bridge.t * BREATH_W) * 0.005;
                cam.z = h.z;
                cam.yaw = h.yaw; cam.pitch = h.pitch;
                cam.roll = Math.sin(bridge.t * 0.9) * 0.006;
                if (!bridge.cues.fall && bridge.slamT < BRIDGE_TALK) return true;
                bridge.fallT = 0; bridge.vy = 0; bridge.wire = true;
                bbeat("crack");
                for (let i = 0; i < bridge.tiles.length; i++) {
                    const tl = bridge.tiles[i];
                    tl.drop = true; tl.vy = -Math.random() * 1.4;
                }
                bbeat("fall");
            }
            for (let i = 0; i < bridge.tiles.length; i++) {
                const tl = bridge.tiles[i];
                tl.vy -= GRAVITY * 0.7 * dt; tl.y += tl.vy * dt; tl.spin += dt * (0.8 + (i % 3) * 0.5);
            }
            /* the fall: gravity, the head going over, a slow tumble */
            bridge.fallT += dt;
            const ft = bridge.fallT;
            bridge.vy -= GRAVITY * dt;
            cam.y += bridge.vy * dt;
            cam.pitch = Math.max(-1.25, cam.pitch - dt * (0.45 + ft * 0.35));
            cam.roll += dt * (0.30 + ft * 0.22);
            cam.yaw += Math.sin(ft * 2.1) * dt * 0.3;
            if (ft > 2.3) { bridge.fade = Math.min(1, (ft - 2.3) / 1.0); bbeat("black"); }
            if (ft > 3.5) {
                bridge.active = false;
                cam.x = 0; cam.y = EYE_H; cam.z = 0; cam.pitch = 0; cam.roll = 0;
                const done = bridge.onDone;
                bridge.onDone = null;
                if (done) { try { done(); } catch (e) {} }
            }
            return true;
        }

        function beat(name) {
            if (cut.beats[name]) return;
            cut.beats[name] = true;
            if (cut.onBeat) { try { cut.onBeat(name); } catch (e) {} }
        }

        /* smoothstep so the walk starts and stops without a snap */
        function ss(a, b, x) {
            const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return k * k * (3 - 2 * k);
        }

        function stepCutscene(dt) {
            cut.t += dt;
            const t = cut.t, f = cut.from;
            const wantYaw = cut.faceYaw;

            /* --- 0.0 → 1.85 : he walks up to the frame and STOPS ---
               He stops short now. The old timeline walked him straight
               through in one motion, so the drop arrived before the player
               had ever seen the edge — which, with 36 metres of lit floor
               visible through the doorway, is exactly why the fall read as a
               hole in the collision instead of as the end of the floor. */
            if (t < 1.85) {
                const k = ss(0, 1.85, t);
                const tx = DOOR[0], tz = DOOR[2] + 1.15;
                cam.x = f.x + (tx - f.x) * k;
                cam.z = f.z + (tz - f.z) * k;
                cam.y = f.y + (1.62 - f.y) * k + Math.sin(t * 6.2) * 0.045 * k;
                cam.yaw   = f.yaw + (wantYaw - f.yaw) * k;
                cam.pitch = f.pitch * (1 - k);
                if (t > 0.15) beat("walk");
                if (t > 1.55) beat("threshold");
            }
            /* --- 1.85 → 2.95 : he looks down. this is the whole fix ---
               1.1 seconds of nothing but the torn lip and what is under it.
               The player gets to know before he does. */
            else if (t < 2.95) {
                const k = ss(1.85, 2.95, t);
                cam.x = DOOR[0];
                cam.z = (DOOR[2] + 1.15) - k * 0.42;
                cam.y = 1.62 - k * 0.05;
                cam.yaw   = wantYaw;
                cam.pitch = -0.82 * k;
                if (t > 2.05) beat("edge");
            }
            /* --- 2.95 → 3.45 : he lifts his eyes and steps anyway --- */
            else if (t < 3.45) {
                const k = ss(2.95, 3.45, t);
                cam.z = (DOOR[2] + 0.73) - k * 1.35;
                cam.y = 1.57 - 0.10 * k - 0.10 * k * k;
                cam.yaw   = wantYaw;
                cam.pitch = -0.82 * (1 - k) - 0.10 * k;
                beat("cry");                       // Alice sees it before he does
            }
            /* --- 3.45 → 6.4 : the fall --- */
            else if (t < 6.4) {
                const k = t - 3.45;
                cam.z = (DOOR[2] - 0.62) - k * 0.55;
                cam.y = 1.37 - 4.9 * k * k;        // gravity, more or less
                /* he tumbles: the plating he was standing on swings overhead */
                cam.pitch = -0.10 + Math.min(1.10, k * 0.90);
                cam.yaw   = wantYaw + Math.sin(k * 2.3) * 0.35;
                beat("fall");
            }
            /* --- 6.4 → 7.6 : out --- */
            else {
                cut.fade = Math.min(1, (t - 6.4) / 1.0);
                beat("black");
            }

            if (t >= CUT_END) {
                cut.active = false;
                /* Put the camera back somewhere legal before anyone else gets
                   a frame. The fall ends 48 m under the floor, and the only
                   reason that has never been seen is that onDone happens to
                   stop the render loop — ordering luck, not design. */
                cam.x = f.x; cam.y = EYE_H; cam.z = f.z;
                cam.pitch = 0;
                resetInput();
                const done = cut.onDone;
                cut.onDone = null;
                if (done) { try { done(); } catch (e) {} }
            }
        }

        /* ============================================================
           THE PROLOGUE — a corridor of memory, then the floor
           ------------------------------------------------------------
           The second floor of the Base, the way his head gives it back to
           him: a corridor that is being written as he goes. 12 m ahead a
           section compiles out of the dark — mesh, cubes flying in, then
           walls, a runner on the floor, a door; 4–5 m behind him sections
           crack and pour into the abyss, so if he turns round there is no
           floor to go back to.

           He comes to sitting against the wall (PRO_WAKE), stands up, and
           the walk is his: W / ↑ / the stick, forty metres of it, and quiet:
           a voice far ahead, his steps, and three closed bedrooms on the way
           (PRO_DOORS): a leaf set into the wall in its frame, an enamel
           plate screwed to the leaf at eye level. The name on a plate can
           be read for half a second after he looks at it — then it comes
           apart under his eyes (proNames) and a doorway he used to know
           stands open and warm for a moment.

           The last door is his own; the plate on it is burnt out: no name,
           in any language, ever. The corridor ends there: past it is only
           wire. Up to that door the head and the legs are the player's, as
           in the hall; at it the scene is played for him (pro.hold): his legs
           stop, his eyes go to the plate, he takes half a step to it. The two
           of them talk, his head follows the talk (proShot) — the demo drives
           that through opts.onPrologue — and on proCue("fall") the whole
           corridor goes.
           The camera drops for a second, then the room with the terminal:
           he is on his back, and the wake sequence below takes over.

           Every piece is bufCube / bufQuadXY with a matrix, as everywhere
           else in this file; the plates and the open doorways are small
           canvas textures (signTex).
           ============================================================ */
        const PRO_SEC = 4.0;                 // a section is 4 m long
        const PRO_W = 2.6, PRO_H = 3.0;      // inside width and height
        const PRO_AHEAD = 11.5;              // compile this far ahead…
        const PRO_BEHIND = 4.5;              // …break this far behind
        const PRO_COMPILE = 1.4;             // seconds from wire to walls
        const PRO_LOST = 14;                 // s without getting any further: the hint comes back
        const PRO_LAST = 11;                 // past his own door the corridor is never finished
        /* section, wall (-1 left, 1 right), leaf colour, what is by it */
        const PRO_DOORS = [
            { key: "jack",  sec: 3, side: -1, c: [0.200, 0.100, 0.082], by: "boots" },
            { key: "jason", sec: 5, side:  1, c: [0.088, 0.118, 0.158], by: "case" },
            { key: "zoum",  sec: 8, side: -1, c: [0.158, 0.138, 0.098], by: "books" },
            { key: "own",   sec: 10, side: 1, c: [0.120, 0.125, 0.130] }
        ];
        PRO_DOORS.forEach(function (d) { d.z = -PRO_SEC * d.sec; });
        const PRO_OWN = PRO_DOORS[3];
        const PRO_STOP = PRO_OWN.z + 1.15;   // from here the two of them talk
        const PRO_END = PRO_OWN.z - 0.55;    // and here the corridor ends: the wire past it is not to be walked on
        const PRO_LAMPS = [-1, 1, 3, 5, 8, 10];   // sections with a ceiling lamp; the fourth is failing
        /* a door: the opening in the wall, how deep the leaf sits, its plate */
        const DOOR_GAP = 1.12, DOOR_H = 2.14, DOOR_IN = 0.09;
        const PLATE_W = 0.66, PLATE_H = 0.215, PLATE_Y = 1.60;
        const PLATE_NEAR = 4.5;              // m: from here the name can be made out…
        const PLATE_SIDE = 0.80;             // rad: …at the edge of his eye too
        const PLATE_CONE = 16 * Math.PI / 180;   // …and only looked at like this does it start to go
        const PLATE_CLEAR = 0.85;            // s of being looked at before the letters come apart
        const PLATE_BREAK = 0.14;            // s it takes to go
        const ROT_DOOR = 1.15;               // s his door takes to come apart, from the plate outwards…
        const ROT_FLOOR = [0.70, 1.75];      // …and the floor after it, the slab under his feet last
        const ROT_CELL = 0.26;               // m: the size of what falls out of them
        const PRO_WARM_T = 1.4;              // the open doorway lasts this long (s)
        const PRO_WAKE = 5.4;                // slumped at the wall → on his feet (s)
        const PRO_SPEED = 1.7;               // m/s: unsteady, slower than in the hall
        const PRO_STRIDE = 0.81;             // metres per step: one every 0.60 s
        const PRO_EYE = EYE_H - 0.06;        // stooped
        const PRO_FALL_T = 1.12;             // how long the drop lasts (s)
        const PRO_FALL_G = 12.5;             // m/s²: a little more than the Earth's, so the stomach knows
        const GRAVITY = 9.81;                // m/s² — the fall and the debris both
        const PRO_BLACK = 1.4;               // black before the room opens (s)…
        const PRO_BLACK_MAX = 7;             // …and no longer than this, whatever is being said
        /* local part list of a section: x, y, z, sx, sy, sz, rotZ, colour, what it is, wall side */
        const PRO_PARTS = [
            [0, -0.10, 0, PRO_W + 0.6, 0.20, PRO_SEC, 0, [0.17, 0.17, 0.18], "floor"],
            [0, 0.006, 0, 1.10, 0.012, PRO_SEC, 0, [0.20, 0.075, 0.065], "floor"],          // the runner
            [-(PRO_W / 2 + 0.15), PRO_H / 2, 0, 0.30, PRO_H, PRO_SEC, 0, [0.19, 0.185, 0.18], "wall", -1],
            [ (PRO_W / 2 + 0.15), PRO_H / 2, 0, 0.30, PRO_H, PRO_SEC, 0, [0.19, 0.185, 0.18], "wall", 1],
            [-(PRO_W / 2 - 0.02), 0.52, 0, 0.05, 1.04, PRO_SEC, 0, [0.125, 0.115, 0.105], "wall", -1],   // panelling
            [ (PRO_W / 2 - 0.02), 0.52, 0, 0.05, 1.04, PRO_SEC, 0, [0.125, 0.115, 0.105], "wall", 1],
            [0, PRO_H + 0.12, 0, PRO_W + 0.6, 0.24, PRO_SEC, 0, [0.13, 0.13, 0.135], "ceil"],
            [ (PRO_W / 2 - 0.22), PRO_H - 0.14, 0, 0.16, 0.16, PRO_SEC, 0, [0.12, 0.13, 0.14], "ceil"],    // a pipe
            [ (PRO_W / 2 - 0.44), PRO_H - 0.10, 0, 0.09, 0.09, PRO_SEC, 0, [0.17, 0.10, 0.07], "ceil"],
            /* a rib at the joint: two pillars and a beam */
            [-(PRO_W / 2 - 0.05), PRO_H / 2, PRO_SEC / 2 - 0.12, 0.16, PRO_H, 0.22, 0, [0.15, 0.15, 0.16], "wall"],
            [ (PRO_W / 2 - 0.05), PRO_H / 2, PRO_SEC / 2 - 0.12, 0.16, PRO_H, 0.22, 0, [0.15, 0.15, 0.16], "wall"],
            [0, PRO_H - 0.07, PRO_SEC / 2 - 0.12, PRO_W, 0.20, 0.22, 0, [0.15, 0.15, 0.16], "ceil"]
        ];
        /* the same section with a doorway cut into one wall: that wall and its
           panelling become a piece on each side of the opening and a lintel */
        function proCut(side) {
            const out = [], long = (PRO_SEC - DOOR_GAP) / 2, off = DOOR_GAP / 2 + long / 2;
            PRO_PARTS.forEach(function (p) {
                if (p[9] !== side) { out.push(p); return; }
                [-off, off].forEach(function (z) { const q = p.slice(); q[2] = z; q[5] = long; out.push(q); });
                if (p[4] === PRO_H) out.push([p[0], (PRO_H + DOOR_H) / 2, 0, p[3], PRO_H - DOOR_H, DOOR_GAP, 0, p[7], "wall", side]);
            });
            return out;
        }
        const PRO_CUT = { "-1": proCut(-1), "1": proCut(1) };
        function doorAt(i) { return PRO_DOORS.filter(function (d) { return d.sec === i; })[0] || null; }

        const pro = {
            active: false, t: 0, walked: 0, phase: 0, stepN: 0, side: 1,
            warm: 0, fallT: -1, blackT: -1, fade: 0,
            moveK: 0, wakeT: 0, up: false,
            secs: {}, shards: [], brokeTo: -99, seen: [], names: [], hinted: false,
            warmN: -1, warmT: 0, hold: null, doorT: 0, rotT: -1, rot: null
        };
        /* the wake sequence on the floor of the room */
        const WK_UP = 12.2;                  // on his feet
        const WK_END = 15.6;                 // …and has looked round, when nobody directs him
        const WK_LOST = 60;                  // held, and never directed: he is let go all the same
        const DUTY_LAMP = 0.32;              // the overhead lamp on duty, as a light (uI2 while pylon 2 is off)
        const WK_POS = [0.6, -4.2];          // a few steps from the desk
        const wk = { active: false, t: 0, beats: {}, held: false };

        function proEmit(name, data) { if (opts.onPrologue) { try { opts.onPrologue(name, data || {}); } catch (e) {} } }
        function prand(i, k) { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }

        /* ---- the signs: what is written on things, as canvas textures ----
           plate      an enamel name plate, white on dark
           burnt      the same plate after the fire took the middle of it:
                      soot, a melted hole, stumps of strokes that were never
                      letters — there is no name here to recover
           room       a doorway open onto a lamp-lit room, someone in it
           gauge/valve  the engraved labels of the two wall instruments      */
        const signs = {};
        function signTex(key, w, h, paint) {
            const old = signs[key];
            if (old) return old;
            const cv = document.createElement("canvas");
            cv.width = w; cv.height = h;
            const g = cv.getContext("2d");
            paint(g, w, h);
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
            [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
             [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) {
                gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]);
            });
            signs[key] = tex;
            return tex;
        }
        function enamel(g, w, h) {
            const b = g.createLinearGradient(0, 0, 0, h);
            b.addColorStop(0, "#3a4146"); b.addColorStop(0.5, "#23282c"); b.addColorStop(1, "#1a1e21");
            g.fillStyle = b; g.fillRect(0, 0, w, h);
            g.strokeStyle = "#8d8674"; g.lineWidth = h * 0.035;
            g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
            [[0.10, 0.5], [1, 0.5]].forEach(function (p, i) {
                g.fillStyle = "#a39a84"; g.beginPath();
                g.arc(i ? w - h * 0.19 : h * 0.19, h * p[1], h * 0.045, 0, 7); g.fill();
            });
        }
        /* paint into a sign that already exists: the plates change as he looks */
        function signPaint(key, w, h, paint) {
            const tex = signTex(key, w, h, function () {});
            const cv = signPaint.cv || (signPaint.cv = document.createElement("canvas"));
            cv.width = w; cv.height = h;
            paint(cv.getContext("2d"), w, h);
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
            gl.activeTexture(gl.TEXTURE0);
            return tex;
        }
        /* A name coming apart: k 0 (whole) … 1 (nothing left to read). The
           letters go in their own order — first one is a wrong sign, then
           blocks, then the strips of the plate slide past each other — and
           what stays is ██░█: something was written here. */
        const RUIN = "█▓░█▒", WRONG = "#%&¦/";
        function ruinName(text, k, tick) {
            return text.split("").map(function (ch, i) {
                const at = 0.10 + 0.62 * prand(i + text.length * 7, 17);
                if (k < at) return ch;
                if (k < at + 0.14) return WRONG[Math.floor(prand(i + tick, 5) * WRONG.length)];
                if (k < 0.96) return RUIN[Math.floor(prand(i * 3 + tick, 9) * RUIN.length)];
                return RUIN[Math.floor(prand(i * 5 + text.length, 13) * RUIN.length)];
            }).join("");
        }
        function brokenPlate(key, text, k, tick) {
            return signPaint("name:" + key, 512, 160, function (g, w, h) {
                enamel(g, w, h);
                g.textAlign = "center"; g.textBaseline = "middle";
                let px = 98;
                do { g.font = "bold " + px + "px 'Arial Narrow', Arial, sans-serif"; px -= 4; }
                while (g.measureText(text).width > w * 0.74 && px > 30);
                /* k -1: not yet. Letters out of focus, the width of a name and no more */
                if (k < 0) {
                    g.fillStyle = "rgba(243,234,210,0.05)";
                    for (let i = 0; i < 26; i++) {
                        const a = i * 2.4, r = 5 + i * 0.75;
                        g.fillText(text, w / 2 + Math.cos(a) * r * 1.5, h * 0.54 + Math.sin(a) * r);
                    }
                    return;
                }
                const now = ruinName(text, k, tick), y = h * 0.54;
                const live = k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
                if (live > 0.05) {                       // the colours part before the letters do
                    g.fillStyle = "rgba(255,60,60," + 0.55 * live + ")"; g.fillText(now, w / 2 - 9 * live, y);
                    g.fillStyle = "rgba(70,230,255," + 0.55 * live + ")"; g.fillText(now, w / 2 + 9 * live, y);
                }
                g.fillStyle = k >= 1 ? "rgba(196,186,160,0.78)" : "#f3ead2";
                /* one width for every state, or the ruins would jump about */
                const wide = g.measureText(now).width, max = w * 0.78;
                g.save(); g.translate(w / 2, y); if (wide > max) g.scale(max / wide, 1); g.fillText(now, 0, 0); g.restore();
                const strips = k > 0 ? 9 : 0;
                for (let i = 0; i < strips; i++) {
                    const sy = Math.floor(h * (0.16 + 0.68 * prand(i + tick, 3))), sh = 3 + Math.floor(12 * prand(i, 7 + tick));
                    const dx = Math.round((prand(i + tick, 11) - 0.5) * (k >= 1 ? 16 : 70 * live + 8));
                    try { g.drawImage(g.canvas, 30, sy, w - 60, sh, 30 + dx, sy, w - 60, sh); } catch (e) {}
                }
            });
        }
        function burntTex() {
            return signTex("burnt", 512, 160, function (g, w, h) {
                enamel(g, w, h);
                /* stumps of strokes at the very edges: ink, not letters */
                g.fillStyle = "rgba(226,214,186,0.75)";
                for (let i = 0; i < 26; i++) {
                    const x = w * (0.13 + 0.74 * prand(i, 3)), top = prand(i, 5) > 0.5;
                    const edge = Math.abs(x / w - 0.5) * 2;
                    g.fillRect(x, top ? h * 0.27 : h * (0.74 - 0.10 * prand(i, 7)), 3 + 9 * prand(i, 9) * edge, h * (0.03 + 0.09 * prand(i, 11) * edge));
                }
                /* soot, then the melted middle, then the bare hot metal */
                for (let i = 0; i < 34; i++) {
                    const x = w * (0.5 + (prand(i, 21) - 0.5) * 0.78), y = h * (0.5 + (prand(i, 23) - 0.5) * 0.8), r = h * (0.18 + 0.42 * prand(i, 25));
                    const s = g.createRadialGradient(x, y, 0, x, y, r);
                    s.addColorStop(0, "rgba(7,5,4,0.62)"); s.addColorStop(1, "rgba(7,5,4,0)");
                    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
                }
                for (let i = 0; i < 9; i++) {
                    const x = w * (0.22 + 0.07 * i), r = h * (0.10 + 0.15 * prand(i, 31));
                    g.fillStyle = "#050403"; g.beginPath();
                    g.ellipse(x, h * (0.5 + (prand(i, 33) - 0.5) * 0.22), r * 1.5, r, prand(i, 35) * 3, 0, 7); g.fill();
                }
                g.strokeStyle = "rgba(196,88,34,0.55)"; g.lineWidth = 2;
                for (let i = 0; i < 7; i++) {
                    let x = w * (0.18 + 0.1 * i), y = h * (0.36 + 0.28 * prand(i, 41));
                    g.beginPath(); g.moveTo(x, y);
                    for (let k = 0; k < 5; k++) { x += 14 * (prand(i, 50 + k) - 0.3); y += 16 * (prand(i, 60 + k) - 0.5); g.lineTo(x, y); }
                    g.stroke();
                }
            });
        }
        function roomTex(n) {
            return signTex("room:" + n, 256, 512, function (g, w, h) {
                const bg = g.createLinearGradient(0, 0, 0, h);
                bg.addColorStop(0, "#5c3416"); bg.addColorStop(0.45, "#b97331"); bg.addColorStop(1, "#4a2710");
                g.fillStyle = bg; g.fillRect(0, 0, w, h);
                const lamp = [[0.74, 0.30], [0.26, 0.34], [0.68, 0.42]][n];
                const l = g.createRadialGradient(w * lamp[0], h * lamp[1], 4, w * lamp[0], h * lamp[1], w * 0.95);
                l.addColorStop(0, "rgba(255,240,200,1)"); l.addColorStop(0.18, "rgba(255,206,130,0.85)"); l.addColorStop(1, "rgba(255,170,80,0)");
                g.fillStyle = l; g.fillRect(0, 0, w, h);
                g.filter = "blur(5px)";
                g.fillStyle = "rgba(48,22,10,0.78)";
                if (n === 0) { g.fillRect(0, h * 0.72, w * 0.42, h * 0.2); g.fillRect(w * 0.02, h * 0.20, w * 0.22, h * 0.16); }
                if (n === 1) { g.fillRect(w * 0.60, h * 0.60, w * 0.4, h * 0.05); g.fillRect(w * 0.70, h * 0.46, w * 0.16, h * 0.14); }
                if (n === 2) { for (let i = 0; i < 4; i++) g.fillRect(0, h * (0.24 + i * 0.13), w * 0.34, h * 0.022); g.fillRect(w * 0.05, h * 0.29, w * 0.22, h * 0.08); }
                /* whoever it was: a shape against the light, no face */
                const fig = [[0.42, 1.00, 0.02], [0.52, 1.06, -0.03], [0.50, 0.90, 0.04]][n];
                g.save();
                g.translate(w * fig[0], h * 0.97); g.rotate(fig[2]); g.scale(fig[1], fig[1]);
                g.fillStyle = "rgba(24,11,6,0.92)";
                g.beginPath(); g.ellipse(0, -h * 0.665, w * 0.105, h * 0.066, 0, 0, 7); g.fill();
                g.beginPath(); g.moveTo(-w * 0.19, -h * 0.55); g.quadraticCurveTo(0, -h * 0.63, w * 0.19, -h * 0.55);
                g.lineTo(w * 0.17, -h * 0.26); g.lineTo(w * 0.13, 0); g.lineTo(-w * 0.13, 0); g.lineTo(-w * 0.17, -h * 0.26); g.closePath(); g.fill();
                g.restore();
                g.filter = "none";
            });
        }
        function labelTex(id, lines) {
            return signTex("label:" + id + ":" + lines.join("|"), 512, 256, function (g, w, h) {
                const b = g.createLinearGradient(0, 0, w, h);
                b.addColorStop(0, "#b9b2a0"); b.addColorStop(1, "#8f8877");
                g.fillStyle = b; g.fillRect(0, 0, w, h);
                g.strokeStyle = "#3b382f"; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
                g.fillStyle = "#1d1b16"; g.textAlign = "center"; g.textBaseline = "middle";
                /* "#…" is the figure the plate exists for; the rest is small print */
                const size = lines.map(function (l) { return l.charAt(0) === "#" ? 104 : 32; });
                const sum = size.reduce(function (a, b) { return a + b; }, 0), air = (h - 44 - sum) / (lines.length + 1);
                let y = 22;
                lines.forEach(function (l, i) {
                    const text = l.replace(/^#/, "");
                    let px = size[i];
                    do { g.font = "bold " + px + "px 'Arial Narrow', Arial, sans-serif"; px -= 2; }
                    while (g.measureText(text).width > w * 0.88 && px > 14);
                    y += air + size[i] / 2;
                    g.fillText(text, w / 2, y);
                    y += size[i] / 2;
                });
            });
        }
        /* a sign on a quad: glow 0…1 is how much it is lit by its own lamp,
           burn 0…1 how much interference eats it */
        function drawSign(model, tex, glowK, burn) {
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(progScene.u.uSign, 2);
            gl.uniform1f(progScene.u.uSignGlow, glowK);
            gl.uniform1f(progScene.u.uSignBurn, burn || 0);
            drawSolid(model, 10, null, bufQuadXY, 6);
        }

        function proSection(i, born, solid) {
            if (pro.secs[i]) return pro.secs[i];
            const s = {
                i: i, zc: -PRO_SEC * i, born: born, state: solid ? "solid" : "wire",
                door: doorAt(i), lamp: PRO_LAMPS.indexOf(i) >= 0, brokeAt: 0, walls: true, sounded: !!solid, fly: []
            };
            /* the cubes that fly in while it compiles: target, start offset, spin */
            for (let k = 0; k < 18; k++) {
                s.fly.push([(prand(i, 10 + k) - 0.5) * PRO_W, prand(i, 30 + k) * PRO_H, (prand(i, 50 + k) - 0.5) * PRO_SEC,
                            (prand(i, 70 + k) - 0.5) * 7, (prand(i, 90 + k) - 0.3) * 5, -prand(i, 110 + k) * 7, prand(i, 130 + k) * 6]);
            }
            pro.secs[i] = s;
            return s;
        }
        /* a section goes: its pieces become flying shards; walls only, or all */
        function proBreak(s, wallsOnly) {
            if (!s || s.state === "gone" || s.state === "breaking") return;
            const parts = PRO_PARTS.filter(function (p) { return !wallsOnly || p[8] === "wall"; });
            const n = wallsOnly ? 22 : 34;
            for (let k = 0; k < n; k++) {
                if (pro.shards.length > 420) pro.shards.shift();
                const p = parts[k % parts.length];
                const x = p[0] + (Math.random() - 0.5) * p[3];
                pro.shards.push({
                    x: x, y: p[1] + (Math.random() - 0.5) * p[4], z: s.zc + p[2] + (Math.random() - 0.5) * p[5],
                    vx: Math.sign(x || 0.1) * (0.2 + Math.random() * 1.4), vy: -0.4 + Math.random() * 1.5,
                    vz: (Math.random() - 0.5) * 1.2 + (s.zc > cam.z ? 0.6 : -0.3),
                    rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
                    wx: (Math.random() - 0.5) * 7, wy: (Math.random() - 0.5) * 7, wz: (Math.random() - 0.5) * 7,
                    s: 0.16 + Math.random() * 0.42, c: p[7], t: 0, life: 2.6 + Math.random() * 1.4
                });
            }
            if (wallsOnly) s.walls = false;
            else { s.state = "breaking"; s.brokeAt = pro.t; }
            proEmit("shatter", { z: s.zc, near: Math.abs(s.zc - cam.z) < 9, walls: !!wallsOnly });
        }

        function proStart() {
            pro.active = true; pro.t = 0; pro.walked = 0; pro.phase = 0; pro.stepN = 0; pro.side = 1;
            pro.warm = 0; pro.moveK = 0; pro.wakeT = 0; pro.up = false;
            pro.fallT = -1; pro.blackT = -1; pro.fade = 0; pro.secs = {}; pro.shards = []; pro.brokeTo = -99;
            pro.seen = []; pro.names = PRO_DOORS.map(function () { return { look: 0, k: 0, tick: -1, lit: false }; });
            pro.hinted = false; pro.bobY = 0; pro.dazeDip = 0; pro.dazeRoll = 0; pro.warmN = -1; pro.warmT = 0; pro.hold = null; pro.doorT = 0; glance = null; pro.vy = 0;
            pro.rotT = -1; pro.rot = null;
            pro.sinkT = -1; pro.sinkRoll = 0; pro.wakeOk = false; pro.fallFrom = null; pro.shake = 0; pro.lostAt = 0; pro.lostT = 0;
            pro.x = 0; pro.swayX = 0;
            /* what is already there when he opens his eyes: two behind, four ahead */
            for (let i = -2; i <= 3; i++) proSection(i, -9, true);
            PRO_DOORS.forEach(function (d) { if (d !== PRO_OWN) brokenPlate(d.key, plateText(d), -1, 0); });
            proWakePose(0);
            proEmit("start");
        }
        function plateText(d) { return (opts.plates && opts.plates[d.key]) || d.key.toUpperCase(); }
        /* the corridor is over, and nothing of it goes on into the hall */
        function proEnd() {
            pro.active = false; pro.up = false; pro.hold = null; glance = null;
            pro.fallT = -1; pro.blackT = -1; pro.sinkT = -1; pro.fallFrom = null; pro.fade = 0; pro.shards = []; pro.secs = {}; pro.rotT = -1; pro.rot = null;
        }
        /* the camera is not his any more: straight to his feet in the room */
        function skipIntro() {
            if (!pro.active && !wk.active && !director) return;
            proEnd(); wk.active = false; director = null;
            wakeSkip();
            resetInput();
            grab();
        }
        /* sitting against the left wall, head on his knees → standing */
        function proWakePose(t) {
            const head = sm(1.0, 2.5, t), up = sm(2.7, PRO_WAKE - 0.2, t);
            const wob = Math.sin(up * Math.PI * 2.6) * (1 - up);
            cam.x = -0.72 * (1 - up) + wob * 0.05;
            cam.z = 0.8;
            cam.y = 0.62 + (PRO_EYE - 0.62) * up + Math.sin(t * 2.3) * 0.012 * (1 - 0.6 * up);
            cam.yaw = -0.42 * (1 - sm(1.2, 4.4, t)) + wob * 0.06;
            cam.pitch = -0.86 + 0.98 * head - 0.14 * up + Math.sin(t * 2.3 + 0.8) * 0.014;
            cam.roll = 0.24 * (1 - up) + wob * 0.11;
        }

        /* A look that something asks for while the head is his own: the other
           instrument while he speaks of it. Only the eyes, never the body, and
           never against the hand: as soon as the mouse says otherwise the look
           is over and does not come back for the head. A step (`still`) ends
           it too: he walks where he looks, and must not be steered. */
        let glance = null;
        function glanceAt(at, dur, still) {
            glance = { at: at, t: 0, k: 0, dur: Math.max(0.05, dur), hand: 0, still: !!still };
        }
        function stepGlance(dt, lookX, lookY) {
            const g = glance;
            if (!g) return;
            g.hand += Math.abs(lookX) + Math.abs(lookY);
            if (g.hand > 0.04 || (g.still && wantsToWalk())) { glance = null; return; }     // two degrees: a hand, not a tremor
            g.t += dt;
            const e = beatEaseInOut(Math.min(1, g.t / g.dur)), share = (e - g.k) / Math.max(1e-4, 1 - g.k);
            const a = beatLookAngles([cam.x, cam.y, cam.z], g.at());
            g.k = e;
            cam.yaw = wrapYaw(cam.yaw + wrapYaw(a.yaw - cam.yaw) * Math.min(1, share));
            cam.pitch = clampPitch(cam.pitch + (a.pitch - cam.pitch) * Math.min(1, share));
            if (g.t >= g.dur) glance = null;
        }
        /* ---- his own door: a scene, not a walk ------------------------------
           From PRO_STOP on neither the keys nor the hand steer him. His legs
           finish the step they are in, the head goes where proShot sends it,
           and the hand on the mouse is worth two degrees that go away again.
           Nothing here is given back to him: it ends in the fall. */
        const PRO_SWAY = 0.035;
        const PRO_GAZE = {
            plate: function () { return [1.38, PLATE_Y, PRO_OWN.z]; },
            /* where she is calling from: on along the corridor, into the wire */
            voice: function () { return [0.10, 1.62, cam.z - 6]; },
            leaf:  function () { return [1.36, 1.12, PRO_OWN.z - 0.30]; },       // the door itself, at the handle
            /* straight down before his toes, whichever way he is facing */
            floor: function () { return [cam.x - Math.sin(cam.yaw) * 0.6, 0, cam.z - Math.cos(cam.yaw) * 0.6]; }
        };
        function proShot(name, dur) {
            if (!pro.active || !pro.up || pro.fallT >= 0 || (name === "step" && !pro.hold)) return;
            const h = pro.hold || (pro.hold = { ox: 0, oy: 0, step: null });
            if (name === "step") {
                /* half a step to the door, the way he is facing */
                const at = PRO_GAZE.plate(), d = Math.hypot(at[0] - pro.x, at[2] - cam.z), k = Math.max(0, Math.min(0.34, d - 1.02)) / d;
                h.step = { x: pro.x, z: cam.z, dx: (at[0] - pro.x) * k, dz: (at[2] - cam.z) * k, t: 0, dur: dur || 1.1, foot: false };
                return;
            }
            if (!PRO_GAZE[name]) return;
            h.at = PRO_GAZE[name]();
            h.from = { yaw: wrapYaw(cam.yaw - h.ox), pitch: cam.pitch - h.oy };
            h.t = 0; h.dur = Math.max(0.05, dur || 0.7);
        }
        function stepHold(dt, lookX, lookY) {
            const h = pro.hold;
            h.ox = Math.max(-PRO_SWAY, Math.min(PRO_SWAY, h.ox - lookX * 0.12)); h.ox = damp(h.ox, 0, 2.2, dt);
            h.oy = Math.max(-PRO_SWAY, Math.min(PRO_SWAY, h.oy - lookY * 0.12)); h.oy = damp(h.oy, 0, 2.2, dt);
            h.t += dt;
            const e = beatEaseInOut(h.t / h.dur), a = beatLookAngles([cam.x, cam.y, cam.z], h.at);
            cam.yaw = wrapYaw(h.from.yaw + wrapYaw(a.yaw - h.from.yaw) * e + h.ox);
            cam.pitch = clampPitch(h.from.pitch + (a.pitch - h.from.pitch) * e + h.oy);
        }
        function stepHoldLegs(dt) {
            const w = pro.hold.step;
            if (!w || w.t >= w.dur) return;
            w.t = Math.min(w.dur, w.t + dt);
            const e = easeInOut(w.t / w.dur);
            pro.x = w.x + w.dx * e; cam.z = w.z + w.dz * e;
            pro.bobY = -0.022 * Math.sin(Math.PI * w.t / w.dur);
            if (!w.foot && w.t > w.dur * 0.62) { w.foot = true; pro.side = -pro.side; proEmit("step", { side: pro.side, n: ++pro.stepN, weight: 0.55 }); }
        }
        /* the slab has let go at one edge: a jolt, a step down, a list to the side */
        function stepSink(dt) {
            pro.shake = Math.max(0, pro.shake - dt * 0.8);
            const q = pro.shake * 0.014, t = pro.t;
            cam.x += Math.sin(t * 47) * q; cam.y += Math.sin(t * 61 + 1) * q;
            if (pro.sinkT < 0) return;
            pro.sinkT += dt;
            const d = Math.min(1, pro.sinkT / 0.11), after = Math.max(0, pro.sinkT - 0.11);
            cam.y -= 0.13 * d * d + 0.035 * after + 0.03 * Math.sin(after * 26) * Math.exp(-after * 7);
            cam.roll = pro.sinkRoll = pro.sinkRoll + (0.085 * d - pro.sinkRoll) * Math.min(1, dt * 16);
        }
        /* "crack": his door comes apart, and the floor after it (stepRot);
           "fall": what he stood on is gone;
           "wake": what is said over the black has been said */
        function proCue(name) {
            if (!pro.active) return;
            if (name === "wake") { pro.wakeOk = true; return; }
            if (pro.fallT >= 0) return;
            if (name === "crack") { if (pro.rotT < 0) { pro.rotT = 0; pro.shake = 0.7; } return; }
            if (pro.rotT < 0) pro.rotT = 0;
            pro.rotT = Math.max(pro.rotT, ROT_FLOOR[1]);
            pro.fallT = 0; pro.vy = -0.6;
            pro.fallFrom = { yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll, x: cam.x, z: cam.z };
            /* only the floor goes. The walls, the lamp and his door stay up
               there: getting smaller, they are what says "falling" */
            Object.keys(pro.secs).forEach(function (key) { proDropFloor(pro.secs[key]); });
            proEmit("fall");
        }
        /* His door and the floor in front of it: chunk by chunk they drop out
           of the mesh they were drawn on, and the mesh is all that stays. The
           door goes first, from the burnt plate outwards; the floor from the
           far edge in, the slab he is standing on last. */
        function proRotList() {
            const list = [], x = PRO_OWN.side * (PRO_W / 2 + DOOR_IN), c = ROT_CELL;
            for (let y = c / 2; y < DOOR_H; y += c) for (let z = -DOOR_GAP / 2 + c / 2; z < DOOR_GAP / 2; z += c) {
                const from = Math.hypot(y - PLATE_Y, z) / 1.7;
                list.push({ x: x, y: y, z: PRO_OWN.z + z, at: ROT_DOOR * Math.min(1, 0.12 + 0.72 * from + 0.16 * prand(y * 9, z * 7)), door: true });
            }
            for (let ix = -PRO_W / 2 + c / 2; ix < PRO_W / 2; ix += c) for (let z = -2.6; z < 2.2; z += c) {
                const from = Math.min(1, Math.hypot(ix - pro.x, z) / 2.6);
                list.push({ x: ix, y: -0.02, z: cam.z + z, at: ROT_FLOOR[0] + (ROT_FLOOR[1] - ROT_FLOOR[0]) * (0.72 - 0.66 * from + 0.16 * prand(ix * 11, z * 5)) });
            }
            return list;
        }
        function stepRot(dt) {
            if (pro.rotT < 0) return;
            if (!pro.rot) pro.rot = proRotList();
            pro.rotT += dt;
            const T = pro.rotT, S = PRO_OWN.side;
            pro.rot = pro.rot.filter(function (c) {
                if (T < c.at) return true;
                if (pro.shards.length > 420) pro.shards.shift();
                pro.shards.push({
                    x: c.x, y: c.y, z: c.z, vx: c.door ? -S * (0.3 + Math.random() * 0.9) : (Math.random() - 0.5) * 0.3,
                    vy: c.door ? Math.random() * 0.5 : -0.2 - Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.4,
                    rx: 0, ry: 0, rz: 0, wx: (Math.random() - 0.5) * 4, wy: (Math.random() - 0.5) * 3, wz: (Math.random() - 0.5) * 4,
                    s: ROT_CELL * (c.door ? 0.92 : 1.0), t: 0, life: 2.6, g: c.door ? 0.8 : 1.1,
                    c: c.door ? PRO_OWN.c : (Math.abs(c.x) < 0.55 ? [0.20, 0.075, 0.065] : [0.17, 0.17, 0.18])
                });
                return false;
            });
            /* the slab he is on starts to give before it is gone */
            if (pro.sinkT < 0 && T > ROT_FLOOR[1] - 0.42) { pro.sinkT = 0; pro.shake = 1; proEmit("sink"); }
        }
        /* how much of the door / of the floor by it is still there, 1 … 0 */
        function rotLeft(door) {
            if (pro.rotT < 0) return 1;
            return 1 - (door ? sm(0.04, ROT_DOOR, pro.rotT) : sm(ROT_FLOOR[0], ROT_FLOOR[1], pro.rotT));
        }
        function proDropFloor(s) {
            if (s.floor === false || s.state === "gone" || s.state === "breaking") return;
            s.floor = false;
            const near = Math.abs(s.zc - cam.z) < 7;
            for (let k = 0; k < (near ? 26 : 8); k++) {
                if (pro.shards.length > 420) pro.shards.shift();
                const x = (Math.random() - 0.5) * PRO_W, z = s.zc + (Math.random() - 0.5) * PRO_SEC;
                const late = Math.random() < 0.35;         // small stuff hangs back and goes past his face
                pro.shards.push({
                    x: x, y: -0.05 - Math.random() * 0.12, z: z,
                    vx: x * 0.5 + (Math.random() - 0.5) * 0.8, vy: -Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.9,
                    rx: Math.random() * 0.5, ry: Math.random() * 6, rz: Math.random() * 0.5,
                    wx: (Math.random() - 0.5) * 6, wy: (Math.random() - 0.5) * 4, wz: (Math.random() - 0.5) * 6,
                    s: late ? 0.04 + Math.random() * 0.09 : 0.14 + Math.random() * 0.44, c: Math.abs(x) < 0.5 ? [0.20, 0.075, 0.065] : [0.17, 0.17, 0.18], t: 0, life: 3,
                    g: late ? 0.35 + Math.random() * 0.5 : 1.3 + Math.random() * 0.5
                });
            }
            proEmit("shatter", { z: s.zc, near: near, walls: false });
        }

        function stepPrologue(dt, lookX, lookY) {
            pro.t += dt;
            const t = pro.t;
            Object.keys(pro.secs).forEach(function (key) {
                const s = pro.secs[key];
                if (s.state === "wire" && s.i < PRO_LAST && t - s.born >= PRO_COMPILE) s.state = "solid";
                if (s.state === "breaking" && t - s.brokeAt > 0.14) s.state = "gone";
            });

            /* --- the drop, then black, then the room --- */
            if (pro.fallT >= 0) {
                /* A body, not a camera move. The first quarter of a second he
                   still sees the slab go from under his feet; then he is on
                   his back in the air, and the hole with his door and the
                   lamp in it goes up and away. Then the ground: one frame of
                   it, black at once, nothing fades. */
                pro.fallT += dt;
                const T = pro.fallT, a = pro.fallFrom || (pro.fallFrom = { yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll, x: cam.x, z: cam.z });
                if (T < PRO_FALL_T) {
                    const over = sm(0.16, 0.62, T), away = sm(0, 0.8, T);
                    pro.vy -= PRO_FALL_G * dt;
                    cam.y += pro.vy * dt;
                    cam.x = a.x * (1 - 0.7 * away) + Math.sin(T * 43) * 0.012;
                    cam.z = a.z + 0.35 * away;
                    cam.pitch = a.pitch + (1.12 - a.pitch) * over + Math.sin(T * 37) * 0.012;
                    cam.yaw = a.yaw + 0.34 * away;
                    cam.roll = a.roll + 0.42 * Math.sin(Math.min(1, T / 0.9) * Math.PI) - 0.16 * over;
                } else if (pro.blackT < 0) {
                    pro.blackT = 0; pro.fade = 1;
                    proEmit("black");
                }
                stepRot(dt);
                stepShards(dt);
                if (pro.blackT >= 0) {
                    pro.blackT += dt;
                    if (pro.blackT >= PRO_BLACK && (pro.wakeOk || pro.blackT >= PRO_BLACK_MAX)) { proEnd(); wakeStart(); }
                }
                return;
            }

            /* --- coming to, and getting up: not his to steer yet --- */
            if (!pro.up) {
                pro.wakeT += dt;
                proWakePose(pro.wakeT);
                proEmit("rising", { t: pro.wakeT });
                if (pro.wakeT >= PRO_WAKE) {
                    pro.up = true;
                    handBack();                   // a key he is already holding counts
                    proEmit("up");
                    grab();
                }
                return;
            }

            /* --- the head and the legs: his, and the same as in the hall ---
               He goes where he looks. At the walls he slides along, at the
               end he comes to rest, and nothing said to him changes his pace. */
            if (!pro.hold) lookAbout(lookX, lookY);
            /* at his own door the key that brought him here has done its work:
               he slows to a stop by himself */
            if (walkAbout(pro.hold ? 0 : PRO_SPEED, dt, pro.hold ? 3 : 0) && !pro.hinted) { pro.hinted = true; proEmit("moving"); }
            const wasX = pro.x, wasZ = cam.z;
            pro.x = Math.max(-0.72, Math.min(0.72, pro.x + gait.vx * dt));
            let nz = cam.z + Math.max(gait.vz, (PRO_END - cam.z) * 3) * dt;
            /* behind him the floor is gone: stop short of the lip */
            if (pro.brokeTo > -90) nz = Math.min(nz, -PRO_SEC * pro.brokeTo - PRO_SEC / 2 - 0.55);
            cam.z = Math.min(nz, 1.6);
            const went = Math.hypot(pro.x - wasX, cam.z - wasZ) / Math.max(dt, 1e-3) / PRO_SPEED;       // what the legs did, not what the keys asked
            pro.moveK = damp(pro.moveK, Math.min(1, went), 6, dt);
            stepNames(dt);
            /* no nearer to the end for a while: say the way again */
            pro.lostT += dt;
            if (pro.lostT > PRO_LOST && !pro.hold) { pro.lostT = 0; proEmit("lost"); }
            if (pro.moveK > 0.03) {
                const before = Math.floor(pro.phase);
                pro.phase += dt * (PRO_SPEED / PRO_STRIDE) * pro.moveK * 0.86;
                /* how far he has come, not how much he has paced: the lines
                   and the end of the corridor hang on this */
                const far = 0.8 - cam.z;
                if (far > pro.walked) { pro.walked = far; if (far > pro.lostAt + 0.5) { pro.lostAt = far; pro.lostT = 0; } }
                if (Math.floor(pro.phase) !== before) {
                    pro.stepN++;
                    pro.side = -pro.side;
                    proEmit("step", { side: pro.side, n: pro.stepN, weight: pro.moveK });
                }
            }
            /* --- the body: one slow sine over two steps, damped, and breath.
               All of it eases with moveK, so starting and stopping never snap.
               The first metres are the worst: `weak` fades over ten of them.
               It moves the body under the head (bobPitch), never the head
               itself: where he looks is the hand's alone --- */
            const weak = 0.6 + 0.8 * Math.max(0, 1 - pro.walked / 10);
            pro.bobY = damp(pro.bobY, BOB_AMP * Math.sin(Math.PI * pro.phase) * pro.moveK, 6, dt);
            if (pro.hold) stepHoldLegs(dt);
            const swing = Math.sin(Math.PI * pro.phase);
            pro.swayX = damp(pro.swayX, 0.030 * weak * Math.sin(Math.PI * pro.phase * 0.5) * pro.moveK, 3, dt);
            cam.x = pro.x + pro.swayX;
            /* dazed: one leg lands heavier, the shoulders roll with it */
            pro.dazeDip = damp(pro.dazeDip || 0, -0.028 * weak * Math.pow(Math.abs(swing), 0.7) * (swing > 0 ? 1 : 0.5) * pro.moveK, 9, dt);
            pro.dazeRoll = damp(pro.dazeRoll || 0, 0.012 * weak * swing * pro.moveK + 0.004 * weak * Math.sin(t * 0.7), 5, dt);
            cam.y = PRO_EYE + pro.bobY + pro.dazeDip + Math.sin(t * BREATH_W) * 0.006 * weak;
            cam.bobPitch = -0.008 * pro.moveK + Math.sin(t * BREATH_W + 0.9) * 0.007 * weak + Math.sin(2 * Math.PI * pro.phase) * 0.004 * pro.moveK;
            cam.roll = pro.dazeRoll;
            if (pro.hold) stepHold(dt, lookX, lookY);
            stepRot(dt);
            stepSink(dt);

            /* --- the corridor writes itself ahead and falls apart behind --- */
            const here = Math.round(-cam.z / PRO_SEC);
            const ahead = Math.min(PRO_LAST, Math.ceil((-cam.z + PRO_AHEAD) / PRO_SEC));
            for (let i = here; i <= ahead; i++) {
                const s = proSection(i, t, false);
                if (!s.sounded && s.state === "wire") { s.sounded = true; proEmit("compile", { z: s.zc }); }
            }
            Object.keys(pro.secs).forEach(function (key) {
                const s = pro.secs[key];
                /* the near edge of the section is PRO_BEHIND behind him: it goes */
                if ((s.state === "solid" || s.state === "wire") && s.zc - PRO_SEC / 2 > cam.z + PRO_BEHIND) {
                    proBreak(s, false);
                    pro.brokeTo = Math.max(pro.brokeTo, s.i);
                }
            });

            /* --- the rooms he passes --- */
            PRO_DOORS.forEach(function (d, n) {
                if (d === PRO_OWN || pro.seen[n] || cam.z > d.z + 0.4) return;
                pro.seen[n] = true;
                proEmit("door", { n: n + 1, key: d.key, pos: [d.side * PRO_W / 2, 1.5, d.z] });
            });
            if (pro.warmN >= 0) {
                pro.warmT += dt;
                const w = pro.warmT / PRO_WARM_T;
                pro.warm = w >= 1 ? 0 : 0.85 * sm(0, 0.24, w) * (1 - sm(0.45, 1, w));
                if (w >= 1) pro.warmN = -1;
            }

            /* --- the end of the corridor --- */
            if (cam.z <= PRO_STOP && !pro.hold) {
                pro.warm = 0; pro.warmN = -1;
                proShot("plate", 1.5);
                proEmit("own-door");
            }
            /* nobody said it in time: the floor does not wait for ever */
            if (pro.hold && (pro.doorT += dt) > 45) proCue("fall");
            stepShards(dt);
        }

        /* The names. From afar a plate is a smear: something is written there.
           Closer it is a name, and it stays one until he looks: the count
           runs only while the plate is in the middle of his view (PLATE_CONE
           round the line of sight, nearer than PLATE_NEAR), and after
           PLATE_CLEAR of that the letters come apart in front of him. Looked
           away from, it waits. Once per door. */
        function plateSeen(d) {
            const dx = d.side * (PRO_W / 2 + DOOR_IN) - cam.x, dy = PLATE_Y - cam.y, dz = d.z - cam.z;
            const dist = Math.hypot(dx, dy, dz) || 1, cp = Math.cos(cam.pitch);
            const dot = (-Math.sin(cam.yaw) * cp * dx + Math.sin(cam.pitch) * dy - Math.cos(cam.yaw) * cp * dz) / dist;
            return { dist: dist, off: Math.acos(Math.max(-1, Math.min(1, dot))) };
        }
        function stepNames(dt) {
            PRO_DOORS.forEach(function (d, n) {
                const s = pro.names[n], sec = pro.secs[d.sec];
                if (d === PRO_OWN || !s || !sec || sec.state !== "solid" || s.k >= 1) return;
                if (s.k === 0) {
                    const eye = plateSeen(d);
                    if (!s.lit) {
                        if (eye.dist >= PLATE_NEAR || eye.off >= PLATE_SIDE) return;
                        s.lit = true;
                        brokenPlate(d.key, plateText(d), 0, 0);
                    }
                    if (eye.dist < PLATE_NEAR && eye.off < PLATE_CONE) s.look += dt;
                    if (s.look < PLATE_CLEAR) return;
                    proEmit("name", { n: n + 1, key: d.key, pos: [d.side * PRO_W / 2, PLATE_Y, d.z] });
                    pro.warmN = n; pro.warmT = -0.22;       // the doorway opens right after the last letter
                }
                s.k = Math.min(1, s.k + dt / PLATE_BREAK);
                const tick = s.k >= 1 ? 99 : Math.floor(s.k * PLATE_BREAK / 0.04);
                if (tick !== s.tick) { s.tick = tick; brokenPlate(d.key, plateText(d), s.k, tick); }
            });
        }

        function stepShards(dt) { stepBits(pro.shards, dt); }
        /* pieces of a floor or a wall on their way down */
        function stepBits(bits, dt) {
            for (let i = bits.length - 1; i >= 0; i--) {
                const s = bits[i];
                s.t += dt;
                if (s.t > s.life) { bits.splice(i, 1); continue; }
                s.vy -= GRAVITY * (s.g || 1) * dt;
                s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
                s.rx += s.wx * dt; s.ry += s.wy * dt; s.rz += s.wz * dt;
            }
        }

        /* ---- waking up on the floor --------------------------------------
           The body, each phase a smootherstep between poses, so nothing snaps:
              0.0–3.0   on his back, eyes on the ceiling, chest rising
              3.0–6.2   onto the right elbow, up to sitting
              4.6–8.6   sitting, the head hanging: his hands, the concrete
              8.0–12.2  up to full height, swaying, the head coming up last
           He gets up facing left, away from the desk, so the monitor is not
           in the picture yet. What he looks at after that belongs to his
           lines: held (wakeHold), he stands there until the demo directs him
           (wakeCutscene, 06-demo.js). With nobody to direct him he looks
           round by himself: left to the dark of the room, right to the desk.
           Either way he ends on wakeFace(). */
        function wakeStart() {
            wk.active = true; wk.t = 0; wk.beats = {}; wk.held = false;
            pro.fade = 0; pro.shards = []; pro.secs = {};
            cam.x = WK_POS[0]; cam.z = WK_POS[1]; cam.y = 0.22;
            cam.yaw = 0.15; cam.pitch = 1.42; cam.roll = 0.10;
            proEmit("wake-start");
        }
        function wakeBeat(name, at) {
            if (wk.t >= at && !wk.beats[name]) { wk.beats[name] = true; proEmit(name, { t: wk.t }); }
        }
        function sm(a, b, x) {
            const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return k * k * k * (k * (k * 6 - 15) + 10);        // smootherstep: no kink at either end
        }
        /* the last pose: on his feet, the head level, the hall ahead and the
           lit monitor a little to the right. Whoever gets him up (stepWake,
           wakeSkip, the demo's own shot) ends on it, and handBack() starts
           the player's yaw and pitch from it. */
        function wakeFace() {
            const dx = (TERMINAL[0] + 0.12) - WK_POS[0], dz = (TERMINAL[2] + 0.3) - WK_POS[1];
            return { x: WK_POS[0], y: EYE_H, z: WK_POS[1], yaw: Math.atan2(-dx, -dz) + 0.28, pitch: 0 };
        }
        function stepWake(dt) {
            wk.t += dt;
            const t = wk.t, face = wakeFace();
            const breath = Math.sin(t * 2.0);
            let x = WK_POS[0], y, yaw, pitch, roll;
            const k2 = sm(3.0, 6.2, t), k3 = sm(8.0, WK_UP, t);
            const bow = sm(4.6, 6.8, t) * (1 - sm(8.6, WK_UP, t));
            y = 0.22 + (0.72 - 0.22) * k2 + (EYE_H - 0.72) * k3;
            pitch = 1.42 + (0.06 - 1.42) * k2 + (-0.05 - 0.06) * k3 - 0.52 * bow;
            roll = 0.10 + (-0.24 - 0.10) * k2;
            /* the sway as he comes up: a dying wave back to level */
            roll = roll * (1 - k3) + Math.sin(k3 * Math.PI * 3) * 0.05 * (1 - k3);
            x += 0.16 * k2 * (1 - k3);
            yaw = 0.15 + 0.55 * k2 + 0.08 * k3;
            /* chest rising while he lies there, fading as he gets up */
            y += breath * 0.012 * (1 - k3);
            pitch += breath * (0.012 - 0.007 * k2);
            if (!wk.held) {
                const k4a = sm(WK_UP, WK_UP + 1.4, t), k4b = sm(WK_UP + 1.4, WK_UP + 3.0, t);
                yaw = yaw + (0.44 - yaw) * k4a;
                yaw = yaw + (face.yaw - yaw) * k4b;
                pitch = pitch + (face.pitch - pitch) * k4b;
            }
            cam.x = x; cam.z = WK_POS[1]; cam.y = y; cam.yaw = yaw; cam.pitch = pitch; cam.roll = roll;
            wake = 0.6 + 0.4 * Math.min(1, t / 5);   // the eyes adjust; the lids do the rest
            wakeBeat("gasp", 2.4); wakeBeat("elbow", 3.2); wakeBeat("palm", 4.3);
            wakeBeat("rise", 8.1); wakeBeat("look", WK_UP); if (!wk.held) wakeBeat("line", WK_UP + 1.6);
            if (opts.onWakeSeq) { try { opts.onWakeSeq(t); } catch (e) {} }
            if (t >= (wk.held ? WK_LOST : WK_END)) {
                handBack(face);
                resetInput();
                proEmit("ready");
            }
        }
        /* somebody will say where he looks once he is up */
        function wakeHold() { wk.held = true; }
        /* ?skipPrologue=1: straight to where the wake-up would have left him */
        function wakeSkip() {
            handBack(wakeFace());
        }

        /* ---- the shot: who has the camera, and the way back ----------------
           One state at a time (mode()):
             FREE_ROAM        the head and the feet are the player's
             CUTSCENE_LOCKED  a scene has the camera; the mouse is not even
                              listened to (onMouseMove, addLook), so there is
                              nothing left over to spend when it ends
             UI_MODAL         the pause menu, the desk
           The view matrix is yaw, then pitch, then roll (mView, 'YXZ'), all in
           radians, so the player's angles are the camera's own numbers. */
        const LENS = 1.15;                       // the vertical field of view, radians
        let director = null;
        function easeInOut(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
        /* move the camera to `to` (any of x y z yaw pitch) over `dur` seconds.
           His eyes have one lens: nothing in here zooms */
        function direct(to, dur, soft) {
            const from = { x: cam.x, y: cam.y, z: cam.z, yaw: wrapYaw(cam.yaw), pitch: cam.pitch, roll: cam.roll };
            glance = null;
            director = { from: from, to: Object.assign({}, from, { roll: 0 }, to), t: 0, dur: dur || 0, soft: !!soft };
        }
        function stepDirector(dt, t) {
            wk.active = false;
            director.t += dt;
            const u = director.dur > 0 ? Math.min(1, director.t / director.dur) : 1;
            const e = director.soft ? beatEaseInOut(u) : easeInOut(u), a = director.from, b = director.to;
            cam.x = a.x + (b.x - a.x) * e; cam.y = a.y + (b.y - a.y) * e; cam.z = a.z + (b.z - a.z) * e;
            cam.yaw = wrapYaw(a.yaw + wrapYaw(b.yaw - a.yaw) * e);
            cam.pitch = a.pitch + (b.pitch - a.pitch) * e;
            cam.roll = a.roll + (b.roll - a.roll) * e;
            /* he breathes while he looks: a held shot is not a photograph */
            const live = e;
            cam.y += Math.sin(t * 1.7) * 0.005 * live;
            cam.pitch += Math.sin(t * 1.7 + 0.9) * 0.0045 * live;
            cam.yaw = wrapYaw(cam.yaw + Math.sin(t * 0.61) * 0.006 * live);
            wake = 1;
        }
        /* true once the camera has got where it was sent */
        function settled() { return !!director && director.t > 0 && director.t >= director.dur; }
        /* THE way back to the player: every shot, the wake-up and the corridor
           end here, in one frame, before any input counts. The body stands,
           the roll and the lens are gone, yaw and pitch are the ones the
           camera is looking along, and what the hand did meanwhile is dropped
           (resetLook). */
        function handBack(p) {
            director = null; wk.active = false; glance = null;
            if (p) { cam.x = p.x; cam.z = p.z; cam.yaw = p.yaw; cam.pitch = p.pitch; }
            cam.y = EYE_H; cam.roll = 0; cam.bob = 0; cam.bobPitch = 0; cam.fov = LENS;
            cam.yaw = wrapYaw(cam.yaw); cam.pitch = clampPitch(cam.pitch);
            gait.vx = gait.vz = 0;
            wake = 1;
            resetLook();
        }
        /* the shot is over: from where the camera is, or — cut short — from
           where it was going */
        function release() {
            if (!director) return;
            handBack(settled() ? null : director.to);
            grab();
        }
        /* the face of a wall instrument: where the eyes go */
        function gaugeFace(id) {
            return id === "gauge1" ? [GAUGE1[0] - 0.30, 1.10, GAUGE1[2]] : [GAUGE2[0] + 0.30, 1.16, GAUGE2[2]];     // low, so the plate clears the caption
        }
        /* Reading something in the room: the head turns to it and stays there
           until release(). He reads from where he stands. An instrument seen
           from beside is edge on, so there he takes half a step round, and
           that is all the camera ever moves; the one across the hall is a
           turn of the head and nothing else. Without `dur` a turn takes as
           long as it is wide: 0.65 s for a glance, 1.9 for half a circle.
           Returns the seconds it will take. */
        /* where he stands and looks to have a thing in front of him, by its id */
        function poseAt(id) {
            let eye = [cam.x, EYE_H, cam.z], at;
            if (id === "gauge1" || id === "gauge2") {
                const g = id === "gauge1" ? GAUGE1 : GAUGE2, into = id === "gauge1" ? 1 : -1;
                at = gaugeFace(id);
                const off = Math.abs(cam.x - at[0]), along = cam.z - g[2];
                if (Math.hypot(cam.x - g[0], along) < 3 && (off < 1 || Math.abs(along) > off * 0.7)) {
                    const back = Math.max(off, 1.35);
                    eye = [at[0] + into * back, EYE_H, g[2] + Math.max(-back * 0.45, Math.min(back * 0.45, along))];
                }
            } else if (id === "fusebox") {
                eye = [FUSEBOX[0], EYE_H, 1.05];
                at = [FUSEBOX[0], 1.20, 2.25];
            } else if (id === "niche") {
                eye = [NICHE[0] - 1.45, EYE_H, NICHE[2] + 0.18];
                at = [NICHE[0] - 0.26, 1.34, NICHE[2]];                 // low, so the plate clears the caption
            } else if (id === "nook") {
                /* the end of the table while there is a wall across it; past the
                   wall, over the sheet, from the side it was drawn from */
                const open = NOOK[0] < TABLE.sheet + 0.05;
                eye = open ? [TABLE.sheet + 0.10, EYE_H, TABLE.z + 0.86] : [NOOK[0] + 1.25, EYE_H, TABLE.z + 0.62];
                at = open ? [TABLE.sheet + 0.04, TABLE.y, TABLE.z + 0.04] : [NOOK[0] - 0.3, 0.40, TABLE.z];         // low: the words go under it
            } else if (id === "sheet") {                        // bent over it
                eye = [TABLE.sheet + 0.02, 1.28, TABLE.z + 0.42];
                at = [TABLE.sheet, TABLE.y, TABLE.z + 0.16];
            } else if (id === "pane") {                         // up from the stool, at the wall
                eye = [TABLE.sheet + 0.66, 1.46, TABLE.z + 0.78];
                at = [-wstate.room.w / 2, 1.74, TABLE.z + 0.02];
            } else if (id === "lamp") {
                eye = [TABLE.sheet + 0.14, 1.46, TABLE.z + 0.78];
                at = [TABLE.sheet - 0.12, 1.02, TABLE.z - 0.20];
            } else if (id === "door") at = [DOOR[0], 1.6, DOOR[2]];
            else {
                const p = { pylon1: PYLON1, pylon2: PYLON2, pylon3: PYLON3 }[id];
                if (!p) return null;
                at = [p[0], 1.45, p[2]];
            }
            const a = beatLookAngles(eye, at);
            return { x: eye[0], y: eye[1], z: eye[2], yaw: a.yaw, pitch: a.pitch };
        }
        function focus(id, dur) {
            const p = poseAt(id);
            if (!p) return 0;
            const sec = dur || turnFor(p.yaw);
            direct(p, sec, true);
            return sec;
        }
        /* a head, not a turret: the wide turn is slower and has no rush in the middle */
        function turnFor(yaw) { return 0.65 + 1.25 * Math.abs(wrapYaw(yaw - cam.yaw)) / Math.PI; }
        /* he speaks of an instrument on his own feet: his eyes go to it, if
           the hand and the legs leave them to (stepGlance) */
        function glanceTo(id) {
            if (pro.active || director || !owns() || seated > 0 || seatTarget > 0 || (id !== "gauge1" && id !== "gauge2")) return;
            const at = gaugeFace(id);
            glanceAt(function () { return at; }, turnFor(beatLookAngles([cam.x, cam.y, cam.z], at).yaw), true);
        }
        /* the yaw and pitch that face "door", "crt" or "barrier" (the left end
           of the partition: the desk stays out of the picture) from where he
           stands */
        function aim(what) {
            const p = what === "crt" ? [TERMINAL[0] + 0.12, 1.16, TERMINAL[2] + 0.3]
                    : (what === "barrier" ? [-wstate.room.w * 0.36, 1.35, BARRIER_Z()] : [DOOR[0], 1.6, DOOR[2]]);
            const dx = p[0] - cam.x, dz = p[2] - cam.z;
            return { x: cam.x, y: EYE_H, z: cam.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(p[1] - EYE_H, Math.hypot(dx, dz)) };
        }
        function BARRIER_Z() { return -wstate.room.d + 2.4 + 5.2; }
        /* The airlock behind the partition hits its stop: a flash over the top
           of the panels, and an arc that goes on spitting there for as long
           as `stay` says. It takes the light slot of a pylon that is still
           dark; once the pylon burns, there is no need of it. */
        let knockT = -1, arcTo = 0, arcK = 0;
        function knock(stay) { knockT = 0; arcTo = stay ? 1 : 0; }
        function knockEnd() { arcTo = 0; }
        function stepKnock(dt) {
            if (knockT >= 0 && (knockT += dt) > 3) knockT = -1;
            arcK = damp(arcK, arcTo, arcTo ? 6 : 1.6, dt);
        }
        function knockLight(t) {
            const k = knockT, hit = k < 0 ? 0 : Math.exp(-k * 3.0) * (k < 0.09 || (k > 0.15 && k < 0.24) || k > 0.31 ? 1 : 0.2);
            const spit = 0.42 + 0.10 * Math.sin(t * 31) * Math.sin(t * 7.3) - (Math.sin(t * 5.1) * Math.sin(t * 12.7) > 0.62 ? 0.24 : 0);
            return Math.max(hit, arcK * spit);
        }

        function drawBits(bits) {
            bits.forEach(function (s) {
                const sc = s.s * Math.min(1, (s.life - s.t) / 0.9);
                if (sc <= 0.01) return;
                const m = mMul(mMul(mTranslate(s.x, s.y, s.z), mMul(mMul(mRotX(s.rx), mRotY(s.ry)), mRotZ(s.rz))),
                               mScale(sc, sc * 0.6, sc * 0.9));
                drawSolid(m, 9, s.c, bufCube, 36);
            });
        }
        const TALLY_SEC = 4;
        function tallyTex(n) {
            return signTex("tally:" + n, 1024, 374, function (g, w, h) {
                g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
                g.lineCap = "round";
                const cut = function (x0, y0, x1, y1, a, i) {
                    g.strokeStyle = "rgba(196,188,172," + a + ")"; g.lineWidth = 4 + 2 * prand(i, 7);
                    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
                };
                const full = Math.floor(n / 5), row = Math.ceil((full + 1) / 2);
                for (let i = 0; i < n; i++) {
                    const five = Math.floor(i / 5), k = i % 5, last = i === n - 1;
                    const x = 52 + (five % row) * 190 + 18 * prand(five, 3), y = 52 + Math.floor(five / row) * 158 + 16 * prand(five, 5);
                    const a = last ? 1 : 0.42 + 0.30 * five / full;
                    if (k === 4) cut(x - 16, y + 92, x + 116, y + 14, a, i);
                    else cut(x + k * 30 + 5 * prand(i, 9), y + 6 * prand(i, 11), x + k * 30 + 7 * (prand(i, 13) - 0.5), y + 104 + 8 * prand(i, 15), a, i);
                }
            });
        }
        /* draw the corridor instead of the room */
        function renderCorridor(t, view, proj) {
            const U = progScene.u;
            const list = Object.keys(pro.secs).map(function (key) { return pro.secs[key]; });
            const written = function (s) { return s.state === "wire" ? Math.max(0, Math.min(s.i >= PRO_LAST ? 0.42 : 1, (pro.t - s.born) / PRO_COMPILE)) : 1; };
            /* emergency light: a dim amber lamp by every door, each coming up
               with its section; one is dying, and all of them stutter when the slab
               goes. While he drops they burn steady: he has to see the hole go up */
            const falling = pro.fallT >= 0;
            const dying = falling ? 1.9 : 1 - 0.75 * Math.min(1, pro.shake || 0) * (Math.sin(t * 40) > 0 ? 1 : 0);
            const lamps = list.filter(function (s) { return s.lamp && s.state !== "gone" && s.state !== "breaking"; }).map(function (s) {
                const buzz = s.i === 5 ? (Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1) > -0.55 ? 1 : 0.62)
                           : (s.i === 8 ? (Math.sin(t * 7.9) * Math.sin(t * 3.7) > -0.40 ? 1 : 0.6) : 1);   // the plate under it stays readable
                return { p: [0, PRO_H - 0.24, s.zc], i: 1.22 * written(s) * buzz * dying, d: Math.abs(s.zc - cam.z) };
            }).sort(function (a, b) { return a.d - b.d; });
            const L = function (n) { return lamps[n] || { p: [0, -50, 0], i: 0, d: 99 }; };
            /* a memory lights the corridor from its own doorway */
            const wd = pro.warmN >= 0 ? PRO_DOORS[pro.warmN] : null;
            const third = wd && pro.warm > 0.02
                ? { p: [wd.side * (PRO_W / 2 - 0.35), 1.5, wd.z], i: 1.25 * pro.warm } : L(2);
            [[U.uL0, U.uI0, L(0)], [U.uL1, U.uI1, L(1)], [U.uL2, U.uI2, third]].forEach(function (x) {
                gl.uniform3fv(x[0], x[2].p); gl.uniform1f(x[1], x[2].i);
            });
            gl.uniform3f(U.uLampTint, 1.18, 0.80 + 0.10 * pro.warm, 0.56);
            gl.uniform1f(U.uFogD, falling ? 0.045 : 0.088);      // the hole above him keeps its light
            gl.uniform1f(U.uCorrupt, 0);
            gl.uniform1f(U.uWake, 1);
            gl.uniform1f(U.uCompile, 1);

            /* the abyss under it all: black that moves */
            drawSolid(mMul(mTranslate(0, -26, cam.z - 10), mScale(90, 1, 130)), 5, null, bufQuadXZ, 6);

            const box = function (x, y, z, sx, sy, sz, c, ry) {
                let m = mTranslate(x, y, z);
                if (ry) m = mMul(m, mRotY(ry));
                drawSolid(mMul(m, mScale(sx, sy, sz)), 9, c, bufCube, 36);
            };
            list.forEach(function (s) {
                if (s.state === "gone" || Math.abs(s.zc - cam.z) > 34) return;
                const k = s.state === "breaking" ? 0.12 : written(s);
                gl.uniform1f(U.uCompile, k);
                /* by his door the floor goes piece by piece, and its mesh stays */
                const rots = pro.rotT >= 0 && Math.abs(s.zc - PRO_OWN.z) < PRO_SEC * 1.5, floorK = Math.min(k, rotLeft(false));
                (s.door ? PRO_CUT[s.door.side] : PRO_PARTS).forEach(function (p) {
                    if (!s.walls && p[8] === "wall") return;
                    const floor = p[8] === "floor";
                    if (s.floor === false && floor && !rots) return;
                    if (floor && rots) gl.uniform1f(U.uCompile, floorK);
                    drawSolid(mMul(mTranslate(p[0], p[1], s.zc + p[2]), mScale(p[3], p[4], p[5])), 9, p[7], bufCube, 36);
                    if (floor && rots) gl.uniform1f(U.uCompile, k);
                });
                if (s.lamp) box(0, PRO_H - 0.03, s.zc, 0.34, 0.07, 0.62, [0.16, 0.13, 0.10]);
                if (s.door && s.walls) {
                    const own = s.door === PRO_OWN && pro.rotT >= 0;
                    if (own) gl.uniform1f(U.uCompile, Math.min(k, rotLeft(true)));
                    drawDoor(box, s.door, s.floor !== false && !(own && rotLeft(false) < 0.6));
                    if (own) gl.uniform1f(U.uCompile, k);
                }
                /* cubes flying in while it compiles. Past his own door nothing is
                   built any more: a bare mesh going off into the dark, no
                   cubes hanging there for him to walk into */
                if (s.state === "wire" && s.i < PRO_LAST) {
                    const e = 1 - Math.pow(1 - k, 3), r = 1 - e;
                    gl.uniform1f(U.uCompile, 0);
                    s.fly.forEach(function (c) {
                        const m = mMul(mMul(mTranslate(c[0] + c[3] * r, c[1] + c[4] * r, s.zc + c[2] + c[5] * r),
                                            mMul(mRotY(c[6] + k * 4), mRotX(c[6] * 0.7 + k * 3))),
                                       mScale(0.55 * r + 0.04, 0.55 * r + 0.04, 0.55 * r + 0.04));
                        drawSolid(m, 9, [0.2, 0.2, 0.2], bufCube, 36);
                    });
                    /* the scan front: a wire lattice across the corridor, sweeping
                       through the section toward him as it is written — the walls
                       run along the line of sight, this is what he sees face-on */
                    gl.uniform1f(U.uCompile, 0);
                    drawSolid(mMul(mTranslate(0, PRO_H / 2, s.zc - PRO_SEC / 2 + PRO_SEC * e), mScale(PRO_W + 0.6, PRO_H + 0.3, 1)), 9, [0.2, 0.2, 0.2], bufQuadXY, 6);
                }
            });
            gl.uniform1f(U.uCompile, 1);
            /* what he falls past: the broken lip of his own floor and the edge
               of the storey under it, so the drop has a measure */
            if (pro.fallT >= 0) {
                const zc = -PRO_SEC * Math.round(-cam.z / PRO_SEC);
                [[-0.12, 0.16, [0.21, 0.20, 0.19]], [-3.3, 0.34, [0.16, 0.16, 0.165]], [-3.62, 0.06, [0.24, 0.12, 0.08]]].forEach(function (q) {
                    [-1, 1].forEach(function (e) { box(e * (PRO_W / 2 + 0.28), q[0], zc, 0.72, q[1], PRO_SEC * 3, q[2]); });
                });
                for (let i = -5; i <= 5; i++) [-1, 1].forEach(function (e) {      // the bars left sticking out of it
                    box(e * (PRO_W / 2 - 0.22 - 0.10 * prand(i, 5)), -0.12, zc + i * 0.62 + 0.2 * prand(i, 9), 0.42, 0.018, 0.018, [0.26, 0.15, 0.10], 0.5 * (prand(i, 3) - 0.5));
                });
            }

            /* the plates: screwed to the leaf, at eye level */
            PRO_DOORS.forEach(function (d, n) {
                const s = pro.secs[d.sec];
                if (!s || !s.walls || s.state === "gone" || s.state === "breaking" || written(s) < 0.9) return;
                const own = d === PRO_OWN, name = pro.names[n] || { k: 0 };
                if (own && rotLeft(true) < 0.90) return;           // the first thing to go
                const m = mMul(mTranslate(d.side * (PRO_W / 2 + DOOR_IN - 0.022), PLATE_Y, d.z), mRotY(-d.side * Math.PI / 2));
                const glowK = own ? 0.62 + 0.22 * (Math.sin(t * 13) * Math.sin(t * 3.1) > 0.2 ? 1 : 0)
                    : (name.k >= 1 ? 0.46 + 0.05 * Math.sin(t * 9 + d.z) : (name.lit ? 1.25 : 0.55 + 0.05 * Math.sin(t * 1.7 + d.z)));       // the lamp over it catches with the name
                drawSign(mMul(m, mMul(mTranslate(0, 0, 0.004), mScale(PLATE_W, PLATE_H, 1))),
                         own ? burntTex() : signs["name:" + d.key], glowK, own ? 1 : 0.75 * Math.sin(Math.PI * name.k) + (name.k >= 1 ? 0.18 : 0));
            });

            /* shards falling away */
            gl.uniform1f(U.uCompile, 0.985);
            drawBits(pro.shards);
            gl.uniform1f(U.uCompile, 1);

            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.depthMask(false);
            /* CYCLE 42: notches in the plaster past the first door, five and five
               and five. The last one is by itself */
            if (opts.cycle) {
                const s = pro.secs[TALLY_SEC];
                if (s && s.walls && s.state === "solid") drawSign(mMul(mMul(mTranslate(-(PRO_W / 2) + 0.012, 1.50, s.zc + 0.10), mRotY(Math.PI / 2)), mScale(1.70, 0.62, 1)), tallyTex(opts.cycle.tally), 0.30, -1);
            }
            /* the memory itself: the leaf fades out of the frame and the room
               behind it comes in — a cross-fade, so the plate goes too */
            if (wd && pro.warm > 0.01) {
                const m = mMul(mTranslate(wd.side * (PRO_W / 2 + DOOR_IN - 0.07), DOOR_H / 2, wd.z), mRotY(-wd.side * Math.PI / 2));
                gl.blendColor(0, 0, 0, Math.min(1, pro.warm * 1.15));
                gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
                gl.uniform1f(U.uFogD, 0.02);
                drawSign(mMul(m, mScale(DOOR_GAP - 0.10, DOOR_H - 0.06, 1)), roomTex(pro.warmN), 0.60, 0);
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            }
            lamps.forEach(function (l) {
                if (l.i > 0.01 && l.d < 22) glow(view, proj, [0, PRO_H - 0.16, l.p[2]], [1.2, 0.8], [1.0, 0.55, 0.24], l.i * 1.1);
            });
            list.forEach(function (s) {
                if (s.state === "wire") glow(view, proj, [0, PRO_H / 2, s.zc], [3.2, 3.2], [0.25, 1.0, 0.8], 0.16 * (1 - written(s)));
            });
            /* a red pilot over every door, a picture lamp over every plate */
            PRO_DOORS.forEach(function (d, n) {
                const s = pro.secs[d.sec];
                if (!s || !s.walls || s.state !== "solid") return;
                const own = d === PRO_OWN, name = pro.names[n] || { k: 0 };
                if (!own) glow(view, proj, [d.side * (PRO_W / 2 - 0.04), PLATE_Y + 0.17, d.z], [0.80, 0.34], [1.0, 0.80, 0.48], (name.lit && name.k < 1 ? 0.42 : 0.16) * (1 - 0.65 * name.k));
                glow(view, proj, [d.side * (PRO_W / 2 - 0.08), DOOR_H + 0.20, d.z], [0.26, 0.26], [1.0, 0.16, 0.10],
                     own ? (Math.sin(t * 9.0) * Math.sin(t * 2.3) > 0 ? 0.75 : 0.10) * rotLeft(true) : 0.55 + 0.25 * Math.sin(t * 2.2 + d.z));
                if (wd === d && pro.warm > 0.02) {
                    glow(view, proj, [d.side * (PRO_W / 2 - 0.25), 1.25, d.z], [2.6, 3.4], [1.0, 0.66, 0.30], 0.16 * pro.warm);
                    glow(view, proj, [d.side * 0.7, 0.06, d.z], [2.4, 0.5], [1.0, 0.66, 0.30], 0.35 * pro.warm);
                }
            });
            gl.depthMask(true);
            gl.disable(gl.BLEND);
        }

        /* A bedroom door in its opening (proCut leaves the gap): a jamb on
           each side as deep as the wall, a header, a sill, the leaf DOOR_IN
           behind the wall face, its two sunk panels, hinges, a handle on a
           rose, the plate's steel backing with four screws, and a mat. */
        function drawDoor(box, d, floor) {
            const S = d.side, wall = PRO_W / 2, own = d === PRO_OWN;
            const frame = [0.165, 0.150, 0.130], steel = [0.42, 0.38, 0.30];
            const jx = S * (wall + 0.10), jw = 0.26, jz = DOOR_GAP / 2 - 0.03;
            [-1, 1].forEach(function (e) {
                box(jx, DOOR_H / 2, d.z + e * jz, jw, DOOR_H, 0.075, frame);
                box(S * (wall - 0.012), DOOR_H / 2 + 0.03, d.z + e * (jz + 0.085), 0.035, DOOR_H + 0.12, 0.11, frame);   // the architrave on the wall
            });
            box(jx, DOOR_H - 0.03, d.z, jw, 0.075, DOOR_GAP, frame);
            box(S * (wall - 0.012), DOOR_H + 0.045, d.z, 0.035, 0.11, DOOR_GAP + 0.22, frame);
            box(jx, 0.018, d.z, jw, 0.036, DOOR_GAP, steel.map(function (v) { return v * 0.5; }));
            /* the leaf */
            const face = S * (wall + DOOR_IN), leafW = DOOR_GAP - 0.14, leafH = DOOR_H - 0.09;
            box(face + S * 0.03, leafH / 2 + 0.03, d.z, 0.06, leafH, leafW, d.c);
            const deep = d.c.map(function (v) { return v * 0.55; }), lit = d.c.map(function (v) { return v * 1.35; });
            /* sunk panels: a dark field with a lit lower edge. The upper one stops under the plate */
            [[1.17, 0.50], [0.46, 0.62]].forEach(function (q) {
                box(face - S * 0.002, q[0], d.z, 0.012, q[1], leafW - 0.26, deep);
                box(face - S * 0.006, q[0] - q[1] / 2, d.z, 0.018, 0.018, leafW - 0.24, lit);
                [-1, 1].forEach(function (e) { box(face - S * 0.004, q[0], d.z + e * (leafW / 2 - 0.125), 0.014, q[1], 0.014, lit); });
            });
            [0.35, 1.02, 1.80].forEach(function (y) { box(face - S * 0.006, y, d.z + leafW / 2 - 0.005, 0.03, 0.13, 0.035, steel); });
            /* the handle: a rose, a neck, a lever */
            const hz = d.z - leafW / 2 + 0.085, polish = own ? [0.20, 0.19, 0.17] : steel;      // nobody has worn his down
            box(face - S * 0.008, 1.02, hz, 0.018, 0.20, 0.055, polish);
            box(face - S * 0.035, 1.05, hz, 0.05, 0.026, 0.026, polish);
            box(face - S * 0.060, 1.05, hz + 0.055, 0.022, 0.026, 0.135, polish);
            /* the steel under the plate, and its screws */
            box(face - S * 0.008, PLATE_Y, d.z, 0.022, PLATE_H + 0.045, PLATE_W + 0.045, own ? [0.07, 0.065, 0.06] : [0.13, 0.125, 0.12]);
            [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) {
                box(face - S * 0.021, PLATE_Y + a * (PLATE_H / 2 + 0.010), d.z + b * (PLATE_W / 2 + 0.010), 0.010, 0.016, 0.016, steel);
            }); });
            if (!floor) return;                       // the mat and the boots went with it
            box(S * (wall - 0.36), 0.016, d.z, 0.48, 0.02, 0.86, [0.10, 0.085, 0.07]);        // the mat
            /* what people leave by their own door */
            const wx = S * (wall - 0.17);
            if (d.by === "boots") [0.86, 1.02].forEach(function (o, i) {
                box(wx, 0.09, d.z - o, 0.28, 0.10, 0.10, [0.075, 0.055, 0.045], i * 0.12);
                box(wx + S * 0.08, 0.20, d.z - o, 0.12, 0.24, 0.10, [0.075, 0.055, 0.045], i * 0.12);
            });
            if (d.by === "case") { box(wx, 0.20, d.z - 1.05, 0.22, 0.38, 0.56, [0.13, 0.12, 0.10]); box(wx - S * 0.12, 0.42, d.z - 1.05, 0.03, 0.05, 0.16, [0.3, 0.27, 0.2]); }
            if (d.by === "books") [0, 1, 2, 3].forEach(function (i) {
                box(wx, 0.03 + i * 0.055, d.z - 1.0, 0.22, 0.05, 0.30, [[0.20, 0.09, 0.07], [0.10, 0.14, 0.12], [0.17, 0.15, 0.10], [0.09, 0.10, 0.16]][i], (i - 1.5) * 0.16);
            });
        }

        /* QA: run the world `sec` seconds ahead in 1/30 s steps (the
           callbacks fire as they would) and draw one frame. For screenshots
           from a background tab, where requestAnimationFrame barely runs;
           nothing in the game calls it. */
        let qaHold = false;
        let paused = false;
        /* on: nothing moves and no key reaches him; off: hands back on, clean */
        function pause(on) {
            paused = !!on;
            resetInput();
            if (paused) dropLock(); else grab();
        }
        function qaAdvance(sec, hold) {
            if (!running) return;
            qaHold = hold !== false;      // until qaAdvance(0, false)
            const n = Math.max(1, Math.round((sec || 0) * 30));
            for (let i = 0; i < n; i++) {
                tNow += 1000 / 30;
                step(1 / 30, (tNow - t0) / 1000);
                if (opts.onPose) { try { opts.onPose(cam); } catch (e) {} }
            }
            render((tNow - t0) / 1000);
            return { stage: pro.active ? "corridor" : (wk.active ? "wake" : "free"), walked: pro.walked,
                     up: pro.up, atDoor: !!pro.hold, doors: pro.seen.filter(Boolean).length, shards: pro.shards.length, wakeT: wk.t,
                     names: pro.names.map(function (n) { return +n.k.toFixed(2); }), lit: pro.names.map(function (n) { return n.lit; }), fallT: pro.fallT, wire: Object.keys(pro.secs).filter(function (k) { return pro.secs[k].state === "wire"; }).length };
        }

        function ctxAttribs() {
            return {
                alpha: false, antialias: false, depth: true, stencil: false,
                premultipliedAlpha: false, preserveDrawingBuffer: false,
                powerPreference: "high-performance", failIfMajorPerformanceCaveat: false
            };
        }

        function init(cv) {
            canvas = cv;
            gl = cv.getContext("webgl", ctxAttribs()) || cv.getContext("experimental-webgl", ctxAttribs());
            if (!gl) return false;

            progScene = link(gl, VS_SCENE, FS_SCENE, ["aPos", "aUV"]);
            progGlow  = link(gl, VS_GLOW,  FS_GLOW,  ["aPos", "aUV"]);
            progPuff  = link(gl, VS_GLOW,  FS_PUFF,  ["aPos", "aUV"]);
            progDust  = link(gl, VS_DUST,  FS_DUST,  ["aPos"]);
            progPost  = link(gl, VS_POST,  FS_POST,  ["aPos", "aUV"]);

            bufQuadXY = buffer(gl, QUAD_XY);
            bufQuadXZ = buffer(gl, QUAD_XZ);
            bufCube   = buffer(gl, makeCube());
            const disc = makeRound(0, 32), ring = makeRound(0.39, 32), hoop = makeRound(0.462, 48), wide = makeRound(0.488, 48);
            bufDisc = buffer(gl, disc); discN = disc.length / 5;
            bufRing = buffer(gl, ring); ringN = ring.length / 5;
            bufHoop = buffer(gl, hoop); hoopN = hoop.length / 5;
            bufWide = buffer(gl, wide);
            const sheet = makeSheet(48, 78);
            bufSheet = buffer(gl, sheet); sheetN = sheet.length / 5;

            const dust = [];
            for (let i = 0; i < DUST_N; i++) {
                dust.push((Math.random() - 0.5) * 44, Math.random() * 7.5 - 0.6, (Math.random() - 0.5) * 44);
            }
            bufDust = buffer(gl, dust);

            screenTex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, screenTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
                          new Uint8Array([0, 0, 0, 255]));
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.clearColor(0, 0, 0, 1);
            return true;
        }

        function ensureFbo(w, h) {
            if (fbo && fboW === w && fboH === h) return;
            if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(fboTex); gl.deleteRenderbuffer(fboDepth); }
            fboW = w; fboH = h;
            fboTex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, fboTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            fboDepth = gl.createRenderbuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, fboDepth);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
            fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fboDepth);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }

        const PIX_CAP = 2.3e6;
        let renderK = 1, slowT = 0, fastT = 0, raised = 0;
        /* one frame's real length in seconds; steps the picture down quickly,
           back up slowly and only twice, so it never hunts */
        function govern(sec) {
            if (window.__voidScale || !(sec > 0) || sec > 0.25) return;    // a hitch is not a slow machine
            if (sec > 0.0235) { slowT += sec; fastT = 0; } else { fastT += sec; slowT = Math.max(0, slowT - sec); }
            if (slowT > 0.9 && renderK > 0.5) { renderK = Math.max(0.5, renderK * 0.84); slowT = 0; }
            if (fastT > 9 && renderK < 1 && raised < 2) { renderK = Math.min(1, renderK * 1.12); fastT = 0; raised++; }
        }
        function resize() {
            if (!canvas || !gl) return;
            /* phones lose more to fill-rate than they gain in sharpness —
               cap the backing store and let the browser upscale */
            const cap = (window.innerWidth <= 820) ? 1.35 : 1.75;
            const area = Math.max(1, canvas.clientWidth * canvas.clientHeight);
            /* A 2K or 4K window asked for four to eight million shaded pixels
               a frame: the head turned at fifteen frames a second. The picture
               is capped at PIX_CAP and drawn smaller still if frames are slow
               (govern); the browser scales it up, the interface over it stays sharp. */
            const dpr = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(PIX_CAP / area)) * (window.__voidScale || renderK);
            const w = Math.max(1, Math.round(canvas.clientWidth  * dpr));
            const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w; canvas.height = h;
            }
            ensureFbo(w, h);
        }

        function bindGeom(prog, buf) {
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.enableVertexAttribArray(prog.a.aPos);
            gl.vertexAttribPointer(prog.a.aPos, 3, gl.FLOAT, false, 20, 0);
            if (prog.a.aUV >= 0) {
                gl.enableVertexAttribArray(prog.a.aUV);
                gl.vertexAttribPointer(prog.a.aUV, 2, gl.FLOAT, false, 20, 12);
            }
        }

        function drawSolid(model, kind, color, buf, count) {
            gl.uniformMatrix4fv(progScene.u.uModel, false, model);
            gl.uniform1i(progScene.u.uKind, kind);
            if (color) gl.uniform3fv(progScene.u.uColor, color);
            bindGeom(progScene, buf);
            gl.drawArrays(gl.TRIANGLES, 0, count);
        }

        function glow(view, proj, center, size, color, intensity) {
            if (!pro.active) intensity *= smokeThrough(center);
            gl.useProgram(progGlow.p);
            gl.uniformMatrix4fv(progGlow.u.uProj, false, proj);
            gl.uniformMatrix4fv(progGlow.u.uView, false, view);
            gl.uniform3fv(progGlow.u.uCenter, center);
            gl.uniform2fv(progGlow.u.uSize, size);
            if (warmK > 0.01 && !pro.active && color[2] >= color[0]) {
                const top = Math.max(color[0], color[1], color[2]);
                color = [color[0] + (top - color[0]) * warmK, color[1] + (top * 0.72 - color[1]) * warmK, color[2] + (top * 0.68 - color[2]) * warmK];
            }
            gl.uniform3fv(progGlow.u.uColor, color);
            gl.uniform1f(progGlow.u.uIntensity, intensity);
            bindGeom(progGlow, bufQuadXY);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        /* ---------- per-frame -------------------------------------- */
        function frame(now) {
            if (!running) return;
            raf = requestAnimationFrame(frame);
            if (!t0) t0 = now;
            /* never negative: qaAdvance() may have run the clock ahead */
            const gone = (now - tNow) / 1000;
            const dt = Math.max(0, Math.min(0.05, gone || 0.016));
            /* A step in the room is held to 0.05 s so that nobody walks through
               a wall on a slow frame. A shot is a pose at a moment, with nothing
               to walk through: it keeps to real time, as the voice over it does.
               At 5 frames a second the rise used to take 45 s instead of 12. */
            const shot = Math.max(dt, Math.min(0.25, gone || 0));
            govern(gone);
            const before = tNow;
            tNow = now;
            const t = (now - t0) / 1000;

            /* the pause menu: the world stands still, its clock with it */
            if (paused) { t0 += now - before; input.look[0] = input.look[1] = 0; render((now - t0) / 1000); return; }
            /* qaAdvance() froze the clock: keep drawing, stop simulating */
            if (qaHold) { render((tNow - t0) / 1000); return; }
            step(dt, t, shot);
            /* the ears follow the eyes (GameAudio's listener) */
            if (opts.onPose) { try { opts.onPose(cam); } catch (e) {} }
            render(t);
        }

        function step(dt, t, shot) {
            stepRoom(dt);

            /* Drain the look delta EVERY frame, before anyone decides
               whether they are allowed to spend it.

               This is the tailspin fix. `input.look` used to be emptied in
               exactly one place — inside the walk block, which sits behind
               `arrived`, behind `seated`, and behind `cut.active`. So it kept
               growing through the wake-up, through the whole desk session and
               through the ending, with nobody consuming it, and then landed on
               the camera in a single frame the moment the walk block came
               back: `cam.yaw -= 80` is twelve revolutions in one frame, and
               the pitch went straight into its clamp — nose in the floor.

               A delta produced while the player did not own the camera is not
               a delta he gets to spend later. */
            edgeTurn(dt);
            const lookX = input.look[0], lookY = input.look[1];
            input.look[0] = input.look[1] = 0;
            /* a cough: the head goes down and comes back. It moves the picture
               and never cam.pitch, so the mouse has nothing to fight. The walk
               below adds its own to it */
            nod.v += (-140 * nod.x - 14 * nod.v) * Math.min(dt, 0.03);
            nod.x += nod.v * Math.min(dt, 0.03);
            cam.bobPitch = nod.x;

            /* The prologue, then the wake-up on the floor, own the camera
               outright until the player takes over (stepPrologue,
               stepWake). Nothing below runs while they do. */
            if (pro.active) {
                wake = 1;
                stepPrologue(dt, lookX, lookY);
                if (opts.onWake) opts.onWake(t, wake);
                return;
            }
            /* a cutscene directed from outside: no walking, no looking */
            if (director) {
                stepDirector(shot || dt, t);
                /* the shot spends no look, and it does not let go of the keys
                   for him either: W held through a plate still walks after it */
                if (opts.onWake) opts.onWake(t, wake);
                return;
            }
            if (wk.active) {
                stepWake(shot || dt);
                if (opts.onWake) opts.onWake(t, wake);
                return;
            }
            const standing = true;
            if (opts.onWake) opts.onWake(t, wake);

            /* the ending owns the camera outright */
            if (cut.active) { stepCutscene(dt); return; }
            if (bridge.active && stepBridge(dt)) return;

            /* --- sitting down at / getting up from the desk ---
               A fixed-length ramp, not an exponential. `seated` now reaches
               exactly 0 and exactly 1, so there is never a frame where the
               chair and the legs both write the camera.

               The old `seated += (seatTarget - seated) * dt * 3.4` never
               reached zero. It crossed the walk block's 0.02 gate 39 frames
               before it cleared the chair's own 0.002 gate, and for those
               0.65s the chair overwrote cam.x/y/z/yaw/pitch at the top of the
               frame and the walk block moved the result at the bottom — so
               after every Escape the player could neither turn nor step while
               the camera alternated between two poses and `walked` climbed by
               two metres he never covered. */
            seated = Math.max(0, Math.min(1,
                seated + (seatTarget > 0 ? 1 : -1) * (dt / SEAT_TIME)));
            if (seated === 0) standPose = null;
            if (seated > 0 && standPose) {
                const k = seated * seated * (3 - 2 * seated);
                cam.x = standPose.x + (SEAT[0] - standPose.x) * k;
                cam.y = standPose.y + (SEAT[1] - standPose.y) * k;
                cam.z = standPose.z + (SEAT[2] - standPose.z) * k;
                cam.yaw = standPose.yaw + (0 - standPose.yaw) * k;
                cam.pitch = standPose.pitch + (-0.22 - standPose.pitch) * k;
            }

            /* --- a lamp that would not start, and the partition on its rams --- */
            if (lampFailT.lamp1 > 0) lampFailT.lamp1 = Math.max(0, lampFailT.lamp1 - dt);
            if (lampFailT.lamp2 > 0) lampFailT.lamp2 = Math.max(0, lampFailT.lamp2 - dt);
            for (let i = 0; i < 4 && !vo.holdBarrier; i++) {
                const want = i >= wstate.room.barrier ? 1 : 0;
                /* the panels go one after another, right to left: each waits
                   for its neighbour to be a third of the way down */
                const lead = i < 3 && want === 1 && barrierSunk[i + 1] < 0.33 && wstate.room.barrier <= i + 1 ? 0 : 1;
                if (barrierSunk[i] < want) barrierSunk[i] = Math.min(1, barrierSunk[i] + dt * BARRIER_SPEED * lead);
                else if (barrierSunk[i] > want) barrierSunk[i] = Math.max(0, barrierSunk[i] - dt * BARRIER_SPEED * 1.6);
            }

            /* --- the anomaly walks --- */
            const cor = wstate.corruption / 100;
            if (!ent.alive && wstate.corruption > 34) {
                ent.alive = true; ent.t = 0;
                ent.x = DOOR[0] + (Math.random() - 0.5) * 6;
                ent.z = DOOR[2] + 4;
                if (opts.onEntity) opts.onEntity("spawn");
            }
            if (ent.alive) {
                ent.t += dt;
                if (wstate.corruption < 12) {
                    ent.alive = false;
                    if (opts.onEntity) opts.onEntity("leave");
                } else {
                    const tx = TERMINAL[0], tz = TERMINAL[2] + 3.2;
                    const dx = tx - ent.x, dz = tz - ent.z;
                    const d = Math.hypot(dx, dz) || 1;
                    if (d > 2.2) {
                        const sp = 0.25 + cor * 1.15;
                        ent.x += (dx / d) * sp * dt;
                        ent.z += (dz / d) * sp * dt;
                    }
                    /* it drifts sideways so it never reads as a sprite on rails */
                    ent.x += Math.sin(ent.t * 0.7) * dt * 0.35;
                }
            }

            /* a room reaction beat: while it is turned to the fixture it
               owns the camera outright (sitting or standing) */
            if (stepBeat(shot || dt)) {
                if (flash > 0) flash = Math.max(0, flash - dt * 1.6);
                return;
            }

            /* Exactly one system owns the camera per frame: while the chair
               ramp is running at all, the legs do not get a vote. */
            if (seated > 0) {
                gait.vx = gait.vz = 0;
                if (flash > 0) flash = Math.max(0, flash - dt * 1.6);
                return;
            }

            if (standing && !arrived) {
                lookAbout(lookX, lookY);
                stepGlance(dt, lookX, lookY);
                walkAbout(HALL_SPEED, dt);
                const speed = HALL_SPEED * (1 + (RUN - 1) * gait.run);     // the pace he is going at now
                let nx = cam.x + gait.vx * dt;
                let nz = cam.z + gait.vz * dt;

                /* The desk, the pylons and the wall instruments are solid,
                   and the void is not infinite. Until now only the desk
                   pushed — you could walk through a pylon — and its push-out
                   divided by `(dTerm || 1)`, which does not escape a player
                   who is already inside: it snaps him to the collider's exact
                   centre. pushOut() handles both. */
                let res = pushOut(nx, nz, cam.x, cam.z);
                nx = res[0]; nz = res[1];
                /* where he would be with no room walls — the bridge needs it:
                   the north-wall clamp below would stop him short of the
                   doorway before the bridge branch ever saw the step */
                const freeX = nx, freeZ = nz;

                const rm2 = wstate.room;
                const lim = rm2.w / 2 - 0.6;
                nx = Math.max(-lim, Math.min(lim, nx));
                nz = Math.max(-rm2.d + 3.1, Math.min(1.8, nz));

                /* Second pass. The walls have the last word on staying in the
                   room, but running them AFTER the solids let a narrowed room
                   park the player inside the desk's circle without a word —
                   push out to the east edge, clamp back to the wall, repeat
                   every frame, standing in the furniture. Resolving again and
                   re-clamping slides him along the wall instead. */
                res = pushOut(nx, nz, cam.x, cam.z);
                nx = Math.max(-lim, Math.min(lim, res[0]));
                nz = Math.max(-rm2.d + 3.1, Math.min(1.8, res[1]));
                if (bridge.active) {
                    /* the doorway (3 m) and the span (BRIDGE_W) are the only
                       way north; once the airlock is shut, there is no back */
                    const zN2 = -rm2.d + 2.4;
                    /* Through the doorway only. Inside its width (or once he is
                       already in the frame or out on the span) the north-wall
                       clamp is lifted and the doorway / span walls take over;
                       anywhere else along the wall the wall still stands and
                       nothing is moved. */
                    const inDoor = Math.abs(freeX) < 1.3 - 0.28 || cam.z < zN2 + 0.7;
                    if (inDoor && freeZ < zN2 + 1.2) {
                        const half = (freeZ < zN2 - 0.3 ? BRIDGE_W / 2 : 1.3) - 0.28;
                        nx = Math.max(-half, Math.min(half, freeX));
                        nz = Math.max(zN2 - BRIDGE_LEN + 0.6, Math.min(1.8, freeZ));
                        if (bridge.shut > 0 && nz > zN2 - 0.6) nz = zN2 - 0.6;
                    }
                }

                if (rm2.barrier > 0) {
                    /* Stand-off in front of the panels. The comparison has to
                       be `>=`: the first step clamps the camera to exactly
                       `stop`, and with a strict `>` the very next step no
                       longer counts the player as being on this side — he
                       walks straight through the wall he was just stopped by.
                       Only forward crossing is blocked, so anyone who raises
                       the barrier from the console while standing behind it
                       can still walk back to the desk instead of softlocking. */
                    const stop = (-rm2.d + 2.4) + 5.2 + 0.5;
                    if (cam.z >= stop && nz < stop) nz = stop;
                }
                /* Distance actually covered, after the clamps — walking into
                   a wall must not count, and neither must a wall walking into
                   you: shrinking the room from the console clamps the camera
                   by tens of metres in one frame, and that is the room moving,
                   not the player. The end-of-run report turns this into paces;
                   it is the only honest measure of how much of the room the
                   player really used. */
                const stepLen = Math.hypot(nx - cam.x, nz - cam.z);
                if (stepLen <= speed * dt * 1.5) walked += stepLen;
                cam.x = nx; cam.z = nz;

                const moving = stepLen > 0.25 * dt;
                gait.k = damp(gait.k, moving ? Math.min(1, stepLen / (speed * dt || 1)) : 0, 3, dt);
                if (moving) {
                    const before = Math.floor(gait.phase);
                    gait.phase += dt / 0.72 * gait.rate * (1 + (RUN / RUN_STRIDE - 1) * gait.run);
                    if (Math.floor(gait.phase) !== before) {
                        gait.rate = 0.88 + Math.random() * 0.24;
                        if (opts.onStep) opts.onStep(before % 2 ? -1 : 1, (0.7 + Math.random() * 0.2) * (1 + 0.45 * gait.run));
                    }
                }
                gait.y = damp(gait.y, BOB_AMP * (1 + 0.8 * gait.run) * Math.sin(Math.PI * gait.phase) * gait.k, 6 + 4 * gait.run, dt);
                gait.breath += dt * BREATH_W;
                cam.y = EYE_H + gait.y + Math.sin(gait.breath) * 0.005 + sagAt(cam.x, cam.z);
                cam.y += nod.x * 0.7;
                cam.bobPitch = -0.008 * gait.k + Math.sin(gait.breath + 0.9) * 0.006 + nod.x;
                /* The room is the room. Nothing in here should be able to put
                   the eye through the ceiling slab or under the grid — today
                   that holds only because the bob amplitude happens to be
                   small and the minimum ceiling happens to be generous. */
                cam.y = Math.max(0.30, Math.min(hNow - 0.35, cam.y));

                if (opts.onMove) {
                    const g = guidePos();
                    opts.onMove(Math.hypot(cam.x - g[0], cam.z - g[2]), bearing(), nearestTarget());
                }
            }

            if (flash > 0) flash = Math.max(0, flash - dt * 1.6);
        }

        /* signed angle from where you are looking to the terminal,
           so the HUD chevron can point at it */
        /* Where the HUD chevron points. Defaults to the desk, but the
           demo can aim it at whatever the current objective is. */
        let guideId = "terminal";
        function setGuide(id) { guideId = id || "terminal"; }
        function guidePos() {
            for (let i = 0; i < TARGETS.length; i++) {
                if (TARGETS[i].id === guideId) return TARGETS[i].pos;
            }
            return TERMINAL;
        }

        function bearing() {
            const g = guidePos();
            const dx = g[0] - cam.x, dz = g[2] - cam.z;
            let a = Math.atan2(-dx, -dz) - cam.yaw;
            while (a > Math.PI)  a -= Math.PI * 2;
            while (a < -Math.PI) a += Math.PI * 2;
            return a;
        }

        function render(t) {
            resize();
            const w = canvas.width, h = canvas.height;
            const proj = mPerspective(cam.fov, w / h, 0.05, 90);
            const straight = mView([cam.x, cam.y, cam.z], cam.yaw, cam.pitch + cam.bobPitch, cam.roll);
            const view = pro.active || cut.active || bridge.active ? straight : hallView(straight);
            const gAmt = opts.glitch != null ? opts.glitch : 0.6;

            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.viewport(0, 0, w, h);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

            gl.useProgram(progScene.p);
            gl.uniformMatrix4fv(progScene.u.uProj, false, proj);
            gl.uniformMatrix4fv(progScene.u.uView, false, view);
            gl.uniform1f(progScene.u.uTime, t);
            gl.uniform1f(progScene.u.uWarm, pro.active ? 0 : warmK);
            gl.uniform1f(progScene.u.uPaper, 0);
            gl.uniform1f(progScene.u.uBare, pro.active || cut.active ? 0 : bareNow(t));
            gl.uniform1f(progScene.u.uGlitch, gAmt);
            gl.uniform1f(progScene.u.uWake, 0.25 + 0.75 * wake);
            gl.uniform3f(progScene.u.uCam, cam.x, cam.y, cam.z);
            gl.uniform3f(progScene.u.uLampA, TERMINAL[0], 1.15, TERMINAL[2]);
            gl.uniform3f(progScene.u.uLampB, DOOR[0], 1.6, DOOR[2]);
            gl.uniform1f(progScene.u.uFogD, vo.fog != null ? vo.fog : wstate.fog);
            gl.uniform1f(progScene.u.uSmoke, pro.active || cut.active ? 0 : smokeNow);
            gl.uniform1f(progScene.u.uSmokeTop, hNow);
            gl.uniform1f(progScene.u.uSmokeLow, wstate.mist ? 1 : 0);
            gl.uniform1f(progScene.u.uFlow, pro.active || cut.active ? 0 : swimNow);
            gl.uniform3fv(progScene.u.uSmokeCol, smokeColor());
            gl.uniform1f(progScene.u.uCorrupt, Math.min(1, wstate.corruption / 100));
            gl.uniform3f(progScene.u.uLampTint, 1, 1, 1);
            /* the hall's three lamps. The passage past the last door borrows
               their slots for its own and gives them back (roomLamps again) */
            const gl_ = wstate.glitches;
            const lv1 = lampLevel("lamp1", t), lv2 = lampLevel("lamp2", t);
            const kn = lv1 < 0.01 ? knockLight(t) : 0;
            const roomLamps = function () {
                gl.uniform3f(progScene.u.uL0, TERMINAL[0], 1.15, TERMINAL[2]);
                gl.uniform3f(progScene.u.uL1, PYLON1[0], 2.6, PYLON1[2]);
                /* While pylon 2 is dark its light slot belongs to the overhead
                   duty lamp (drawCeiling): a faint pool on the beams he wakes up
                   under. The moment the pylon starts, the slot is its again. */
                if (wstate.lamps.lamp2 || lampFailT.lamp2 > 0 || vo.lamp2 != null) gl.uniform3f(progScene.u.uL2, PYLON2[0], 2.6, PYLON2[2]);
                else gl.uniform3f(progScene.u.uL2, 1.1, hNow - 0.9, -4.9);
                /* null-deref anomaly: the lamps reach for something that is
                   not there. Each one drops out on its own rhythm, so it reads
                   as failing hardware rather than as a global dimmer. */
                const flick = function (seed) {
                    if (!gl_.flicker) return 1;
                    const n = Math.sin(t * (7.3 + seed * 2.1)) * Math.sin(t * (3.1 + seed));
                    return n > -0.35 ? 1 : 0.05;
                };
                gl.uniform1f(progScene.u.uI0, (wstate.lamps.lamp0 ? 1 : 0) * flick(0));
                if (kn > 0.01) gl.uniform3f(progScene.u.uL1, -3.4, 2.5, BARRIER_Z() + 1.5);
                gl.uniform1f(progScene.u.uI1, kn > 0.01 ? 2.6 * kn : lv1 * flick(1));
                gl.uniform1f(progScene.u.uI2, (vo.lamp2 != null || wstate.lamps.lamp2 || lampFailT.lamp2 > 0 ? lv2 : DUTY_LAMP) * flick(2));
            };
            roomLamps();
            /* bad-compare anomaly: the floor stops agreeing with itself */
            gl.uniform1f(progScene.u.uDrift, gl_.drift ? 1 : 0);
            /* runaway loop: the door's own animation clock races */
            gl.uniform1f(progScene.u.uLoopRush, gl_.loop ? 1 : 0);
            gl.uniform1f(progScene.u.uDoorMode, vo.doorMode != null ? vo.doorMode :
                (wstate.door === "open" ? 2 : (wstate.door === "halted" ? 1 : 0)));

            /* the monitor really is showing the session */
            if (screenSrc && screenDirty && progScene.u.uScreen) {
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, screenTex);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                try {
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, screenSrc);
                    screenDirty = false;
                } catch (e) { screenDirty = false; }
                gl.activeTexture(gl.TEXTURE0);
            }
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, screenTex);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(progScene.u.uSign, 2);       // never unit 0: that is the frame being drawn
            if (progScene.u.uScreen)    gl.uniform1i(progScene.u.uScreen, 1);
            if (progScene.u.uHasScreen) gl.uniform1f(progScene.u.uHasScreen, screenSrc ? 1 : 0);

            gl.disable(gl.BLEND);

            /* the prologue's corridor replaces the room entirely */
            if (pro.active) {
                renderCorridor(t, view, proj);
                postPass(t, gAmt, w, h);
                return;
            }

            /* --- the room itself ---------------------------------------
               Floor stays oversized so the grid still runs off into fog
               beyond the walls; the walls are what make it a place. */
            const rm = wstate.room;
            const hw = rm.w / 2, zN = -rm.d + 2.4, zS = 2.4, hh = hNow;

            /* Anchored to the wall plane, not to DOOR[2]: the walk clamp in
               step() is derived from rm.d too, so tying both to zN is what
               makes "the player can never stand on floor that is not drawn"
               structurally true instead of arithmetically lucky. */
            const edgeZ = zN + 0.15;
            gl.uniform1f(progScene.u.uFloorEdgeZ, edgeZ);

            /* flat, it is one sheet out into the fog; bent, it is the hall's own */
            [PYLON1, PYLON2, PYLON3].forEach(function (p, i) {
                pylonY[i] = floorAt(p[0], p[2]);
                gl.uniform3f(progScene.u["uHold" + i], p[0], p[2], Math.min(1.5, ringLevel(i)) * (vo.rings ? 1 : 0.6) + 1.4 * (vo.flare ? vo.flare[i] : 0) + 1.6 * (vo.strain ? vo.strain[i] : 0));
            });
            if (swimNow || sagNow[0] || sagNow[1] || sagNow[2]) {
                const U = progScene.u;
                [PYLON1, PYLON2, PYLON3].forEach(function (p, i) { gl.uniform4f(U["uSag" + i], p[0], p[2], HOLLOW[i].r, HOLLOW[i].d * sagNow[i]); });
                gl.uniform4f(U.uSwim, swimNow, swimT, TERMINAL[0], TERMINAL[2]);
                gl.uniform3f(U.uHall, hw, zN, zS);
                gl.uniform1f(U.uBend, 1);
                drawSolid(mMul(mTranslate(0, 0, (zN + zS) / 2), mScale(rm.w + 0.3, 1, rm.d + 0.3)), 0, null, bufSheet, sheetN);
                gl.uniform1f(U.uBend, 0);
            } else drawSolid(mMul(mTranslate(0, 0, 0), mScale(120, 1, 120)), 0, null, bufQuadXZ, 6);

            const wallC = [0.085, 0.10, 0.115];
            const paper = function (k) { gl.uniform1f(progScene.u.uPaper, k); };
            /* side walls, as flat boxes so they catch the lamp light */
            paper(1);
            drawSolid(mMul(mTranslate(-hw, hh / 2, (zN + zS) / 2), mScale(0.3, hh, rm.d)), 1,
                      wallC, bufCube, 36);
            drawSolid(mMul(mTranslate( hw, hh / 2, (zN + zS) / 2), mScale(0.3, hh, rm.d)), 1,
                      wallC, bufCube, 36);
            /* south wall, behind the player where they woke up */
            paper(2);
            drawSolid(mMul(mTranslate(0, hh / 2, zS), mScale(rm.w, hh, 0.3)), 1, wallC, bufCube, 36);
            /* ceiling — low enough to feel closed, dark enough to forget */
            paper(3);
            drawSolid(mMul(mTranslate(0, hh, (zN + zS) / 2), mScale(rm.w, 0.3, rm.d)), 1,
                      [0.05, 0.06, 0.07], bufCube, 36);
            paper(0);
            drawCeiling(t, view, proj, rm, hw, zN, zS, hh);
            drawFans(t, zN, hh);
            drawFusebox(zS, hh);
            drawNook(t, zS, hw);
            if (opts.cycle) { drawNiche(hw); drawGlimpse(hw); }
            paper(2);

            /* north wall, split around the doorway so the door reads as a
               hole in a wall rather than a slab standing in the dark */
            const gap = 3.0;
            const side = (rm.w - gap) / 2;
            drawSolid(mMul(mTranslate(-(gap / 2 + side / 2), hh / 2, zN), mScale(side, hh, 0.3)), 1,
                      wallC, bufCube, 36);
            drawSolid(mMul(mTranslate( (gap / 2 + side / 2), hh / 2, zN), mScale(side, hh, 0.3)), 1,
                      wallC, bufCube, 36);
            /* the lintel reaches down to the frame however high the ceiling is */
            drawSolid(mMul(mTranslate(0, (hh + 3.8) / 2, zN), mScale(gap, Math.max(0.2, hh - 3.8), 0.3)), 1, wallC, bufCube, 36);
            paper(0);

            /* the barrier: panels the player raises or lowers from code.
               `barrier` is how many segments are up, 0..4 — a wall across
               the room that has to come down before the door is reachable. */
            for (let i = 0; i < 4; i++) {
                const sunk = barrierSunk[i];
                if (sunk >= 0.999) continue;                // in the floor: nothing to draw
                const seg = rm.w / 4;
                const cx = -hw + seg * (i + 0.5);
                /* a little shudder while the rams are moving */
                const moving = sunk > 0.001 && sunk < 0.999;
                const jit = moving ? Math.sin(t * 61 + i) * 0.012 : 0;
                drawSolid(mMul(mTranslate(cx + jit, 1.1 - sunk * 2.25, zN + 5.2), mScale(seg * 0.92, 2.2, 0.22)), 1,
                          [0.20, 0.07, 0.08], bufCube, 36);
            }

            /* terminal: desk, tower, bezel, then the glowing face */
            const deskC = [0.09, 0.11, 0.13];
            drawSolid(mMul(mTranslate(TERMINAL[0], 0.38, TERMINAL[2]), mScale(1.6, 0.76, 0.85)), 1, deskC, bufCube, 36);
            drawSolid(mMul(mTranslate(TERMINAL[0] - 0.62, 0.99, TERMINAL[2] - 0.1), mScale(0.30, 0.46, 0.52)), 1, deskC, bufCube, 36);
            drawSolid(mMul(mTranslate(TERMINAL[0] + 0.12, 1.16, TERMINAL[2]), mScale(0.92, 0.72, 0.62)), 1, [0.12, 0.14, 0.16], bufCube, 36);
            drawSolid(mMul(mTranslate(TERMINAL[0] + 0.12, 1.16, TERMINAL[2] + 0.315), mScale(0.78, 0.56, 1)), 3, null, bufQuadXY, 6);

            /* the two pylons — always physically there, dark until started */
            [[PYLON1, lv1 > 0.3],
             [PYLON2, lv2 > 0.3 && (vo.lamp2 != null || wstate.lamps.lamp2 || lampFailT.lamp2 > 0)],
             [PYLON3, wstate.lamps.lamp0]].forEach(function (p, i) {
                const pos = p[0], on = p[1], y = pylonY[i];
                drawSolid(mMul(mTranslate(pos[0], 1.30 + y, pos[2]), mScale(0.26, 2.60, 0.26)), 1,
                          [0.10, 0.12, 0.14], bufCube, 36);
                drawSolid(mMul(mTranslate(pos[0], 0.06 + y, pos[2]), mScale(0.78, 0.12, 0.78)), 1,
                          [0.08, 0.10, 0.11], bufCube, 36);
                if (on) {
                    drawSolid(mMul(mTranslate(pos[0], 2.66 + y, pos[2]), mScale(0.42, 0.42, 0.42)), 3,
                              null, bufCube, 36);
                }
                /* the collar its ring comes out of, and the lamp in the collar:
                   lit with the ring, blinking for as long as there is none */
                const c = collarLight(i, t);
                [-1, 1].forEach(function (k) {
                    drawSolid(mMul(mTranslate(pos[0], 1.45 + y + k * 0.055, pos[2]), mScale(0.37, 0.05, 0.37)), 1, [0.15, 0.16, 0.17], bufCube, 36);
                });
                drawSolid(mMul(mTranslate(pos[0], 1.45 + y, pos[2]), mScale(0.33, 0.06, 0.33)), 1,
                          [0.03 + 2.4 * c[0], 0.03 + 2.4 * c[1], 0.03 + 2.4 * c[2]], bufCube, 36);
            });

            /* The two wall instruments, flush on their walls and unlit until
               lamp1 is up. West: the round pressure gauge (bezel ring, face,
               ticks, needle, glass glint). East: a small round dial over the
               rectangular, bolted valve plate, and beside it a round button
               recessed in its own bezel. Text plates stay rectangular. */
            [[GAUGE1, -1], [GAUGE2, 1]].forEach(function (p) {
                const pos = p[0], side = p[1];   // side: which wall it hangs on
                const wallX = pos[0] + side * 0.30;               // the wall's inner face
                const lit = lv1 > 0.3;
                /* d: how far the part's centre stands off the wall */
                const at = function (d, y, z) { return mTranslate(wallX - side * d, y, pos[2] + z); };
                const disc = function (d, y, z, depth, dia, c) {
                    drawSolid(mMul(at(d, y, z), mScale(depth, dia, dia)), 1, c, bufDisc, discN);
                };
                const ring = function (d, y, z, depth, dia, c) {
                    drawSolid(mMul(at(d, y, z), mScale(depth, dia, dia)), 1, c, bufRing, ringN);
                };
                const box = function (d, y, z, depth, h, w, c) {
                    drawSolid(mMul(at(d, y, z), mScale(depth, h, w)), 1, c, bufCube, 36);
                };
                const dial = function (y, dia) {
                    disc(0.025, y, 0, 0.05, dia * 0.94, [0.07, 0.08, 0.09]);
                    ring(0.055, y, 0, 0.11, dia, [0.22, 0.25, 0.28]);
                    disc(0.060, y, 0, 0.02, dia * 0.78, lit ? [0.36, 0.58, 0.55] : [0.05, 0.06, 0.07]);
                    for (let i = 0; i <= 8; i++) {                // scale marks, 270 degrees
                        const a = (-135 + i * 33.75) * Math.PI / 180;
                        box(0.073, y + Math.cos(a) * dia * 0.31, Math.sin(a) * dia * 0.31,
                            0.006, dia * 0.034, dia * 0.034, [0.02, 0.03, 0.03]);
                    }
                    drawSolid(mMul(mMul(mMul(at(0.080, y, 0), mRotX(-0.45)), mTranslate(0, dia * 0.13, 0)),
                                   mScale(0.006, dia * 0.30, dia * 0.028)), 1,
                              lit ? [0.55, 0.06, 0.04] : [0.10, 0.04, 0.04], bufCube, 36);
                    disc(0.086, y, 0, 0.012, dia * 0.09, [0.20, 0.22, 0.24]);
                    drawSolid(mMul(mMul(at(0.094, y + dia * 0.19, -dia * 0.12), mRotX(0.8)),
                                   mScale(0.004, dia * 0.018, dia * 0.22)), 1,
                              lit ? [0.80, 0.92, 0.95] : [0.14, 0.17, 0.19], bufCube, 36);   // glass
                };
                /* what is written on them, in the player's language */
                const lab = opts.labels && opts.labels[side < 0 ? "gauge1" : "gauge2"];
                const label = function (d, y, w, h) {
                    if (!lab) return;
                    drawSign(mMul(mMul(at(d, y, 0), mRotY(-side * Math.PI / 2)), mScale(w, h, 1)),
                             labelTex(side < 0 ? "g1" : "g2", lab), lit ? 0.62 : 0.02, 0);
                };
                if (side < 0) { dial(1.45, 0.66); box(0.02, 0.97, 0, 0.04, 0.27, 0.52, [0.16, 0.16, 0.16]); label(0.045, 0.97, 0.48, 0.24); return; }
                dial(1.74, 0.34);
                box(0.025, 1.30, 0, 0.05, 0.34, 0.66, [0.19, 0.20, 0.21]);              // the valve plate
                [[0.12, -0.28], [0.12, 0.28], [-0.12, -0.28], [-0.12, 0.28]].forEach(function (o) {
                    disc(0.060, 1.30 + o[0], o[1], 0.025, 0.045, [0.34, 0.35, 0.36]);
                });
                label(0.056, 1.30, 0.50, 0.25);
                ring(0.045, 1.30, 0.50, 0.09, 0.24, [0.24, 0.26, 0.29]);                 // button bezel
                disc(0.030, 1.30, 0.50, 0.06, 0.15, lit ? [0.55, 0.07, 0.05] : [0.16, 0.04, 0.04]);
                disc(0.062, 1.30, 0.50, 0.006, 0.04, [0.70, 0.62, 0.45]);                // indicator mark
            });

            /* overflow anomaly: pylons standing where nothing was built.
               Same two boxes as a real pylon, drawn at wrong coordinates. */
            for (let i = 0; i < Math.min(gl_.ghost, GHOST_OFFSETS.length); i++) {
                const o = GHOST_OFFSETS[i];
                drawSolid(mMul(mTranslate(o[0], 1.30, o[2]), mScale(0.26, 2.60, 0.26)), 1,
                          [0.16, 0.06, 0.07], bufCube, 36);
                drawSolid(mMul(mTranslate(o[0], 2.66, o[2]), mScale(0.36, 0.36, 0.36)), 3,
                          null, bufCube, 36);
            }

            /* The door: a portal that keeps dropping out, in a steel frame with
               the run of its leaves on show. Two posts with a guide slot down
               the inner face, a housing on each side that a leaf goes into, the
               beam over them with the rail the leaves hang from, and a sill with
               the groove. Nothing comes further out of the wall than 0.52 m: the
               walk stops at 0.70. */
            const frameC = [0.14, 0.17, 0.19];
            const dx = DOOR[0], dz = DOOR[2];
            const lipC = [0.24, 0.27, 0.285], slotC = [0.012, 0.014, 0.016], caseC = [0.105, 0.125, 0.14], lampC = [0.07, 0.20, 0.23];
            const bar = function (x, y, z, w, h, d, c) { drawSolid(mMul(mTranslate(dx + x, y, dz + z), mScale(w, h, d)), 1, c, bufCube, 36); };
            [-1, 1].forEach(function (s) {
                bar(s * 1.37, 1.65, 0.18, 0.36, 3.30, 0.66, frameC);                       // the post
                bar(s * 1.183, 1.60, 0.10, 0.014, 3.06, 0.23, slotC);                      // the slot the leaf runs in…
                bar(s * 1.185, 1.60, 0.235, 0.035, 3.06, 0.035, lipC);                     // …and its two lips
                bar(s * 1.185, 1.60, -0.035, 0.035, 3.06, 0.035, lipC);
                bar(s * 1.225, 1.62, 0.515, 0.05, 3.24, 0.03, lipC);
                bar(s * 1.515, 1.62, 0.515, 0.05, 3.24, 0.03, lipC);
                bar(s * 1.37, 1.75, 0.517, 0.035, 0.90, 0.02, lampC);
                bar(s * 2.15, 1.56, 0.23, 1.20, 3.12, 0.18, caseC);                        // the housing
                [0.42, 1.56, 2.70].forEach(function (y) { bar(s * 2.15, y, 0.335, 1.20, 0.09, 0.05, frameC); });
                bar(s * 2.72, 1.60, 0.24, 0.07, 3.20, 0.24, frameC);
                [0.16, 1.02, 2.14, 3.0].forEach(function (y) { bar(s * 2.62, y, 0.335, 0.05, 0.05, 0.03, lipC); bar(s * 1.68, y, 0.335, 0.05, 0.05, 0.03, lipC); });
            });
            bar(0, 3.62, 0.16, 5.56, 0.56, 0.62, frameC);                                  // the beam, up to the wall over it
            bar(0, 3.355, 0.485, 5.56, 0.05, 0.03, lipC);
            bar(0, 3.86, 0.485, 5.56, 0.05, 0.03, lipC);
            bar(0, 3.62, 0.482, 0.62, 0.30, 0.05, caseC);                                  // the drive, over the seam
            bar(0, 3.255, 0.255, 5.36, 0.055, 0.045, lipC);                                // the rail
            bar(0, 0.022, 0.18, 5.56, 0.044, 0.62, caseC);                                 // the sill
            bar(0, 0.046, 0.10, 5.36, 0.006, 0.16, slotC);
            [0.005, 0.195].forEach(function (z) { bar(0, 0.050, z, 5.36, 0.014, 0.016, lipC); });
            /* The airlock leaves. Halted (door.c fixed), the loop stops and
               the door is a door: two steel leaves and three bolts across
               the seam. The override retracts the bolts and slides the
               leaves into the wall (vo.door 0 → 1); open, they are gone. */
            const leaf = doorLeaf();
            if (leaf >= 0 && leaf < 0.999) {
                const slide = leaf * 1.32;
                const leafC = [0.15, 0.17, 0.19];
                drawSolid(mMul(mTranslate(dx - 0.63 - slide, 1.58, dz + 0.10), mScale(1.24, 3.06, 0.18)), 1, leafC, bufCube, 36);
                drawSolid(mMul(mTranslate(dx + 0.63 + slide, 1.58, dz + 0.10), mScale(1.24, 3.06, 0.18)), 1, leafC, bufCube, 36);
                [-1, 1].forEach(function (s) {
                    const x = s * (0.63 + slide);
                    [-0.38, 0.38].forEach(function (k) {                                    // what it hangs on, two to a leaf
                        bar(x + k, 3.255, 0.29, 0.17, 0.11, 0.05, lipC);
                        bar(x + k, 3.16, 0.225, 0.07, 0.20, 0.03, frameC);
                    });
                    if (slide < 0.70) {                                                     // the ribs go in after it
                        [0.42, 2.72].forEach(function (y) { bar(x, y, 0.20, 1.10, 0.10, 0.03, frameC); });
                        bar(x - s * 0.58, 1.58, 0.20, 0.05, 3.0, 0.03, lipC);
                    }
                });
                const bolt = vo.bolts != null ? vo.bolts : 0;
                if (bolt < 0.999) {
                    [0.75, 1.6, 2.45].forEach(function (by) {
                        drawSolid(mMul(mTranslate(dx, by, dz + 0.22), mScale(0.10 + 0.52 * (1 - bolt), 0.12, 0.10)), 1,
                                  [0.42, 0.30, 0.08], bufCube, 36);
                    });
                }
            }

            /* ---------- the other side of the threshold ----------------
               Until now nothing at all was drawn past the north wall, so an
               open door showed 36 metres of unbroken floor and then black.
               This is the sector break the ending is about: the void below,
               the plating that tore off and is still going down, live
               conduit hanging out of the lip, and the warning plate that
               came off its bracket.

               Always drawn, from any distance: it used to begin nine metres
               from the wall, and the passage, the plate and the light on both
               jumped into view in one frame as he walked up. What is not in
               the doorway is behind the wall and fails the depth test. NOT
               gated on the door being open either: the tear and the plate are
               the clue, and they have to exist before the door does. Through
               the failing portal (alpha 0.62..1.0) the player catches flickers
               of the break long before he can reach it.

               +14 draw calls here, all from bufCube / bufQuadXZ / bufQuadXY
               with a different matrix. Zero buffers, textures or programs
               allocated — same rule as the anomalies. */
            {
                /* The void itself: the same floor quad, far below, tracking
                   the camera down so the fall never reaches a bottom. A fixed
                   y would put the plane in his face at t = 5.6 s, because
                   cam.y = 1.37 - 4.9k^2 crosses -26 well before the fade. */
                drawSolid(mMul(mTranslate(0, Math.min(-24, cam.y - 26), zN - 40),
                               mScale(150, 1, 150)), 5, null, bufQuadXZ, 6);

                /* The corridor: floor, walls, ceiling and a rib every two
                   metres. As wireframe it is the same boxes drawn with the
                   compiler's lattice (kind 9). */
                if (bridge.active || wstate.door === "open" || leaf > 0.001) {
                    const wire = bridge.active && bridge.wire;
                    const kind = wire ? 9 : 1, cyan = [0.12, 0.14, 0.16];
                    if (wire) gl.uniform1f(progScene.u.uCompile, 0);
                    const part = function (x, y, z, sx, sy, sz, c, rot) {
                        let m = mTranslate(x, y, z);
                        if (rot) m = mMul(m, rot);
                        drawSolid(mMul(m, mScale(sx, sy, sz)), kind, wire ? cyan : c, bufCube, 36);
                    };
                    const half = BRIDGE_W / 2 + 0.1;
                    /* its own three ceiling lamps, dying toward the far end;
                       the room's are out of sight from here */
                    const lamp = function (u, i, depth, power) {
                        gl.uniform3f(u, 0, 2.9, zN - depth); gl.uniform1f(i, power);
                    };
                    /* the lock is drinking their power: they brown out and stutter */
                    const pw = bridge.active ? bridge.power : 1;
                    const sag = pw * (pw > 0.9 || Math.sin(t * 23) * Math.sin(t * 7.1) > -0.5 * pw ? 1 : 0.35) + 0.07;
                    lamp(progScene.u.uL0, progScene.u.uI0, 2.0, 0.85 * sag);
                    lamp(progScene.u.uL1, progScene.u.uI1, 7.5, 0.55 * sag);
                    lamp(progScene.u.uL2, progScene.u.uI2, 13.4, 0.40 * sag);
                    for (let i = 0; i < BRIDGE_LEN / BRIDGE_TILE; i++) {
                        const tl = bridge.active ? bridge.tiles[i] : null;
                        const y = tl ? tl.y : 0;
                        const zc = zN - BRIDGE_TILE * (i + 0.5);
                        const rot = tl && tl.drop ? mMul(mRotX(tl.spin * 0.7), mRotZ(tl.spin * (i % 2 ? 0.5 : -0.5))) : null;
                        if (y > -80) part(0, -0.1 + y, zc, BRIDGE_W, 0.2, BRIDGE_TILE * 0.985,
                                          i % 2 ? [0.105, 0.11, 0.115] : [0.095, 0.10, 0.105], rot);
                        part(-half, 1.6, zc, 0.2, 3.4, BRIDGE_TILE, [0.115, 0.125, 0.13]);
                        part(half, 1.6, zc, 0.2, 3.4, BRIDGE_TILE, [0.115, 0.125, 0.13]);
                        part(0, 3.38, zc, BRIDGE_W + 0.4, 0.18, BRIDGE_TILE, [0.07, 0.075, 0.08]);
                        if (i % 2 === 1) {
                            part(0, 3.20, zc, BRIDGE_W, 0.16, 0.22, [0.15, 0.16, 0.17]);
                            part(-BRIDGE_W / 2 + 0.07, 1.6, zc, 0.14, 3.2, 0.22, [0.15, 0.16, 0.17]);
                            part(BRIDGE_W / 2 - 0.07, 1.6, zc, 0.14, 3.2, 0.22, [0.15, 0.16, 0.17]);
                        }
                    }
                    /* the far wall and the doorway he thinks he is walking to */
                    const ze = zN - BRIDGE_LEN - 0.1;
                    part(0, 1.6, ze, BRIDGE_W + 0.4, 3.4, 0.2, [0.07, 0.075, 0.08]);
                    part(0, 1.15, ze + 0.12, 1.0, 2.3, 0.05, [0.30, 0.22, 0.11]);
                    part(0, 1.12, ze + 0.15, 0.78, 2.2, 0.04, [0.02, 0.02, 0.025]);
                    part(0, 2.55, ze + 0.15, 0.34, 0.08, 0.04, [0.75, 0.52, 0.18]);
                }
                /* fractures creeping out from under his feet, floor still whole */
                if (bridge.active && bridge.hold && !bridge.wire) {
                    const g = 1 - bridge.power;
                    gl.uniform1f(progScene.u.uCompile, 0);
                    for (let i = 0; i < Math.floor(g * 11); i++) {
                        const side = i % 2 ? 1 : -1;
                        drawSolid(mMul(mMul(mTranslate(bridge.hold.x + side * (0.18 + i * 0.09), 0.012,
                                                       bridge.hold.z + (i % 3 - 1) * 0.55 * i * 0.4), mRotY(i * 1.3)),
                                       mScale(0.10 + 0.5 * g, 1, 0.25 + 1.5 * g)), 9, [0.1, 0.1, 0.1], bufQuadXZ, 6);
                    }
                }
                if (bridge.shut > 0) {
                    /* the blast door, dropping into the 3 m gap behind him */
                    const leafY = 1.6 + (1 - bridge.shut) * 3.3;
                    drawSolid(mMul(mTranslate(dx, leafY, zN), mScale(2.6, 3.2, 0.36)), 1, [0.13, 0.15, 0.17], bufCube, 36);
                    drawSolid(mMul(mTranslate(dx, leafY, zN - 0.2), mScale(2.2, 0.14, 0.06)), 1, [0.42, 0.30, 0.08], bufCube, 36);
                }
                roomLamps();

                /* Knocked off its bracket and leaning on the west jamb. x is
                   2.10 out so it sits clear of the 3.0 m doorway gap and the
                   player never walks through it. */
                drawSolid(mMul(mMul(mTranslate(dx - 2.10, 0.46, zN + 1.15),
                                    mMul(mMul(mRotY(0.62), mRotX(-0.42)), mRotZ(-0.26))),
                               mScale(0.95, 0.68, 1)), 8, null, bufQuadXY, 6);
                /* the snapped bracket, still on the jamb */
                drawSolid(mMul(mMul(mTranslate(dx - 1.44, 1.98, zN + 0.55), mRotZ(0.34)),
                               mScale(0.06, 0.42, 0.06)), 1, frameC, bufCube, 36);
            }

            /* leak anomaly: the room kept copies of a door it was told to
               forget. Same three bars and the same portal, moved and
               turned — capped at the length of DUP_OFFSETS. */
            for (let i = 0; i < Math.min(gl_.dup, DUP_OFFSETS.length); i++) {
                const o = DUP_OFFSETS[i];
                const bx = dx + o[0], bz = dz + o[2], ry = o[3];
                const place = function (px, py, pz, sx, sy, sz) {
                    return mMul(mMul(mTranslate(bx, py, bz), mRotY(ry)),
                                mMul(mTranslate(px, 0, pz), mScale(sx, sy, sz)));
                };
                drawSolid(place(-1.30, 1.60, 0, 0.22, 3.30, 0.30), 1, frameC, bufCube, 36);
                drawSolid(place( 1.30, 1.60, 0, 0.22, 3.30, 0.30), 1, frameC, bufCube, 36);
                drawSolid(place( 0.00, 3.32, 0, 2.82, 0.24, 0.30), 1, frameC, bufCube, 36);
            }

            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.depthMask(false);
            /* the lock on the shut leaf: red, and brighter for every watt it takes */
            if (bridge.active && bridge.shut > 0.98) {
                const grab = 0.35 + 0.65 * (1 - bridge.power), beatL = 0.7 + 0.3 * Math.sin(t * (4 + 9 * grab));
                [-0.8, 0, 0.8].forEach(function (x) { glow(view, proj, [dx + x, 1.62, zN - 0.34], [0.7, 0.36], [1.0, 0.20, 0.10], grab * beatL); });
                glow(view, proj, [dx, 1.62, zN - 0.5], [4.2, 2.6], [1.0, 0.16, 0.08], 0.28 * grab * beatL);
            }
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(progScene.p);
            drawSolid(mMul(mTranslate(dx, 1.60, dz + 0.02), mScale(2.50, 3.10, 1)), 2, null, bufQuadXY, 6);
            for (let i = 0; i < Math.min(gl_.dup, DUP_OFFSETS.length); i++) {
                const o = DUP_OFFSETS[i];
                drawSolid(mMul(mMul(mTranslate(dx + o[0], 1.60, dz + o[2]), mRotY(o[3])),
                               mScale(2.50, 3.10, 1)), 2, null, bufQuadXY, 6);
            }

            /* additive light bloom + dust */
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            glow(view, proj, [TERMINAL[0] + 0.12, 1.16, TERMINAL[2] + 0.34], [3.4, 3.0], [0.35, 0.85, 1.0], 0.55 * (0.35 + 0.65 * wake));
            glow(view, proj, [TERMINAL[0] + 0.12, 1.16, TERMINAL[2] + 0.34], [1.5, 1.3], [0.65, 1.0, 1.0], 0.85 * (0.35 + 0.65 * wake));
            /* the CRT's cold light washing the ceiling over the desk */
            glow(view, proj, [TERMINAL[0] - 0.6, hNow - 0.7, TERMINAL[2] + 1.8], [7.5, 3.2], [0.30, 0.80, 0.90],
                 0.10 * (0.35 + 0.65 * wake));
            /* the fuse box's own pilot light */
            glow(view, proj, [FUSEBOX[0] + 0.21, 1.83, 2.10], [0.42, 0.42], [1.0, 0.55, 0.18], 0.34 + 0.10 * Math.sin(t * 2.1));
            glowNook(view, proj, t, hw);
            /* the overhead lamp's duty glow (drawCeiling), barely there */
            glow(view, proj, [1.1, hNow - 0.84, -4.9], [0.75, 0.45], [1.0, 0.55, 0.25],
                 0.16 + 0.04 * Math.sin(t * 1.3));
            if (lv1 > 0.05) {
                const k1 = Math.min(2.2, lv1 / 0.85);
                glow(view, proj, [PYLON1[0], 2.66 + pylonY[0], PYLON1[2]], [3.0, 3.0], [0.45, 0.9, 1.0], 0.55 * k1);
                /* the light standing in the fog: a wide soft cone around the
                   head, as thick as the fog is (it goes with the fans) */
                const fogNow = vo.fog != null ? vo.fog : wstate.fog;
                glow(view, proj, [PYLON1[0], 1.9, PYLON1[2]], [9.0, 6.5], [0.40, 0.78, 0.95],
                     Math.min(0.32, fogNow * 1.6) * Math.min(1.4, k1));
                if (wstate.lamps.lamp1 && wstate.lamps.lamp0) glow(view, proj, [PYLON3[0], 2.66 + pylonY[2], PYLON3[2]], [2.2, 2.2], [1.0, 0.78, 0.5], 0.35);
            }
            if (lv2 > 0.05 && (vo.lamp2 != null || wstate.lamps.lamp2)) {
                glow(view, proj, [PYLON2[0], 2.66 + pylonY[1], PYLON2[2]], [3.0, 3.0], [0.45, 0.9, 1.0], 0.55 * Math.min(2.2, lv2 / 0.85));
            }
            /* the arc behind the partition: its glare over the top edge */
            if (kn > 0.01) {
                glow(view, proj, [-3.4, 2.32, BARRIER_Z() - 0.35], [0.9, 0.30], [0.62, 0.92, 1.0], 0.95 * kn);
                glow(view, proj, [-3.4, 2.30, BARRIER_Z() - 0.35], [4.2, 1.5], [0.35, 0.75, 1.0], 0.42 * kn);
            }
            /* the anchor rings: a band of light round each pylon's waist */
            [PYLON1, PYLON2, PYLON3].forEach(function (p, i) {
                const y = 1.45 + pylonY[i], lv = ringLevel(i);
                if (lv > 0.01) ringOf(view, proj, p[0], y, p[2], 0.44, ringSpin[i], lv);
                /* torn off: the same ring, thrown wide and up, going out */
                if (vo.torn != null && vo.torn < 1 && vo.tore[i]) {
                    const u = vo.torn;
                    ringOf(view, proj, p[0], y + 0.9 * u, p[2], 0.44 + 1.9 * (1 - (1 - u) * (1 - u)), ringSpin[i], 1.5 * (1 - u));
                }
                /* no ring: the lamp in its collar, on the side he is on, or the
                   depth test eats it */
                const c = lv > 0.05 ? 0 : faultBeat(t, i);
                if (c > 0.01) {
                    const ox = cam.x - p[0], oz = cam.z - p[2], d = Math.hypot(ox, oz) || 1;
                    const at = [p[0] + ox / d * 0.36, y, p[2] + oz / d * 0.36], k = faultColor(), far = farther(p[0], p[2]);
                    glow(view, proj, at, [0.62 * far, 0.40 * far], k, 0.80 * c);
                    glow(view, proj, at, [2.2 * far, 1.5 * far], k, 0.26 * c);
                }
                /* the moment it catches, and the moment it tears */
                const fl = vo.flare ? vo.flare[i] : 0;
                if (fl > 0.01) {
                    glow(view, proj, [p[0], y, p[2]], [7.0, 1.1], [0.55, 0.95, 1.0], 0.95 * fl);
                    glow(view, proj, [p[0], y, p[2]], [3.6, 3.6], [0.35, 0.85, 1.0], 0.55 * fl);
                }
            });
            /* a name the hall never had: a ring closes where there is no pylon */
            if (vo.seek) ringOf(view, proj, vo.seek[0], 1.45, vo.seek[2], vo.seek[3], t * 2.2, vo.seek[4]);
            /* the interlock: a red strobe over the partition while the rams work */
            if (vo.strobe > 0 && Math.sin(t * 38) > 0.2) {
                glow(view, proj, [0, 1.3, zN + 5.4], [rm.w * 0.9, 3.2], [1.0, 0.16, 0.10], 0.42 * vo.strobe);
                glow(view, proj, [0, hNow - 0.5, zN + 5.4], [1.2, 1.2], [1.0, 0.25, 0.12], 0.9 * vo.strobe);
            }
            /* a door that will not take the command: the frame flashes red */
            if (vo.doorFlash > 0) {
                glow(view, proj, [dx, 1.6, dz + 0.3], [3.6, 4.0], [1.0, 0.18, 0.12], Math.min(0.9, 0.38 * vo.doorFlash));
            }
            /* the bolt lamps: red while thrown, green as they draw */
            if (leaf >= 0 && leaf < 0.999) {
                const bolt = vo.bolts != null ? vo.bolts : 0;
                const bc = bolt > 0.9 ? [0.3, 1.0, 0.45] : [1.0, 0.22, 0.12];
                glow(view, proj, [dx + 1.05 + leaf * 1.32, 2.95, dz + 0.24], [0.28, 0.28], bc, 0.9);
                glow(view, proj, [dx - 1.05 - leaf * 1.32, 2.95, dz + 0.24], [0.28, 0.28], bc, 0.9);
            }
            /* his code on its way from the terminal to the pylon it names */
            if (vo.pulse) {
                const to = [PYLON1, PYLON2, PYLON3][vo.pulse.to], ty = 1.45 + pylonY[vo.pulse.to];
                for (let i = 0; i < 5; i++) {
                    const k = vo.pulse.k - i * 0.045;
                    if (k < 0) continue;
                    glow(view, proj, [TERMINAL[0] + (to[0] - TERMINAL[0]) * k, 1.1 + (ty - 1.1) * k + Math.sin(k * Math.PI) * 0.9,
                                      TERMINAL[2] + (to[2] - TERMINAL[2]) * k], [0.7 - i * 0.1, 0.7 - i * 0.1], [0.2, 0.95, 1.0], 1.0 - i * 0.17);
                }
            }
            const doorOpen = wstate.door === "open";
            /* An additive billboard 5.2 x 6.4 metres across is a floodlight
               once you are standing in it: at half a metre it covers the
               frame several times over and adds 0.85 of its own colour to
               every pixel. That is what turned the last seconds of the
               episode into a white card. So fade it as the camera closes,
               and put what is left on the JAMBS — the doorway has to go dark
               exactly when the player needs to see through it. */
            const dDoor = Math.hypot(cam.x - dx, cam.z - dz);
            const nearD = Math.min(1, Math.max(0, (dDoor - 1.0) / 3.6));
            if (doorOpen) {
                const amber = [1.0, 0.62, 0.18];
                glow(view, proj, [dx - 1.33, 1.75, dz + 0.20], [0.20, 1.20], amber, 0.30 * nearD);
                glow(view, proj, [dx + 1.33, 1.75, dz + 0.20], [0.20, 1.20], amber, 0.30 * nearD);
            } else {
                glow(view, proj, [dx, 1.60, dz + 0.05], [5.2, 6.4], [0.25, 0.75, 0.9],
                     wstate.door === "halted" ? 0.08
                       : (0.30 + 0.20 * Math.sin(t * 3.1)) * (0.5 + gAmt * 0.5));
            }

            /* the anomaly: a camera-facing slab, drawn before the additive
               passes so the light bleeds around it rather than through it */
            if (ent.alive) {
                gl.useProgram(progScene.p);
                const ex = ent.x - cam.x, ez = ent.z - cam.z;
                const eyaw = Math.atan2(ex, ez);
                drawSolid(mMul(mMul(mTranslate(ent.x, 1.05, ent.z), mRotY(eyaw)),
                               mScale(1.05, 2.10, 1)), 4, null, bufQuadXY, 6);
            }

            drawSmoke(t, view, proj, zN, hNow, lv1);

            gl.useProgram(progDust.p);
            gl.uniformMatrix4fv(progDust.u.uProj, false, proj);
            gl.uniformMatrix4fv(progDust.u.uView, false, view);
            gl.uniform3f(progDust.u.uCam, cam.x, cam.y, cam.z);
            gl.uniform1f(progDust.u.uTime, t);
            gl.uniform1f(progDust.u.uWarm, warmK);
            gl.bindBuffer(gl.ARRAY_BUFFER, bufDust);
            gl.enableVertexAttribArray(progDust.a.aPos);
            gl.vertexAttribPointer(progDust.a.aPos, 3, gl.FLOAT, false, 12, 0);
            gl.drawArrays(gl.POINTS, 0, DUST_N);

            gl.depthMask(true);
            gl.disable(gl.BLEND);

            postPass(t, gAmt, w, h);
        }

        /* the dark at the edges comes in a little with every beat of the pulse
           he hears: opts.beat() is the seconds since the last one */
        function pulseK() {
            const b = opts.beat ? opts.beat() : NaN;
            const at = b >= 0 && b < 2 ? b : (pro.t % 1.05);
            return Math.exp(-at * 4.2) * Math.min(1, at / 0.05);
        }
        /* ---- post: barrel, tears, colour split, scanlines, vignette ---- */
        function postPass(t, gAmt, w, h) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, w, h);
            gl.useProgram(progPost.p);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, fboTex);
            gl.uniform1i(progPost.u.uTex, 0);
            gl.uniform1f(progPost.u.uTime, t);
            gl.uniform1f(progPost.u.uGlitch, gAmt);
            gl.uniform1f(progPost.u.uWake, wake);
            gl.uniform1f(progPost.u.uScan, opts.scan != null ? opts.scan : 1);
            gl.uniform1f(progPost.u.uVig, opts.vignette != null ? opts.vignette : 1);
            /* the prologue's own: the colour split while his eyes come back,
               the dark at the edges */
            gl.uniform1f(progPost.u.uFlash, flash);
            gl.uniform1f(progPost.u.uFade, Math.max(cut.fade, pro.fade, bridge.fade));
            gl.uniform1f(progPost.u.uWarm, pro.active ? pro.warm : 0);
            gl.uniform1f(progPost.u.uMood, (opts.mood || 0) * (opts.mood < 0 && !pro.active ? 1 - 0.8 * warmK : 1));      // daybreak takes the moon out
            if (progPost.u.uAberr) gl.uniform1f(progPost.u.uAberr,
                pro.active ? Math.min(1, pro.warm * 0.22 + 0.8 * Math.max(0, 1 - pro.wakeT / PRO_WAKE)) : (wk.active ? Math.max(0, 1 - wk.t / 4) * 0.6 : 0));
            if (progPost.u.uVigX) gl.uniform1f(progPost.u.uVigX,
                pro.active ? (0.46 + 0.13 * pulseK()) * (1 - 0.7 * pro.warm) + 0.40 * Math.max(0, 1 - pro.wakeT / PRO_WAKE) : 0);
            if (progPost.u.uDream) gl.uniform1f(progPost.u.uDream, pro.active ? 0.85 + 0.15 * pulseK() : 0);
            bindGeom(progPost, bufQuadXY);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        /* The ceiling he wakes up under. A flat slab was fine while nobody
           looked up; now the first thing on screen is the ceiling from the
           floor, so it has structure: cross beams, two girders, a pipe run,
           a cable tray, a vent grille and the housing of the overhead lamp
           (its duty glow is drawn with the other lights). It follows the
           room's height from /etc/void.conf like the walls do, and takes the
           terminal's cold light like every kind-1 solid. */
        /* the box on the south wall: cover, sticker, four notches and an arrow */
        function drawFusebox(zS, hh) {
            const x = FUSEBOX[0], face = zS - 0.15, steel = [0.15, 0.16, 0.165];
            drawSolid(mMul(mTranslate(x, 1.50, face - 0.06), mScale(0.66, 0.86, 0.12)), 1, steel, bufCube, 36);
            [-0.18, 0.18].forEach(function (dx) {                          // conduits up to the ceiling
                drawSolid(mMul(mTranslate(x + dx, (1.93 + hh) / 2, face - 0.05), mScale(0.05, Math.max(0.1, hh - 1.93), 0.05)), 1, [0.11, 0.115, 0.12], bufCube, 36);
            });
            drawSolid(mMul(mTranslate(x + 0.21, 1.83, face - 0.125), mScale(0.035, 0.035, 0.02)), 1, [0.80, 0.42, 0.10], bufCube, 36);
            const lab = opts.labels && opts.labels.fusebox;
            drawSign(mMul(mMul(mTranslate(x, 1.46, face - 0.125), mRotY(Math.PI)), mScale(0.58, 0.66, 1)), fuseTex(lab || ["", ""], opts.cycle ? opts.cycle.notches : 4), 0.30, 0);
        }
        function fuseTex(lines, notches) {
            return signTex("fuse:" + (notches === 4 ? "" : notches + ":") + lines.join("|"), 448, 512, function (g, w, h) {
                const b = g.createLinearGradient(0, 0, w, h);
                b.addColorStop(0, "#4a4f50"); b.addColorStop(1, "#33383a");
                g.fillStyle = b; g.fillRect(0, 0, w, h);
                for (let i = 0; i < 60; i++) {                             // wear
                    g.fillStyle = "rgba(" + (i % 2 ? "10,10,10" : "150,150,140") + ",0.07)";
                    g.fillRect(w * prand(i, 3), h * prand(i, 5), 30 * prand(i, 7), 2);
                }
                g.fillStyle = "#c9a227"; g.fillRect(34, 40, w - 68, 150);
                g.fillStyle = "#17140c"; g.textAlign = "center"; g.textBaseline = "middle";
                lines.slice(0, 2).forEach(function (l, i) {
                    let px = i ? 34 : 44;
                    do { g.font = "bold " + px + "px 'Arial Narrow', Arial, sans-serif"; px -= 2; } while (g.measureText(l).width > w - 100 && px > 12);
                    g.fillText(l, w / 2, i ? 150 : 92);
                });
                /* scratched with a nail: four strokes and an arrow forward */
                const stroke = function (pts, lw, c) {
                    g.strokeStyle = c; g.lineWidth = lw; g.lineCap = "round";
                    g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
                };
                for (let i = 0; i < notches; i++) {
                    const x = notches === 4 ? 74 + i * 50 : 54 + i * 200 / (notches - 1), top = 262 + 10 * prand(i, 11), bot = 398 + 14 * prand(i, 13), lean = 10 * (prand(i, 17) - 0.5);
                    stroke([[x + 3, top + 3], [x + lean + 3, bot + 3]], 12, "rgba(0,0,0,0.45)");
                    stroke([[x, top], [x + lean, bot]], 8, "#e9e4d2");
                }
                [["rgba(0,0,0,0.45)", 12, 3], ["#e9e4d2", 8, 0]].forEach(function (s) {
                    stroke([[290 + s[2], 330 + s[2]], [384 + s[2], 326 + s[2]]], s[1], s[0]);
                    stroke([[352 + s[2], 296 + s[2]], [386 + s[2], 326 + s[2]], [354 + s[2], 360 + s[2]]], s[1], s[0]);
                });
            });
        }

        /* CYCLE 42: a steel cabinet, two leaves and a plate on the left one. The
           wall hides it until it has been moved past it */
        function drawNiche(hw) {
            if (hw < 10.5) return;
            const x = NICHE[0], z = NICHE[2], f = x - 0.25, steel = [0.20, 0.225, 0.235], dark = [0.07, 0.08, 0.085], rim = [0.30, 0.33, 0.34];
            const box = function (bx, by, bz, sx, sy, sz, c) { drawSolid(mMul(mTranslate(bx, by, bz), mScale(sx, sy, sz)), 1, c, bufCube, 36); };
            box(x, 0.98, z, 0.50, 1.84, 1.04, steel);
            box(x, 0.03, z, 0.44, 0.06, 0.96, dark);
            box(x - 0.01, 1.92, z, 0.54, 0.04, 1.08, rim);
            box(f - 0.004, 0.98, z, 0.012, 1.74, 0.014, dark);                       // where the leaves meet
            [-0.06, 0.06].forEach(function (d) { box(f - 0.03, 1.02, z + d, 0.03, 0.20, 0.022, rim); });
            for (let i = 0; i < 5; i++) [-0.26, 0.26].forEach(function (d) { box(f - 0.004, 0.34 + i * 0.05, z + d, 0.012, 0.016, 0.30, dark); });
            const lab = opts.labels && opts.labels.niche;
            if (lab) {
                box(f - 0.008, 1.46, z, 0.016, 0.44, 0.86, dark);
                drawSign(mMul(mMul(mTranslate(f - 0.022, 1.46, z), mRotY(-Math.PI / 2)), mScale(0.80, 0.40, 1)), labelTex("niche", lab), 0.34, 0);
            }
        }

        /* the cable from the fuse box, the way its arrow points: along the south
           wall, round the corner, and into the wall over the table's foot. What
           is behind the wall is drawn too, the wall hides it */
        function drawNook(t, zS, hw) {
            const T = TABLE, box = function (x, y, z, w, h, d, c) { drawSolid(mMul(mTranslate(x, y, z), mScale(w, h, d)), 1, c, bufCube, 36); };
            const clip = [0.30, 0.32, 0.33], wood = [0.40, 0.385, 0.375], leg = [0.22, 0.23, 0.24];
            /* a two-core flex, 14 mm, stapled down every couple of metres; between
               the staples it lies the way it was dropped */
            const zc = zS - 0.21, xc = -T.was + 0.42, zt = T.z + 0.62, flex = [0.50, 0.55, 0.58];
            const run = function (a, b, slack) {
                const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 0.55)), up = Math.abs(b[1] - a[1]) > 0.1;
                let p = a;
                for (let i = 1; i <= n; i++) {
                    const k = i / n, off = i < n ? slack * (prand(i * 5 + Math.round(a[0] * 7), 21) - 0.5) : 0;
                    const q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
                    if (up || Math.abs(b[2] - a[2]) > Math.abs(b[0] - a[0])) q[0] += off; else q[2] += off;
                    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], len = Math.hypot(dx, dy, dz) + 0.008;
                    const turn = up ? mRotZ(Math.atan2(dy, dx)) : mRotY(-Math.atan2(dz, dx));
                    drawSolid(mMul(mMul(mTranslate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), turn), mScale(len, 0.014, 0.014)), 1, flex, bufCube, 36);
                    p = q;
                }
            };
            const lie = 0.012;
            run([FUSEBOX[0], 1.08, zS - 0.165], [FUSEBOX[0], lie, zS - 0.165], 0.02);
            run([FUSEBOX[0], lie, zS - 0.165], [FUSEBOX[0] - 0.10, lie, zc], 0);
            run([FUSEBOX[0] - 0.10, lie, zc], [xc, lie, zc], 0.055);
            for (let x = FUSEBOX[0] - 0.9; x > xc; x -= 2.2) box(x, 0.012, zc, 0.022, 0.024, 0.075, clip);
            run([xc, lie, zc], [xc, lie, zt], 0.055);
            box(xc, 0.012, 0.6, 0.075, 0.024, 0.022, clip);
            run([xc, lie, zt], [T.x0 + 0.03, lie, zt], 0.03);                                  // through the wall
            run([T.x0 + 0.03, lie, zt], [T.x0 + 0.03, lie, T.z - 0.34], 0.02);
            run([T.x0 + 0.03, lie, T.z - 0.34], [T.x0 + 0.03, T.y - 0.02, T.z - 0.34], 0);
            cutLine(t, hw);

            /* the table: a board on four legs and a rail between them */
            const mid = (T.x0 + T.x1) / 2, len = T.x1 - T.x0;
            box(mid, T.y - 0.03, T.z, len, 0.05, T.w, wood);
            box(mid, T.y - 0.11, T.z, len - 0.16, 0.10, T.w - 0.14, leg);
            [T.x0 + 0.09, T.x1 - 0.09].forEach(function (x) {
                [-1, 1].forEach(function (k) { box(x, (T.y - 0.06) / 2, T.z + k * (T.w / 2 - 0.07), 0.06, T.y - 0.06, 0.06, leg); });
            });
            /* on the end that shows: a scrap he tried the window on, and the pen */
            const flat = function (x, z, w, h, turn, tex, lit) {
                gl.uniform1f(progScene.u.uWarm, warmK * 0.22);          // paper stays paper
                drawSign(mMul(mMul(mMul(mTranslate(x, T.y + 0.002, z), mRotY(turn)), mRotX(-Math.PI / 2)), mScale(w, h, 1)), tex, lit, 0);
                gl.uniform1f(progScene.u.uWarm, warmK);
            };
            const lit = 0.34 + 0.20 * warmK;
            flat(-7.84, T.z - 0.12, 0.42, 0.30, -0.12, scrapTex(), lit);             // half of it is in the wall
            drawSolid(mMul(mMul(mTranslate(-7.60, T.y + 0.012, T.z + 0.17), mRotY(0.5)), mScale(0.17, 0.014, 0.014)), 1, [0.16, 0.30, 0.52], bufCube, 36);
            if (hw < T.was + 0.3) return;

            /* where the wall used to stand: a pale line across the floor */
            const zN = -wstate.room.d + 2.4;
            [-1, 1].forEach(function (k) { box(k * T.was, 0.004, (zN + zS) / 2, 0.30, 0.008, wstate.room.d, [0.105, 0.115, 0.125]); });
            /* the lamp he left her, a stool, and the sheet */
            const lx = T.x0 + 0.13, lz = T.z - 0.27;
            box(lx, T.y + 0.012, lz, 0.17, 0.024, 0.17, leg);
            drawSolid(mMul(mMul(mTranslate(lx, T.y + 0.20, lz), mRotZ(-0.18)), mScale(0.022, 0.38, 0.022)), 1, clip, bufCube, 36);
            drawSolid(mMul(mMul(mTranslate(lx + 0.15, T.y + 0.42, lz + 0.06), mRotZ(-0.35)), mScale(0.30, 0.020, 0.022)), 1, clip, bufCube, 36);
            drawSolid(mMul(mMul(mTranslate(lx + 0.29, T.y + 0.36, lz + 0.10), mRotZ(-0.12)), mScale(0.17, 0.09, 0.15)), 1, leg, bufCube, 36);
            drawSolid(mMul(mTranslate(lx + 0.29, T.y + 0.308, lz + 0.10), mScale(0.10, 0.016, 0.09)), 1,
                      warmK > 0.02 ? [2.2 * warmK, 1.9 * warmK, 1.85 * warmK] : [0.05, 0.05, 0.06], bufCube, 36);
            box(T.stool[0], 0.45, T.stool[1], 0.34, 0.04, 0.34, wood);
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { box(T.stool[0] + k[0] * 0.13, 0.215, T.stool[1] + k[1] * 0.13, 0.035, 0.43, 0.035, leg); });
            flat(T.sheet, T.z + 0.05, 0.44, 0.60, 0.03, sheetTex(), 0.30 + 0.40 * warmK + 0.12 * sheet.day);
        }
        /* where the wall was put down across the table: the edge of the cut has
           not settled. A thin line round the section, broken into dashes that
           drop out and jump, and crumbs of the board that cannot decide which
           side they are on */
        function cutLine(t, hw) {
            const T = TABLE, x = -hw + 0.156;
            if (x < T.x0 + 0.05 || x > T.x1 - 0.05) return;
            const tick = Math.floor(t * 11), slow = Math.floor(t * 2.3);
            const top = T.y + 0.004, bot = T.y - 0.062, low = T.y - 0.168, a = T.w / 2 + 0.008, b = (T.w - 0.14) / 2 + 0.008;
            const path = [[-a, top], [a, top], [a, bot], [b, bot], [b, low], [-b, low], [-b, bot], [-a, bot], [-a, top]];
            let n = 0;
            for (let i = 0; i + 1 < path.length; i++) {
                const p = path[i], q = path[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(L / 0.11)), flat = Math.abs(q[0] - p[0]) > 0.01;
                for (let k = 0; k < m; k++, n++) {
                    const f = prand(n * 13 + tick, 41), hold = prand(n * 7 + slow, 43);
                    if (f < 0.10 || hold < 0.12) continue;                                     // dropped out
                    const jump = f > 0.93 ? (prand(n + tick, 47) - 0.5) * 0.10 : 0, u = (k + 0.5) / m, lum = 0.35 + 0.65 * f;
                    drawSolid(mMul(mTranslate(x, p[1] + (q[1] - p[1]) * u + (flat ? jump * 0.4 : 0), T.z + p[0] + (q[0] - p[0]) * u + jump),
                                   mScale(0.008, flat ? 0.006 : L / m * 0.94, flat ? L / m * 0.94 : 0.006)), 11, [0.30 * lum, 0.92 * lum, 1.0 * lum], bufCube, 36);
                }
            }
            /* a slice of it slips along the wall for a moment */
            if (prand(slow, 53) > 0.45) for (let i = 0; i < 3; i++) {
                const f = prand(i * 17 + tick, 59), s = f > 0.5 ? 1 : -1;
                drawSolid(mMul(mTranslate(x, low + (top - low) * prand(i + slow, 61), T.z + s * (a + 0.05 + 0.10 * f)), mScale(0.006, 0.005, 0.06 + 0.16 * f)), 11, [0.10, 0.42, 0.52], bufCube, 36);
            }
            for (let i = 0; i < 7; i++) {
                const f = prand(i * 19 + Math.floor(t * 5 + i * 0.37), 67), s = 0.016 + 0.018 * prand(i, 71);
                drawSolid(mMul(mTranslate(x + 0.01 + 0.055 * f, T.y - 0.004 + 0.022 * prand(i + tick, 73) * (f > 0.7 ? 1 : 0), T.z + (prand(i, 79) - 0.5) * T.w * 0.94), mScale(s, s, s)),
                          f > 0.82 ? 11 : 1, f > 0.82 ? [0.24, 0.80, 0.90] : [0.40, 0.385, 0.375], bufCube, 36);
            }
        }
        /* its lights, with the other glows. Before the wall is moved the lamp
           shows round the table's end: there is something lit in there */
        function glowNook(view, proj, t, hw) {
            const T = TABLE, on = warmK, blink = (t * 0.45) % 1 < 0.5 ? 1 : 0.25;
            const ice = [0.62, 0.86, 1.0];
            glow(view, proj, [-T.was + 0.42, 0.13, T.z + 0.62], [0.16, 0.16], ice, 0.55 * blink);
            /* the end that shows catches a little cold light, less of it the
               less the difficulty tells: that is how it is seen from the desk */
            glow(view, proj, [T.x1 - 0.12, T.y + 0.10, T.z], [1.30, 0.95], ice, (0.62 - 0.22 * (opts.mood || 0)) * (1 - 0.6 * on));
            /* the wall on its way: it scrapes along the floor */
            if (roomGo && !vo.holdRoom && roomGo.t > 0) for (let i = 0; i < 9; i++) {
                const f = prand(i * 7 + Math.floor(t * 24), 3);
                if (f > 0.45) glow(view, proj, [-hw + 0.12, 0.05 + 0.05 * f, 1.6 - i * 1.15 - f * 0.8], [0.7 + 0.9 * f, 0.22 + 0.24 * f], [0.75, 0.92, 1.0], 2.4 * f);
            }
            /* daylight, colder than the lamp: round the window, on the sheet
               under it, and its four panes on the floor past the table */
            const day = sheet.day * (1 - smooth(14, 26, hw) * 0.4), noon = [0.94, 0.94, 0.93];
            if (day > 0.01) {
                if (hw > 9.4) glow(view, proj, [T.sheet - 0.16, T.y + 0.10, T.z + 0.06], [1.4, 0.9], noon, 0.27 * day);
                gl.useProgram(progScene.p);
                gl.uniform1f(progScene.u.uWarm, 0);
                /* on the wall itself and behind the glass: a billboard here would be cut by the concrete */
                drawSign(mMul(mMul(mTranslate(-hw + 0.158, PANE.y - 0.1, PANE.z), mRotY(Math.PI / 2)), mScale(5.4, 5.0, 1)), haloTex(), 0.13 * day, 0);
                drawPane(hw, t);
                drawSign([0, 0, -PANE.w * 1.05, 0,  2.6, 0, 0.55, 0,  0, 1, 0, 0,  -hw + 4.5, 0.02, PANE.z + 0.35, 1], patchTex(), 0.40 * day, 0);
                gl.uniform1f(progScene.u.uWarm, warmK);
            }
            if (on < 0.02) return;
            if (hw < T.was + 0.3) {
                glow(view, proj, [-hw + 0.17, T.y + 0.05, T.z], [0.30, 0.95], [1.0, 0.86, 0.84], 0.55 * on);
                return;
            }
            const lx = T.x0 + 0.42, lz = T.z - 0.17;
            if (hw > 9.4) {
                glow(view, proj, [lx, T.y + 0.30, lz], [0.42, 0.42], [1.0, 0.90, 0.88], 0.75 * on);
                glow(view, proj, [T.sheet, T.y + 0.14, T.z], [1.5, 1.1], [1.0, 0.84, 0.82], 0.30 * on);
            }
        }

        /* ---- the page ---------------------------------------------------------
           A room in ballpoint on squared paper, looking at the wall this table
           stands against: the table, a lamp, a stool, the door on the right.
           It is the hall. Four corner marks keep the place of the window;
           sheet.k draws it in, stroke by stroke: the frame, a breath, the bars
           and the sill. Then the same crooked window is in the wall over the
           table, and sheet.day is the light behind it coming up. */
        const SHEET_W = 440, SHEET_H = 600, INK = "rgba(38,62,140,";
        const PANE = { y: 1.90, z: TABLE.z, w: 1.34, h: 1.42 };
        const sheet = { k: 0, t: 0, dur: 0, day: 0, shown: "" };
        function paneDraw(sec) { sheet.k = sheet.t = sheet.day = 0; sheet.dur = Math.max(0.1, sec || 5); }
        function paneFinish() { sheet.k = 1; sheet.dur = 0; }
        function stepPane(dt) {
            if (flashT >= 0 && (flashT += dt) > FLASH) flashT = -1;
            if (sheet.dur) {
                const u = sheet.t = Math.min(1, sheet.t + dt / sheet.dur);          // the frame, a breath, the rest
                sheet.k = u < 0.44 ? u / 0.88 : u < 0.56 ? 0.5 : 0.5 + (u - 0.56) / 0.88;
                if (u >= 1) { sheet.k = 1; sheet.dur = 0; }
                return;
            }
            const to = sheet.k >= 1 ? 1 : 0;
            sheet.day = Math.abs(to - sheet.day) < 0.004 ? to : damp(sheet.day, to, 0.95, dt);
        }
        function squared(g, w, h, cell, paper, rule) {
            g.fillStyle = paper; g.fillRect(0, 0, w, h);
            g.strokeStyle = rule || "rgba(96,128,160,0.34)"; g.lineWidth = rule ? 2.5 : 1;
            g.beginPath();
            for (let x = cell; x < w; x += cell) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); }
            for (let y = cell; y < h; y += cell) { g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); }
            g.stroke();
        }
        /* a ballpoint line: the same curve twice, never quite the same */
        let penInk = INK;
        function pen(g, pts, a, lw, k, seed) {
            k = k == null ? 1 : k;
            if (k <= 0) return;
            for (let pass = 0; pass < 2; pass++) {
                g.strokeStyle = penInk + a * (pass ? 0.55 : 1) + ")"; g.lineWidth = lw; g.lineCap = g.lineJoin = "round";
                g.beginPath();
                const n = Math.max(2, Math.ceil((pts.length - 1) * k) + 1);
                for (let i = 0; i < n && i < pts.length; i++) {
                    const x = pts[i][0] + (prand(i + pass * 31, seed || 1) - 0.5) * 2.4, y = pts[i][1] + (prand(i + pass * 17, (seed || 1) + 2) - 0.5) * 2.4;
                    if (i) g.lineTo(x, y); else g.moveTo(x, y);
                }
                g.stroke();
            }
        }
        function curve(x0, y0, cx, cy, x1, y1, n) {
            const out = [];
            for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; out.push([v * v * x0 + 2 * v * u * cx + u * u * x1, v * v * y0 + 2 * v * u * cy + u * u * y1]); }
            return out;
        }
        /* the window as he draws it, w by h round x, y: the left corner higher
           than the right one, the sill off to one side. k as sheet.k */
        function crooked(x, y, w, h) {
            return [[x - w * 0.50, y - h * 0.53], [x + w * 0.49, y - h * 0.455], [x + w * 0.47, y + h * 0.49], [x - w * 0.48, y + h * 0.47]];
        }
        function between(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
        function stroke(a, b, n) { const out = []; for (let i = 0; i <= n; i++) out.push(between(a, b, i / n)); return out; }
        function frameOf(g, x, y, w, h, lw, k, seed) {
            const c = crooked(x, y, w, h), part = function (a, b) { return Math.max(0, Math.min(1, (k - a) / (b - a))); };
            pen(g, stroke(c[3], c[0], 7), 0.95, lw, part(0, 0.13), seed);
            pen(g, stroke(c[0], c[1], 7), 0.95, lw, part(0.13, 0.26), seed + 1);
            pen(g, stroke(c[1], c[2], 7), 0.95, lw, part(0.26, 0.38), seed + 2);
            pen(g, stroke(c[2], c[3], 7), 0.95, lw, part(0.38, 0.50), seed + 3);
            pen(g, stroke(between(c[0], c[1], 0.52), between(c[3], c[2], 0.49), 7), 0.9, lw * 0.85, part(0.50, 0.64), seed + 4);
            pen(g, stroke(between(c[0], c[3], 0.44), between(c[1], c[2], 0.47), 7), 0.9, lw * 0.85, part(0.64, 0.77), seed + 5);
            return c;
        }
        function scrapTex() {
            return signTex("scrap", 420, 300, function (g, w, h) {
                squared(g, w, h, 20, "#c3cccf");
                [[250, 66, 58, 62], [338, 96, 66, 74], [228, 178, 60, 70], [330, 218, 74, 78], [120, 88, 62, 66], [110, 214, 70, 76]].forEach(function (m, i) {
                    frameOf(g, m[0], m[1], m[2], m[3], 2.2, i % 3 === 2 ? 0.64 : 1, 40 + i * 9);
                    const a = m[2] * 0.72, b = m[3] * 0.62;                                                  // no, not like that
                    pen(g, stroke([m[0] - a, m[1] - b], [m[0] + a, m[1] + b], 5), 0.85, 2.6, 1, 90 + i);
                    pen(g, stroke([m[0] + a, m[1] - b * 0.9], [m[0] - a, m[1] + b * 0.95], 5), 0.85, 2.6, 1, 120 + i);
                });
            });
        }
        function sheetTex() {
            const now = [sheet.k.toFixed(2), opts.labels && opts.labels.sheet].join();
            if (now === sheet.shown && signs["sign:sheet"]) return signs["sign:sheet"];
            sheet.shown = now;
            return signPaint("sign:sheet", SHEET_W, SHEET_H, paintSheet);
        }
        function paintSheet(g, w, h) {
            squared(g, w, h, 22, "#ccd4d6");
            /* x -1…1 across, y 0…1 up, d 0…1 away: one vanishing point */
            const at = function (x, y, d) { const s = 1 / (1 + d * 0.515); return [220 + 184 * x * s, 240 + (232 - 404 * y) * s]; };
            const line = function (a, b, alpha, lw, seed) { pen(g, stroke(at.apply(null, a), at.apply(null, b), 9), alpha, lw, 1, seed); };
            for (let i = 1; i < 10; i++) line([-1 + i * 0.2, 0, 0], [-1 + i * 0.2, 0, 1], 0.26, 1.2, 200 + i);          // the floor, square by square
            for (let i = 1; i < 6; i++) line([-1, 0, i / 6], [1, 0, i / 6], 0.26, 1.2, 220 + i);
            [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(function (c, i, all) {
                const n = all[(i + 1) % 4];
                line([c[0], c[1], 1], [n[0], n[1], 1], 0.8, 2.3, 230 + i);
                line([c[0], c[1], 0], [c[0], c[1], 1], 0.8, 2.3, 236 + i);
                line([c[0], c[1], 0], [n[0], n[1], 0], 0.55, 2, 242 + i);
            });
            /* the door, on the right */
            line([1, 0, 0.34], [1, 0.62, 0.34], 0.8, 2.2, 250); line([1, 0.62, 0.34], [1, 0.62, 0.70], 0.8, 2.2, 251); line([1, 0.62, 0.70], [1, 0, 0.70], 0.8, 2.2, 252);
            line([1, 0.30, 0.42], [1, 0.30, 0.46], 0.9, 3.4, 253);
            /* the table, end to the wall; on it the lamp and this same sheet */
            const T = 0.235, L = -0.20, R = 0.20, N = 0.42, F = 0.98;
            const top = [at(L, T, N), at(R, T, N), at(R, T, F), at(L, T, F)];
            g.fillStyle = "rgba(204,212,214,0.94)"; g.beginPath(); top.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.fill();
            line([L, T, N], [R, T, N], 0.9, 2.4, 260); line([R, T, N], [R, T, F], 0.9, 2.4, 261); line([R, T, F], [L, T, F], 0.7, 2, 262); line([L, T, F], [L, T, N], 0.9, 2.4, 263);
            line([L + 0.015, T, N], [L + 0.015, 0, N], 0.9, 2.4, 264); line([R - 0.015, T, N], [R - 0.015, 0, N], 0.9, 2.4, 265);
            line([L + 0.015, T - 0.03, 0.9], [L + 0.015, 0, 0.9], 0.45, 1.8, 266); line([R - 0.015, T - 0.03, 0.9], [R - 0.015, 0, 0.9], 0.45, 1.8, 267);
            const S = [[-0.12, T, 0.54], [0.05, T, 0.54], [0.05, T, 0.78], [-0.12, T, 0.78]];
            S.forEach(function (q, i) { line(q, S[(i + 1) % 4], 0.75, 1.5, 270 + i); });
            line([0.135, T, 0.90], [0.135, T + 0.13, 0.90], 0.9, 2.4, 276); line([0.135, T + 0.13, 0.90], [0.07, T + 0.155, 0.88], 0.9, 2.4, 277);
            const hood = at(0.055, T + 0.145, 0.88);
            pen(g, [[hood[0] - 13, hood[1] + 9], [hood[0] - 6, hood[1] - 5], [hood[0] + 6, hood[1] - 5], [hood[0] + 13, hood[1] + 9], [hood[0] - 13, hood[1] + 9]], 0.95, 2.4, 1, 278);
            for (let i = -1; i < 2; i++) pen(g, [[hood[0] + i * 9, hood[1] + 13], [hood[0] + i * 15, hood[1] + 22]], 0.7, 1.6, 1, 280 + i);
            /* the stool */
            line([-0.42, 0.14, 0.50], [-0.28, 0.14, 0.50], 0.85, 2.2, 284); line([-0.42, 0.14, 0.62], [-0.28, 0.14, 0.62], 0.7, 1.8, 285);
            line([-0.42, 0.14, 0.50], [-0.42, 0.14, 0.62], 0.85, 2, 286); line([-0.28, 0.14, 0.50], [-0.28, 0.14, 0.62], 0.85, 2, 287);
            line([-0.41, 0.14, 0.50], [-0.42, 0, 0.50], 0.85, 2, 288); line([-0.29, 0.14, 0.50], [-0.28, 0, 0.50], 0.85, 2, 289);

            /* the window: four corner marks until it is there */
            const X = 220, Y = 208, W = 104, H = 108, k = sheet.k, hold = Math.max(0, 1 - k * 3);
            g.strokeStyle = INK + (0.10 + 0.75 * hold) + ")"; g.lineWidth = 2.4;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
                const x = X + c[0] * W / 2, y = Y + c[1] * H / 2;
                g.beginPath(); g.moveTo(x - c[0] * 20, y); g.lineTo(x, y); g.lineTo(x, y - c[1] * 20); g.stroke();
            });
            if (k > 0) {
                const q = crooked(X, Y, W, H), day = smooth(0.80, 1, k);
                if (day > 0) {
                    g.fillStyle = "rgba(246,250,252," + 0.85 * day + ")";
                    g.beginPath(); q.forEach(function (c, i) { if (i) g.lineTo(c[0], c[1]); else g.moveTo(c[0], c[1]); }); g.fill();
                }
                frameOf(g, X, Y, W, H, 3, k, 300);
                const sill = Math.max(0, Math.min(1, (k - 0.77) / 0.15));
                pen(g, stroke([X - 66, Y + 58], [X + 56, Y + 66], 7), 0.95, 3, sill, 310);
                pen(g, stroke([X + 57, Y + 73], [X - 65, Y + 65], 7), 0.9, 2.6, Math.max(0, sill * 2 - 1), 311);
            }

            g.textAlign = "center"; g.font = "italic 21px 'Segoe Script','Bradley Hand','Comic Sans MS',cursive";
            g.fillStyle = INK + "0.62)"; g.fillText("26", 220, 498); g.save(); g.translate(52, 422); g.rotate(-0.9); g.fillText("20", 0, 0); g.restore();
            const lab = opts.labels && opts.labels.sheet;
            if (lab) {
                g.save(); g.translate(296, 556); g.rotate(-0.05);
                g.fillStyle = INK + "0.85)"; g.font = "italic 34px 'Segoe Script','Bradley Hand','Comic Sans MS',cursive";
                g.fillText(lab, 0, 0, 260);
                g.strokeStyle = INK + 0.85 * k + ")"; g.lineWidth = 2.6;             // no longer later
                if (k > 0.94) { const tw = Math.min(260, g.measureText(lab).width) / 2; g.beginPath(); g.moveTo(-tw, -9); g.lineTo(tw, -13); g.stroke(); }
                g.restore();
            }
        }
        /* The same window in the wall. Nothing is cut out and nothing is pasted
           on: his strokes, in light, on the concrete. They come one after the
           other as the light comes up, then the slanting ones: the daylight. */
        function paneTex() {
            const now = Math.round(Math.min(1, sheet.day * 1.08) * 32) / 32;
            if (now === paneTex.shown && signs["sign:pane"]) return signs["sign:pane"];
            paneTex.shown = now;
            return signPaint("sign:pane", 512, 544, function (g, w, h) {
                g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
                const X = w / 2, Y = h * 0.47, W = 400, H = 416, k = Math.min(1, now / 0.62), c = crooked(X, Y, W, H);
                const part = function (a, b) { return Math.max(0, Math.min(1, (now - a) / (b - a))); };
                penInk = "rgba(214,240,246,";
                g.shadowColor = "rgba(150,226,244,0.95)"; g.shadowBlur = 16;
                frameOf(g, X, Y, W, H, 5, k, 300);
                g.shadowBlur = 8;
                frameOf(g, X + 5, Y - 6, W * 1.03, H * 1.02, 2.2, k, 330);                 // gone over a second time, a little beside
                pen(g, stroke([X - 232, Y + 214], [X + 206, Y + 240], 9), 1, 5, part(0.52, 0.66), 310);
                pen(g, stroke([X + 212, Y + 262], [X - 230, Y + 238], 9), 0.8, 3, part(0.60, 0.72), 311);
                /* the light in it: long slanting strokes, cut off by the frame */
                g.save();
                g.beginPath(); c.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.clip();
                g.shadowBlur = 5;
                for (let i = 0; i < 17; i++) {
                    const x = X - W * 0.62 + i * 34 + 12 * prand(i, 83), y0 = Y - H * (0.52 - 0.22 * prand(i, 89)), y1 = Y + H * (0.10 + 0.40 * prand(i, 97));
                    pen(g, stroke([x + 96, y0], [x - 40, y1], 6), 0.20 + 0.22 * prand(i, 101), 2.4 + 2 * prand(i, 103), part(0.62 + 0.018 * i, 0.70 + 0.018 * i), 340 + i);
                }
                g.restore();
                penInk = INK;
                g.shadowBlur = 0;
            });
        }
        function haloTex() {
            return signTex("halo", 256, 256, function (g, w, h) {
                const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
                [[0, 1], [0.2, 0.86], [0.38, 0.46], [0.6, 0.17], [0.82, 0.04], [1, 0]].forEach(function (q) {
                    const v = Math.round(236 * q[1]); r.addColorStop(q[0], "rgb(" + v + "," + v + "," + Math.round(v * 0.99) + ")");
                });
                g.fillStyle = r; g.fillRect(0, 0, w, h);
            });
        }
        function patchTex() {
            return signTex("patch", 256, 256, function (g, w, h) {
                g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
                penInk = "rgba(214,232,238,";
                [[70, 66], [186, 66], [70, 190], [186, 190]].forEach(function (c, q) {
                    g.fillStyle = "rgba(200,220,228,0.10)"; g.fillRect(c[0] - 48, c[1] - 50, 96, 100);
                    for (let i = 0; i < 11; i++) pen(g, stroke([c[0] - 50 + 9 * prand(i, 7 + q), c[1] - 48 + i * 9.4], [c[0] + 50 - 9 * prand(i, 11 + q), c[1] - 46 + i * 9.4], 5), 0.30, 3.2, 1, 400 + q * 20 + i);
                });
                penInk = INK;
            });
        }
        /* CYCLE 42: what is behind the bars for a fraction of a second. A wood at
           night, a slope under it, and a few lights a long way off. Black in it
           is cut away (uSignBurn < 0), so it ends where the crooked frame does */
        const FLASH = 0.62;
        let flashT = -1;
        function forestTex() {
            return signTex("forest", 512, 544, function (g, w, h) {
                const X = w / 2, Y = h * 0.47, W = 392, H = 408, c = crooked(X, Y, W, H), far = Y + H * 0.17;
                g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
                g.save();
                g.beginPath(); c.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.clip();
                const sky = g.createLinearGradient(0, Y - H / 2, 0, far + 20);
                sky.addColorStop(0, "#101c2a"); sky.addColorStop(0.7, "#24404f"); sky.addColorStop(1, "#47707c");
                g.fillStyle = sky; g.fillRect(0, 0, w, h);
                for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(214,232,240," + (0.25 + 0.5 * prand(i, 41)) + ")"; g.fillRect(X - W / 2 + W * prand(i, 43), Y - H / 2 + H * 0.45 * prand(i, 47), 1.6, 1.6); }
                /* the slope, and the lights in front of it */
                g.fillStyle = "#1b303a"; g.beginPath(); g.moveTo(0, far + 6); g.quadraticCurveTo(X - 60, far - 34, X + 40, far - 8); g.quadraticCurveTo(X + 140, far + 12, w, far - 20); g.lineTo(w, h); g.lineTo(0, h); g.fill();
                g.shadowColor = "rgba(226,240,240,1)";
                for (let i = 0; i < 7; i++) {
                    g.shadowBlur = 26; g.fillStyle = "#fffaf0";
                    g.beginPath(); g.arc(X - 92 + i * 29 + 16 * prand(i, 53), far + 6 + 12 * prand(i, 59), 5 + 3.4 * prand(i, 61), 0, 7); g.fill();
                }
                g.shadowBlur = 0;
                /* two rows of firs, the near one almost black */
                [[0.30, 0.42, 26, "#11212a", 67], [0.52, 0.66, 15, "#0a1217", 71]].forEach(function (r, n) {
                    g.fillStyle = r[3];
                    g.fillRect(0, Y + H * (n ? 0.38 : 0.30), w, h);
                    for (let i = 0; i < r[2]; i++) {
                        const x = X - W * 0.56 + W * 1.12 * (i + 0.6 * prand(i, r[4])) / r[2], tall = H * (r[0] + (r[1] - r[0]) * prand(i, r[4] + 2)), base = Y + H * 0.52, half = tall * 0.17;
                        if (Math.abs(x - X + 14) < (n ? 96 : 84)) continue;           // a gap to see the lights through
                        g.beginPath(); g.moveTo(x, base - tall);
                        for (let k = 1; k <= 5; k++) { g.lineTo(x + half * k / 5 * 1.15, base - tall + tall * k / 5); g.lineTo(x + half * k / 5 * 0.62, base - tall + tall * (k - 0.12) / 5); }
                        for (let k = 5; k >= 1; k--) { g.lineTo(x - half * k / 5 * 0.62, base - tall + tall * (k - 0.12) / 5); g.lineTo(x - half * k / 5 * 1.15, base - tall + tall * k / 5); }
                        g.closePath(); g.fill();
                    }
                });
                g.restore();
            });
        }
        /* comes up, stumbles once like a picture on a bad line, and goes */
        function glimpse() { if (sheet.k >= 1) flashT = 0; }
        function flashNow() {
            const u = flashT / FLASH;
            return flashT < 0 || u >= 1 ? 0 : u < 0.10 ? u / 0.10 : u > 0.20 && u < 0.27 ? 0.35 : u < 0.70 ? 1 : 1 - (u - 0.70) / 0.30;
        }
        function drawGlimpse(hw) {
            const k = flashNow();
            if (k > 0.02) drawSign(mMul(mMul(mTranslate(-hw + 0.163, PANE.y, PANE.z), mRotY(Math.PI / 2)), mScale(PANE.w, PANE.h, 1)), forestTex(), 2.1 * k, -1);
        }
        /* with the lights (glowNook), added to the concrete behind it */
        function drawPane(hw, t) {
            const live = 0.94 + 0.06 * Math.sin(t * 1.7) * Math.sin(t * 0.6);
            drawSign(mMul(mMul(mTranslate(-hw + 0.170, PANE.y, PANE.z), mRotY(Math.PI / 2)), mScale(PANE.w, PANE.h, 1)), paneTex(), 1.05 * live, -1);
        }

        function drawCeiling(t, view, proj, rm, hw, zN, zS, hh) {
            const steel = [0.11, 0.12, 0.13], dark = [0.06, 0.065, 0.07], pipe = [0.13, 0.13, 0.14];
            const mid = (zN + zS) / 2;
            for (let z = zS - 1.3; z > zN + 0.6; z -= 2.6) {
                drawSolid(mMul(mTranslate(0, hh - 0.30, z), mScale(rm.w, 0.45, 0.32)), 1, steel, bufCube, 36);
            }
            [-(hw - 1.2), hw - 1.2].forEach(function (x) {
                drawSolid(mMul(mTranslate(x, hh - 0.64, mid), mScale(0.30, 0.26, rm.d)), 1, steel, bufCube, 36);
            });
            [-2.55, -2.15].forEach(function (x, i) {
                drawSolid(mMul(mTranslate(x, hh - 0.92 - i * 0.06, mid), mScale(0.17, 0.17, rm.d)), 1, pipe, bufCube, 36);
            });
            for (let z = zS - 2.0; z > zN + 1; z -= 3.4) {           // pipe hangers
                drawSolid(mMul(mTranslate(-2.35, hh - 0.66, z), mScale(0.62, 0.05, 0.05)), 1, steel, bufCube, 36);
            }
            drawSolid(mMul(mTranslate(3.4, hh - 0.98, mid), mScale(0.58, 0.05, rm.d)), 1, steel, bufCube, 36);
            drawSolid(mMul(mTranslate(3.4, hh - 0.91, mid), mScale(0.44, 0.10, rm.d)), 1, [0.06, 0.05, 0.05], bufCube, 36);
            /* the vent grille over where he lies */
            const gx = -0.9, gz = -3.0;
            drawSolid(mMul(mTranslate(gx, hh - 0.53, gz), mScale(1.45, 0.06, 0.95)), 1, steel, bufCube, 36);
            drawSolid(mMul(mTranslate(gx, hh - 0.50, gz), mScale(1.30, 0.03, 0.80)), 1, [0.01, 0.012, 0.014], bufCube, 36);
            for (let i = 0; i < 7; i++) {
                drawSolid(mMul(mTranslate(gx, hh - 0.57, gz - 0.36 + i * 0.12), mScale(1.30, 0.04, 0.035)), 1, pipe, bufCube, 36);
            }
            /* the overhead lamp, on duty: a housing on two rods */
            const lx = 1.1, lz = -4.9;
            drawSolid(mMul(mTranslate(lx - 0.22, hh - 0.28, lz), mScale(0.04, 0.56, 0.04)), 1, steel, bufCube, 36);
            drawSolid(mMul(mTranslate(lx + 0.22, hh - 0.28, lz), mScale(0.04, 0.56, 0.04)), 1, steel, bufCube, 36);
            drawSolid(mMul(mTranslate(lx, hh - 0.66, lz), mScale(0.74, 0.30, 0.52)), 1, dark, bufCube, 36);
            drawSolid(mMul(mTranslate(lx, hh - 0.815, lz), mScale(0.62, 0.02, 0.40)), 1, [0.16, 0.12, 0.08], bufCube, 36);
        }

        /* the air handler: box, front plate, three fans behind bars, and the duct
           from its back to the north wall. Nothing here has a normal, so the
           sides are given their own shade of the same steel. */
        /* the lamp inside: it dips with a wheel forced past its limit */
        function serviceLight(f, t) { return f.mode === "race" ? 0.45 + 0.35 * Math.sin(t * 23) * Math.sin(t * 9) : (f.mode === "hard" ? 0.7 : 1); }
        function drawFans(t, zN, hh) {
            const v = ventBox(hh), s = v.k;
            if (!ventFits(zN) || s < 0.3) return;
            const body = [0.062, 0.068, 0.076], plate = [0.112, 0.122, 0.133], lip = [0.165, 0.178, 0.190], dark = [0.010, 0.011, 0.013],
                  blade = [0.300, 0.315, 0.325], bar = [0.150, 0.160, 0.170], strap = [0.42, 0.43, 0.43], inside = [0.34, 0.52, 0.62];
            const zf = VBOX.z, H = VBOX.h * s, top = v.y + H / 2;
            const box = function (x, y, z, sx, sy, sz, c) { drawSolid(mMul(mTranslate(x, y, z), mScale(sx, sy, sz)), 1, c, bufCube, 36); };
            /* the duct, a joint under every beam it passes */
            const dh = 0.70 * Math.max(0.5, s), dy = top - dh / 2 - 0.04, back = zf - VBOX.d;
            box(VBOX.x, dy, (back + zN) / 2, 1.30, dh, back - zN, body);
            box(VBOX.x, dy - 0.05, back - 0.20, 2.50, dh + 0.14, 0.42, body);
            for (let z = back - 2.1; z > zN + 0.5; z -= 2.6) box(VBOX.x, dy, z, 1.42, dh + 0.12, 0.08, plate);
            box(VBOX.x, dy, zN + 0.19, 1.56, dh + 0.26, 0.08, plate);                       // the collar in the wall
            /* the box itself, and the straps it hangs by */
            box(VBOX.x, v.y, zf - VBOX.d / 2 - 0.03, VBOX.w, H, VBOX.d - 0.06, body);
            [-1, 1].forEach(function (k) { box(VBOX.x + k * (VBOX.w / 2 - 0.30), top + 0.22, zf - 0.5, 0.07, 0.50, 0.46, plate); });
            box(VBOX.x, v.y, zf - 0.03, VBOX.w, H, 0.06, plate);
            [-1, 1].forEach(function (k) {
                box(VBOX.x, v.y + k * (H / 2 - 0.03), zf + 0.015, VBOX.w + 0.04, 0.06, 0.05, lip);
                box(VBOX.x + k * (VBOX.w / 2 - 0.01), v.y, zf + 0.015, 0.06, H, 0.05, lip);
                box(VBOX.x + k * VBOX.gap / 2, v.y, zf + 0.004, 0.02, H - 0.12, 0.012, dark);
            });
            FAN_X.forEach(function (x, i) {
                const f = fans[i], d = VBOX.dia * s, li = f.lit * serviceLight(f, t), mix = function (a, b) { return a.map(function (v, n) { return v + (b[n] - v) * li; }); };
                const round = function (dz, dia, depth, c, buf, n) {        // the discs lie across x: turn them to face the desk
                    drawSolid(mMul(mMul(mTranslate(x, v.y, zf + dz), mRotY(Math.PI / 2)), mScale(depth, dia, dia)), 1, c, buf, n);
                };
                round(0.006, d, 0.012, mix(dark, inside), bufDisc, discN);
                for (let k = 0; k < 4; k++) {
                    drawSolid(mMul(mMul(mTranslate(x, v.y, zf + 0.030), mRotZ(f.a + k * Math.PI / 2)),
                                   mMul(mMul(mTranslate(0.235 * s, 0, 0), mRotX(0.4)), mScale(0.40 * s, 0.20 * s, 0.012))), 1, mix(blade, [0.05, 0.055, 0.06]), bufCube, 36);
                }
                round(0.045, 0.20 * s, 0.05, plate, bufDisc, discN);
                round(0.040, d * 1.05, 0.09, mix(lip, [0.24, 0.29, 0.32]), bufRing, ringN);
                for (let k = -2; k <= 2; k++) box(x, v.y + k * 0.185 * s, zf + 0.092, 2 * Math.sqrt(0.25 - Math.pow(k * 0.185 / VBOX.dia, 2)) * d, 0.020, 0.014, bar);
                box(x, v.y, zf + 0.086, 0.024, d, 0.014, bar);
                /* two strips of cloth tied to the lowest bar */
                [-0.20, 0.17].forEach(function (o, n) {
                    let y = v.y - 0.37 * s, z = zf + 0.11;
                    for (let k = 0; k < 4; k++) {
                        const wave = Math.abs(f.lift) * Math.sin(t * (7.5 + n * 1.3) - k * 1.15 + i * 2.1) * (0.10 + 0.09 * k);
                        const a = Math.max(0, f.lift) * (1.30 - 0.10 * k) + wave, L = 0.115 * Math.max(0.45, s);
                        drawSolid(mMul(mMul(mTranslate(x + o * s, y, z), mRotX(-a)), mMul(mTranslate(0, -L / 2, 0), mScale(0.036, L, 0.008))), 1, strap, bufCube, 36);
                        y -= Math.cos(a) * L; z += Math.sin(a) * L;
                    }
                });
                /* the pilot lamp over it */
                const c = FAN_C[f.mode], on = c ? f.lit * (f.mode === "race" ? 0.55 + 0.45 * Math.sin(t * 31) : 1) : 0;
                box(x + 0.62 * s, v.y + 0.53 * s, zf + 0.02, 0.15 * s, 0.08 * s, 0.05, dark);
                box(x + 0.62 * s, v.y + 0.53 * s, zf + 0.05, 0.10 * s, 0.042 * s, 0.02, c ? [0.05 + 2.6 * c[0] * on, 0.05 + 2.6 * c[1] * on, 0.05 + 2.6 * c[2] * on] : [0.05, 0.05, 0.05]);
            });
        }
        /* the pilot lamps, what the fans blow, and the billows of the layer itself */
        function drawSmoke(t, view, proj, zN, hh, lamp) {
            const v = ventBox(hh), here = ventFits(zN) && v.k >= 0.3, mist = !!wstate.mist, tint = smokeColor();
            fans.forEach(function (f, i) {
                if (f.lit < 0.02 || !FAN_C[f.mode] || !here) return;
                const at = [FAN_X[i] + 0.62 * v.k, v.y + 0.53 * v.k, VBOX.z + 0.12], c = FAN_C[f.mode];
                const seen = f.lit * (f.mode === "race" ? 0.6 + 0.4 * Math.sin(t * 31) : 1) / Math.max(0.35, smokeThrough(at));
                glow(view, proj, at, [0.46, 0.46], c, 1.3 * seen);
                glow(view, proj, [FAN_X[i], v.y, VBOX.z + 0.20], [1.9 * v.k, 1.9 * v.k], [0.36, 0.66, 0.85], 0.42 * f.lit * serviceLight(f, t));
                if (f.mode === "race" || f.mode === "hard") glow(view, proj, [FAN_X[i], v.y, VBOX.z + 0.3], [2.0, 1.9], c, 0.35 * seen);
            });
            const far = fans.reduce(function (a, f) { return Math.max(a, f.out); }, 0);
            if (far < 0.01 && smokeNow < 0.01) return;
            gl.useProgram(progPuff.p);
            gl.uniformMatrix4fv(progPuff.u.uProj, false, proj);
            gl.uniformMatrix4fv(progPuff.u.uView, false, view);
            gl.uniform1f(progPuff.u.uTime, t);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            bindGeom(progPuff, bufQuadXY);
            const fogD = vo.fog != null ? vo.fog : wstate.fog;
            const puff = function (p, size, alpha, seed, lift) {
                const d = Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z);
                alpha *= Math.max(0, Math.min(1, (d - 0.7) / 2.2)) * Math.exp(-d * fogD * 0.45);
                if (alpha < 0.008) return;
                const l1 = Math.hypot(p[0] - PYLON1[0], p[1] - 2.6, p[2] - PYLON1[2]), l0 = Math.hypot(p[0] - TERMINAL[0], p[1] - 1.15, p[2] - TERMINAL[2]);
                const l = (0.34 + lamp * 1.5 / (1 + 0.05 * l1 * l1) + 0.6 / (1 + 0.16 * l0 * l0)) * (lift || 1);
                gl.uniform3fv(progPuff.u.uCenter, p);
                gl.uniform2fv(progPuff.u.uSize, [size, size * 0.86]);
                gl.uniform3fv(progPuff.u.uColor, [tint[0] * l, tint[1] * l, tint[2] * l]);
                gl.uniform1f(progPuff.u.uIntensity, alpha);
                gl.uniform1f(progPuff.u.uSeed, seed);
                gl.drawArrays(gl.TRIANGLES, 0, 6);
            };
            /* the billows: the edge of the layer, slowly on the move */
            if (smokeNow > 0.02) {
                const yl = smokeEdge(), hw = wstate.room.w / 2 - 1.6;
                for (let i = 0; i < 7; i++) {
                    const z = -15.5 + i * 2.35 + Math.sin(t * 0.07 + i * 1.9) * 1.3, bob = 0.25 * Math.sin(t * 0.21 + i);
                    if (z < zN + 0.8) continue;
                    puff([(prand(i, 41) * 2 - 1) * hw + Math.sin(t * 0.09 + i * 2.3) * 1.2, mist ? Math.max(0.35, yl - 0.55 + bob) : Math.min(hh - 0.7, yl + 0.35 + bob), z],
                         4.6 + 1.8 * prand(i, 43), 0.34 * Math.min(1, smokeNow * 1.6), prand(i, 47));
                }
            }
            /* out of the three mouths: the vapour is heavy and pours down to the
               floor, the soot is hot and rolls away under the beams */
            for (let i = 0; i < 3 && here; i++) {
                const f = fans[i];
                if (f.out < 0.02) continue;
                for (let j = 0; j < PUFFS; j++) {
                    const u = ((f.puff + j / PUFFS) % 1 + 1) % 1, go = 0.12 + (mist ? 2.3 : 3.6) * (1 - (1 - u) * (1 - u));
                    const y = mist ? v.y - (v.y - 0.55) * Math.pow(u, 1.7) : v.y + 0.45 * u;
                    puff([FAN_X[i] + Math.sin(j * 2.1 + i + u * 2.4) * 0.45 * u, y, VBOX.z + go],
                         0.62 + 2.2 * u, (mist ? 0.95 : 0.80) * f.out * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.06 + 0.94 * u)), 0.75), prand(j, 51 + i), 2.1 - 0.9 * u);
                }
            }
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        }

        /* ---------- input ------------------------------------------ */
        /* The scene listens on window, so it sees keystrokes meant for the
           shell. Movement keys are preventDefault()ed — which would quietly
           swallow the space bar and every W/A/S/D the player types into a
           command. Bail out whenever the keys are not ours. */
        function keysAreOurs(e) {
            if (seated > 0 || seatTarget > 0) return false;   // sitting at the desk
            const t = e.target;
            if (t && (t.isContentEditable
                || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return false;
            return true;
        }

        function onKeyDown(e) {
            if (!running || paused || !keysAreOurs(e)) return;
            input.keys[e.code] = true;
            if (e.code === "KeyE" || e.code === "Enter" || e.code === "Space") {
                e.preventDefault();
                if (!e.repeat) tryInteract();
            }
            if (/^(KeyW|KeyA|KeyS|KeyD|Arrow)/.test(e.code)) {
                e.preventDefault();
                /* he walks: the mouse is his head from the first step on */
                if (!e.repeat) grab();
            }
        }
        function onKeyUp(e) { input.keys[e.code] = false; }
        /* Alt-Tab with W held: the keyup goes to another window, and he used
           to walk on by himself until the key was pressed again. */
        function onBlur() { input.keys = Object.create(null); dragging = false; }

        /* ---------- the mouse, as his head -------------------------------
           One rule, from the first step in the corridor to the last airlock:
           every count of the hand turns the head, all the way round, straight
           up and straight down. Nothing here cuts it, slows it or waits. The
           only stop is the neck: 88° up, 88° down.

           Where the movement comes from. An ordinary pointer lock hides the
           cursor and lets it run: near the edge of the window Chrome puts it
           back in the middle and reports that jump as if the hand had made it
           (crbug 40547981), worst with a 1000 Hz mouse. That was the spin.
           The filters that hid it cut every move to 45 px and threw away
           whatever was over 120: a quick turn of the hand moved the head a
           quarter of the way, a very quick one not at all. Those were the
           walls. So the lock is asked for with unadjustedMovement: counts
           straight from the mouse, no cursor, no edge, no jump, nothing to
           filter. Where that is not to be had (Chrome on Linux, old browsers)
           the ordinary lock is taken, and there one thing is thrown away: a
           single system move of a third of the window, which is what the
           browser's own jump measures. */
        const PITCH_LIM = 1.54;         // radians
        const LOOK_GAIN = 0.0022;       // radians per count of the mouse, at 100 % in the settings
        const RAW_MOVES = typeof PointerEvent !== "undefined" && !!PointerEvent.prototype.getCoalescedEvents;
        const MOVE_EVENT = RAW_MOVES ? "pointermove" : "mousemove";
        function wrapYaw(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
        function clampPitch(p) { return Math.max(-PITCH_LIM, Math.min(PITCH_LIM, p)); }
        let rawOk = true;                        // this browser gives the mouse itself
        let raw = false;                         // …and this lock has it
        let moved = false;                       // …and has heard the hand
        let noLock = false;                      // the browser does not give the mouse at all (for now)
        let dragging = false, lastX = null, lastY = null, overButton = false;

        function onMouseMove(e) {
            if (e.pointerType && e.pointerType !== "mouse") return;      // fingers have their own pad
            if (!locked) { looseMove(e); return; }
            if (e.movementX || e.movementY) moved = true;
            if (!owns()) return;                                         // a scene has the head: the hand is not heard
            if (raw) { turnHead(e.movementX || 0, e.movementY || 0); return; }
            /* the moves the event was made of, so that a jump stands alone among them */
            let list = RAW_MOVES ? e.getCoalescedEvents() : [];
            if (!list.some(function (m) { return m.movementX || m.movementY; })) list = [e];
            for (let i = 0; i < list.length; i++) {
                const dx = list[i].movementX || 0, dy = list[i].movementY || 0;
                if (Math.abs(dx) < window.innerWidth / 3 && Math.abs(dy) < window.innerHeight / 3) turnHead(dx, dy);
            }
        }
        function turnHead(dx, dy) {
            const own = typeof settingsState !== "undefined" ? settingsState.mouse : 100;
            const gain = LOOK_GAIN * (own > 0 ? own / 100 : 1);
            input.look[0] += dx * gain;
            input.look[1] += dy * gain;
        }
        /* No lock (refused, or a browser without one): the cursor itself is
           his eyes. It turns the head as it goes, no button held, and at the
           edge of the window the head goes on turning (edgeTurn). */
        function looseMove(e) {
            const dx = lastX === null ? 0 : e.clientX - lastX, dy = lastY === null ? 0 : e.clientY - lastY;
            lastX = e.clientX; lastY = e.clientY;
            overButton = !!(e.target && e.target.closest && e.target.closest("button, a, input, select, textarea"));
            if (dragging && e.buttons === 0) dragging = false;           // the mouseup we never saw
            if ((dragging || noLock) && owns()) turnHead(dx, dy);
        }
        function edgeTurn(dt) {
            if (locked || !noLock || lastX === null || overButton || !owns()) return;
            if (typeof document.hasFocus === "function" && !document.hasFocus()) return;
            const rim = function (k) { return k < 0.06 ? k / 0.06 - 1 : (k > 0.94 ? (k - 0.94) / 0.06 : 0); };
            input.look[0] += rim(lastX / window.innerWidth) * 2.4 * dt;
            input.look[1] += rim(lastY / window.innerHeight) * 1.4 * dt;
        }
        function onLeave() { lastX = lastY = null; }

        /* ---------- one place that gives the camera back ----------------
           Everything that takes the camera away from the player or hands it
           back comes through here. What the hand did while a scene had the
           head is not a turn he asked for: it is dropped, not spent later. */
        function resetLook() {
            input.look[0] = input.look[1] = 0;
            dragging = false;
            onLeave();
            cam.pitch = clampPitch(cam.pitch);
        }
        function resetInput() {
            resetLook();
            input.f = input.s = 0;
            input.run = false;
            input.keys = Object.create(null);
        }

        /* Who may turn the head right now: nobody while a menu, a shot, the
           chair or the ending has the camera. */
        function owns() {
            if (!running || paused || director || wk.active || cut.active || arrived || seated > 0 || seatTarget > 0) return false;
            if (rbeat.active && rbeat.home && !rbeat.free) return false;  // the room is showing him something, at the desk
            if (pro.active) return pro.up && !pro.hold && pro.fallT < 0;  // the corridor is his too, as far as his own door
            return !(bridge.active && bridge.hold);
        }
        function mode() {
            if (!running || paused || arrived || seated > 0 || seatTarget > 0) return "UI_MODAL";
            return owns() ? "FREE_ROAM" : "CUTSCENE_LOCKED";
        }
        /* ---------- taking the mouse -------------------------------------
           Standing up, «Продолжить» in the pause menu, the end of a shot and
           the first step all give the head back to the mouse by themselves.
           Before this, only a click on the picture did, and nothing said so:
           after Escape → «Продолжить» he could walk and could not turn.

           The browser may say no: Chrome refuses for a second and a quarter
           after the player's own Escape, and wants a click or a key first.
           So it is asked again a few times; if it still refuses, the demo
           puts one faint line at the bottom edge (opts.onLock). */
        let grabTimer = 0, grabTries = 0, deafClicks = 0;
        function touchOnly() {
            try { return window.matchMedia("(hover: none) and (pointer: coarse)").matches; } catch (e) { return false; }
        }
        function grab(again) {
            clearTimeout(grabTimer);
            if (again !== true) grabTries = 0;
            if (locked || !canvas || touchOnly()) return;
            if (!canvas.requestPointerLock) { noLock = true; return; }
            if (!running || paused || arrived || seatTarget > 0 || cut.active) return;
            if (typeof document.hasFocus === "function" && !document.hasFocus()) return;
            ask();
        }
        /* The mouse itself if there is one to be had, the browser's cursor if
           not. Chrome answers with a promise and rejects it when the lock is
           refused; a try/catch cannot see that. */
        function ask() {
            const device = rawOk;
            const refused = function (err) {
                if (device && err && err.name === "NotSupportedError") { rawOk = false; ask(); return; }
                if (locked) return;
                clearTimeout(grabTimer);
                if (++grabTries >= 2) noLock = true;                     // meanwhile the cursor will do
                if (grabTries < 5) grabTimer = setTimeout(function () { grab(true); }, 420);
            };
            try {
                let read = false;                                        // an old browser never looks at the option
                const p = device ? canvas.requestPointerLock({ get unadjustedMovement() { read = true; return true; } })
                                 : canvas.requestPointerLock();
                if (!read) rawOk = false;
                if (p && typeof p.then === "function") p.then(function () { raw = read; }, refused);
            } catch (err) { refused(err); }
        }

        function onDown(e) {
            if (!running || paused || seated > 0 || seatTarget > 0 || cut.active) return;
            /* the third click, and the lock has not heard a single count of the
               hand: a remote desktop or a tablet has none to give. The cursor, then */
            if (locked && raw && !moved && ++deafClicks >= 3) { rawOk = false; ask(); }
            grab();
            /* until (or unless) the lock comes, the button held is a drag */
            dragging = true; lastX = e.clientX; lastY = e.clientY;
        }
        function onUp() { dragging = false; }
        /* the scene giving the mouse back by itself (sitting down, a cutscene,
           the menu); any other loss of the lock is the player's Escape */
        let ownDrop = false;
        function dropLock() {
            if (!document.pointerLockElement) return;
            ownDrop = true;
            try { document.exitPointerLock(); } catch (e) { ownDrop = false; }
        }
        function onLockChange() {
            const was = locked;
            locked = (document.pointerLockElement === canvas);
            if (locked) { clearTimeout(grabTimer); noLock = false; }
            if (locked && !was) { raw = rawOk; moved = false; deafClicks = 0; }
            /* the lock came after he had already sat down or opened the menu */
            if (locked && (paused || seatTarget > 0 || arrived)) { dropLock(); locked = false; return; }
            if (locked !== was) resetLook();
            const byHim = was && !locked && !ownDrop;
            if (!locked) ownDrop = false;
            if (opts.onLock) opts.onLock(locked, byHim);
        }

        /* What pressing E would act on: the closest enabled target inside
           its own reach — except that the current objective wins a tie.
           Getting up from the desk leaves you standing inside the desk's
           own radius, and without this the prompt would offer to sit you
           back down while the objective points across the room. */
        function nearestTarget() {
            if (pro.active || wk.active || director) return null;      // nothing to press in a memory or on the floor
            let best = null, bd = Infinity, guided = null;
            for (let i = 0; i < TARGETS.length; i++) {
                const t = TARGETS[i];
                if (!enabled[t.id] || (t.on && !t.on())) continue;
                const d = Math.hypot(cam.x - t.pos[0], cam.z - t.pos[2]);
                if (d > t.reach) continue;
                if (t.id === guideId) guided = { id: t.id, dist: d };
                if (d < bd) { bd = d; best = { id: t.id, dist: d }; }
            }
            return guided || best;
        }

        function tryInteract() {
            const hit = nearestTarget();
            if (!hit) return;
            /* The desk is one-shot per visit — the OS should not re-boot
               because the player brushed past it. Everything else in the
               room can be examined as often as they like. */
            if (hit.id === "terminal") {
                if (arrived) return;
                arrived = true;
                flash = 1.2;
                dropLock();
                if (opts.onArrive) opts.onArrive();
                return;
            }
            if (opts.onInteract) opts.onInteract(hit.id, hit.dist);
        }

        /* the demo turns targets on as the story makes them meaningful */
        function setInteractable(id, on) { enabled[id] = !!on; }
        /* he stands by it and it is in front of him */
        function gazeOn(id) {
            const t = TARGETS.filter(function (q) { return q.id === id; })[0];
            if (!t) return false;
            const dx = t.pos[0] - cam.x, dz = t.pos[2] - cam.z, dist = Math.hypot(dx, dz);
            const off = Math.atan2(-dx, -dz) - cam.yaw;
            return dist < (t.reach || 2.2) + 1.2 && (dist < 0.9 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.62);
        }
        /* the ballast catches and drops: LAMP_FAIL s of stutter, then dark */
        function lampFail(id) { if (id in lampFailT) lampFailT[id] = LAMP_FAIL; }
        function failGlow(id, t) {
            const left = lampFailT[id] || 0;
            if (left <= 0) return 0;
            const k = left / LAMP_FAIL;                      // 1 → 0
            const s = Math.sin(t * 83 + (id === "lamp2" ? 2 : 0)) * Math.sin(t * 37);
            return s > -0.1 ? 0.75 * k : 0.04;
        }

        /* ---------- room reaction beats (see BEAT-CORE at the top) ----------
           vo: the visual layer a beat holds on top of the world, so the
           world can change at solve time while the screen still shows the
           old room until the camera is looking. null = the world's own. */
        const vo = { lamp1: null, lamp2: null, fog: null, rings: null, door: null, bolts: null,
                     doorMode: null, doorFlash: 0, strobe: 0, holdBarrier: false, fault: null, pulse: null,
                     warm: null, h: null, smoke: null, fans: null, holdRoom: false,
                     sunk: null, swim: null, lean: null, jolt: false, race: 0, torn: null, tore: null, seek: null, flare: null, strain: null };
        function voClear() {
            vo.smoke = null; vo.fans = null;
            vo.sunk = vo.swim = vo.lean = vo.torn = vo.tore = vo.seek = vo.flare = vo.strain = null; vo.jolt = false; vo.race = 0;
            vo.lamp1 = vo.lamp2 = vo.fog = vo.rings = vo.door = vo.bolts = vo.doorMode = null;
            vo.doorFlash = 0; vo.strobe = 0; vo.holdBarrier = false; vo.fault = null; vo.pulse = null;
            vo.warm = vo.h = null; vo.holdRoom = false;
        }
        /* across the hall a light is not a dot: from 6 m on it grows with the distance */
        function farther(x, z) { return Math.max(1, Math.min(2.6, Math.hypot(cam.x - x, cam.z - z) / 6)); }
        /* a band of light on the air, r from its middle: the hoop itself, three
           beads running round it, and the air lit by it. Called with the glows:
           the hoop is added to the picture like they are. */
        function ringOf(view, proj, x, y, z, r, spin, lv) {
            const far = farther(x, z), d = 0.26 * far, k = Math.min(1.3, lv) * smokeThrough([x, y, z]);
            gl.useProgram(progScene.p);
            drawSolid(mMul(mMul(mTranslate(x, y, z), mRotZ(Math.PI / 2)), mScale(0.034 * far, r * 2.08, r * 2.08)), 11, [0.20 * k, 0.52 * k, 0.62 * k], r > 0.8 ? bufWide : bufHoop, hoopN);
            for (let j = 0; j < 3; j++) {
                const a = spin + j * Math.PI * 2 / 3;
                glow(view, proj, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [d, d], [0.45, 0.92, 1.0], 0.85 * lv);
            }
            glow(view, proj, [x, y, z], [1.7 * Math.max(far, r), 1.0 * far], [0.40, 0.85, 1.0], 0.34 * lv / Math.max(1, r));
        }
        /* the lamp of a pylon that is not held, 0 … 1: on easy it breathes, slow
           and pale; elsewhere it is a fault, red as the ones on the fans */
        function faultBeat(t, i) {
            const on = vo.fault != null ? vo.fault : (wstate.fault ? 1 : 0);
            if (!on) return 0;
            if (wstate.soft) { const s = 0.5 + 0.5 * Math.sin(t * 2.1 - i * 0.6); return on * (0.10 + 0.62 * s * s); }
            const k = (t * 0.62 + i * 0.08) % 1;
            return on * (k < 0.09 || (k > 0.17 && k < 0.26) ? 1 : 0.10);
        }
        function faultColor() { return wstate.soft ? [0.62, 0.82, 1.0] : [1.0, 0.07, 0.07]; }
        function collarLight(i, t) {
            const lv = Math.min(1.4, ringLevel(i)), f = lv > 0.05 ? 0 : faultBeat(t, i), k = faultColor();
            return [0.30 * lv + k[0] * f, 0.85 * lv + k[1] * f, 1.0 * lv + k[2] * f];
        }
        const rbeat = { active: false, pull: 0, go: false, free: false, t: 0, waitT: 0, spec: null, home: null, look: null,
                       endLook: null, lastPhase: "", fired: {} };
        const beatQueue = [];
        function lampLevel(id, t) {
            if (vo[id] != null) return vo[id];
            if (wstate.lamps[id]) return 0.85;
            return failGlow(id, t);
        }
        function ringLevel(i) {
            if (vo.rings) return vo.rings[i] || 0;
            return wstate.anchors ? 1 : (wstate.bound ? wstate.bound[i] || 0 : 0);
        }
        /* -1: no leaves (the loop) · 0 shut … 1 in the wall */
        function doorLeaf() {
            if (vo.door != null) return vo.door;
            if (wstate.door === "open") return 1;
            return wstate.door === "halted" ? 0 : -1;
        }
        function beatTarget(spec) {
            const id = spec.target;
            if (Array.isArray(id)) return id;
            if (id === "lamp1") return [PYLON1[0], 2.5, PYLON1[2]];
            if (id === "fans") return [VBOX.x, ventBox(hNow).y - 0.35, VBOX.z];
            if (id === "lamp2") return [PYLON2[0], 2.5, PYLON2[2]];
            if (id === "door") return [DOOR[0], 1.55, DOOR[2]];
            if (id === "gauge1") return [GAUGE1[0], 1.45, GAUGE1[2]];
            if (id === "barrier") return [0, 1.0, -wstate.room.d + 2.4 + 5.2];
            if (id === "pylon1") return [PYLON1[0], 1.45, PYLON1[2]];
            if (id === "pylon2") return [PYLON2[0], 1.45, PYLON2[2]];
            if (id === "pylon3") return [PYLON3[0], 1.45, PYLON3[2]];
            /* the floor under one of them, and the middle of the hall */
            const foot = { foot1: PYLON1, foot2: PYLON2, foot3: PYLON3 }[id];
            if (foot) return [foot[0], 0.75, foot[2]];
            if (id === "hall") return [SEEK[1][0], 1.25, SEEK[1][1]];
            if (id === "nook") return [-8.1, 0.95, TABLE.z - 0.6];
            return [DOOR[0], 1.55, DOOR[2]];
        }
        /* what the beat shows, at its phase (visual layer only) */
        function beatVisuals(spec, ph) {
            const k = spec.kind, before = ph.phase === "wait" || ph.phase === "out" || ph.phase === "turn";
            const act = ph.phase === "act", ta = act ? ph.since : 0;
            if (k === "power") {
                /* the lamp first; then the current finds the fans, one by one */
                const T = POWER_T, on = ta - T.fans[0], to = wstate.smoke || 0;
                /* the wheels take the current: the light sinks and comes back */
                const sink = act && on > 0 ? 0.62 * Math.min(1, on / 0.08) * Math.exp(-1.9 * on) : 0;
                vo.lamp1 = before ? 0 : (act ? beatKeys(BEAT_LAMP_KEYS, ta) * (1 - sink) : null);
                if (before || act) {
                    vo.fans = T.fans.map(function (s) { return act && ta >= s ? (ta < T.thins ? "hard" : "back") : "off"; });
                    vo.smoke = act ? beatEaseInOut((ta - T.soot) / T.rise) * (T.high + (to - T.high) * beatEaseInOut((ta - T.thins) / (T.end - T.thins))) : 0;
                } else { vo.fans = null; vo.smoke = null; }
            } else if (k === "vent") {
                ventVisuals(spec, before, act, ta);
            } else if (k === "alert") {
                vo.fault = before ? 0 : null;
                /* the third one was never switched off: its ring comes on by itself */
                vo.rings = before ? [0, 0, 0] : (act ? [0, 0, Math.max(0, Math.min(1, (ta - 0.3) / RING_CATCH))] : null);
                vo.swim = vo.lean = before ? 0 : null;
            } else if (k === "fail") {
                const lv = act ? beatKeys(BEAT_FAIL_KEYS, ta) : 0;
                if (spec.target === "lamp1" || spec.target === "lamp2") vo[spec.target] = lv;
                else if (spec.target === "door") vo.doorFlash = lv;
                else if (/^pylon[123]$/.test(spec.target)) {
                    const r = [0, 0, 0]; r[+spec.target.slice(5) - 1] = Math.min(1, lv); vo.rings = r;
                }
            } else if (k === "lamp") {
                vo[spec.target] = before ? 0 : (act ? beatKeys(BEAT_LAMP_KEYS, ta) : null);
            } else if (k === "fog") {
                const to = wstate.fog, from = spec.fromFog != null ? spec.fromFog : to;
                vo.fog = before ? from : (act ? from + (to - from) * beatEaseInOut(ta / BEAT_ACT.fog) : null);
            } else if (k === "interlock") {
                vo.holdBarrier = before;
                vo.strobe = act ? 1 : (ph.phase === "hold" ? Math.max(0, 1 - ph.u * 2) : 0);
            } else if (k === "anchors") {
                ringVisuals(spec, before, act, ta);
            } else if (k === "override") {
                if (before) { vo.door = 0; vo.bolts = 0; vo.doorMode = 1; }
                else if (act) {
                    vo.bolts = Math.min(1, ta / 0.7);
                    vo.door = beatEaseInOut((ta - 0.8) / 1.6);
                    vo.doorMode = ta > 0.8 ? 2 : 1;
                } else { vo.door = vo.bolts = vo.doorMode = null; }
            } else if (k === "shadow") {
                /* the first light: the cold goes out of the room, the ceiling lifts */
                vo.warm = before ? 0 : (act ? beatEaseInOut(ta / 3.0) : null);
                vo.h = before ? spec.fromH || 5 : null;
            } else if (k === "walls") {
                vo.holdRoom = before;                           // they start once he is looking
            } else if (k === "door") {
                /* door.c: the runaway loop stutters and stops; the leaves are there */
                if (before) { vo.doorMode = 0; vo.door = -1; }
                else if (act) {
                    const stop = ta > 0.7;
                    vo.doorMode = stop ? 1 : (Math.sin(ta * 40) > 0 ? 0 : 1);
                    vo.door = stop ? 0 : -1;
                } else { vo.doorMode = null; vo.door = null; }
            }
        }
        /* His fog code, played by the hall. The mode says what became of it, the
           track how much of the smoke was gone after each step it made. */
        function ventVisuals(spec, before, act, ta) {
            const all = function (m) { return [m, m, m]; };
            const sm0 = spec.fromSmoke != null ? spec.fromSmoke : (wstate.smoke || 0), sm1 = wstate.smoke || 0;
            const fg0 = spec.fromFog != null ? spec.fromFog : wstate.fog, fg1 = wstate.fog;
            const m = spec.mode, now = spec.fromVent || "back";
            if (before) { vo.fans = all(now); vo.smoke = sm0; vo.fog = fg0; vo.lamp1 = null; return; }
            if (!act) { vo.fans = null; vo.smoke = null; vo.fog = null; vo.lamp1 = null; return; }
            vo.fog = null; vo.lamp1 = null;
            /* no smoke in the hall (easy): what the code does is seen in the fog itself */
            const swell = function (k) { if (!sm0 && !sm1) vo.fog = fg0 * k; };
            if (m === "clear") {
                const st = ventSteps(spec), at = (ta - VENT_T.first) / st.step, tr = spec.track || [0, 1];
                const j = Math.max(0, Math.min(st.n, Math.floor(at) + 1)), done = Math.round(j / st.n * 3);
                vo.fans = [0, 1, 2].map(function (i) { return at >= 0 && i < done ? "pull" : now; });
                /* the air follows the wheel, a moment behind it */
                const a = tr[Math.max(0, j - 1)] || 0, b = tr[j] || 0, u = beatEaseInOut(at - Math.max(0, j - 1));
                const k = at < 0 ? 0 : (j >= st.n && at >= st.n ? 1 : a + (b - a) * u);
                vo.smoke = sm0 * (1 - k); vo.fog = fg0 + (fg1 - fg0) * k;
            } else if (m === "worse") {
                vo.fans = [0, 1, 2].map(function (i) { return ta > 0.25 + i * 0.4 && ta < 1.95 ? "hard" : now; });
                vo.smoke = sm0 + (sm1 - sm0) * beatEaseInOut((ta - 0.3) / 1.6);
                swell(1 + 0.9 * (beatEaseInOut((ta - 0.3) / 0.9) - beatEaseInOut((ta - 1.5) / 0.8)));
            } else if (m === "part") {
                const good = Math.max(1, Math.min(2, spec.good || 1)), won = beatEaseInOut((ta - 0.4) / 0.9) - beatEaseInOut((ta - 1.7) / 1.0);
                vo.fans = [0, 1, 2].map(function (i) { return i < good && ta > 0.35 + i * 0.35 && ta < 1.7 ? "pull" : now; });
                vo.smoke = (sm0 + (sm1 - sm0) * beatEaseInOut(ta / VENT_T.part)) * (1 - 0.22 * good * Math.max(0, won));
                swell(1 - 0.22 * good * Math.max(0, won));
            } else if (m === "trip") {
                const dead = ta >= VENT_T.bang && ta < VENT_T.again;
                vo.fans = all(ta < 0.25 ? now : (dead ? "off" : (ta >= VENT_T.again ? now : "race")));
                vo.smoke = sm0 + (sm1 - sm0) * beatEaseInOut(ta / VENT_T.bang);
                if (wstate.lamps.lamp1) {
                    vo.lamp1 = dead ? 0 : (ta >= VENT_T.again ? beatKeys(BEAT_LAMP_KEYS, (ta - VENT_T.again) * 1.8)
                                                              : 0.85 + (ta > 0.7 ? 0.5 * Math.sin(ta * 47) * Math.min(1, ta - 0.7) : 0));
                }
            } else {
                /* idle: a tick of the relays, and everything goes on as it was */
                vo.fans = [0, 1, 2].map(function (i) { return ta > 0.35 + i * 0.3 && ta < 0.62 + i * 0.3 ? (now === "off" ? "pull" : "off") : now; });
                vo.smoke = sm0 + (sm1 - sm0) * (ta / VENT_T.idle);
            }
        }
        /* His list of pylons, played by the hall (ringPlan has the times). */
        const SEEK = [[-1.9, -11.6], [0.6, -13.4]];                // two places where there is no pylon
        function ringVisuals(spec, before, act, ta) {
            const pl = ringPlan(spec), from = pl.from, sunk0 = spec.fromSunk || [0, 0, 0], sw = spec.fromSwim || 0, ln = spec.fromLean || 0;
            vo.torn = vo.tore = vo.seek = vo.pulse = vo.flare = vo.strain = null; vo.jolt = false; vo.race = 0;
            vo.lamp1 = vo.lamp2 = null;
            if (before) { vo.rings = from.slice(); vo.sunk = sunk0; vo.swim = sw; vo.lean = ln; vo.fault = 1; return; }
            if (!act) { vo.rings = vo.sunk = vo.swim = vo.lean = vo.fault = null; return; }
            const u = function (at, dur) { return Math.max(0, Math.min(1, (ta - at) / dur)); }, since = ta - pl.tail;
            /* the program starts: what was held is let go, and taken again in his order */
            let lit = 0;
            const rings = from.map(function (f) { return f * (1 - (pl.mode === "idle" ? u(0.35, 0.3) : u(0, 0.2))); });
            pl.steps.forEach(function (i, k) { const v = u(pl.on[k], RING_CATCH); rings[i] = Math.max(rings[i], v); lit += v; });
            vo.rings = rings; vo.fault = 1;
            const flare = [0, 0, 0], burst = function (at, dur) { const s = (ta - at) / dur; return s < 0 || s > 1 ? 0 : (1 - s) * (1 - s); };
            pl.steps.forEach(function (i, k) { flare[i] = burst(pl.on[k] + 0.12, 0.8); });
            vo.flare = flare;
            pl.steps.forEach(function (i, k) {
                const at = pl.on[k] - 0.55, p = (ta - at) / 0.6;
                if (p > 0 && p < 1.12) vo.pulse = { to: i, k: Math.min(1, beatEaseInOut(p)) };
            });
            vo.sunk = sunk0.map(function (s, i) { return s * (1 - Math.min(1, pl.steps.indexOf(i) >= 0 ? rings[i] : 0)); });
            vo.swim = sw; vo.lean = ln;
            if (pl.mode === "clear") {
                /* each ring takes a third of it back */
                const k = since > RING_T.level ? 1 : lit / 3 * 0.85;
                vo.swim = sw * (1 - k); vo.lean = ln * (1 - k);
            } else if (pl.mode === "part") {
                if (since > RING_T.sag) { vo.sunk = null; vo.lean = null; }        // the world's own: down it goes
                vo.strain = [0, 0, 0]; pl.left.forEach(function (i) { vo.strain[i] = burst(pl.tail + RING_T.sag, 1.6); });
                /* and its lamp browns out as it drops: across the hall that is seen first */
                const q = since - RING_T.sag;
                if (q > 0 && q < 1.2) pl.left.forEach(function (i) { const id = "lamp" + (i + 1); if (i < 2 && wstate.lamps[id]) vo[id] = beatKeys(BROWN_KEYS, q); });
            } else if (pl.mode === "lost") {
                RING_T.seek.forEach(function (at, n) {
                    const s = since - at;
                    if (s < 0 || s > RING_T.shut + 0.1) return;
                    /* wide, closing; nothing inside it; it drops shut and is gone */
                    const c = beatEaseInOut(s / 0.6), gone = beatEaseInOut((s - 0.72) / 0.25);
                    vo.seek = [SEEK[n][0], 0, SEEK[n][1], (2.1 - 1.5 * c) * (1 - 0.8 * gone), Math.min(1, s / 0.15) * 1.25 * (1 - gone)];
                });
                const off = since > RING_T.let ? 1 - Math.min(1, (since - RING_T.let) / 0.12) : 1;
                vo.rings = rings.map(function (r) { return r * off; });
                if (since > RING_T.let) { vo.sunk = null; vo.lean = null; }
            } else if (pl.mode === "trip") {
                const run = Math.max(0, Math.min(1, (since - RING_T.race) / (RING_T.tear - RING_T.race)));
                vo.race = since < RING_T.tear ? run * run : 0;
                if (since < RING_T.tear) vo.rings = rings.map(function (r) { return r * (1 + 0.9 * run + 0.35 * run * Math.sin(ta * 61)); });
                else {
                    vo.tore = pl.from.map(function (_, i) { return pl.steps.indexOf(i) >= 0; });
                    vo.torn = (since - RING_T.tear) / 0.75;
                    vo.flare = vo.tore.map(function (x) { return x ? 1.3 * burst(pl.tail + RING_T.tear, 0.55) : 0; });
                    vo.rings = [0, 0, 0]; vo.sunk = null; vo.lean = null; vo.jolt = true;
                }
            }
        }
        /* from one place to another inside an act, u 0 … 1 */
        function beatPan(eye, from, to, u) {
            const a = beatLookAngles(eye, beatTarget({ target: from })), b = beatLookAngles(eye, beatTarget({ target: to })), k = beatEaseInOut(u);
            const by = beatNearYaw(a.yaw, b.yaw);
            return { yaw: a.yaw + (by - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k };
        }
        const WALLS = [0, 1.4, -20];
        /* where the act looks */
        function beatLook(spec, ph, eye) {
            if (spec.kind === "power") {
                const u = ph.phase === "act" ? (ph.since - POWER_T.lamp) / POWER_T.pan : (ph.phase === "turn" ? 0 : 1);
                return beatPan(eye, "lamp1", "fans", u);
            }
            if (spec.kind === "vent") {
                if (spec.mode !== "clear") return beatPan(eye, "fans", "fans", 1);
                const u = ph.phase === "act" ? (ph.since - ventSteps(spec).end) / VENT_T.pan : (ph.phase === "turn" ? 0 : 1);
                return beatPan(eye, "fans", WALLS, u);
            }
            if (spec.kind === "anchors") {
                const look = ringPlan(spec).look, last = look.length - 1;
                let k = ph.phase === "act" ? 0 : (ph.phase === "turn" ? 0 : last);
                while (ph.phase === "act" && k < last && ph.since >= look[k + 1].at) k++;
                return k && ph.phase === "act" ? beatPan(eye, look[k - 1].to, look[k].to, (ph.since - look[k].at) / BEAT_PAN)
                                               : beatPan(eye, look[k].to, look[k].to, 1);
            }
            return beatLookAngles(eye, beatTarget(spec));
        }
        function beatEmit(name, info) {
            const s = rbeat.spec;
            if (s && s.onPhase) { try { s.onPhase(name, info); } catch (e) {} }
        }
        /* Called every frame from step(). Returns true while the beat owns
           the camera (turn … back). */
        function stepBeat(dt) {
            if (!rbeat.active) return false;
            const spec = rbeat.spec;
            /* on his feet his head is his own: the room does its thing, and he
               looks at it or does not */
            rbeat.free = seated === 0 && seatTarget === 0 && !spec.stay;
            if (!rbeat.go) {
                rbeat.waitT += dt;
                beatVisuals(spec, { phase: "wait", u: 0, since: 0 });
                /* nobody let it go (the desk was closed): go anyway */
                if (rbeat.waitT > (spec.maxWait || 8)) beatGo();
                return false;
            }
            rbeat.t += dt;
            const phase = function () { return beatPhaseAt(beatActOf(spec), rbeat.t, rbeat.turn, rbeat.back); };
            const away = function (a, b) { return Math.max(Math.abs(wrapYaw(a.yaw - b.yaw)), Math.abs(a.pitch - b.pitch)); };
            let ph = phase();
            /* the airlock: no way back to the chair, he stays looking at it */
            if (spec.stay && (ph.phase === "back" || ph.phase === "done")) {
                if (seated > 0 && standPose) { standPose.yaw = cam.yaw; standPose.pitch = cam.pitch; }
                seatTarget = 0;
                ph = { phase: "done", u: 1, since: 0 };
            }
            /* seated, the head draws back off the glass for as long as it looks away */
            if (seated > 0 && ph.phase !== "done") {
                const pull = rbeat.pull = ph.phase === "out" ? beatEaseInOut(ph.u) : (ph.phase === "back" ? 1 - beatEaseInOut(ph.u) : 1);
                if (spec.kind === "anchors") {
                    /* three of them, all over the hall, and the monitor in the way:
                       he gets up and leans out from behind it as he turns */
                    const out = ph.phase === "out" ? 0 : (ph.phase === "turn" ? beatEaseInOut(ph.u) : pull);
                    cam.x -= 1.15 * out; cam.y += 0.62 * out; cam.z += 0.30 * out;
                } else {
                    cam.z += 0.35 * pull;
                    cam.y += 0.38 * pull;
                    cam.x += (beatTarget(spec)[0] >= cam.x ? 0.30 : -0.30) * pull;
                }
            }
            /* home: the chair's own pose when seated, else where he looks —
               taken once, the first frame the beat has the camera */
            if (!rbeat.home && ph.phase !== "out") {
                rbeat.home = seated > 0 ? { yaw: 0, pitch: -0.22 }
                                       : { yaw: Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)), pitch: cam.pitch };
                const eye0 = [cam.x, cam.y, cam.z];
                rbeat.turn = beatTurnFor(away(beatLook(spec, { phase: "turn" }, eye0), rbeat.home));
                rbeat.back = 0.85 * beatTurnFor(away(beatLook(spec, { phase: "hold" }, eye0), rbeat.home));
                ph = phase();
            }
            if (ph.phase === "back" && !rbeat.endLook) rbeat.endLook = beatLook(spec, { phase: "hold" }, [cam.x, cam.y, cam.z]);
            if (ph.phase !== rbeat.lastPhase) {
                rbeat.lastPhase = ph.phase;
                beatEmit(ph.phase, { kind: spec.kind, target: spec.target });
            }
            /* key moments inside the act, for the sound */
            if (ph.phase === "act") {
                const keys = spec.kind === "fail" ? BEAT_FAIL_KEYS : (spec.kind === "lamp" || spec.kind === "power" ? BEAT_LAMP_KEYS : null);
                const once = function (id, at, name, info) { if (ph.since >= at && !rbeat.fired[id]) { rbeat.fired[id] = 1; beatEmit(name, info || {}); } };
                if (spec.kind === "power") {
                    once("kick", POWER_T.fans[0], "kick");
                    POWER_T.fans.forEach(function (s, i) { once("f" + i, s, "fan", { i: i, dir: -1, hard: true }); });
                    once("soot", POWER_T.hits, "soot"); once("thins", POWER_T.thins, "thins");
                }
                if (spec.kind === "vent") {
                    if (spec.mode === "clear") {
                        const st = ventSteps(spec);
                        for (let i = 0; i < st.n; i++) once("s" + i, VENT_T.first + i * st.step, "fan", { i: i, of: st.n, dir: 1 });
                    }
                    else if (spec.mode === "trip") { once("race", 0.25, "race"); once("bang", VENT_T.bang, "bang"); once("again", VENT_T.again, "again"); }
                    else if (spec.mode === "worse") [0, 1, 2].forEach(function (i) { once("w" + i, 0.25 + i * 0.4, "fan", { i: i, dir: -1, hard: true }); });
                    else if (spec.mode === "part") { for (let i = 0; i < Math.max(1, Math.min(2, spec.good || 1)); i++) once("p" + i, 0.35 + i * 0.35, "fan", { i: i, dir: 1 }); once("lost", 1.7, "fan", { i: 0, dir: -1 }); }
                    else [0, 1, 2].forEach(function (i) { once("i" + i, 0.35 + i * 0.3, "tick", { i: i }); });
                }
                if (keys) keys.forEach(function (kf, i) {
                    if (i > 0 && ph.since >= kf[0] && !rbeat.fired["k" + i]) { rbeat.fired["k" + i] = 1; beatEmit("key", { i: i, v: kf[1], last: i === keys.length - 1 }); }
                });
                if (spec.kind === "anchors") {
                    const pl = ringPlan(spec), T = pl.tail;
                    pl.on.forEach(function (at, k) { once("r" + k, at, "ring", { i: pl.steps[k], n: k }); });
                    if (pl.mode === "part") once("sag", T + RING_T.sag, "sag");
                    if (pl.mode === "lost") { RING_T.seek.forEach(function (at, n) { once("q" + n, T + at, "seek", { i: n }); }); once("let", T + RING_T.let, "let"); }
                    if (pl.mode === "trip") { once("race", T + RING_T.race, "race"); once("tear", T + RING_T.tear, "tear"); }
                    if (pl.mode === "clear" && (spec.fromSwim || spec.fromLean)) once("level", T + RING_T.level, "level");
                    if (pl.mode === "idle") once("tick", 0.35, pl.from.some(Boolean) ? "let" : "tick");
                }
                if (spec.kind === "walls" && ph.since > 0.4 && !roomGo) once("set", 0.4, "set");
                if (spec.kind === "override" && ph.since >= 0.8 && !rbeat.fired.slide) { rbeat.fired.slide = 1; beatEmit("slide", {}); }
                if (spec.kind === "door" && ph.since >= 0.7 && !rbeat.fired.halt) { rbeat.fired.halt = 1; beatEmit("halt", {}); }
            }
            beatVisuals(spec, ph);
            if (ph.phase === "done") {
                voClear();
                rbeat.active = false;
                if (!rbeat.free) resetLook();    // the head is his again (handBack): what the hand did meanwhile is not
                const done = spec.onDone;
                beatEmit("done", { kind: spec.kind });
                if (done) { try { done(); } catch (e) {} }
                if (beatQueue.length) beatBegin(beatQueue.shift());
                return false;
            }
            if (ph.phase === "out" || rbeat.free) return false;
            const eye = [cam.x, cam.y, cam.z];
            const look = beatLook(spec, ph, eye);
            const c = beatCamera(rbeat.home, look, ph, rbeat.endLook);
            if (!c) return false;
            /* the partition's rams shake the room */
            let shk = 0;
            if (spec.kind === "interlock" && ph.phase === "act") shk = 0.010 * (1 - ph.since / BEAT_ACT.interlock * 0.6);
            if (spec.kind === "override" && ph.phase === "act" && ph.since > 0.7 && ph.since < 1.0) shk = 0.012;
            if (spec.kind === "fail" && ph.phase === "act" && ph.since > 1.38 && ph.since < 1.5) shk = 0.008;
            if (spec.kind === "vent" && spec.mode === "trip" && ph.phase === "act" && ph.since < VENT_T.bang + 0.15) shk = 0.011 * Math.min(1, ph.since / VENT_T.bang);
            if (spec.kind === "anchors" && spec.mode === "trip" && ph.phase === "act") {
                const s = ph.since - ringPlan(spec).tail;
                shk = (spec.soft ? 0.4 : 1) * (s < RING_T.race ? 0 : (s < RING_T.tear + 0.15 ? 0.011 * Math.min(1, (s - RING_T.race) / 1.2) : 0.012 * Math.max(0, 1 - (s - RING_T.tear) / 0.6)));
            }
            cam.yaw = c.yaw + (shk ? Math.sin(rbeat.t * 53) * shk : 0);
            cam.pitch = c.pitch + (shk ? Math.sin(rbeat.t * 71 + 1) * shk : 0);
            return true;
        }
        function beatBegin(spec) {
            voClear();
            rbeat.active = true; rbeat.pull = 0; rbeat.go = !spec.wait; rbeat.t = 0; rbeat.waitT = 0;
            rbeat.spec = spec; rbeat.home = null; rbeat.endLook = null; rbeat.lastPhase = ""; rbeat.fired = {};
            rbeat.turn = rbeat.back = beatTurnFor(1);
            beatVisuals(spec, { phase: "wait", u: 0, since: 0 });
        }
        /* spec: { kind: fail|lamp|power|vent|fog|interlock|anchors|override|door,
                   target: "lamp1"|"lamp2"|"door"|"pylon1..3"|"gauge1"|"barrier"|[x,y,z],
                   fromFog, wait (hold until beatGo()), maxWait,
                   anchors: mode, steps, fromBound, fromSunk, fromSwim, fromLean (ringPlan),
                   onPhase(name, info), onDone() }
           One beat at a time; another one waits for it. */
        function roomBeat(spec) {
            if (!spec || !beatActOf(spec)) return false;
            if (rbeat.active) { beatQueue.push(spec); return true; }
            beatBegin(spec);
            return true;
        }
        function beatGo() { if (rbeat.active) rbeat.go = true; }
        function beatInfo() {
            return { active: rbeat.active, go: rbeat.go, kind: rbeat.spec ? rbeat.spec.kind : "", phase: rbeat.lastPhase,
                     t: rbeat.t, queued: beatQueue.length, yaw: cam.yaw, pitch: cam.pitch };
        }

        /* ---------- public ----------------------------------------- */
        function start(cv, options) {
            opts = options || {};
            if (!gl) { if (!init(cv)) return false; }
            cam.x = 0; cam.z = 0; cam.y = EYE_H;
            cam.yaw = 0; cam.pitch = 0; cam.roll = 0; cam.bob = 0; cam.bobPitch = 0; cam.fov = LENS;
            nod.x = nod.v = 0;
            gait.phase = 0; gait.k = 0; gait.rate = 1; gait.vx = gait.vz = gait.y = gait.breath = gait.run = 0;
            pro.active = false; pro.fade = 0; pro.shards = []; pro.secs = {};
            wk.active = false; knockT = -1; arcTo = arcK = 0; flashT = -1;
            wstate.vent = "off"; wstate.smoke = 0; smokeNow = 0;
            roomGo = null; roomLive = 0; sheet.k = sheet.day = wstate.pane ? 1 : 0; sheet.dur = 0; sheet.shown = "";
            wstate.fault = false; wstate.bound = wstate.sunk = null; wstate.swim = wstate.lean = 0;
            swimNow = leanNow = headOut = 0; sagNow[0] = sagNow[1] = sagNow[2] = 0;
            fans.forEach(function (f) { f.v = 0; f.out = 0; f.lit = 0; f.lift = 0; f.mode = "off"; });
            /* the bridge's black fade and fall outlived the run: the next one drew black */
            bridge.active = false; bridge.fade = 0; bridge.shut = 0; bridge.fallT = -1;
            bridge.hold = null; bridge.wire = false; bridge.onDone = null; bridge.onBeat = null;
            director = null;
            resetInput();
            arrived = false; locked = false; flash = 0; wake = 0; walked = 0; director = null; paused = false;
            /* The chair is module state that outlives a run: closing the demo
               from the desk never routes through sit(false), so a second run
               used to open with seated ~1 and a standPose from the previous
               session — the player woke up in the chair and then slid across
               the room to a position that no longer existed. */
            seated = 0; seatTarget = 0; standPose = null;
            enabled = {
                terminal: true, pylon1: false, pylon2: false, pylon3: false,
                gauge1: false, gauge2: false, fusebox: false, nook: false, door: false
            };
            /* a new run: the partition stands where the world says, at once */
            for (let i = 0; i < 4; i++) barrierSunk[i] = i >= wstate.room.barrier ? 1 : 0;
            lampFailT.lamp1 = lampFailT.lamp2 = 0;
            rbeat.active = false; beatQueue.length = 0; voClear();
            syncGeometry();
            warmK = wstate.warm ? 1 : 0;
            bareK = wstate.bare || 0;
            hNow = wstate.room.h;
            guideId = "terminal";
            cut.active = false; cut.fade = 0; cut.t = 0; cut.beats = {};
            t0 = 0; tNow = performance.now(); qaHold = false;
            /* how he arrives: "prologue" (default) — the corridor, then the
               floor; "wake" — the floor only; "skip" — already standing */
            if (opts.intro === "skip") wakeSkip();
            else if (opts.intro === "wake") wakeStart();
            else proStart();

            window.addEventListener("keydown", onKeyDown);
            window.addEventListener("keyup", onKeyUp);
            window.addEventListener("blur", onBlur);
            document.addEventListener(MOVE_EVENT, onMouseMove);
            document.documentElement.addEventListener("mouseleave", onLeave);
            document.addEventListener("pointerlockchange", onLockChange);
            /* A refused lock (Chrome's ~1.25s Escape cooldown) fires this and
               nothing else — without it `locked` and `dragging` disagree. */
            document.addEventListener("pointerlockerror", onLockChange);
            canvas.addEventListener("mousedown", onDown);
            window.addEventListener("mouseup", onUp);
            cbLost = function (e) { e.preventDefault(); stop(); };
            canvas.addEventListener("webglcontextlost", cbLost);

            running = true;
            resize();
            raf = requestAnimationFrame(frame);
            return true;
        }

        function stop() {
            running = false;
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
            window.removeEventListener("blur", onBlur);
            clearTimeout(grabTimer);
            document.removeEventListener(MOVE_EVENT, onMouseMove);
            document.documentElement.removeEventListener("mouseleave", onLeave);
            document.removeEventListener("pointerlockchange", onLockChange);
            document.removeEventListener("pointerlockerror", onLockChange);
            if (canvas) {
                canvas.removeEventListener("mousedown", onDown);
                if (cbLost) canvas.removeEventListener("webglcontextlost", cbLost);
            }
            window.removeEventListener("mouseup", onUp);
            try { if (locked && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
            locked = false;
            resetInput();
        }

        /* touch / virtual stick feed */
        /* Arrival is one-shot so the OS does not re-boot every time the
           player brushes past the desk — but standing up has to re-arm it,
           or they can never sit back down. */
        function rearm() { arrived = false; resetLook(); }
        /* up from the desk, on his feet, the mouse his again */
        function stand() { sit(false); rearm(); grab(); }

        function setMove(f, s, run) { input.f = f; input.s = s; input.run = !!run; }
        /* Same gate as the mouse: a delta produced while the desk, the ending
           or the wake-up owns the camera is not the player's to spend. The
           touch pad's listeners are attached once and never removed — it is
           quiet at the desk only because CSS hides it, which is a stylesheet
           holding up a game invariant. */
        function addLook(dx, dy) {
            if (!owns()) return;
            input.look[0] += dx; input.look[1] += dy;
        }

        /* VoidOS pushes its world here whenever anything changes */
        function setWorld(w) {
            if (!w) return;
            if (typeof w.fog === "number") wstate.fog = w.fog;
            if (typeof w.corruption === "number") wstate.corruption = w.corruption;
            if (w.door) wstate.door = w.door;
            if (w.lamps) wstate.lamps = {
                lamp0: !!w.lamps.lamp0, lamp1: !!w.lamps.lamp1, lamp2: !!w.lamps.lamp2
            };
            if (w.room) {
                const was = wstate.room;
                wstate.room = { w: was.w, d: was.d, h: w.room.h, barrier: w.room.barrier | 0 };
                roomTo(w.room.w, w.room.d);
                /* raised (a new run, or the conf putting panels back): up at once */
                for (let i = 0; i < wstate.room.barrier && i < 4; i++) barrierSunk[i] = 0;
                syncGeometry();
            }
            if (w.glitches) {
                wstate.glitches = {
                    dup:     w.glitches.dup     | 0,
                    loop:    w.glitches.loop    | 0,
                    flicker: w.glitches.flicker | 0,
                    ghost:   w.glitches.ghost   | 0,
                    drift:   w.glitches.drift   | 0
                };
            }
            wstate.alice = !!w.alice;
            wstate.warm = !!w.warm;
            if (!!w.pane !== !!wstate.pane) { wstate.pane = !!w.pane; if (!w.pane) sheet.k = sheet.day = 0; else if (!sheet.dur) sheet.k = 1; }
            wstate.vent = w.vent || "off";
            wstate.mist = !!w.mist;
            if (typeof w.smoke === "number") wstate.smoke = w.smoke;
            if (typeof w.bare === "number") wstate.bare = w.bare;
            if (typeof w.anchors === "boolean") wstate.anchors = w.anchors;
            wstate.fault = !!w.fault;
            wstate.soft = !!w.soft;
            wstate.bound = w.bound ? w.bound.slice() : null;
            wstate.sunk = w.sunk ? w.sunk.slice() : null;
            wstate.swim = +w.swim || 0;
            wstate.lean = +w.lean || 0;
        }
        /* the 2D canvas the shell paints its last activity onto */
        function setScreen(cv) { screenSrc = cv; screenDirty = true; }
        function refreshScreen() { screenDirty = true; }
        function sit(on) {
            /* Capture where he was standing at the moment he sat, not at the
               moment the ramp happens to notice. Sitting again while a
               previous stand-up was still unwinding used to reuse a pose from
               the visit before that, because the old capture in step() was
               gated on `!standPose`. Only capture from a genuine standing
               frame — a mid-ramp pose can be inside the desk's own radius. */
            if (on && seated === 0) {
                /* Yaw piles up turn after turn (a player who circled the room
                   twice stands at 4π). The chair eases yaw to 0, so from 4π it
                   spun the view through two whole turns on the way down — the
                   180–360° snap at the desk. The same direction, folded into
                   −π..π, turns the short way, both sitting and standing up. */
                cam.yaw = wrapYaw(cam.yaw);
                standPose = { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch };
            }
            seatTarget = on ? 1 : 0;
            resetInput();
            if (on) { clearTimeout(grabTimer); dropLock(); }
        }
        function entityDistance() {
            return Math.hypot(ent.x - TERMINAL[0], ent.z - TERMINAL[2]);
        }

        function supported() {
            try {
                const c = document.createElement("canvas");
                return !!(window.WebGLRenderingContext
                    && (c.getContext("webgl") || c.getContext("experimental-webgl")));
            } catch (e) { return false; }
        }

        return {
            start: start, stop: stop, supported: supported,
            setMove: setMove, addLook: addLook, interact: tryInteract,
            setWorld: setWorld, setScreen: setScreen, refreshScreen: refreshScreen,
            rearm: rearm, stand: stand, grab: grab, owns: owns,
            locked: function () { return locked; },
            directed: function () { return !!director; },
            setInteractable: setInteractable, gazeOn: gazeOn, setGuide: setGuide,
            playCutscene: playCutscene,
            playBridge: playBridge,
            endCue: endCue,
            direct: direct, release: release, settled: settled, mode: mode, aim: aim, glance: glanceTo,
            wakeFace: wakeFace, wakeHold: wakeHold, wakeT: function () { return wk.t; }, WAKE_UP: WK_UP, knock: knock, knockEnd: knockEnd,
            onBridge: function () { return bridge.active; },
            lampFail: lampFail,
            /* the drawing behind the west wall: its window put in, in so many seconds */
            poseAt: poseAt, pane: paneDraw, paneFinish: paneFinish, glimpse: glimpse, walls: function () { return !!roomGo; },
            smoke: function () { return smokeNow; },          // as it is on screen, a beat's own included
            jolt: function (a) { nod.v = Math.max(-0.8, nod.v - 0.55 * (a || 1)); },          // he coughs
            /* the room reacting on camera (see BEAT-CORE) */
            roomBeat: roomBeat, beatGo: beatGo, beatInfo: beatInfo,
            inBeat: function () { return rbeat.active; },
            inCutscene: function () { return cut.active; },
            nearestTarget: nearestTarget,
            sit: sit, entityDistance: entityDistance,
            walked: function () { return walked; },
            /* "corridor" | "wake" | "free" — who owns the camera right now */
            stage: function () { return pro.active ? "corridor" : (wk.active ? "wake" : "free"); },
            pose: function () { return { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll }; },
            terminalPos: function () { return [TERMINAL[0] + 0.12, 1.16, TERMINAL[2]]; },
            qaAdvance: qaAdvance, qaState: function () {
                return { fallT: pro.fallT, blackT: pro.blackT, rotT: pro.rotT, names: pro.names,
                         doors: PRO_DOORS.map(function (d) { return { x: d.side * (PRO_W / 2 + DOOR_IN), y: PLATE_Y, z: d.z }; }) };
            }, pause: pause,
            shot: proShot, cue: proCue, focus: focus, endShot: endShot, setPower: setPower,
            /* the demo slows his walk while a memory is being said (1 = normal) */
            skipIntro: skipIntro,
            reach: REACH
        };
    })();

    /* ============================================================
       VOID OS  —  the operating system the demo is actually played in
       ------------------------------------------------------------
       The old demo was a scripted prompt that accepted eleven magic
       words. This is a small real machine instead: a filesystem, a
       service manager, devices, and a shell over the top of them.

       Three rules hold the design together.

       1. THE FILESYSTEM IS THE LEVEL.  Every file describes the space
          the player is standing in. /etc/void.conf is not flavour
          text — it *is* the fog and the lamps, and writing to it moves
          them. /dev holds the door and the pylons. /var/log records
          what the player has already broken.

       2. NOTHING IS ANNOUNCED.  There is no quest marker. The player
          reads, guesses, tries, and watches the room answer. `svc list`
          shows a dead lamp; starting it lights a corner of the void
          that was never mentioned anywhere.

       3. MISTAKES ARE PHYSICAL.  Corruption is a number this module
          owns, and VoidScene reads it every frame: fog thickens, the
          world reddens, things start walking toward the desk.

       Shell output and file contents are in English on purpose — that
       is what a machine looks like in any country, and it keeps the
       four locales to the human-facing chrome. Alice speaks localised.
       ============================================================ */
    /* ============================================================
       OS TEXT  —  everything inside the machine that a player reads
       ------------------------------------------------------------
       The filesystem is the level, which means the filesystem is also
       the script. Leaving it in English made the demo unplayable for
       anyone reading in Russian or Tajik, so every readable byte lives
       here and VoidOS pulls it through ot() when it builds the volume.

       Commands, paths and device numbers stay English — those are the
       machine's own vocabulary and a player types them literally.
       Everything a human is meant to *understand* is translated.
       ============================================================ */
