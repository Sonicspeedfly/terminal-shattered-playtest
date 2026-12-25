#!/usr/bin/env python3
"""terminal: shattered — the pitch deck, built by a script.

    node scripts/capture_pitch_gifs.mjs      first: the gifs and the two stills
    python3 scripts/build_pitch_deck.py      then: pitch_assets/CrystalCore_terminal_shattered_PitchDeck.pptx

Ten slides, 16:9. The gifs are inserted as gifs: PowerPoint plays them in the
slide show. Colours and fonts live in the theme and the frame (title, footer,
page number) in the layouts, so the deck is restyled in PowerPoint in one place.

Who is in the team is read from pitch_assets/team.json, which is not in the
repository (names of people do not belong on a public site):
    [{"name": "...", "role": "..."}, ...]

Needs python-pptx.
"""
import copy
import json
import sys
from pathlib import Path

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_THEME_COLOR as T
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "pitch_assets"
DECK = OUT / "CrystalCore_terminal_shattered_PitchDeck.pptx"
GAME = "https://sonicspeedfly.github.io/terminal-shattered-playtest/"
CHANNEL = "https://t.me/crystalcore_studio"

HEAD, BODY, MONO = "Arial", "Arial", "Courier New"
THEME = {"dk1": "080C10", "lt1": "EAF4F7", "dk2": "0F1820", "lt2": "9DB2BC",
         "accent1": "22D3EE", "accent2": "F59E0B", "accent3": "16242E", "accent4": "2B4350",
         "accent5": "7DE8F7", "accent6": "FBBF5B", "hlink": "22D3EE", "folHlink": "7DE8F7"}
BG, INK, CARD, MUTED = T.BACKGROUND_1, T.TEXT_1, T.BACKGROUND_2, T.TEXT_2
CYAN, AMBER, BAR, EDGE = T.ACCENT_1, T.ACCENT_2, T.ACCENT_3, T.ACCENT_4
LEFT, TOP, WIDE = 0.6, 1.75, 12.13           # the field under the title, inches


# ---- the frame: theme, master, two layouts ---------------------------------
def frame():
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
    master = prs.slide_master
    theme = next(r.target_part for r in master.part.rels.values() if r.reltype.endswith("/theme"))
    x = etree.fromstring(theme.blob)
    a = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    x.set("name", "CrystalCore")
    colors = x.find(f".//{a}clrScheme")
    colors.set("name", "CrystalCore")
    for name, value in THEME.items():
        node = colors.find(a + name)
        for c in list(node):
            node.remove(c)
        etree.SubElement(node, a + "srgbClr").set("val", value)
    for tag, face in (("majorFont", HEAD), ("minorFont", BODY)):
        x.find(f".//{a}{tag}/{a}latin").set("typeface", face)
    theme._blob = etree.tostring(x, xml_declaration=True, encoding="UTF-8", standalone=True)
    # dark deck: the background is dk1 and the text lt1 for everything that asks for them
    m = master._element.find(qn("p:clrMap"))
    for k, v in {"bg1": "dk1", "tx1": "lt1", "bg2": "dk2", "tx2": "lt2"}.items():
        m.set(k, v)
    # only two layouts are used: Title Only and Blank
    keep = {"Title Only", "Blank"}
    for lay in list(prs.slide_layouts):
        if lay.name not in keep:
            prs.slide_layouts.remove(lay)
    for holder in [master] + list(prs.slide_layouts):
        for sh in list(holder.placeholders):
            kind = sh.placeholder_format.type
            if "DATE" in str(kind) or (holder is not master and "FOOTER" in str(kind)) or "BODY" in str(kind):
                sh._element.getparent().remove(sh._element)
            elif "TITLE" in str(kind):
                sh.left, sh.top, sh.width, sh.height = Inches(LEFT), Inches(0.72), Inches(WIDE), Inches(0.82)
                tf = sh.text_frame
                tf.vertical_anchor, tf.word_wrap = MSO_ANCHOR.TOP, True
                tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
            elif "SLIDE_NUMBER" in str(kind):
                sh.left, sh.top, sh.width, sh.height = Inches(12.13), Inches(6.98), Inches(0.6), Inches(0.28)
            elif "FOOTER" in str(kind):
                sh.left, sh.top, sh.width, sh.height = Inches(LEFT), Inches(6.98), Inches(8), Inches(0.28)
    style = master._element.find(qn("p:txStyles")).find(qn("p:titleStyle")).find(qn("a:lvl1pPr"))
    style.set("algn", "l")
    run = style.find(qn("a:defRPr"))
    run.set("sz", "3600")
    run.set("b", "1")
    only = next(lay for lay in prs.slide_layouts if lay.name == "Title Only")
    foot = only.shapes.add_textbox(Inches(LEFT), Inches(6.98), Inches(8), Inches(0.28)) if hasattr(only.shapes, "add_textbox") else None
    if foot is None:
        # python-pptx does not add shapes to a layout: borrow the box from a slide
        tmp = prs.slides.add_slide(next(lay for lay in prs.slide_layouts if lay.name == "Blank"))
        box = tmp.shapes.add_textbox(Inches(LEFT), Inches(6.98), Inches(8), Inches(0.28))
        write(box.text_frame, [[("terminal: shattered // CrystalCore Studio", dict(size=10, color=MUTED, font=MONO))]])
        only.shapes._spTree.append(copy.deepcopy(box._element))
        ids = prs.slides._sldIdLst
        prs.part.drop_rel(ids[0].rId)
        ids.remove(ids[0])
    return prs, only, next(lay for lay in prs.slide_layouts if lay.name == "Blank")


