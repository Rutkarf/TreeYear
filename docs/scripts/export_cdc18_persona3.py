#!/usr/bin/env python3
"""Export CDC TreeYear (sans persona) + persona optionnel séparé — Baltique/gris/or."""

from __future__ import annotations

import html
import re
import subprocess
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation
from pptx.dml.color import RGBColor as PptRGB
from pptx.util import Inches, Pt as PptPt

ROOT = Path("/home/rutkarf/Resurgences/docs")
MD = ROOT / "CDC_TreeYear_ToDoList4Resurgences.md"
DOCX = ROOT / "CDC_TreeYear_ToDoList4Resurgences.docx"
PPTX = ROOT / "CDC_TreeYear_ToDoList4Resurgences.pptx"
PDF = ROOT / "CDC_TreeYear_ToDoList4Resurgences.pdf"
HTML = ROOT / "CDC_TreeYear_ToDoList4Resurgences.html"

PERSONA_MD = ROOT / "Persona_Romain_Bouazza_TreeYear.md"
PERSONA_DOCX = ROOT / "Persona_Romain_Bouazza_TreeYear.docx"
PERSONA_PDF = ROOT / "Persona_Romain_Bouazza_TreeYear.pdf"
PERSONA_HTML = ROOT / "Persona_Romain_Bouazza_TreeYear.html"
DESKTOP = Path.home() / "Bureau"

BALTIC_DOC = RGBColor(0x1A, 0x59, 0x8C)
GREY_DOC = RGBColor(0x73, 0x7A, 0x85)
GOLD_DOC = RGBColor(0xD9, 0xB3, 0x40)
BALTIC = PptRGB(0x1A, 0x59, 0x8C)
GREY = PptRGB(0x73, 0x7A, 0x85)
GOLD = PptRGB(0xD9, 0xB3, 0x40)
INK = PptRGB(0x10, 0x18, 0x28)

CSS = """
@page {
  size: A4;
  margin: 10mm 10mm 12mm 10mm;
  @bottom-center {
    content: "TreeYear : ToDoList4Resurgences  ·  " counter(page) " / " counter(pages);
    /* override via .doc-persona footer if needed */
    font-size: 8pt; color: #737A85; font-family: DejaVu Sans, sans-serif;
  }
  @top-right {
    content: "Baltique · Gris R4V3 · Or 10%";
    font-size: 7pt; color: #D9B340; font-family: DejaVu Sans, sans-serif;
  }
}
body {
  font-family: DejaVu Sans, Arial, sans-serif;
  font-size: 8.4pt; color: #101828; line-height: 1.22;
}
h1 {
  color: #1A598C; font-size: 16pt; margin: 0 0 4px;
  border-bottom: 2px solid #D9B340; padding-bottom: 4px;
  letter-spacing: 0.03em;
}
h1.annexe {
  page-break-before: always;
  page-break-after: avoid;
  margin-top: 0;
}
.cover-meta {
  background: linear-gradient(135deg, #1A598C18, #D9B34022);
  border-left: 4px solid #1A598C;
  padding: 5px 8px; margin: 4px 0 6px; font-size: 7.6pt; color: #737A85;
}
/* Densité : pas de saut forcé — le contenu suivant comble le blanc */
h2 {
  color: #fff; background: #1A598C;
  font-size: 9.5pt; margin: 7px 0 4px; padding: 4px 8px;
  page-break-before: auto; page-break-after: avoid;
  border-left: 4px solid #D9B340;
  break-inside: avoid;
}
h2.first { margin-top: 2px; }
h2.persona {
  background: linear-gradient(90deg, #1A598C, #2a6a9e);
  border-left-color: #D9B340;
}
h2.persona-start { page-break-before: avoid; }
h3 {
  color: #1A598C; font-size: 8.6pt; margin: 4px 0 2px;
  border-bottom: 1px solid #D9B34055; padding-bottom: 1px;
  page-break-after: avoid;
}
table {
  border-collapse: collapse; width: 100%;
  margin: 2px 0 5px; font-size: 7.2pt;
  page-break-inside: avoid;
}
th {
  background: #1A598C; color: #fff;
  border: 1px solid #154a75; padding: 2px 4px; text-align: left;
}
td {
  border: 1px solid #D0D5DD; padding: 2px 4px; vertical-align: top;
}
tr:nth-child(even) td { background: #F2F6FA; }
code { font-family: DejaVu Sans Mono, monospace; font-size: 7pt; color: #1A598C; }
ul, ol { margin: 1px 0 4px 14px; padding: 0; }
li { margin: 0; }
p { margin: 1px 0 3px; }
em { color: #1A598C; font-style: italic; }
strong { color: #101828; }
hr { border: none; border-top: 1px solid #D9B34066; margin: 4px 0; }
.gold-rule { height: 2px; background: linear-gradient(90deg, #1A598C, #D9B340, #737A85); margin: 3px 0 6px; }
pre, .tree {
  background: #F2F6FA; border: 1px solid #D0D5DD; padding: 4px 6px;
  font-family: DejaVu Sans Mono, monospace; font-size: 7pt;
  margin: 2px 0 5px; white-space: pre-wrap; page-break-inside: avoid;
}
"""


