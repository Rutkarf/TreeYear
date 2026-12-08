#!/usr/bin/env python3
"""Generate 10 minimal glTF 2.0 (+ STL ASCII) placeholders for TreeYear Resurgence.
Usable as structure and texture references in Three.js.
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

OUT = Path("/home/rutkarf/Resurgences/docs/assets/gltf")
# Baltic blue / grey / fractured gold (approx linear 0-1)
COLORS = {
    "baltic": [0.10, 0.35, 0.55, 1.0],
    "grey": [0.45, 0.48, 0.52, 1.0],
    "gold": [0.85, 0.70, 0.25, 1.0],
    "ash": [0.25, 0.25, 0.25, 1.0],
    "green": [0.15, 0.45, 0.30, 1.0],
}

ASSETS = [
    ("01_marche_escalier", "stairs", "baltic"),
    ("02_pierre_bloc", "box", "grey"),
    ("03_etoile_claim", "star", "gold"),
    ("04_porte_bande", "door", "baltic"),
    ("05_capsule_chrono", "capsule", "gold"),
    ("06_colonne_leaderboard", "column", "grey"),
    ("07_arbre_year", "tree", "green"),
    ("08_nid_culture", "nest", "baltic"),
    ("09_bouclier_skuad", "shield", "gold"),
    ("10_cendre_off", "ash", "ash"),
]


def box_mesh(sx=1.0, sy=1.0, sz=1.0):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    # 8 corners, triangulated faces
    v = [
        [-hx, -hy, -hz],
        [hx, -hy, -hz],
        [hx, hy, -hz],
        [-hx, hy, -hz],
        [-hx, -hy, hz],
        [hx, -hy, hz],
        [hx, hy, hz],
        [-hx, hy, hz],
    ]
    faces = [
        (0, 1, 2),
        (0, 2, 3),
        (4, 6, 5),
        (4, 7, 6),
        (0, 4, 5),
        (0, 5, 1),
        (1, 5, 6),
        (1, 6, 2),
        (2, 6, 7),
        (2, 7, 3),
        (3, 7, 4),
        (3, 4, 0),
    ]
    return v, faces


def stairs_mesh(steps=4):
    verts = []
    faces = []
    for i in range(steps):
        # each step as a box shifted
        ox, oy, oz = i * 0.5, i * 0.35, 0
        bv, bf = box_mesh(1.2, 0.35, 0.8)
        base = len(verts)
        for x, y, z in bv:
            verts.append([x + ox, y + oy, z + oz])
        for a, b, c in bf:
            faces.append((base + a, base + b, base + c))
    return verts, faces


def star_mesh():
    # flat star-ish prism (simple diamond + box)
    v, f = box_mesh(0.4, 0.4, 0.2)
    tip = [[0, 0.9, 0], [0.9, 0, 0], [0, -0.9, 0], [-0.9, 0, 0]]
    base = len(v)
    v.extend(tip)
    # connect tips to center-ish top face midpoints roughly
    for i in range(4):
        f.append((0, base + i, base + ((i + 1) % 4)))
    return v, f


def shape_mesh(kind: str):
    if kind == "stairs":
        return stairs_mesh()
    if kind == "star":
        return star_mesh()
    if kind == "door":
        return box_mesh(0.15, 2.0, 1.0)
    if kind == "capsule":
        return box_mesh(0.6, 1.2, 0.6)
    if kind == "column":
        return box_mesh(0.4, 2.5, 0.4)
    if kind == "tree":
        trunk, tf = box_mesh(0.3, 1.0, 0.3)
        canopy, cf = box_mesh(1.2, 0.8, 1.2)
        base = len(trunk)
        for x, y, z in canopy:
            trunk.append([x, y + 0.9, z])
        for a, b, c in tf:
            pass
        faces = list(tf)
        for a, b, c in cf:
            faces.append((base + a, base + b, base + c))
        return trunk, faces
    if kind == "nest":
        return box_mesh(1.5, 0.3, 1.5)
    if kind == "shield":
        return box_mesh(1.0, 1.2, 0.15)
    if kind == "ash":
        return box_mesh(0.8, 0.2, 0.8)
    return box_mesh()


def pack_gltf(name: str, verts, faces, rgba):
    # indices
    indices = []
    for a, b, c in faces:
        indices.extend([a, b, c])
    # flatten positions
    positions = []
    for x, y, z in verts:
        positions.extend([float(x), float(y), float(z)])

    idx_bytes = b"".join(struct.pack("<H", i) for i in indices)
    # pad to 4
    while len(idx_bytes) % 4:
        idx_bytes += b"\x00"
    pos_bytes = b"".join(struct.pack("<f", v) for v in positions)

    bin_blob = idx_bytes + pos_bytes
    idx_len = len(indices) * 2
    # real idx length without pad for accessor
    idx_byte_len = len(indices) * 2
    pos_byte_len = len(positions) * 4

    xmin = min(v[0] for v in verts)
    xmax = max(v[0] for v in verts)
    ymin = min(v[1] for v in verts)
    ymax = max(v[1] for v in verts)
    zmin = min(v[2] for v in verts)
    zmax = max(v[2] for v in verts)

    gltf = {
        "asset": {"version": "2.0", "generator": "TreeYear-Resurgence-placeholder"},
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": [
            {
                "name": name,
                "primitives": [
                    {
                        "attributes": {"POSITION": 1},
                        "indices": 0,
                        "material": 0,
                    }
                ],
            }
        ],
        "materials": [
            {
                "name": f"{name}_mat",
                "pbrMetallicRoughness": {
                    "baseColorFactor": rgba,
                    "metallicFactor": 0.35 if rgba == COLORS["gold"] else 0.1,
                    "roughnessFactor": 0.45,
                },
            }
        ],
        "accessors": [
            {
                "bufferView": 0,
                "componentType": 5123,
                "count": len(indices),
                "type": "SCALAR",
                "max": [max(indices)],
                "min": [0],
            },
            {
                "bufferView": 1,
                "componentType": 5126,
                "count": len(verts),
                "type": "VEC3",
                "max": [xmax, ymax, zmax],
                "min": [xmin, ymin, zmin],
            },
        ],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": idx_byte_len, "target": 34963},
            {
                "buffer": 0,
                "byteOffset": len(idx_bytes),
                "byteLength": pos_byte_len,
                "target": 34962,
            },
        ],
        "buffers": [{"byteLength": len(bin_blob), "uri": f"{name}.bin"}],
    }
    return gltf, bin_blob


def write_stl(path: Path, verts, faces):
    lines = ["solid TreeYear"]
    for a, b, c in faces:
        lines.append("  facet normal 0 0 0")
        lines.append("    outer loop")
        for i in (a, b, c):
            x, y, z = verts[i]
            lines.append(f"      vertex {x} {y} {z}")
        lines.append("    endloop")
        lines.append("  endfacet")
    lines.append("endsolid TreeYear")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {
        "product": "TreeYear Resurgence",
        "palette": {
            "baltic_blue": "#1A598C",
            "r4v3_grey": "#737A85",
            "fractured_gold_10pct": "#D9B340",
        },
        "note": "Placeholders structure+texture — replace with art direction later",
        "assets": [],
    }
    for name, kind, color_key in ASSETS:
        verts, faces = shape_mesh(kind)
        gltf, blob = pack_gltf(name, verts, faces, COLORS[color_key])
        (OUT / f"{name}.gltf").write_text(json.dumps(gltf, indent=2), encoding="utf-8")
        (OUT / f"{name}.bin").write_bytes(blob)
        write_stl(OUT / f"{name}.stl", verts, faces)
        manifest["assets"].append(
            {
                "id": name,
                "kind": kind,
                "gltf": f"gltf/{name}.gltf",
                "stl": f"gltf/{name}.stl",
                "color": color_key,
                "usable_as": ["structure", "texture"],
            }
        )
    man_path = OUT.parent / "ASSETS_3D_MANIFEST.json"
    man_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(ASSETS)} GLTF+STL → {OUT}")
    print(f"Manifest → {man_path}")


if __name__ == "__main__":
    main()
