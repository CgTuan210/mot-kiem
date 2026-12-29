"""Bake directional motion from the approved V5 pixel sprites."""
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

ART = Path(__file__).resolve().parents[1] / "public/art"
OUT = ART / "motion"
NEAREST = Image.Resampling.NEAREST

# Right hand/wing/head patches defined against the original sprite coordinates.
# The tip rides with this cutout. For brawlers it is the leading knuckle.
ENEMIES = {
    "archer": (-1, (56, 83), (15, 49), [(0,40),(39,39),(36,66),(65,74),(66,105),(33,143),(0,143)], "bow"),
    "assassin": (-1, (48, 82), (1, 133), [(32,72),(51,80),(49,104),(22,142),(0,142),(0,110)], "dagger"),
    "brute": (1, (103, 77), (144, 96), [(104,65),(145,66),(145,137),(112,137),(97,113),(98,81)], "fist"),
    "dasher": (-1, (64, 86), (0, 97), [(0,79),(45,81),(63,76),(75,87),(69,107),(0,120)], "dagger"),
    "flyer": (1, (156, 85), (219, 113), [(155,56),(224,30),(224,144),(150,144),(152,108)], "wing"),
    "frostWolf": (-1, (80, 67), (3, 98), [(4,42),(35,38),(45,14),(65,11),(88,48),(83,95),(58,112),(0,115)], "bite"),
    "grunt": (-1, (59, 79), (4, 119), [(47,71),(67,79),(63,106),(27,126),(0,128),(0,107)], "blade"),
    "iceSeer": (1, (91, 74), (116, 8), [(102,0),(127,0),(127,144),(91,144),(92,86),(83,77),(86,62)], "staff"),
    "mage": (-1, (55, 79), (16, 37), [(0,29),(34,29),(33,62),(56,80),(68,95),(55,112),(34,143),(0,143)], "staff"),
    "shield": (-1, (61, 82), (4, 121), [(51,71),(66,77),(62,103),(24,126),(0,132),(0,107)], "blade"),
    "warden": (1, (92, 79), (121, 13), [(93,0),(135,0),(135,144),(97,144),(98,90),(86,84),(87,66)], "staff"),
}
BOSSES = {
    "dark_lord": (1, (111, 76), (168, 136), [(106,67),(119,65),(126,84),(167,110),(174,145),(105,145),(104,103)], "blade"),
    "frost_regent": (1, (76, 62), (101,17), [(85,11),(109,7),(107,145),(74,145),(73,86),(69,72),(68,56)], "staff"),
    "lava_colossus": (1, (121, 56), (158, 109), [(112,43),(135,39),(153,51),(169,99),(169,139),(133,139),(114,110),(114,71)], "fist"),
    "red_executioner": (1, (105, 79), (151, 133), [(99,74),(111,74),(120,97),(155,114),(165,145),(102,145),(98,106)], "blade"),
    "rust_knight": (1, (98, 82), (157, 130), [(90,75),(102,75),(112,90),(156,112),(162,136),(117,134),(114,110),(96,105)], "blade"),
    "shadow_king": (1, (112, 78), (151, 55), [(128,45),(157,45),(163,130),(132,141),(110,121),(101,92),(105,76)], "scythe"),
    "sword_spirit": (1, (104, 82), (86, 131), [(104,74),(121,75),(134,90),(125,111),(103,139),(69,141),(71,113),(95,103)], "spectral_blade"),
}

