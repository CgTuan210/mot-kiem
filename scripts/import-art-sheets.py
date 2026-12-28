#!/usr/bin/env python3
"""Extract the supplied art without synthesizing colour or drawing replacement pixels."""
import argparse
import json
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from statistics import mean

from PIL import Image, ImageDraw

DENSITY = 2
ROWS = {
    "npcs": (("skills", "forge", "merchant", "herbalist"),
             ("courier", "shrine_maiden", "guard", "traveler")),
    "bosses": (("rust_knight", "sword_spirit", "red_executioner"),
               ("lava_colossus", "purple_reaper", "dark_lord")),
    "heroes": (("knight", "rogue", "ironclad"), ("sword", "dualblades", "greatsword")),
}
PILOT = {"knight": "heroes", "rust_knight": "bosses"}


@dataclass
class Part:
    pixels: list[int]
    x: float
    y: float


def cut_matte(source: Image.Image, white: int, alpha_floor: int) -> Image.Image:
    """Remove only border-connected white and strip translucent pixels; keep opaque RGB."""
    image = source.convert("RGBA")
    width, height = image.size
    matte = Image.new("L", (width + 2, height + 2), 255)
    candidate = Image.new("L", image.size)
    channels = iter(image.tobytes())
    candidate.putdata([255 if a < alpha_floor or
                       (min(r, g, b) >= white and max(r, g, b) - min(r, g, b) <= 24)
                       else 0 for r, g, b, a in zip(channels, channels, channels, channels, strict=True)])
    matte.paste(candidate, (1, 1))
    ImageDraw.floodfill(matte, (0, 0), 128)
    exterior = matte.crop((1, 1, width + 1, height + 1))
    binary = Image.new("L", image.size)
    binary.putdata([0 if edge == 128 or a < alpha_floor else 255
                    for edge, a in zip(exterior.tobytes(), image.getchannel("A").tobytes(), strict=True)])
    image.putalpha(binary)
    return image


def connected_parts(alpha: Image.Image, min_area: int) -> list[Part]:
    width, height = alpha.size
    # A one-pixel transparent border lets the 8-neighbour flood follow diagonals safely.
    stride = width + 2
    padded = Image.new("L", (stride, height + 2))
    padded.paste(alpha, (1, 1))
    visiting = bytearray(padded.tobytes())
    offsets = (-stride - 1, -stride, -stride + 1, -1, 1, stride - 1, stride, stride + 1)
    result = []
    for index, opaque in enumerate(visiting):
        if not opaque:
            continue
        visiting[index] = 0
        pending = deque([index])
        pixels = []
        x_sum = y_sum = 0
        while pending:
            current = pending.popleft()
            y, x = divmod(current, stride)
            x_sum += x - 1
            y_sum += y - 1
            pixels.append((y - 1) * width + x - 1)
            for delta in offsets:
                neighbour = current + delta
                if visiting[neighbour]:
                    visiting[neighbour] = 0
                    pending.append(neighbour)
        if len(pixels) >= min_area:
            result.append(Part(pixels, x_sum / len(pixels), y_sum / len(pixels)))
    return result


def split_rows(parts: list[Part], sizes: tuple[int, int]) -> tuple[list[Part], list[Part]]:
    # Pixels define each component. Find the split minimizing vertical distance of their centres.
    ordered = sorted(parts, key=lambda part: part.y)
    candidates = range(sizes[0], len(ordered) - sizes[1] + 1)
    if not candidates:
        raise ValueError(f"needed at least {sum(sizes)} connected parts, found {len(parts)}")

    def spread(row):
        centre = mean(part.y for part in row)
        return sum((part.y - centre) ** 2 for part in row)

    split = min(candidates, key=lambda i: spread(ordered[:i]) + spread(ordered[i:]))
    return ordered[:split], ordered[split:]


def group_row(parts: list[Part], names: tuple[str, ...]) -> dict[str, list[Part]]:
    anchors = sorted(sorted(parts, key=lambda part: len(part.pixels), reverse=True)[:len(names)],
                     key=lambda part: part.x)
    groups = [[anchor] for anchor in anchors]
    roots = {id(anchor) for anchor in anchors}
    for part in parts:
        if id(part) not in roots:
            # Horizontal proximity keeps detached blades with the character's silhouette.
            slot = min(range(len(anchors)), key=lambda i: abs(part.x - anchors[i].x))
            groups[slot].append(part)
    return dict(zip(names, groups, strict=True))


def read_sheet(path: Path, white: int, alpha_floor: int, min_area: int):
    with Image.open(path) as source:
        image = cut_matte(source, white, alpha_floor)
    groups = {}
    rows = ROWS[path.stem]
    for parts, names in zip(split_rows(connected_parts(image.getchannel("A"), min_area),
                                       tuple(map(len, rows))), rows):
        groups.update(group_row(parts, names))
    return image, groups


def isolated(image: Image.Image, group: list[Part]) -> Image.Image:
    alpha = bytearray(image.width * image.height)
    for part in group:
        for i in part.pixels:
            alpha[i] = 255
    result = image.copy()
    result.putalpha(Image.frombytes("L", image.size, bytes(alpha)))
    return result


