"""Run with python3 -m unittest discover -s test -p '*_test.py'."""
import importlib.util
import sys
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location("motkiem_art_importer",
                                              Path(__file__).parents[1] / "scripts/import-art-sheets.py")
importer = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = importer
spec.loader.exec_module(importer)


class SheetTests(unittest.TestCase):
    def test_border_matte_keeps_opaque_white_inside_outlined_art(self):
        source = Image.new("RGBA", (20, 20), "white")
        pen = ImageDraw.Draw(source)
        pen.rectangle((5, 4, 14, 17), fill=(21, 23, 28, 255))
        pen.rectangle((6, 5, 13, 16), fill=(251, 250, 248, 255))
        pen.line((5, 3, 14, 3), fill=(239, 242, 239, 255))
        clean = importer.cut_matte(source, 234, 128)
        self.assertEqual(clean.getpixel((1, 1))[3], 0)
        self.assertEqual(clean.getpixel((6, 3))[3], 0)
        self.assertEqual(clean.getpixel((8, 8)), source.getpixel((8, 8)))
        self.assertEqual(clean.getbbox(), (5, 4, 15, 18))

    def test_distinct_bosses_are_sorted_by_regions_and_keep_both_detached_knives(self):
        source = Image.new("RGBA", (300, 200), "white")
        pen = ImageDraw.Draw(source)
        for x, y, width, height in [(8, 26, 52, 52), (121, 10, 34, 66), (220, 22, 65, 68),
                                    (10, 108, 55, 70), (101, 120, 64, 70), (214, 110, 71, 79)]:
            pen.rectangle((x, y, x + width, y + height), fill="black")
        pen.rectangle((98, 16, 108, 48), fill="#144b44")
        pen.rectangle((166, 49, 192, 58), fill="#144b44")

        image = importer.cut_matte(source, 234, 128)
        upper, lower = importer.split_rows(importer.connected_parts(image.getchannel("A"), 12), (3, 3))
        grouped = importer.group_row(upper, importer.ROWS["bosses"][0])
        self.assertEqual(len(lower), 3)
        self.assertEqual(len(grouped["sword_spirit"]), 3)
        ghost = importer.isolated(image, grouped["sword_spirit"])
        self.assertEqual(ghost.getpixel((104, 20)), (20, 75, 68, 255))
        self.assertEqual(ghost.getpixel((180, 54)), (20, 75, 68, 255))
        self.assertEqual(ghost.getpixel((20, 30))[3], 0)

    def test_cut_and_resize_preserve_palette_and_sheet_anchor(self):
        source = Image.new("RGBA", (30, 20))
        pen = ImageDraw.Draw(source)
        pen.rectangle((4, 2, 12, 15), fill="#d6e7f5")
        pen.rectangle((12, 8, 26, 10), fill="#7c5340")
        body, blade = importer.split_weapon(source, [(13, 5), (28, 5), (28, 12), (13, 12)])
        image, metadata = importer.export_layer(body, [8, 16], 2.0, "hero.png")

        self.assertEqual(body.getpixel((17, 9))[3], 0)
        self.assertEqual(blade.getpixel((17, 9)), (124, 83, 64, 255))
        self.assertEqual(metadata["origin"], [8, 28])
        self.assertEqual(metadata["size"], [18, 28])
        self.assertLessEqual({color for _, color in image.getcolors()},
                             {color for _, color in source.getcolors()})


if __name__ == "__main__":
    unittest.main()
