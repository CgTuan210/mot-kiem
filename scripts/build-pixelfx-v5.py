#!/usr/bin/env python3
"""Render Mot Kiem V5 PixelFX sheets (--no-actor), trim union bbox, subsample, and pack lossless WebP."""
from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
RECIPES_DIR = REPO_ROOT / "scripts" / "pixelfx-recipes"
OUT_DIR = REPO_ROOT / "src" / "assets" / "pixelfx"
WORK_DIR = Path("/tmp/pixelfx-out")

# Approved V5 dark-ink stepped ramps (from public/art/fx/*/CREDITS.txt + matching thematic ramps)
PALETTES: dict[str, list[str]] = {
    "V5_STEEL": ["#262326", "#444047", "#68636a", "#89838a", "#b0aba8", "#cfcbc5", "#e5dfd5"],
    "V5_JADE": ["#14232c", "#213f4b", "#336675", "#4c919e", "#76bcc2", "#aedcd8", "#e0f5ef"],
    "V5_BRONZE": ["#2d2522", "#533b2a", "#79523a", "#a17249", "#c39360", "#dfb57e", "#f3d5a4"],
    "V5_EMBER": ["#301e21", "#55282b", "#813a36", "#ab5143", "#c77256", "#eda879", "#f4d4a6"],
    "V5_VOID": ["#211b2b", "#3c2b43", "#513955", "#63476a", "#85617e", "#af8d9c", "#dfc7c7"],
    "V5_FROST": ["#182534", "#274159", "#3f6582", "#5e8da8", "#88b8cf", "#bddce8", "#e6f6fc"],
    "V5_VENOM": ["#182420", "#284237", "#3d6650", "#598c69", "#7eb585", "#afd6ab", "#dfefd8"],
}

