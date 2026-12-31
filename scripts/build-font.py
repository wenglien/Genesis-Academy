"""把思源宋體縮成網站用得到的字，輸出 app/fonts/*.woff2 與 app/fonts.css。

新增課文後，npm test 會檢查有沒有缺字；缺字時重跑這支腳本：
  pip install fonttools brotli
  curl -L -o /tmp/NotoSerifTC.ttf 'https://raw.githubusercontent.com/google/fonts/main/ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf'
  python3 scripts/build-font.py /tmp/NotoSerifTC.ttf
"""
import re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

root = Path(__file__).resolve().parent.parent / "app"
# traditional.ts 是伺服器用的簡繁對照表，不會顯示出來，收進去字型會大一倍。
sources = {path.name: path.read_text(encoding="utf-8") for path in sorted([*root.glob("*.ts"), *root.glob("*.tsx")]) if path.name != "traditional.ts"}
everything = "".join(sources.values())
# 隱私權政策與服務條款只有標題用宋體，內文不必放進字型。
everything += "".join(match for path in sorted(root.glob("*/page.tsx")) for match in re.findall(r'<h[12]>[^<]+|title="[^"]+"', path.read_text(encoding="utf-8")))
font = instancer.instantiateVariableFont(TTFont(sys.argv[1]), {"wght": 500})
cmap = font.getBestCmap()

# 標題用字放第一份，每一頁都會用到；其餘放第二份，瀏覽器遇到才下載。
titles = "".join(re.findall(r'(?:title|name|theme|topic|stage): "([^"]+)"', everything)) + "".join(re.findall(r"<h[123][^>]*>([^<{]+)", everything))
basic = {chr(code) for code in range(0x21, 0x7F)} | set("，。、；：？！「」『』（）《》〈〉·．…—－／％～↗→×")
wanted = {char for char in everything if ord(char) in cmap and (ord(char) > 0x2E7F or char in basic)} | {char for char in basic if ord(char) in cmap}
first = {char for char in wanted if char in titles or char in basic}

def ranges(chars):
    codes = sorted(map(ord, chars)); parts = []; start = last = codes[0]
    for code in codes[1:] + [None]:
        if code == last + 1 if code else False:
            last = code; continue
        parts.append(f"U+{start:X}" if start == last else f"U+{start:X}-{last:X}")
        start = last = code
    return ", ".join(parts)

css = ["/* 由 scripts/build-font.py 產生，不要手動修改。思源宋體（Noto Serif TC），SIL OFL 1.1，授權見 fonts/OFL.txt。 */"]
for name, chars in (("titles", first), ("text", wanted - first)):
    options = subset.Options(flavor="woff2", layout_features=["kern", "locl", "ccmp"], notdef_outline=True)
    piece = TTFont(sys.argv[1]); piece = instancer.instantiateVariableFont(piece, {"wght": 500})
    subsetter = subset.Subsetter(options); subsetter.populate(unicodes=map(ord, chars)); subsetter.subset(piece)
    piece.flavor = "woff2"
    target = root / "fonts" / f"taiyi-serif-{name}.woff2"; target.parent.mkdir(exist_ok=True); piece.save(target)
    css.append(f'@font-face {{ font-family: "Taiyi Serif"; font-weight: 400 700; font-display: swap; src: url("./fonts/{target.name}") format("woff2"); unicode-range: {ranges(chars)}; }}')
    print(name, len(chars), "字", target.stat().st_size // 1024, "KB")
(root / "fonts.css").write_text("\n".join(css) + "\n", encoding="utf-8")
