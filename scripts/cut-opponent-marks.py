"""Cuts the opponent marks that need more than a background removal: badge circles, ring text, small files.
Run by prepare-opponent-logos.mjs. Usage: python cut-opponent-marks.py <opponent-logos dir> <out dir>"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

SRC, OUT = sys.argv[1], sys.argv[2]
LONG_SIDE = 1024
WHITE = (255, 255, 255)


def load(name):
    return Image.open(f'{SRC}/{name}').convert('RGBA')


def flat(im, bg=WHITE):
    out = Image.new('RGB', im.size, bg)
    out.paste(im, mask=im.getchannel('A'))
    return out


def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.LANCZOS)


def ramp(mask, mid, slope):
    """soft threshold: a hard edge that stays antialiased"""
    return mask.point(lambda v: max(0, min(255, round((v - mid) * slope + 128))))


def crisp(gray, k, slope=3.0, mid=128):
    """enlarge one channel of a small file and sharpen its edge again"""
    return ramp(up(gray, k).filter(ImageFilter.GaussianBlur(k * .45)), mid, slope)


def lightness(rgb):
    r, g, b = rgb.split()
    return ImageChops.darker(ImageChops.darker(r, g), b)


def corners(im):
    w, h = im.size
    return [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]


def flood(binary, seeds):
    """mask of the 255 region reachable from the seeds"""
    im = binary.copy()
    for s in seeds:
        if im.getpixel(s) == 255:
            ImageDraw.floodfill(im, s, 128)
    return im.point(lambda v: 255 if v == 128 else 0)


def grow(mask, r):
    while r > 0:
        step = min(r, 5)
        mask = mask.filter(ImageFilter.MaxFilter(2 * step + 1))
        r -= step
    return mask


def soft_edge(mask, inset):
    """pull the edge in past the old background's tint, then antialias"""
    hard = mask.filter(ImageFilter.GaussianBlur(inset)).point(lambda v: 255 if v > 200 else 0)
    return hard.filter(ImageFilter.GaussianBlur(.8))


def circle(size, r, center=None):
    cx, cy = center or (size[0] / 2, size[1] / 2)
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    return mask


def polygon(size, points, k, blur):
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in points], fill=255)
    return ramp(mask.filter(ImageFilter.GaussianBlur(blur)), 128, 6)


def save(rgb, mask, school):
    im = Image.merge('RGBA', (*rgb.split(), mask)).crop(mask.getbbox())
    s = LONG_SIDE / max(im.size)
    size = (max(1, round(im.width * s)), max(1, round(im.height * s)))
    # premultiplied, so clear pixels do not tint the edge
    im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA').save(f'{OUT}/{school}.png')


def one_color(mask, color, school):
    save(Image.new('RGB', mask.size, color), mask, school)


def cut_white(im, k, threshold, inset, limit=None, everywhere=False):
    """remove white: from the outside in, or everywhere"""
    rgb = up(flat(im), k)
    light = lightness(rgb).point(lambda v: 255 if v > threshold else 0)
    if limit:
        light = ImageChops.lighter(light, ImageOps.invert(limit))
    out = light if everywhere else flood(light, corners(rgb))
    return rgb, soft_edge(ImageOps.invert(out), inset)


def badge(im, k, share):
    """the inside of a badge, without its ring"""
    n = im.width * k
    return circle((n, n), n / 2 * share)


def palo_alto():
    # the ship, without the ring and the word under it
    gray = load('palo-alto/maxpreps-palo-alto.gif').convert('L')
    ink = ImageOps.invert(gray.filter(ImageFilter.GaussianBlur(1.6)))
    ink = ImageChops.multiply(ink, circle(gray.size, 378, (515, 507)))
    ImageDraw.Draw(ink).rectangle([0, 721, 1024, 1024], fill=0)
    one_color(ramp(ink, 85, 4), (32, 104, 8), 'palo-alto')


def leigh():
    # green longhorn on white, supplied by the operator; its white details are left open, so the white circle shows through
    im, k = load('leigh/user-green-longhorn.png'), 4
    one_color(crisp(ImageOps.invert(flat(im).split()[0]), k), (17, 72, 53), 'leigh')


def king_city():
    # the horse from the school site's header, left of the wordmark
    im = load('king-city/header_logo_img_82hi15jr67962jphjhe.png').crop((0, 0, 163, 100))
    one_color(crisp(ImageOps.invert(flat(im).split()[0]), 10, 3.0, 120), (7, 80, 241), 'king-city')


def silver_creek():
    im = ImageOps.expand(load('silver-creek/maxpreps-silver-creek.png').convert('RGB'), 12, 'white')
    white = lightness(im).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 255 if v > 150 else 0)
    orange = ramp(im.split()[0].filter(ImageFilter.GaussianBlur(1.5)), 128, 4)
    rgb = Image.new('RGB', im.size, 0)
    rgb.paste((253, 112, 0), mask=orange)
    save(rgb, soft_edge(ImageOps.invert(white), 1.5), 'silver-creek')


