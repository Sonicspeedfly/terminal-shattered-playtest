/* ============================================================
   THE CODE, RUN FOR REAL
   ------------------------------------------------------------
   The editor used to look for the right words in the text. Now the
   file is executed: a small interpreter for the corner of Python, C++
   and C the seven regions are written in (assignments, for / while /
   if, a handful of calls, print). What it returns is a list of what
   happened, step by step, and the room plays that list back: three
   turns of a loop are three fans turning over one after another, the
   same sum in one line is one jerk (Vent, below), and a list of names is
   the order the pylons light up in (Anchors, at the end).

   Nothing here touches the page or the world: text in, facts out.

     RoomCode.run(src, lang, hosts, opts) →
       { log: [{ do: "set",   name, v, line, turn },
               { do: "call",  name, args, of, line, turn },
               { do: "print", text, line, turn }],
         err: null | { type, line, msg, past },
         vars: what every variable held when the program stopped }
       turn   which turn of the innermost loop it happened in (0: outside)
       of     the name of the variable a call was handed, if it was one
       err    syntax   the compiler would not take it, and we know why
              unknown  a construct this interpreter was never taught:
                       says nothing about whether the code is right
              run      a name or a call that does not exist
                       (past: it reached beyond the end of a list, { n, size })
              hang     a loop with no end

   Docs: docs/ARCHITECTURE.md, «Код исполняется, комната отвечает».
   ============================================================ */

    const RoomCode = (function () {
        const MAX_STEPS = 4000, MAX_LOG = 240;
        const TYPES = /^(const|static|unsigned|signed|long|short|float|double|int|char|bool|auto|size_t|std::size_t|std::string|std::string_view|std::vector|std::array|std::list|string|vector|array|int32_t|uint32_t|uint8_t)$/;

        function fail(type, line, msg) { return { roomErr: true, type: type, line: line, msg: msg }; }

        /* ---- text → tokens ------------------------------------------------
           Python's indentation comes out as { and }, the end of its lines as
           ; — after that one parser reads all three languages. */
        function lex(src, py) {
            const out = [], indents = [0];
            let i = 0, line = 1, depth = 0, fresh = true;
            const push = function (k, v) { out.push({ k: k, v: v, line: line }); };
            const RE = /(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)[fFlLuU]*|([A-Za-z_]\w*(?:::[A-Za-z_]\w*)*)|(\+\+|--|\+=|-=|\*=|\/=|==|!=|<=|>=|<<|&&|\|\||[-+*\/%<>=!(){}\[\],;:.&?])/y;
            while (i < src.length) {
                if (py && fresh && !depth) {
                    /* a new line of Python: how deep does it stand */
                    let j = i, w = 0;
                    while (src[j] === " " || src[j] === "\t") { w += src[j] === "\t" ? 4 : 1; j++; }
                    if (src[j] === "\n" || src[j] === "\r" || src[j] === "#" || j >= src.length) {
                        while (j < src.length && src[j] !== "\n") j++;
                        i = j + 1; line++;
                        continue;
                    }
                    if (w > indents[indents.length - 1]) { indents.push(w); push("{", "{"); }
                    while (w < indents[indents.length - 1]) { indents.pop(); push("}", "}"); }
                    if (w !== indents[indents.length - 1]) throw fail("syntax", line, "unindent does not match any outer indentation level");
                    i = j; fresh = false;
                }
                const c = src[i];
                if (c === "\n") {
                    if (py && !depth && !fresh) { push(";", "\n"); fresh = true; }
                    line++; i++;
                    continue;
                }
                if (/\s/.test(c)) { i++; continue; }
                if (py ? c === "#" : (c === "#" || (c === "/" && src[i + 1] === "/"))) {
                    while (i < src.length && src[i] !== "\n") i++;
                    continue;
                }
                if (!py && c === "/" && src[i + 1] === "*") {
                    const e = src.indexOf("*/", i + 2), stop = e < 0 ? src.length : e + 2;
                    while (i < stop) { if (src[i] === "\n") line++; i++; }
                    continue;
                }
                if (c === '"' || c === "'") {
                    let j = i + 1, s = "";
                    while (j < src.length && src[j] !== c && src[j] !== "\n") {
                        if (src[j] === "\\") { j++; s += src[j] === "n" ? "\n" : (src[j] === "t" ? "\t" : src[j]); } else s += src[j];
                        j++;
                    }
                    if (src[j] !== c) throw fail("syntax", line, py ? "unterminated string literal" : "missing terminating " + c + " character");
                    const f = out[out.length - 1];
                    if (py && f && f.k === "id" && f.v === "f" && src[i - 1] === "f") { out.pop(); push("fstr", s); } else push("str", s);
                    i = j + 1;
                    continue;
                }
                RE.lastIndex = i;
                const m = RE.exec(src);
                if (!m) throw fail("unknown", line, "stray '" + c + "' in program");
                if (m[1] !== undefined) push("num", parseFloat(m[1]));
                else if (m[2] !== undefined) push("id", m[2]);
                else {
                    push(m[3], m[3]);
                    if (/^[(\[]$/.test(m[3])) depth++;
                    if (/^[)\]]$/.test(m[3])) depth = Math.max(0, depth - 1);
                }
                i = RE.lastIndex;
            }
            if (py) {
                if (!fresh) push(";", "\n");
                while (indents.length > 1) { indents.pop(); push("}", "}"); }
            }
            return out;
        }

        /* ---- tokens → a tree ---------------------------------------------- */
        function parse(src, py) {
            const T = lex(src, py);
            let p = 0;
            const at = function (k, o) { const x = T[p + (o || 0)]; return !!x && x.k === k; };
            const word = function (v, o) { const x = T[p + (o || 0)]; return !!x && x.k === "id" && x.v === v; };
            const lineAt = function () { return (T[p] || T[T.length - 1] || { line: 1 }).line; };
            const before = function () { return (T[p - 1] || T[0] || { line: 1 }).line; };
            const need = function (k) {
                if (at(k)) return T[p++];
                /* a closing mark forgotten at the end of a line is a typo; anything
                   else in its place may be a construct we were never taught */
                const x = T[p], typo = !x || x.line > before() || /^[{};]$/.test(x.k) || k === ":";
                const shown = x ? (x.v === "\n" ? "end of line" : "'" + x.v + "' token") : "end of input";
                throw fail(typo ? "syntax" : "unknown", before(), py ? (k === ":" ? "expected ':'" : (k === ")" ? "'(' was never closed" : "invalid syntax"))
                                                                    : "expected '" + k + "' before " + shown);
            };
            const list = function (end) {
                const a = [];
                while (!at(end)) { a.push(expr()); if (!at(",")) break; p++; }
                need(end);
                return a;
            };
            function atom() {
                const x = T[p];
                if (!x) throw fail("syntax", before(), "unexpected end of input");
                p++;
                let e;
                if (x.k === "str") {
                    /* "a" "b" is one string in all three languages: a forgotten comma */
                    let v = x.v;
                    while (at("str")) v += T[p++].v;
                    e = { t: "lit", v: v };
                }
                else if (x.k === "num") e = { t: "lit", v: x.v };
                else if (x.k === "fstr") e = { t: "fstr", v: x.v };
                else if (x.k === "(") {
                    e = expr();
                    if (py && at(",")) { p++; e = { t: "list", a: [e].concat(list(")")) }; }
                    else need(")");
                }
                else if (x.k === "[") e = { t: "list", a: list("]") };
                else if (x.k === "{") e = { t: "list", a: list("}") };
                else if (x.k === "-" || x.k === "+") return { t: "sign", minus: x.k === "-", a: atom(), line: x.line };
                else if (x.k === "!") return { t: "not", a: atom(), line: x.line };
                else if (!py && (x.k === "*" || x.k === "&")) return { t: "ptr", star: x.k === "*", a: atom(), line: x.line };
                else if (x.k === "id" && x.v === "not") return { t: "not", a: compare(), line: x.line };
                else if (!py && x.k === "id" && x.v === "sizeof" && at("(") && at("id", 1) && TYPES.test(T[p + 1].v)) {
                    while (T[p] && !at(")")) p++;                                    // sizeof(char *)
                    need(")");
                    e = { t: "lit", v: 8 };
                }
                else if (x.k === "id") e = { t: "var", n: x.v };
                else throw fail("syntax", x.v === "\n" ? before() : x.line, py ? "invalid syntax" : "expected expression before " + (x.v === "\n" ? "end of line" : "'" + x.v + "' token"));
                e.line = x.line;
                for (;;) {
                    if (at("(")) { p++; e = { t: "call", f: e, a: list(")"), line: x.line }; }
                    else if (at("[")) { p++; const i = expr(); need("]"); e = { t: "idx", o: e, i: i, line: x.line }; }
                    else if (at(".")) { p++; if (!at("id")) throw fail("unknown", x.line, "expected a name after '.'"); e = { t: "mem", o: e, n: T[p++].v, line: x.line }; }
                    else return e;
                }
            }
            const chain = function (next, ops) {
                return function () {
                    let a = next();
                    while (T[p] && (ops.indexOf(T[p].k) >= 0 || (T[p].k === "id" && ops.indexOf(T[p].v) >= 0))) {
                        const o = T[p++];
                        a = { t: "bin", o: o.v, a: a, b: next(), line: o.line };
                    }
                    return a;
                };
            };
            const times = chain(atom, ["*", "/", "%"]), plus = chain(times, ["+", "-"]);
            const compare = chain(plus, ["<", ">", "<=", ">=", "==", "!="]);
            const both = chain(compare, ["&&", "and"]), either = chain(both, ["||", "or"]);
            function expr() {
                const c = either();
                if (!at("?")) return c;
                p++;
                const a = expr(); need(":");
                return { t: "if", c: c, a: a, b: expr(), line: c.line };
            }
            /* float density …  ·  const char *active[] …: the type is read and dropped */
            const type = function () {
                if (py || !at("id") || !TYPES.test(T[p].v)) return false;
                while (at("id") && TYPES.test(T[p].v)) p++;
                if (at("<")) { let d = 0; do { if (at("<")) d++; if (at(">")) d--; p++; } while (d > 0 && T[p]); }
                while (at("*") || at("&") || word("const")) p++;
                return true;
            };
            function simple() {
                const line = lineAt(), typed = type();
                if (at("++") || at("--")) { const o = T[p++].k; return { t: "set", to: atom(), o: o[0], v: { t: "lit", v: 1 }, line: line }; }
                if (!py && (word("std::cout") || word("cout"))) {
                    p++;
                    const a = [];
                    while (at("<<")) { p++; a.push(plus()); }
                    return { t: "out", a: a, line: line };
                }
                if (typed && at("id") && (at("[", 1) || at("{", 1))) {
                    /* const char *active[] = { … };  ·  std::vector<std::string> active{ … }; */
                    const to = { t: "var", n: T[p++].v, line: line };
                    let size = null;
                    for (let d = 0; at("["); d++) {
                        p++;
                        if (!at("]")) { const n = expr(); if (!d) size = n; }
                        need("]");
                    }
                    if (at("=")) p++;
                    return { t: "set", to: to, v: at(";") ? { t: "list", a: [] } : expr(), size: size, line: line };
                }
                const e = expr();
                if (at("++") || at("--")) { const o = T[p++].k; return { t: "set", to: e, o: o[0], v: { t: "lit", v: 1 }, line: line }; }
                if (at("=")) {
                    p++;
                    let v = expr();
                    if (py && at(",") && !(v.t === "lit" && typeof v.v === "number")) {
                        const a = [v];
                        while (at(",")) { p++; if (!at(";")) a.push(expr()); }
                        v = { t: "list", a: a };
                    }
                    if (at(",")) throw fail("comma", line, py ? "'density' became a pair: a decimal is written with '.', not ','" : "expected '.' in the number, found ','");
                    return { t: "set", to: e, v: v, line: line };
                }
                if (T[p] && /^[-+*\/]=$/.test(T[p].k)) {
                    const o = T[p++].k, v = expr();
                    if (at(",")) throw fail("comma", line, "expected '.' in the number, found ','");
                    return { t: "set", to: e, o: o[0], v: v, line: line };
                }
                if (typed) {
                    if (e.t !== "var") throw fail("unknown", line, "declaration not understood");
                    return { t: "set", to: e, v: { t: "lit", v: 0 }, line: line };
                }
                return { t: "do", e: e, line: line };
            }
            function block() {
                if (py) {
                    need(":");
                    if (!at(";")) return [stmt()].filter(Boolean);       // for …: one thing on the same line
                    const head = before();
                    p++;
                    if (!at("{")) throw fail("syntax", head, "expected an indented block");
                }
                if (at("{")) {
                    const open = T[p++].line, a = [];
                    while (!at("}")) {
                        if (!T[p]) throw fail("syntax", open, "expected '}' at end of input");
                        const s = stmt();
                        if (s) a.push(s);
                    }
                    p++;
                    return a;
                }
                return [stmt()].filter(Boolean);
            }
            function stmt() {
                const line = lineAt();
                if (at(";")) { p++; return null; }
                if (at("{")) {
                    if (py) throw fail("syntax", line, "unexpected indent");
                    return { t: "block", a: block(), line: line };
                }
                if (at("}")) throw fail("syntax", line, "extraneous '}'");
                if (word("if") || (py && word("elif"))) {
                    p++;
                    const c = expr(), a = block();
                    let b = [];
                    if (word("else")) { p++; b = !py && word("if") ? [stmt()] : block(); }
                    else if (py && word("elif")) b = [stmt()];
                    return { t: "if", c: c, a: a, b: b, line: line };
                }
                if (word("while")) { p++; const c = expr(); return { t: "while", c: c, a: block(), line: line }; }
                if (word("break") || word("continue") || (py && word("pass"))) {
                    const v = T[p++].v;
                    need(";");
                    return { t: v, line: line };
                }
                if (word("for")) {
                    p++;
                    if (py) {
                        if (!at("id")) throw fail("syntax", line, "invalid syntax");
                        const v = T[p++].v;
                        if (at(",")) throw fail("unknown", line, "two names in a for");
                        if (!word("in")) throw fail("syntax", line, "expected 'in'");
                        p++;
                        const o = expr();
                        return { t: "each", v: v, o: o, a: block(), line: line };
                    }
                    need("(");
                    const typed = at(";") ? false : type();
                    if (at("id") && at(":", 1)) {
                        const v = T[p].v;
                        p += 2;
                        const o = expr(); need(")");
                        return { t: "each", v: v, o: o, a: block(), line: line };
                    }
                    const i = at(";") ? null : simple(); need(";");
                    const c = at(";") ? { t: "lit", v: true } : expr(); need(";");
                    const n = at(")") ? null : simple(); need(")");
                    return { t: "for", i: i, c: c, n: n, a: block(), line: line, typed: typed };
                }
                const s = simple();
                need(";");
                return s;
            }
            const prog = [];
            while (p < T.length) { const s = stmt(); if (s) prog.push(s); }
            return prog;
        }

        /* ---- a tree → what happened ---------------------------------------- */
        const truth = function (v) { return Array.isArray(v) ? v.length > 0 : !!v; };
        const round = function (v) { return typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v; };
        const show = function (v) {
            if (Array.isArray(v)) return "[" + v.map(show).join(", ") + "]";
            return v === true ? "True" : (v === false ? "False" : String(round(v)));
        };
        const MATH = { max: Math.max, min: Math.min, abs: Math.abs, fmax: Math.max, fmin: Math.min, fabs: Math.abs,
                       "std::max": Math.max, "std::min": Math.min, "std::abs": Math.abs,
                       float: Number, int: Math.trunc, round: function (v, n) { const k = Math.pow(10, n || 0); return Math.round(v * k) / k; } };

        function run(src, lang, hosts, opts) {
            const py = lang === "PYTHON", log = [], vars = Object.create(null), nudge = (opts && opts.nudge) || null;
            let steps = 0, turn = 0, turns = 0, loop = 0, nudged = false, told = "";      // loop: the line of the loop it is in
            const note = function (x) { x.turn = turn; if (log.length < MAX_LOG) log.push(x); };
            const print = function (text, line) {
                told += text;
                const rows = told.split("\n");
                told = rows.pop();
                rows.forEach(function (r) { note({ do: "print", text: r, line: line }); });
            };
            const OUT = {}, LEFT = { break: 1, continue: 1 };
            const tick = function (line) { if (++steps > MAX_STEPS) throw fail("hang", loop || line, "the loop never ends"); };
            const gone = function (n, line, call) {
                return fail("run", line, py ? "name '" + n + "' is not defined" : (call ? "implicit declaration of function '" + n + "'" : "'" + n + "' undeclared"));
            };

            /* one of a list; past its end there is nothing that is ours */
            function item(o, i, line) {
                if (!Array.isArray(o)) throw fail("unknown", line, "not a list");
                if (py && i < 0) i += o.length;
                if (!(i in o)) {
                    const x = fail("run", line, py ? "list index out of range" : "array subscript " + i + " is out of bounds");
                    x.past = { n: i, size: o.length };
                    throw x;
                }
                return o[i];
            }
            function value(e) {
                tick(e.line);
                if (e.t === "lit") return e.v;
                if (e.t === "sign") { const v = value(e.a); return e.minus ? -v : v; }
                if (e.t === "not") return !truth(value(e.a));
                if (e.t === "ptr") { const v = value(e.a); return e.star && Array.isArray(v) ? v[0] : v; }
                if (e.t === "list") return e.a.map(value);
                if (e.t === "if") return value(truth(value(e.c)) ? e.a : e.b);
                if (e.t === "fstr") return e.v.replace(/\{(\w+)(?::\.(\d+)f)?\}/g, function (_, n, d) {
                    if (!(n in vars)) throw gone(n, e.line);
                    return d ? Number(vars[n]).toFixed(+d) : show(vars[n]);
                });
                if (e.t === "var") {
                    if (e.n in vars) return vars[e.n];
                    if (/^(true|True)$/.test(e.n)) return true;
                    if (/^(false|False)$/.test(e.n)) return false;
                    if (/^(NULL|nullptr|None)$/.test(e.n)) return null;
                    if (/^(std::)?endl$/.test(e.n)) return "\n";
                    throw gone(e.n, e.line);
                }
                if (e.t === "idx") {
                    return item(value(e.o), value(e.i), e.line);
                }
                if (e.t === "bin") {
                    if (e.o === "&&" || e.o === "and") return value(e.a) && value(e.b);
                    if (e.o === "||" || e.o === "or") return value(e.a) || value(e.b);
                    const a = value(e.a), b = value(e.b);
                    if (Array.isArray(a) !== Array.isArray(b)) throw fail("unknown", e.line, "a list and something else");
                    switch (e.o) {
                        case "+": return Array.isArray(a) ? a.concat(b) : a + b;
                        case "-": return a - b;
                        case "*": return a * b;
                        case "/": if (b === 0) throw fail("run", e.line, "division by zero"); return a / b;
                        case "%": return a % b;
                        case "<": return round(a) < round(b);
                        case ">": return round(a) > round(b);
                        case "<=": return round(a) <= round(b);
                        case ">=": return round(a) >= round(b);
                        case "==": return round(a) === round(b);
                        default: return round(a) !== round(b);
                    }
                }
                if (e.t === "call") return call(e);
                throw fail("run", e.line, "'" + (e.n || "?") + "' does not exist");
            }
            function call(e) {
                const f = e.f;
                const name = f.t === "var" ? f.n : (f.t === "mem" && f.o.t === "var" && !(f.o.n in vars) ? f.o.n + "_" + f.n : "");
                if (hosts[name]) {
                    const args = e.a.map(value);
                    note({ do: "call", name: name, args: args.map(round), of: e.a[0] && e.a[0].t === "var" ? e.a[0].n : null, line: e.line });
                    return hosts[name].apply(null, args);
                }
                if (f.t === "var") {
                    const a = e.a.map(value);
                    if (py && name === "print") { print(a.map(show).join(" ") + "\n", e.line); return 0; }
                    if (!py && name === "puts") { print(String(a[0]) + "\n", e.line); return 0; }
                    if (!py && (name === "printf" || name === "std::printf")) {
                        let n = 0;
                        print(String(a[0]).replace(/%(?:\.(\d+))?l?([dfgsiu%])/g, function (_, d, k) {
                            if (k === "%") return "%";
                            const v = a[++n];
                            return k === "f" ? Number(v).toFixed(d == null ? 6 : +d) : (k === "s" ? String(v) : show(k === "g" ? v : Math.trunc(v)));
                        }), e.line);
                        return 0;
                    }
                    if (MATH[name]) return MATH[name].apply(null, a);
                    if (py && name === "len" && Array.isArray(a[0])) return a[0].length;
                    if (!py && name === "sizeof") return Array.isArray(a[0]) ? a[0].length * 8 : 8;
                    if (py && name === "range") {
                        const lo = a.length > 1 ? a[0] : 0, hi = a.length > 1 ? a[1] : a[0], by = a[2] || 1, r = [];
                        for (let i = lo; by > 0 ? i < hi : i > hi; i += by) { tick(e.line); r.push(i); }
                        return r;
                    }
                    throw gone(name, e.line, true);
                }
                if (f.t === "mem") {
                    const o = f.o.t === "var" && !(f.o.n in vars) ? null : value(f.o);
                    if (Array.isArray(o)) {
                        const a = e.a.map(value);
                        if (f.n === "size" || f.n === "__len__") return o.length;
                        if (/^(append|push_back|emplace_back)$/.test(f.n)) { o.push(a[0]); return 0; }
                        if (f.n === "extend" && Array.isArray(a[0])) { a[0].forEach(function (x) { o.push(x); }); return 0; }
                        if (f.n === "pop" && o.length) return a.length ? o.splice(a[0], 1)[0] : o.pop();
                        if (f.n === "at") return item(o, a[0], e.line);
                        throw fail("unknown", e.line, "'" + f.n + "' of a list");      // a real one, for all we know
                    }
                    if (!o) throw gone(f.o.n + "." + f.n, e.line, true);
                }
                throw fail("run", e.line, "'" + (f.n || "?") + "' does not exist");
            }
            function set(s) {
                let v = value(s.v);
                if (s.o) {
                    const was = value(s.to);
                    if (Array.isArray(was) !== Array.isArray(v)) throw fail("unknown", s.line, "a list and something else");
                    v = Array.isArray(was) ? was.concat(v) : s.o === "+" ? was + v : (s.o === "-" ? was - v : (s.o === "*" ? was * v : was / v));
                }
                v = round(v);
                if (s.size && Array.isArray(v)) { const n = value(s.size); while (v.length < n && v.length < 64) v.push(null); }     // active[3] = { "one" }
                if (s.to.t === "idx") { const o = value(s.to.o); o[value(s.to.i)] = v; return; }
                if (s.to.t !== "var") throw fail("unknown", s.line, "cannot assign to that");
                /* the same file on slightly different air: does the answer follow it? */
                if (nudge && !nudged && s.to.n === nudge.name && typeof v === "number") { nudged = true; v = round(v + nudge.by); }
                vars[s.to.n] = v;
                if (typeof v === "number") note({ do: "set", name: s.to.n, v: v, line: s.line });
            }
            function body(a) {                                    // one turn of a loop; false: break
                const outer = turn;
                turn = ++turns;
                try { exec(a); } catch (x) {
                    if (x === LEFT.break) return false;
                    if (x !== LEFT.continue) throw x;
                } finally { turn = outer; }
                return true;
            }
            LEFT.break = OUT; LEFT.continue = {};
            function exec(a) {
                a.forEach(function (s) {
                    tick(s.line);
                    if (/^(while|for|each)$/.test(s.t)) loop = s.line;
                    if (s.t === "set") set(s);
                    else if (s.t === "do") value(s.e);
                    else if (s.t === "out") print(s.a.map(value).map(function (v) { return typeof v === "string" ? v : show(v); }).join(""), s.line);
                    else if (s.t === "block") exec(s.a);
                    else if (s.t === "if") exec(truth(value(s.c)) ? s.a : s.b);
                    else if (s.t === "while") { while (truth(value(s.c))) { tick(s.line); if (!body(s.a)) break; } }
                    else if (s.t === "each") {
                        const o = value(s.o);
                        if (!Array.isArray(o)) throw fail("run", s.line, py ? "'" + typeof o + "' object is not iterable" : "range-based 'for' needs a list");
                        for (let i = 0; i < o.length; i++) { vars[s.v] = o[i]; if (!body(s.a)) break; }
                    } else if (s.t === "for") {
                        if (s.i) exec([s.i]);
                        while (value(s.c)) { tick(s.line); if (!body(s.a)) break; if (s.n) exec([s.n]); }
                    } else if (s.t === "break") throw LEFT.break;
                    else if (s.t === "continue") throw LEFT.continue;
                });
            }

            try { exec(parse(String(src || ""), py)); }
            catch (x) {
                if (x === LEFT.break || x === LEFT.continue) return { log: log, vars: vars, err: { type: "syntax", line: 1, msg: "'break' outside loop" } };
                if (!x || !x.roomErr) return { log: log, vars: vars, err: { type: "unknown", line: 1, msg: "not understood" } };
                return { log: log, vars: vars, err: { type: x.type, line: x.line, msg: x.msg, past: x.past || null } };
            }
            if (told) note({ do: "print", text: told, line: 0 });
            return { log: log, vars: vars, err: null };
        }

        return { run: run };
    })();

    /* ============================================================
       THE FANS  —  /opt/room/fog.*
       ------------------------------------------------------------
       The first region whose repair is judged by what it does. The file
       is run on the air of the hall; it is right when it hands the room
       0.02, and a second run on slightly different air shows whether it
       takes something out of what is there or only writes a number down.
       Any spelling that does this is a repair: a loop, a while, one line.

         Vent.read(code, lang) → { ok, mode, track, good, lines, diag }
           mode   what the hall does with it (VoidScene, beat "vent"):
                    clear  the fans turn over, once per step of the code
                    worse  each of them blows harder: the smoke thickens
                    idle   they turn and nothing changes
                    part   some of them clear the air, the rest win
                    trip   they race until the breaker goes
                    none   it does not build, so nothing in the hall moves
           track  0 … 1, how much of the smoke is gone after each step
           lines  what the program printed, for the log
           diag   null, or the error in the shape of the build pane
       ============================================================ */
    const Vent = (function () {
        const START = 0.11, PASS = 0.03, FILTERS = 3, FLOOR = 0.005, TOP = 0.14, GOAL = 0.02;
        const near = function (a, b, by) { return Math.abs(a - b) < (by || 6e-4); };
        const num = function (v) { const r = Math.round(v * 1000) / 1000; return near(r * 100, Math.round(r * 100), 1e-6) ? r.toFixed(2) : String(r); };
        const signed = function (v) { return (v < 0 ? "-" : "+") + num(Math.abs(v)); };
        const HOSTS = {
            PYTHON: { set: "room_set_fog", own: "room.set_fog" }, "C++": { set: "room_set_fog", own: "room.set_fog" }, C: { set: "room_set_fog", own: "room_set_fog" }
        };

        /* the numbers of the exhaust. Another turn of the loop has its own
           (05i-cycle42.js hands them to read() as `rule`) */
        const RULE = { start: START, pass: PASS, n: FILTERS };
        const COUNT = { 3: "three", 4: "four" };

        function play(code, lang, nudge, n) {
            const all = [];
            for (let i = 1; i <= n; i++) all.push(i);
            const hosts = { filters_online: function () { return lang === "C" ? n : all.slice(); }, room_set_fog: function () { return 0; } };
            return RoomCode.run(code, lang, hosts, nudge ? { nudge: nudge } : null);
        }
        /* the air after every step of the program, and how it was said */
        function story(r, n) {
            let call = null;
            r.log.forEach(function (x) { if (x.do === "call" && x.name === "room_set_fog") call = x; });
            const name = (call && call.of) || "density";
            const air = [], lines = [];
            let filter = 0, last = 0;
            r.log.forEach(function (x) {
                if (x.do === "print") { lines.push(x.text); return; }
                if (x.do !== "set" || x.name !== name) return;
                if (!air.length) { air.push(x); return; }
                const was = air[air.length - 1].v;
                if (x.turn && x.turn === last) { air[air.length - 1] = x; }        // two lines of one turn: one step
                else air.push(x);
                last = x.turn;
                if (x.turn) lines.push("filter " + (++filter) + ": " + signed(x.v - was));
                else lines.push("filters 1-" + n + ": " + signed(x.v - was) + " at once");
            });
            /* room.set_fog(density - 0.09): the last step is in the call itself */
            if (call && !call.of && typeof call.args[0] === "number" && air.length) {
                lines.push("filters 1-" + n + ": " + signed(call.args[0] - air[air.length - 1].v) + " at once");
                air.push({ v: call.args[0], line: call.line, turn: 0 });
            }
            return { name: name, call: call, air: air, lines: lines };
        }

        /* the words this interpreter does not know: the old rule reads the text */
        function byText(code, lang) {
            const src = String(code || "").replace(/\/\*[\s\S]*?\*\//g, " ").replace(lang === "PYTHON" ? /#[^\n]*/g : /\/\/[^\n]*/g, "");
            return /density\s*(?:-=|=\s*density\s*-)\s*0\.03/.test(src) && !/density\s*(?:\+=|=\s*density\s*\+)\s*0\.03/.test(src);
        }

        function read(code, lang, rule) {
            const own42 = !!rule, START = (rule || RULE).start, PASS = (rule || RULE).pass, FILTERS = (rule || RULE).n;      // this file's own numbers from here on
            const rows = String(code || "").split("\n"), fn = lang === "PYTHON" ? "<module>" : "main", own = (HOSTS[lang] || HOSTS.C).own;
            const wrong = function (mode, line, severity, flag, msg, plain, lines, more) {
                const text = rows[line - 1] || "";
                return Object.assign({ ok: false, mode: mode, track: [0], good: 0, lines: lines || [] }, more || {}, {
                    diag: { line: line, col: (/\S/.exec(text) || { index: 0 }).index + 1, text: text, severity: severity, flag: flag, msg: msg,
                            fn: fn, plain: plain, run: lines && lines.length ? lines : undefined }
                });
            };
            const r = play(code, lang, null, FILTERS);
            if (r.err && r.err.type === "unknown") {
                if (!own42 && byText(code, lang)) return { ok: true, mode: "clear", track: [0, 1 / 3, 2 / 3, 1], good: 3, lines: ["filter 1: -0.03", "filter 2: -0.03", "filter 3: -0.03"], diag: null };
                return wrong("none", r.err.line, "error", null, r.err.msg, "syntax");
            }
            if (r.err && r.err.type === "comma") return wrong("none", r.err.line, "error", "-Werror=room-literal", r.err.msg, "comma");
            if (r.err && r.err.type === "syntax") return wrong("none", r.err.line, "error", null, r.err.msg, "syntax");
            if (r.err && r.err.type === "run") return wrong("none", r.err.line, "error", null, r.err.msg, "name");

            const s = story(r, FILTERS), air = s.air, first = air[0], end = air[air.length - 1];
            if (r.err) {                                                        // a loop with no end
                return wrong("trip", r.err.line, "warning", "-Wroom-loop", "the loop never ends", "hang",
                    s.lines.slice(0, 3).concat(["filter " + (FILTERS + 1) + ": ...", "vent: fans at 340% and climbing", "breaker K3: open"]));
            }
            const spot = end ? end.line : 1;
            if (!s.call) return wrong("idle", spot, "warning", "-Wroom-filter", "'" + own + "' is never called; the hall keeps the air it has", "call",
                                      s.lines.concat(["fog: nothing was handed to the hall"]));
            if (!first) return wrong("idle", s.call.line, "warning", "-Wroom-filter", "nothing here is measured from the air of the hall", "const",
                                     s.lines.concat(["fog: " + COUNT[FILTERS] + " filters ran and removed nothing"]));
            if (!near(first.v, START)) return wrong("idle", first.line, "warning", "-Wroom-filter",
                "'" + s.name + "' starts at " + num(first.v) + "; the sensor in the hall reads " + num(START), "start", s.lines.concat(["fog: refused, that is not the air in here"]));

            const again = story(play(code, lang, { name: s.name, by: 0.01 }, FILTERS), FILTERS), other = again.air[again.air.length - 1];
            if (air.length > 1 && other && near(other.v, end.v, 1e-5)) {
                return wrong("idle", spot, "warning", "-Wroom-filter", end.turn ? "'" + s.name + "' is assigned a constant inside the filter loop; nothing is filtered"
                                                                                : "'" + s.name + "' is assigned a constant; nothing is filtered", "const",
                    (end.turn ? ["filter 1: set " + num(end.v), "filter 2: set " + num(end.v), "filter 3: set " + num(end.v)] : ["fog: set " + num(end.v)])
                        .concat(["fog: " + COUNT[FILTERS] + " filters ran and removed nothing"]));
            }
            const gone = START - end.v;
            if (near(gone, 0)) return wrong("idle", spot, "warning", "-Wroom-filter", "nothing is taken out of '" + s.name + "'", "const",
                                            s.lines.concat(["fog: density " + num(end.v) + ", as it was"]));
            const out = "fog: density " + num(end.v) + " out of range [" + FLOOR.toFixed(3) + ", " + TOP.toFixed(3) + "]";
            if (gone < 0) return wrong("worse", spot, "warning", "-Wroom-filter", "filter adds to '" + s.name + "'; a filter removes", "filter",
                s.lines.slice(0, 6).concat(end.v > TOP ? [out, lang === "PYTHON" ? "room.set_fog: ValueError: density out of range" : "./fog: " + own + ": Invalid argument"]
                                                       : ["fog: density " + num(end.v) + ", thicker than before"]));
            if (end.v < GOAL && !near(end.v, GOAL)) return wrong("trip", spot, "warning", "-Wroom-filter",
                "the filters take out more than there is in the air", "over",
                s.lines.slice(0, 6).concat([end.v < FLOOR ? out : "fog: density " + num(end.v) + ", the data sheet allows " + num(GOAL), "breaker K3: open"]));
            if (!near(end.v, GOAL)) {
                const n = gone / PASS, whole = near(n, Math.round(n), 0.02);
                return wrong("part", spot, "warning", "-Wroom-filter",
                    whole ? "only " + Math.round(n) + " of " + FILTERS + " filters did its work"
                          : own42 ? "the filters took out " + num(gone) + "; the hall needs a different sum" : "the filters took out " + num(gone) + "; by the data sheet it is " + FILTERS + " x " + PASS.toFixed(3), "part",
                    s.lines.slice(0, 6).concat(["fog: density " + num(end.v) + ", the walls are still gone"]), { good: Math.max(1, Math.min(2, Math.floor(n + 0.02))) });
            }
            /* right. The steps are his: as many as he wrote */
            const track = air.map(function (x) { return Math.max(0, Math.min(1, (START - x.v) / (START - GOAL))); });
            return { ok: true, mode: "clear", track: track, good: FILTERS, lines: s.lines, diag: null };
        }
        /* What the fans do to the hall between the lamp and his repair.
             easy    nothing: they stand still, there is only the fog of the
             medium  coolant, and his code starts them up
             hard    backwards, all at once and without a warning: soot under
                     the ceiling, coming down on him
           Only Bare Core has the trouble with the air, so that nobody who comes
           to it from the other two expects it. (`low`, cold vapour off the
           floor, is what medium had; the scene still knows how to draw it.)
           0 clean, 1 the hall is full.
             start  what is in the air when the fans have come up
             top    where it stops
             sec    from start to top
             worse  what a repair with the sign still wrong adds at once
             faint  at the top he passes out, and comes to at the desk with the
                    smoke back at `start` and `more` seconds longer (up to `most`)
             heart  from this much smoke on, his pulse is heard */
        const AIR = {
            easy:   { start: 0,    top: 0,    sec: 90,  worse: 0,    heart: 2, still: true },
            medium: { start: 0,    top: 0,    sec: 90,  worse: 0,    heart: 2, still: true },
            hard:   { start: 0.10, top: 1.00, sec: 120, worse: 0.06, heart: 0.12, faint: true, more: 30, most: 240 },
            cycle42: { start: 0.10, top: 1.00, sec: 150, worse: 0.06, heart: 0.12, faint: true, more: 30, most: 270 }      // four filters: a little more time
        };
        const CLEARS = 150;                       // s: the hall airs out by itself with the fans off
        /* the smoke after dt seconds; vent as VoidOS says it: off, back, pull */
        function drift(smoke, vent, diff, faints, dt) {
            const a = AIR[diff] || AIR.easy;
            if (a.still) return 0;
            if (vent !== "back") return Math.max(0, smoke - dt / (vent === "pull" ? 6 : CLEARS));
            const sec = a.faint ? Math.min(a.most, a.sec + a.more * (faints || 0)) : a.sec;
            return Math.max(smoke, Math.min(a.top, smoke + (a.top - a.start) / sec * dt));
        }
        /* what a wrong repair does to it at once */
        function worsen(smoke, diff) { return Math.max(smoke, Math.min(0.94, smoke + (AIR[diff] || AIR.easy).worse)); }

        return { read: read, drift: drift, worsen: worsen, AIR: AIR };
    })();

    /* ============================================================
       THE PYLONS  —  /opt/room/anchors.*
       ------------------------------------------------------------
       The hall hangs on three of them, and the file hands them over by
       name. It is run, and what counts is who was bound: any spelling
       that reaches all three is a repair, in whatever order he likes.

         Anchors.read(code, lang, need) → { ok, mode, steps, bound, lines, diag }
           need   the names of pylons 1, 2, 3
           mode   what the hall does with it (VoidScene, beat "anchors"):
                    clear  the rings catch one after another, in his order
                    part   some of them do; the rest stay dark, and the
                           floor goes down under them
                    lost   a name the hall never had: it looks for such a
                           pylon, finds none, and the rings go out
                    trip   the loop went past the end of the list and
                           pulled at whatever lay there: the rings tear off
                    idle   nobody was bound: what held is let go
                    none   it does not build, so nothing in the hall moves
           steps  0 … 2, the pylons in the order they were bound;
                  -1 is the name that is nobody's
           bound  who holds afterwards, or null: as it was
           lines, diag   as in Vent.read
       ============================================================ */
    const Anchors = (function () {
        const OWN = { PYTHON: "core.bind", "C++": "core.bind", C: "core_bind" };

        /* the code without its comments, every line where it was */
        function bare(code, lang) {
            const blank = function (m) { return m.replace(/[^\n]/g, " "); };
            return String(code || "").replace(/\/\*[\s\S]*?\*\//g, blank).replace(lang === "PYTHON" ? /#[^\n]*/g : /\/\/[^\n]*/g, blank);
        }
        const quoted = function (s) { return (s.match(/"[^"\n]*"|'[^'\n]*'/g) || []).map(function (q) { return q.slice(1, -1); }); };

        /* a construct the interpreter was never taught: the list is read off the page */
        function byText(src, lang) {
            const m = /\bactive\b\s*(?:\[[^\]\n]*\])?\s*=?\s*[\[{(]([^\]})]*)[\]})]/.exec(src);
            if (!m || src.indexOf(OWN[lang] || OWN.C) < 0) return null;
            const names = quoted(m[1]), c = /\bcount\s*=\s*(\d+)\s*;/.exec(src), n = c ? +c[1] : names.length;
            return { names: names.slice(0, n), list: names, count: c ? n : null, past: n > names.length ? { n: names.length, size: names.length } : null, line: 0 };
        }

        function read(code, lang, need) {
            const own = OWN[lang] || OWN.C, fn = lang === "PYTHON" ? "<module>" : "main", src = bare(code, lang);
            const rows = String(code || "").split("\n"), clean = src.split("\n");
            /* where a thing stands in the file: { line, col, text } */
            const spot = function (re, line) {
                let i = -1;
                if (re) for (let k = 0; k < clean.length && i < 0; k++) if (re.test(clean[k])) i = k;
                const hit = i >= 0 ? re.exec(clean[i]) : null;
                if (i < 0) i = Math.max(0, (line || 1) - 1);
                const text = rows[i] || "";
                return { line: i + 1, col: (hit ? hit.index : (/\S/.exec(text) || { index: 0 }).index) + 1, text: text };
            };
            const wrong = function (mode, at, severity, flag, msg, plain, lines, more) {
                const notes = more && more.notes;
                if (more) delete more.notes;
                return Object.assign({ ok: false, mode: mode, steps: [], bound: null, lines: lines || [] }, more || {}, {
                    diag: Object.assign({ severity: severity, flag: flag, msg: msg, fn: fn, plain: plain, run: lines && lines.length ? lines : undefined },
                                        at, notes ? { notes: notes } : {})
                });
            };

            const r = RoomCode.run(code, lang, { core_bind: function () { return 0; } }, null), err = r.err;
            let got;
            if (err && err.type === "unknown") {
                got = byText(src, lang);
                if (!got) return wrong("none", spot(null, err.line), "error", null, err.msg, "syntax");
            } else {
                if (err && (err.type === "syntax" || err.type === "comma")) return wrong("none", spot(null, err.line), "error", null, err.msg, "syntax");
                if (err && err.type === "run" && !err.past) return wrong("none", spot(null, err.line), "error", null, err.msg, "name");
                const calls = r.log.filter(function (x) { return x.do === "call"; });
                const lists = Object.keys(r.vars).filter(function (k) { return Array.isArray(r.vars[k]); });
                const all = calls.map(function (c) { return c.args[0]; });
                got = { names: all, called: calls.length, last: calls.length ? calls[calls.length - 1].line : 0,
                        list: (r.vars.active && Array.isArray(r.vars.active) ? r.vars.active : r.vars[lists[0]]) || [],
                        name: Array.isArray(r.vars.active) ? "active" : lists[0], count: typeof r.vars.count === "number" ? r.vars.count : null,
                        past: err && err.past, hang: err && err.type === "hang", line: err ? err.line : 0,
                        said: r.log.filter(function (x) { return x.do === "print"; }).map(function (x) { return x.text; }) };
            }
            const listName = got.name || "active", names = got.names;
            const tidy = function (v) { return typeof v === "string" ? v.trim() : v; };
            const who = function (v) { return need.indexOf(tidy(v)); };
            const show = function (v) { return Array.isArray(v) ? "[" + v.map(show).join(", ") + "]" : (v == null ? "(null)" : String(v)); };
            const lines = (got.said || []).slice(0, 6), steps = [];
            let nobody;                                                          // the first name that is no one's
            for (let i = 0; i < names.length && nobody === undefined; i++) {
                const k = who(names[i]);
                if (lines.length < 24) lines.push("core: bind " + show(names[i]) + (k < 0 ? "  ENOENT" : (steps.indexOf(k) >= 0 ? "  already held" : "  ok")));
                if (k < 0) { nobody = names[i]; if (nobody === undefined) nobody = null; }
                else if (steps.indexOf(k) < 0) steps.push(k);
            }
            const percent = function () { return "core: coherence " + Math.round(steps.length / need.length * 100) + "%"; };
            const bound = need.map(function (_, i) { return steps.indexOf(i) >= 0 ? 1 : 0; }), none = need.map(function () { return 0; });
            const nameAt = function (v) {
                const w = typeof v === "string" && v ? new RegExp("[\"']\\s*" + v.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[\"']") : null;
                return spot(w && clean.some(function (l) { return w.test(l); }) ? w : null, got.last);
            };
            const listAt = new RegExp("\\b" + listName + "\\b"), countAt = /\bcount\s*=/;

            if (nobody !== undefined) {
                const whole = Array.isArray(nobody);
                return wrong("lost", nameAt(nobody), "warning", "-Wroom-coherence",
                    whole ? "'" + own + "' takes one anchor at a time, not a list" : "'" + show(nobody) + "' is not an anchor this volume ever had",
                    whole ? "moorList" : "moorLost", lines.concat(["core: no such anchor, all rings released", "core: coherence 0%"]),
                    { steps: steps.concat([-1]), bound: none });
            }
            if (got.hang) return wrong("trip", spot(null, got.line), "warning", "-Wroom-loop", "the loop never ends", "moorHang",
                lines.slice(0, 4).concat(["core: bind ...", "core: ring drive at 340% and climbing", "core: all rings released"]), { steps: steps, bound: none });
            if (got.past) {
                const size = got.past.size, notes = [];
                const said = Object.assign(spot(listAt), { msg: "while referencing '" + listName + "'" });
                notes.push(said);
                if (got.count != null) notes.push(Object.assign(spot(countAt), { msg: "'count' is " + got.count + ", '" + listName + "' holds " + size + (size === 1 ? " element" : " elements") }));
                return wrong("trip", spot(new RegExp(own.replace(".", "\\.") + "\\s*\\("), got.line), lang === "PYTHON" ? "error" : "warning", "-Warray-bounds",
                    lang === "PYTHON" ? "list index out of range" : "array subscript " + got.past.n + " is above array bounds of '" + listName + "'", "bounds",
                    lines.concat(lang === "PYTHON" ? ["core: script died holding the rings"] : ["core: bind 0x7ffd51e0  ENOENT", "Segmentation fault"], ["core: all rings released"]),
                    { steps: steps, bound: none, notes: notes });
            }
            if (!steps.length) {
                return wrong("idle", spot(got.list.length && got.count != null ? countAt : listAt, 1), "warning", "-Wroom-coherence",
                    got.list.length ? "'" + own + "' is never reached; nobody is bound" : need.length + " of " + need.length + " anchors never reach '" + own + "'",
                    got.list.length ? "moorCall" : "moorPart", lines.concat(["core: coherence 0%"]), { bound: none });
            }
            if (steps.length < need.length) {
                const left = need.length - steps.length, tail = "core: coherence " + Math.round(steps.length / need.length * 100) + "%, " + left + " of " + need.length + " anchors never bound";
                const early = got.list.length > names.length && got.list.some(function (v) { const k = who(v); return k >= 0 && steps.indexOf(k) < 0; });
                if (early) return wrong("part", spot(got.count != null ? countAt : null, got.last), "warning", "-Wroom-bound",
                    got.count != null ? "'count' is " + got.count + " but '" + listName + "' holds " + got.list.length + " elements; the loop stops early"
                                      : "only " + names.length + " of the " + got.list.length + " names in '" + listName + "' reached '" + own + "'",
                    "bound", lines.concat([tail]), { steps: steps, bound: bound });
                return wrong("part", spot(listAt, got.last), "warning", "-Wroom-coherence", left + " of " + need.length + " anchors never reach '" + own + "'", "moorPart",
                    lines.concat([tail]), { steps: steps, bound: bound });
            }
            return { ok: true, mode: "clear", steps: steps, bound: bound, lines: lines, diag: null };
        }

        /* What the hall does from the moment the pylons wake until they hold.
             easy    nothing but wait: a ring that is out breathes softly
             medium  the floor swims under him
             hard    the whole hall heels over, a little more all the time
           It is the hall that moves. His eyes, his feet and the mouse are not
           touched by any of it (VoidScene, stepFloor and hallView).
             from, sec   hard: how far over it is at the start, and how long
                         until it lies on its limit (nothing happens there)
             more        what a repair that is not one adds at once */
        const HALL = {
            easy:   { soft: true },
            medium: { swim: 1 },
            hard:   { from: 0.22, sec: 240, more: 0.14 },
            cycle42: { from: 0.22, sec: 240, more: 0.14 }
        };
        function heel(lean, diff, dt) {
            const a = HALL[diff] || HALL.easy;
            return a.sec ? Math.min(1, Math.max(a.from, lean || 0) + (1 - a.from) / a.sec * dt) : 0;
        }
        function heave(lean, diff) { const a = HALL[diff] || HALL.easy; return a.more ? Math.min(1, Math.max(a.from, lean || 0) + a.more) : 0; }

        return { read: read, heel: heel, heave: heave, HALL: HALL };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = { RoomCode: RoomCode, Vent: Vent, Anchors: Anchors };
