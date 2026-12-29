"""将原版 OFL 像素字体转成只含工程用字的 TTF，供微信本地字体接口加载。"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
import sys
project=Path(__file__).resolve().parent/'project'
text=''.join(p.read_text() for p in sorted(project.glob('*.js')))
text+=''.join(chr(c) for c in range(32,127))
text+='零一二三四五六七八九十百千萬亿万年月日 ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ①②③④⑤⑥⑦⑧⑨⑩←→↑↓×＋−～☆★○●◆◇▲▼▶◀'
font=TTFont(sys.argv[1],recalcTimestamp=False)
font.flavor=None
cfg=subset.Options()
cfg.name_IDs=['*']
cfg.name_languages=['*']
cut=subset.Subsetter(options=cfg)
cut.populate(text=text)
cut.subset(font)
for item in font['name'].names:
    if item.nameID in [1,3,4,6,16]:
        item.string=('ExpeditionPixel' if item.nameID!=6 else 'ExpeditionPixel-Regular').encode(item.getEncoding())
font.save(project/'world'/'expedition.ttf')