def split_weapon(actor: Image.Image, polygon) -> tuple[Image.Image, Image.Image]:
    if len(polygon) < 3:
        raise ValueError("weapon_cut needs at least three points in source-sheet pixels")
    mask = Image.new("1", actor.size)
    ImageDraw.Draw(mask).polygon([tuple(point) for point in polygon], fill=1)
    a = actor.getchannel("A")
    weapon, body = actor.copy(), actor.copy()
    weapon_alpha = Image.new("L", actor.size)
    weapon_alpha.paste(a, (0, 0), mask)
    body_alpha = a.copy()
    body_alpha.paste(0, (0, 0), mask)
    weapon.putalpha(weapon_alpha)
    body.putalpha(body_alpha)
    if not weapon.getbbox() or not body.getbbox():
        raise ValueError("weapon_cut must intersect the actor and leave part of its body")
    return body, weapon


def export_layer(image: Image.Image, anchor, scale: float, file: str):
    bounds = image.getbbox()
    if bounds is None:
        raise ValueError(f"{file} has no foreground")
    x, y, _, _ = bounds
    image = image.crop(bounds)
    out_width = max(1, round(image.width * scale))
    out_height = max(1, round(image.height * scale))
    output = image.resize((out_width, out_height), Image.Resampling.NEAREST)
    origin = [(anchor[0] - x) * out_width / image.width,
              (anchor[1] - y) * out_height / image.height]
    return output, {"file": file, "origin": origin, "size": [out_width, out_height]}


def extract_actor(actor_id, sheet, groups, layout):
    actor = isolated(sheet, groups[actor_id])
    body, weapon = split_weapon(actor, layout["weapon_cut"])
    foot = layout["foot"]
    attach = layout["grip"]
    weapon_center = layout.get("weapon_pivot", attach)
    if actor_id == "knight":
        # The lower row supplies this exact weapon, including the grip hidden by the hand.
        weapon = isolated(sheet, groups["sword"])
        weapon_center = layout["weapon_pivot"]
        # Match the scale of the standalone weapon to its version held by the hero.
        weapon_ratio = float(layout["weapon_ratio"])
    else:
        weapon_ratio = 1.0
    body_height = foot[1] - body.getbbox()[1]
    if not (0 < body_height <= sheet.height and layout["height"] > 0 and weapon_ratio > 0):
        raise ValueError(f"invalid body height, foot anchor, or weapon ratio for {actor_id}")
    scale = layout["height"] * DENSITY / body_height
    body_png, body_meta = export_layer(body, foot, scale, f"{actor_id}.png")
    weapon_png, weapon_meta = export_layer(weapon, weapon_center, scale * weapon_ratio, f"{actor_id}-weapon.png")
    return (body_png, weapon_png), {
        "body": body_meta,
        "weapon": weapon_meta,
        "mount": [(attach[0] - foot[0]) * scale / DENSITY,
                  (attach[1] - foot[1]) * scale / DENSITY],
    }


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sheet-dir", type=Path, default=Path("public/art/sheets"))
    parser.add_argument("--output-dir", type=Path, default=Path("public/art/pilot"))
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--inspect", action="store_true", help="report each group and its bounds from all three sheets")
    mode.add_argument("--pilot-layout", type=Path, help="reviewed source coordinates for knight and rust_knight")
    parser.add_argument("--white", type=int, default=234)
    parser.add_argument("--alpha-floor", type=int, default=128)
    parser.add_argument("--min-area", type=int, default=12)
    options = parser.parse_args()
    if not (0 <= options.white <= 255 and 1 <= options.alpha_floor <= 255 and options.min_area >= 1):
        parser.error("white and alpha-floor must be 8-bit thresholds; min-area must be positive")
    sheets = tuple(ROWS if options.inspect else dict.fromkeys(PILOT.values()))
    missing = [str(options.sheet_dir / f"{sheet}.png") for sheet in sheets
               if not (options.sheet_dir / f"{sheet}.png").is_file()]
    if missing:
        parser.error("missing source sheets: " + ", ".join(missing))

    try:
        loaded = {key: read_sheet(options.sheet_dir / f"{key}.png", options.white,
                                  options.alpha_floor, options.min_area) for key in sheets}
        if options.inspect:
            print(json.dumps({key: {name: {"parts": len(group), "bounds": isolated(image, group).getbbox()}
                                   for name, group in groups.items()}
                              for key, (image, groups) in loaded.items()}, indent=2))
            return
        layout = json.loads(options.pilot_layout.read_text(encoding="utf-8"))
        actors, images = {}, {}
        for actor, source in PILOT.items():
            pngs, actors[actor] = extract_actor(actor, *loaded[source], layout[actor])
            for name, image in zip(("body", "weapon"), pngs, strict=True):
                images[actors[actor][name]["file"]] = image
        options.output_dir.mkdir(parents=True, exist_ok=True)
        for name, image in images.items():
            image.save(options.output_dir / name)
        (options.output_dir / "manifest.json").write_text(
            json.dumps({"version": 1, "density": DENSITY, "actors": actors}, indent=2) + "\n",
            encoding="utf-8")
    except (OSError, TypeError, KeyError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    run()
