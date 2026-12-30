"""Upper-body poses for the V5 sprites. Wrist targets are in original art pixels."""
from math import cos, hypot, radians, sin, sqrt

from PIL import Image, ImageDraw
import numpy as np
from scipy.ndimage import label

# Original V5 plates overlap the old arm ends. Remove those ends only, and
# paint the exposed cuirass in the same ramps before fitting the new arms.
RIGS = {
    "knight": {
        "shoulders": ((43,78),(84,77)), "bones": (25,23), "width": 11,
        "ink": "#171923", "dark": "#49485f", "base": "#8b899f", "light": "#c4c2d2", "shine": "#efedf1",
        "cut": [[(31,82),(47,67),(65,71),(84,85),(84,110),(58,111),(45,104),(33,104)],
                [(82,83),(95,82),(104,92),(103,109),(91,113),(82,108)]],
        "chest": [(52,71),(72,68),(88,76),(91,91),(81,105),(72,113),(56,105),(47,90)],
    },
    "rogue": {
        "shoulders": ((47,72),(101,74)), "bones": (30,26), "width": 9,
        "ink": "#181722", "dark": "#33283e", "base": "#624e72", "light": "#a180a7", "shine": "#c78dc1",
        "cut": [[(28,74),(45,61),(56,70),(53,91),(47,113),(23,114),(19,103)],
                [(96,65),(113,66),(133,85),(139,112),(115,114),(102,99)]],
        "chest": [(47,70),(67,67),(97,70),(108,79),(93,101),(91,110),(73,114),(51,101)],
    },
    "ironclad": {
        "shoulders": ((43,72),(93,72)), "bones": (29,25), "width": 12,
        "ink": "#211a23", "dark": "#59402f", "base": "#ad734b", "light": "#d89d5e", "shine": "#f5bd75",
        "cut": [[(34,75),(51,69),(65,83),(82,99),(76,113),(51,115),(38,105),(28,94)],
                [(87,69),(105,65),(120,72),(125,90),(106,99),(95,90)]],
        "chest": [(47,68),(69,68),(94,67),(107,79),(96,103),(84,112),(55,109),(48,96)],
    },
}

CARRIES = {
    "sword": (17,22,-27), "bloodblade": (20,27,5), "dualblades": (20,24,-22),
    "greatsword": (17,19,-37), "hammer": (15,13,-49),
    "spear": (24,22,-11), "scythe": (20,17,-40),
}
WEAPON_PROFILE = {"sword":"single","bloodblade":"single","dualblades":"dual",
                  "greatsword":"heavy","hammer":"heavy","spear":"pole","scythe":"pole"}
PROFILES = {"single":"sword","dual":"dualblades","heavy":"greatsword","pole":"spear"}

# Held beats: load, wrist leads while the blade lags, contact, overshoot,
# soften, return. Each triple is grip x/y relative to the shoulders and shaft angle.
ARCS = {
    "cut":    [(-13,3,-156),(7,8,-138),(36,11,-17),(33,26,44),(20,28,55)],
    "rise":   [(15,36,74),(28,31,66),(33,8,-26),(18,-15,-112),(7,-17,-138)],
    "cleave": [(-12,-24,-156),(14,-24,-124),(38,10,-16),(36,26,48),(22,29,51)],
    "thrust": [(1,15,0),(10,14,-2),(46,13,-4),(39,15,-4),(28,19,-5)],
    "cross":  [(-7,-1,-146),(11,3,-111),(38,9,-10),(32,26,44),(18,27,58)],
    "sweep":  [(-16,21,-160),(6,22,-150),(42,16,-4),(36,24,28),(19,26,38)],
    "drop":   [(1,-28,-156),(21,-25,-122),(36,11,-15),(35,29,56),(18,30,57)],
}
SUPPORT = {"heavy": -17, "pole": -31}
REAR_ARM = (-12,23,150)