# Single source for each pose's advance, weight shift, shoulder rotation and off-hand gesture.
POSES = {
    "idle": (0, 0, 0, 0), "ready": (-3, 2, -38, 16), "high": (-5, -3, -87, 20),
    "aim": (-3, 2, -12, -18), "cast": (4, -2, -30, -35), "cut": (7, 2, -13, 18),
    "upper": (5, -4, -68, 26), "slam": (7, 7, 22, 31), "thrust": (10, 1, -37, 28),
    "follow": (4, 6, 27, 15), "recover": (1, 3, 12, 8), "hurt": (-7, -2, -32, 27),
    "stagger": (-8, 12, 23, 27), "walk0": (1, 1, 11, -17), "walk1": (-1, 3, -10, 17),
    "work0": (2, 5, -33, -13), "work1": (3, 6, 24, -28),
    "talk0": (0, 0, -14, -23), "talk1": (0, 1, -29, 12),
}
BATTLE_POSES = ("idle", "ready", "high", "aim", "cast", "cut", "upper", "slam", "thrust",
                "follow", "recover", "hurt", "stagger", "walk0", "walk1")
VILLAGE_POSES = ("idle", "walk0", "walk1", "work0", "work1", "talk0", "talk1", "ready", "cut", "hurt")

# The natural direction in artwork can differ from the near anatomical arm.
# Render the held arm independently and change its shoulder and occlusion on a turn.
def stamp(image, polygon):
    mask = Image.new("L", image.size)
    ImageDraw.Draw(mask).polygon(polygon, fill=255)
    part = Image.new("RGBA", image.size)
    part.paste(image, mask=mask)
    ImageDraw.Draw(image).polygon(polygon, fill=(0, 0, 0, 0))
    return part


def joint(image, pivot, angle, x=0, y=0):
    target = Image.new("RGBA", image.size)
    target.alpha_composite(image.rotate(-angle, NEAREST, center=pivot), (x, y))
    return target


def turn(point, pivot, angle):
    radians = math.radians(angle)
    dx, dy = point[0] - pivot[0], point[1] - pivot[1]
    return (pivot[0] + dx * math.cos(radians) - dy * math.sin(radians),
            pivot[1] + dx * math.sin(radians) + dy * math.cos(radians))


