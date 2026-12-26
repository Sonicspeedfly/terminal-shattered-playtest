#!/usr/bin/env python3
"""terminal: shattered — the pitch deck, built by a script.

    node scripts/capture_pitch_gifs.mjs             the studio's mark (and the gifs as they are in the game)
    node scripts/capture_pitch_gifs.mjs --zoom      the gifs and stills of the deck, lifted for a video call
    python3 scripts/build_pitch_deck.py             then: pitch_assets/Душанбе_terminal_shattered.pptx

Nine slides, 16:9, in the order of the eight points of the online review of the
Central Asia Game Incubator. The gifs are inserted as gifs: PowerPoint plays
them in the slide show. Colours and fonts live in the theme and the frame
(title, footer, page number) in the layouts, so the deck is restyled in
PowerPoint in one place.

Who is in the team is read from pitch_assets/team.json, which is not in the
repository (names of people do not belong on a public site):
    {"contact": "@...", "team": [{"name": "...", "role": "...", "does": "..."}, ...]}

Needs python-pptx and segno (the QR codes are drawn here, no outside service is asked).
"""
import copy
import io
import json
import re
import sys
from pathlib import Path

import segno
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
ZOOM = OUT / "zoom"
DECK = OUT / "Душанбе_terminal_shattered.pptx"
GAME = "https://sonicspeedfly.github.io/terminal-shattered-playtest/"
CHANNEL = "https://t.me/crystalcore_studio"

HEAD, BODY, MONO = "Arial", "Arial", "Courier New"
THEME = {"dk1": "080C10", "lt1": "EAF4F7", "dk2": "0F1820", "lt2": "9DB2BC",
         "accent1": "22D3EE", "accent2": "F59E0B", "accent3": "16242E", "accent4": "2B4350",
         "accent5": "7DE8F7", "accent6": "FBBF5B", "hlink": "22D3EE", "folHlink": "7DE8F7"}
BG, INK, CARD, MUTED = T.BACKGROUND_1, T.TEXT_1, T.BACKGROUND_2, T.TEXT_2
CYAN, AMBER, BAR, EDGE = T.ACCENT_1, T.ACCENT_2, T.ACCENT_3, T.ACCENT_4
LEFT, TOP, WIDE, END = 0.6, 1.4, 12.13, 6.8  # the field under the title, inches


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
                sh.left, sh.top, sh.width, sh.height = Inches(LEFT), Inches(0.68), Inches(WIDE), Inches(0.5)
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
    run.set("sz", "2600")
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
GLUE = re.compile(r"(?<![\w-])([А-Яа-яЁёA-Za-z]{1,2}|для|без|под|над|при|или|как|где|что|№|—)[ ](?=\S)")
PAIRS = ("Эпизода 0", "Эпизод 0", "Godot 4.8", "Demo Day", "Safe Mode", "Bare Core", "Цикл 42", "Цикле 42", "Next Fest", "Stories Untold",
         "Low-Key свет", "2026 ", "2.6 бар", "3.7 бар", "80% сил", "5 недель", "3 человек", "7 сюжетных", "4 режима")


def nb(words):
    """a preposition holds on to the word after it, a name stays in one piece"""
    for pair in PAIRS:
        words = words.replace(pair, pair.replace(" ", "\u00a0") if not pair.endswith(" ") else pair)
    for _ in range(2):
        words = GLUE.sub(lambda m: m.group(1) + "\u00a0", words)
    return words.replace(" —", "\u00a0—").replace("—\u00a0", "— ")


def write(tf, paras, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, gap=0, pad=0, spacing=None):
    """paras: a list of paragraphs, each a list of (text, {size, color, bold, italic, font, link});
    "gap" on the first piece of a paragraph is its own distance from the one above"""
    tf.word_wrap, tf.vertical_anchor = True, anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Inches(pad)
    for n, para in enumerate(paras):
        p = tf.paragraphs[0] if n == 0 else tf.add_paragraph()
        p.alignment = align
        if n:
            p.space_before = Pt(para[0][1].get("gap", gap))
        if spacing:
            p.line_spacing = spacing
        for text, o in para:
            r = p.add_run()
            r.text = text if o.get("font") == MONO else nb(text)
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
    text(s, LEFT, 0.33, 9, 0.28, [[(words, dict(size=12, color=CYAN, font=MONO, bold=True))]], name="Section tag")