def set_run_font(run, size=9, bold=False, color=None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    run.font.size = Pt(size)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def add_para(doc, text, *, size=9, bold=False, space_after=4, align=None, color=None, style=None):
    p = doc.add_paragraph(style=style) if style else doc.add_paragraph()
    if align is not None:
        p.alignment = align
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold, color=color)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    return p


def parse_table_rows(lines):
    rows = []
    for line in lines:
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if all(re.match(r"^:?-+:?$", c or "") for c in cells):
            continue
        rows.append(cells)
    return rows


def add_table(doc, rows):
    if not rows:
        return
    cols = max(len(r) for r in rows)
    table = doc.add_table(rows=len(rows), cols=cols)
    table.style = "Table Grid"
    for i, row in enumerate(rows):
        for j in range(cols):
            cell = table.rows[i].cells[j]
            cell.text = row[j] if j < len(row) else ""
            for p in cell.paragraphs:
                for run in p.runs:
                    set_run_font(
                        run,
                        size=8,
                        bold=(i == 0),
                        color=BALTIC_DOC if i == 0 else None,
                    )
    doc.add_paragraph()


def clean_md(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"\*(.+?)\*", r"\1", text)
    return text


def md_to_docx(md: str, out: Path):
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(1.2)
        section.bottom_margin = Cm(1.4)
        section.left_margin = Cm(1.4)
        section.right_margin = Cm(1.4)

    lines = md.splitlines()
    i = 0
    first_h2 = True
    while i < len(lines):
        raw = lines[i].rstrip()
        if not raw.strip():
            i += 1
            continue
        if raw.startswith("# "):
            add_para(
                doc,
                clean_md(raw[2:]),
                size=22,
                bold=True,
                align=WD_ALIGN_PARAGRAPH.CENTER,
                color=BALTIC_DOC,
                space_after=6,
            )
            i += 1
            continue
        if raw.startswith("# ") and ("ANNEXE" in raw.upper() or "PERSONA" in raw.upper()):
            doc.add_page_break()
            add_para(
                doc,
                clean_md(raw[2:]),
                size=16,
                bold=True,
                align=WD_ALIGN_PARAGRAPH.CENTER,
                color=GOLD_DOC,
                space_after=6,
            )
            i += 1
            continue
        if raw.startswith("## "):
            title = clean_md(raw[3:])
            # Densité : pas de saut sauf démarrage annexe persona
            if ("Page 19" in title) or title.upper().startswith("ANNEXE"):
                doc.add_page_break()
            first_h2 = False
            color = GOLD_DOC if ("Persona" in title or "Romain" in title) else BALTIC_DOC
            add_para(doc, title, size=11, bold=True, color=color, space_after=3)
            i += 1
            continue
        if raw.startswith("### "):
            add_para(doc, clean_md(raw[4:]), size=9, bold=True, color=BALTIC_DOC, space_after=2)
            i += 1
            continue
        if raw.strip() == "---":
            i += 1
            continue
        if raw.strip().startswith("```"):
            block = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block.append(lines[i])
                i += 1
            if i < len(lines):
                i += 1
            add_para(doc, "\n".join(block), size=7, color=GREY_DOC, space_after=3)
            continue
        if raw.lstrip().startswith("|"):
            block = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                block.append(lines[i])
                i += 1
            add_table(doc, parse_table_rows(block))
            continue
        if raw.strip().startswith("- "):
            while i < len(lines) and lines[i].strip().startswith("- "):
                p = doc.add_paragraph(style="List Bullet")
                run = p.add_run(clean_md(lines[i].strip()[2:]))
                set_run_font(run, size=9)
                p.paragraph_format.space_after = Pt(1)
                i += 1
            continue
        if re.match(r"^\d+\.\s+", raw.strip()):
            while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
                text = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                p = doc.add_paragraph(style="List Number")
                run = p.add_run(clean_md(text))
                set_run_font(run, size=9)
                i += 1
            continue
        if raw.strip().startswith("*") and raw.strip().endswith("*"):
            add_para(doc, clean_md(raw.strip()), size=8, color=BALTIC_DOC, space_after=4)
            i += 1
            continue
        add_para(doc, clean_md(raw.strip()), size=9, space_after=3)
        i += 1

    doc.save(out)