# ---- bricks ------------------------------------------------------------------
def write(tf, paras, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, gap=0, pad=0, spacing=None):
    """paras: a list of paragraphs, each a list of (text, {size, color, bold, italic, font, link})"""
    tf.word_wrap, tf.vertical_anchor = True, anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Inches(pad)
    for n, para in enumerate(paras):
        p = tf.paragraphs[0] if n == 0 else tf.add_paragraph()
        p.alignment = align
        if n:
            p.space_before = Pt(gap)
        if spacing:
            p.line_spacing = spacing
        for text, o in para:
            r = p.add_run()
            r.text = text
            f = r.font
            f.size, f.bold, f.italic = Pt(o.get("size", 16)), o.get("bold", False), o.get("italic", False)
            if o.get("font"):
                f.name = o["font"]
            if o.get("link"):
                r.hyperlink.address = o["link"]
            else:
                f.color.theme_color = o.get("color", INK)


def text(s, x, y, w, h, paras, name="Text", **kw):
    box = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    box.name = name
    write(box.text_frame, paras, **kw)
    return box


def box(s, x, y, w, h, fill=CARD, line=EDGE, name="Card", shape=MSO_SHAPE.RECTANGLE):
    b = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    b.name = name
    b.shadow.inherit = False
    if fill is None:
        b.fill.background()
    else:
        b.fill.solid()
        b.fill.fore_color.theme_color = fill
    if line is None:
        b.line.fill.background()
    else:
        b.line.color.theme_color = line
        b.line.width = Pt(1)
    return b


def tag(s, words):
    """the line over the title: where in the deck we are"""
    text(s, LEFT, 0.36, 9, 0.28, [[(words, dict(size=12, color=CYAN, font=MONO, bold=True))]], name="Section tag")


def window(s, x, y, w, pic, caption, alt):
    """a picture in a window of VoidOS: the motif of the deck. Returns the height"""
    bar, h = 0.32, w * 9 / 16
    box(s, x, y, w, h + bar, fill=BAR, line=EDGE, name="Window")
    text(s, x + 0.14, y, w - 0.9, bar, [[(caption, dict(size=11, color=CYAN, font=MONO))]], name="Window title", anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + w - 0.6, y, 0.46, bar, [[("×", dict(size=12, color=MUTED, font=MONO))]], name="Window close", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.RIGHT)
    p = s.shapes.add_picture(str(pic), Inches(x) + Emu(9525), Inches(y + bar), Inches(w) - Emu(19050), Inches(h) - Emu(9525))
    p.name = caption
    p._element.nvPicPr.cNvPr.set("descr", alt)
    return h + bar


