#!/usr/bin/env python3
"""Export dictionnaire Merise TreeYear — charte Baltique / gris / or → DOCX + PDF."""

from __future__ import annotations

import html
import re
import shutil
import subprocess
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path("/home/rutkarf/Resurgences")
MERISE = ROOT / "docs" / "merise"
OUT_DIR = ROOT / "docs"
DOCX = OUT_DIR / "Dictionnaire_Merise_TreeYear.docx"
PDF = OUT_DIR / "Dictionnaire_Merise_TreeYear.pdf"
HTML_TMP = OUT_DIR / "Dictionnaire_Merise_TreeYear.html"
DESKTOP = Path.home() / "Bureau"

SOURCES = [
    MERISE / "00_README.md",
    MERISE / "01_DICTIONNAIRE_DONNEES.md",
    MERISE / "02_MCD.md",
    MERISE / "03_MLD.md",
    MERISE / "04_MATRICE_RG_T.md",
]

BALTIC_DOC = RGBColor(0x1A, 0x59, 0x8C)
GREY_DOC = RGBColor(0x73, 0x7A, 0x85)
GOLD_DOC = RGBColor(0xD9, 0xB3, 0x40)

CSS = """
@page {
  size: A4;
  margin: 12mm 11mm 14mm 11mm;
  @bottom-center {
    content: "Dictionnaire Merise · TreeYear Resurgence  ·  " counter(page);
    font-size: 8pt; color: #737A85; font-family: DejaVu Sans, sans-serif;
  }
  @top-right {
    content: "Baltique · Gris R4V3 · Or 10%";
    font-size: 7pt; color: #D9B340; font-family: DejaVu Sans, sans-serif;
  }
}
body {
  font-family: DejaVu Sans, Arial, sans-serif;
  font-size: 8.5pt; color: #101828; line-height: 1.3;
}
h1 {
  color: #1A598C; font-size: 18pt; margin: 0 0 8px;
  border-bottom: 3px solid #D9B340; padding-bottom: 8px;
  page-break-before: always;
}
h1.first { page-break-before: avoid; }
h2 {
  color: #fff; background: #1A598C;
  font-size: 10.5pt; margin: 10px 0 6px; padding: 6px 10px;
  border-left: 5px solid #D9B340;
}
h3 {
  color: #1A598C; font-size: 9.5pt; margin: 8px 0 4px;
  border-bottom: 1px solid #D9B34055; padding-bottom: 2px;
}
table {
  border-collapse: collapse; width: 100%;
  margin: 4px 0 8px; font-size: 7pt;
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
ul, ol { margin: 2px 0 6px 16px; padding: 0; }
li { margin: 1px 0; }
p { margin: 3px 0 5px; }
em { color: #1A598C; font-style: italic; }
strong { color: #101828; }
hr { border: none; border-top: 1px solid #D9B34066; margin: 6px 0; }
.gold-rule { height: 3px; background: linear-gradient(90deg, #1A598C, #D9B340, #737A85); margin: 6px 0 10px; }
.cover-meta {
  background: linear-gradient(135deg, #1A598C18, #D9B34022);
  border-left: 4px solid #1A598C;
  padding: 8px 10px; margin: 8px 0 12px; font-size: 8pt; color: #737A85;
}
.diagram-note {
  background: #F7F4EA; border: 1px solid #D9B34066;
  padding: 6px 8px; margin: 4px 0 8px; font-size: 7.5pt; color: #737A85;
}
"""


def load_merged_md() -> str:
    parts = []
    for path in SOURCES:
        if not path.exists():
            raise FileNotFoundError(path)
        parts.append(path.read_text(encoding="utf-8").rstrip())
    return "\n\n---\n\n".join(parts) + "\n"


def strip_fenced_blocks(md: str) -> str:
    """Replace mermaid/code fences with a short note for print exports."""

    def repl(m: re.Match) -> str:
        lang = (m.group(1) or "").strip().lower()
        if lang == "mermaid":
            return (
                "\n> Diagramme Mermaid : voir `docs/merise/02_MCD.md` "
                "(rendu interactif dans Cursor).\n"
            )
        return f"\n> Bloc code (`{lang or 'code'}`) omis à l’export print.\n"

    return re.sub(r"```([\w-]*)\n.*?```", repl, md, flags=re.DOTALL)