def window(s, x, y, w, pic, caption, alt, cut=(0, 0), bar=0.3, color=CYAN, line=EDGE):
    """a picture in a window of VoidOS: the motif of the deck. `cut`: how much of
    its height is left out above and below. Returns the height"""
    h = w * 9 / 16 * (1 - sum(cut))
    box(s, x, y, w, h + bar, fill=BAR, line=line, name="Window")
    text(s, x + 0.12, y, w - 0.5, bar, [[(caption, dict(size=11, color=color, font=MONO, bold=True))]], name="Window title", anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + w - 0.42, y, 0.3, bar, [[("×", dict(size=12, color=MUTED, font=MONO))]], name="Window close", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.RIGHT)
    p = s.shapes.add_picture(str(pic), Inches(x) + Emu(9525), Inches(y + bar), Inches(w) - Emu(19050), Inches(h) - Emu(9525))
    p.crop_top, p.crop_bottom = cut
    p.name = caption
    p._element.nvPicPr.cNvPr.set("descr", alt)
    return h + bar


def qr(url):
    """a code for a phone camera: dark on light with the full quiet margin, so that it is read through a video call too"""
    out = io.BytesIO()
    segno.make(url, error="m", micro=False).save(out, kind="png", scale=24, border=4, dark="#" + THEME["dk1"], light="#" + THEME["lt1"], finder_dark="#0E7490")
    out.seek(0)
    return out


def cutout(s, x, y, h, pic, area, alt):
    """a piece of a picture, `area` in shares of it (left, top, right, bottom). Returns the width"""
    l, t, r, b = area
    w = h * (r - l) * 16 / ((b - t) * 9)
    p = s.shapes.add_picture(str(pic), Inches(x), Inches(y), Inches(w), Inches(h))
    p.crop_left, p.crop_top, p.crop_right, p.crop_bottom = l, t, 1 - r, 1 - b
    p.line.color.theme_color, p.line.width = EDGE, Pt(1)
    p.name = alt
    p._element.nvPicPr.cNvPr.set("descr", alt)
    return w


def arrow(s, x1, y1, x2, y2, color=CYAN):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.name = "Arrow"
    c.line.color.theme_color = color
    c.line.width = Pt(1.5)
    ln = c.line._get_or_add_ln()
    etree.SubElement(ln, qn("a:tailEnd")).set("type", "triangle")
    return c