def arrow(s, x1, y1, x2, y2, color=CYAN):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.name = "Arrow"
    c.line.color.theme_color = color
    c.line.width = Pt(1.5)
    ln = c.line._get_or_add_ln()
    etree.SubElement(ln, qn("a:tailEnd")).set("type", "triangle")
    return c


def rows(s, x, y, w, items, step, num=True):
    """numbered or marked lines: a head and one line under it"""
    for n, (head, body) in enumerate(items):
        top = y + n * step
        b = box(s, x, top + 0.02, 0.46, 0.46, fill=BAR, line=CYAN, name="Mark")
        write(b.text_frame, [[(str(n + 1) if num else "›", dict(size=14, color=CYAN, font=MONO, bold=True))]], anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        text(s, x + 0.66, top, w - 0.66, step - 0.1,
             [[(head, dict(size=17, bold=True))], [(body, dict(size=14, color=MUTED))]], name="Row", gap=2)


# ---- the slides -----------------------------------------------------------------
def build():
    need = {k: OUT / f for k, f in {
        "corridor": "01_prologue_glitch_doors.gif", "lamp": "02_lamp_code_to_3d.gif", "fog": "03_fog_system_feedback.gif",
        "walls": "04_void_conf_reality_hack.gif", "desk": "05_investigation_notes_ui.gif", "hall": "still_hall.png", "mark": "studio_mark.png"}.items()}
    lost = [p.name for p in need.values() if not p.exists()]
    if lost:
        sys.exit("нет файлов: " + ", ".join(lost) + "\nсначала: node scripts/capture_pitch_gifs.mjs")
    team_file = OUT / "team.json"
    if not team_file.exists():
        sys.exit('нет pitch_assets/team.json. Формат: [{"name": "Имя", "role": "Роль"}]')
    team = json.loads(team_file.read_text(encoding="utf-8"))

    prs, titled, blank = frame()
    prs.core_properties.title = "terminal: shattered — pitch deck"
    prs.core_properties.author = "CrystalCore Studio"

    def slide(section, title, notes):
        s = prs.slides.add_slide(titled)
        s.shapes.title.text_frame.text = title
        tag(s, section)
        s.notes_slide.notes_text_frame.text = notes
        # the page number of the layout, on the slide
        for ph in titled.placeholders:
            if "SLIDE_NUMBER" in str(ph.placeholder_format.type):
                s.shapes._spTree.append(copy.deepcopy(ph._element))
                num = s.shapes[-1]
                tf = num.text_frame
                tf.vertical_anchor = MSO_ANCHOR.TOP
                tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
                tf.paragraphs[0].alignment = PP_ALIGN.RIGHT
                for r in num._element.iter(qn("a:rPr")):
                    r.set("sz", "1000")
                    for c in list(r):
                        r.remove(c)
                    etree.SubElement(etree.SubElement(r, qn("a:solidFill")), qn("a:schemeClr")).set("val", "tx2")
                    etree.SubElement(r, qn("a:latin")).set("typeface", MONO)
        return s

    # 1 — the title
    s = prs.slides.add_slide(blank)
    s.shapes.add_picture(str(need["hall"]), 0, 0, prs.slide_width, prs.slide_height).name = "Hall"
    s.shapes[-1]._element.nvPicPr.cNvPr.set("descr", "Зал из игры: терминал на столе, сетка пола, опоры и вентиляторы")
    veil = box(s, 0, 0, 13.333, 7.5, fill=BG, line=None, name="Veil")
    fill = veil._element.spPr.find(qn("a:solidFill")).find(qn("a:schemeClr"))
    etree.SubElement(fill, qn("a:alpha")).set("val", "58000")
    s.shapes.add_picture(str(need["mark"]), Inches(11.35), Inches(5.95), height=Inches(1.0)).name = "CrystalCore mark"
    text(s, 0.8, 1.35, 9, 0.35, [[("CrystalCore Studio // Эпизод 0", dict(size=16, color=CYAN, font=MONO, bold=True))]], name="Studio")
    text(s, 0.8, 2.1, 11.6, 1.3, [[("terminal: shattered", dict(size=66, bold=True))]], name="Title")
    text(s, 0.8, 3.5, 11, 0.45, [[("First-Person Sci-Fi System-Recovery Thriller", dict(size=22, color=AMBER, bold=True))]], name="Genre")
    text(s, 0.8, 4.35, 11.8, 0.5, [[("Чинишь строку кода в старом терминале, и комната вокруг тебя меняется.", dict(size=22))]], name="Pitch")
    text(s, 0.8, 6.5, 8, 0.35, [[("Steam PC, 16+  //  играется в браузере уже сейчас", dict(size=14, color=MUTED, font=MONO))]], name="Status")
    s.notes_slide.notes_text_frame.text = "Одна фраза, пауза, следующий слайд. Если спросят, где поиграть: ссылка на веб-билд на последнем слайде."

    # 2 — the hook
    s = slide("[ 01 // HOOK ]", "Ремонт 3D-мира живым кодом",
              "Гифка: дымка в зале, одна правка в fog.py, вентиляторы запускаются, воздух чистый. Это не ролик, так игра и отвечает на код.")
    refs = [("Inscryption", "Правила, которым нельзя верить. Под столом с игрой лежит вторая история."),
            ("Stories Untold", "Один стол, один старый экран, и всё страшное происходит вокруг него."),
            ("SOMA", "Кто говорит с тобой из машины, и человек ли ты сам.")]
    for n, (name, what) in enumerate(refs):
        y = TOP + n * 1.2
        box(s, LEFT, y, 5.0, 1.05, name="Reference")
        text(s, LEFT + 0.22, y + 0.12, 4.6, 0.85, [[(name, dict(size=17, bold=True, color=CYAN))], [(what, dict(size=14, color=MUTED))]], name=name, gap=2)
    box(s, LEFT, TOP + 3.6, 5.0, 1.27, fill=BAR, line=AMBER, name="Ours")
    text(s, LEFT + 0.22, TOP + 3.6, 4.6, 1.27,
         [[("terminal: shattered", dict(size=17, bold=True, color=AMBER))], [("Код в ЭЛТ-терминале правит сам зал: свет, воздух, замки, длину стен.", dict(size=14))]],
         name="Ours text", gap=2, anchor=MSO_ANCHOR.MIDDLE)
    window(s, 6.0, TOP, 6.73, need["fog"], "fog.py → воздух в зале", "Гифка: правка fog.py запускает вентиляторы, дымка в зале уходит")
    text(s, 6.0, TOP + 4.3, 6.73, 0.6, [[("Одна строка: было «density + 0.03», стало «density - 0.03».", dict(size=14, color=MUTED))]], name="Caption")

    # 3 — the loop
    s = slide("[ 02 // CORE LOOP ]", "Каждая починка видна в комнате",
              "Пройти по шагам, потом показать гифку: disabled меняется на enabled, камера уходит от экрана в зал, светильник загорается.")
    steps = [("Осмотр", "3D-отсек, приборы, чужие записки"), ("Диагностика", "Файлы, журналы и окна VoidOS"),
             ("Починка", "Настоящий код: Python, C++ или C"), ("Ответ комнаты", "Зал меняется, ядро ИИ вспоминает")]
    for n, (head, what) in enumerate(steps):
        y = TOP + n * 1.25
        last = n == 3
        box(s, LEFT, y, 4.6, 0.95, line=AMBER if last else EDGE, name="Step")
        text(s, LEFT + 0.2, y, 0.55, 0.95, [[(str(n + 1), dict(size=26, bold=True, font=MONO, color=AMBER if last else CYAN))]], name="Step number", anchor=MSO_ANCHOR.MIDDLE)
        text(s, LEFT + 0.85, y, 3.6, 0.95, [[(head, dict(size=17, bold=True))], [(what, dict(size=14, color=MUTED))]], name="Step text", anchor=MSO_ANCHOR.MIDDLE, gap=1)
        if not last:
            arrow(s, LEFT + 2.3, y + 0.95, LEFT + 2.3, y + 1.25)
    window(s, 5.6, TOP, 7.13, need["lamp"], "lamp.cfg → свет в зале", "Гифка: в файле светильника disabled меняется на enabled, в зале загорается лампа")
    text(s, 5.6, TOP + 4.55, 7.13, 0.6, [[("Правка занимает секунды. Камера сама поворачивается к тому, что ожило.", dict(size=14, color=MUTED))]], name="Caption")

    # 4 — reality
    s = slide("[ 03 // ВЗЛОМ РЕАЛЬНОСТИ ]", "Число в файле двигает стены",
              "room.width 16 → 28: стена отъезжает на глазах. За изменённой геометрией спрятаны секреты, что именно там, не рассказываем.")
    window(s, LEFT, TOP, 7.13, need["walls"], "/etc/void.conf", "Гифка: ширина зала в void.conf меняется с 16 на 28, стена бункера отъезжает")
    text(s, LEFT, TOP + 4.55, 7.13, 0.4, [[("room.width: 16 → 28. Зал стал шире на двенадцать метров.", dict(size=14, color=MUTED))]], name="Caption")
    rows(s, 8.15, TOP, 4.58, [
        ("Секреты геометрии", "Размеры зала лежат в /etc/void.conf. Игрок меняет их и находит то, чего на плане нет."),
        ("Два прибора на одну задачу", "Предел написан на табличке клапана, давление показывает манометр у другой стены. Нужны оба."),
        ("ПАМЯТЬ // ЗАМЕТКИ", "Числа, имена и улики записываются сами. Выводы игрок делает без подсказки.")], 1.62)

    # 5 — the story
    s = slide("[ 04 // НАРРАТИВ ]", "Элис собирает память вместе с игроком",
              "Имя Элис в Эпизоде 0 игроку не называют: в билде она подписана «голос». На питче имя говорим мы.")
    rows(s, LEFT, TOP, 4.75, [
        ("Оператор с амнезией", "Очнулся на полу бункера. Имени нет, коридор с дверями то ли был, то ли приснился."),
        ("ИИ-ядро Элис", "Помнит обрывками. Каждый починенный файл возвращает ей кусок той ночи."),
        ("Шкала Lucidity", "0–100 %: чем чище код, тем яснее речь ядра. Работает в AI_SANDBOX."),
        ("Safe Mode фильтрует правду", "На лёгкой сложности страшные записи закрыты притчей о часовщике, и сквозь неё видны швы.")], 1.27)
    window(s, 5.75, TOP, 6.98, need["corridor"], "Пролог, второй этаж", "Гифка: коридор с дверями, имя на табличке рассыпается")
    text(s, 5.75, TOP + 4.38, 6.98, 0.6, [[("Имя на двери держится, пока на него не посмотришь.", dict(size=14, color=MUTED))]], name="Caption")

    # 6 — the way in
    s = slide("[ 05 // ПОРОГ ВХОДА ]", "Никого не теряем: три входа в одну историю",
              "Safe Mode проходят люди, которые код видят впервые. «Цикл 42» — режим после финала, он запланирован, в билде его ещё нет.")
    data = [("", "Safe Mode", "Standard", "Bare Core"),
            ("Язык", "Python", "C++", "C"),
            ("Помощь", "Вся включена", "На выбор", "Выключена"),
            ("Записи", "Под фильтром", "С дырами", "Целиком"),
            ("Игрок", "Гуманитарий", "Знает азы", "Инженер")]
    cols, rh = [1.35, 1.6, 1.35, 1.35], 0.5
    grid = s.shapes.add_table(len(data), 4, Inches(LEFT), Inches(TOP), Inches(sum(cols)), Inches(rh * len(data)))
    grid.name = "Presets"
    tb = grid.table
    tb._tbl.tblPr.set("firstRow", "1")
    tb._tbl.tblPr.set("bandRow", "0")
    for c, w in enumerate(cols):
        tb.columns[c].width = Inches(w)
    for r, line in enumerate(data):
        tb.rows[r].height = Inches(rh)
        for c, word in enumerate(line):
            cell = tb.cell(r, c)
            cell.fill.solid()
            cell.fill.fore_color.theme_color = BAR if r == 0 else CARD
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Inches(0.1)
            write_cell(cell, word, size=14 if r else 15, bold=r == 0 or c == 0, color=CYAN if r == 0 else (MUTED if c == 0 else INK))
    y = TOP + rh * len(data) + 0.3
    for n, (head, what) in enumerate([
            ("Ассисты", "Подсветка сбоя, правка кнопкой, подсказки голоса и диагностика: на Standard каждый включаешь сам."),
            ("[ ПОЧЕМУ ТАК ]", "Объясняет знак и индекс на числах с приборов из зала."),
            ("Цикл 42", "Режим после финала. Запланирован.")]):
        text(s, LEFT, y + n * 0.75, 5.65, 0.7, [[(head + "  ", dict(size=15, bold=True, color=AMBER)), (what, dict(size=14, color=MUTED))]], name=head)
    window(s, 6.6, TOP, 6.13, need["desk"], "VoidOS: объяснение и заметки", "Гифка: окна VoidOS, объяснение условия на числах с приборов, панель заметок")
    text(s, 6.6, TOP + 3.95, 6.13, 0.9, [[("«сейчас 2.6» и «предел 3.7» игрок снял с приборов сам. Игра только подставила их в условие.", dict(size=14, color=MUTED))]], name="Caption")

    # 7 — numbers
    s = slide("[ 06 // ВАЛИДАЦИЯ ]", "Два полных прохождения на видео",
              "Говорить честно: это два видео-плейтеста build 17, 45 минут на 2K и 15 минут на 1080p. Выборка маленькая, следующий шаг — больше игроков.")
    stats = [("145–175", "FPS на мониторах 1080p и 2K", CYAN), ("100 %", "дошли до финала (1080p, 2K)", CYAN), ("5/5", "оценка ядра целевой аудитории", AMBER)]
    w = (WIDE - 0.8) / 3
    for n, (big, what, color) in enumerate(stats):
        x = LEFT + n * (w + 0.4)
        box(s, x, TOP, w, 2.35, name="Metric")
        text(s, x + 0.28, TOP + 0.28, w - 0.5, 1.1, [[(big, dict(size=56, bold=True, color=color))]], name="Metric value")
        text(s, x + 0.28, TOP + 1.5, w - 0.5, 0.6, [[(what, dict(size=16))]], name="Metric label")
    w2 = (WIDE - 0.4) / 2
    for n, (head, what) in enumerate([
            ("Гос. свидетельство № 410", "Авторские права зарегистрированы."),
            ("Топ-5 республиканского конкурса ИИ", "Конкурс на уровне страны.")]):
        x = LEFT + n * (w2 + 0.4)
        box(s, x, TOP + 2.75, w2, 1.15, fill=BAR, name="Recognition")
        text(s, x + 0.28, TOP + 2.75, w2 - 0.5, 1.15, [[(head, dict(size=18, bold=True))], [(what, dict(size=14, color=MUTED))]], name="Recognition text", anchor=MSO_ANCHOR.MIDDLE, gap=2)
    text(s, LEFT, TOP + 4.25, WIDE, 0.6, [[("Выборка: два видео-плейтеста build 17 в декабре, 45 минут на 2K и 15 минут на 1080p. По их записям поправлены субтитры, подсказки и приборы.", dict(size=14, color=MUTED))]], name="Sample")

    # 8 — the road
    s = slide("[ 07 // РОАДМАП ]", "От веб-билда к Steam на одной платформе",
              "Даты на слайд не ставили: их называем вслух под программу инкубатора.")
    road = [("Сделано", "WebGL-концепт", "Эпизод 0 играется в браузере целиком: пролог, семь починок, финал.", True),
            ("Дальше", "Перенос на Godot\u00a04.8", "Основной билд Эпизода 0 становится десктопной игрой для Windows.", False),
            ("Demo Day", "Играбельная сборка", "Эпизод 0 запускается на Windows как обычная игра, браузер не нужен.", False),
            ("Steam", "Страница и демо", "Одна платформа и один билд, который мы правим по отзывам игроков.", False)]
    w = (WIDE - 3 * 0.45) / 4
    for n, (when, head, what, done) in enumerate(road):
        x = LEFT + n * (w + 0.45)
        box(s, x, TOP + 0.1, w, 2.85, line=CYAN if done else EDGE, name="Stage")
        text(s, x + 0.22, TOP + 0.32, w - 0.4, 0.35, [[(when, dict(size=14, font=MONO, bold=True, color=CYAN if done else AMBER))]], name="Stage when")
        text(s, x + 0.22, TOP + 0.82, w - 0.4, 0.75, [[(head, dict(size=18, bold=True))]], name="Stage name")
        text(s, x + 0.22, TOP + 1.6, w - 0.4, 1.4, [[(what, dict(size=14, color=MUTED))]], name="Stage text")
        if n < 3:
            arrow(s, x + w, TOP + 1.6, x + w + 0.45, TOP + 1.6)
    box(s, LEFT, TOP + 3.4, WIDE, 0.95, fill=BAR, name="Focus")
    text(s, LEFT + 0.28, TOP + 3.4, WIDE - 0.5, 0.95, [[("Фокус: ", dict(size=17, bold=True, color=AMBER)),
         ("Windows и Steam. На веб-билде проверяем задачи и сцены до переноса.", dict(size=16))]], name="Focus text", anchor=MSO_ANCHOR.MIDDLE)

    # 9 — business
    s = slide("[ 08 // БИЗНЕС ]", "Steam PC, 16+: эпизоды или полная игра",
              "На слайде два варианта выпуска. Цен и прогнозов продаж нет: цифры называем сами, когда их посчитаем.")
    w = (WIDE - 0.45) / 2
    for n, (head, lines) in enumerate([
            ("Вариант 1: эпизоды", ["Эпизод 0 открывает историю и собирает игроков", "Каждый следующий выходит отдельной покупкой", "Отзывы на вышедший эпизод идут в следующий"]),
            ("Вариант 2: полная игра", ["Все эпизоды одним релизом и одной ценой", "Эпизод 0 работает как бесплатное демо", "Историю можно пройти до конца за одну покупку"])]):
        x = LEFT + n * (w + 0.45)
        box(s, x, TOP, w, 2.1, name="Model")
        text(s, x + 0.28, TOP + 0.2, w - 0.5, 0.45, [[(head, dict(size=20, bold=True, color=CYAN if n == 0 else AMBER))]], name="Model name")
        b = text(s, x + 0.28, TOP + 0.78, w - 0.5, 1.6, [[(line, dict(size=15))] for line in lines], name="Model lines", gap=6)
        for p in b.text_frame.paragraphs:
            pPr = p._p.get_or_add_pPr()
            pPr.set("marL", "200025")
            pPr.set("indent", "-200025")
            etree.SubElement(pPr, qn("a:buChar")).set("char", "›")
    text(s, LEFT, TOP + 2.55, WIDE, 0.4, [[("Кто играет", dict(size=20, bold=True))]], name="Audience head")
    w = (WIDE - 0.8) / 3
    for n, (head, what) in enumerate([
            ("Инди-головоломки", "Атмосферные, как Inscryption и Stories Untold. Любят, когда игра скрытничает."),
            ("Техно-триллеры", "SOMA и Signalis. Приходят за историей об ИИ и о памяти."),
            ("Те, кто пишет код", "На Standard и Bare Core их ждут настоящие C++ и C.")]):
        x = LEFT + n * (w + 0.4)
        box(s, x, TOP + 3.1, w, 1.4, fill=BAR, name="Audience")
        text(s, x + 0.22, TOP + 3.3, w - 0.4, 1.1, [[(head, dict(size=17, bold=True))], [(what, dict(size=14, color=MUTED))]], name="Audience text", gap=3)

    # 10 — the team
    s = slide("[ 09 // КОМАНДА ]", "CrystalCore Studio",
              "Закончить приглашением сыграть: ссылка открывается в любом браузере, установка не нужна.")
    n = max(1, len(team))
    w = (WIDE - 0.4 * (n - 1)) / n
    for k, who in enumerate(team):
        x = LEFT + k * (w + 0.4)
        box(s, x, TOP, w, 1.95, name="Member")
        i = box(s, x + 0.28, TOP + 0.3, 0.62, 0.62, fill=BAR, line=CYAN, name="Initial")
        write(i.text_frame, [[(who["name"][0], dict(size=20, bold=True, color=CYAN, font=MONO))]], anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        text(s, x + 1.12, TOP + 0.3, w - 1.3, 0.62, [[(who["name"], dict(size=18, bold=True))]], name="Member name", anchor=MSO_ANCHOR.MIDDLE)
        text(s, x + 0.28, TOP + 1.1, w - 0.5, 0.75, [[(who["role"], dict(size=14, color=MUTED))]], name="Member role")
    box(s, LEFT, TOP + 2.4, WIDE, 2.35, fill=BAR, line=AMBER, name="Contacts")
    text(s, LEFT + 0.35, TOP + 2.62, 8.6, 0.45, [[("Сыграть прямо сейчас, в браузере", dict(size=20, bold=True, color=AMBER))]], name="Play head")
    text(s, LEFT + 0.35, TOP + 3.15, 9.2, 0.4, [[(GAME.replace("https://", "").rstrip("/"), dict(size=17, font=MONO, link=GAME))]], name="Play link")
    text(s, LEFT + 0.35, TOP + 3.8, 8.6, 0.7, [[("Канал студии: ", dict(size=16)), (CHANNEL.replace("https://", ""), dict(size=16, font=MONO, link=CHANNEL))]], name="Channel")
    s.shapes.add_picture(str(need["mark"]), Inches(10.75), Inches(TOP + 2.95), height=Inches(1.2)).name = "CrystalCore mark"

    prs.save(DECK)
    print(f"{DECK.relative_to(ROOT)}: {len(prs.slides)} слайдов, {DECK.stat().st_size / 1048576:.1f} МБ")


def write_cell(cell, word, size, bold, color):
    tc = cell._tc.get_or_add_tcPr()
    lines = []
    for side in ("lnL", "lnR", "lnT", "lnB"):
        ln = etree.Element(qn("a:" + side))
        ln.set("w", "9525")
        etree.SubElement(etree.SubElement(ln, qn("a:solidFill")), qn("a:schemeClr")).set("val", "accent4")
        lines.append(ln)
    for n, ln in enumerate(lines):          # the schema wants the lines before the fill
        tc.insert(n, ln)
    p = cell.text_frame.paragraphs[0]
    r = p.add_run()
    r.text = word
    r.font.size, r.font.bold = Pt(size), bold
    r.font.color.theme_color = color


if __name__ == "__main__":
    build()