def bake(source, data, side, pose, geometry, accent, trace_enabled):
    natural, shoulder, tip, polygon, family = data
    target_w, target_h, figure_h, pad = geometry
    native_w, native_h = source.size
    scale = figure_h / native_h
    ox = (target_w - native_w * scale) / 2
    oy = target_h - pad - figure_h
    def at(point):
        return tuple(round(v) for v in (ox + point[0] * scale, oy + point[1] * scale))
    body = Image.new("RGBA", (target_w, target_h))
    body.alpha_composite(source.resize((round(native_w * scale), figure_h), NEAREST), at((0, 0)))
    hand = stamp(body, [at(point) for point in polygon])
    pivot = at(shoulder)
    tip = at(tip)
    center = target_w // 2
    mirror = side != natural
    if family == "ghost":
        drift = POSES[pose][2]
        tail = joint(hand, pivot, drift * .42, round(drift * .07), 0)
        tail.alpha_composite(body, (0, {"hurt": -3, "stagger": 8, "slam": 7, "thrust": -5}.get(pose, 0)))
        return ImageOps.mirror(tail) if mirror else tail
    if family == "wing":
        left = [(0,30),(88,45),(71,78),(78,122),(75,144),(0,144)]
        left_wing = stamp(body, [at(point) for point in left])
        flap = {"walk0": -26, "walk1": 21, "ready": -25, "slam": 34, "hurt": 18, "stagger": 26}.get(pose, 0)
        left_wing = joint(left_wing, at((75,86)), -flap)
        right_wing = joint(hand, pivot, flap)
        left_wing.alpha_composite(right_wing)
        left_wing.alpha_composite(body, (int(side * (pose == "hurt") * -3), 0))
        return ImageOps.mirror(left_wing) if mirror else left_wing
    if mirror:
        body = ImageOps.mirror(body)

    def facing(point):
        return (target_w - 1 - point[0], point[1]) if mirror else point

    leg_y = at((0, native_h * (0.73 if family == "bite" else 0.77)))[1]
    hips = (center, leg_y)
    rear = stamp(body, [(0,leg_y),(center-1,leg_y),(center-1,target_h),(0,target_h)])
    front = stamp(body, [(center,leg_y),(target_w,leg_y),(target_w,target_h),(center,target_h)])
    x, y, angle, gesture = POSES[pose]
    if family == "bow":
        angle = {"ready": -16, "aim": -7, "cast": -6, "hurt": 17}.get(pose, 0)
    elif family == "staff":
        angle = {"high": -42, "cast": 38, "aim": -9, "cut": 42, "slam": 104, "thrust": 72,
                 "follow": 86, "hurt": -18}.get(pose, angle * .45)
    elif family == "scythe":
        angle += 40 if pose in ("cut", "slam", "follow") else 0
    elif family == "tool" and tip[1] < pivot[1]:
        angle = {"cut": 62, "ready": -30, "work0": -55, "work1": 52, "hurt": -18}.get(pose, angle * .55)
    elif family == "bite":
        angle = {"ready": -12, "high": -18, "cut": 16, "slam": 27, "hurt": -22}.get(pose, angle * .4)

    is_move = pose != "idle"
    dx, dy = round(x * figure_h / 100) * side, round(y * figure_h / 100)
    anatomical = (round(figure_h * .12) * side if mirror and family not in ("wing", "bite") else 0)
    # Shift the held limb to the far/near shoulder rather than mirroring the grip.
    shoulder_x, shoulder_y = facing(pivot)
    hand_travel = dx + anatomical
    legs = Image.new("RGBA", body.size)
    leg_step = (14 if pose == "walk0" else -14 if pose == "walk1" else 8 if pose in ("cut","thrust","slam","hurt") else 0)
    legs.alpha_composite(joint(rear, (center, leg_y + 2), -leg_step, dx, dy // 2 - 2))
    legs.alpha_composite(joint(front, (center, leg_y + 2), leg_step, dx, dy // 2 - 2))

    # Fill the small waist seam from existing costume pixels when hips and torso shift.
    if pose != "idle" and family != "spectral_blade":
        belt = body.crop((0,leg_y - 4,target_w,leg_y)).resize((target_w, 7), NEAREST)
        legs.alpha_composite(belt, (dx, leg_y + min(dy, dy // 2) - 3))
    upper = joint(body, hips, (gesture * .15) * side if is_move else 0, dx, dy)
    right = joint(hand, pivot, angle * natural)
    if mirror:
        right = ImageOps.mirror(right)
    shifted = Image.new("RGBA", body.size)
    shifted.alpha_composite(right, (hand_travel, dy))

    # Plausible upper arm bridge under the moving cutout also retains chest occlusion.
    if mirror and anatomical:
        sample = source.getpixel((min(native_w - 1, shoulder[0]), min(native_h - 1, shoulder[1])))
        if not sample[3]:
            sample = (45, 46, 58, 255)
        width = max(2, round(figure_h * .095))
        ImageDraw.Draw(upper).line([(shoulder_x + dx, shoulder_y + dy),
                                    (shoulder_x + hand_travel, shoulder_y + dy)],
                                   fill=sample, width=width)

    if mirror:
        legs.alpha_composite(shifted)
    legs.alpha_composite(upper)
    if not mirror:
        legs.alpha_composite(shifted)

    # Trail geometry follows the exact transformed blade/knuckle, including the other facing.
    melee_staff = trace_enabled and accent == (228, 207, 255)
    if trace_enabled and pose in ("cut", "upper", "slam", "thrust", "follow") and family != "bow" and (family != "staff" or melee_staff):
        arc = Image.new("RGBA", body.size)
        pen = ImageDraw.Draw(arc)
        for count in range(1, 7):
            direction = -1 if pose == "upper" else 1
            delta = (count - 1) * (0 if pose == "thrust" else 7) * direction
            prev = facing(turn(tip, pivot, (angle - delta) * natural))
            curr = facing(turn(tip, pivot, (angle - delta + 3 * direction) * natural))
            pull = round(count * figure_h / 200)
            x0, y0 = round(prev[0] + hand_travel - pull * side), round(prev[1] + dy)
            x1, y1 = round(curr[0] + hand_travel - pull * side), round(curr[1] + dy)
            opacity = (155 - count * 18) * (0.58 if pose == "follow" else 1)
            pen.line([(x0,y0),(x1,y1)], fill=(*accent, round(opacity)), width=max(1, round(figure_h / (21 + count * 4))))
        legs.alpha_composite(arc)
    return legs


def village_data(source, key):
    w, h = source.size
    if key == "npc_nguoi_khong_ten" or key == "npc_be_den":
        return (1, (round(w*.57),round(h*.56)), (round(w*.76),round(h*.9)),
                [(0,round(h*.53)),(w,round(h*.54)),(w,h),(0,h)], "ghost")
    if key == "villager-forge":
        return (1, (round(w*.57),round(h*.48)), (w-1,round(h*.4)),
                [(round(w*.51),round(h*.47)),(w,round(h*.27)),(w,round(h*.63)),
                 (round(w*.65),round(h*.76)),(round(w*.47),round(h*.62))], "tool")
    if key == "villager-guard":
        return (1, (round(w*.6),round(h*.45)), (w-1,2),
                [(round(w*.72),0),(w,0),(w,h),(round(w*.7),h),
                 (round(w*.71),round(h*.67)),(round(w*.46),round(h*.57)),(round(w*.52),round(h*.42))], "tool")
    return (1, (round(w*.59),round(h*.5)), (round(w*.82),round(h*.71)),
            [(round(w*.54),round(h*.47)),(w,round(h*.48)),(w,round(h*.85)),
             (round(w*.57),round(h*.8)),(round(w*.47),round(h*.64))], "tool")


def load(key):
    return Image.open(ART / ("native_png" if key.startswith("npc_") else "characters") / f"{key}.png").convert("RGBA")


def pack(group, entries, poses, geometry, accent):
    width, height, _, _ = geometry
    atlas_width = 1024
    atlas = Image.new("RGBA", (atlas_width, 4096))
    frames = {}
    x = y = row_height = 0
    for key, data in entries.items():
        source = load(key).quantize(colors=112, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
        for side in (1, -1):
            for pose in poses:
                frame = bake(source, data or village_data(source, key), side, pose, geometry, accent,
                             group != "village" or key == "villager-guard")
                left, top, right, bottom = frame.getbbox()
                w, h = right - left, bottom - top
                if x + w > atlas_width:
                    x, y, row_height = 0, y + row_height + 1, 0
                if y + h > atlas.height:
                    raise RuntimeError(f"{group} poses exceed atlas capacity")
                atlas.paste(frame.crop((left, top, right, bottom)), (x, y))
                frames[f"{key}:{side}:{pose}"] = {
                    "frame": {"x": x, "y": y, "w": w, "h": h},
                    "trimmed": True,
                    "spriteSourceSize": {"x": left, "y": top, "w": w, "h": h},
                    "sourceSize": {"w": width, "h": height},
                }
                x += w + 1
                row_height = max(row_height, h)
    atlas = atlas.crop((0, 0, atlas_width, y + row_height))
    output = OUT / f"{group}-poses"
    atlas.save(output.with_suffix(".webp"), lossless=True, method=6)
    output.with_suffix(".json").write_text(json.dumps({"frames": frames}, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    pack("enemy", {f"enemy-{key}": data for key, data in ENEMIES.items()},
         BATTLE_POSES, (150, 106, 72, 15), (255, 190, 142))
    bosses = {f"boss-{key}": data for key, data in BOSSES.items()}
    bosses["npc_nguoi_khong_ten"] = None
    pack("boss", bosses, BATTLE_POSES, (176, 144, 96, 22), (228, 207, 255))
    villagers = {p.stem: None for origin, pattern in (("characters", "villager-*"), ("native_png", "npc_*"))
                 for p in sorted((ART / origin).glob(pattern))}
    pack("village", villagers, VILLAGE_POSES, (94, 80, 52, 13), (255, 220, 169))