# Analytic IK adapted from PixelCore anim/ik.js, MIT, Copyright 2026 Shikhar.
# Screen coordinates have y down. Clamp the wrist before solving the elbow.
def two_bone(root, target, l1, l2, bend):
    dx,dy = target[0]-root[0], target[1]-root[1]
    d = hypot(dx,dy)
    if d < 1e-6:
        dx,dy,d = 0,1,1
    reach = min((l1+l2)*.985,max(abs(l1-l2)+.0001,d))
    ux,uy = dx/d,dy/d
    along = (l1*l1 - l2*l2 + reach*reach)/(2*reach)
    arc = sqrt(max(0,l1*l1-along*along))
    return ((root[0]+ux*along+uy*arc*bend, root[1]+uy*along-ux*arc*bend),
            (root[0]+ux*reach,root[1]+uy*reach))


def fit(point,root,distance):
    x,y=point[0]-root[0],point[1]-root[1]
    length=hypot(x,y)
    if length <= distance:
        return point
    return (root[0]+x*distance/length,root[1]+y*distance/length)


def prepared_core(source, skin):
    row=RIGS[skin]
    alpha=source.getchannel("A")
    brush=ImageDraw.Draw(alpha)
    for region in row["cut"]:
        brush.polygon(region,fill=0)
    source.putalpha(alpha)
    plate=Image.new("RGBA",source.size)
    brush=ImageDraw.Draw(plate)
    brush.polygon(row["chest"],fill=row["dark"],outline=row["ink"],width=3)
    cx=sum(x for x,y in row["chest"])/len(row["chest"])
    cy=sum(y for x,y in row["chest"])/len(row["chest"])
    inset=[(cx+(x-cx)*.76,cy+(y-cy)*.73) for x,y in row["chest"]]
    brush.polygon(inset,fill=row["base"],outline=row["dark"],width=2)
    brush.line([(cx-16,cy-11),(cx-5,cy-5),(cx+14,cy-12)],fill=row["light"],width=3)
    brush.line([(cx-12,cy+1),(cx-3,cy+7),(cx+13,cy)],fill=row["dark"],width=3)
    if skin != "rogue":
        brush.line([(cx-9,cy+10),(cx-3,cy+14),(cx+12,cy+9)],fill=row["light"],width=2)
    plate.alpha_composite(source)
    pixels=np.array(plate)
    islands,_=label(pixels[:,:,3]>0,np.ones((3,3)))
    for index,size in enumerate(np.bincount(islands.ravel())[1:],1):
        if size < 22:
            component=islands==index
            if np.where(component)[0].min() >= 72:
                pixels[component,3]=0
    return Image.fromarray(pixels)


def piece(pen, a, b, radius, taper, row, far, cuff):
    dx,dy=b[0]-a[0],b[1]-a[1]
    length=max(1,hypot(dx,dy))
    ux,uy=dx/length,dy/length
    nx,ny=-uy,ux
    if ny > 0:
        nx,ny=-nx,-ny
    def at(t,p):
        return (round(a[0]+dx*t+nx*p),round(a[1]+dy*t+ny*p))
    outline=[at(-.12,radius*.55),at(.08,radius),at(.72,taper+.75),at(1.13,taper*.73),
             at(1.13,-taper*.62),at(.81,-taper),at(.12,-radius*.94),at(-.14,-radius*.56)]
    pen.polygon(outline,fill=row["ink"])
    fill=[at(.02,radius*.48),at(.14,radius*.75),at(.82,taper*.68),at(1,-taper*.5),
          at(.81,-taper*.68),at(.19,-radius*.64)]
    pen.polygon(fill,fill=row["dark"] if far else row["base"])
    top=row["base"] if far else row["light"]
    pen.polygon([at(.08,radius*.49),at(.17,radius*.71),at(.78,taper*.59),at(.53,taper*.18),at(.14,radius*.23)],fill=top)
    if cuff:
        pen.line((at(.78,taper*.64),at(.9,-taper*.48)),fill=row["ink"],width=max(1,round(radius*.22)))
        pen.line((at(.62,taper*.6),at(.73,-taper*.36)),fill=top,width=max(1,round(radius*.19)))
    else:
        pen.line((at(.29,radius*.66),at(.43,-radius*.59)),fill=row["dark"] if not far else row["ink"],width=1)