def set_run_font(run, size=9, bold=False, color=None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    run.font.size = Pt(size)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def add_para(doc, text, *, size=9, bold=False, space_after=4, align=None, color=None):
    p = doc.add_paragraph()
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
                        size=7,
                        bold=(i == 0),
                        color=BALTIC_DOC if i == 0 else None,
                    )
    doc.add_paragraph()


def clean_md(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"\*(.+?)\*", r"\1", text)
    text = re.sub(r"^>\s*", "", text)
    return text


def md_to_docx(md: str, out: Path):
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(1.2)
        section.bottom_margin = Cm(1.4)
        section.left_margin = Cm(1.3)
        section.right_margin = Cm(1.3)

    lines = md.splitlines()
    i = 0
    first_h1 = True
    while i < len(lines):
        raw = lines[i].rstrip()
        if not raw.strip():
            i += 1
            continue
        if raw.startswith("# "):
            if not first_h1:
                doc.add_page_break()
            first_h1 = False
            add_para(
                doc,
                clean_md(raw[2:]),
                size=18,
                bold=True,
                align=WD_ALIGN_PARAGRAPH.CENTER,
                color=BALTIC_DOC,
                space_after=6,
            )
            i += 1
            continue
        if raw.startswith("## "):
            add_para(doc, clean_md(raw[3:]), size=12, bold=True, color=BALTIC_DOC, space_after=5)
            i += 1
            continue
        if raw.startswith("### "):
            add_para(doc, clean_md(raw[4:]), size=10, bold=True, color=GOLD_DOC, space_after=3)
            i += 1
            continue
        if raw.strip() == "---":
            i += 1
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
                set_run_font(run, size=8)
                p.paragraph_format.space_after = Pt(1)
                i += 1
            continue
        if re.match(r"^\d+\.\s+", raw.strip()):
            while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
                text = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                p = doc.add_paragraph(style="List Number")
                run = p.add_run(clean_md(text))
                set_run_font(run, size=8)
                i += 1
            continue
        if raw.strip().startswith(">"):
            add_para(doc, clean_md(raw.strip()), size=8, color=GREY_DOC, space_after=3)
            i += 1
            continue
        add_para(doc, clean_md(raw.strip()), size=8, space_after=3)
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
    first_h1 = True
    while i < len(lines):
        raw = lines[i]
        if not raw.strip():
            i += 1
            continue
        if raw.startswith("# "):
            cls = "first" if first_h1 else ""
            first_h1 = False
            out.append(f"<h1 class=\"{cls}\">{md_inline_html(raw[2:])}</h1>")
            out.append('<div class="gold-rule"></div>')
            i += 1
            continue
        if raw.startswith("## "):
            out.append(f"<h2>{md_inline_html(raw[3:])}</h2>")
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
        if raw.strip().startswith(">"):
            out.append(f'<div class="diagram-note">{md_inline_html(raw.strip().lstrip("> ").strip())}</div>')
            i += 1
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
        # bold meta lines under first title
        if raw.strip().startswith("**") and first_h1 is False:
            out.append(f"<p>{md_inline_html(raw.strip())}</p>")
            i += 1
            continue
        out.append(f"<p>{md_inline_html(raw.strip())}</p>")
        i += 1
    out.append("</body></html>")
    return "\n".join(out)


def copy_desktop(*paths: Path):
    if not DESKTOP.is_dir():
        print(f"Bureau introuvable: {DESKTOP}")
        return
    for p in paths:
        dest = DESKTOP / p.name
        shutil.copy2(p, dest)
        print(f"Bureau ← {dest}")


def main():
    md_raw = load_merged_md()
    md = strip_fenced_blocks(md_raw)

    md_to_docx(md, DOCX)
    HTML_TMP.write_text(md_to_html(md), encoding="utf-8")

    try:
        subprocess.check_call(
            [
                "python3",
                "-c",
                "from weasyprint import HTML; "
                f"HTML(filename=r'{HTML_TMP}', base_url=r'{OUT_DIR}').write_pdf(r'{PDF}')",
            ]
        )
    except Exception as e:
        print("PDF error", e, file=sys.stderr)
        raise

    print(f"DOCX → {DOCX} ({DOCX.stat().st_size} bytes)")
    print(f"PDF  → {PDF} ({PDF.stat().st_size} bytes)")
    copy_desktop(DOCX, PDF)


if __name__ == "__main__":
    main()