def md_inline_html(text: str) -> str:
    text = html.escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\*(.+?)\*", r"<em>\1</em>", text)
    return text


def md_to_html(md: str) -> str:
    lines = md.splitlines()
    out = [
        "<!doctype html><html><head><meta charset='utf-8'><style>",
        CSS,
        "</style></head><body>",
    ]
    i = 0
    first_h2 = True
    saw_h1 = False
    while i < len(lines):
        raw = lines[i]
        if not raw.strip():
            i += 1
            continue
        if raw.startswith("# "):
            title = raw[2:]
            cls = "annexe" if ("ANNEXE" in title.upper() or (saw_h1 and "PERSONA" in title.upper())) else ""
            out.append(f"<h1 class=\"{cls}\">{md_inline_html(title)}</h1>")
            out.append('<div class="gold-rule"></div>')
            saw_h1 = True
            i += 1
            continue
        if raw.startswith("## "):
            cls = ["first"] if first_h2 else []
            first_h2 = False
            title = raw[3:]
            if "Persona" in title or "Romain" in title or title.startswith("PERSONA"):
                cls.append("persona")
            if "Page 19" in title or title.upper().startswith("ANNEXE"):
                cls.append("persona-start")
            out.append(f"<h2 class=\"{' '.join(cls)}\">{md_inline_html(title)}</h2>")
            i += 1
            continue
        if raw.startswith("### "):
            out.append(f"<h3>{md_inline_html(raw[4:])}</h3>")
            i += 1
            continue
        if raw.strip() == "---":
            out.append("<hr/>")
            i += 1
            continue
        if raw.strip().startswith("```"):
            block = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block.append(lines[i])
                i += 1
            if i < len(lines):
                i += 1
            out.append("<pre class=\"tree\">" + html.escape("\n".join(block)) + "</pre>")
            continue
        if saw_h1 and first_h2 and not raw.startswith("#") and not raw.startswith("|"):
            buf = [raw.strip()]
            i += 1
            while i < len(lines) and not lines[i].startswith("##") and lines[i].strip() != "---":
                if lines[i].strip():
                    buf.append(lines[i].strip())
                i += 1
            out.append('<div class="cover-meta">' + "<br/>".join(md_inline_html(b) for b in buf) + "</div>")
            continue
        if raw.strip().startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.match(r"^:?-+:?$", c or "") for c in cells):
                    rows.append(cells)
                i += 1
            out.append("<table>")
            for ri, row in enumerate(rows):
                tag = "th" if ri == 0 else "td"
                out.append(
                    "<tr>"
                    + "".join(f"<{tag}>{md_inline_html(c)}</{tag}>" for c in row)
                    + "</tr>"
                )
            out.append("</table>")
            continue
        if raw.strip().startswith("- "):
            out.append("<ul>")
            while i < len(lines) and lines[i].strip().startswith("- "):
                out.append(f"<li>{md_inline_html(lines[i].strip()[2:])}</li>")
                i += 1
            out.append("</ul>")
            continue
        if re.match(r"^\d+\.\s+", raw.strip()):
            out.append("<ol>")
            while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
                text = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                out.append(f"<li>{md_inline_html(text)}</li>")
                i += 1
            out.append("</ol>")
            continue
        out.append(f"<p>{md_inline_html(raw.strip())}</p>")
        i += 1
    out.append("</body></html>")
    return "\n".join(out)


def add_slide(prs, title, bullets, color=BALTIC):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text = title
    body = slide.placeholders[1].text_frame
    body.clear()
    for idx, b in enumerate(bullets):
        p = body.paragraphs[0] if idx == 0 else body.add_paragraph()
        p.text = b
        p.level = 0
        p.font.size = PptPt(15)
        p.font.name = "Calibri"
        p.font.color.rgb = INK
    for run in slide.shapes.title.text_frame.paragraphs[0].runs:
        run.font.size = PptPt(22)
        run.font.bold = True
        run.font.color.rgb = color
        run.font.name = "Calibri"


