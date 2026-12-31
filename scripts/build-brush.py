"""把「有點易思」的書法字拆成一筆一筆，輸出 app/brush.ts，給首頁的書寫動畫用。

字形是 Yuji Boku（SIL OFL 1.1）。筆順依常用國字標準字體，每一筆的中線是對著字形手描的（下面的 STROKES）。
換字體或調整運筆時才需要重跑：
  pip install fonttools brotli numpy pillow
  npm pack @fontsource/yuji-boku && tar xzf fontsource-yuji-boku-*.tgz
  python3 scripts/build-brush.py package/files/yuji-boku-japanese-400-normal.woff2
"""
import io, json, sys
from pathlib import Path
import numpy as np
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

TEXT = "有點易思"
BASE = 900        # 基線的位置；座標往下變大，和 SVG 一樣
SHIFT = 20        # 描中線時字左邊多留的空白
GRID = 4          # 分筆畫時的精細度
GAP = 62          # 字和字之間的距離

# 每個字、每一筆的中線，照筆順排。座標是 1040 見方的格子，基線在 900。
STROKES = {
'有':[[(60,305),(150,335),(300,315),(500,295),(750,290),(890,285),(975,305)],[(420,103),(500,130),(530,170),(515,230),(470,320),(400,430),(320,540),(210,640),(110,700)],[(410,432),(408,600),(402,760),(385,870),(398,950)],[(430,447),(600,435),(720,443),(815,475),(715,530),(697,620),(703,780),(706,900),(670,945),(600,900),(505,845)],[(348,577),(440,600),(540,585),(628,600)],[(337,725),(440,735),(530,725),(630,746)]],
'點':[[(95,205),(150,232),(188,275),(190,400),(195,480),(222,520)],[(130,205),(300,182),(440,170),(530,180),(582,207),(505,270),(492,350),(482,440),(490,487)],[(225,285),(265,330),(297,387)],[(403,255),(425,300),(366,378)],[(160,465),(300,462),(400,450),(500,470)],[(330,212),(332,400),(330,550),(328,690)],[(155,572),(240,600),(330,580),(420,565),(472,592)],[(70,700),(180,730),(330,700),(430,680),(503,709)],[(222,762),(230,830),(190,910),(222,982)],[(407,745),(435,820),(440,890),(467,960)],[(592,738),(615,820),(635,890),(665,945)],[(750,723),(820,800),(870,880),(908,975)],[(612,123),(660,155),(700,210),(698,320),(690,440)],[(725,312),(810,300),(908,315)],[(510,468),(553,520),(560,620),(575,690),(597,730)],[(560,470),(700,462),(830,450),(948,468),(865,520),(852,610),(845,710)],[(600,690),(720,685),(830,680)]],
'易':[[(240,143),(290,185),(350,230),(350,330),(343,440),(345,482)],[(270,165),(420,145),(560,140),(640,130),(732,160),(640,200),(628,300),(615,420),(605,492)],[(390,298),(480,290),(575,308)],[(350,450),(470,448),(570,440)],[(440,480),(400,505),(330,570),(240,650),(102,706)],[(370,555),(500,545),(650,540),(760,530),(908,567),(800,590),(770,650),(755,760),(705,870),(630,915),(540,908),(447,880)],[(455,580),(420,640),(330,750),(212,858)],[(600,575),(580,650),(510,760),(440,850),(352,920)]],
'思':[[(182,220),(240,245),(290,300),(292,400),(292,495)],[(220,215),(350,208),(480,198),(640,190),(760,190),(860,250),(745,280),(735,350),(708,450),(705,540)],[(320,372),(430,362),(530,350),(630,363)],[(488,205),(495,300),(493,400),(490,500)],[(253,520),(350,530),(500,518),(690,510)],[(179,620),(200,700),(205,790),(180,840),(245,918)],[(276,585),(345,690),(410,790),(500,850),(650,878),(790,870),(900,838),(800,780),(730,710),(641,647)],[(435,585),(510,620),(560,670),(592,718)],[(653,562),(740,580),(820,620),(892,665)]],
}

font = TTFont(sys.argv[1]); font.flavor = None
plain = io.BytesIO(); font.save(plain)
drawing = ImageFont.truetype(io.BytesIO(plain.getvalue()), 1000)
axis = np.arange(-20, 1064, GRID); X, Y = np.meshgrid(axis, axis)
number = lambda value: str(int(round(value)))


