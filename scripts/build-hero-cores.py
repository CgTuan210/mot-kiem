#!/usr/bin/env python3
"""Prepare centered actor cores for the articulated V5 figures."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
source = root / "public/art/characters"
out = root / "public/art/motion"
out.mkdir(exist_ok=True)

# Polygon coordinates in the native 144px-high files. Shoulders and costume
# silhouettes stay in the core, the lower sleeves and boots move with the rig.
cores = {
    "ironclad": (67, [
        [(46,75),(64,79),(83,96),(81,112),(58,117),(44,101),(38,88)],
        [(85,73),(109,68),(119,71),(121,89),(112,103),(86,100)],
        [(20,108),(45,104),(68,113),(69,144),(14,144)],
        [(82,105),(112,108),(140,144),(82,144)],
    ], [(57,78),(77,83),(92,76),(91,101),(82,113),(50,103),(49,87)], "#4c3b39"),
    "knight": (60, [
        [(44,77),(58,69),(85,80),(106,98),(101,116),(72,119),(48,107),(39,93)],
        [(34,111),(62,109),(76,116),(72,144),(34,144)],
        [(79,110),(96,105),(110,127),(115,144),(77,144)],
    ], [(49,73),(72,78),(92,70),(97,91),(79,112),(53,107),(44,92)], "#68677b"),
    "rogue": (75, [
        [(15,79),(34,62),(47,67),(42,90),(34,112),(11,113),(4,101)],
        [(105,62),(122,65),(139,87),(141,110),(113,113),(105,96)],
        [(27,111),(47,108),(61,111),(64,143),(23,143)],
        [(93,110),(111,108),(128,143),(88,143)],
    ], [(49,68),(96,68),(104,93),(85,113),(61,108),(45,90)], "#41354e"),
}

plates = {
    "knight": [
        ([(48,81),(59,75),(81,77),(95,85),(86,99),(67,104),(48,94)], "#a7aaba"),
        ([(58,78),(81,79),(88,86),(72,93),(51,88)], "#d8d4dd"),
        ([(51,98),(73,103),(86,98),(84,108),(67,112),(51,106)], "#666d85"),
    ],
    "ironclad": [
        ([(54,81),(72,82),(88,75),(86,96),(74,105),(51,97)], "#966037"),
        ([(55,80),(72,81),(86,76),(81,86),(70,90),(56,87)], "#cf9353"),
        ([(52,98),(73,105),(85,99),(82,110),(66,112),(51,106)], "#674835"),
    ],
    "rogue": [
        ([(48,74),(75,74),(97,84),(88,94),(69,92),(50,83)], "#66516c"),
        ([(52,89),(68,87),(93,101),(84,108),(66,101)], "#866684"),
    ],
}

for hero, (center, limbs, undersuit, color) in cores.items():
    image = Image.open(source / f"rig-{hero}.png").convert("RGBA")
    result = Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(result)
    draw.polygon(undersuit, fill=color, outline="#181623", width=2)
    for shape, fill in plates[hero]:
        draw.polygon(shape, fill=fill, outline="#24202a")
    draw.line([(53,103),(70,109),(82,105)], fill="#393044", width=3)
    draw.rectangle((65,104,71,109), fill="#c28f47", outline="#78523a")
    mask = image.getchannel("A")
    carve = ImageDraw.Draw(mask)
    for polygon in limbs:
        carve.polygon(polygon, fill=0)
    image.putalpha(mask)
    result.alpha_composite(image)
    centered = Image.new("RGBA", (176, 144))
    centered.alpha_composite(result, (88-center, 0))
    centered.save(out / f"core-{hero}.png")
