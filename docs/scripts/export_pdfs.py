#!/usr/bin/env python3
"""Export TreeYear Resurgence CDC + Pitch to PDF via WeasyPrint HTML."""

from __future__ import annotations

import html
import re
from pathlib import Path

from weasyprint import HTML

ROOT = Path("/home/rutkarf/Resurgences/docs")
MD = ROOT / "CDC_Resurgences_2027.md"
CDC_PDF = ROOT / "CDC_Resurgences_2027_Romain.pdf"
PITCH_PDF = ROOT / "Pitch_Resurgences_2027.pdf"
CSS = """
@page { size: A4; margin: 16mm 14mm; }
body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 10.5pt; color: #101828; line-height: 1.4; }
h1 { color: #1A598C; font-size: 20pt; border-bottom: 2px solid #D9B340; padding-bottom: 6px; }
h2 { color: #1A598C; font-size: 14pt; page-break-before: always; margin-top: 0; }
h2:first-of-type { page-break-before: avoid; }
h3 { color: #737A85; font-size: 12pt; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 14px; font-size: 9pt; }
th, td { border: 1px solid #D0D5DD; padding: 4px 6px; vertical-align: top; }
th { background: #E8F1F8; color: #1A598C; }
code, pre { font-family: DejaVu Sans Mono, monospace; font-size: 8.5pt; }
pre { background: #F2F4F7; padding: 8px; white-space: pre-wrap; }
ul { margin: 4px 0 10px 18px; }
.meta { color: #737A85; font-size: 9pt; }
.slide { page-break-after: always; padding: 18mm 14mm; }
.slide:last-child { page-break-after: avoid; }
.slide h1 { font-size: 22pt; margin-bottom: 12px; }
.slide li { font-size: 13pt; margin: 8px 0; }
.badge { display:inline-block; background:#1A598C; color:#fff; padding:2px 8px; border-radius:4px; font-size:9pt; }
"""


def md_inline(text: str) -> str:
    text = html.escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    return text


def md_to_html(md: str) -> str:
    lines = md.splitlines()
    out = ["<!doctype html><html><head><meta charset='utf-8'><style>" + CSS + "</style></head><body>"]
    i = 0
    first_h2 = True
    while i < len(lines):
        raw = lines[i]
        if not raw.strip():
            i += 1
            continue
        if raw.startswith("# "):
            out.append(f"<h1>{md_inline(raw[2:])}</h1>")
            i += 1
            continue
        if raw.startswith("## "):
            cls = " style='page-break-before:avoid'" if first_h2 else ""
            first_h2 = False
            out.append(f"<h2{cls}>{md_inline(raw[3:])}</h2>")
            i += 1
            continue
        if raw.startswith("### "):
            out.append(f"<h3>{md_inline(raw[4:])}</h3>")
            i += 1
            continue
        if raw.strip() == "---":
            out.append("<hr/>")
            i += 1
            continue
        if raw.strip().startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.match(r"^:?-+:?$", c or "") for c in cells):
                    rows.append(cells)
                i += 1
            if rows:
                out.append("<table>")
                for ri, row in enumerate(rows):
                    tag = "th" if ri == 0 else "td"
                    out.append("<tr>" + "".join(f"<{tag}>{md_inline(c)}</{tag}>" for c in row) + "</tr>")
                out.append("</table>")
            continue
        if raw.strip().startswith("- "):
            out.append("<ul>")
            while i < len(lines) and lines[i].strip().startswith("- "):
                out.append(f"<li>{md_inline(lines[i].strip()[2:])}</li>")
                i += 1
            out.append("</ul>")
            continue
        if re.match(r"^\d+\.\s+", raw.strip()):
            out.append("<ol>")
            while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
                text = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                out.append(f"<li>{md_inline(text)}</li>")
                i += 1
            out.append("</ol>")
            continue
        if raw.strip().startswith("```"):
            i += 1
            buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(html.escape(lines[i]))
                i += 1
            i += 1
            out.append("<pre>" + "\n".join(buf) + "</pre>")
            continue
        out.append(f"<p>{md_inline(raw.strip())}</p>")
        i += 1
    out.append("</body></html>")
    return "\n".join(out)


PITCH_SLIDES = [
    ("TREEYEAR RESURGENCE", [
        "TODO spatiale · Multijoueur · +1 M4T3R / bloc",
        "PO Romain · Admin Global Rutkarf · Coach minotOR",
        "Palette Baltique / gris R4V3 / or fracturé 10%",
        "v1.5 — documents DOCX · PPTX · PDF",
    ]),
    ("Identité & assets", [
        "26 pseudos seed · adversaire de base Rutkarf",
        "Avatar pixel glass cyberpunk · Apply = prep mentale",
        "10 GLTF/STL (marche d’escalier incluse)",
        "Son redeem RAW TEKNO cypherpunk (Mario-coin pitch)",
    ]),
    ("Temps & économie", [
        "5 min + 1 min pause · 10 blocs/h · 240/jour · 87 600/an",
        "1 M4T3R / bloc done · reward nuit ON",
        "Wager 1–100 · ≤ earned du jour · obligatoire",
        "Skuad libre · défi ou union · wager collectif",
    ]),
    ("minotOR coach", [
        "Familier 3D safe & bienveillant",
        "Silhouette : minotaure soft Baltique + accents or (décision figée)",
        "Mini-scènes PWA interactives",
        "Rétrospective weekly dimanche 20h (auto)",
    ]),
    ("Stack & mesh", [
        "Angular + Bootstrap + Three.js · CI4 LTS API",
        "PaaS Docker + local + ngrok",
        "Mesh : Tor (après PaaS) · Pi · HackRF · Cardputer · Bruce",
        "API publique · mirroring nom web · sans domaine",
    ]),
    ("Call to action", [
        "CDC PDF/DOCX + Pitch PDF/PPTX prêts",
        "Pool joueurs + audio + GLTF livrés",
        "Prochaine étape build : scaffold Angular + CI4",
        "Moins de questions — exécution",
    ]),
]


def pitch_html() -> str:
    parts = [
        "<!doctype html><html><head><meta charset='utf-8'><style>",
        CSS,
        "body{margin:0}",
        "</style></head><body>",
    ]
    for title, bullets in PITCH_SLIDES:
        parts.append("<section class='slide'>")
        parts.append(f"<div class='badge'>TreeYear Resurgence</div>")
        parts.append(f"<h1>{html.escape(title)}</h1><ul>")
        for b in bullets:
            parts.append(f"<li>{html.escape(b)}</li>")
        parts.append("</ul></section>")
    parts.append("</body></html>")
    return "\n".join(parts)


def main():
    cdc_html = md_to_html(MD.read_text(encoding="utf-8"))
    HTML(string=cdc_html, base_url=str(ROOT)).write_pdf(CDC_PDF)
    HTML(string=pitch_html(), base_url=str(ROOT)).write_pdf(PITCH_PDF)
    print(f"CDC PDF  → {CDC_PDF} ({CDC_PDF.stat().st_size} bytes)")
    print(f"Pitch PDF → {PITCH_PDF} ({PITCH_PDF.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