class Outline(BasePen):
    """字形外框，每一圈分開記，才能單獨挑出最後那一點。"""
    def __init__(self, glyphs): super().__init__(glyphs); self.loops = []
    def add(self, letter, *points): self.loops[-1][0].append(letter + " ".join(f"{number(x)} {number(BASE - y)}" for x, y in points)); self.loops[-1][1].extend(points)
    def _moveTo(self, p): self.loops.append(([], [])); self.add("M", p)
    def _lineTo(self, p): self.add("L", p)
    def _qCurveToOne(self, a, b): self.add("Q", a, b)
    def _curveToOne(self, a, b, c): self.add("C", a, b, c)
    def _closePath(self): self.loops[-1][0].append("Z")


def mask(char):
    image = Image.new("L", (1040, 1040), 0)
    ImageDraw.Draw(image).text((SHIFT, BASE), char, font=drawing, fill=255, anchor="ls")
    inside = np.zeros(X.shape, bool); ok = (X >= 0) & (X < 1040) & (Y >= 0) & (Y < 1040)
    inside[ok] = np.asarray(image)[Y[ok], X[ok]] > 127
    return inside


def smooth(points, steps=14):
    p = np.array(points, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); line = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for t in np.linspace(0, 1, steps, endpoint=False): line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    return np.vstack(line + [p[-1]])


def distance(line):
    cells = np.stack([X, Y], -1).astype(float); best = np.full(X.shape, 1e9)
    for a, b in zip(line[:-1], line[1:]):
        ab = b - a; t = np.clip((cells - a) @ ab / max(ab @ ab, 1e-9), 0, 1)
        best = np.minimum(best, np.linalg.norm(cells - (a + t[..., None] * ab), axis=-1))
    return best


def close(width, reach):
    """交叉的地方會被別的筆畫切斷，用兩旁的寬度補起來，運筆才連續。"""
    n = len(width); grown = np.array([width[max(0, i - reach):i + reach + 1].max() for i in range(n)])
    return np.array([grown[max(0, i - reach):i + reach + 1].min() for i in range(n)])


def loops(area):
    padded = np.pad(area, 1); edges = {}
    for y, x in zip(*np.where(padded)):
        if not padded[y - 1, x]: edges.setdefault((x, y), []).append((x + 1, y))
        if not padded[y, x + 1]: edges.setdefault((x + 1, y), []).append((x + 1, y + 1))
        if not padded[y + 1, x]: edges.setdefault((x + 1, y + 1), []).append((x, y + 1))
        if not padded[y, x - 1]: edges.setdefault((x, y + 1), []).append((x, y))
    while edges:
        start = here = next(iter(edges)); loop = [start]
        while True:
            following = edges[here].pop()
            if not edges[here]: del edges[here]
            if following == start: break
            loop.append(following); here = following
        yield np.array(loop, float)


def simplify(points, error=3.2):
    keep = np.zeros(len(points), bool); keep[[0, -1]] = True; stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2: continue
        ab = points[b] - points[a]; length = np.hypot(*ab); v = points[a + 1:b] - points[a]
        away = np.abs(ab[0] * v[:, 1] - ab[1] * v[:, 0]) / length if length else np.hypot(*v.T)
        if away.max() > error: middle = a + 1 + away.argmax(); keep[middle] = True; stack += [(a, middle), (middle, b)]
    return points[keep]


def fill(rings):
    """外圈塗滿，裡面的洞挖掉。"""
    image = Image.new("1", (1040, 1040), 0); pen = ImageDraw.Draw(image)
    for ring in rings:
        turn = np.sum(ring[:, 0] * np.roll(ring[:, 1], -1) - np.roll(ring[:, 0], -1) * ring[:, 1])
        pen.polygon([tuple(p) for p in ring], fill=1 if turn > 0 else 0)
    return np.asarray(image)


def reach(area, seed):
    """從 seed 出發，在 area 裡走得到的地方。隔著空白的碎塊是別筆畫的，不能提早露出來。"""
    found = seed & area
    while True:
        grown = found.copy()
        grown[1:] |= found[:-1]; grown[:-1] |= found[1:]; grown[:, 1:] |= found[:, :-1]; grown[:, :-1] |= found[:, 1:]
        grown &= area
        if (grown == found).all(): return found
        found = grown


