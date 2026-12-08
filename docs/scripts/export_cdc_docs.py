#!/usr/bin/env python3
"""Export Resurgences / TreeYear Resurgence CDC Markdown → DOCX + PPTX."""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation
from pptx.dml.color import RGBColor as PptRGB
from pptx.util import Inches, Pt as PptPt

ROOT = Path("/home/rutkarf/Resurgences")
MD_PATH = ROOT / "docs" / "CDC_Resurgences_2027.md"
DOCX_PATH = ROOT / "docs" / "CDC_Resurgences_2027_Romain.docx"
PPTX_PATH = ROOT / "docs" / "Pitch_Resurgences_2027.pptx"

# Palette TreeYear Resurgence
BALTIC = PptRGB(0x1A, 0x59, 0x8C)
GREY = PptRGB(0x73, 0x7A, 0x85)
GOLD = PptRGB(0xD9, 0xB3, 0x40)
INK = PptRGB(0x10, 0x18, 0x28)


def set_run_font(run, size=11, bold=False, color=None):
 run.font.name = "Calibri"
 run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
 run.font.size = Pt(size)
 run.bold = bold
 if color is not None:
 run.font.color.rgb = color


def add_para(doc, text, *, style=None, size=11, bold=False, space_after=6, align=None, color=None):
 p = doc.add_paragraph(style=style) if style else doc.add_paragraph()
 if align is not None:
 p.alignment = align
 run = p.add_run(text)
 set_run_font(run, size=size, bold=bold, color=color)
 p.paragraph_format.space_after = Pt(space_after)
 p.paragraph_format.space_before = Pt(0)
 return p


def parse_table_rows(lines: list[str]) -> list[list[str]]:
 rows = []
 for line in lines:
 if not line.strip().startswith("|"):
 break
 cells = [c.strip() for c in line.strip().strip("|").split("|")]
 if all(re.match(r"^:?-+:?$", c or "") for c in cells):
 continue
 rows.append(cells)
 return rows


def add_table(doc, rows: list[list[str]]):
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
 set_run_font(run, size=9, bold=(i == 0))
 doc.add_paragraph()


def md_to_docx(md_text: str, out: Path):
 doc = Document()
 for section in doc.sections:
 section.top_margin = Cm(1.8)
 section.bottom_margin = Cm(1.8)
 section.left_margin = Cm(2.0)
 section.right_margin = Cm(2.0)

 lines = md_text.splitlines()
 i = 0
 while i < len(lines):
 line = lines[i]
 raw = line.rstrip()

 if not raw.strip():
 i += 1
 continue

 if raw.startswith("# "):
 add_para(
 doc,
 raw[2:].strip(),
 size=22,
 bold=True,
 space_after=12,
 align=WD_ALIGN_PARAGRAPH.CENTER,
 color=RGBColor(0x1A, 0x59, 0x8C),
 )
 i += 1
 continue

 if raw.startswith("## "):
 doc.add_page_break()
 add_para(
 doc,
 raw[3:].strip(),
 size=16,
 bold=True,
 space_after=10,
 color=RGBColor(0x1A, 0x59, 0x8C),
 )
 i += 1
 continue

 if raw.startswith("### "):
 add_para(doc, raw[4:].strip(), size=13, bold=True, space_after=8, color=RGBColor(0x73, 0x7A, 0x85))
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

 if re.match(r"^\d+\.\s+", raw.strip()):
 text = re.sub(r"^\d+\.\s+", "", raw.strip())
 text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
 text = re.sub(r"`([^`]+)`", r"\1", text)
 p = doc.add_paragraph(style="List Number")
 run = p.add_run(text)
 set_run_font(run, size=11)
 i += 1
 continue

 if raw.strip().startswith("- "):
 text = raw.strip()[2:]
 text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
 text = re.sub(r"`([^`]+)`", r"\1", text)
 p = doc.add_paragraph(style="List Bullet")
 run = p.add_run(text)
 set_run_font(run, size=11)
 i += 1
 continue

 if raw.strip().startswith("*") and raw.strip().endswith("*") and not raw.strip().startswith("**"):
 add_para(doc, raw.strip().strip("*").strip(), size=10, space_after=8)
 i += 1
 continue

 text = re.sub(r"\*\*(.+?)\*\*", r"\1", raw.strip())
 text = re.sub(r"`([^`]+)`", r"\1", text)
 add_para(doc, text, size=11, space_after=6)
 i += 1

 # Append TreeYear decisions appendix
 doc.add_page_break()
 add_para(doc, "Annexe — Décisions TreeYear Resurgence (07/12/2026)", size=16, bold=True, color=RGBColor(0x1A, 0x59, 0x8C))
 add_para(
 doc,
 "Produit : TreeYear Resurgence · PO : Romain · Admin adversaire : Rutkarf · 26 joueurs pseudo · "
 "Avatar pixel glass cyberpunk · Palette bleu Baltique / gris R4V3 / 10% or fracturé · "
 "10 GLTF/STL · Apply = cadre préparation mentale · Done = son redeem M4T3R · Skipped = gris · /OFF = cendre · "
 "Classements ×3 · Wager M4T3R obligatoire · Ligues infinies + Skuad · Guilde ouverte · "
 "PWA + widget logo 3D · exports CSV/JSON/DOCX/PPTX weekly · Auth pseudo/mdp + OAuth2 + Discord · "
 "API publique · mirroring de nom web (sans domaine) · hébergement CI4 documenté.",
 size=11,
 )
 doc.save(out)