# (key, fx_id, palette_name, extra_opts, loop, max_frames, game_duration)
SPECS: list[tuple[str, str, str, dict[str, Any], bool, int, float]] = [
    # Portals
    ("portal-open", "motkiem/portal-open", "V5_JADE", {}, False, 14, 0.56),
    ("portal-loop", "motkiem/portal-loop", "V5_JADE", {}, True, 20, 2.0),
    ("portal-enter", "motkiem/portal-enter", "V5_JADE", {}, False, 10, 0.34),
    ("spawn-rift", "spawn/spawn-portal", "V5_VOID", {}, False, 18, 0.85),
    # Combos & aerial
    ("sword-slash", "melee/sword-slash", "V5_STEEL", {"radius": 40}, False, 15, 0.26),
    ("uppercut", "melee/uppercut", "V5_STEEL", {}, False, 14, 0.29),
    ("heavy-cleave", "melee/heavy-cleave", "V5_BRONZE", {}, False, 18, 0.44),
    ("thrust", "melee/thrust", "V5_STEEL", {}, False, 15, 0.24),
    ("double-slash", "melee/double-slash", "V5_STEEL", {}, False, 16, 0.28),
    ("spear-sweep", "melee/spear-sweep", "V5_JADE", {}, False, 15, 0.32),
    ("ground-slam", "melee/hammer-smash", "V5_BRONZE", {}, False, 18, 0.52),
    ("combo-finisher", "impacts/crit-hit", "V5_STEEL", {}, False, 14, 0.32),
    ("air-crescent", "melee/spin-slash", "V5_JADE", {"radius": 30}, False, 14, 0.26),
    ("contact-edge", "motkiem/strike-hit", "V5_STEEL", {"heavy": False}, False, 12, 0.28),
    ("contact-heavy", "motkiem/strike-hit", "V5_BRONZE", {"heavy": True}, False, 14, 0.37),
    ("heel-scuff", "motkiem/heel-scuff", "V5_BRONZE", {}, False, 12, 0.30),
    # Hero signatures & weapon skills
    ("hero-dash", "motkiem/hero-dash", "V5_STEEL", {}, False, 10, 0.24),
    ("hero-guard", "impacts/shield-block", "V5_STEEL", {}, False, 14, 0.32),
    ("hero-execute", "motkiem/execute-burst", "V5_STEEL", {}, False, 13, 0.36),
    ("parry", "impacts/parry", "V5_BRONZE", {}, False, 16, 0.34),
    ("skill-moon-wave", "motkiem/moon-wave", "V5_JADE", {}, False, 14, 0.42),
    ("dagger-flurry", "melee/dagger-flurry", "V5_VOID", {}, False, 16, 0.36),
    ("spin-slash", "melee/spin-slash", "V5_STEEL", {}, False, 15, 0.32),
    ("skill-quake", "nature/quake", "V5_BRONZE", {}, False, 16, 0.58),
    ("skill-armor-break", "nature/earth-spike", "V5_BRONZE", {}, False, 16, 0.54),
    ("skill-thunder-slam", "moves/lightning-call", "V5_BRONZE", {}, False, 16, 0.56),
    ("skill-shadow-detonate", "shadow/dark-explosion", "V5_VOID", {}, False, 16, 0.56),
    ("skill-dragon-lance", "arcane/arcane-beam", "V5_JADE", {}, False, 12, 0.38),
    ("skill-blood-ritual", "shadow/soul-drain", "V5_EMBER", {}, False, 14, 0.52),
    ("skill-scythe-reap", "melee/scythe-reap", "V5_VOID", {}, False, 16, 0.46),
    ("skill-sword-combo", "moves/sword-combo", "V5_JADE", {}, False, 16, 0.44),
    ("skill-sky-slash", "holy/sunburst", "V5_JADE", {}, False, 16, 0.54),
    ("skill-cataclysm-slam", "moves/earth-stomp", "V5_EMBER", {}, False, 16, 0.58),
    ("skill-phantom-dash", "moves/dash-strike", "V5_VOID", {}, False, 14, 0.36),
    ("skill-death-moon", "shadow/eclipse", "V5_VOID", {}, False, 16, 0.58),
    ("skill-spear-flurry", "ice/ice-lance", "V5_JADE", {}, False, 14, 0.38),
    ("skill-blood-drain", "shadow/life-steal", "V5_EMBER", {}, False, 14, 0.48),
    ("skill-blood-moon", "fire/fire-ring", "V5_EMBER", {}, False, 16, 0.54),
    ("proj-fireball", "fire/fireball", "V5_EMBER", {}, True, 12, 0.40),
    ("proj-void-orb", "shadow/void-orb", "V5_VOID", {}, True, 12, 0.42),
    ("proj-arrow", "projectiles/arrow", "V5_BRONZE", {}, True, 10, 0.30),
    # Elite affixes & enemies
    ("elite-frenzy", "shadow/shadow-flames", "V5_EMBER", {}, True, 16, 1.4),
    ("elite-armored", "holy/divine-shield", "V5_FROST", {}, True, 16, 1.6),
    ("elite-bomb", "explosions/small-explosion", "V5_EMBER", {}, False, 16, 0.62),
    ("elite-leech", "shadow/soul-drain", "V5_VENOM", {}, False, 14, 0.48),
    ("enemy-cast", "shadow/hex-sigil", "V5_VOID", {}, False, 16, 0.58),
    ("enemy-claw", "melee/claw-swipe", "V5_EMBER", {}, False, 14, 0.28),
    # Bosses & Ice
    ("boss-fissure", "nature/earth-spike", "V5_STEEL", {}, False, 16, 0.58),
    ("boss-flame-pillar", "fire/flame-pillar", "V5_EMBER", {}, False, 16, 0.66),
    ("boss-frost-nova", "ice/frost-nova", "V5_FROST", {}, False, 16, 0.62),
    ("boss-spirit-blink", "explosions/implosion", "V5_JADE", {}, False, 16, 0.42),
    ("boss-void-pillar", "shadow/shadow-tendrils", "V5_VOID", {}, False, 16, 0.62),
    ("boss-phase-burst", "explosions/plasma-explosion", "V5_VOID", {}, False, 16, 0.52),
    ("ice-spikes", "ice/ice-spikes", "V5_FROST", {}, False, 16, 0.55),
]

# Existing sheets preserved verbatim
KEPT_METADATA: dict[str, dict[str, Any]] = {
    "rune-zap": {"width": 128, "height": 104, "x": 76, "y": 52, "frames": 11, "duration": 0.34},
    "rune-ember": {"width": 119, "height": 72, "x": 34, "y": 57, "frames": 11, "duration": 0.26},
    "courtyard-torch": {"width": 70, "height": 106, "x": 35, "y": 82, "frames": 16, "duration": 2, "loop": True},
}


def pick_indices(total: int, max_frames: int, loop: bool) -> list[int]:
    if total <= max_frames:
        return list(range(total))
    if loop:
        return [int(round(i * total / max_frames)) % total for i in range(max_frames)]
    return [int(round(i * (total - 1) / (max_frames - 1))) for i in range(max_frames)]