def paint_arm(image, root, elbow, hand, row, q, far, angle):
    w=row["width"]*q*.68
    p=ImageDraw.Draw(image)
    piece(p,root,elbow,w,w*.72,row,far,False)
    # The elbow plate overlaps both pieces, including for an arm folded up.
    x,y=elbow
    r=w*.64
    p.polygon([(x-r,y),(x-r*.6,y-r),(x+r*.53,y-r),(x+r,y),(x+r*.55,y+r),(x-r*.65,y+r)],
              fill=row["ink"])
    piece(p,elbow,hand,w*.81,w*.65,row,far,True)
    glove(p,hand,angle,q,row,far)


def glove(pen, at, angle, scale, row, far):
    c,s=cos(radians(angle)),sin(radians(angle))
    def f(p):
        x,y=p
        return (round(at[0]+(x*c-y*s)*scale),round(at[1]+(x*s+y*c)*scale))
    outline=[(-4,-3),(-2,-5),(2,-5),(4,-3),(5,1),(3,4),(-1,5),(-4,3)]
    pen.polygon([f(v) for v in outline],fill=row["ink"])
    pen.polygon([f(v) for v in [(-3,-2),(-1,-4),(2,-3),(3,0),(2,3),(-1,3),(-3,1)]],
                fill=row["dark"] if far else row["base"])
    pen.line([f((-1,-3)),f((2,-2)),f((3,0))],fill=row["base"] if far else row["light"],width=max(1,round(scale*1.8)))
    pen.line([f((-2,0)),f((2,1))],fill=row["dark"],width=1)


def join_arms(body, shoulders, skin, side, weapon, q, target, rear_target, floor, blade_depth):
    row=RIGS[skin]
    profile=WEAPON_PROFILE[weapon]
    near,far=shoulders
    # Facing the other direction moves the same weapon hand to the far side.
    lead,other=(near,far) if side > 0 else (far,near)
    x,y,degrees_angle=target
    if side<0 and abs(degrees_angle+40)<10:
        degrees_angle-=7
    # Same ten-degree sheet step is used in the game. This keeps both fists
    # on the real rasterized haft even when the blade changes angle.
    direction=round(degrees_angle/10)*10
    cx,cy=(lead[0]+other[0])*.5,(lead[1]+other[1])*.5
    main=(cx+x*q,cy+y*q)
    while direction > 0 and direction <= 90 and main[1]+blade_depth(direction) > floor+3:
        direction-=10
    ux,uy=cos(radians(direction)),sin(radians(direction))
    l1,l2=(n*q for n in row["bones"])
    limit=(l1+l2)*.95
    if profile in SUPPORT:
        arm_delta=(ux*SUPPORT[profile]*q,uy*SUPPORT[profile]*q)
        other_root=(other[0]-arm_delta[0],other[1]-arm_delta[1])
        for _ in range(8):
            main=fit(fit(main,lead,limit),other_root,limit)
            main=(main[0],min(main[1],floor-blade_depth(direction)))
        off=(main[0]+arm_delta[0],main[1]+arm_delta[1])
        off_direction=direction
    else:
        main=(main[0],min(main[1],floor-blade_depth(direction)))
        if rear_target is None:
            rear_target=REAR_ARM if profile=="dual" else (-20,24,-138)
        bx,by,off_direction=rear_target
        off_direction=round(off_direction/10)*10
        off=(cx+q*bx,cy+q*by)
        if profile=="dual":
            while off_direction > 0 and off_direction <= 90 and off[1]+blade_depth(off_direction) > floor+3:
                off_direction-=10
            off=(off[0],min(off[1],floor-blade_depth(off_direction)))
    lead_el,main=two_bone(lead,main,l1,l2,-1)
    off_bend=-1 if (profile in SUPPORT or (profile=="dual" and rear_target is not None and rear_target[0] > -4)) else 1
    off_el,off=two_bone(other,off,l1,l2,off_bend)
    near_arm=(near,lead_el,main,direction) if side>0 else (near,off_el,off,off_direction)
    far_arm=(far,off_el,off,off_direction) if side>0 else (far,lead_el,main,direction)
    output=Image.new("RGBA",body.size)
    paint_arm(output,*far_arm[:3],row,q,True,far_arm[3])
    output.alpha_composite(body)
    paint_arm(output,*near_arm[:3],row,q,False,near_arm[3])
    anchors=[[round(main[0],2),round(main[1],2)], [round(off[0],2),round(off[1],2)]]
    return output, [*anchors,direction,off_direction]