def rows(s, x, y, w, items, step):
    """numbered lines: a head and what it means under it"""
    for n, (head, body) in enumerate(items):
        top = y + n * step
        b = box(s, x, top + 0.02, 0.46, 0.46, fill=BAR, line=CYAN, name="Mark")
        write(b.text_frame, [[(str(n + 1), dict(size=14, color=CYAN, font=MONO, bold=True))]], anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        text(s, x + 0.66, top, w - 0.66, step - 0.1,
             [[(head, dict(size=17, bold=True))], [(body, dict(size=15, color=MUTED))]], name="Row", gap=3)


# ---- the slides -----------------------------------------------------------------
def build():
    need = {k: ZOOM / f for k, f in {
        "corridor": "01_prologue_glitch_doors.gif", "fog": "03_fog_system_feedback.gif", "walls": "04_void_conf_reality_hack.gif",
        "desk": "05_investigation_notes_ui.gif", "hall": "still_hall.png", "windows": "still_voidos.png", "mood": "mood.png",
        "gauge": "gauge1.png", "valve": "gauge2.png"}.items()}
    need["mark"] = OUT / "studio_mark.png"
    lost = [p.name for p in need.values() if not p.exists()]
    if lost:
        sys.exit("нет файлов: " + ", ".join(lost) + "\nсначала: node scripts/capture_pitch_gifs.mjs 00 и node scripts/capture_pitch_gifs.mjs --zoom")
    crew_file = OUT / "team.json"
    if not crew_file.exists():
        sys.exit('нет pitch_assets/team.json. Формат: {"contact": "@...", "team": [{"name": "Имя", "role": "Роль", "does": "За что отвечает"}]}')
    crew = json.loads(crew_file.read_text(encoding="utf-8"))

    prs, titled, blank = frame()
    prs.core_properties.title = "terminal: shattered // CrystalCore Studio, Душанбе"
    prs.core_properties.author = prs.core_properties.last_modified_by = "CrystalCore Studio"

    def slide(section, title, notes):
        s = prs.slides.add_slide(titled)
        write(s.shapes.title.text_frame, [[(title, {"size": 26, "bold": True})]])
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

    # 1 — the title, and the game in one sentence
    s = prs.slides.add_slide(blank)
    s.shapes.add_picture(str(need["hall"]), 0, 0, prs.slide_width, prs.slide_height).name = "Hall"
    s.shapes[-1]._element.nvPicPr.cNvPr.set("descr", "Зал из игры: терминал на столе, сетка пола, опоры и вентиляторы")
    veil = box(s, 0, 0, 13.333, 7.5, fill=BG, line=None, name="Veil")
    fill = veil._element.spPr.find(qn("a:solidFill")).find(qn("a:schemeClr"))
    etree.SubElement(fill, qn("a:alpha")).set("val", "60000")
    s.shapes.add_picture(str(need["mark"]), Inches(11.3), Inches(5.85), height=Inches(1.05)).name = "CrystalCore mark"
    s.shapes[-1]._element.nvPicPr.cNvPr.set("descr", "Логотип CrystalCore")
    text(s, 0.8, 0.85, 9, 0.35, [[("CrystalCore Studio // г. Душанбе", dict(size=16, color=CYAN, font=MONO, bold=True))]], name="Studio")
    text(s, 0.8, 1.4, 11.7, 1.1, [[("terminal: shattered", dict(size=60, bold=True))]], name="Title")
    text(s, 0.8, 2.6, 11.7, 0.45, [[("Сай-фай триллер от первого лица в аварийном бункере", dict(size=22, color=AMBER, bold=True))]], name="Genre")
    text(s, 0.8, 3.5, 11.2, 1.9, [[("Камерный техно-триллер в заблокированном 3D-бункере, где оператор с амнезией живым кодом в старом ЭЛТ-терминале чинит системы комнаты "
                                    "и по кускам собирает стёртую память ИИ.", dict(size=26))]], name="Game in one sentence", spacing=1.08)
    text(s, 0.8, 6.5, 10.2, 0.35, [[("Целевая платформа: PC (Steam), 16+  //  Играбельный Web-прототип Эпизода 0 уже доступен", dict(size=13, color=MUTED, font=MONO))]], name="Status")
    s.notes_slide.notes_text_frame.text = ("Прочитать вслух только главное предложение, оно и есть ответ на пункт 1. Пауза, следующий слайд. "
                                           "Если спросят, где поиграть: ссылка на веб-билд на слайде 8.")

    # 2 — the core loop, and what it is for
    s = slide("[ 01 // КОР-ЛУП ]", "Изучи отсек → почини код → измени комнату",
              "Идти по кругу пальцем: осмотр, диагностика, починка, ответ комнаты, и снова осмотр, уже у следующего узла. "
              "Гифка идёт с настоящим кодом игры: в fog.py одна строка, фильтры прибавляли туман вместо того, чтобы убавлять. "
              "Игрок меняет плюс на минус, вентиляторы запускаются, воздух в зале чистый.")
    steps = [("Осмотр", "3D-отсек, приборы, чужие записки", 0, 0), ("Диагностика", "Файлы, системные логи и окна VoidOS", 1, 0),
             ("Починка", "Настоящий код: Python, C++ или C", 1, 1), ("Ответ комнаты", "Зал меняется, открыт путь дальше", 0, 1)]
    cw, ch, gx, gy = 2.55, 1.5, 0.75, 0.92
    for n, (head, what, cx, cy) in enumerate(steps):
        x, y, last = LEFT + cx * (cw + gx), TOP + cy * (ch + gy), n == 3
        box(s, x, y, cw, ch, fill=BAR if last else CARD, line=AMBER if last else EDGE, name="Step")
        text(s, x + 0.18, y + 0.16, 0.4, 0.4, [[(str(n + 1), dict(size=22, bold=True, font=MONO, color=AMBER if last else CYAN))]], name="Step number", anchor=MSO_ANCHOR.MIDDLE)
        text(s, x + 0.55, y + 0.16, cw - 0.6, 0.4, [[(head, dict(size=17, bold=True))]], name="Step head", anchor=MSO_ANCHOR.MIDDLE)
        text(s, x + 0.18, y + 0.68, cw - 0.36, 0.7, [[(what, dict(size=14, color=MUTED))]], name="Step text")
    right, low = LEFT + cw + gx, TOP + ch + gy
    arrow(s, LEFT + cw + 0.08, TOP + ch / 2, right - 0.08, TOP + ch / 2)
    arrow(s, right + cw / 2, TOP + ch + 0.08, right + cw / 2, low - 0.08)
    arrow(s, right - 0.08, low + ch / 2, LEFT + cw + 0.08, low + ch / 2)
    arrow(s, LEFT + 0.5, low - 0.08, LEFT + 0.5, TOP + ch + 0.08, color=AMBER)
    text(s, LEFT + 0.7, TOP + ch, 2.3, gy, [[("к новому узлу", dict(size=14, bold=True, color=AMBER))]], name="Back to the start", anchor=MSO_ANCHOR.MIDDLE)
    x = 6.8
    h = window(s, x, TOP, 12.73 - x, need["fog"], "fog.py → воздух в зале", "Гифка: в коде fog.py знак меняют с плюса на минус, вентиляторы в зале запускаются, туман уходит")
    text(s, x, TOP + h + 0.1, 12.73 - x, 0.3, [[("Было «density + 0.03», стало «density - 0.03».", dict(size=12, color=MUTED))]], name="Caption")
    box(s, LEFT, 5.6, WIDE, 1.15, fill=BAR, line=AMBER, name="Why")
    text(s, LEFT + 0.25, 5.6, WIDE - 0.5, 1.15,
         [[("ЗАЧЕМ (мотивация цикла):", dict(size=15, bold=True, color=AMBER))],
          [("Каждая починка физически открывает заблокированные участки бункера и возвращает повреждённому ИИ-ядру Элис фрагменты правды "
            "о катастрофе, приближая выход из сектора.", dict(size=15))]], name="Why text", anchor=MSO_ANCHOR.MIDDLE, gap=2)

    # 3 — the look: what is a prototype and what is the goal
    s = slide("[ 02 // ВИЗУАЛ ]", "Тактильное ретро-железо, Low-Key свет и живой 2D-арт в ЭЛТ",
              "Сказать первой фразой: справа вверху и слева внизу кадры веб-прототипа, это рабочий грейбокс. Финальная графика делается в Godot 4.8. "
              "Кадр в янтарной рамке взят из трейлера студии, он показывает настроение и свет, в игре этой сцены пока нет.")
    lw, x = 5.85, 6.8
    looks = [("Сейчас в Web-прототипе", CYAN, 1.2, [[("Функциональный каркасный грейбокс для проверки читаемости, света и UX окон VoidOS.", {})]]),
             ("Целевой визуал в Godot 4.8", AMBER, 1.92, [[("Камерный Low-Key 3D-бункер (контраст тёмного окружения и тёплых янтарных и циановых приборов), "
                                                           "диегетический ЭЛТ-шейдер монитора и авторский 2D-арт цифрового ядра Элис.", {})]]),
             ("Визуальные ориентиры", INK, 1.92, [[("Stories Untold", dict(italic=True, color=INK)), (": фокус на столе и приборах", {})],
                                                 [("Signalis", dict(italic=True, color=INK)), (": контрастный ретро-сай-фай и работа с UI", {})],
                                                 [("Inscryption", dict(italic=True, color=INK)), (": вставание из-за стола во тьму комнаты", {})]])]
    y = TOP
    for head, color, h, body in looks:
        box(s, LEFT, y, lw, h, fill=BAR if color == AMBER else CARD, line=EDGE if color == INK else color, name="Look")
        text(s, LEFT + 0.22, y, lw - 0.44, h, [[(head, dict(size=17, bold=True, color=color))]] +
             [[(t, dict(dict(size=14, color=MUTED), **o)) for t, o in line] for line in body], name="Look text", anchor=MSO_ANCHOR.MIDDLE, gap=4)
        y += h + 0.18
    rw = 12.73 - x
    h = window(s, x, TOP, rw, need["corridor"], "Сейчас: коридор пролога", "Гифка: коридор с дверями, за матовым стеклом светится силуэт человека", cut=(0.05, 0.06))
    half = (rw - 0.2) / 2
    window(s, x, TOP + h + 0.18, half, need["windows"], "Сейчас: окна VoidOS", "Кадр: терминал, система, файлы и системные логи открыты одновременно")
    window(s, x + half + 0.2, TOP + h + 0.18, half, need["mood"], "Ориентир: трейлер", "Кадр из трейлера студии: кабинет в бункере, красный свет, стол с монитором", color=AMBER, line=AMBER)

    # 4 — what nobody else has
    s = slide("[ 03 // МЕХАНИКИ И ПАМЯТЬ ]", "Код меняет физику зала, а сложность — ненадёжность ИИ",
              "Гифка: в /etc/void.conf ширина зала 16 меняется на 28, стены разъезжаются. Внизу два прибора с разных стен зала: манометр показывает 2.6, "
              "на табличке клапана предел 3.7. Условие в interlock.py пишется из этих двух чисел. "
              "Про режимы: на Safe Mode страшные записи закрыты притчей, на Standard в них дыры, на Bare Core они целиком.")
    rows(s, LEFT, TOP + 0.05, 6.0, [
        ("Взлом геометрии (/etc/void.conf)", "Параметры ширины и длины зала лежат в системном файле — поменяв числа, игрок физически раздвигает стены 3D-бункера и находит скрытые ниши."),
        ("Связка зала и кода", "Данные для условия (давление 2.6 бар vs порог 3.7 бар) нельзя угадать в редакторе — их нужно снять глазами с манометра и клапана на стенах."),
        ("Нарративный фильтр Safe Mode и ядро Элис", "На лёгком режиме система «бережёт» оператора и подменяет страшные логи тревожной притчей о часовщике; "
                                                     "на высоком (Bare Core) и в Цикле 42 цензура сорвана.")], 1.8)
    x = 6.98
    rw = 12.73 - x
    h = window(s, x, TOP, rw, need["walls"], "/etc/void.conf → стены зала", "Гифка: в файле void.conf ширина зала меняется с 16 на 28, стены 3D-зала раздвигаются")
    y, high = TOP + h + 0.2, END - TOP - h - 0.2
    w1 = cutout(s, x, y, high, need["gauge"], (0.30, 0.17, 0.70, 0.90), "Манометр на стене: 2.6 бар")
    w2 = cutout(s, x + w1 + 0.12, y, high, need["valve"], (0.33, 0.12, 0.80, 0.82), "Клапан на другой стене: предел 3.7 бар")
    left = x + w1 + w2 + 0.24
    box(s, left, y, 12.73 - left, high, name="Condition")
    text(s, left + 0.12, y, 12.73 - left - 0.16, high, [[("if room.pressure()", dict(size=11, font=MONO, color=CYAN))], [(" < PRESSURE_LIMIT:", dict(size=11, font=MONO, color=CYAN))],
                                                         [("2.6 < 3.7,", dict(size=14, bold=True, color=AMBER))], [("замок отпускает", dict(size=14))]],
         name="Condition text", anchor=MSO_ANCHOR.MIDDLE, gap=3)

    # 5 — what is ready
    s = slide("[ 04 // ЧТО УЖЕ ГОТОВО ]", "Полностью играбельный вертикальный срез Эпизода 0",
              "Говорить фактами. Плейтестов на видео было два, оба на build 17: 45 минут на 2K и 15 минут на 1080p, игроки без опыта кода. "
              "Цикл 42 добавлен позже (build 25), живых прохождений у него пока нет, это ближайший плейтест. "
              "Гифка: окна VoidOS, кнопка [ ПОЧЕМУ ТАК ] объясняет условие на числах с приборов, панель заметок собирает улики сама.")
    rows(s, LEFT, TOP + 0.05, 6.0, [
        ("Рабочий прототип (25–40 мин геймплея)", "Пролог, 3D-зал, собственная оконная ОС VoidOS, 7 сюжетных задач и секретные узлы, озвучка и автосбор телеметрии."),
        ("4 режима порога входа, включая Цикл 42", "Живые видео-плейтесты на игроках без опыта кода: закрыты UX-затыки по приборам, субтитрам и\u00a0подсказкам [\u00a0ПОЧЕМУ\u00a0ТАК\u00a0]."),
        ("Юридическая и экспертная база", "Получено Гос. свидетельство об авторских правах № 410 (Минкультуры РТ), проект вошёл в Топ-5 республиканского конкурса ИИ.")], 1.8)
    h = window(s, x, TOP, rw, need["desk"], "VoidOS: код, объяснение, заметки", "Гифка: окна VoidOS, объяснение условия на числах с приборов, панель «Память // Заметки»")
    y, high, w = TOP + h + 0.2, END - TOP - h - 0.2, (rw - 0.3) / 3
    for n, (big, what, color) in enumerate([("7", "сюжетных задач", CYAN), ("4", "режима входа", AMBER), ("145–175", "FPS, 2K и 1080p", CYAN)]):
        left = x + n * (w + 0.15)
        box(s, left, y, w, high, name="Metric")
        text(s, left, y, w, high, [[(big, dict(size=26, bold=True, color=color))], [(what, dict(size=13, color=MUTED))]], name="Metric text", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER, gap=3)

    # 6 — the niche
    s = slide("[ 05 // НИША И РЫНОК ]", "Мост между сюжетными триллерами и кодинг-головоломками",
              "PC, 16+. Слева и справа ниши, которые в Steam уже покупают, посередине мы. "
              "Таблица: четыре режима ведут в одну и ту же историю, меняется язык, объём помощи и то, сколько правды видно в записях станции.")
    w, h = (WIDE - 1.0) / 3, 1.25
    for n, (head, games, what, color) in enumerate([
            ("Сюжетные триллеры", "Stories Untold, Inscryption, SOMA", "Атмосфера и тактильный стол", CYAN),
            ("terminal: shattered", "PC (Steam), 16+", "Настоящий код меняет 3D-комнату", AMBER),
            ("Кодинг-головоломки", "TIS-100, Hacknet", "Работа с терминалом", CYAN)]):
        x = LEFT + n * (w + 0.5)
        box(s, x, TOP, w, h, fill=BAR if color == AMBER else CARD, line=color if color == AMBER else EDGE, name="Niche")
        text(s, x, TOP, w, h, [[(head, dict(size=17, bold=True, color=color))], [(games, dict(size=14, italic=n != 1))], [(what, dict(size=14, color=MUTED))]],
             name="Niche text", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER, gap=3)
    mid = TOP + h / 2
    arrow(s, LEFT + w + 0.06, mid, LEFT + w + 0.44, mid)
    arrow(s, LEFT + 2 * w + 0.94, mid, LEFT + 2 * w + 0.56, mid)
    y = TOP + h + 0.2
    box(s, LEFT, y, WIDE, 1.45, name="Difference")
    text(s, LEFT + 0.25, y, WIDE - 0.5, 1.45,
         [[("Наше главное отличие (УТП)", dict(size=16, bold=True, color=AMBER))],
          [("Кодинг-игры вроде ", dict(size=14)), ("TIS-100", dict(size=14, italic=True)), (" отпугивают большинство сюжетных игроков порогом входа, а в триллерах вроде ", dict(size=14)),
           ("Stories Untold", dict(size=14, italic=True)), (" терминал чисто скриптовый. ", dict(size=14)), ("У нас настоящий код меняет 3D-комнату", dict(size=14, bold=True)),
           (", но гибкая система режимов пускает внутрь и гуманитария (Safe Mode со слотами выбора), и системного программиста (Bare Core на чистом C без подсказок).", dict(size=14))]],
         name="Difference text", anchor=MSO_ANCHOR.MIDDLE, gap=3)
    y += 1.45 + 0.2
    data = [("Режим", "Язык", "Помощь", "Записи станции", "Для кого"),
            ("Safe Mode", "Python", "Слоты и все подсказки", "Под фильтром", "Гуманитарий"),
            ("Standard", "C++", "Включается по одной", "С дырами", "Знает азы"),
            ("Bare Core", "C", "Выключена", "Целиком", "Системный программист"),
            ("Цикл 42 — уже в прототипе!", "Любой из трёх", "Подсказки выгорели", "Осколки памяти", "Прошёл игру до финала")]
    cols, rh = [2.95, 1.6, 2.75, 1.93, 2.9], (END - y) / len(data)
    grid = s.shapes.add_table(len(data), len(cols), Inches(LEFT), Inches(y), Inches(sum(cols)), Inches(rh * len(data)))
    grid.name = "Modes"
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
            cell.fill.fore_color.theme_color = BAR if r in (0, 4) else CARD
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Inches(0.12)
            cell.margin_top = cell.margin_bottom = Inches(0.03)
            write_cell(cell, word, size=14, bold=r == 0 or c == 0, color=CYAN if r == 0 else (AMBER if r == 4 and c == 0 else INK))

    # 7 — the plan
    s = slide("[ 06 // ПЛАН К DEMO DAY ]", "Дорожная карта до февраля 2027: десктопный билд на Godot 4.8",
              "Обещаем одну платформу и один эпизод. К Demo Day можно скачать .exe и пройти вертикальный срез за 25–30 минут. "
              "Всё, что после Demo Day (страница в Steam, демо, Next Fest), идёт отдельным этапом и на февраль не влияет.")
    plan = [("Декабрь 2026", "Выполнено", "Прототип Эпизода 0", "Полный геймплейный и сценарный прототип в WebGL, обкатка UX сложностей и секретов на плейтестах.", CYAN),
            ("Январь 2027", "В работе", "Перенос на Godot 4.8", "Ядро Эпизода 0 на Windows. Каркасный грейбокс меняем на стилизованный 3D\u2011отсек бункера с Low\u2011Key светом и\u00a0добавляем 2D\u2011арт\u00a0Элис.", CYAN),
            ("Начало февраля 2027", "К Demo Day", "Скачиваемый .exe", "Вертикальный срез на 25–30 мин, чистовая озвучка и саунд-дизайн, серия внешних плейтестов с записью\u00a0экрана.", AMBER),
            ("Март — июнь 2027", "Пост-Demo Day", "Выход в Steam", "Страница в Steam, публичное бесплатное демо «Эпизод 0» и летний Steam Next Fest (июнь 2027).", MUTED)]
    w, h = (WIDE - 1.2) / 4, 4.2
    for n, (when, state, head, body, color) in enumerate(plan):
        x = LEFT + n * (w + 0.4)
        box(s, x, TOP, w, h, fill=BAR if color == AMBER else CARD, line=EDGE if color == MUTED else color, name="Stage")
        text(s, x + 0.2, TOP + 0.2, w - 0.3, 0.6, [[(when, dict(size=13, font=MONO, bold=True, color=color))], [(state, dict(size=12, font=MONO, color=color if color == AMBER else MUTED))]], name="Stage date", gap=3)
        text(s, x + 0.2, TOP + 0.95, w - 0.35, 0.7, [[(head, dict(size=18, bold=True))]], name="Stage head")
        text(s, x + 0.2, TOP + 1.7, w - 0.35, h - 1.85, [[(body, dict(size=15, color=MUTED))]], name="Stage text")
        if n:
            arrow(s, x - 0.36, TOP + 0.5, x - 0.04, TOP + 0.5)
    y = TOP + h + 0.3
    box(s, LEFT, y, WIDE, END - y, fill=BAR, line=AMBER, name="Scope")
    text(s, LEFT + 0.25, y, WIDE - 0.5, END - y, [[("Скоуп к Demo Day: ", dict(size=17, bold=True, color=AMBER)), ("одна платформа (Windows PC), один эпизод, один скачиваемый билд.", dict(size=17))]],
         name="Scope text", anchor=MSO_ANCHOR.MIDDLE)

    # 8 — the team, and two ways in: a link to click and a code to scan off the shared screen
    s = slide("[ 07 // КОМАНДА ]", "CrystalCore Studio (Душанбе)",
              "По одной фразе на человека: кто и за что отвечает. Потом дать секунд десять на QR-коды: левый открывает игру в браузере, правый ведёт в Telegram-канал. "
              "Коды в файле тоже кликаются, как и ссылки. С клавиатурой и мышью играть удобнее, поэтому тем, кто за компьютером, лучше ссылка.")
    s.shapes.add_picture(str(need["mark"]), Inches(LEFT + WIDE - 1.34), Inches(0.3), height=Inches(0.95)).name = "CrystalCore mark"
    s.shapes[-1]._element.nvPicPr.cNvPr.set("descr", "Логотип CrystalCore")
    people = crew["team"]
    w, h = (WIDE - 0.35 * (len(people) - 1)) / len(people), 2.4
    for n, who in enumerate(people):
        x = LEFT + n * (w + 0.35)
        box(s, x, TOP, w, h, name="Person")
        b = box(s, x + 0.22, TOP + 0.2, 0.56, 0.56, fill=BAR, line=CYAN, name="Initial")
        write(b.text_frame, [[(who["name"][0], dict(size=18, bold=True, color=CYAN, font=MONO))]], anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        text(s, x + 0.96, TOP + 0.2, w - 1.1, 0.56, [[(who["name"], dict(size=19, bold=True))]], name="Name", anchor=MSO_ANCHOR.MIDDLE)
        text(s, x + 0.22, TOP + 0.9, w - 0.4, h - 1.0, [[(who["role"], dict(size=15, bold=True, color=AMBER))], [(who["does"], dict(size=14, color=MUTED))]], name="Role", gap=4)
    y = TOP + h + 0.25
    high, half = END - y, (WIDE - 0.35) / 2
    side = high - 0.4
    site, page = GAME.replace("https://", "").rstrip("/").split("/")
    ways = [("Сыграть в браузере", "Наведи камеру телефона", [[(site + "/", dict(size=13, font=MONO, link=GAME))], [(page, dict(size=13, font=MONO, link=GAME, gap=0))]], GAME, AMBER, "QR-код: открыть игру"),
            ("Telegram-канал", "Канал студии CrystalCore", [[("@" + CHANNEL.rsplit("/", 1)[1], dict(size=16, font=MONO, link=CHANNEL))],
                                                          [("Личный контакт", dict(size=12, color=MUTED, gap=12))], [(crew["contact"], dict(size=16, font=MONO, gap=0))]], CHANNEL, CYAN, "QR-код: открыть Telegram-канал")]
    for n, (head, hint, lines, url, color, alt) in enumerate(ways):
        x = LEFT + n * (half + 0.35)
        box(s, x, y, half, high, fill=BAR, line=color, name="Way in")
        code = s.shapes.add_picture(qr(url), Inches(x + 0.2), Inches(y + 0.2), Inches(side), Inches(side))
        code.name = alt
        code._element.nvPicPr.cNvPr.set("descr", alt)
        code.click_action.hyperlink.address = url
        text(s, x + side + 0.42, y + 0.2, half - side - 0.5, side, [[(head, dict(size=18, bold=True, color=color))], [(hint, dict(size=14))]] + lines, name=head, anchor=MSO_ANCHOR.MIDDLE, gap=8)

    # 9 — what we ask for
    s = slide("[ 08 // ЗАПРОС К ПРОЖАРКЕ ]", "Три точки, где нам особенно нужен взгляд экспертов",
              "Больше не рассказывать, а спрашивать. Начать с первого вопроса, он сейчас решает больше остальных. Ответы записывать при них.")
    asks = [("Позиционирование на витрине Steam", [("Как подать реальный код в трейлере и на первых скриншотах, чтобы зацепить фанатов ", {}), ("Inscryption\u00a0/\u00a0SOMA", dict(italic=True)),
                                                   (" и не отпугнуть не-программистов ощущением «учебника по Си»?", {})]),
            ("Модель релиза", [("Что жизнеспособнее для инди-команды из 3 человек — выпустить «Эпизод 0» как бесплатный Пролог/Демо с продажей полной игры целиком, "
                                "или продавать игру по эпизодам?", {})]),
            ("Приоритет визуала к Demo Day (Godot 4.8)", [("При ограниченном ресурсе арт-команды на ближайшие 5 недель во что вложить 80% сил в 3D\u2011комнате, "
                                                          "чтобы переход от нашего Web-грейбокса дал максимальный скачок качества?", {})])]
    gap = 0.25
    h = (END - TOP - 2 * gap) / 3
    for n, (head, body) in enumerate(asks):
        y = TOP + n * (h + gap)
        box(s, LEFT, y, WIDE, h, line=AMBER if n == 0 else EDGE, fill=BAR if n == 0 else CARD, name="Question")
        text(s, LEFT + 0.2, y, 1.0, h, [[(str(n + 1), dict(size=48, bold=True, font=MONO, color=AMBER))]], name="Question number", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        text(s, LEFT + 1.4, y, WIDE - 1.6, h, [[(head, dict(size=20, bold=True, color=CYAN))], [(t, dict(dict(size=16), **o)) for t, o in body]], name="Question text", anchor=MSO_ANCHOR.MIDDLE, gap=5)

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
    r.text = nb(word)
    r.font.size, r.font.bold = Pt(size), bold
    r.font.color.theme_color = color


if __name__ == "__main__":
    build()
