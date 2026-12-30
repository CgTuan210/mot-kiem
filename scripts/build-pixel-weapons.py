#!/usr/bin/env python3
"""Draw the seven held weapons and rasterize their facings on a fixed pixel grid."""
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

from hero_grip_art import RIGS, glove

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/art/character-motion"
TILE = 136
MID = TILE // 2
ANGLES = 36

INK = "#171923"
WOOD = "#4b3028"
WRAP = "#b47c4e"
GOLD = "#e0ae64"


class Weapon:
    def __init__(self):
        self.image = Image.new("RGBA", (TILE,TILE))
        self.pen = ImageDraw.Draw(self.image)

    def poly(self, points, color, edge=None):
        self.pen.polygon(tuple((MID+x,MID+y) for x,y in points),fill=color,outline=edge)

    def line(self, points, color, width=1):
        self.pen.line(tuple((MID+x,MID+y) for x,y in points),fill=color,width=width)

    def haft(self, rear, front, thick=2):
        self.poly([(rear,-thick),(front,-thick),(front,thick),(rear,thick)],WOOD,INK)
        self.line([(rear+1,-1),(front-1,-1)],WRAP)
        for x in range(rear+2,front,4):
            self.line([(x,-1),(x+1,1)],"#754b37")

    def guard(self, x, depth):
        self.poly([(x-2,-depth),(x+1,-depth+1),(x+2,depth-1),(x,depth),(x-2,depth-2)],
                  "#a36e3d",INK)
        self.line([(x-1,-depth+1),(x+1,-depth+3)],GOLD)


def sword():
    w=Weapon()
    w.haft(-5,5)
    w.poly([(4,-4),(26,-4),(32,0),(26,3),(4,3)],"#718d9a",INK)
    w.poly([(5,-3),(26,-3),(30,0),(10,0),(5,-1)],"#cadddf")
    w.line([(8,-2),(27,-2)],"#f1eee0")
    w.guard(5,6)
    w.poly([(-8,-1),(-6,-3),(-3,-2),(-3,2),(-6,3),(-8,1)],"#c19055",INK)
    return w,(32,0)


def greatsword():
    w=Weapon()
    w.haft(-12,5,2)
    w.poly([(5,-5),(12,-7),(27,-6),(33,-3),(37,0),(28,5),(12,6),(5,4)],"#718598",INK)
    w.poly([(6,-4),(13,-6),(27,-5),(34,-1),(25,0),(10,-1)],"#c5d4d0")
    w.poly([(8,2),(27,2),(25,4),(12,4)],"#516279")
    w.line([(13,-5),(26,-4),(31,-2)],"#e5e6db")
    w.guard(4,7)
    w.poly([(-13,-3),(-11,-3),(-9,0),(-11,3),(-13,3),(-15,0)],"#b07d4e",INK)
    return w,(37,0)


def dagger():
    w=Weapon()
    w.haft(-7,4)
    w.poly([(3,-4),(10,-5),(20,-2),(24,0),(17,1),(10,4),(3,3)],"#6d527e",INK)
    w.poly([(5,-3),(11,-4),(22,-1),(14,0),(9,2),(5,1)],"#c4a6d6")
    w.line([(8,-2),(12,-3),(19,-1)],"#eeddf1")
    w.guard(3,4)
    w.poly([(-8,0),(-6,-3),(-3,0),(-6,3)],"#c98fbb",INK)
    return w,(24,0)


def spear():
    w=Weapon()
    w.haft(-34,45)
    w.poly([(-35,-3),(-30,-2),(-28,0),(-30,2),(-35,3),(-37,0)],"#a06f48",INK)
    w.poly([(41,-2),(46,-3),(49,-6),(62,0),(49,5),(46,2),(41,2)],"#49867a",INK)
    w.poly([(47,-2),(50,-5),(59,-1),(52,0),(49,2)],"#b0cfac")
    w.line([(43,-1),(47,-1)],GOLD)
    w.line([(49,-3),(53,-3),(57,-1)],"#e4e7c4")
    return w,(62,0)


def bloodblade():
    w=Weapon()
    w.haft(-7,5)
    w.poly([(4,-4),(13,-5),(20,-7),(31,-6),(39,-9),(43,-7),(40,-3),(31,2),(20,4),(16,2),(12,4),(4,3)],
           "#86333b",INK)
    w.poly([(6,-3),(14,-4),(22,-6),(32,-5),(40,-8),(41,-7),(38,-4),(31,-1),(22,0),(12,1)],
           "#cf5354")
    w.line([(14,-3),(22,-5),(29,-4),(35,-5),(39,-7)],"#f0a287")
    w.poly([(3,-7),(8,-5),(6,-2),(5,2),(8,5),(5,7),(2,6),(3,1),(1,-4)],"#91414d",INK)
    w.line([(3,-4),(4,1),(5,4)],"#f1ae84")
    return w,(43,-7)