def pack_sheet(
    sheet_png: Path,
    sheet_json: Path,
    out_webp: Path,
    loop: bool,
    max_frames: int,
    duration: float,
) -> dict[str, Any]:
    meta = json.loads(sheet_json.read_text(encoding="utf-8"))
    frames_meta = meta["frames"]
    px_meta = meta["meta"]["pixelfx"]
    fw, fh = px_meta["frameSize"]
    orig_px, orig_py = px_meta["pivot"]

    img = Image.open(sheet_png).convert("RGBA")
    raw_frames: list[Image.Image] = []
    for entry in frames_meta:
        fr = entry["frame"]
        crop = img.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"]))
        raw_frames.append(crop)

    non_empty_indices = [i for i, f in enumerate(raw_frames) if f.getbbox() is not None]
    if not non_empty_indices:
        raise RuntimeError(f"Rendered sheet {sheet_png} has only blank frames")

    if not loop:
        first, last = non_empty_indices[0], non_empty_indices[-1]
        trimmed_frames = raw_frames[first : last + 1]
    else:
        trimmed_frames = raw_frames

    chosen_idx = pick_indices(len(trimmed_frames), max_frames, loop)
    chosen = [trimmed_frames[i] for i in chosen_idx]

    # Compute tight union bbox across chosen frames with 1px padding
    min_x, min_y, max_x, max_y = fw, fh, 0, 0
    for f in chosen:
        bb = f.getbbox()
        if bb is None:
            continue
        min_x = min(min_x, bb[0])
        min_y = min(min_y, bb[1])
        max_x = max(max_x, bb[2])
        max_y = max(max_y, bb[3])
    min_x = max(0, min(min_x, orig_px) - 1)
    min_y = max(0, min(min_y, orig_py) - 1)
    max_x = min(fw, max(max_x, orig_px + 1) + 1)
    max_y = min(fh, max(max_y, orig_py + 1) + 1)
    cw, ch = max_x - min_x, max_y - min_y

    # Clamp pivot slightly only if bbox trims past it (keep pivot relative to frame)
    pivot_x = orig_px - min_x
    pivot_y = orig_py - min_y

    n = len(chosen)
    cols = math.ceil(math.sqrt(n))
    rows = math.ceil(n / cols)
    atlas = Image.new("RGBA", (cols * cw, rows * ch), (0, 0, 0, 0))
    for idx, f in enumerate(chosen):
        sub = f.crop((min_x, min_y, max_x, max_y))
        c = idx % cols
        r = idx // cols
        atlas.paste(sub, (c * cw, r * ch))

    atlas.save(out_webp, format="WEBP", lossless=True, method=6)
    entry: dict[str, Any] = {
        "width": cw,
        "height": ch,
        "x": pivot_x,
        "y": pivot_y,
        "frames": n,
        "duration": duration,
    }
    if loop:
        entry["loop"] = True
    return entry


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pixelfx-dir", type=Path, default=Path("/tmp/pixelfx-ref"))
    parser.add_argument("--only", nargs="*", help="Only render these output keys")
    parser.add_argument("--no-render", action="store_true", help="Repack existing /tmp/pixelfx-out")
    args = parser.parse_args()

    pf_dir: Path = args.pixelfx_dir
    if not (pf_dir / "tools" / "render.mjs").is_file():
        raise SystemExit(f"Missing pixelfx checkout at {pf_dir}")

    # Copy custom recipes into pixelfx checkout
    dest_recipes = pf_dir / "src" / "fx" / "motkiem"
    dest_recipes.mkdir(parents=True, exist_ok=True)
    for js in RECIPES_DIR.glob("*.js"):
        shutil.copy2(js, dest_recipes / js.name)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    # Run pixelfx render grouped by unique (fx_id, palette_name, extra_opts) using per-key temp dirs
    selected = [s for s in SPECS if not args.only or s[0] in args.only]
    metadata: dict[str, dict[str, Any]] = {}

    for key, fx_id, pal_name, extra_opts, loop, max_frames, duration in selected:
        opts = {"palette": PALETTES[pal_name], **extra_opts}
        key_out = WORK_DIR / key
        if not args.no_render:
            if key_out.exists():
                shutil.rmtree(key_out)
            cmd = [
                "node",
                "tools/render.mjs",
                fx_id,
                "--sheet",
                "--no-actor",
                "--opts",
                json.dumps(opts),
                "--out",
                str(key_out),
            ]
            res = subprocess.run(cmd, cwd=pf_dir, capture_output=True, text=True)
            if res.returncode != 0:
                print(f"FAILED {key} ({fx_id}):\n{res.stderr}")
                raise SystemExit(1)
        name = fx_id.split("/")[1]
        sheet_png = key_out / fx_id / f"{name}.png"
        sheet_json = key_out / fx_id / f"{name}.json"
        out_webp = OUT_DIR / f"{key}.webp"
        entry = pack_sheet(sheet_png, sheet_json, out_webp, loop, max_frames, duration)
        metadata[key] = entry
        kb = out_webp.stat().st_size / 1024
        print(f"OK {key:22s} {entry['width']:3d}x{entry['height']:3d} {entry['frames']:2d}f pivot=({entry['x']},{entry['y']}) {kb:6.1f} KB")

    # Merge kept metadata for TS printout
    for k, v in KEPT_METADATA.items():
        if k not in metadata:
            metadata[k] = v

    meta_out = WORK_DIR / "pixel-effects-meta.json"
    meta_out.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")

    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.webp") if p.name != "lobby-rift.webp")
    print(f"\nTOTAL src/assets/pixelfx (excluding lobby-rift.webp): {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()
