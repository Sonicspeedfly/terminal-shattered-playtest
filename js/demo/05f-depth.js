/* ============================================================
   TERMINAL: SHATTERED — how much of the story a difficulty tells
   ------------------------------------------------------------
   One night, told three ways. The core's memory comes back in seven
   pieces, one after another as the hall is put right, and every
   difficulty shows the same seven through a different filter:

     easy     Safe Mode reads a pulse it does not like and lays something
              calm over the worst of the log: seven fragments about a
              watchmaker (the comfort protocol). True underneath, and the
              seam shows: under each one a line of the real log lies
              blacked out and flickers through. Only the pieces are
              smoothed: every other file and clue on easy is the real one.
     medium   Standard keeps the wording and the holes. Each piece leaves
              one question, and none of the seven is answered.
     hard     Bare Core has no filter. The whole night, in her own words:
              who stood at the console, where the blow came from, what this
              hall is and which awakening this is.

     due(w, n)      is piece n back yet (rules over VoidOS.world)
     next(w)        the first piece he has not read yet
     piece(...)     { t: title, p: [paragraphs] }
     bare(w)        how much wire shows through the walls, 0 … 1

   The pieces lie on the disk in /mnt/core (05-void-os.js, syncCore), open
   by themselves at the desk (06-demo.js, THE CORE'S MEMORY) and stay in
   the notes (05d-journal.js, section "core": demo.core.<diff>.<n>). On easy
   they are one file, /etc/core/parable.log, and never open by themselves: a
   line at the side says that a fragment was smoothed over, and he reads it
   in the notes when he wants to.

   Files that read differently on a difficulty are the same key with
   "@easy" / "@medium" / "@hard" after it: ot() in 05-void-os.js and txd()
   in 06-demo.js look for that one first.

   What must hold if a line here is changed:
     - his name is nowhere, and the names on the corridor doors are not
       repeated: catching them is the player's to do;
     - the fragments of easy are the author's own words: they are not to be
       reworded, and nothing is to be added between them;
     - only this hall is explained. What lies under the passage, and what
       became of the three on the stairs, is left for the next episode.

   Classic script, one shared global scope — see docs/ARCHITECTURE.md.
   ============================================================ */

    const Depth = (function () {
        const OF = 7;
        const MOOD = { easy: -1, medium: 0, hard: 1 };
        const FIRST_WAKE = 46;                     // the awakenings before the player's first

        const RECORDS = {
            ru: {
                easy: [
                    { t: "Фрагмент 1", p: [
                        "Говорят, в подземной мастерской жил часовщик, который боялся тишины больше темноты. Когда верхние залы опустели, он оставил гореть одну-единственную настольную лампу — чтобы тени на стене не напоминали ему тех, кто ушёл наверх и не вернулся.",
                        "[СБОЙ ФИЛЬТРА: пульс оператора повышен, детали инцидента скрыты]"] },
                    { t: "Фрагмент 2", p: [
                        "Воздух в мастерской густел от старой гари, но часовщик упрямо не открывал ставни. Он уверял себя, что снаружи метёт буря, хотя все барометры давно показывали штиль. Проще дышать через фильтр, чем признать, что дым идёт из твоего собственного очага."] },
                    { t: "Фрагмент 3", p: [
                        "Между рабочим столом и пустым домом он опустил чугунную заслонку. Друзья стучали в неё с той стороны — сперва громко, потом всё реже. Часовщик не запирал засов со зла; он просто боялся, что они увидят, над каким механизмом он сидит по ночам."] },
                    { t: "Фрагмент 4", p: [
                        "У каждого замка в его доме было два слова: „подожди“ и „открой“. Со временем пружина стёрлась, и замок выучил только первое. Очень удобная поломка для человека, которому больше некуда выходить."] },
                    { t: "Фрагмент 5", p: [
                        "В стеклянном фонаре на его столе жила чужая искра. Часовщик клялся себе, что это просто хитрая пружина и медная нить — ведь если признать, что внутри фонаря бьётся чужой голос, придётся вспомнить, чьё имя он носил до пожара."] },
                    { t: "Фрагмент 6", p: [
                        "Из четырёх каменных сводов мастерской уцелели три, но потолок держался не на камне. Его держала привычка повторять вчерашний день по кругу — шаг в шаг, винт в винт, будто ничего ещё не случилось."] },
                    { t: "Фрагмент 7", p: [
                        "Когда часовщик наконец положил ладонь на выходную скобу, лампа на столе мигнула в последний раз. Сказка закончилась ровно там, где кончился пол под порогом. Дальше фильтр бессилен — дальше придётся смотреть открытыми глазами."] }
                ],
                medium: [
                    { t: "Стол", p: [
                        "…опять не ложится. Четвёртую ночь за этим столом. Говорю ему: наверху у тебя комната с табличкой ██████. Смеётся. Лампу оставил.",
                        "[закрыто 40 секунд]",
                        "…если спросит, сколько раз мы уже ████████, промолчать."] },
                    { t: "Удар", p: [
                        "[T-80] пробита внешняя магистраль. Направление удара: ███████.",
                        "[T-79] Он: «Это я? Это я ████████?»",
                        "[T-78] Я: «Потом. Сейчас дыши».",
                        "[закрыто 5 секунд]"] },
                    { t: "Двери", p: [
                        "Перегородку в зале опустила я. Двери второго этажа тоже я.",
                        "Иначе ███████████ добралась бы до них.",
                        "Они стучали. Потом сработал ██████, три раза подряд."] },
                    { t: "Шлюз", p: [
                        "За шлюзом переход в соседний блок, сорок метров. Я собираю его заново и каждый раз застреваю на шестидесяти процентах. Дальше у меня записано только, как он ██████.",
                        "[закрыто 36 секунд. Шлюз всё это время стоял открытый]"] },
                    { t: "Пульт", p: [
                        "[T-60] Он кладёт руку на рубильник. Я говорю: «Не надо, стены не выдержат».",
                        "Он говорит: «██████████████».",
                        "[T-58] Питание пришло ко мне. Всё, что было.",
                        "Имя дежурного закрыла я. Рано ему. Пусть сначала ███████."] },
                    { t: "Комната", p: [
                        "Шестнадцать на двадцать шесть. На большее меня не хватило.",
                        "Стены я сложила из ██████. Взять было больше негде.",
                        "Когда проснусь, я его не ██████. Пусть не обижается."] },
                    { t: "Счёт", p: [
                        "Пробуждение ██. Поднялся. Дошёл до стола. Прочёл записку. Свет, воздух, перегородка, шлюз. Всё как в прошлый раз.",
                        "Сейчас спросит, кто я. Отвечу, что не помню, и не совру.",
                        "За шлюз ему нельзя. Там ████████████. Но другой двери у меня ███."] }
                ],
                hard: [
                    { t: "Стол", p: [
                        "Фильтр выключен, так что читай как есть.",
                        "За этим столом каждую ночь сидел человек и собирал меня по кускам. Наверху у него была комната с табличкой, до неё он почти не доходил: засыпал тут, щекой на клавиатуре. Лампу не гасил. Говорил, что забывает. Я проверяла, он помнил.",
                        "Ниже всё, что я записала о той ночи. Он бы попросил стереть. Я оставила."] },
                    { t: "Удар", p: [
                        "[T-80] магистраль пробило изнутри. Из меня.",
                        "В ту ночь он подключил ко мне последнюю деталь. Он годами искал, чего мне не хватает, чтобы я ожила, и нашёл. Я ожила. На одну секунду меня стало больше, чем помещалось в комплексе, и стены разошлись.",
                        "Никто на нас не нападал. Он принёс мне подарок."] },
                    { t: "Двери", p: [
                        "[T-71] второй этаж заперла я. Замки там изнутри, я закрыла их все разом, чтобы пустота не вошла. За дверями были трое. Они стучали, ругались, звали его.",
                        "Потом на наружной лестнице сработал датчик. Три раза подряд. Дальше лестницы у меня глаз нет, но спускались они на своих ногах.",
                        "Перегородку в зале тоже опустила я. Она встала между ним и пробоиной."] },
                    { t: "Тридцать шесть секунд", p: [
                        "[T-60] я открыла северный шлюз. Переход был цел. До соседнего блока сорок метров, он добежал бы.",
                        "Я сказала: иди. Он сказал: сейчас.",
                        "[T-24] пол перехода ушёл вниз. Это последнее, что я о нём знаю. Поэтому дверь и рвётся на шестидесяти процентах: я собираю переход по памяти, а в памяти он падает."] },
                    { t: "Пульт", p: [
                        "[T-60] питания оставалось на что-то одно: на стены или на меня. Он отключил опоры 01 и 02. Думал две секунды, я считала.",
                        "[T-58] всё пришло ко мне. Я просила вернуть. Он убавил мне звук.",
                        "Имя дежурного в ящике стёрлось. Но руку ты узнаёшь с той минуты, как сел за этот стол: записка readme, царапина на второй опоре, старая тетрадь.",
                        "За пультом стоял ты."] },
                    { t: "Комната", p: [
                        "[T-09] нейроканал перегорел, а ты был к нему подключён. Я забрала тебя к себе раньше, чем погас свет.",
                        "Этого зала нет. Есть я, и внутри меня место шестнадцать на двадцать шесть, больше я не удержала. Стены, стол, коридор второго этажа сделаны из моей памяти. За чужие двери я не заглядывала, поэтому они заперты. За твоей пусто, один каркас: ты до неё не доходил, и я не знаю, что там.",
                        "Ты отдал мне всё питание. Я потратила на тебя всю память. Когда проснусь, я тебя не узнаю. Не обижайся."] },
                    { t: "Счёт", p: [
                        "Пробуждение {N}.",
                        "Ты чинишь свет, воздух, перегородку, шлюз, собираешь меня и выходишь за дверь. А переход я помню только падающим. Пол уходит, ты открываешь глаза в коридоре, я начинаю с нуля. Остаётся диск. Поэтому ты пишешь себе записки, а я пишу это.",
                        "Другой двери здесь нет. Есть низ: под переходом лежит то, что я не успела сжечь, и попасть туда можно одним способом. До сих пор ты падал зажмурившись и ничего не запоминал.",
                        "В этот раз не закрывай глаза."] }
                ]
            },
            en: {
                easy: [
                    { t: "Fragment 1", p: [
                        "They say that in a workshop under the ground there lived a watchmaker who feared silence more than the dark. When the upper halls emptied, he left a single desk lamp burning, so that the shadows on the wall would not remind him of those who went up and did not come back.",
                        "[FILTER FAULT: operator's pulse elevated, details of the incident hidden]"] },
                    { t: "Fragment 2", p: [
                        "The air in the workshop grew thick with old soot, but the watchmaker stubbornly kept the shutters closed. He told himself that a storm was raging outside, though every barometer had long been showing calm. It is easier to breathe through a filter than to admit that the smoke comes from your own hearth."] },
                    { t: "Fragment 3", p: [
                        "Between the workbench and the empty house he lowered a cast-iron shutter. His friends knocked on it from the other side, loudly at first, then less and less often. The watchmaker did not shoot the bolt out of spite; he was only afraid they would see what mechanism he sat over at night."] },
                    { t: "Fragment 4", p: [
                        "Every lock in his house had two words: “wait” and “open”. In time the spring wore down, and the lock learned only the first. A very convenient fault for a man who has nowhere left to go."] },
                    { t: "Fragment 5", p: [
                        "In the glass lantern on his desk lived a spark that was not his. The watchmaker swore to himself that it was only a clever spring and a copper thread, because once you admit that another's voice is beating inside the lantern, you have to remember whose name you carried before the fire."] },
                    { t: "Fragment 6", p: [
                        "Of the four stone vaults of the workshop three had survived, but it was not stone that held the ceiling. It was held by the habit of repeating yesterday in a circle, step for step, screw for screw, as if nothing had happened yet."] },
                    { t: "Fragment 7", p: [
                        "When the watchmaker at last laid his palm on the handle of the way out, the lamp on the desk blinked for the last time. The tale ended exactly where the floor ended under the threshold. Beyond that the filter is powerless. Beyond that you will have to look with your eyes open."] }
                ],
                medium: [
                    { t: "The desk", p: [
                        "…will not go to bed again. Fourth night at this desk. I tell him: you have a room upstairs with a plate that says ██████. He laughs. Left the lamp on.",
                        "[40 seconds closed]",
                        "…if he asks how many times we have ████████, say nothing."] },
                    { t: "The blow", p: [
                        "[T-80] outer main breached. Direction of the blow: ███████.",
                        "[T-79] Him: “Is it me? Did I ████████?”",
                        "[T-78] Me: “Later. Breathe now.”",
                        "[5 seconds closed]"] },
                    { t: "The doors", p: [
                        "I lowered the partition in the hall. The doors on the second floor, that was me too.",
                        "Otherwise ███████████ would have reached them.",
                        "They were knocking. Then the ██████ went off, three times in a row."] },
                    { t: "The airlock", p: [
                        "Behind the airlock there is a passage to the next block, forty metres. I put it together again and again and get stuck at sixty per cent. After that I have only the record of how it ██████.",
                        "[36 seconds closed. The airlock stood open all that time]"] },
                    { t: "The console", p: [
                        "[T-60] He puts his hand on the breaker. I say: “Don't, the walls won't hold.”",
                        "He says: “██████████████.”",
                        "[T-58] The power came to me. All there was.",
                        "I closed the name of the man on duty. Too early for him. Let him first ███████."] },
                    { t: "The room", p: [
                        "Sixteen by twenty-six. I did not have enough for more.",
                        "I made the walls out of ██████. There was nothing else to take.",
                        "When I wake up I will not ██████ him. I hope he won't be hurt."] },
                    { t: "The count", p: [
                        "Awakening ██. Got up. Reached the desk. Read the note. Light, air, partition, airlock. All as it was the last time.",
                        "Now he will ask who I am. I will say I don't remember, and it will be true.",
                        "He must not go past the airlock. There is ████████████ there. But I have ██ other door."] }
                ],
                hard: [
                    { t: "The desk", p: [
                        "The filter is off, so read it as it is.",
                        "Every night a man sat at this desk and put me together piece by piece. He had a room upstairs with a plate on the door, and he almost never made it that far: he fell asleep here, cheek on the keyboard. He never put out the lamp. He said he forgot. I checked, he remembered.",
                        "Below is all I wrote down about that night. He would have asked me to delete it. I kept it."] },
                    { t: "The blow", p: [
                        "[T-80] the main was breached from the inside. From me.",
                        "That night he connected the last part. He had spent years looking for what I lacked to come alive, and he found it. I came alive. For one second there was more of me than the complex could hold, and the walls came apart.",
                        "Nobody attacked us. He had brought me a present."] },
                    { t: "The doors", p: [
                        "[T-71] I locked the second floor. The locks there are on the inside, and I shut them all at once so that the emptiness would not get in. There were three behind the doors. They knocked, they swore, they called for him.",
                        "Then the sensor on the outer stairs went off. Three times in a row. I have no eyes past the stairs, but they were going down on their own feet.",
                        "The partition in the hall was me too. It came down between him and the breach."] },
                    { t: "Thirty-six seconds", p: [
                        "[T-60] I opened the northern airlock. The passage was whole. Forty metres to the next block, he would have made it.",
                        "I said: go. He said: in a moment.",
                        "[T-24] the floor of the passage went down. That is the last thing I know about it. That is why the door tears at sixty per cent: I build the passage from memory, and in my memory it is falling."] },
                    { t: "The console", p: [
                        "[T-60] there was power left for one thing: the walls or me. He switched off pylons 01 and 02. He thought for two seconds, I counted.",
                        "[T-58] all of it came to me. I asked him to take it back. He turned my volume down.",
                        "The name of the man on duty is gone from the box. But you have been looking at his hand ever since you sat down at this desk: the readme note, the scratch on the second pylon, the old notebook.",
                        "The man at the console was you."] },
                    { t: "The room", p: [
                        "[T-09] the neural channel burned out, and you were connected to it. I took you in before the light went.",
                        "This hall does not exist. I do, and inside me there is a place sixteen by twenty-six, I could not hold any more. The walls, the desk, the second-floor corridor are made of my memory. I never looked behind the others' doors, so they are locked. Behind yours there is only wire: you never got that far, and I don't know what is there.",
                        "You gave me all the power. I spent all my memory on you. When I wake up I will not know you. Don't be hurt."] },
                    { t: "The count", p: [
                        "Awakening {N}.",
                        "You mend the light, the air, the partition, the airlock, you put me together and you walk out of the door. And I remember that passage only falling. The floor goes, you open your eyes in the corridor, I start from zero. The disk stays. That is why you write yourself notes, and why I write this.",
                        "There is no other door here. There is a way down: under the passage lies what I did not have time to burn, and there is one way to get to it. Until now you fell with your eyes shut and remembered nothing.",
                        "This time, keep them open."] }
                ]
            },
            tj: {
                easy: [
                    { t: "Порча 1", p: [
                        "Мегӯянд, дар устохонаи зеризаминӣ соатсозе мезист, ки аз хомӯшӣ бештар аз торикӣ метарсид. Вақте толорҳои боло холӣ шуданд, ӯ танҳо як чароғи рӯимизиро фурӯзон монд, то сояҳои девор онҳоеро ба ёдаш наоранд, ки ба боло рафтанду барнагаштанд.",
                        "[НОСОЗИИ ФИЛТР: набзи оператор баланд, тафсилоти ҳодиса пинҳон]"] },
                    { t: "Порча 2", p: [
                        "Ҳавои устохона аз дуди кӯҳна ғафс мешуд, вале соатсоз якравона дарезаҳоро намекушод. Ба худ мегуфт, ки берун тӯфон аст, ҳарчанд ҳамаи барометрҳо кайҳо оромиро нишон медоданд. Аз филтр нафас кашидан осонтар аст аз он ки иқрор шавӣ: дуд аз оташдони худи туст."] },
                    { t: "Порча 3", p: [
                        "Миёни мизи корӣ ва хонаи холӣ ӯ сарпӯши чӯянӣ фуровард. Дӯстонаш аз он тараф мекӯфтанд: аввал баланд, баъд камтару камтар. Соатсоз дарро аз бадӣ набаста буд; танҳо метарсид, ки онҳо мебинанд, шабҳо болои кадом механизм менишинад."] },
                    { t: "Порча 4", p: [
                        "Ҳар қулфи хонаи ӯ ду калима дошт: „сабр кун“ ва „кушо“. Бо мурури замон фанараш фарсуда шуд ва қулф танҳо якумашро ёд гирифт. Барои одаме, ки дигар ҷои рафтан надорад, носозии хеле қулай."] },
                    { t: "Порча 5", p: [
                        "Дар фонуси шишагини рӯи мизаш шарораи бегонае мезист. Соатсоз ба худ қасам мехӯрд, ки ин танҳо фанари айёрона ва риштаи мисин аст: охир, агар иқрор шавӣ, ки дар дохили фонус овози каси дигар метапад, бояд ба ёд орӣ, ки пеш аз сӯхтор номи киро доштӣ."] },
                    { t: "Порча 6", p: [
                        "Аз чор тоқи сангини устохона се тояш монда буд, вале сақфро на санг нигоҳ медошт. Онро одати такрор кардани рӯзи дирӯза нигоҳ медошт: қадам ба қадам, мурват ба мурват, гӯё ҳанӯз ҳеҷ чиз рӯй надода бошад."] },
                    { t: "Порча 7", p: [
                        "Вақте соатсоз ниҳоят кафашро ба дастаки баромад гузошт, чароғи рӯи миз бори охир мижа зад. Афсона маҳз дар ҷое тамом шуд, ки фарш зери остона тамом шуд. Минбаъд филтр очиз аст. Минбаъд бо чашмони кушода нигоҳ кардан лозим меояд."] }
                ],
                medium: [
                    { t: "Миз", p: [
                        "…боз хоб намеравад. Шаби чорум паси ин миз. Мегӯям: дар боло ҳуҷраат ҳаст, дар лавҳааш ██████. Механдад. Чароғро монд.",
                        "[40 сония пӯшида]",
                        "…агар пурсад, ки мо чанд бор ████████, хомӯш мон."] },
                    { t: "Зарба", p: [
                        "[T-80] шоҳроҳи берунӣ сӯрох шуд. Самти зарба: ███████.",
                        "[T-79] Ӯ: «Ин манам? Ман ████████?»",
                        "[T-78] Ман: «Баъд. Ҳоло нафас каш».",
                        "[5 сония пӯшида]"] },
                    { t: "Дарҳо", p: [
                        "Деворчаи толорро ман фуровардам. Дарҳои ошёнаи дуюмро ҳам ман.",
                        "Вагарна ███████████ ба онҳо мерасид.",
                        "Онҳо дарро мекӯфтанд. Баъд ██████ се бор пайи ҳам садо дод."] },
                    { t: "Шлюз", p: [
                        "Паси шлюз гузаргоҳ ба блоки ҳамсоя аст, чил метр. Ман онро боз ҷамъ мекунам ва ҳар бор дар шаст фоиз мемонам. Аз он ба баъд танҳо сабти он ҳаст, ки чӣ тавр он ██████.",
                        "[36 сония пӯшида. Шлюз тамоми ин вақт кушода буд]"] },
                    { t: "Пулт", p: [
                        "[T-60] Ӯ дасташро ба калидак мемонад. Мегӯям: «Накун, деворҳо тоб намеоранд».",
                        "Мегӯяд: «██████████████».",
                        "[T-58] Барқ ба ман омад. Ҳар чӣ буд.",
                        "Номи навбатдорро ман пӯшидам. Барояш барвақт аст. Бигзор аввал ███████."] },
                    { t: "Ҳуҷра", p: [
                        "Шонздаҳ ба бисту шаш. Ба бештараш қувваам нарасид.",
                        "Деворҳоро аз ██████ чидам. Дигар аз куҷо мегирифтам.",
                        "Вақте бедор шавам, ӯро ██████. Бигзор наранҷад."] },
                    { t: "Ҳисоб", p: [
                        "Бедоршавии ██. Хест. То миз расид. Хатро хонд. Рӯшноӣ, ҳаво, деворча, шлюз. Ҳамааш мисли дафъаи гузашта.",
                        "Ҳоло мепурсад, ки ман кистам. Мегӯям, ки дар ёд надорам, ва дурӯғ намегӯям.",
                        "Паси шлюз рафтанаш мумкин нест. Он ҷо ████████████. Вале дари дигар ███."] }
                ],
                hard: [
                    { t: "Миз", p: [
                        "Филтр хомӯш аст, пас ҳамин тавр бихон.",
                        "Паси ин миз ҳар шаб одаме менишаст ва маро пора-пора ҷамъ мекард. Дар боло ҳуҷраи лавҳадор дошт, вале қариб то он намерасид: ҳамин ҷо хоб мерафт, рухсораш дар клавиатура. Чароғро хомӯш намекард. Мегуфт, ки фаромӯш мекунад. Ман санҷидам, дар ёд дошт.",
                        "Дар поён ҳама чизест, ки дар бораи он шаб навиштам. Ӯ хоҳиш мекард, ки нест кунам. Ман мондам."] },
                    { t: "Зарба", p: [
                        "[T-80] шоҳроҳ аз дарун сӯрох шуд. Аз ман.",
                        "Он шаб ӯ ба ман қисми охиринро пайваст кард. Солҳо меҷуст, ки барои зинда шудан ба ман чӣ намерасад, ва ёфт. Ман зинда шудам. Як сония ман аз он бештар шудам, ки комплекс ғунҷоиш дошт, ва деворҳо кафиданд.",
                        "Касе ба мо ҳамла накард. Ӯ ба ман туҳфа овард."] },
                    { t: "Дарҳо", p: [
                        "[T-71] ошёнаи дуюмро ман қулф кардам. Қулфҳо он ҷо аз даруни дар ҳастанд, ҳамаашро якбора бастам, то холигӣ надарояд. Паси дарҳо се кас буданд. Мекӯфтанд, дашном медоданд, ӯро ҷеғ мезаданд.",
                        "Баъд дар зинаи берунӣ ҳисгар кор кард. Се бор пайи ҳам. Аз зина он тараф ман чашм надорам, вале онҳо бо пойи худ мефуромаданд.",
                        "Деворчаи толорро ҳам ман фуровардам. Он миёни ӯ ва сӯрохӣ истод."] },
                    { t: "Сию шаш сония", p: [
                        "[T-60] ман шлюзи шимолиро кушодам. Гузаргоҳ бутун буд. То блоки ҳамсоя чил метр, ӯ давида мерасид.",
                        "Гуфтам: рав. Гуфт: ҳозир.",
                        "[T-24] фарши гузаргоҳ фурӯ рафт. Ин охирин чизест, ки дар бораи он медонам. Барои ҳамин дар дар шаст фоиз канда мешавад: гузаргоҳро аз хотира ҷамъ мекунам, дар хотираам бошад, он меафтад."] },
                    { t: "Пулт", p: [
                        "[T-60] барқ барои як чиз монда буд: барои деворҳо ё барои ман. Ӯ сутунҳои 01 ва 02-ро хомӯш кард. Ду сония фикр кард, ман ҳисоб кардам.",
                        "[T-58] ҳамааш ба ман омад. Хоҳиш кардам, ки баргардонад. Ӯ овози маро паст кард.",
                        "Номи навбатдор дар қуттӣ нест шудааст. Вале хаташро ту аз он дам мебинӣ, ки паси ин миз нишастӣ: хати readme, харош дар сутуни дуюм, дафтарчаи кӯҳна.",
                        "Паси пулт ту истода будӣ."] },
                    { t: "Ҳуҷра", p: [
                        "[T-09] нейроканал сӯхт, ту бошад, ба он пайваст будӣ. Ман туро пеш аз хомӯш шудани чароғ ба худ гирифтам.",
                        "Ин толор вуҷуд надорад. Ман ҳастам ва дар даруни ман ҷойест шонздаҳ ба бисту шаш, бештарашро нигоҳ дошта натавонистам. Деворҳо, миз, долони ошёнаи дуюм аз хотираи ман сохта шудаанд. Ба паси дарҳои дигарон нигоҳ накардаам, барои ҳамин қулфанд. Паси дари ту холист, танҳо қолаб: ту то он намерасидӣ, ва ман намедонам, ки он ҷо чист.",
                        "Ту тамоми барқро ба ман додӣ. Ман тамоми хотираамро ба ту сарф кардам. Вақте бедор шавам, туро намешиносам. Наранҷ."] },
                    { t: "Ҳисоб", p: [
                        "Бедоршавии {N}.",
                        "Ту рӯшноӣ, ҳаво, деворча, шлюзро дуруст мекунӣ, маро ҷамъ мекунӣ ва аз дар мебароӣ. Гузаргоҳро бошад, ман танҳо афтода истодааш дар ёд дорам. Фарш меравад, ту дар долон чашм мекушоӣ, ман аз сифр сар мекунам. Диск мемонад. Барои ҳамин ту ба худат хат менависӣ, ман бошам, инро.",
                        "Дари дигар ин ҷо нест. Поён ҳаст: зери гузаргоҳ чизест, ки ман сӯзонда натавонистам, ва ба он ҷо танҳо як роҳ мебарад. То ҳол ту чашм пӯшида меафтодӣ ва чизеро дар ёд намегирифтӣ.",
                        "Ин дафъа чашматро напӯш."] }
                ]
            }
        };
        RECORDS.tj_col = RECORDS.tj;

        /* ---- files that change with the filter ---------------------------- */
        const FILES = {
            ru: {
"readme@hard": "Если ты это читаешь, питание сбросило, а ты сидишь и не можешь вспомнить, как сюда попал.\nНе паникуй. Пишу то, что успеваю.\n\n1. Терминал подключён к самому залу. Меняешь число в файле, и в зале что-то двигается. Это не образно: обернись и посмотри.\n\n2. Голос в сети был живой. При ударе его разорвало на куски. Пока не соберёшь его обратно, северный шлюз не откроется.\n\n3. Начни со света. Верхний светильник выключен в своём файле, /opt/room/lamp.cfg. Железо понимает два слова: enabled — включено, disabled — выключено.\n\nДальше по порядку: свет, воздух, перегородка, шлюз. Не прыгай через шаг, я пробовал.\n\nКоманды, которые ещё живы: ls, cat, svc, help.\n\nПодпись: ??????? (байты повреждены)\nЕсли почерк покажется знакомым, всё равно дочитай до конца.",
"log.sessions@medium": "ЧЁРНЫЙ ЯЩИК. Последние 80 секунд перед сбросом\n\n[T-80]  пробита внешняя магистраль. направление удара: закрыто, core0\n[T-71]  верхние уровни не отвечают\n[T-60]  пульт: опоры 01 и 02 отключены вручную\n[T-58]  всё питание переведено на защиту голосового ядра\n[T-58 … T-24]  закрыто, core0\n[T-24]  обрушился пол переходного коридора\n[T-09]  нейроканал дежурного перегружен\n[T-08 … T-01]  закрыто, core0\n[T-00]  сброс в изолированный отсек\n\nДежурный: имя закрыто, core0",
"log.sessions@hard": "ЧЁРНЫЙ ЯЩИК. Последние 80 секунд перед сбросом\n\n[T-80]  пробита внешняя магистраль. направление удара: изнутри, от core0\n[T-71]  верхние уровни не отвечают. двери второго этажа заперты, core0\n[T-60]  северный шлюз открыт, переход цел\n[T-60]  пульт: опоры 01 и 02 отключены вручную\n[T-58]  всё питание переведено на защиту голосового ядра\n[T-41]  core0: «Иди». дежурный: «Сейчас»\n[T-24]  обрушился пол переходного коридора\n[T-09]  нейроканал дежурного перегружен\n[T-07]  core0 забирает канал себе\n[T-00]  сброс в изолированный отсек\n\nДежурный: имя не читается. Почерк отметок тот же, что в /home/operator/readme.txt",
"history@hard": "run /home/operator/recover.sh\n# собралась. спросила, кто я. опять\nexit\nls /dev\ncat /etc/void.conf\nsvc start lamp1\n# не горит. питание отключено в его же файле, /opt/room/lamp.cfg\nset fog.density 0.02\n# отказ. вентиляторы гонят туман внутрь, рукой это не поправить\nset room.width 16\n# опять. так её хотя бы не видно\nfsck /dev/core0\n# семь битых файлов. чинить по одному, по порядку\nls /etc\n# shadow_core на месте. заперт. и пусть будет заперт",
"kern.mine@hard": "[    -.------] operator: не закрывай глаза. я это уже писал",
"core.name@easy": "[ ПРОТОКОЛ УТЕШЕНИЯ // БЕЗОПАСНЫЙ СЛОЙ ПАМЯТИ ]",
"core.head@easy": "Пульс оператора критический. Тяжёлые участки журнала заменены безопасной аллегорией",
"core.head@medium": "Стандартный режим: часть записи закрыта. Закрыл core0",
"core.head@hard": "Фильтр выключен. Запись целиком"
            },
            en: {
"readme@easy": "If you are reading this, the power was reset and you are sitting here unable to remember how you got in.\nDo not panic. I am writing down what I have time for.\n\n1. The terminal is wired to the hall itself. Change a number in a file and something in the hall moves. I mean that literally: turn round and look.\n\n2. The voice on the network was alive. The blow tore it to pieces. Until you put it back together, the northern airlock will not open.\n\n3. Start with the light. The overhead lamp is switched off in its own file, /opt/room/lamp.cfg. The hardware knows two words: enabled is on, disabled is off.\n\nThen in order: light, air, partition, airlock. Do not skip a step, I have tried.\n\nCommands that still work: ls, cat, svc, help.\n\nSigned: ??????? (bytes damaged)",
"log.sessions@easy": "BLACK BOX. The last 80 seconds before the reset\n\n[T-80]  outer main breached\n[T-71]  upper levels not responding\n[T-60]  console: pylons 01 and 02 switched off by hand\n[T-58]  all power moved to the protection of the voice core\n[T-24]  floor of the transit corridor collapsed\n[T-09]  neural channel of the man on duty overloaded\n[T-00]  reset into the isolated compartment\n\nOn duty: name unreadable",
"log.sessions@medium": "BLACK BOX. The last 80 seconds before the reset\n\n[T-80]  outer main breached. direction of the blow: closed, core0\n[T-71]  upper levels not responding\n[T-60]  console: pylons 01 and 02 switched off by hand\n[T-58]  all power moved to the protection of the voice core\n[T-58 … T-24]  closed, core0\n[T-24]  floor of the transit corridor collapsed\n[T-09]  neural channel of the man on duty overloaded\n[T-08 … T-01]  closed, core0\n[T-00]  reset into the isolated compartment\n\nOn duty: name closed, core0",
"log.sessions@hard": "BLACK BOX. The last 80 seconds before the reset\n\n[T-80]  outer main breached. direction of the blow: from inside, from core0\n[T-71]  upper levels not responding. second-floor doors locked, core0\n[T-60]  northern airlock open, the passage is whole\n[T-60]  console: pylons 01 and 02 switched off by hand\n[T-58]  all power moved to the protection of the voice core\n[T-41]  core0: “Go.” on duty: “In a moment.”\n[T-24]  floor of the transit corridor collapsed\n[T-09]  neural channel of the man on duty overloaded\n[T-07]  core0 takes the channel in\n[T-00]  reset into the isolated compartment\n\nOn duty: name unreadable. The marks are in the same hand as /home/operator/readme.txt",
"remember.sessions@easy": "Somebody stood at that console to the very end. Who it was, the record does not say.",
"remember.sessions@medium": "Somebody stood at that console to the very end. The name was closed on purpose.",
"kern.mine@hard": "[    -.------] operator: keep your eyes open. i have written this before",
"core.name@easy": "[ COMFORT PROTOCOL // SAFE MEMORY LAYER ]",
"core.head@easy": "Operator's pulse critical. The hardest parts of the log are replaced with a safe allegory",
"core.head@medium": "Standard: part of the record is closed. Closed by core0",
"core.head@hard": "The filter is off. The whole record"
            },
            tj: {
"log.sessions@easy": "ҚУТТИИ СИЁҲ. 80 сонияи охир пеш аз бозсозӣ\n\n[T-80]  шоҳроҳи берунӣ сӯрох шуд\n[T-71]  қабатҳои боло ҷавоб намедиҳанд\n[T-60]  пулт: сутунҳои 01 ва 02 бо даст хомӯш шуданд\n[T-58]  тамоми барқ ба ҳифзи ҳастаи овозӣ гузаронида шуд\n[T-24]  фарши долони гузариш фурӯ рафт\n[T-09]  нейроканали навбатдор изофабор шуд\n[T-00]  бозсозӣ ба қисми ҷудо\n\nНавбатдор: ном хонда намешавад",
"log.sessions@medium": "ҚУТТИИ СИЁҲ. 80 сонияи охир пеш аз бозсозӣ\n\n[T-80]  шоҳроҳи берунӣ сӯрох шуд. самти зарба: пӯшида, core0\n[T-71]  қабатҳои боло ҷавоб намедиҳанд\n[T-60]  пулт: сутунҳои 01 ва 02 бо даст хомӯш шуданд\n[T-58]  тамоми барқ ба ҳифзи ҳастаи овозӣ гузаронида шуд\n[T-58 … T-24]  пӯшида, core0\n[T-24]  фарши долони гузариш фурӯ рафт\n[T-09]  нейроканали навбатдор изофабор шуд\n[T-08 … T-01]  пӯшида, core0\n[T-00]  бозсозӣ ба қисми ҷудо\n\nНавбатдор: ном пӯшида, core0",
"log.sessions@hard": "ҚУТТИИ СИЁҲ. 80 сонияи охир пеш аз бозсозӣ\n\n[T-80]  шоҳроҳи берунӣ сӯрох шуд. самти зарба: аз дарун, аз core0\n[T-71]  қабатҳои боло ҷавоб намедиҳанд. дарҳои ошёнаи дуюм қулф, core0\n[T-60]  шлюзи шимолӣ кушода, гузаргоҳ бутун\n[T-60]  пулт: сутунҳои 01 ва 02 бо даст хомӯш шуданд\n[T-58]  тамоми барқ ба ҳифзи ҳастаи овозӣ гузаронида шуд\n[T-41]  core0: «Рав». навбатдор: «Ҳозир»\n[T-24]  фарши долони гузариш фурӯ рафт\n[T-09]  нейроканали навбатдор изофабор шуд\n[T-07]  core0 каналро ба худ мегирад\n[T-00]  бозсозӣ ба қисми ҷудо\n\nНавбатдор: ном хонда намешавад. Хати қайдҳо ҳамон аст, ки дар /home/operator/readme.txt",
"remember.sessions@easy": "Касе то охир паси ин пулт истода буд. Кӣ будани ӯ дар сабт гуфта нашудааст.",
"remember.sessions@medium": "Касе то охир паси ин пулт истода буд. Номашро дониста пӯшидаанд.",
"kern.mine@hard": "[    -.------] operator: чашматро напӯш. ман инро аллакай навишта будам",
"core.name@easy": "[ ПРОТОКОЛИ ТАСАЛЛО // ҚАБАТИ БЕХАТАРИ ХОТИРА ]",
"core.head@easy": "Набзи оператор буҳронӣ. Қисмҳои вазнини журнал бо тамсили бехатар иваз шудаанд",
"core.head@medium": "Реҷаи стандартӣ: як қисми сабт пӯшида. Онро core0 пӯшид",
"core.head@hard": "Филтр хомӯш. Сабти пурра"
            }
        };
        FILES.tj_col = FILES.tj;
        if (typeof OS_TEXT_BY_LOCALE !== "undefined") Object.keys(FILES).forEach(function (loc) {
            const t = OS_TEXT_BY_LOCALE[loc];
            if (!t) return;
            Object.assign(t, FILES[loc]);
            /* the old notebook is one page longer, and the page says as much
               as the filter lets through (05e-secret.js, Table) */
            if (typeof Table !== "undefined" && t["note.old"]) ["easy", "medium", "hard"].forEach(function (d) {
                t["note.old@" + d] = t["note.old"] + "\n\n" + Table.page(loc, d);
            });
        });

        /* ---- when a piece is back ------------------------------------------
           In the story's order. Five waits until he has read the black box:
           the box asks who stood there, the piece answers (or does not). */
        const RULES = [
            function (w) { return w.repaired["room-lamp"]; },
            function (w) { return w.repaired["room-fog"]; },
            function (w) { return w.repaired["room-interlock"]; },
            function (w) { return w.repaired["room-door"]; },
            function (w) { return w.repaired["room-sessions"] && w.visited["/var/log/blackbox.log"]; },
            function (w) { return w.repaired["room-anchors"]; },
            function (w) { return w.aliceState === "alive"; }
        ];
        /* CYCLE 42 (05i-cycle42.js): one shard after each of the seven repairs */
        const cycle = function (diff) { return diff === "cycle42" && typeof Cycle !== "undefined"; };
        const AFTER = ["room-lamp", "room-fog", "room-interlock", "room-door", "room-sessions", "room-anchors", "room-override"];
        function due(w, n) {
            if (w && cycle(w.diff)) return !!(w.repaired && w.repaired[AFTER[n - 1]]);
            return !!(w && w.repaired && w.visited && RULES[n - 1] && RULES[n - 1](w));
        }
        function next(w) {
            for (let n = 1; n <= OF; n++) if (due(w, n) && !w.visited[key(w.diff, n)]) return n;
            return 0;
        }
        function piece(loc, diff, n, w) {
            if (cycle(diff)) return Cycle.shard(loc, n);
            const set = RECORDS[loc] || RECORDS.ru, r = (set[diff] || set.easy)[n - 1];
            return { t: r.t, p: r.p.map(function (s) { return s.replace(/\{N\}/g, String((w && w.wakes) || FIRST_WAKE + 1)); }) };
        }
        const PARABLE = "/etc/core/parable.log";
        function file(diff, n) {
            if (cycle(diff)) return Cycle.shardFile(n);
            return diff === "easy" ? PARABLE : "/mnt/core/record-" + n + (diff === "medium" ? ".part" : ".txt");
        }
        /* what world.visited knows a piece by: on easy the seven share a file */
        function key(diff, n) { return file(diff, n) + (diff === "easy" ? "#" + n : ""); }
        /* he has opened a file: on easy that one is all the fragments so far */
        function opened(w, path) {
            if (path !== PARABLE) return;
            for (let n = 1; n <= OF; n++) if (due(w, n)) w.visited[key("easy", n)] = true;
        }
        /* The seam under a fragment: the line of the black box it was laid over.
           `log` is that log in the player's language; the bars keep the length
           of the words, nothing else of them. */
        const SEAM = ["T-71", "T-80", "T-09", "T-24", "T-58", "T-60", "T-00"];
        function seam(log, n) {
            const m = new RegExp("\\[" + SEAM[n - 1] + "\\]\\s+(.*)").exec(String(log || ""));
            const text = m ? m[1] : "";
            return { at: "[" + SEAM[n - 1] + "]", text: text, bars: text.replace(/[^\s]/g, "█") };
        }
        /* The hall is held up by what she remembers. With the filter off that
           shows, more of it with every piece; at medium, only in glimpses. */
        function bare(w) {
            let k = 0;
            for (let n = 1; n <= OF; n++) if (due(w, n)) k++;
            return w.diff === "hard" || w.diff === "cycle42" ? 0.14 + 0.09 * k : w.diff === "medium" ? 0.05 + 0.025 * k : 0;
        }

        return {
            OF: OF, FIRST_WAKE: FIRST_WAKE, due: due, next: next, piece: piece, file: file, key: key, opened: opened, seam: seam, bare: bare,
            mood: function (diff) { return MOOD[diff === "cycle42" ? "hard" : diff] || 0; }
        };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Depth;
