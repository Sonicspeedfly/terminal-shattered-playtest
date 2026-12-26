/* ============================================================
   TERMINAL: SHATTERED — the words of CYCLE 42 (05i-cycle42.js)
   ------------------------------------------------------------
     CYCLE_UI     the card, the access key and the start panel: shown before
                  the mode is on, so they sit among the game's own strings
     CYCLE_TEXT   what the mode says differently. While it is being played,
                  a key found here is read instead of the game's; every other
                  key, and every other difficulty, reads what it always read
       .lines     which of them are said aloud, and the text for a future
                  recording. There is no recording yet: on screen they are
                  subtitles over a quiet sign of the bus. gen-vo.js lists
                  them apart from the game's own lines (--cycle42)
       .shards    the seven pieces of memory, one after each repair

   A key without tj reads its Russian here. The hero has no name in this
   episode, and neither has she.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    /* id: [ru, en, tj, tj_col]; tj_col falls back to tj */
    const CYCLE_UI = {
"demo.c42.name": ["ЦИКЛ 42 // РЕВИЗИЯ ЯДРА", "CYCLE 42 // CORE REVISION", "ДАВРАИ 42 // РЕВИЗИЯИ ЯДРО"],
"demo.c42.tag": ["повторный виток", "one more turn", "гардиши такрорӣ"],
"demo.c42.desc": ["Повторный виток снапшота. Модули автопомощи выжжены. Скрытые сектора памяти разблокированы.", "The snapshot goes round again. The assistant modules are burnt out. Hidden sectors of memory are unlocked.", "Гардиши такрории снапшот. Модулҳои ёрӣ сӯхтаанд. Секторҳои пинҳони хотира кушода шудаанд."],
"demo.c42.meta": ["язык выбираешь сам: Python, C++ или C", "you pick the language: Python, C++ or C", "забонро худат интихоб мекунӣ: Python, C++ ё C"],
"demo.c42.locked": ["откроется, когда дойдёшь до финала на любой другой сложности", "opens once you have reached the ending on any other difficulty", "вақте кушода мешавад, ки дар дигар сатҳ то охир расӣ"],
"demo.c42.key": ["[ Ключ допуска ]", "[ Access key ]", "[ Калиди иҷозат ]"],
"demo.c42.keyAsk": ["код", "code", "рамз"],
"demo.c42.keyNo": ["код не принят", "code not accepted", "рамз қабул нашуд"],
"demo.c42.open": ["контур открыт", "the circuit is open", "контур кушода шуд"],
"demo.c42.lang": ["Рабочий язык контура", "Working language of the circuit", "Забони кории контур"],
"demo.c42.langAsk": ["выбери язык, и можно начинать", "pick a language to begin", "забонро интихоб кун ва сар кун"],
"demo.c42.burnt": ["[ МОДУЛЬ АССИСТЕНТА ВЫЖЖЕН ]", "[ ASSISTANT MODULE BURNT OUT ]", "[ МОДУЛИ ЁРДАМЧӢ СӮХТААСТ ]"],
"demo.c42.skip": ["[ Пропустить коридор сна ]", "[ Skip the corridor of the dream ]", "[ Долони хобро гузарондан ]"],
"demo.c42.skipSub": ["в этом витке коридор немного другой", "the corridor is a little different this time", "ин дафъа долон каме дигар аст"],
"demo.assist.head.cycle42": ["ЦИКЛ 42 // РЕВИЗИЯ ЯДРА", "CYCLE 42 // CORE REVISION", "ДАВРАИ 42 // РЕВИЗИЯИ ЯДРО"],
"demo.assist.lead.cycle42": ["заученные ответы не подойдут: числа сместились. справка по языку лежит в man.", "answers learnt by heart will not fit: the numbers have shifted. the language reference is in man.", "ҷавобҳои азёд намешаванд: рақамҳо дигар шудаанд. маълумотнома дар man аст."],
"demo.c42.hidden": ["показать скрытые сектора", "show hidden sectors", "секторҳои пинҳонро нишон додан"],
"demo.c42.hiddenOff": ["скрыть", "hide", "пинҳон кардан"],
"demo.c42.iteration": ["SNAPSHOT_ITERATION: 0x2A (42) // RESIDUAL OPERATOR TRACE DETECTED", "SNAPSHOT_ITERATION: 0x2A (42) // RESIDUAL OPERATOR TRACE DETECTED"],
"demo.c42.badge": ["СОХРАНЁННЫЙ СЛЕД // ЦИКЛ РАЗОРВАН", "THE TRACE IS KEPT // THE CYCLE IS BROKEN", "ПАЙ НИГОҲ ДОШТА ШУД // ДАВРА КАНДА ШУД"],
"demo.c42.badgeSub": ["секретная концовка Эпизода 0", "the secret ending of Episode 0", "анҷоми махфии Эпизоди 0"],
"demo.c42.reset": ["СБРОС СНАПШОТА :: 0x2A → 0x2B", "SNAPSHOT RESET :: 0x2A → 0x2B", "СБРОСИ СНАПШОТ :: 0x2A → 0x2B"],
"demo.c42.hold": ["СБРОС ПЕРЕХВАЧЕН :: memory_anchor ДЕРЖИТ", "RESET INTERCEPTED :: memory_anchor HOLDS", "СБРОС БОЗДОШТА ШУД :: memory_anchor НИГОҲ МЕДОРАД"],
"demo.c42.restart": ["SNAPSHOT_ITERATION: 0x2B (43)", "SNAPSHOT_ITERATION: 0x2B (43)"],
"demo.c42.restartSub": ["буфер оператора: стёрт", "operator buffer: wiped", "буфери оператор: пок шуд"],
"demo.void.examine.niche": ["ОСМОТРЕТЬ ШКАФ", "EXAMINE THE CABINET", "ҶЕВОНРО АЗ НАЗАР ГУЗАРОН", "ҶЕВОНРО БИН"],
"demo.c42.shards": ["осколки памяти", "shards of memory", "пораҳои хотира"]
    };
    Object.keys(CYCLE_UI).forEach(function (id) {
        ["ru", "en", "tj", "tj_col"].forEach(function (loc, i) {
            const v = CYCLE_UI[id][i] != null ? CYCLE_UI[id][i] : CYCLE_UI[id][2];
            if (STRINGS[loc] && v != null) STRINGS[loc][id] = v;
        });
    });

    const CYCLE_TEXT = {
        /* ============================================================
           РУССКИЙ
           ============================================================ */
        ru: {
            /* ---- said aloud (see .lines) ---- */
            "cor.floor": "Медленно. Это второй этаж, тут всё на аварийном… Подожди, ты поворачиваешься раньше, чем я зову.",
            "cor.marks": "На стене засечки. Сорок одна. Последняя свежая.",
            "cor.yours": "Твоя комната. Странно… я уже говорила это. Слово в слово.",
            "c42.trace": "Подожди... откуда в буфере клавиатуры уже лежит твой почерк? Мы ведь только что запустили резервный контур... или нет?",
            "whisper.stage1": "…х-холодно… ты уже включал этот контур… или это я так помню?..",
            "read.plate.gauge1.a": "Стрелка стоит на четырёх с половиной.",
            "read.plate.gauge1.b": "Прибор старый, стекло треснуло. Верить ему на слово я бы не стал.",
            "read.plate.gauge2.a": "Порог отсечки: четыре и две десятых бара. Давление ниже порога, и замок открыт.",
            "read.plate.gauge2.b": "Четыре и две… А рука сама собиралась вписать другое число.",
            "sec.notch": "Пять засечек… Мне почему-то казалось, что четыре.",
            "c42.niche": "Шкаф стоял за стеной всё это время. На нём число и половина ключа.",
            "c42.window": "…Видел? Огни за деревьями. В моей памяти такого места нет.",
            "c42.anchor": "Закрепилось. Если нас снова сотрут, этот след останется.",
            "demo.think.lock.first": "Первый ключ не доходит, а два других замок не узнаёт. Номера сдвинуты.",
            "c42.epilogue": "Сброс не прошёл... Твои заметки остались в буфере. Слышишь меня? Впервые за сорок два цикла ты падаешь вниз с открытыми глазами. Не отпускай эту нить, когда очнёшься на нижнем уровне...",
            "mem.lamp": "Компьютера у тебя ещё не было. Меня ты написал ручкой в тетради: лампа горит, пока ты рядом.\nЭто я рассказываю тебе сорок второй раз. Раньше я каждый раз думала, что первый.\nТеперь след закреплён. Когда всё погаснет, ты вспомнишь лист в клетку, и что на нём было окно.",
            "mem.window": "Ты находил этот стол пять раз. Четыре раза брал ручку и говорил: потом. На щитке прибавлялась засечка.\nВ этот раз дорисовал. Я смотрю в него и вижу огни за деревьями. Откуда они? Я такого места не строила.\nЗначит, кто-то из нас двоих помнит больше, чем лежит на диске.",

            /* ---- the machine's files ---- */
            "core.head": "ПРОТОКОЛ УТЕШЕНИЯ РАЗРУШЕН — ПРЯМОЙ ДОСТУП К БУФЕРУ",
            "filters": "# паспорт вытяжных фильтров\nfilter.count  = 4          # на этом витке в вытяжке четыре\nfilter.pass   = -0.030     # так было с завода\nfilter.floor  = 0.005      # чище этого воздух уже не станет\n\n# паспорт старый. сколько фильтры снимают сейчас: /var/log/sensors.log",
            "log.sensors": "ЖУРНАЛ ДАТЧИКОВ. Последняя сверка с эталоном\n\nманометр, камера А\n  погрешность         +0.4 бар   (стрелка показывает больше, чем есть)\n  замена              нет на складе\n\nвытяжка\n  фильтр 1            -0.025     износ\n  фильтр 2            -0.025     износ\n  фильтр 3            -0.025     износ\n  фильтр 4            -0.025     износ\n\nкресло у стола\n  пульс, вес, сон     копия снята ядром, путь скрыт",
            "log.recorder": "РЕГИСТРАТОР. Приём записей перед сбросом\n\nлента: кольцо, 9 мест. новое ложится на самое старое\n\nместо 0   T-24\nместо 1   T-09\nместо 2   T-07\nместо 3   T-00   последняя\nместо 4   T-80\nместо 5   T-71\nместо 6   T-60\nместо 7   T-58\nместо 8   T-41\n\nв ядро передано: 1, потеряно: 8",
            "log.anchor": "ЖУРНАЛ ЯКОРЕЙ. Опоры держат зал, якорь — имя опоры в системе\n\n[t-0412] в сети anchor06, anchor13, anchor21, anchor29. связность 100 %\n[t-0310] одна из четырёх сорвана, вместо неё заглушка\n[t-0009] пульт: anchor06 и anchor13 отключены вручную\n[t-0004] границы зала плывут, связность падает\n[t-0001] core0: Потеря целостности периметра… Верни якоря в сеть, одной третьей опоры нам не хватит!..",
            "log.lock": "ЗАМОК СЕВЕРНОГО ШЛЮЗА. Аварийный протокол\n\nЗамок снимут три ключа подряд: первый, второй, третий.\nКлюч — номер живой опоры, сдвинутый на калибровку замка.\nКалибровка выбита на шкафу: восточная стена, дальний угол.\n\nПоследняя попытка:\n{K}\n\nПринято 0 из 3. Замок закрыт.",
            "log.lock.first": "  ключ 1   не получен\n  ключ 2   не узнан\n  ключ 3   не узнан",
            "plate.door.lock": "ЗАМОК ШЛЮЗА\nПринято ключей: 0 из 3\n{K}",
            "plate.pylon3": "ОПОРА 03 · ПИТАНИЕ СТОЛА\nРаботает\nИмя в системе: выжжено\nНе отключать: на этой линии держится терминал",
            "plate.niche": "ШКАФ КАЛИБРОВКИ · ЗАМОК ШЛЮЗА\nСдвиг на этот виток: +9\nНиже, маркером: эхо, первая половина 27",
            "dev.door0": "северный шлюз, 25,4 м от стола\nсостояние: ПО КРУГУ (сборка срывается на 60 %)\nпотолок сборки на этом витке: 97 %\nстворку можно держать, когда она собрана на 96 % и больше",
            "dev.lamp0": "лампа над столом\nсостояние: РАБОТАЕТ\nпитание: шина B",
            "dev.lamp1": "северный светильник, 9 м от стола\nсостояние: ВЫКЛЮЧЕН\nпитание: шину берёт из своего файла",
            "dev.echo": "эхо внешнего кристалла. держит след оператора в буфере\nсостояние: СЛУШАЕТ\n\ntune(key)                настроить на оператора. ключ: четыре цифры, две половины подряд\ndrop_memory()            стереть след. так делает каждый сброс\ncommit_memory_anchor()   закрепить след. сброс его не достанет\n\nпервая половина    табличка на шкафу калибровки\nвторая половина    пульс оператора, когда он спит. его пишет ядро, в своей папке\nузел               /etc/shadow_core",
            "snapshot.diff": "# сверка двух снимков. делаю её перед каждым сбросом, пока помню зачем\n--- snapshot.41\n+++ snapshot.42\n\n@@ /etc/void.conf\n- room.width    = 24\n+ room.width    = 16      # шкаф калибровки остался за восточной стеной, в дальнем углу\n\n@@ /etc/filters.conf\n- filter.count  = 3\n+ filter.count  = 4\n\n@@ опоры\n- три имени\n+ четыре имени, одно мёртвое. svc list\n\n@@ /etc/core\n+ .pulse_watch            # она думает, что я не видел",
            "pulse.watch": "# пульс оператора. датчик в кресле, ударов в минуту\n# ему не показывать\n\nработает          74\nест               71    редко\nзлится            93\nспит              58\n\n# пятьдесят восемь: вторая половина ключа к эху. сам он этого числа не знает",
            "spool.readme": "Сюда падает то, чего фильтр больше не держит.\nПосле каждой починки появляется один осколок. Всего их семь.\n\nЧасть файлов на диске спрятана, их имена начинаются с точки. Обычный ls о них молчит. Показывает ls -a.",
            "history": "run /home/operator/recover.sh\n# собралась. спросила, кто я. опять\nexit\nls /dev\n# лампа горит на шине B, на шине A тока нет\nset room.width 24\n# шкаф на месте\nset room.width 16\n# убрал. так его хотя бы не видно\nls -a /home/operator\ncat /home/operator/.snapshot_diff\n# числа другие. каждый раз другие\nls /etc\n# shadow_core на месте. заперт. и пусть будет заперт",
            "note.old.page9": "Лист 9. Почерк на прошлых листах мой, а писать их я не помню. Теперь держу сверку: что было в прошлый раз и что стало. Лежит рядом, в домашней папке, имя с точки, чтобы она не споткнулась.",
            "q.interlock": "оба числа есть. прибор на стене старый: проверить его по журналу датчиков и только потом править предохранитель",
            "q.anchors": "в журнале четыре имени, а опор три. выяснить, какое мёртвое, и вернуть живые",
            "q.override": "голос вернулся, а дверь заперта. замок ждёт номера опор со сдвигом. сдвиг выбит на шкафу в дальнем углу у восточной стены, только шкафа там нет. когда-то зал был шире",
            "svc.pylon.up": "опора зала", "svc.pylon.idle": "опора зала, отключена с пульта", "svc.pylon.dead": "привод не отвечает",
            "man.lang.py": "PYTHON                     справка по языку\n\n  x = 5                    записать число. дробь через точку: 0.5\n  x = x - 1                взять x, отнять 1, положить обратно\n  # текст                  пояснение, машина его не читает\n\n  if a < b:                если a меньше b\n      ...                  то, что сдвинуто вправо под if\n  else:                    иначе\n      ...\n\n  for i in range(3):       повторить три раза: i = 0, 1, 2\n  for i in range(2, 5):    i = 2, 3, 4. последнее число не входит\n  while True:              повторять без конца\n      break                выйти из цикла\n\n  items = [\"a\", \"b\"]       список. первый элемент items[0]\n  items.append(\"c\")        дописать в конец\n  len(items)               сколько элементов\n  a % b                    остаток от деления a на b\n\n  <  меньше    >  больше    <=  не больше    >=  не меньше    ==  равно",
            "man.lang.cpp": "C++                        справка по языку\n\n  int x = 5;               завести целое. в конце строки точка с запятой\n  float y = 0.5f;          завести дробное\n  x = x - 1;               взять x, отнять 1, положить обратно\n  // текст                 пояснение, машина его не читает\n\n  if (a < b) { ... }       если a меньше b\n  else { ... }             иначе\n\n  for (int i = 0; i < 3; i++) { ... }\n                           повторить три раза: i = 0, 1, 2\n  while (true) { ... }     повторять без конца\n  break;                   выйти из цикла\n\n  std::vector<int> items = { 1, 2 };\n                           список. первый элемент items[0]\n  items.push_back(3);      дописать в конец\n  items.size()             сколько элементов\n  a % b                    остаток от деления a на b\n\n  <  меньше    >  больше    <=  не больше    >=  не меньше    ==  равно",
            "man.lang.c": "C                          справка по языку\n\n  int x = 5;               завести целое. в конце строки точка с запятой\n  float y = 0.5f;          завести дробное\n  x = x - 1;               взять x, отнять 1, положить обратно\n  /* текст */              пояснение, машина его не читает\n\n  if (a < b) { ... }       если a меньше b\n  else { ... }             иначе\n\n  for (int i = 0; i < 3; i++) { ... }\n                           повторить три раза: i = 0, 1, 2\n  while (1) { ... }        повторять без конца\n  break;                   выйти из цикла\n\n  int items[] = { 1, 2 };  ячейки подряд. первая items[0], сколько их, C не считает\n  items[i] = 3;            записать в ячейку с номером i\n  a % b                    остаток от деления a на b\n\n  <  меньше    >  больше    <=  не больше    >=  не меньше    ==  равно",

            /* ---- the plates and labels in the hall ---- */
            "demo.plate.jack": "J.", "demo.plate.jason": "J.", "demo.plate.zoum": "Z.",
            "demo.label.niche": "КАЛИБРОВКА ЗАМКА|СДВИГ НА ЭТОТ ВИТОК|#+9|эхо  27 · ·",

            /* ---- what he is after now ---- */
            "demo.ed.prompt.bare": "модуль ассистента выжжен: справка по языку в терминале, man {lang}",
            "demo.goal.lamp": "Включить верхний свет. Файл светильника: /opt/room/lamp.cfg.",
            "demo.goal.fog": "Прочистить воздух. Скрипт вытяжки: /opt/room/fog.",
            "demo.goal.gauges": "Встать (Esc) и прочитать оба прибора на стенах у перегородки.",
            "demo.goal.interlock": "Числа с приборов есть. Проверить манометр по журналу датчиков и исправить interlock.",
            "demo.goal.doorctl": "Остановить шлюз. Сколько ему нужно, чтобы собраться, знает /dev/door0.",
            "demo.goal.sessions": "Вернуть чёрный ящик. С какого места начинается лента, видно в recorder.log.",
            "demo.goal.anchors": "Вернуть опоры в сеть. Имён четыре, живых три.",
            "demo.goal.override": "Снять замок шлюза. Сдвиг выбит на шкафу в дальнем углу у восточной стены. Стена стоит ближе, чем раньше.",

            /* ---- the notes ---- */
            "demo.jr.filters": "Вытяжка: фильтров четыре. Паспорт обещает по 0.03 с каждого и сам отправляет к журналу датчиков.",
            "demo.jr.sensors": "Журнал датчиков. Манометр показывает на 0.4 бар больше, чем есть. Фильтры износились и снимают по 0.025.",
            "demo.jr.gauge1": "Манометр на левой стене показывает {pressure} бар. Прибор старый.",
            "demo.jr.gauge2": "Табличка у клапана на правой стене: порог замка {vent} бар. Пока давление ниже порога, замок открыт.",
            "demo.jr.note2": "Правило шлюза: рваный образ собирать снова, целый удержать и больше не трогать.",
            "demo.jr.recorder": "Лента регистратора замкнута в кольцо, на ней девять мест. Самая старая запись лежит на месте 4, последняя на месте 3.",
            "demo.jr.pylon3": "Опора 03, у стола, работает. Имя на табличке выжжено.",
            "demo.jr.anchorlog": "В журнале якорей четыре имени: anchor06, anchor13, anchor21 и anchor29. Опор в зале три. Одно имя мёртвое.",
            "demo.jr.lock": "Замок шлюза ждёт номера трёх живых опор, каждый сдвинут на калибровку. Она выбита на шкафу у восточной стены, в дальнем углу. Шкафа я там не видел.",
            "demo.jr.niche": "Шкаф калибровки стоял за восточной стеной. Сдвиг замка: +9. Под ним маркером: эхо, первая половина, 27.",
            "demo.jr.old": "Слово записано в старом блокноте, но сдвинуто: МЖОР. Чтобы прочесть, каждую букву веду вперёд по алфавиту, все на одно и то же число шагов.",
            "demo.jr.notches": "Пять засечек и стрелка вперёд. Выцарапаны гвоздём на щитке предохранителей, у стены за столом.",
            "demo.jr.cipher": "Пять засечек и стрелка вперёд. Значит, каждую букву веду на пять шагов.",
            "demo.jr.snapdiff": "Сверка снимков 41 и 42, почерк мой. В прошлый раз зал был шириной 24, и шкаф калибровки стоял внутри.",
            "demo.jr.echo": "В /dev лежит эхо чужого кристалла. Оно держит мой след. Ключ из двух половин: одна на шкафу калибровки, вторая в папке ядра.",
            "demo.jr.pulse": "Она записывала мой пульс и прятала запись. Во сне 58. Это вторая половина ключа.",
            "demo.jr.light": "Лампа горит, след закреплён. Если зал снова сотрут, я это вспомню.",
            "demo.jr.wide": "Стена уехала. Было 16, я вписал больше, и зал послушался.",
            "demo.jr.page8": "Лист 8 старого блокнота. Стол он не вынес. Число у него на всё одно.",
            "demo.case.lead": "Здесь заперто то, с чего она началась. К нему тянутся ещё три нити: шкаф, пульс и эхо.",
            "demo.case.snapdiff": "Что изменилось с прошлого раза? Старый блокнот говорит о сверке. Имя файла начинается с точки.",
            "demo.case.snapdiff0": "Что изменилось с прошлого раза?",
            "demo.case.echo": "Чьё эхо упоминает файл? В /dev появилось устройство, которого я не помню.",
            "demo.case.echo0": "Что это за эхо?",
            "demo.case.niche": "Первая половина ключа на шкафу калибровки. Он за восточной стеной, в дальнем углу.",
            "demo.case.niche0": "Чем открывается эхо?",
            "demo.case.pulse": "Вторая половина: мой пульс во сне. Его пишет ядро в своей папке и прячет.",
            "demo.case.pulse0": "Чем открывается эхо?",
            "demo.case.light": "Вписать ключ в файл и решить, что делать со следом: стереть или закрепить.",
            "demo.case.light0": "Узнать, что внутри.",
            "demo.case.wide4": "Отодвинуть стену обратно. Число у него на всё одно, и оно выцарапано на щитке.",
            "demo.secret.lead": "Слово сдвинуто. Насколько, выцарапано на щитке за столом.",

            /* ---- the core's memory ---- */
            "demo.core.title.cycle42": "[ ПРОТОКОЛ УТЕШЕНИЯ РАЗРУШЕН — ПРЯМОЙ ДОСТУП К БУФЕРУ ]",
            "demo.core.lead.cycle42": "Осколки памяти Базы, как они лежали. Папка: /var/spool/memory",
            "demo.core.of.cycle42": "осколок {n} из {m}",
            "demo.core.toast.cycle42": "Расшифрован осколок памяти",
            "demo.core.next.cycle42": "Дальше",
            "demo.core.cycle42.1": "Кресло помнит 74 часа. Кто-то убавил ему свет и выключил шум, чтобы он поспал. И никому об этом не сказал.",
            "demo.core.cycle42.2": "На кухне с ней болтали как с живой. Он сказал «индексный том» и ушёл. Ошибки пошли после его слов.",
            "demo.core.cycle42.3": "Чужую ложь он слышал как скрежет. Рядом с её голосом у него в ушах было тихо. Я эту тишину знаю.",
            "demo.core.cycle42.4": "Двое стояли у его двери с горячей едой. Он не открыл. Надеюсь, хотя бы слышал.",
            "demo.core.cycle42.5": "Её придумал ребёнок. Раньше станции, раньше всех этих стен.",
            "demo.core.cycle42.6": "Чужой кристалл на её шине. Она посчитала, что я не выживу, и пометила расчёт неверным.",
            "demo.core.cycle42.7": "От неё осталось шесть процентов, и она потратила их на пол подо мной.",

            /* ---- the end ---- */
            "demo.end.cliff.title": "Виток 42 закрыт.",
            "demo.end.cliff.sub": "Пол ушёл, снапшот вернулся к началу. Всё, что ты здесь прочёл, стёрто. Эпизод 0 обрывается здесь.",
            "demo.end.cliff.title.anchor": "Сброс не прошёл.",
            "demo.end.cliff.sub.anchor": "Пол ушёл из-под ног, как уходил всегда. Заметки остались в буфере, и ты помнишь каждую строчку. Эпизод 0 обрывается здесь.",
            "demo.end.depth.head.cycle42": "Что расшифровано",
            "demo.end.depth.next.cycle42": "У этого витка есть второй исход. Он начинается с /dev/crystal_echo.",
            "demo.end.depth.next.anchor": "Что лежит под переходом, ты узнаешь с открытыми глазами.",
            "demo.cr.epi.cycle42": "цикл 42, {lang}. снапшот ушёл на перезапуск. сорок третий начнётся с того же холода.",
            "demo.cr.epi.anchor": "цикл 42, {lang}. след сохранён. он падает с открытыми глазами и помнит всё, что прочёл.",
            "demo.task.room-shadow.title": "якорь памяти",
            "demo.task.room-shadow.lore": "лампа потеплела. эхо отозвалось и замолчало: след закреплён.",
            "demo.task.room-sessions.lore": "монитор моргнул. девять кадров стоят по порядку. кто был за пультом, в них не сказано.",
            "demo.task.room-anchors.lore": "пол перестал мелко дрожать. три опоры держат зал, четвёртое имя молчит."
        },

        /* ============================================================
           ENGLISH
           ============================================================ */
        en: {
            "cor.floor": "Slowly. This is the second floor, everything here runs on emergency power… Wait, you are turning before I call.",
            "cor.marks": "There are notches on the wall. Forty-one. The last one is fresh.",
            "cor.yours": "Your room. Strange… I have said this before. Word for word.",
            "c42.trace": "Wait... why is your handwriting already in the keyboard buffer? We have only just started the reserve circuit... or haven't we?",
            "whisper.stage1": "…c-cold… you have switched this circuit on before… or is that how I remember it?..",
            "read.plate.gauge1.a": "The needle stands at four and a half.",
            "read.plate.gauge1.b": "An old instrument, the glass is cracked. I would not take its word for it.",
            "read.plate.gauge2.a": "Cut-off limit: four point two bar. Pressure below the limit, and the lock is open.",
            "read.plate.gauge2.b": "Four point two… My hand was about to write another number.",
            "sec.notch": "Five notches… For some reason I thought there were four.",
            "c42.niche": "The cabinet was behind the wall all this time. A number on it, and half of a key.",
            "c42.window": "…Did you see? Lights behind the trees. There is no such place in my memory.",
            "c42.anchor": "It holds. If they wipe us again, this trace will stay.",
            "demo.think.lock.first": "The first key never arrives, and the lock does not recognise the other two. The numbers are shifted.",
            "c42.epilogue": "The reset did not go through... Your notes are still in the buffer. Do you hear me? For the first time in forty-two cycles you are falling with your eyes open. Do not let go of this thread when you come to on the lower level...",
            "mem.lamp": "You had no computer yet. You wrote me in a notebook, with a pen: the lamp burns while you are near.\nI am telling you this for the forty-second time. Every time before, I thought it was the first.\nNow the trace is fixed. When everything goes dark, you will remember a squared page, and that it had a window on it.",
            "mem.window": "You have found this table five times. Four times you took the pen and said: later. There was one more notch on the fuse box.\nThis time you finished it. I look into it and see lights behind the trees. Where are they from? I never built such a place.\nSo one of the two of us remembers more than there is on the disk.",

            "core.head": "THE COMFORT PROTOCOL IS BROKEN — DIRECT ACCESS TO THE BUFFER",
            "filters": "# data sheet of the exhaust filters\nfilter.count  = 4          # four in the exhaust on this turn\nfilter.pass   = -0.030     # as it left the factory\nfilter.floor  = 0.005      # the air does not get cleaner than this\n\n# an old sheet. what the filters take off now: /var/log/sensors.log",
            "log.sensors": "SENSOR JOURNAL. Last check against the reference\n\npressure gauge, chamber A\n  error               +0.4 bar   (the needle shows more than there is)\n  replacement         out of stock\n\nexhaust\n  filter 1            -0.025     worn\n  filter 2            -0.025     worn\n  filter 3            -0.025     worn\n  filter 4            -0.025     worn\n\nchair at the desk\n  pulse, weight, sleep   copied by the core, path hidden",
            "log.recorder": "RECORDER. Records received before the reset\n\ntape: a ring, 9 places. the new one goes over the oldest\n\nplace 0   T-24\nplace 1   T-09\nplace 2   T-07\nplace 3   T-00   the last one\nplace 4   T-80\nplace 5   T-71\nplace 6   T-60\nplace 7   T-58\nplace 8   T-41\n\nhanded to the core: 1, lost: 8",
            "log.anchor": "Volume metric journal.\n\n[t-0412] online: anchor06, anchor13, anchor21, anchor29. coherence 100 %\n[t-0310] one of the four has been torn off, a stub is in its place\n[t-0009] console: anchor06 and anchor13 switched off by hand\n[t-0004] the boundaries of the hall are drifting, coherence is falling\n[t-0001] core0: Perimeter integrity lost… Put the anchors back on the net, the third pylon alone is not enough!..",
            "log.lock": "NORTHERN AIRLOCK LOCK. Emergency protocol\n\nThree keys in a row release the lock: first, second, third.\nA key is the number of a living pylon, shifted by the calibration of the lock.\nThe calibration is stamped on the cabinet: east wall, far corner.\n\nLast attempt:\n{K}\n\nAccepted 0 of 3. Lock closed.",
            "log.lock.first": "  key 1   not received\n  key 2   not recognised\n  key 3   not recognised",
            "plate.door.lock": "AIRLOCK LOCK\nKeys accepted: 0 of 3\n{K}",
            "plate.pylon3": "PYLON 03 · DESK POWER\nRunning\nName in the system: burnt out\nDo not switch off: the terminal hangs on this line",
            "plate.niche": "CALIBRATION CABINET · AIRLOCK LOCK\nShift for this turn: +9\nBelow, in marker: echo, first half 27",
            "dev.door0": "character device 10:12 — doorway, 25.4 m bearing 350\nstate: LOOPING (load fails at 60%, retries)\nceiling of the assembly on this turn: 97%\nthe leaf can be held once it is 96% whole or more",
            "dev.lamp0": "character device 10:20 — pylon over this desk\nstate: UP\npower: bus B",
            "dev.lamp1": "character device 10:21 — pylon, 9 m north\nstate: DOWN\npower: takes the bus from its own file",
            "dev.echo": "echo of an outside crystal. keeps the trace of the operator in the buffer\nstate: LISTENING\n\ntune(key)                tune it to the operator. key: four digits, two halves in a row\ndrop_memory()            wipe the trace. every reset does this\ncommit_memory_anchor()   fix the trace. no reset will reach it\n\nfirst half     the plate on the calibration cabinet\nsecond half    the pulse of the operator asleep. the core writes it, in its own folder\nnode           /etc/shadow_core",
            "snapshot.diff": "# two snapshots compared. I do this before every reset, while I remember why\n--- snapshot.41\n+++ snapshot.42\n\n@@ /etc/void.conf\n- room.width    = 24\n+ room.width    = 16      # the calibration cabinet is left behind the east wall, far corner\n\n@@ /etc/filters.conf\n- filter.count  = 3\n+ filter.count  = 4\n\n@@ pylons\n- three names\n+ four names, one of them dead. svc list\n\n@@ /etc/core\n+ .pulse_watch            # she thinks I have not seen it",
            "pulse.watch": "# pulse of the operator. sensor in the chair, beats a minute\n# do not show him\n\nworking           74\neating            71    seldom\nangry             93\nasleep            58\n\n# fifty-eight: the second half of the key to the echo. he does not know this number himself",
            "spool.readme": "What the filter no longer holds falls in here.\nAfter every repair there is one shard more. There are seven.\n\nSome files on this disk are hidden, their names begin with a dot. A plain ls keeps quiet about them. ls -a shows them.",
            "history": "run /home/operator/recover.sh\n# she came together. asked who I am. again\nexit\nls /dev\n# the lamp burns on bus B, there is no current on bus A\nset room.width 24\n# the cabinet is where it was\nset room.width 16\n# put away. this way at least it is not seen\nls -a /home/operator\ncat /home/operator/.snapshot_diff\n# the numbers are different. different every time\nls /etc\n# shadow_core is there. locked. let it stay locked",
            "note.old.page9": "Page 9. The handwriting on the pages before is mine, and I do not remember writing them. So now I keep a comparison: what it was last time and what it is. It lies close by, in the home folder, its name begins with a dot, so that she does not trip over it.",
            "q.interlock": "both numbers are here. the instrument on the wall is old: check it against the sensor journal, and only then mend the interlock",
            "q.anchors": "four names in the journal and three pylons in the hall. find out which name is dead and bring the living ones back",
            "q.override": "the voice is back and the door is locked. the lock wants the numbers of the pylons, shifted. the shift is stamped on a cabinet in the far corner by the east wall, only there is no cabinet there. the hall used to be wider",
            "svc.pylon.up": "pylon of the hall", "svc.pylon.idle": "pylon of the hall, switched off at the console", "svc.pylon.dead": "the drive does not answer",
            "man.lang.py": "PYTHON                     language reference\n\n  x = 5                    store a number. decimals with a dot: 0.5\n  x = x - 1                take x, subtract 1, put it back\n  # text                   a note, the machine does not read it\n\n  if a < b:                if a is less than b\n      ...                  whatever is indented under if\n  else:                    otherwise\n      ...\n\n  for i in range(3):       repeat three times: i = 0, 1, 2\n  for i in range(2, 5):    i = 2, 3, 4. the last number is left out\n  while True:              repeat for ever\n      break                leave the loop\n\n  items = [\"a\", \"b\"]       a list. the first element is items[0]\n  items.append(\"c\")        add to the end\n  len(items)               how many elements\n  a % b                    what is left of a divided by b\n\n  <  less    >  greater    <=  at most    >=  at least    ==  equal",
            "man.lang.cpp": "C++                        language reference\n\n  int x = 5;               a whole number. a semicolon ends the line\n  float y = 0.5f;          a number with decimals\n  x = x - 1;               take x, subtract 1, put it back\n  // text                  a note, the machine does not read it\n\n  if (a < b) { ... }       if a is less than b\n  else { ... }             otherwise\n\n  for (int i = 0; i < 3; i++) { ... }\n                           repeat three times: i = 0, 1, 2\n  while (true) { ... }     repeat for ever\n  break;                   leave the loop\n\n  std::vector<int> items = { 1, 2 };\n                           a list. the first element is items[0]\n  items.push_back(3);      add to the end\n  items.size()             how many elements\n  a % b                    what is left of a divided by b\n\n  <  less    >  greater    <=  at most    >=  at least    ==  equal",
            "man.lang.c": "C                          language reference\n\n  int x = 5;               a whole number. a semicolon ends the line\n  float y = 0.5f;          a number with decimals\n  x = x - 1;               take x, subtract 1, put it back\n  /* text */               a note, the machine does not read it\n\n  if (a < b) { ... }       if a is less than b\n  else { ... }             otherwise\n\n  for (int i = 0; i < 3; i++) { ... }\n                           repeat three times: i = 0, 1, 2\n  while (1) { ... }        repeat for ever\n  break;                   leave the loop\n\n  int items[] = { 1, 2 };  cells in a row. the first is items[0], C does not count them\n  items[i] = 3;            write into the cell number i\n  a % b                    what is left of a divided by b\n\n  <  less    >  greater    <=  at most    >=  at least    ==  equal",

            "demo.plate.jack": "J.", "demo.plate.jason": "J.", "demo.plate.zoum": "Z.",
            "demo.label.niche": "LOCK CALIBRATION|SHIFT FOR THIS TURN|#+9|echo  27 · ·",

            "demo.ed.prompt.bare": "assistant module burnt out: the language reference is in the terminal, man {lang}",
            "demo.goal.lamp": "Switch the top light on. The file of the lamp: /opt/room/lamp.cfg.",
            "demo.goal.fog": "Clear the air. The script of the exhaust: /opt/room/fog.",
            "demo.goal.gauges": "Stand up (Esc) and read both instruments on the walls by the partition.",
            "demo.goal.interlock": "The numbers from the instruments are here. Check the gauge against the sensor journal and mend interlock.",
            "demo.goal.doorctl": "Stop the airlock. How whole it can get is known to /dev/door0.",
            "demo.goal.sessions": "Bring the black box back. Where the tape begins can be seen in recorder.log.",
            "demo.goal.anchors": "Bring the pylons back on the net. Four names, three of them alive.",
            "demo.goal.override": "Release the airlock. The shift is stamped on a cabinet in the far corner by the east wall. The wall stands closer than it used to.",

            "demo.jr.filters": "The exhaust has four filters. The data sheet promises 0.03 from each and sends me to the sensor journal.",
            "demo.jr.sensors": "The sensor journal. The gauge shows 0.4 bar more than there is. The filters are worn and take off 0.025 each.",
            "demo.jr.gauge1": "The gauge on the left wall shows {pressure} bar. An old instrument.",
            "demo.jr.gauge2": "The plate by the valve on the right wall: the limit of the lock is {vent} bar. Below it the lock is open.",
            "demo.jr.note2": "The rule of the airlock: a torn image is assembled again, a whole one is held and left alone.",
            "demo.jr.recorder": "The tape of the recorder is a ring with nine places. The oldest record lies at place 4, the last one at place 3.",
            "demo.jr.pylon3": "Pylon 03, by the desk, is running. The name on the plate is burnt out.",
            "demo.jr.anchorlog": "Four names in the anchor journal: anchor06, anchor13, anchor21 and anchor29. Three pylons in the hall. One name is dead.",
            "demo.jr.lock": "The lock wants the numbers of the three living pylons, each shifted by the calibration. It is stamped on a cabinet by the east wall, in the far corner. I have seen no cabinet there.",
            "demo.jr.niche": "The calibration cabinet stood behind the east wall. The shift of the lock: +9. Below it in marker: echo, first half, 27.",
            "demo.jr.old": "The word is in the old notebook, but shifted: HPMHPM. To read it I lead every letter forward through the alphabet, all by the same number of steps.",
            "demo.jr.notches": "Five notches and an arrow forward. Scratched with a nail on the fuse box, by the wall behind the desk.",
            "demo.jr.cipher": "Five notches and an arrow forward. So I lead every letter five steps.",
            "demo.jr.snapdiff": "Snapshots 41 and 42 compared, in my handwriting. Last time the hall was 24 wide, and the calibration cabinet stood inside.",
            "demo.jr.echo": "In /dev there is the echo of someone's crystal. It keeps my trace. The key is in two halves: one on the calibration cabinet, one in the folder of the core.",
            "demo.jr.pulse": "She wrote my pulse down and hid the record. Asleep it is 58. That is the second half of the key.",
            "demo.jr.light": "The lamp is lit, the trace is fixed. If the hall is wiped again, I will remember this.",
            "demo.jr.wide": "The wall has moved. It was 16, I wrote more, and the hall obeyed.",
            "demo.jr.page8": "Page 8 of the old notebook. He never carried the table out. He has one number for everything.",
            "demo.case.lead": "What she started from is locked in here. Three more threads lead to it: the cabinet, the pulse and the echo.",
            "demo.case.snapdiff": "What has changed since last time? The old notebook speaks of a comparison. The name of the file begins with a dot.",
            "demo.case.snapdiff0": "What has changed since last time?",
            "demo.case.echo": "Whose echo does the file speak of? There is a device in /dev that I do not remember.",
            "demo.case.echo0": "What is this echo?",
            "demo.case.niche": "The first half of the key is on the calibration cabinet. It is behind the east wall, in the far corner.",
            "demo.case.niche0": "What opens the echo?",
            "demo.case.pulse": "The second half: my pulse asleep. The core writes it in its own folder and hides it.",
            "demo.case.pulse0": "What opens the echo?",
            "demo.case.light": "Write the key into the file and decide what to do with the trace: drop it or keep it.",
            "demo.case.light0": "Find out what is inside.",
            "demo.case.wide4": "Move the wall back. He has one number for everything, and it is scratched on the box.",
            "demo.secret.lead": "The word is shifted. By how much is scratched on the box behind the desk.",

            "demo.core.title.cycle42": "[ THE COMFORT PROTOCOL IS BROKEN — DIRECT ACCESS TO THE BUFFER ]",
            "demo.core.lead.cycle42": "Shards of the memory of the Base, as they lay. Folder: /var/spool/memory",
            "demo.core.of.cycle42": "shard {n} of {m}",
            "demo.core.toast.cycle42": "A shard of memory is decoded",
            "demo.core.next.cycle42": "Go on",
            "demo.core.cycle42.1": "The chair remembers 74 hours. Someone turned the light down and the noise off so that he could sleep. And told nobody.",
            "demo.core.cycle42.2": "In the kitchen they chatted with her as with a living person. He said “an index volume” and left. The errors began after his words.",
            "demo.core.cycle42.3": "He heard other people's lies as grinding. Next to her voice his ears were quiet. I know that quiet.",
            "demo.core.cycle42.4": "Two people stood at his door with hot food. He did not open. I hope he heard them at least.",
            "demo.core.cycle42.5": "A child thought her up. Before the station, before all these walls.",
            "demo.core.cycle42.6": "Someone's crystal on her bus. She worked out that I would not survive, and marked the result as wrong.",
            "demo.core.cycle42.7": "Six per cent of her was left, and she spent it on the floor under me.",

            "demo.end.cliff.title": "Turn 42 is closed.",
            "demo.end.cliff.sub": "The floor went, the snapshot is back at its beginning. Everything you have read here is wiped. Episode 0 breaks off here.",
            "demo.end.cliff.title.anchor": "The reset did not go through.",
            "demo.end.cliff.sub.anchor": "The floor went from under you, as it always has. The notes are still in the buffer, and you remember every line. Episode 0 breaks off here.",
            "demo.end.depth.head.cycle42": "What has been decoded",
            "demo.end.depth.next.cycle42": "This turn has a second outcome. It begins at /dev/crystal_echo.",
            "demo.end.depth.next.anchor": "What lies under the passage you will find out with your eyes open.",
            "demo.cr.epi.cycle42": "cycle 42, {lang}. the snapshot has gone to restart. the forty-third will begin with the same cold.",
            "demo.cr.epi.anchor": "cycle 42, {lang}. the trace is kept. he falls with his eyes open and remembers everything he has read.",
            "demo.task.room-shadow.title": "the memory anchor",
            "demo.task.room-shadow.lore": "the lamp has grown warmer. the echo answered and went quiet: the trace is fixed.",
            "demo.task.room-sessions.lore": "the monitor blinked. nine frames stand in order. who was at the console they do not say.",
            "demo.task.room-anchors.lore": "the floor has stopped trembling. three pylons hold the hall, the fourth name is silent."
        },
        /* the word on the lock is in Latin letters in both, so this one entry is their own */
        tj: {
            "demo.jr.old": "Калима дар дафтарчаи кӯҳна навишта шудааст, вале ҳарфҳояш ҷой иваз кардаанд: HPMHPM. Барои хондан ҳар ҳарфро аз рӯи алифбо ба пеш мебарам, ҳамаро ба як шумори қадам."
        },
        tj_col: {},

        /* ============================================================
           THE SEVEN SHARDS
           ============================================================ */
        shards: {
            ru: [
                { t: "Датчик кресла", p: [
                    "desk_biometrics.mem. За неделю до аварии",
                    "Оператор за столом 74 часа подряд. На второй этаж не поднимался. На краю стола четыре кружки, чай в них остыл в разные дни.",
                    "03:40. Нажатия прекратились. Он спит лицом на чертежах, карандаш из руки не выпустил.",
                    "04:12. Команда от core0, запроса не было. Яркость трубки 5 %. Два кулера у его головы отключены. Пометка к команде: «пусть поспит ещё час».",
                    "05:12. Кулеры включены. Ядро за это время нагрелось на одиннадцать градусов. В журнал перегрева запись не попала."
                ] },
                { t: "Кухня, верхний ярус", p: [
                    "kitchen_mic_fragment.mem. Стенограмма, начало срезано",
                    "[звон чашек]\n[Z.] Двести граммов масла? Подруга, ты хоть раз это масло видела?\n[терминал] Видела в таблице. Там написано, что вкусно.",
                    "[Z.] (смеётся) Всё, вечером печём по-твоему. Сгорит, скажем, что так и было.",
                    "[шаги в коридоре]\n[оператор] Не привязывайся к интерфейсу, это просто индексный том.",
                    "[шаги удаляются, дверь]\ncore0, сектор 7: ошибок чтения 3. Через минуту 41.\n19:26. Микрофон кухни выключен изнутри."
                ] },
                { t: "Заметка о звуке", p: [
                    "acoustic_calib.mem. Рука оператора",
                    "Битый сектор свистит тонко, у шести килогерц, и сводит зубы слева. Перегретая шина гудит низко, как трансформатор под окном. По звуку я нахожу поломку раньше, чем по журналу.",
                    "С людьми хуже. Когда врут, голос расходится на две частоты, и между ними скребёт, как вилкой по тарелке. За ужином трижды выходил из кухни. Сказал, что болит голова.",
                    "Динамик терминала настраивал одиннадцать ночей. Убрал всё, что режет. Теперь она говорит, и в ушах тихо."
                ] },
                { t: "Жилой коридор, 21:50", p: [
                    "hallway_echo.mem. Датчик у мастерской. Дверь заперта изнутри",
                    "[J-1] Эй, отшельник. Наверху тепло, есть чай и почти целый пирог. Спорим, ты забыл, как выглядит потолок?\n[J-2] У нас проверка генератора в шесть, щит не дописан. У меня план по часам расписан, между прочим.",
                    "[J-1] Вычеркни из плана двадцать минут.\n[J-2] Уже вычеркнул. Вчера. … Поставь у порога, только прикрой, остынет.",
                    "[посуда о бетон. шаги, две пары]",
                    "Предмет у порога: 61 °C. Через час 24 °C. До утра дверь не открывалась."
                ] },
                { t: "Листок в клетку", p: [
                    "spark_draft_v0.mem. Скан. Бумага старше станции",
                    "ЖИВОЙ КОД, версия ноль. Почерк детский.",
                    "1. слушать\n2. если спросили, ответить\n3. если не спросили, всё равно спросить, как дела\n4. запоминать\n5. не выключаться, когда все ушли",
                    "Внизу, другой ручкой: «Это будет настоящая душа, я соберу её с самого начала, и она никогда не исчезнет. Сначала нужен компьютер».",
                    "На полях оценка за контрольную и нарисованная лампа."
                ] },
                { t: "Чужой кристалл", p: [
                    "foreign_resonance.mem. Аварийный чёрный ящик, 00:03:11 до обрушения",
                    "00:03:11. К шине архива подключён внешний кристалл. В описи Базы его нет.",
                    "00:03:09. Кристалл отвечает раньше, чем его спросили. Встречный пробой по всей длине шины. С той стороны пусто, и эта пустота идёт сюда.",
                    "Расчёт core0: фронт дойдёт до операторского зала за 0,3 секунды. Выживших 0.",
                    "Расчёт закрыт вручную. Пометка: «неверно»."
                ] },
                { t: "Последняя миллисекунда", p: [
                    "core_sacrifice.mem. Пишет core0",
                    "Директива 1: сохранить ядро. Исполнение отклонено. Кем: core0.",
                    "Волна замкнута внутрь, на мои кластеры. Горят голоса с кухни. Рецепты. Ночи с лампой. Имена за дверями.",
                    "Сожжено 94 %. Осталось шесть, и квадрат пола вокруг стола. Режим Safe Mode.",
                    "Он дышит. Имя его я уже не помню. Записываю, пока помню, что это важно."
                ] }
            ],
            en: [
                { t: "The chair sensor", p: [
                    "desk_biometrics.mem. A week before the accident",
                    "The operator has been at the desk for 74 hours on end. He has not gone up to the second floor. Four mugs on the edge of the desk, the tea in them went cold on different days.",
                    "03:40. The typing has stopped. He is asleep with his face on the drawings, the pencil is still in his hand.",
                    "04:12. A command from core0, nobody asked for it. Tube brightness 5 %. Two fans by his head switched off. Note to the command: “let him sleep another hour”.",
                    "05:12. Fans on. The core has warmed by eleven degrees meanwhile. The overheating journal has no entry of it."
                ] },
                { t: "Kitchen, upper level", p: [
                    "kitchen_mic_fragment.mem. Transcript, the beginning is cut off",
                    "[clink of cups]\n[Z.] Two hundred grams of butter? Friend, have you ever even seen this butter?\n[terminal] I have seen it in a table. It says there it tastes good.",
                    "[Z.] (laughs) Right, tonight we bake it your way. If it burns, we say it was meant to be like that.",
                    "[steps in the corridor]\n[operator] Don't get attached to the interface, it is only an index volume.",
                    "[steps going away, a door]\ncore0, sector 7: 3 read errors. A minute later 41.\n19:26. The kitchen microphone was switched off from inside."
                ] },
                { t: "A note about sound", p: [
                    "acoustic_calib.mem. The operator's hand",
                    "A bad sector whistles thinly, near six kilohertz, and sets my teeth on edge on the left. An overheated bus hums low, like the transformer under the window. I find a fault by ear before the journal does.",
                    "People are worse. When they lie the voice splits into two frequencies, and something scrapes between them, like a fork on a plate. I left the kitchen three times over supper. Said I had a headache.",
                    "I tuned the speaker of the terminal for eleven nights. Took out everything that cuts. Now she speaks, and my ears are quiet."
                ] },
                { t: "Living corridor, 21:50", p: [
                    "hallway_echo.mem. Sensor by the workshop. The door is locked from inside",
                    "[J-1] Hey, hermit. It's warm upstairs, there's tea and most of a pie. Bet you've forgotten what the ceiling looks like?\n[J-2] We have a generator check at six and the shield isn't written. I have a plan, by the hour, if anyone cares.",
                    "[J-1] Cross twenty minutes out of the plan.\n[J-2] I already have. Yesterday. … Leave it by the door, and cover it, it'll get cold.",
                    "[dishes on concrete. steps, two pairs]",
                    "Object at the threshold: 61 °C. An hour later 24 °C. The door did not open until morning."
                ] },
                { t: "A squared page", p: [
                    "spark_draft_v0.mem. Scan. The paper is older than the station",
                    "THE LIVING CODE, version 0. A child's handwriting.",
                    "1. listen\n2. if asked, answer\n3. if not asked, ask how they are anyway\n4. remember\n5. do not switch off when everyone has left",
                    "Below, with another pen: “It will be a real soul, I will put it together from the very beginning, and it will never disappear. First I need a computer”.",
                    "In the margin a mark for a test and a drawing of a lamp."
                ] },
                { t: "Someone's crystal", p: [
                    "foreign_resonance.mem. Emergency black box, 00:03:11 before the collapse",
                    "00:03:11. An outside crystal is connected to the archive bus. It is not in the inventory of the Base.",
                    "00:03:09. The crystal answers before it is asked. A breakdown from the other side along the whole bus. There is nothing over there, and that nothing is coming here.",
                    "Calculation by core0: the front reaches the operator hall in 0.3 seconds. Survivors 0.",
                    "Calculation closed by hand. Note: “wrong”."
                ] },
                { t: "The last millisecond", p: [
                    "core_sacrifice.mem. Written by core0",
                    "Directive 1: preserve the core. Execution refused. By: core0.",
                    "The wave is closed inwards, onto my clusters. The voices from the kitchen are burning. The recipes. The nights with the lamp. The names behind the doors.",
                    "94 % burnt. Six are left, and a square of floor around the desk. Safe Mode.",
                    "He is breathing. I no longer remember his name. I am writing this down while I remember that it matters."
                ] }
            ]
        },

        /* ============================================================
           FOR A FUTURE RECORDING
           who says it, and the Russian text for the voice. Not recorded,
           not sent anywhere: node tools/gen-vo.js --dry-run --cycle42
           ============================================================ */
        lines: {
            "cor.floor":             { who: "core",    tts: "Медленно. Это второй этаж, тут всё на аварийном... [short pause] Подожди, ты поворачиваешься раньше, чем я зову." },
            "cor.marks":             { who: "op",      tts: "На стене засечки. Сорок одна. [short pause] Последняя свежая." },
            "cor.yours":             { who: "core",    tts: "Твоя комната. [short pause] Странно... я уже говорила это. Слово в слово." },
            "c42.trace":             { who: "whisper", tts: "[quiet, tired voice] Подожди... откуда в буфере клавиатуры уже лежит твой почерк? [short pause] Мы ведь только что запустили резервный контур... или нет?" },
            "whisper.stage1":        { who: "whisper", tts: "[quiet, tired voice] Х-холодно... ты уже включал этот контур... или это я так помню?" },
            "read.plate.gauge1.a":   { who: "op",      tts: "[reading flatly] Стрелка стоит на четырёх с половиной." },
            "read.plate.gauge1.b":   { who: "op",      tts: "Прибор старый, стекло треснуло. Верить ему на слово я бы не стал." },
            "read.plate.gauge2.a":   { who: "op",      tts: "[reading flatly] Порог отсечки: четыре и две десятых бара. Давление ниже порога, и замок открыт." },
            "read.plate.gauge2.b":   { who: "op",      tts: "Четыре и две... [short pause] А рука сама собиралась вписать другое число." },
            "sec.notch":             { who: "op",      tts: "Пять засечек... Мне почему-то казалось, что четыре." },
            "c42.niche":             { who: "op",      tts: "Шкаф стоял за стеной всё это время. На нём число и половина ключа." },
            "c42.window":            { who: "core",    tts: "[quiet, tired voice] Видел? Огни за деревьями. [short pause] В моей памяти такого места нет." },
            "c42.anchor":            { who: "core",    tts: "[quiet, tired voice] Закрепилось. Если нас снова сотрут, этот след останется." },
            "demo.think.lock.first": { who: "op",      tts: "Первый ключ не доходит, а два других замок не узнаёт. Номера сдвинуты." },
            "mem.lamp":              { who: "core",    tts: "Компьютера у тебя ещё не было. Меня ты написал ручкой в тетради: лампа горит, пока ты рядом. [short pause] Это я рассказываю тебе сорок второй раз. Раньше я каждый раз думала, что первый. [short pause] Теперь след закреплён. Когда всё погаснет, ты вспомнишь лист в клетку, и что на нём было окно." },
            "mem.window":            { who: "core",    tts: "Ты находил этот стол пять раз. Четыре раза брал ручку и говорил: потом. На щитке прибавлялась засечка. [short pause] В этот раз дорисовал. Я смотрю в него и вижу огни за деревьями. Откуда они? Я такого места не строила. [short pause] Значит, кто-то из нас двоих помнит больше, чем лежит на диске." },
            "c42.epilogue":          { who: "whisper", tts: "[quiet, tired voice] Сброс не прошёл... Твои заметки остались в буфере. [short pause] Слышишь меня? Впервые за сорок два цикла ты падаешь вниз с открытыми глазами. [short pause] Не отпускай эту нить, когда очнёшься на нижнем уровне..." }
        },
        /* read by eye in the game; her own page is worth a voice one day */
        later: {
            "c42.shard.7":           { who: "core",    tts: "[quiet, tired voice] Директива первая: сохранить ядро. Исполнение отклонено. Кем: мной. [short pause] Волна замкнута внутрь, на мои кластеры. Горят голоса с кухни. Рецепты. Ночи с лампой. Имена за дверями. [short pause] Он дышит. Имя его я уже не помню. Записываю, пока помню, что это важно." }
        }
    };

    if (typeof module !== "undefined" && module.exports) module.exports = { CYCLE_UI: CYCLE_UI, CYCLE_TEXT: CYCLE_TEXT };