def add_slide(prs, title: str, bullets: list[str], title_color=BALTIC):
 layout = prs.slide_layouts[1]
 slide = prs.slides.add_slide(layout)
 slide.shapes.title.text = title
 body = slide.placeholders[1].text_frame
 body.clear()
 for idx, b in enumerate(bullets):
 p = body.paragraphs[0] if idx == 0 else body.add_paragraph()
 p.text = b
 p.level = 0
 p.font.size = PptPt(17)
 p.font.name = "Calibri"
 p.font.color.rgb = INK
 for run in slide.shapes.title.text_frame.paragraphs[0].runs:
 run.font.size = PptPt(26)
 run.font.bold = True
 run.font.color.rgb = title_color
 run.font.name = "Calibri"
 return slide


def add_title_slide(prs, title: str, subtitle: str):
 layout = prs.slide_layouts[0]
 slide = prs.slides.add_slide(layout)
 slide.shapes.title.text = title
 slide.placeholders[1].text = subtitle
 for run in slide.shapes.title.text_frame.paragraphs[0].runs:
 run.font.size = PptPt(34)
 run.font.bold = True
 run.font.color.rgb = BALTIC
 run.font.name = "Calibri"
 for p in slide.placeholders[1].text_frame.paragraphs:
 for run in p.runs:
 run.font.size = PptPt(16)
 run.font.color.rgb = GREY
 run.font.name = "Calibri"
 return slide


