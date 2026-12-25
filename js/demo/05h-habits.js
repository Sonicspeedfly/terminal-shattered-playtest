/* ============================================================
   TERMINAL: SHATTERED — habits brought from a real shell
   ------------------------------------------------------------
   VoidOS (05-void-os.js) has some twenty commands of its own. Whoever
   comes from Linux types what his hands know: `bash recover.sh`,
   `./recover.sh`, `sudo systemctl start lamp1`, `cat a.log | grep door`.
   All of that is right, so it has to work, and nothing of it may cost a
   point of the fault index.

   read(line, disk) turns a typed line into steps for the shell:
     { glue, cmd, args, name, pipe, say, real }
       glue   what stands before it: "" ";" "&&" "||"
       cmd    a command of VoidOS, with its args
       name   the word he typed, for the front of an error
       pipe   filters for the output: [{ cmd, args }]
       say    nothing to do, only a note to print (NUDGE in 05-void-os.js)
       bare   a file was named with no command before it: ./recover.sh
       pad    he asked for a text editor, not for a repair
       more   the next file he named after `cat`
       script an unknown word, but with a script behind it
       real   a real program that is not on this disk: said so, for free
     disk = { kind(path): "" | "dir" | "file" | "script" | "region",
              has(command), service(name) }

   plain(step) is the same step as the shell's own command: the lesson
   strip learns from it (05b-assist.js, note).

   Needs neither the page nor VoidOS: it is checked in node.
   ============================================================ */

    const Habits = (function () {
        function set(s) { return s.split(" ").reduce(function (o, w) { o[w] = true; return o; }, Object.create(null)); }

        /* starts a script */
        const RUN = set("run sh bash dash ash zsh ksh fish source . start");
        /* stands before a command and changes nothing here */
        const WRAP = set("sudo doas time nohup nice exec env command builtin busybox stdbuf");
        /* compilers and interpreters: they are handed a file as well */
        const BUILD = set("python python2 python3 pypy py node perl ruby php lua gcc cc g++ c++ clang clang++ tcc make cmake");
        /* another name for a command of this shell */
        const SAME = (function () {
            const o = Object.create(null), t = {
                cat: "less more bat batcat view type open xdg-open read nl", ls: "dir vdir ll la l lsd exa eza",
                edit: "nano vi vim nvim emacs micro pico ed code gedit kate notepad sudoedit", svc: "systemctl service rc-service",
                ps: "top htop btop atop pgrep", grep: "egrep fgrep rg ag", find: "locate whereis", dmesg: "journalctl", whoami: "id",
                echo: "printf", set: "sysctl", fsck: "e2fsck chkdsk", stat: "file", clear: "cls reset", exit: "quit logout bye", help: "tldr apropos"
            };
            Object.keys(t).forEach(function (k) { t[k].split(" ").forEach(function (w) { o[w] = k; }); });
            return o;
        })();
        const EDITORS = set("nano vi vim nvim emacs micro pico ed code gedit kate notepad sudoedit");
        /* real programs this disk has no copy of */
        const REAL = set("apt apt-get aptitude dpkg yum dnf rpm pacman yay zypper brew snap flatpak pip pip3 npm npx yarn cargo go java javac git svn " +
            "curl wget ssh sshd scp sftp ftp rsync ping traceroute ip ifconfig iwconfig netstat ss nslookup dig host telnet nc ncat nmap nmcli iptables ufw " +
            "mount umount lsblk blkid fdisk parted gparted mkfs mkswap swapon swapoff dd mkdir rmdir touch cp mv ln chown chgrp umask install truncate shred mktemp " +
            "passwd su useradd adduser usermod userdel groupadd groups users who w last login finger kill killall pkill jobs fg bg disown wait sleep watch " +
            "reboot shutdown poweroff halt init telinit suspend date cal uptime free vmstat iostat iotop lscpu lspci lsusb lsmod modprobe insmod rmmod " +
            "strace ltrace lsof gdb valgrind ld ldd objdump nm strip test expr bc dc seq yes awk gawk sed cut tr sort uniq wc tee xargs diff cmp comm paste patch rev column fold " +
            "tar gzip gunzip zcat zip unzip bzip2 xz 7z which alias unalias export unset printenv locale stty tput tty tmux screen byobu crontab at batch " +
            "hostname hostnamectl timedatectl localectl loginctl eval trap ulimit readlink realpath basename dirname hexdump xxd od strings md5sum sha1sum sha256sum base64 openssl gpg " +
            "neofetch fastfetch screenfetch cowsay sl fortune figlet cmatrix docker podman kubectl vagrant tune2fs badblocks smartctl debugfs resize2fs udevadm setfont loadkeys chroot chsh " +
            "bind pushd popd dirs shift return break continue declare typeset local let shopt compgen complete hash info apachectl nginx mysql psql sqlite3 redis-cli " +
            "ranger mc nnn vimtutor fzf fd jq tig copy del erase move ren md rd cmd powershell pwsh ipconfig tasklist taskkill ver regedit explorer");

        /* ---------- the line, cut into words ------------------------- */
        /* [word | { op }]. A quote without its pair is a letter like any other */
        function cut(line) {
            const out = [];
            let word = null;
            const push = function () { if (word !== null) out.push(word); word = null; };
            for (let i = 0; i < line.length; i++) {
                const c = line[i], two = line.substr(i, 2);
                if (c === '"' || c === "'") {
                    const end = line.indexOf(c, i + 1);
                    if (end > 0) { word = (word || "") + line.slice(i + 1, end); i = end; continue; }
                }
                if (c === "\\" && line[i + 1]) { word = (word || "") + line[++i]; continue; }
                if (/\s/.test(c)) { push(); continue; }
                if (two === "&&" || two === "||") { push(); out.push({ op: two }); i++; continue; }
                if (c === "#" && word === null) break;                       // the rest is a comment
                const to = /^(?:\d|&)?>>?(?:&\d)?/.exec(word === null || /^>/.test(c) ? line.slice(i) : "");
                if (to) {                                                    // 2>/dev/null, > file
                    push();
                    i += to[0].length - 1;
                    out.push({ op: ">", err: /^2|&\d$/.test(to[0]), done: /&\d$/.test(to[0]) });
                    continue;
                }
                if (c === "<" || c === "&") { push(); continue; }            // `cat < file`, `run x &`
                if (c === ";" || c === "|") { push(); out.push({ op: c }); continue; }
                word = (word || "") + c;
            }
            push();
            return out;
        }

        function isFlag(a) { return /^-./.test(a); }
        function noFlags(args) { return args.filter(function (a) { return !isFlag(a) && a !== "-"; }); }

        /* ---------- one command, in the shell's own words ------------ */
        function turn(words, disk, deep) {
            let w = words.slice();
            while (w.length && (WRAP[w[0].toLowerCase()] || /^[A-Za-z_]\w*=/.test(w[0]))) {
                const was = w.shift().toLowerCase();
                while (w.length && isFlag(w[0])) {                           // sudo -u root, nice -n 5
                    const f = w.shift();
                    if ((/^(sudo|doas)$/.test(was) && /^-[ug]$/.test(f)) || (was === "nice" && f === "-n")) w.shift();
                }
            }
            if (!w.length) return [{ cmd: "", args: [] }];
            const typed = w[0], name = typed.toLowerCase(), args = w.slice(1);
            const one = function (cmd, a, more) { return [Object.assign({ cmd: cmd, args: a, name: typed }, more || {})]; };

            if (args[0] === "--help" && !RUN[name]) return one("man", [SAME[name] || name]);

            /* bash recover.sh, sh ./recover.sh, source recover.sh, bash -c "…" */
            if (/^(start|stop|restart)$/.test(name) && disk.service(args[0])) return one("svc", [name, args[0]]);
            if (RUN[name]) {
                const c = args.indexOf("-c");
                if (c >= 0 && args[c + 1] && deep < 3) return read(args[c + 1], disk, deep + 1);
                const files = noFlags(args);
                if (!files.length) return name === "run" ? one("run", []) : one("", [], { say: "shell" });
                return one("run", files);
            }
            /* one file at a time: two at once would be two stories at once */
            if (disk.has(name) || SAME[name] === "cat") {
                const cmd = SAME[name] || name, a = own(cmd, args, disk);
                return cmd === "cat" && a.length > 1 ? one(cmd, a.slice(0, 1), { more: a[1] }) : one(cmd, a);
            }
            if (EDITORS[name]) return one("edit", noFlags(args).slice(0, 1), { pad: true });
            if (SAME[name]) return one(SAME[name], own(SAME[name], name === "ll" || name === "la" ? ["-a"].concat(args) : args, disk));
            if (/^fsck\./.test(name)) return one("fsck", args);

            /* ./recover.sh, ~/recover.sh, /home/operator/recover.sh, and the bare name */
            if (/^(~|\.{1,2})?\/|^~$|^\.\.$/.test(typed) || disk.kind(typed) || /\.(sh|py|cpp|c|cfg|txt|log|conf)$/.test(name)) return one("run", [typed], { bare: true });

            const file = noFlags(args).filter(function (a) { return /^(script|region)$/.test(disk.kind(a)); })[0];
            /* python3 fog.py, gcc fog.c -o fog, chmod +x recover.sh */
            if (name === "chmod") return noFlags(args).some(disk.kind) ? one("", []) : one("", [], { say: "none" });
            if (BUILD[name]) return file ? one("run", [file]) : one(name, args, { real: true });
            if (name === "true" || name === "false" || name === ":" || /^:\w*!?$/.test(name)) return one("", []);
            if (REAL[name] || /^!/.test(name) || /^mkfs\./.test(name)) return one(name, args, { real: true });
            return one(name, args, file ? { script: file } : {});
        }

        /* the arguments of a command the shell has, without what it does not know */
        function own(cmd, args, disk) {
            switch (cmd) {
                case "cat": case "stat": case "edit": case "rm": case "grep": return noFlags(args);
                case "man": return noFlags(args).slice(-1);
                case "cd": return args.filter(function (a) { return a === "-" || !isFlag(a); });
                case "tree": return noFlags(args).filter(function (a) { return !/^\d+$/.test(a); });
                case "set": {
                    /* set room.width = 24, sysctl -w fog.density=0.02 */
                    const m = /^([^\s=]+)\s*=\s*(.+)$|^(\S+)\s+(.+)$/.exec(noNoise(args).join(" "));
                    return !m ? noNoise(args) : [m[1] || m[3], (m[2] || m[4]).trim()];
                }
                case "svc": {
                    /* systemctl status lamp1, service lamp1 start, lamp1.service */
                    let a = noFlags(args).map(function (x) { return x.replace(/\.service$/, ""); });
                    if (a.length > 1 && disk.service(a[0])) a = [a[1], a[0]].concat(a.slice(2));
                    const verb = { status: "list", "list-units": "list", "list-unit-files": "list", "is-active": "list", show: "list",
                                   enable: "start", disable: "stop", reload: "restart", up: "start", down: "stop", on: "start", off: "stop" }[a[0]];
                    if (verb) a[0] = verb;
                    return a;
                }
                default: return args;
            }
        }
        /* a minus may be the number itself: set x -1 */
        function noNoise(args) { return args.filter(function (a) { return !/^-[a-z]/i.test(a) && a !== ""; }); }

        /* ---------- the whole line ----------------------------------- */
        function read(line, disk, deep) {
            const steps = [];
            let glue = "", words = [], stages = [], to = null;
            const flush = function () {
                if (words.length) stages.push(words);
                words = [];
                if (stages.length) {
                    let first = turn(stages[0], disk, deep || 0);
                    const rest = stages.slice(1).map(function (s) { return { cmd: s[0].toLowerCase(), args: s.slice(1) }; });
                    /* cat recover.sh | bash */
                    const last = rest[rest.length - 1];
                    if (last && RUN[last.cmd] && first.length === 1 && first[0].cmd === "cat") first = [Object.assign({}, first[0], { cmd: "run", name: last.cmd })];
                    first.forEach(function (s, i) {
                        if (i === 0) s.glue = glue;
                        s.pipe = rest;
                        if (to) { s.say = "redirect"; s.cmd = ""; s.pipe = []; }
                        steps.push(s);
                    });
                }
                stages = []; to = null;
            };
            const all = cut(line);
            for (let i = 0; i < all.length; i++) {
                const w = all[i];
                if (typeof w === "string") { words.push(w); continue; }
                if (w.op === ">") {
                    if (w.done) continue;
                    const where = typeof all[i + 1] === "string" ? all[++i] : "";
                    if (!w.err && where !== "/dev/null") to = where || "?";
                    continue;
                }
                if (w.op === "|") { if (words.length) stages.push(words); words = []; continue; }
                flush();
                glue = w.op;
            }
            flush();
            return steps;
        }

        /* `… | grep door`, `| tail -5`, `| wc -l`: the lines that are left */
        function filter(lines, f) {
            const cmd = SAME[f.cmd] || f.cmd, args = f.args;
            if (cmd === "grep") {
                const flags = args.filter(isFlag).join(""), word = noFlags(args)[0];
                if (!word) return lines;
                const low = word.toLowerCase(), not = /v/.test(flags);
                const hit = lines.filter(function (l) { return (l.toLowerCase().indexOf(low) >= 0) !== not; });
                return /c/.test(flags) ? [String(hit.length)] : hit;
            }
            if (cmd === "head") return lines.slice(0, count(args).n);
            if (cmd === "tail") return lines.slice(-count(args).n);
            if (cmd === "wc") return [/-\w*l/.test(args.join(" ")) ? String(lines.length)
                : "  " + lines.length + "  " + lines.join(" ").split(/\s+/).filter(Boolean).length + "  " + lines.join("\n").length];
            if (cmd === "sort") return lines.slice().sort();
            if (cmd === "uniq") return lines.filter(function (l, i) { return l !== lines[i - 1]; });
            return lines;
        }
        /* head -n 5 file, head -5 file */
        function count(args) {
            let n = 0;
            const rest = [];
            for (let i = 0; i < args.length; i++) {
                const m = /^-(?:n|c)?(\d+)$/.exec(args[i]);
                if (m) n = +m[1];
                else if (args[i] === "-n" && /^[+-]?\d+$/.test(args[i + 1] || "")) n = Math.abs(+args[++i]);
                else if (!isFlag(args[i])) rest.push(args[i]);
            }
            return { n: n || 10, files: rest };
        }

        function plain(s) { return [s.cmd].concat(s.args).join(" ").trim(); }

        /* names worth finishing with Tab, and worth a guess after a slip */
        const TAB = ["bash", "sh", "nano", "less", "sudo", "systemctl"];

        return { read: function (line, disk) { return read(line, disk, 0); }, filter: filter, count: count, plain: plain, TAB: TAB };
    })();

    if (typeof module !== "undefined") module.exports = Habits;
