#!/usr/bin/env python3
"""Generate TreeYear Resurgence seed pool — 26 R4V3-style pseudos. Admin Global = Rutkarf."""

from __future__ import annotations

import json
from pathlib import Path

OUT = Path("/home/rutkarf/Resurgences/docs/data/players_seed_pool.json")

# 25 generated + Rutkarf admin = 26
GENERATED = [
    "0rb1tN0d3",
    "Cyph3rMesh",
    "S4WT_Echo",
    "LoRaBuche",
    "HackRF_Ghost",
    "Cardput3rX",
    "BruceN3t",
    "PiHoleR4V3",
    "GlassMorphe",
    "Balt1cBlue",
    "GoldFractal",
    "MinotOR_Kin",
    "SkuadNull",
    "HolloR4V3",
    "MoonB0unce",
    "ChronoCaps",
    "M4T3R_Drip",
    "TorOnionDev",
    "MeshSurvival",
    "N1ha0_CEO",
    "OVNI_Pilot",
    "ReishiRoot",
    "CordyC3ps",
    "PimentLED",
    "LionMan3",
]


def main():
    players = [
        {
            "pseudo": "Rutkarf",
            "role": "ADMIN_GLOBAL",
            "is_adversary_default": True,
            "product_owner_link": "Romain",
            "seed_index": 0,
            "treeyear_default": "TreeYear Resurgence",
        }
    ]
    for i, p in enumerate(GENERATED, start=1):
        players.append(
            {
                "pseudo": p,
                "role": "PLAYER",
                "is_adversary_default": False,
                "seed_index": i,
                "treeyear_default": f"TreeYear_{p}",
            }
        )

    assert len(players) == 26
    payload = {
        "product": "TreeYear Resurgence",
        "seed_size": 26,
        "admin_global": "Rutkarf",
        "style": "R4V3 / cypherpunk / mesh",
        "players": players,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    md = Path("/home/rutkarf/Resurgences/docs/data/players_seed_pool.md")
    lines = [
        "# Pool seed TreeYear Resurgence (26)",
        "",
        "| # | Pseudo | Rôle |",
        "|---|--------|------|",
    ]
    for p in players:
        lines.append(f"| {p['seed_index']:02d} | `{p['pseudo']}` | {p['role']} |")
    md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} ({len(players)} players)")
    print(f"Wrote {md}")


if __name__ == "__main__":
    main()
