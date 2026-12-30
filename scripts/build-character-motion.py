#!/usr/bin/env python3
"""Bake connected sprite poses (Pillow + NumPy + SciPy).

Use the PixelFX act beats as pose references. Displace one continuous mesh over
the original V5 pixels. The same mesh supplies the hand sockets.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label
from scipy.spatial import Delaunay

from hero_grip_art import ARCS, CARRIES, PROFILES, RIGS, WEAPON_PROFILE, join_arms, prepared_core

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/art"
OUT = ART / "character-motion"
NEAREST = Image.Resampling.NEAREST

# Canonical pixel coordinates in the 144px source art: chest, wrists, boots.
HEROES = {
    "knight": ((61, 83), (84, 102), (56, 105), (37, 138), (87, 138)),
    "rogue": ((77, 84), (121, 103), (37, 102), (48, 136), (102, 136)),
    "ironclad": ((71, 81), (64, 105), (104, 84), (46, 138), (105, 137)),
}
# Lean, load/drop, leading wrist x/y, supporting wrist x/y, stride, lift.
ACTS = {
    "idle": (0,0,0,0,0,0,0,0),
    "ready": (-9,5,-11,-14,2,-7,-7,0),
    "high": (-11,-4,-10,-28,2,-18,-8,0),
    "aim": (-7,4,-2,-15,-8,-11,2,0),
    "cast": (13,-3,21,-10,-7,-8,12,0),
    "cut": (13,2,24,-12,10,-4,16,0),
    "upper": (9,-7,14,-27,8,-11,12,0),
    "slam": (17,11,20,10,12,9,16,0),
    "thrust": (19,4,29,-9,14,-9,20,0),
    "follow": (12,8,10,10,5,5,13,0),
    "rise_follow": (6,-6,7,-29,4,-14,9,0),
    "lunge_follow": (22,5,24,-4,16,-6,23,0),
    "cross": (10,3,13,-14,-18,-10,13,0),
    "cross_follow": (12,7,4,6,11,-10,15,0),
    "sweep": (14,8,21,2,12,-8,18,0),
    "recover": (3,3,2,3,1,1,5,0),
    "stagger": (-19,16,-15,14,-14,6,-18,0),
    "hurt0": (-22,-7,-14,-18,-12,-5,-18,13),
    "hurt1": (-15,7,-11,8,-10,6,-14,0),
    "hurt2": (-5,4,-5,4,-3,3,-6,0),
    "work0": (5,5,6,-19,-3,-8,5,0),
    "work1": (10,9,12,9,5,6,7,0),
    "talk0": (3,0,5,-16,2,-6,0,0),
    "talk1": (-3,1,-4,-5,4,0,0,0),
    "guard": (-6,10,5,-21,10,-15,8,0),
    "jump": (8,-3,8,-12,-9,-7,13,19),
    "dash": (18,6,-9,5,-18,3,21,14),
}

# Individual baked-in weapon/hand landmarks in the original creature artwork.
# A linked weapon tip follows the wrist so its edge keeps its mass.
BATTLE = {
    "enemy-archer": ((52,85),(29,99),(71,94),(48,137),(101,138),(16,51),"bow"),
    "enemy-assassin": ((68,83),(37,102),(119,105),(33,137),(106,139),(3,128),"blade"),
    "enemy-brute": ((72,85),(127,104),(28,108),(35,139),(93,138),None,"fist"),
    "enemy-dasher": ((85,77),(49,98),(132,106),(57,138),(125,138),(5,96),"blade"),
    "enemy-flyer": ((142,77),(218,78),(60,83),(107,130),(174,130),None,"wing"),
    "enemy-frostWolf": ((111,83),(44,76),(187,91),(52,135),(158,135),None,"wolf"),
    "enemy-grunt": ((78,86),(46,103),(113,100),(56,138),(116,138),(5,119),"blade"),
    "enemy-iceSeer": ((70,79),(104,86),(41,88),(45,137),(105,138),(117,12),"staff"),
    "enemy-mage": ((63,83),(32,94),(98,101),(51,137),(97,138),(17,46),"staff"),
    "enemy-shield": ((85,83),(48,103),(138,106),(58,137),(100,137),(7,115),"blade"),
    "enemy-warden": ((72,81),(99,91),(40,97),(44,138),(101,138),(116,17),"staff"),
    "boss-dark_lord": ((92,77),(127,106),(52,102),(67,138),(109,137),(164,133),"blade"),
    "boss-frost_regent": ((55,70),(81,70),(31,84),(33,135),(73,136),(97,25),"staff"),
    "boss-lava_colossus": ((89,77),(143,111),(26,104),(69,138),(111,138),None,"fist"),
    "boss-red_executioner": ((90,78),(116,111),(30,108),(61,138),(107,137),(152,129),"blade"),
    "boss-rust_knight": ((76,80),(111,107),(39,107),(54,138),(105,137),(151,127),"blade"),
    "boss-shadow_king": ((92,81),(130,90),(61,91),(68,138),(110,138),(152,64),"scythe"),
    "boss-sword_spirit": ((86,69),(113,108),(25,42),(48,128),(83,132),(85,131),"ghost"),
}
LEFT = {"enemy-archer","enemy-assassin","enemy-dasher","enemy-frostWolf","enemy-grunt","enemy-mage","enemy-shield"}
STRIKES = {
    "cut": ["idle","ready","ready","cut","follow","recover","idle"],
    "rise": ["idle","guard","ready","upper","rise_follow","recover","idle"],
    "cleave": ["idle","high","high","cut","slam","recover","idle"],
    "thrust": ["idle","ready","ready","thrust","lunge_follow","recover","idle"],
    "cross": ["idle","ready","ready","cross","cross_follow","recover","idle"],
    "sweep": ["idle","guard","ready","sweep","follow","recover","idle"],
    "drop": ["idle","high","high","cut","slam","recover","idle"],
}
PHASES = [0, .18, .30, .41, .44, .56, .78, 1]

# Rear-loaded stance, transition onto the lead boot, contact and recovery.
# The lead boot stays planted through the impact and follow-through.
HEAVY_STEPS = {
    1: (-16, 4, -4, 0, -8, 0),
    2: (-5, -2, -3, 0,  5, 4),
    3: (9, -1, 0, 0, 15, 0),
    4: (19, 4, 4, 0, 15, 0),
    5: (23, 9, 7, 0, 15, 0),
    6: (7, 5, 2, 0, 10, 2),
}


def walk(index):
    a = index * math.tau / 6
    return (4 + 2 * math.cos(a * 2), 2 * math.cos(a * 2),
            5 * math.sin(a), -2 * abs(math.sin(a)), -6 * math.sin(a), 1,
            16 * math.cos(a), 10 * math.sin(a))


def blend(a, b, weight):
    return tuple(x * (1-weight) + y * weight for x, y in zip(a,b))


class SpriteMesh:
    def __init__(self, source, points, resolution, family, tip=None, shoulders=None):
        w, h = source.size
        self.factor = resolution / h
        self.family = family
        self.unit = resolution / 144
        self.tip = tip is not None
        self.pad = round(resolution * .24)
        self.native_width = round(w * self.factor)
        self.size = self.native_width + self.pad*2, resolution + self.pad*2
        self.floor = resolution + self.pad
        self.h = resolution
        source = source.resize((self.native_width, resolution), NEAREST)
        self.source = np.zeros((self.size[1],self.size[0],4), dtype=np.uint8)
        self.source[self.pad:self.floor, self.pad:self.pad+self.native_width] = np.asarray(source)
        cx, cy = points[0]
        center, main, off, back, fore = points
        q = h / 144
        layout = [center, main, off, back, fore, (cx,cy-33*q), (cx,cy-60*q),
                  (cx,cy+25*q), (cx-19*q,cy+17*q), (cx+19*q,cy+17*q),
                  (cx-18*q,cy-13*q), (cx+17*q,cy-13*q),
                  (back[0],back[1]-19*q), (fore[0],fore[1]-18*q)]
        if shoulders:
            layout[10:12] = shoulders
        if self.tip:
            layout.append(tip)
        fixed = [(0,0),(self.size[0]-1,0),(0,self.size[1]-1),(self.size[0]-1,self.size[1]-1)]
        self.base = np.array([(x*self.factor+self.pad,y*self.factor+self.pad) for x,y in layout]+fixed, dtype=float)
        # Sensitive points remain independent, even for asymmetric props or adjacent wrists.
        for i in range(len(layout)):
            if np.any(np.linalg.norm(self.base[:i]-self.base[i],axis=1) < .015):
                self.base[i] += (.08, .07)
        self.triangles = Delaunay(self.base).simplices
        self.area = np.linalg.det(self.base[self.triangles][:,1:]-self.base[self.triangles][:,:1])

    def frame(self, action, side, walking=False, stance=None):
        lean, load, mx,my, ox,oy, stride,lift = action
        if self.family == "bow":
            mx *= .42
            ox *= .7
        if self.family == "staff":
            my *= .59
        if self.family in ("wing","wolf","ghost"):
            if self.family == "wing":
                mx, my, ox, oy = mx*.3, stride*.92+my*.77, ox*.3, -stride*.89+my*.67
            elif self.family == "wolf":
                mx, my, ox, oy = -my*.7+lean, my*.48, -lean*.48, -my*.37
            else:
                mx, my, ox, oy = lean + mx*.46,my*.62,-lean*.65,oy*.66
        foot_sign = 1 if self.base[3,0] <= self.base[4,0] else -1
        back_lift = max(0,lift) if walking else abs(lift)*.66
        fore_lift = max(0,-lift) if walking else abs(lift)
        if self.family in ("wing","ghost"):
            stride *= .36
            back_lift,fore_lift = abs(lift)*.45,abs(lift)*.62
        values = [
            (lean*.84,load*.78), (lean*.5+mx,load*.53+my), (lean*.42+ox,load*.56+oy),
            (-stride*.63*foot_sign,-back_lift), (stride*.68*foot_sign,-fore_lift),
            (lean*.95,load*.73), (lean*.91,load*.63),
            (lean*.21,load*.52), (lean*.21,load*.39),(lean*.24,load*.41),
            (lean*.73+ox*.26,load*.67+oy*.22),(lean*.75+mx*.23,load*.69+my*.21),
            (-stride*.49*foot_sign,-back_lift*.57+load*.28), (stride*.51*foot_sign,-fore_lift*.57+load*.27),
        ]
        if self.tip:
            # Keep the baked-in weapon length constant as the hand moves.
            vector = (self.base[14]-self.base[1])/self.unit
            angle = math.radians(np.clip(my*(1.60 if self.family == "staff" else 2.18) - lean*.83, -58, 42)*side)
            sn, cs = math.sin(angle), math.cos(angle)
            rotation = np.array(((cs,-sn),(sn,cs)))@vector-vector
            values.append(np.array(values[1])+rotation*np.array((side,1)))
        if stance:
            _,_,back_x,back_y,fore_x,fore_y=stance
            values[3]=(back_x,-back_y)
            values[4]=(fore_x,-fore_y)
            values[12]=(back_x*.72+lean*.36,-back_y*.65+load*.49)
            values[13]=(fore_x*.58+lean*.54,-fore_y*.65+load*.52)
        values = np.asarray(values)*self.unit*np.array((side,1))
        offsets = np.vstack((values,np.zeros((4,2))))
        # Back off a pose before a triangle can overlap or crush its neighbors.
        # Each pixel is still sampled from the original, connected silhouette.
        weight = 1
        while True:
            dest = self.base + offsets*weight
            area = np.linalg.det(dest[self.triangles][:,1:]-dest[self.triangles][:,:1])
            if (area/self.area > .31).all():
                break
            weight *= .83

        # A coherent weight shift survives even when the elbow needs damping.
        # Apply it as a whole-mesh affine to avoid introducing new foldovers.
        dest[:,0] += (self.floor - dest[:,1]) / self.h * lean * side * self.unit * .62
        dest[:,1] = self.floor + (dest[:,1] - self.floor) * (1 - load * .005)
        if stance:
            # Keep the boots solid near the floor while shifting the hips
            # and torso. A row-based shear cannot split the silhouette.
            upper=np.clip((self.floor-self.h*.11-dest[:,1])/(self.h*.58),0,1)
            dest[:,0] += upper * lean * self.unit * .84
        target = np.zeros_like(self.source)
        width,height = self.size
        for tri in self.triangles:
            src = self.base[tri]
            dst = dest[tri]
            x0,y0 = np.maximum(0,np.floor(dst.min(axis=0)).astype(int))
            x1,y1 = np.minimum((width,height),np.ceil(dst.max(axis=0)).astype(int)+1)
            yy,xx = np.mgrid[y0:y1,x0:x1]
            points = np.stack((xx-dst[0,0],yy-dst[0,1]),axis=-1)
            ab = points @ np.linalg.inv(dst[1:]-dst[:1])
            valid = (ab[...,0] >= -1e-7) & (ab[...,1] >= -1e-7) & (ab.sum(axis=-1) <= 1+1e-7)
            uv = np.rint(ab[valid]@(src[1:]-src[:1])+src[0]).astype(int)
            target[yy[valid],xx[valid]] = self.source[uv[:,1],uv[:,0]]
        socket_indices = [10,11] if self.family == "hero" else [1,2]
        if self.tip:
            socket_indices.append(14)
        return Image.fromarray(target), dest[socket_indices].round(2).tolist()


def texture(path):
    return Image.open(path).convert("RGBA")


def repair_knight_armor(source):
    # The front boot was an island in the source rig: the plate above it was
    # erased with the old sword. Restore the ankle under the existing armor.
    base = Image.new("RGBA", source.size)
    brush = ImageDraw.Draw(base)
    brush.polygon([(77,109),(92,109),(99,115),(99,124),(98,131),(92,137),(81,135),(81,126),(78,120)],
                  fill="#545669",outline="#1a1a24",width=3)
    brush.polygon([(81,113),(91,111),(96,118),(93,124),(84,126),(81,121)],
                  fill="#858398",outline="#393a4d",width=2)
    brush.polygon([(83,116),(91,114),(94,118),(90,121),(84,122)],fill="#b5b2c2")
    brush.line([(84,129),(90,128),(94,126)],fill="#aea8b9",width=2)
    base.alpha_composite(source)
    return base


def elite_armor(source, points, family, side, affix):
    # These pieces are inked pixel art on their own layer, then moved through
    # the creature mesh so they stay on the head, shoulder or harness.
    canvas = Image.new("RGBA", source.size)
    brush = ImageDraw.Draw(canvas)
    cx,cy = points[0]
    q = source.height / 144
    if family == "wing":
        cy -= 4*q
    if family == "wolf":
        cx += side*28*q
        cy += 7*q

    def poly(vertices, color, edge="#181920"):
        brush.polygon([(round(cx+x*q*side),round(cy+y*q)) for x,y in vertices],fill=color,outline=edge,width=max(1,round(2*q)))

    if affix == "frenzy":
        # Jaw and warcrest have separate silhouettes even in an unlit scene.
        poly([(-36,-27),(-54,-45),(-49,-54),(-32,-43),(-24,-25),(-25,-13)], "#7f2833")
        poly([(-46,-44),(-48,-50),(-35,-42),(-30,-33)], "#ee886c",None)
        poly([(15,-23),(27,-48),(39,-55),(35,-41),(33,-23),(24,-11)], "#a1303d")
        poly([(25,-27),(29,-43),(37,-51),(33,-39),(32,-28)], "#f29069",None)
        poly([(-19,-6),(-8,1),(10,0),(19,-9),(14,6),(4,12),(-9,9)], "#a14842")
        poly([(-8,3),(11,2),(4,7),(-5,6)], "#fcad83",None)
    elif affix == "armored":
        # Overlapping, oversized plates and visible rivets.
        poly([(-48,-18),(-36,-31),(-22,-29),(-10,-15),(-18,4),(-38,8),(-49,-3)], "#627c93")
        poly([(-46,-16),(-34,-28),(-23,-26),(-18,-19),(-37,-16),(-43,-7)], "#acbfcd",None)
        poly([(12,-17),(25,-29),(41,-27),(49,-17),(45,1),(29,9),(14,3)], "#536c85")
        poly([(17,-17),(26,-26),(39,-24),(44,-17),(34,-12),(23,-14)], "#b6c7d0",None)
        poly([(-17,1),(18,1),(15,18),(0,26),(-15,18)], "#52677e")
        poly([(-10,6),(11,6),(7,10),(-6,11)], "#a2b9c9",None)
        for x in (-33,32):
            poly([(x-2,-10),(x+2,-10),(x+2,-6),(x-2,-6)], "#e9d4a0",None)
    elif affix == "explosive":
        # Strapped furnace canister with iron cap and a visible curved fuse.
        poly([(-38,-18),(-27,-21),(-23,-11),(-14,-5),(-12,18),(-17,24),(-40,24),(-46,17),(-47,0)], "#9e5f36")
        poly([(-43,1),(-16,-3),(-14,3),(-43,8)], "#534651")
        poly([(-42,12),(-14,9),(-13,15),(-39,20)], "#51424a")
        poly([(-26,-19),(-27,-29),(-20,-34),(-12,-33),(-9,-28),(-15,-28),(-20,-24),(-20,-19)], "#cb8a4f")
        poly([(-13,-37),(-6,-35),(-7,-26),(-14,-27),(-16,-32)], "#ffad53")
        poly([(-12,-34),(-8,-33),(-10,-29),(-13,-30)], "#fff1ad",None)
        poly([(-16,-7),(19,11),(16,19),(-22,1)], "#704936")
        poly([(3,5),(11,8),(8,14),(1,11)], "#cfaa62",None)
    else:
        # Hooked green mantle and carved fang clasp.
        poly([(-37,-27),(-26,-24),(-10,-11),(-4,-2),(-13,13),(-34,22),(-48,18),(-42,6),(-40,-5)], "#345a55")
        poly([(-40,-22),(-26,-22),(-18,-15),(-23,1),(-35,13),(-43,14),(-38,0)], "#74a98a",None)
        poly([(16,-19),(28,-29),(38,-26),(47,-16),(42,-3),(37,-1),(38,-15),(29,-17),(23,-7)], "#548a70")
        poly([(-12,0),(3,-3),(13,4),(11,15),(4,21),(-7,18),(-14,10)], "#244449")
        poly([(-10,3),(-3,2),(-4,13),(-9,10)], "#c8d5a7",None)
        poly([(4,1),(9,4),(7,14),(3,15)], "#c8d5a7",None)
    return canvas


def generic_mesh(src, resolution, key):
    w,h = src.size
    if key in BATTLE:
        *points, tip, family = BATTLE[key]
        return SpriteMesh(src,points,resolution,family,tip)
    family = "ghost" if key in ("npc_be_den","npc_nguoi_khong_ten") else "staff" if key == "villager-guard" else "folk"
    points = [(w*x,h*y) for x,y in ((.5,.53),(.75,.59),(.26,.62),(.34,.94),(.68,.94))]
    return SpriteMesh(src,points,resolution,family,(w*.85,h*.24) if family == "staff" else None)


def hero_frames(mesh, skin, weapon_bounds, display_units):
    # The key art is drawn with posed elbows and gauntlets. The carried
    # weapon reads the angle from this same frame and uses either hand.
    def draw(act, side, weapon, target, moving=False, rear=None, stance=None, shared=False):
        core,shoulders = mesh.frame(act,1,walking=moving,stance=stance)
        profile=WEAPON_PROFILE[weapon]
        carried=[item for item,kind in WEAPON_PROFILE.items() if kind==profile] if shared else [weapon]
        def depth(angle):
            return max(weapon_bounds[item][round(angle/10)%36]*mesh.h/display_units[item] for item in carried)
        return join_arms(core, shoulders, skin, side, weapon, mesh.unit, target, rear,mesh.floor-3,depth)

    for side in (1,-1):
        for weapon,carry in CARRIES.items():
            yield f"{side}/{weapon}/idle", *draw(ACTS["idle"],side,weapon,carry)
            for i in range(6):
                a=i*math.tau/6
                step=walk(i)
                x,y,angle=carry
                target=(x+4*math.sin(a),y+3*math.cos(a),angle+6*math.sin(a))
                rear=(-12-5*math.sin(a),23-2*math.cos(a),150-8*math.sin(a)) if weapon=="dualblades" else None
                yield f"{side}/{weapon}/walk{i}", *draw(step,side,weapon,target,True,rear=rear)
        for profile,weapon in PROFILES.items():
            neutral=CARRIES[weapon]
            for strike,keys in STRIKES.items():
                arcs=ARCS[strike]
                targets=[neutral,arcs[0],arcs[0],arcs[1],arcs[2],arcs[3],arcs[4],neutral]
                actions=[ACTS[name] for name in keys]
                actions.insert(3,actions[2])
                for i,(action,target) in enumerate(zip(actions,targets)):
                    rear = ((-12,23,150),(10,20,-30),(10,20,-30),(10,20,-30),
                            (16,25,35),(-10,25,145),(-12,23,150),(-12,23,150))[i] if profile=="dual" else None
                    stance=HEAVY_STEPS.get(i) if profile=="heavy" and strike in ("cleave","drop") else None
                    if stance:
                        action=(*stance[:2],*action[2:])
                    yield f"{side}/{profile}/{strike}/{i}", *draw(action,side,weapon,target,rear=rear,stance=stance,shared=True)
            dual_rear = {
                "guard": (12,18,-120), "jump": (-10,14,145), "dash": (-18,24,165),
                "ready": (10,20,-35), "hurt0": (-16,14,135), "hurt1": (-14,22,145), "hurt2": (-12,24,150),
            }
            for action,target in {
                "guard": (25,16,-58), "jump": (18,2,-22), "dash": (-6,21,-150),
                "ready": (-2,-15,-143), "hurt0": (4,17,-76), "hurt1": (-1,22,-88), "hurt2": (11,24,-37),
            }.items():
                rear = dual_rear[action] if profile=="dual" else None
                yield f"{side}/{profile}/{action}", *draw(ACTS[action],side,weapon,target,rear=rear)


# Trail points are sampled from the same transformed edge as the sprite.
MELEE_STEPS = {
    "cut": "ready", "upper": "guard", "slam": "high", "thrust": "ready", "follow": "cut",
}


def melee_trace(frame, path, resolution, color):
    layer = Image.new("RGBA", frame.size)
    brush = ImageDraw.Draw(layer)
    for i in range(1, len(path)):
        a, b = path[i-1], path[i]
        alpha = round(115 * i / (len(path)-1))
        brush.line([tuple(a), tuple(b)], fill=(*color,alpha), width=max(1,round(resolution*.031)))
    if len(path) > 2:
        brush.line([tuple(path[-2]),tuple(path[-1])], fill=(255,243,217,155))
    layer.alpha_composite(frame)
    return layer


def actor_frames(key, mesh):
    poses = ["idle","ready","high","aim","cast","cut","upper","slam","thrust","follow",
             "recover","hurt0","hurt1","hurt2","stagger"] if key.startswith(("enemy-","boss-")) or key.endswith("khong_ten") else [
             "idle","work0","work1","talk0","talk1","ready","cut","hurt0","hurt1","hurt2"]
    side = -1 if key in LEFT else 1
    melee = key in BATTLE and mesh.family not in ("bow","ghost","wing","wolf") and (mesh.family != "staff" or key == "boss-frost_regent")
    accent = (220,231,255) if key == "boss-frost_regent" else (227,175,255) if key == "boss-shadow_king" else (238,202,139)
    for pose in poses:
        frame, points = mesh.frame(ACTS[pose],side)
        if melee and pose in MELEE_STEPS:
            anchor = -1 if mesh.tip else 0
            previous = ACTS[MELEE_STEPS[pose]]
            path = [mesh.frame(blend(previous,ACTS[pose],u),side)[1][anchor] for u in (.45,.58,.72,.86)]
            frame = melee_trace(frame,path+[points[anchor]],mesh.h,accent)
        yield pose,frame,points
    for i in range(6):
        yield f"walk{i}",*mesh.frame(walk(i),side,walking=True)


class Atlas:
    def __init__(self, group):
        self.group = group
        self.pages = []
        self.packed = {}
        self.metadata = []
        self.start_page()

    def start_page(self):
        self.x = self.y = self.row_h = 0
        self.frames = {}
        self.metadata.append(self.frames)
        self.image = Image.new("RGBA",(1024,2048))
        self.name = f"{self.group}-{len(self.pages)}"
        self.pages.append(self.name)

    def finish(self):
        self.image.crop((0,0,1024,self.y+self.row_h)).save(OUT/f"{self.name}.webp",lossless=True,method=4)
    def write_metadata(self):
        for page, frames in zip(self.pages, self.metadata):
            (OUT/f"{page}.json").write_text(json.dumps({"frames":frames},separators=(",",":"))+"\n")

    def add(self, key, name, frame, sockets, mesh, manifest, hero):
        left,top,right,bottom = frame.getbbox()
        if hero:
            alpha = frame.getchannel("A")
            for x,y in sockets[:2]:
                x,y = round(x),round(y)
                if alpha.crop((x-2,y-2,x+3,y+3)).getextrema()[1] < 128:
                    raise ValueError(f"{key}/{name} has a weapon socket off the sprite")
        w,h = right-left,bottom-top
        pixels = frame.crop((left,top,right,bottom))
        fingerprint = (w,h,pixels.tobytes())
        cached = self.packed.get(fingerprint)
        if cached:
            page, rect, frames = cached
        else:
            if self.x+w > 1024:
                self.x,self.y,self.row_h = 0,self.y+self.row_h+1,0
            if self.y+h > 2048:
                self.finish()
                self.start_page()
            self.image.paste(pixels,(self.x,self.y))
            rect = {"x":self.x,"y":self.y,"w":w,"h":h}
            page, frames = self.name, self.frames
            self.packed[fingerprint] = (page, rect, frames)
            self.x += w+1
            self.row_h = max(self.row_h,h)
        frames[f"{key}/{name}"] = {"frame":rect,
            "trimmed":True,"sourceSize":{"w":mesh.size[0],"h":mesh.size[1]},
            "spriteSourceSize":{"x":left,"y":top,"w":w,"h":h}}
        manifest[key]["frames"][name] = [page, *sockets] if hero else page


def main():
    OUT.mkdir(exist_ok=True)
    for f in OUT.glob("*"):
        if f.suffix in (".json",".webp") and f.stem.rsplit("-",1)[0] in {"hero","enemy","boss","village","elite"}:
            f.unlink()
    manifest = {}
    weapons=json.loads((OUT/"weapons.json").read_text())["frames"]
    pixels=json.loads((ROOT/"src/weapon-pixels.json").read_text())
    weapon_bounds={}
    for weapon in CARRIES:
        weapon_bounds[weapon]=[]
        for angle in range(pixels["angles"]):
            sprite=weapons[f"{weapon}/{angle}"]
            bounds=sprite["spriteSourceSize"]
            weapon_bounds[weapon].append(bounds["y"]+bounds["h"]-sprite["sourceSize"]["h"]/2)
    groups = {
        "hero": [(f"rig-{skin}",ART/"characters"/f"rig-{skin}.png",84,points) for skin,points in HEROES.items()],
        "enemy": [(p.stem,p,70,None) for p in sorted((ART/"characters").glob("enemy-*.png"))],
        "boss": [(p.stem,p,94,None) for p in sorted((ART/"characters").glob("boss-*.png"))],
        "village": [(p.stem,p,50,None) for root,pattern in (("characters","villager-*"),("native_png","npc_*"))
                    for p in sorted((ART/root).glob(pattern+".png"))],
        "elite": [(p.stem,p,70,affix) for p in sorted((ART/"characters").glob("enemy-*.png"))
                  for affix in ("frenzy","armored","explosive","leech")],
    }
    pages = []
    for group,entries in groups.items():
        atlas = Atlas(group)
        for key,path,res,points in entries:
            src = texture(path)
            if key == "rig-knight":
                src = repair_knight_armor(src)
            if group == "hero":
                src=prepared_core(src,key[4:])
            if group == "elite":
                *landmarks, tip, family = BATTLE[key]
                side = -1 if key in LEFT else 1
                armor = elite_armor(src, landmarks, family, side, points)
                mesh = SpriteMesh(armor,landmarks,res,family,tip)
                prefix = f"elite-{points}-{key}"
                poses = ((name,*mesh.frame(ACTS[name],side)) for name in
                         ("idle","ready","high","aim","cast","cut","upper","slam","thrust","follow","recover","hurt0","hurt1","hurt2","stagger"))
                gait = ((f"walk{i}",*mesh.frame(walk(i),side,walking=True)) for i in range(6))
                entries = (*poses,*gait)
            else:
                mesh = SpriteMesh(src,points,res,"hero",shoulders=RIGS[key[4:]]["shoulders"]) if points else generic_mesh(src,res,key)
                prefix = key
                entries = hero_frames(mesh,key[4:],weapon_bounds,pixels["displayUnits"]) if points else actor_frames(key,mesh)
            manifest[prefix] = {"height":mesh.h,"width":mesh.size[0],"floor":mesh.floor,"frames":{}}
            for name,frame,sockets in entries:
                if key == "rig-knight" and group == "hero":
                    silhouette = np.asarray(frame.getchannel("A")) > 128
                    parts, _ = label(silhouette,np.ones((3,3)))
                    sizes = np.bincount(parts.ravel())[1:]
                    if (sizes > 100).sum() > 1:
                        raise ValueError(f"{key}/{name} contains a detached armor plate")
                atlas.add(prefix,name,frame,sockets,mesh,manifest,group == "hero")
        atlas.finish()
        atlas.write_metadata()
        pages += atlas.pages
    (ROOT/"src/character-motion-data.json").write_text(json.dumps({"pages":pages,"actors":manifest,"strikePhases":PHASES},separators=(",",":"))+"\n")


if __name__ == "__main__":
    main()