def build_pptx(out: Path):
 prs = Presentation()
 prs.slide_width = Inches(13.333)
 prs.slide_height = Inches(7.5)

 add_title_slide(
 prs,
 "TREEYEAR RESURGENCE",
 "TODO spatiale · Multijoueur · +1 M4T3R / bloc · R4V3chain faucet\n"
 "PO Romain · Admin adversaire Rutkarf · Palette Baltique / gris / or fracturé 10%\n"
 "7 décembre 2026 — v1.5 · Admin Global Rutkarf · minotOR coach",
 )
 add_slide(
 prs,
 "Identité produit",
 [
 "Nom : TreeYear Resurgence — Product Owner final : Romain",
 "Joueurs : pseudos uniquement · seed 26 · adversaire base = Rutkarf",
 "Avatar : public/privé · pixel art · glassmorphisme cyberpunk",
 "Apply = cadre gamifié de préparation mentale",
 "Assets : 10 GLTF/STL (structure + texture) dont marche d’escalier",
 ],
 GOLD,
 )
 add_slide(
 prs,
 "États de bloc & sons",
 [
 "todo → neutre · Apply → cadre prep mentale (minotOR)",
 "done → glow + WAV redeem RAW TEKNO + claim +1 M4T3R",
 "skipped → grisé · /OFF → cendre",
 "Son : docs/assets/audio/m4t3r_redeem_rawtekno.wav",
 "Earn : 1 M4T3R/bloc · 240/jour · 87 600/an (pas ~90k)",
 ],
 )
 add_slide(
 prs,
 "Temps : 5+1 · 10 / h · année 24 h",
 [
 "5 min focus + 1 min pause = bloc gagnant",
 "10 blocs / heure · 240 / jour · 87 600 / an (tous prédéfinis)",
 "SPORT 07–08 · SOCIETE 08–12 · RESURGENCES 12–18",
 "TRANSITION 18–19 · CULTURE 19–20 · PERSO 20–23 · SLEEP 23–07",
 "Ping ~23h → active mode Sleep",
 ],
 )
 add_slide(
 prs,
 "Multijoueur · Wager · Skuad",
 [
 "3 classements : M4T3R all-time · blocs 24h · streak",
 "Wager obligatoire 1–100 · ≤ earned du jour (max 240)",
 "Skuad taille libre · défi OU union · wager collectif",
 "Guilde HolloR4V3nation ouverte · ligues ∞",
 "Seed 26 pseudos · Admin Global adversaire : Rutkarf",
 ],
 )
 add_slide(
 prs,
 "minotOR — coach IA familier 3D",
 [
 "Personnage 3D familier du USER — moniteur bienveillant",
 "Comme un vrai coach sportif / entrepreneur — hyper safe",
 "Mène l’Apply (préparation mentale) + debrief skip/OFF",
 "Mini-scènes interactives PWA (tap claim / Apply / arène)",
 "Spec : docs/SPEC_MONITOR_SKUAD_WAGER.md",
 ],
 GOLD,
 )
 add_slide(
 prs,
 "Config joueur (tout modifiable)",
 [
 "PERSO libre · thèmes éditables · nuit blanche créative OK",
 "Joueur choisit les champs visibles adversaires",
 "SLEEP préconfiguré 23h–07h + activation ping",
 "TreeYear propre par pseudo (isolé) — comparaison via compteurs",
 "Spec : docs/SPEC_TREEYEAR_MULTIJOUEUR.md",
 ],
 )
 add_slide(
 prs,
 "PWA · exports · API",
 [
 "Client : PWA Angular + Bootstrap · widget logo 3D téléphone",
 "Exports / imports : CSV · JSON · DOCX · PowerPoint",
 "Rituel : rétrospective weekly PPTX/DOCX",
 "API publique TreeYear obligatoire",
 "Auth : pseudo+mdp · OAuth2 · Discord (exclusif hors duo)",
 ],
 )
 add_slide(
 prs,
 "Hébergement mesh décentralisé",
 [
 "PaaS Docker + local + ngrok (callbacks OAuth)",
 "Mesh : Tor · routeur · Raspberry Pi",
 "Edge RF : HackRF Pro · Cardputer · Bruce network",
 "Mirroring de nom web (sans domaine) · multi-miroirs",
 "Guide : docs/HEBERGEMENT_CI4_TREEYEAR.md",
 ],
 GREY,
 )
 add_slide(
 prs,
 "10 assets GLTF / STL",
 [
 "01 marche_escalier · 02 pierre_bloc · 03 etoile_claim",
 "04 porte_bande · 05 capsule_chrono · 06 colonne_leaderboard",
 "07 arbre_year · 08 nid_culture · 09 bouclier_skuad · 10 cendre_off",
 "Palette matériaux : Baltique / gris / or · utilisables structure+texture",
 "Dossier : docs/assets/gltf/ · manifeste ASSETS_3D_MANIFEST.json",
 ],
 GOLD,
 )
 add_slide(
 prs,
 "North star & sociétés",
 [
 "Moon Bounce 31 jan · Studio + Pi · matériel technique",
 "CA 100 k→1 M · Revolut perso 50 k · Chrono Caps / tokens",
 "Matin SOCIETE · après-midi TreeYear Resurgence",
 "Culture indoor 19h : lion’s mane · cordyceps · reishi · piment",
 "Corps : végétarien · reset stimulants · 80 kg 01/01/2028",
 ],
 )
 add_slide(
 prs,
 "Stack technique",
 [
 "Angular + Bootstrap only (responsive) + Three.js spatial",
 "Backend CodeIgniter 4 LTS API JSON",
 "Faucet R4V3chain → M4T3R · claim idempotent / slot_id",
 "PWA + service worker · widget 3D",
 "Discipline : Controller → Service → Model",
 ],
 )
 add_slide(
 prs,
 "Roadmap Q1 doc → build",
 [
 "Valider assets 3D placeholders → art direction",
 "Choisir miroir hébergement CI4 (tunnel vs PaaS)",
 "Configurer Discord OAuth + OAuth2 redirect sur miroir",
 "Scaffold Angular PWA + CI4 + import slots_2027.jsonl",
 "MVP : Apply · done/son · claim · vs Rutkarf leaderboard",
 ],
 )
 add_slide(
 prs,
 "Décisions figées (moins de questions)",
 [
 "minotOR = minotaure soft Baltique + or",
 "Caisse Skuad = 5 % auto claim + dépôt manuel",
 "Tor après PaaS · Bruce = placeholder doc",
 "Weekly rétro dimanche 20h · son redeem conservé",
 "Livrables : DOCX · PPTX · PDF prêts",
 ],
 GOLD,
 )
 add_slide(
 prs,
 "Call to action",
 [
 "Ouvrir CDC PDF/DOCX + Pitch PDF/PPTX",
 "Assets : GLTF · audio redeem · pool 26 joueurs",
 "Specs multi + minotOR + hébergement mesh",
 "Prochaine étape : scaffold Angular + CI4 + PWA",
 "Mode exécution — moins d’interview",
 ],
 BALTIC,
 )

 prs.save(out)


def main():
 md = MD_PATH.read_text(encoding="utf-8")
 md_to_docx(md, DOCX_PATH)
 build_pptx(PPTX_PATH)
 print(f"DOCX → {DOCX_PATH} ({DOCX_PATH.stat().st_size} bytes)")
 print(f"PPTX → {PPTX_PATH} ({PPTX_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
 main()