def write(char):
    inside, centers = mask(char), [smooth(points) for points in STROKES[char]]
    away = np.stack([distance(line) for line in centers]); owner = away.argmin(0); drawn = np.zeros((1040, 1040), bool); strokes = []
    for k, line in enumerate(centers):
        along = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]; length = along[-1]; n = max(6, int(length / 14))
        at = np.linspace(0, length, n); spots = np.c_[np.interp(at, along, line[:, 0]), np.interp(at, along, line[:, 1])]; heading = np.gradient(spots, axis=0)
        near = np.stack([np.hypot(X - x, Y - y) for x, y in spots]).argmin(0)
        left = heading[near][..., 0] * (Y - spots[near][..., 1]) - heading[near][..., 1] * (X - spots[near][..., 0]) >= 0
        mine = (owner == k) & inside; width = np.zeros((2, n))
        for side in (0, 1):
            for i in range(n):
                cells = mine & (near == i) & (left == bool(side))
                if cells.any(): width[side, i] = away[k][cells].max()
            width[side] = np.maximum(width[side], close(width[side], max(1, int(75 / (length / (n - 1))))))
        band = away[k] <= np.where(left, width[1][near], width[0][near]) + 9
        band &= ~(inside & band & ~reach(band & inside, mine & (away[k] < 2 * GRID)))
        # 格子換回字的座標；左邊多留的空白只在水平方向。
        rings = [np.round(axis[0] + (loop - 1) * GRID - GRID / 2 - [SHIFT, 0]) for loop in (simplify(np.vstack([loop, loop[:1]]))[:-1] for loop in loops(band)) if len(loop) > 3]
        drawn |= fill(rings)
        shape = "".join("M" + " ".join(f"{int(x)} {int(y)}" for x, y in ring) + "Z" for ring in rings)
        p = np.array(STROKES[char][k], float) - [SHIFT, 0]; e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); path = f"M{number(p[0][0])} {number(p[0][1])}"
        for i in range(1, len(e) - 2): path += "C" + " ".join(f"{number(x)} {number(y)}" for x, y in (e[i] + (e[i + 1] - e[i - 1]) / 6, e[i + 1] - (e[i + 2] - e[i]) / 6, e[i + 1]))
        strokes.append({"path": path, "area": shape, "width": int(2 * max(width.max(), away[k][mine].max()) + 14), "length": int(length)})
    # 用輸出的座標真的畫一次，和字形比對，確定每個地方都寫得到。
    image = Image.new("L", (1040, 1040), 0); ImageDraw.Draw(image).text((0, BASE), char, font=drawing, fill=255, anchor="ls"); letter = np.asarray(image) > 200
    missed = (letter & ~drawn).sum() / letter.sum()
    assert missed < 0.002, f"{char} 有 {missed:.1%} 沒寫到"
    return strokes


glyphs, names, letters, left = font.getGlyphSet(), font.getBestCmap(), [], 0
for char in TEXT:
    pen = Outline(glyphs); glyphs[names[ord(char)]].draw(pen); points = np.array([p for _, own in pen.loops for p in own], float)
    letters.append({"x": int(round(left - points[:, 0].min())), "outlines": pen.loops, "strokes": write(char)})
    left += np.ptp(points[:, 0]) + GAP
    top = min(BASE - points[:, 1].max(), 0 if char == TEXT[0] else top) if char != TEXT[0] else BASE - points[:, 1].max()
    bottom = BASE - points[:, 1].min() if char == TEXT[0] else max(bottom, BASE - points[:, 1].min())

# 「思」的最後一筆，心上的那一點：整圈都在右上方的那個外框。
end = np.array(STROKES["思"][-1], float).mean(0) - [SHIFT, 0]
dot = min(letters[-1]["outlines"], key=lambda loop: np.hypot(*(np.array(loop[1]).mean(0) * [1, -1] + [0, BASE] - end)))
letters[-1]["outlines"].remove(dot)
data = {
    "viewBox": f"0 {number(top)} {number(left - GAP)} {number(bottom - top)}",
    "letters": [{"x": letter["x"], "outline": "".join("".join(path) for path, _ in letter["outlines"]), "strokes": letter["strokes"]} for letter in letters],
    "dot": {"x": letters[-1]["x"], "outline": "".join(dot[0]), "center": [int(round(end[0])), int(round(end[1]))]},
}
(Path(__file__).resolve().parent.parent / "app" / "brush.ts").write_text(f"""/** 書法字「有點易思」，由 scripts/build-brush.py 產生，不要手動修改。字形取自 Yuji Boku（SIL OFL 1.1，見 fonts/OFL-YujiBoku.txt）。
 *  outline 是整個字的外框。strokes 照筆順排：沿著 path 用 width 這麼粗的筆畫過去，只露出 area 裡、又在外框裡的部分。
 *  dot 是「思」的最後一筆，心上的那一點，用朱紅。 */
export type BrushStroke = {{ path: string; area: string; width: number; length: number }};
export const brush: {{ viewBox: string; letters: {{ x: number; outline: string; strokes: BrushStroke[] }}[]; dot: {{ x: number; outline: string; center: [number, number] }} }} = {json.dumps(data, ensure_ascii=False)};
""", encoding="utf-8")
print(data["viewBox"], [len(letter["strokes"]) for letter in letters], f"{len(json.dumps(data)) // 1024} KB")
