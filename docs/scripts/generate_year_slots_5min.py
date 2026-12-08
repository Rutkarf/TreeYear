#!/usr/bin/env python3
"""
Generate Resurgences 2027 — ALL year blocks predefined.

Rules (enterprise + gamification):
- Earning block = 5 min work + 1 min pause
- 10 earning blocks / hour
- +1 M4T3R per completed earning block via R4V3chain faucet
- Every hour of 2027 is filled (24 × 365 × 10 = 87_600 earning blocks)
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, time
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Paris")
OUT = Path("/home/rutkarf/Resurgences/docs/data")
YEAR = 2027
WORK_MIN = 5
PAUSE_MIN = 1
CYCLE_MIN = WORK_MIN + PAUSE_MIN # 6
BLOCKS_PER_HOUR = 10
REWARD = 1
TOKEN = "M4T3R"
FAUCET = "R4V3chain"

# Hour → band (full year, every hour used)
def band_for_hour(h: int) -> str:
 if 7 <= h < 8:
 return "SPORT"
 if 8 <= h < 12:
 return "SOCIETE"
 if 12 <= h < 18:
 return "RESURGENCES"
 if 18 <= h < 19:
 return "TRANSITION" # repas / Discord 18:05 / buffer
 if 19 <= h < 20:
 return "CULTURE"
 if 20 <= h < 23:
 return "PERSO"
 return "SLEEP" # 23–07


SOCIETE_BY_WEEKDAY = {
 0: "Plan_Q_Roadmap",
 1: "Facturation_Clients",
 2: "PI_HOLDING_INPI_x7",
 3: "MoonBounce_RF",
 4: "Admin_Societe",
 5: "Revue_Legere",
 6: "Off_Revue",
}

RES_CYCLE = [
 "Spec_Bootstrap",
 "API_CI4",
 "Spatial_ThreeJS",
 "Acquisition",
 "Pedagogie",
 "KPI_Docs",
 "MoonBounce_Doc",
 "Client_Prep",
 "Code_Review_Perso",
 "Export_Preuves",
]

CULTURE_CYCLE = [
 "Setup_outils",
 "LionMane_observe",
 "LionMane_humidite",
 "Cordyceps_substrate",
 "Cordyceps_temp",
 "Reishi_humidite",
 "Reishi_air",
 "Piment_arrosage",
 "Piment_lumiere",
 "Mesures_Photos_Plan",
]

SPORT_CYCLE = [
 "Mobilite",
 "Echauffement",
 "Charge_A1",
 "Charge_A2",
 "Charge_B1",
 "Charge_B2",
 "Charge_C1",
 "Charge_C2",
 "Accessoires_Gainage",
 "Etirements_Log",
]

SLEEP_CYCLE = [
 "Coucher_routine",
 "Respiration",
 "Sommeil_profond_intent",
 "Recup_nervous",
 "Hydratation_nuit",
 "Position_confort",
 "Cycle_REM_intent",
 "Silence_digital",
 "Temperature_chambre",
 "Reveil_doux_prep",
]

PERSO_CYCLE = [
 "Podcast_learning",
 "Lecture_notes",
 "Journal_3_lignes",
 "Social_tribu",
 "Marche_legere",
 "Hygiene",
 "Meal_prep_vege",
 "Admin_perso",
 "Creative_free",
 "Plan_demain",
]

TRANSITION_CYCLE = [
 "Repas_vege",
 "Rangement_poste",
 "Discord_context",
 "Decompression",
 "Hydratation",
 "Etirement_soir",
 "Review_3_preuves",
 "Inbox_zero_light",
 "Prep_culture",
 "Transition_perso",
]


def theme_for(band: str, day: date, block_index: int) -> str:
 if band == "SPORT":
 return SPORT_CYCLE[block_index]
 if band == "SOCIETE":
 return SOCIETE_BY_WEEKDAY[day.weekday()]
 if band == "RESURGENCES":
 return RES_CYCLE[block_index]
 if band == "CULTURE":
 return CULTURE_CYCLE[block_index]
 if band == "PERSO":
 return PERSO_CYCLE[block_index]
 if band == "TRANSITION":
 return TRANSITION_CYCLE[block_index]
 return SLEEP_CYCLE[block_index]


def objective_for(band: str, theme: str, work_start: datetime, block_index: int) -> str:
 hhmm = work_start.strftime("%H:%M")
 # Discord punch mapped onto containing work blocks
 if band == "RESURGENCES" and work_start.hour == 12 and block_index == 7:
 # 12:42–12:47 contains 12:45
 return "Discord émargement : écrire BONJOUR + micro-tâche bande"
 if band == "TRANSITION" and work_start.hour == 18 and block_index == 0:
 # 18:00–18:05 ends at 18:05
 return "Discord émargement : écrire AU REVOIR (fin bloc)"
 return {
 "SPORT": f"Sport — {theme} (5 min)",
 "SOCIETE": f"Studio — {theme} (preuve 5 min)",
 "RESURGENCES": f"Resurgences — {theme}",
 "CULTURE": f"Culture indoor — {theme}",
 "PERSO": f"Perso — {theme}",
 "TRANSITION": f"Transition — {theme}",
 "SLEEP": f"Récup — {theme}",
 }.get(band, theme)


def build_hour(day: date, hour: int) -> list[dict]:
 band = band_for_hour(hour)
 weekend = day.weekday() >= 5
 slots = []
 hour_start = datetime.combine(day, time(hour, 0), tzinfo=TZ)
 for i in range(BLOCKS_PER_HOUR):
 work_start = hour_start + timedelta(minutes=i * CYCLE_MIN)
 work_end = work_start + timedelta(minutes=WORK_MIN)
 pause_end = work_end + timedelta(minutes=PAUSE_MIN)
 theme = theme_for(band, day, i)
 # special themes for discord blocks
 if band == "RESURGENCES" and hour == 12 and i == 7:
 theme = "Discord_bonjour"
 if band == "TRANSITION" and hour == 18 and i == 0:
 theme = "Discord_aurevoir"
 slots.append(
 {
 "id": work_start.isoformat(),
 "date": day.isoformat(),
 "hour": hour,
 "block_index": i,
 "band": band,
 "theme_code": theme,
 "objective": objective_for(band, theme, work_start, i),
 "predefined": True,
 "work_starts_at": work_start.isoformat(),
 "work_ends_at": work_end.isoformat(),
 "pause_ends_at": pause_end.isoformat(),
 "work_minutes": WORK_MIN,
 "pause_minutes": PAUSE_MIN,
 "reward_m4t3r": REWARD,
 "token": TOKEN,
 "faucet": FAUCET,
 "faucet_claim": {
 "on_status": "done",
 "amount": REWARD,
 "token": TOKEN,
 "ref": "R4V3chainzFaucet",
 "endpoint_future": "POST /api/faucet/claim",
 },
 "status": "todo",
 "m4t3r_claimed": False,
 "weekend": weekend,
 }
 )
 return slots


def main():
 OUT.mkdir(parents=True, exist_ok=True)

 # Template: one full day (24×10)
 template_day = date(YEAR, 1, 4) # Monday
 template = []
 for h in range(24):
 template.extend(build_hour(template_day, h))

 (OUT / "slots_2027_day_template.json").write_text(
 json.dumps(
 {
 "atom": {
 "work_minutes": WORK_MIN,
 "pause_minutes": PAUSE_MIN,
 "blocks_per_hour": BLOCKS_PER_HOUR,
 "reward_per_block": REWARD,
 "token": TOKEN,
 "faucet": FAUCET,
 },
 "slots_per_day": len(template),
 "m4t3r_max_per_day": len(template) * REWARD,
 "slots": template,
 },
 ensure_ascii=False,
 indent=2,
 ),
 encoding="utf-8",
 )

 with (OUT / "slots_2027_day_template.csv").open("w", encoding="utf-8") as f:
 f.write(
 "work_starts_at,work_ends_at,pause_ends_at,band,block_index,theme_code,reward_m4t3r,objective\n"
 )
 for s in template:
 obj = s["objective"].replace('"', "'")
 f.write(
 f"{s['work_starts_at']},{s['work_ends_at']},{s['pause_ends_at']},{s['band']},"
 f"{s['block_index']},{s['theme_code']},{s['reward_m4t3r']},\"{obj}\"\n"
 )

 jsonl = OUT / "slots_2027.jsonl"
 by_band: dict[str, int] = {}
 total = 0
 start = date(YEAR, 1, 1)
 end = date(YEAR, 12, 31)
 with jsonl.open("w", encoding="utf-8") as f:
 d = start
 while d <= end:
 for h in range(24):
 for s in build_hour(d, h):
 f.write(json.dumps(s, ensure_ascii=False) + "\n")
 total += 1
 by_band[s["band"]] = by_band.get(s["band"], 0) + 1
 d += timedelta(days=1)

 assert total == 365 * 24 * BLOCKS_PER_HOUR

 summary = {
 "year": YEAR,
 "rule": "5min work + 1min pause · 10 earning blocks/hour · all hours used",
 "work_minutes": WORK_MIN,
 "pause_minutes": PAUSE_MIN,
 "blocks_per_hour": BLOCKS_PER_HOUR,
 "hours_per_day": 24,
 "days": 365,
 "total_earning_blocks": total,
 "total_pause_minutes": total * PAUSE_MIN,
 "m4t3r_max_year": total * REWARD,
 "m4t3r_max_day": 24 * BLOCKS_PER_HOUR * REWARD,
 "token": TOKEN,
 "faucet": FAUCET,
 "by_band": by_band,
 "bands_hours": {
 "SPORT": "07:00-08:00",
 "SOCIETE": "08:00-12:00",
 "RESURGENCES": "12:00-18:00",
 "TRANSITION": "18:00-19:00",
 "CULTURE": "19:00-20:00",
 "PERSO": "20:00-23:00",
 "SLEEP": "23:00-07:00",
 },
 "predefined": True,
 "files": {
 "template_json": "slots_2027_day_template.json",
 "template_csv": "slots_2027_day_template.csv",
 "year_jsonl": "slots_2027.jsonl",
 },
 }
 (OUT / "slots_2027_summary.json").write_text(
 json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
 )

 # Faucet contract for future CI4/Angular
 (OUT / "faucet_m4t3r_contract.json").write_text(
 json.dumps(
 {
 "token": TOKEN,
 "faucet": FAUCET,
 "source_repo": "/home/rutkarf/dev/R4V3chainzFaucet",
 "drip_per_block_done": REWARD,
 "claim_rule": "status must become done; one claim per slot id; idempotent",
 "year_cap": total * REWARD,
 "api_sketch": {
 "method": "POST",
 "path": "/api/faucet/claim",
 "body": {
 "slot_id": "ISO-8601 work start",
 "proof_url": "optional",
 "wallet_or_user": "romain",
 },
 "response": {
 "ok": True,
 "amount": 1,
 "token": "M4T3R",
 "txid_or_mock": "local",
 },
 },
 },
 ensure_ascii=False,
 indent=2,
 ),
 encoding="utf-8",
 )

 print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
 main()