def scythe():
    w=Weapon()
    w.haft(-24,43,2)
    w.poly([(29,-3),(36,-6),(44,-6),(52,-3),(56,2),(58,9),(56,16),(51,22),(47,23),
            (51,19),(53,12),(52,7),(49,3),(45,1),(39,1),(35,4),(30,1)],"#583e6c",INK)
    w.poly([(35,-4),(43,-5),(51,-2),(55,2),(57,9),(55,15),(51,19),(54,12),(53,6),(49,1),(44,-1),(37,0)],
           "#a178b6")
    w.line([(42,-3),(49,-2),(53,1),(55,6),(56,10),(54,15)],"#dfc1e2")
    w.line([(-23,-1),(-18,-1)],"#a37baa")
    return w,(49,22)


def hammer():
    w=Weapon()
    w.haft(-15,24,2)
    w.poly([(21,-9),(25,-12),(38,-12),(44,-8),(44,8),(38,12),(25,12),(21,9)],
           "#655c69",INK)
    w.poly([(23,-8),(26,-11),(38,-11),(43,-7),(40,-4),(27,-4)],"#c2ad9b")
    w.poly([(28,2),(41,2),(42,7),(37,10),(27,10)],"#8a7168")
    w.poly([(27,-3),(35,-3),(38,0),(36,4),(28,4),(25,1)],"#7c4f42",INK)
    w.line([(28,-2),(34,-2),(36,0)],"#e5a961")
    w.line([(25,-8),(37,-8),(40,-7)],"#f0dbc0")
    return w,(44,0)


ART = {
    "sword": sword, "greatsword": greatsword, "dualblades": dagger, "spear": spear,
    "bloodblade": bloodblade, "scythe": scythe, "hammer": hammer,
}
DISPLAY_UNITS = {"sword":70,"greatsword":80,"dualblades":70,"spear":75,"bloodblade":72,"scythe":74,"hammer":78}


def main():
    OUT.mkdir(exist_ok=True)
    sheet = Image.new("RGBA",(1024,1024))
    frames, tips = {}, {}
    x=y=row=0
    for key,draw in ART.items():
        blade,tip = draw()
        tips[key] = []
        for n in range(ANGLES):
            angle = n*360/ANGLES
            image = blade.image.rotate(-angle,resample=Image.Resampling.NEAREST,center=(MID,MID))
            l,t,r,b=image.getbbox()
            w,h=r-l,b-t
            if x+w>sheet.width:
                x,y,row=0,y+row+1,0
            if y+h>sheet.height:
                raise ValueError("weapon atlas exceeds texture size")
            sheet.paste(image.crop((l,t,r,b)),(x,y))
            frames[f"{key}/{n}"] = {"frame":{"x":x,"y":y,"w":w,"h":h},
                "trimmed":True,"sourceSize":{"w":TILE,"h":TILE},"spriteSourceSize":{"x":l,"y":t,"w":w,"h":h}}
            c,s=math.cos(math.radians(angle)),math.sin(math.radians(angle))
            tips[key].append([round(tip[0]*c-tip[1]*s,2),round(tip[0]*s+tip[1]*c,2)])
            x+=w+1
            row=max(row,h)
    # A gauntlet drawn in the matching armor ramp closes over the shaft.
    # Both the sprite grip and this overpaint pivot are at the fist center.
    for skin, rig in RIGS.items():
        for far in (0,1):
            for n in range(ANGLES):
                hand=Image.new("RGBA",(20,20))
                glove(ImageDraw.Draw(hand),(10,10),n*360/ANGLES,84/144,rig,far)
                l,t,r,b=hand.getbbox()
                w,h=r-l,b-t
                if x+w>sheet.width:
                    x,y,row=0,y+row+1,0
                sheet.paste(hand.crop((l,t,r,b)),(x,y))
                frames[f"grip/{skin}/{far}/{n}"]={"frame":{"x":x,"y":y,"w":w,"h":h},
                    "trimmed":True,"sourceSize":{"w":20,"h":20},"spriteSourceSize":{"x":l,"y":t,"w":w,"h":h}}
                x+=w+1
                row=max(row,h)

    sheet.crop((0,0,sheet.width,y+row)).save(OUT/"weapons.webp",lossless=True)
    (OUT/"weapons.json").write_text(json.dumps({"frames":frames},separators=(",",":"))+"\n")
    (ROOT/"src/weapon-pixels.json").write_text(json.dumps(
        {"angles":ANGLES,"tips":tips,"displayUnits":DISPLAY_UNITS},separators=(",",":"))+"\n")


if __name__ == "__main__":
    main()