def build_pptx(out: Path):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    s = prs.slides.add_slide(prs.slide_layouts[0])
    s.shapes.title.text = "TreeYear : ToDoList4Resurgences"
    s.placeholders[1].text = (
        "CAHIER DES CHARGES · 18 sections techniques anonymes\n"
        "Persona : document séparé optionnel (non joint par défaut)\n"
        "Resurgences · 111 rue Consolat · 13001 Marseille\n"
        "STRICTEMENT CONFIDENTIEL · v1.0"
    )
    for run in s.shapes.title.text_frame.paragraphs[0].runs:
        run.font.size = PptPt(30)
        run.font.bold = True
        run.font.color.rgb = BALTIC
    for p in s.placeholders[1].text_frame.paragraphs:
        for run in p.runs:
            run.font.size = PptPt(14)
            run.font.color.rgb = GREY

    slides = [
        ("01–04 · Couverture · Sommaire · Contexte", [
            "Titre : TreeYear : ToDoList4Resurgences · CONFIDENTIEL",
            "Cliente Resurgences 111 rue Consolat · prestataire agence",
            "Double contrat : ToDoList CRUD + surcouche TreeYear",
            "18 sections anonymes · sans persona nominatif",
        ], BALTIC),
        ("05–08 · Rôles · Sécu · Arborescence · CRUD", [
            "Rôles visiteur / user / joueur / admin système (pseudo)",
            "Sécurité hash · PDO · session · owner · CSRF · rate-limit",
            "Arborescence pages + API publique",
            "Inscription · login · CRUD tâches · statuts · priorités",
        ], BALTIC),
        ("09–11 · RG · Parcours · Recette T01–T12", [
            "RG01–RG13 verbatim · schéma users/tasks",
            "Parcours 10 étapes · UI débutants · responsive",
            "Recette T01–T12 · livrables SQL/README/démo",
            "Bonus non bloquants (tags, archive, API REST…)",
        ], GOLD),
        ("12–15 · TreeYear · M4T3R · Multi · Stack", [
            "5+1 · 87600 · bandes SLEEP…PERSO · Discord punches",
            "Faucet idempotent · wager 1–100 · Skuad 5%",
            "Multi · minotOR · 10 GLTF · classements",
            "Angular+Bootstrap+CI4+Three.js+PWA · mesh host",
        ], GREY),
        ("16–18 · DA · Synthèse · Livraison", [
            "Charte Baltique / gris / or · glass cyberpunk",
            "Mapping exigences cliente → couverture technique",
            "Jalons scaffold → T01–T12 → TreeYear → recette",
            "Checklist go/no-go socle",
        ], GREY),
    ]
    for title, bullets, color in slides:
        add_slide(prs, title, bullets, color)
    prs.save(out)


def write_pdf(html_path: Path, pdf_path: Path):
    subprocess.check_call(
        [
            "python3",
            "-c",
            "from weasyprint import HTML; "
            f"HTML(filename=r'{html_path}', base_url=r'{ROOT}').write_pdf(r'{pdf_path}')",
        ]
    )


def export_bundle(md_path: Path, stem: str, *, with_pptx: bool = False):
    md = md_path.read_text(encoding="utf-8")
    for banned in ("SASU", "R&D", "AGEFIPH", "BGE"):
        if banned in md and "Persona" not in md_path.name:
            print(f"WARN: '{banned}' still in {md_path.name}", file=sys.stderr)

    docx = ROOT / f"{stem}.docx"
    pdf = ROOT / f"{stem}.pdf"
    html_path = ROOT / f"{stem}.html"

    md_to_docx(md, docx)
    html_body = md_to_html(md)
    if "Persona" in stem:
        html_body = html_body.replace(
            "TreeYear : ToDoList4Resurgences  ·  ",
            "Persona Romain Bouazza (optionnel)  ·  ",
        )
    html_path.write_text(html_body, encoding="utf-8")
    write_pdf(html_path, pdf)

    print(f"DOCX → {docx} ({docx.stat().st_size} bytes)")
    print(f"PDF  → {pdf} ({pdf.stat().st_size} bytes)")

    if with_pptx:
        build_pptx(PPTX)
        print(f"PPTX → {PPTX} ({PPTX.stat().st_size} bytes)")

    return docx, pdf


def copy_desktop(*paths: Path):
    if not DESKTOP.is_dir():
        return
    import shutil

    for p in paths:
        shutil.copy2(p, DESKTOP / p.name)
        print(f"Bureau ← {DESKTOP / p.name}")


def main():
    cdc_docx, cdc_pdf = export_bundle(MD, "CDC_TreeYear_ToDoList4Resurgences", with_pptx=True)
    per_docx, per_pdf = export_bundle(PERSONA_MD, "Persona_Romain_Bouazza_TreeYear", with_pptx=False)
    copy_desktop(cdc_docx, cdc_pdf, PPTX, per_docx, per_pdf, MD, PERSONA_MD)


if __name__ == "__main__":
    main()