def pioneer():
    # the file's edge is hard and has white specks
    im, k = load('pioneer/maxpreps-pioneer.gif'), 2
    alpha = up(im.getchannel('A'), k).filter(ImageFilter.GaussianBlur(2)).point(lambda v: max(0, min(255, (v - 200) * 5)))
    save(up(flat(im, (157, 160, 158)), k), alpha, 'pioneer')


def leland():
    im, k = load('leland/lh-logo.png'), 4
    save(*cut_white(im, k, 215, 1.6, badge(im, k, .905), everywhere=True), 'leland')


def willow_glen():
    im, k = load('willow-glen/wgh-logo.png'), 4
    inside = badge(im, k, .80)
    ImageDraw.Draw(inside).rectangle([244 * k, 325 * k, im.width * k, im.height * k], fill=0)  # the TM
    save(*cut_white(im, k, 150, 1.6, inside), 'willow-glen')


def san_jose():
    # head and collar: the cut follows the art's black collar line, so the shoulders the badge slices off go
    edge = [(362, 30), (362, 86), (353, 97), (341, 105), (348, 105), (352, 109), (350, 122), (359, 139), (367, 155), (373, 172),
            (380, 178), (376, 185), (371, 191), (371, 206), (368, 226), (362, 248), (366, 255), (371, 266), (363, 272), (350, 275.5),
            (335, 293), (324, 304), (314, 311), (314.5, 326), (309, 330.5), (300, 328), (292, 324), (266, 330), (240, 333), (236, 338),
            (231, 345), (225, 347.5), (220, 344), (214, 331), (200, 327.5), (185, 321.5), (170, 310.5), (160, 309.5), (144, 312),
            (128, 310.5), (118, 307.5), (106, 311.5), (96, 311), (30, 311), (30, 30)]
    k = 4
    rgb = up(flat(load('san-jose/sjh-logo.png')), k)
    keep = polygon(rgb.size, edge, k, 4).point(lambda v: 255 if v > 127 else 0)
    keep = ImageChops.multiply(keep, circle(rgb.size, rgb.width / 2 * .85))
    white = lightness(rgb).point(lambda v: 255 if v > 200 else 0)
    outside = flood(white, [(230 * k, 45 * k), (60 * k, 180 * k), (70 * k, 320 * k)])
    save(rgb, soft_edge(ImageChops.multiply(ImageOps.invert(outside), keep), 1.6), 'san-jose')


def gilroy():
    # line art with gaps: close them before the flood, then grow the outside back to the lines
    rgb = up(flat(load('gilroy/maxpreps-gilroy.png')), 3)
    ink = lightness(rgb).point(lambda v: 255 if v < 150 else 0)
    closed = grow(ink, 9)
    outside = grow(flood(ImageOps.invert(closed), corners(closed)), 9)
    save(rgb, soft_edge(ImageChops.lighter(ImageOps.invert(outside), ink), 1.0), 'gilroy')


def santa_teresa():
    save(*cut_white(load('santa-teresa/st-interlock.jpg'), 2, 205, 1.6), 'santa-teresa')


def lincoln():
    im, k = load('lincoln/alh-logo.png'), 4
    ink = crisp(ImageOps.invert(flat(im).split()[0]), k)
    one_color(ImageChops.multiply(ink, badge(im, k, .88)), (7, 70, 153), 'lincoln')


def christopher():
    # the head: no oval, neck stripes or whisker tips. The teeth are open here and white in the school's MaxPreps copy
    edge = [(322, 20), (322, 60), (321, 72), (326, 92), (315, 106), (293, 128), (271, 159), (254, 196), (245, 235), (243, 275),
            (249, 315), (260, 345), (267, 358), (300, 359.5), (400, 362), (462, 362.5), (476, 361), (494, 374), (560, 376), (628, 340),
            (619, 322), (621, 300), (645, 286), (666, 263), (681, 240), (690, 218), (697, 203), (698, 165), (701, 142), (709, 122), (712, 20)]
    im, k = load('christopher/christopher.png'), 4
    teeth = Image.new('RGBA', im.size)
    for box in ((574, 234, 648, 262), (552, 298, 616, 334)):
        ImageDraw.Draw(teeth).rectangle(box, fill='white')
    im = Image.alpha_composite(teeth, im)
    rgb = up(flat(im, (35, 31, 32)), k)
    save(rgb, ImageChops.multiply(crisp(im.getchannel('A'), k, 2.5), polygon(rgb.size, edge, k, 7)), 'christopher')


def hollister():
    # hat, face and shoulders of the Haybaler, on white: the circle does the cropping, so this is a round badge
    k, r, pad = 4, 150, 20  # the circle runs past the file's top and right edges
    im = ImageOps.expand(flat(load('hollister/user-haybaler.png')), pad, 'white')
    x, y = 462 + pad - r, 148 + pad - r
    art = up(im.crop((x, y, x + 2 * r, y + 2 * r)), k)
    save(art, circle(art.size, r * k), 'hollister')


for cut in (palo_alto, leigh, king_city, silver_creek, pioneer, leland, willow_glen, san_jose, gilroy, santa_teresa, lincoln, christopher,
            hollister):
    cut()
