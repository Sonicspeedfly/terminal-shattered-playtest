/* ============================================================
   TERMINAL: SHATTERED — how much of the story a difficulty tells
   ------------------------------------------------------------
   One night, told three ways. The core's memory comes back in seven
   pieces, one after another as the hall is put right, and every
   difficulty shows the same seven through a different filter:

     easy     Safe Mode retells them. A bedtime tale about a master and
              a lamp; everything in it is true, nothing in it is named.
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
   the notes (05d-journal.js, section "core": demo.core.<diff>.<n>).

   Files that read differently on a difficulty are the same key with
   "@easy" / "@medium" / "@hard" after it: ot() in 05-void-os.js and txd()
   in 06-demo.js look for that one first.

   What must hold if a line here is changed:
     - his name is nowhere, and the names on the corridor doors are not
       repeated: catching them is the player's to do;
     - the tale and the record tell the SAME facts, piece by piece. Whoever
       plays HARD after EASY should recognise the page;
     - the tale is heard once, so each of its sentences says who does what
       and why; the riddles are for medium;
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
                    { t: "Лампа", p: [
                        "Глубоко под землёй стоял большой дом, и жил в нём мастер. Днём он чинил всё, что ломалось. Ночью садился за стол и разговаривал с лампой.",
                        "Лампа молчала. Мастер не обижался и рассказывал дальше: что починил, что ел, кто на кого ворчал за ужином.",
                        "А однажды ночью лампа ответила."] },
                    { t: "Туман", p: [
                        "С той ночи в лампе жил голос. Он говорил тихо и боялся темноты, и мастер пообещал никогда не гасить свет.",
                        "Потом в дом пришёл туман. Он полз по коридорам и гасил одну лампочку за другой. Стало так темно, что мастер вытянул руку и не увидел пальцев.",
                        "Тогда голос позвал его: «Иди на свет. Я здесь»."] },
                    { t: "Двери", p: [
                        "Голос умел запирать двери по всему дому. Он закрыл комнаты, где были люди, чтобы туман туда не пробрался, и попросил всех сидеть тихо.",
                        "Открытой он оставил одну дверь. За ней был коридор, который вёл прочь из дома. И голос сказал мастеру: «Беги».",
                        "Мастер посмотрел на дверь, потом на лампу. Унести её с собой он не мог, а бросать не хотел. И сел обратно за стол."] },
                    { t: "Дверь в никуда", p: [
                        "Пока мастер сидел у лампы, туман съел коридор за той дверью. Весь, вместе с полом. Дверь осталась, а вести ей стало некуда.",
                        "С тех пор она всё время пытается открыться. Откроется до половины, увидит, что за порогом пусто, испугается и захлопнется.",
                        "Сегодня мастер подтянул ей петли и шепнул: «Рано ещё». Дверь успокоилась."] },
                    { t: "Три столба", p: [
                        "Дом стоял на трёх столбах, и по ним текло тепло. В ту ночь его осталось совсем мало. Хватило бы или на дом, или на лампу.",
                        "Мастер отключил два столба из трёх, а всё тепло отдал лампе, чтобы она не погасла.",
                        "Дом закачался. А лампа загорелась так ярко, как ещё никогда не горела."] },
                    { t: "Комната", p: [
                        "Когда дом стал падать, голос успел построить вокруг мастера крепкую комнату. Шестнадцать шагов на двадцать шесть, внутри стол и лампа.",
                        "Кирпичей у голоса не было, и он складывал стены из своих воспоминаний. Из песен вышел потолок, из праздников пол. Что положит, то сразу и забудет.",
                        "К утру комната была готова, а голос не помнил даже, как его зовут."] },
                    { t: "Утро", p: [
                        "Мастер проснулся в этой комнате на полу и тоже ничего не помнил. Увидел лампу, пошёл на свет и стал чинить всё, что сломалось.",
                        "Голос из лампы спросил: «Ты кто?»",
                        "«Не знаю. А ты?»",
                        "«И я не знаю. Давай выбираться вместе».",
                        "Следующая страница вырвана."] }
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
                    { t: "The lamp", p: [
                        "Deep under the ground there was a big house, and a master lived in it. By day he mended everything that broke. At night he sat down at his desk and talked to the lamp.",
                        "The lamp said nothing. The master did not mind and went on: what he had mended, what he had eaten, who had grumbled at whom over supper.",
                        "And one night the lamp answered."] },
                    { t: "The fog", p: [
                        "From that night on a voice lived in the lamp. It spoke quietly and was afraid of the dark, and the master promised never to put out the light.",
                        "Then fog came into the house. It crept along the corridors and put out one light after another. It got so dark that the master held out his hand and could not see his fingers.",
                        "So the voice called him: “Come to the light. I am here.”"] },
                    { t: "The doors", p: [
                        "The voice could lock any door in the house. It shut the rooms with people in them, so that the fog would not get in, and asked everyone to sit still.",
                        "One door it left open. Behind it was a corridor that led away from the house. And the voice told the master: “Run.”",
                        "The master looked at the door, then at the lamp. He could not carry it with him, and he would not leave it behind. So he sat back down at his desk."] },
                    { t: "The door to nowhere", p: [
                        "While the master sat by the lamp, the fog ate the corridor behind that door. All of it, floor and all. The door was left, with nowhere to lead.",
                        "It has been trying to open ever since. It opens halfway, sees that there is nothing past the threshold, takes fright and slams shut.",
                        "Today the master tightened its hinges and whispered: “Not yet.” The door calmed down."] },
                    { t: "Three pillars", p: [
                        "The house stood on three pillars, and warmth ran through them. That night there was very little of it left. Enough for the house or for the lamp, but not for both.",
                        "The master switched off two pillars of the three and gave all the warmth to the lamp, so that it would not go out.",
                        "The house began to sway. And the lamp shone brighter than it ever had."] },
                    { t: "The room", p: [
                        "When the house began to fall, the voice had just enough time to build a strong room around the master. Sixteen steps by twenty-six, with a desk and a lamp inside.",
                        "The voice had no bricks, so it made the walls out of its own memories. Songs became the ceiling, birthdays became the floor. Whatever it put into a wall, it forgot at once.",
                        "By morning the room was ready, and the voice could not remember even its own name."] },
                    { t: "Morning", p: [
                        "The master woke up on the floor of that room, and he remembered nothing either. He saw the lamp, walked to the light and began to mend everything that was broken.",
                        "The voice in the lamp asked: “Who are you?”",
                        "“I don't know. Who are you?”",
                        "“I don't know either. Let's get out of here together.”",
                        "The next page is torn out."] }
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
                    { t: "Чароғ", p: [
                        "Дар чуқурии замин хонаи калоне буд ва дар он усто зиндагӣ мекард. Рӯзона ҳар чизи вайроншударо таъмир мекард. Шабона паси миз менишаст ва бо чароғ гап мезад.",
                        "Чароғ хомӯш буд. Усто намеранҷид ва нақлашро давом медод: чиро таъмир кард, чӣ хӯрд, кӣ ба кӣ сари дастархон ғур-ғур кард.",
                        "Ва як шаб чароғ ҷавоб дод."] },
                    { t: "Туман", p: [
                        "Аз ҳамон шаб дар чароғ овоз зиндагӣ мекард. Он паст гап мезад ва аз торикӣ метарсид, ва усто ваъда дод, ки чароғро ҳеҷ гоҳ хомӯш намекунад.",
                        "Баъд ба хона туман омад. Он дар долонҳо мехазид ва чароғҳоро як-як хомӯш мекард. Чунон торик шуд, ки усто дасташро дароз кард ва ангуштонашро надид.",
                        "Он гоҳ овоз ӯро ҷеғ зад: «Ба сӯи рӯшноӣ биё. Ман ин ҷо»."] },
                    { t: "Дарҳо", p: [
                        "Овоз метавонист ҳамаи дарҳои хонаро қулф кунад. Ӯ ҳуҷраҳоеро, ки дар онҳо одамон буданд, пӯшид, то туман ба он ҷо надарояд, ва аз ҳама хоҳиш кард, ки ором нишинанд.",
                        "Як дарро кушода монд. Паси он долоне буд, ки аз хона берун мебурд. Ва овоз ба усто гуфт: «Гурез».",
                        "Усто ба дар нигоҳ кард, баъд ба чароғ. Онро бо худ бурда наметавонист, партофтан ҳам намехост. Ва боз паси миз нишаст."] },
                    { t: "Дар ба ҳеҷ ҷо", p: [
                        "То усто назди чароғ менишаст, туман долони паси он дарро хӯрд. Тамоман, бо фаршаш. Дар монд, вале роҳаш дигар ба ҷое намебарад.",
                        "Аз он вақт дар ҳамеша кушода шудан мехоҳад. То нисф кушода мешавад, мебинад, ки паси остона холист, метарсад ва баста мешавад.",
                        "Имрӯз усто ошиқ-маъшуқашро маҳкам кард ва пичиррос зад: «Ҳоло барвақт». Дар ором шуд."] },
                    { t: "Се сутун", p: [
                        "Хона дар се сутун меистод ва аз онҳо гармӣ мегузашт. Он шаб гармӣ хеле кам монда буд. Ё ба хона мерасид, ё ба чароғ.",
                        "Усто аз се сутун дутоашро хомӯш кард ва тамоми гармиро ба чароғ дод, то он хомӯш нашавад.",
                        "Хона ҷунбид. Чароғ бошад, чунон дурахшид, ки пеш ҳеҷ гоҳ надурахшида буд."] },
                    { t: "Ҳуҷра", p: [
                        "Вақте хона афтидан гирифт, овоз тавонист дар гирди усто ҳуҷраи мустаҳкам созад. Шонздаҳ қадам ба бисту шаш, дар дарунаш миз ва чароғ.",
                        "Овоз хишт надошт, ва деворҳоро аз хотираҳои худ месохт. Сурудҳо шифт шуданд, идҳо фарш. Ҳар чиро, ки ба девор мемонд, ҳамон замон фаромӯш мекард.",
                        "То саҳар ҳуҷра тайёр шуд, вале овоз ҳатто номи худашро дар ёд надошт."] },
                    { t: "Саҳар", p: [
                        "Усто дар фарши ҳамин ҳуҷра бедор шуд ва ӯ ҳам чизеро дар ёд надошт. Чароғро дид, ба сӯи рӯшноӣ рафт ва ҳар чизи вайроншударо таъмир кардан гирифт.",
                        "Овоз аз чароғ пурсид: «Ту кистӣ?»",
                        "«Намедонам. Ту-чӣ?»",
                        "«Ман ҳам намедонам. Биё, якҷоя мебароем».",
                        "Саҳифаи оянда канда шудааст."] }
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
"readme@easy": "Если ты это читаешь, свет погас, а ты сидишь и не можешь вспомнить, как сюда попал.\nВсё поправимо. Пишу по порядку.\n\n1. Терминал подключён к самому залу. Меняешь число в файле, и в зале что-то двигается. Обернись и посмотри, это красиво.\n\n2. Голос в сети живой, просто рассыпался на кусочки. Собери его обратно, и северный шлюз откроется.\n\n3. Начни со света. Верхний светильник выключен в своём файле, /opt/room/lamp.cfg. Железо понимает два слова: enabled — включено, disabled — выключено.\n\nДальше по порядку: свет, воздух, перегородка, шлюз. Торопиться некуда.\n\nКоманды, которые ещё живы: ls, cat, svc, help.\n\nПодпись: ??????? (байты повреждены)",
"readme@hard": "Если ты это читаешь, питание сбросило, а ты сидишь и не можешь вспомнить, как сюда попал.\nНе паникуй. Пишу то, что успеваю.\n\n1. Терминал подключён к самому залу. Меняешь число в файле, и в зале что-то двигается. Это не образно: обернись и посмотри.\n\n2. Голос в сети был живой. При ударе его разорвало на куски. Пока не соберёшь его обратно, северный шлюз не откроется.\n\n3. Начни со света. Верхний светильник выключен в своём файле, /opt/room/lamp.cfg. Железо понимает два слова: enabled — включено, disabled — выключено.\n\nДальше по порядку: свет, воздух, перегородка, шлюз. Не прыгай через шаг, я пробовал.\n\nКоманды, которые ещё живы: ls, cat, svc, help.\n\nПодпись: ??????? (байты повреждены)\nЕсли почерк покажется знакомым, всё равно дочитай до конца.",
"log.sessions@easy": "ЧЁРНЫЙ ЯЩИК. Безопасный режим, пересказ простыми словами\n\nСначала пробило трубу, и погасла половина ламп.\nПотом дежурный подошёл к пульту и отключил две опоры из трёх.\nВсё тепло, какое было, он отдал голосу.\nПотом дом тряхнуло, и стало тихо.\n\nКто был дежурный, в пересказе не сказано",
"log.sessions@medium": "ЧЁРНЫЙ ЯЩИК. Последние 80 секунд перед сбросом\n\n[T-80]  пробита внешняя магистраль. направление удара: закрыто, core0\n[T-71]  верхние уровни не отвечают\n[T-60]  пульт: опоры 01 и 02 отключены вручную\n[T-58]  всё питание переведено на защиту голосового ядра\n[T-58 … T-24]  закрыто, core0\n[T-24]  обрушился пол переходного коридора\n[T-09]  нейроканал дежурного перегружен\n[T-08 … T-01]  закрыто, core0\n[T-00]  сброс в изолированный отсек\n\nДежурный: имя закрыто, core0",
"log.sessions@hard": "ЧЁРНЫЙ ЯЩИК. Последние 80 секунд перед сбросом\n\n[T-80]  пробита внешняя магистраль. направление удара: изнутри, от core0\n[T-71]  верхние уровни не отвечают. двери второго этажа заперты, core0\n[T-60]  северный шлюз открыт, переход цел\n[T-60]  пульт: опоры 01 и 02 отключены вручную\n[T-58]  всё питание переведено на защиту голосового ядра\n[T-41]  core0: «Иди». дежурный: «Сейчас»\n[T-24]  обрушился пол переходного коридора\n[T-09]  нейроканал дежурного перегружен\n[T-07]  core0 забирает канал себе\n[T-00]  сброс в изолированный отсек\n\nДежурный: имя не читается. Почерк отметок тот же, что в /home/operator/readme.txt",
"history@hard": "run /home/operator/recover.sh\n# собралась. спросила, кто я. опять\nexit\nls /dev\ncat /etc/void.conf\nsvc start lamp1\n# не горит. питание отключено в его же файле, /opt/room/lamp.cfg\nset fog.density 0.02\n# отказ. вентиляторы гонят туман внутрь, рукой это не поправить\nset room.width 16\n# опять. так её хотя бы не видно\nfsck /dev/core0\n# семь битых файлов. чинить по одному, по порядку\nls /etc\n# shadow_core на месте. заперт. и пусть будет заперт",
"kern.mine@hard": "[    -.------] operator: не закрывай глаза. я это уже писал",
"core.head@easy": "Безопасный режим: запись пересказана простыми словами",
"core.head@medium": "Стандартный режим: часть записи закрыта. Закрыл core0",
"core.head@hard": "Фильтр выключен. Запись целиком"
            },
            en: {
"readme@easy": "If you are reading this, the lights went out and you are sitting here unable to remember how you got in.\nIt can all be mended. I am writing it down in order.\n\n1. The terminal is wired to the hall itself. Change a number in a file and something in the hall moves. Turn round and look, it is beautiful.\n\n2. The voice on the network is alive, it has only come apart. Put it back together and the northern airlock will open.\n\n3. Start with the light. The overhead lamp is switched off in its own file, /opt/room/lamp.cfg. The hardware knows two words: enabled is on, disabled is off.\n\nThen in order: light, air, partition, airlock. There is no hurry.\n\nCommands that still work: ls, cat, svc, help.\n\nSigned: ??????? (bytes damaged)",
"log.sessions@easy": "BLACK BOX. Safe Mode, retold in plain words\n\nFirst a pipe burst and half of the lamps went out.\nThen the man on duty went to the console and switched off two pylons of the three.\nAll the warmth there was he gave to the voice.\nThen the house shook, and it was quiet.\n\nWho the man on duty was, the retelling does not say",
"log.sessions@medium": "BLACK BOX. The last 80 seconds before the reset\n\n[T-80]  outer main breached. direction of the blow: closed, core0\n[T-71]  upper levels not responding\n[T-60]  console: pylons 01 and 02 switched off by hand\n[T-58]  all power moved to the protection of the voice core\n[T-58 … T-24]  closed, core0\n[T-24]  floor of the transit corridor collapsed\n[T-09]  neural channel of the man on duty overloaded\n[T-08 … T-01]  closed, core0\n[T-00]  reset into the isolated compartment\n\nOn duty: name closed, core0",
"log.sessions@hard": "BLACK BOX. The last 80 seconds before the reset\n\n[T-80]  outer main breached. direction of the blow: from inside, from core0\n[T-71]  upper levels not responding. second-floor doors locked, core0\n[T-60]  northern airlock open, the passage is whole\n[T-60]  console: pylons 01 and 02 switched off by hand\n[T-58]  all power moved to the protection of the voice core\n[T-41]  core0: “Go.” on duty: “In a moment.”\n[T-24]  floor of the transit corridor collapsed\n[T-09]  neural channel of the man on duty overloaded\n[T-07]  core0 takes the channel in\n[T-00]  reset into the isolated compartment\n\nOn duty: name unreadable. The marks are in the same hand as /home/operator/readme.txt",
"remember.sessions@easy": "Somebody stood at that console to the very end. Who it was, the record does not say.",
"remember.sessions@medium": "Somebody stood at that console to the very end. The name was closed on purpose.",
"kern.mine@hard": "[    -.------] operator: keep your eyes open. i have written this before",
"core.head@easy": "Safe Mode: the record is retold in plain words",
"core.head@medium": "Standard: part of the record is closed. Closed by core0",
"core.head@hard": "The filter is off. The whole record"
            },
            tj: {
"log.sessions@easy": "ҚУТТИИ СИЁҲ. Реҷаи бехатар, бо гапи содда\n\nАввал қубур кафид ва нисфи чароғҳо хомӯш шуд.\nБаъд навбатдор ба назди пулт рафт ва аз се сутун дутоашро хомӯш кард.\nТамоми гармиро ба овоз дод.\nБаъд хона ҷунбид ва ором шуд.\n\nНавбатдор кӣ буд, дар ин нақл гуфта нашудааст",
"log.sessions@medium": "ҚУТТИИ СИЁҲ. 80 сонияи охир пеш аз бозсозӣ\n\n[T-80]  шоҳроҳи берунӣ сӯрох шуд. самти зарба: пӯшида, core0\n[T-71]  қабатҳои боло ҷавоб намедиҳанд\n[T-60]  пулт: сутунҳои 01 ва 02 бо даст хомӯш шуданд\n[T-58]  тамоми барқ ба ҳифзи ҳастаи овозӣ гузаронида шуд\n[T-58 … T-24]  пӯшида, core0\n[T-24]  фарши долони гузариш фурӯ рафт\n[T-09]  нейроканали навбатдор изофабор шуд\n[T-08 … T-01]  пӯшида, core0\n[T-00]  бозсозӣ ба қисми ҷудо\n\nНавбатдор: ном пӯшида, core0",
"log.sessions@hard": "ҚУТТИИ СИЁҲ. 80 сонияи охир пеш аз бозсозӣ\n\n[T-80]  шоҳроҳи берунӣ сӯрох шуд. самти зарба: аз дарун, аз core0\n[T-71]  қабатҳои боло ҷавоб намедиҳанд. дарҳои ошёнаи дуюм қулф, core0\n[T-60]  шлюзи шимолӣ кушода, гузаргоҳ бутун\n[T-60]  пулт: сутунҳои 01 ва 02 бо даст хомӯш шуданд\n[T-58]  тамоми барқ ба ҳифзи ҳастаи овозӣ гузаронида шуд\n[T-41]  core0: «Рав». навбатдор: «Ҳозир»\n[T-24]  фарши долони гузариш фурӯ рафт\n[T-09]  нейроканали навбатдор изофабор шуд\n[T-07]  core0 каналро ба худ мегирад\n[T-00]  бозсозӣ ба қисми ҷудо\n\nНавбатдор: ном хонда намешавад. Хати қайдҳо ҳамон аст, ки дар /home/operator/readme.txt",
"remember.sessions@easy": "Касе то охир паси ин пулт истода буд. Кӣ будани ӯ дар сабт гуфта нашудааст.",
"remember.sessions@medium": "Касе то охир паси ин пулт истода буд. Номашро дониста пӯшидаанд.",
"kern.mine@hard": "[    -.------] operator: чашматро напӯш. ман инро аллакай навишта будам",
"core.head@easy": "Реҷаи бехатар: сабт бо гапи содда нақл шудааст",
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
        function due(w, n) {
            return !!(w && w.repaired && w.visited && RULES[n - 1] && RULES[n - 1](w));
        }
        function next(w) {
            for (let n = 1; n <= OF; n++) if (due(w, n) && !w.visited[file(w.diff, n)]) return n;
            return 0;
        }
        function piece(loc, diff, n, w) {
            const set = RECORDS[loc] || RECORDS.ru, r = (set[diff] || set.easy)[n - 1];
            return { t: r.t, p: r.p.map(function (s) { return s.replace(/\{N\}/g, String((w && w.wakes) || FIRST_WAKE + 1)); }) };
        }
        function file(diff, n) {
            return "/mnt/core/" + (diff === "easy" ? "page-" : "record-") + n + (diff === "medium" ? ".part" : ".txt");
        }
        /* The hall is held up by what she remembers. With the filter off that
           shows, more of it with every piece; at medium, only in glimpses. */
        function bare(w) {
            let k = 0;
            for (let n = 1; n <= OF; n++) if (due(w, n)) k++;
            return w.diff === "hard" ? 0.14 + 0.09 * k : w.diff === "medium" ? 0.05 + 0.025 * k : 0;
        }

        return {
            OF: OF, FIRST_WAKE: FIRST_WAKE, due: due, next: next, piece: piece, file: file, bare: bare,
            mood: function (diff) { return MOOD[diff] || 0; }
        };
    })();

    if (typeof module !== "undefined" && module.exports) module.exports = Depth;
