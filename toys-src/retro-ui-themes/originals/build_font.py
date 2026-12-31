import sys, base64
sys.path.insert(0,'.')
from glyphs import G
from PIL import Image
def bitmap(ch, bold=False):
    top, rows = G[ch]
    w = max(len(r) for r in rows)
    grid = [[0]*w for _ in range(11)]
    for i,r in enumerate(rows):
        for x,c in enumerate(r):
            if c=='#': grid[top+i][x]=1
    if bold:
        grid = [[1 if (row[x] if x<w else 0) or (x>0 and row[x-1]) else 0 for x in range(w+1)] for row in grid]
        w += 1
    return w, grid
def specimen(path, lines, scale=3, bold=False):
    W = 1000; H = (len(lines)*14+4)
    im = Image.new('L', (W, H), 255)
    y = 2
    for line in lines:
        x = 4
        for ch in line:
            if ch not in G: ch='?'
            w, grid = bitmap(ch, bold)
            for r in range(11):
                for c in range(w):
                    if grid[r][c]: im.putpixel((x+c, y+r), 0)
            x += w + 1
        y += 14
    im = im.resize((W*scale, H*scale), Image.NEAREST)
    im.save(path)
if __name__ == '__main__':
    lines = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789 !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~',
             '…—–‘’“”•→←×✓⌘©°£€é ▲▼◀▶', 'The quick brown fox jumps over the lazy dog.', 'File Edit View Special   Cancel  OK  Untitled']
    specimen('spec_r.png', lines, 2)
    specimen('spec_b.png', lines, 2, True)

def build_ttf(path, bold=False):
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    U = 100
    chars = list(G.keys())
    names = ['.notdef'] + ['g%04x' % ord(c) for c in chars]
    fb = FontBuilder(1200, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({ord(c): 'g%04x' % ord(c) for c in chars})
    glyphs = {}; metrics = {}
    pen = TTGlyphPen(None); glyphs['.notdef'] = pen.glyph(); metrics['.notdef'] = (600, 0)
    for c in chars:
        w, grid = bitmap(c, bold)
        pen = TTGlyphPen(None)
        for r in range(11):
            x = 0
            while x < w:
                if grid[r][x]:
                    x0 = x
                    while x < w and grid[r][x]: x += 1
                    y0 = (8 - r) * U; y1 = y0 + U
                    pen.moveTo((x0*U, y0)); pen.lineTo((x0*U, y1)); pen.lineTo((x*U, y1)); pen.lineTo((x*U, y0)); pen.closePath()
                else: x += 1
        glyphs['g%04x' % ord(c)] = pen.glyph()
        metrics['g%04x' % ord(c)] = ((w + 1) * U, 0)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=1000, descent=-200, lineGap=0)
    fam = 'Onebit Sans'
    style = 'Bold' if bold else 'Regular'
    fb.setupNameTable({'familyName': fam, 'styleName': style, 'uniqueFontIdentifier': fam+' '+style, 'fullName': fam+' '+style, 'psName': 'OnebitSans-'+style, 'version': 'Version 1.0', 'copyright': 'Original bitmap design, free to use'})
    fb.setupOS2(sTypoAscender=1000, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=1000, usWinDescent=200, usWeightClass=700 if bold else 400, fsSelection=(0x20 if bold else 0x40) | 0x80, sxHeight=600, sCapHeight=900)
    fb.setupPost()
    fb.setupHead(unitsPerEm=1200, macStyle=1 if bold else 0)
    fb.save(path)
    return base64.b64encode(open(path,'rb').read()).decode()

if __name__ == '__main__':
    r = build_ttf('OnebitSans-Regular.ttf'); b = build_ttf('OnebitSans-Bold.ttf', True)
    open('font_r.b64','w').write(r); open('font_b.b64','w').write(b)
    print(len(r), len(b))
