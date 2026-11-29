"""Fatias do carro no formato do jogo: 10 cortes em profundidade vistos de trás (0 = traseira), 64x32, mais a fatia das rodas.
Cada pixel vira um 'token' (letra) que o jogo troca pela cor da paleta do carro."""
import numpy as np, json, sys
from scipy.ndimage import distance_transform_edt
from PIL import Image
import model as M

import os
# tamanho da fatia e quantidade de fatias: FD_SIZE=96x48x15 (padrão 64x32x10)
W, H, N = (int(v) for v in os.environ.get('FD_SIZE', '64x32x10').split('x'))
OUT = f'out/{W}x{H}'
os.makedirs(OUT, exist_ok=True)
SS = 4                      # superamostragem
HALF = 1.02                 # meia largura coberta (m)
PXM = W / (2 * HALF)        # px por metro na horizontal
VS = 0.74                   # achatamento vertical (estilo do jogo)
PYM = PXM * VS
ZA, ZB = -0.16, 4.50        # faixa de profundidade coberta (asa até o splitter)
DZ = 0.02

# tokens: letra -> (papel, cor-chave no PNG)
TOK = {
    '.': ('vazio', None),
    'S': ('carroceria reflexo', (200, 232, 252)), 'A': ('carroceria clara', (120, 190, 240)), 'B': ('carroceria', (40, 128, 196)),
    'C': ('carroceria escura', (20, 70, 120)), 'O': ('carroceria sombra', (10, 36, 66)), 'L': ('vinco (linha de painel)', (6, 24, 46)),
    'D': ('detalhe claro', (236, 236, 236)), 'E': ('detalhe escuro', (150, 150, 160)),
    'k': ('preto', (16, 16, 24)), 'd': ('cinza escuro', (38, 38, 58)),
    'g': ('vidro escuro', (76, 156, 200)), 'G': ('vidro claro', (134, 212, 244)),
    'w': ('branco (farol)', (240, 240, 240)), 'r': ('cromado', (140, 140, 150)),
    't': ('lanterna', (255, 90, 60)), 'T': ('lanterna acesa', (255, 200, 180)),
}
CH = list(TOK.keys())
LIGHT = np.array([0.0, 0.85, -0.45]); LIGHT /= np.linalg.norm(LIGHT)
VIEW = np.array([0.0, 0.30, -0.95]); VIEW /= np.linalg.norm(VIEW)      # câmera atrás e um pouco acima
HALFV = (LIGHT + VIEW) / np.linalg.norm(LIGHT + VIEW)


def token(mat, n):
    lv = (n * LIGHT).sum(-1)
    t = np.full(mat.shape, '.', '<U1')
    body = (mat == M.BODY)
    sp = (n * HALFV).sum(-1)
    # 5 tons: reflexo (borda que espelha a luz para a câmera), claro, normal, escuro, sombra (voltado para baixo)
    lvb, spb = lv[body], sp[body]
    t[body] = np.where(spb > 0.985, 'S', np.where(lvb > 0.72, 'A', np.where(lvb > 0.30, 'B', np.where(lvb > -0.25, 'C', 'O'))))
    det = mat == M.DETAIL
    t[det] = np.where(sp[det] > 0.97, 'D', np.where(lv[det] > 0.30, 'D', 'E'))
    # pintura: mesmos tons da carroceria, em minúsculas (viram a máscara da livery no fim)
    lvz = mat == M.LIV
    t[lvz] = np.where(sp[lvz] > 0.985, 's', np.where(lv[lvz] > 0.72, 'a', np.where(lv[lvz] > 0.30, 'b', np.where(lv[lvz] > -0.25, 'c', 'o'))))
    t[mat == M.CARBON] = 'k'
    t[mat == M.PANEL] = 'L'
    t[mat == M.MESH] = 'd'
    t[mat == M.TIRE] = 'k'
    t[mat == M.RIM] = 'd'
    gl = mat == M.GLASS
    t[gl] = np.where(sp[gl] > 0.99, 'G', 'g')
    t[mat == M.HEAD] = 'w'
    t[mat == M.CHROME] = 'r'
    t[mat == M.BRAKE] = 't'
    t[mat == M.TAIL] = 't'
    return t


def sample():
    xs = (np.arange(W * SS) + 0.5) / (W * SS) * 2 * HALF - HALF
    ys = (H - (np.arange(H * SS) + 0.5) / SS) / PYM          # linha 0 = topo
    zs = np.arange(ZA, ZB + DZ / 2, DZ)
    X, Y = np.meshgrid(xs, ys)                                # (linhas, colunas)
    F = np.empty((len(zs),) + X.shape, np.float32)
    MT = np.empty(F.shape, np.int8)
    for i, z in enumerate(zs):
        Z = np.full(X.shape, z)
        f, parts = M.field(X, Y, Z)
        F[i] = f
        MT[i] = M.material(X, Y, Z, parts)
    return xs, ys, zs, F, MT


def build(S, body_only=True):
    xs, ys, zs, F, MT = S
    solid = F < 0
    wheel = solid & ((MT == M.TIRE) | (MT == M.RIM))
    bsolid = solid & ~wheel
    # normais (gradiente em z, y, x na grade)
    gz, gy, gx = np.gradient(F, DZ, -1 / PYM / SS, 2 * HALF / W / SS)
    nrm = np.stack([gx, gy, gz], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True) + 1e-9
    # primeira batida vista de trás (só carroceria)
    anyb = bsolid.any(0)
    first = np.where(anyb, bsolid.argmax(0), 10 ** 6)
    edges = np.linspace(0, len(zs), N + 1).round().astype(int)
    out = []
    rr, cc = np.indices(first.shape)
    for s in range(N):
        a, b = edges[s], edges[s + 1]
        band = bsolid[a:b]
        sil = band.any(0)
        tok = np.full(sil.shape, '.', '<U1')
        # 1) superfícies voltadas para trás que aparecem nesta fatia
        vis = sil & (first >= a) & (first < b)
        zi = np.clip(first, 0, len(zs) - 1)
        mt = MT[zi, rr, cc]
        nn = nrm[zi, rr, cc]
        t1 = token(mt, nn)
        tok[vis] = t1[vis]
        # 2) interior coberto: cor da borda mais próxima da silhueta (topo e laterais)
        zb = np.where(sil, band.argmax(0) + a, 0)
        # ponto da borda: primeiro sólido desta fatia; material e normal ali
        mt2 = MT[zb, rr, cc]; nn2 = nrm[zb, rr, cc]
        t2 = token(mt2, nn2)
        # cada coluna herda, de cima para baixo, a cor da superfície do topo (o que aparece entre as fatias)
        top_edge = sil & ~np.vstack([np.zeros((1, sil.shape[1]), bool), sil[:-1]])
        fill = np.full(sil.shape, '.', '<U1')
        cur = np.full(sil.shape[1], '.', '<U1')
        for r in range(sil.shape[0]):
            cur = np.where(top_edge[r], t2[r], cur)
            fill[r] = np.where(sil[r], cur, '.')
        rest = sil & ~vis
        tok[rest] = fill[rest]
        out.append(tok)
    # rodas: pneus vistos de trás (projeção inteira)
    wt = np.full(first.shape, '.', '<U1')
    wh = wheel.any(0)
    wt[wh] = 'k'
    # banda de rodagem: dois sulcos claros em cada pneu
    cols = np.where(wh.any(0))[0]
    if len(cols):
        for grp in np.split(cols, np.where(np.diff(cols) > 1)[0] + 1):
            a, b = grp[0], grp[-1]
            for f in (0.3, 0.7):
                c = int(a + (b - a) * f)
                rows = np.where(wh[:, c])[0]
                wt[rows[SS * 2:-SS * 1], c - SS // 2:c + SS // 2 + 1] = 'd'
    return out, wt


PRIO = {'.': 0}


def down(tok, thin=('D', 'E', 'w', 't', 'r', 'G', 'S', 'L', 's')):
    """Reduz a superamostragem: maioria entre os sólidos se a cobertura passar do limite (menor para detalhes finos)."""
    h, w = tok.shape[0] // SS, tok.shape[1] // SS
    blk = tok.reshape(h, SS, w, SS).transpose(0, 2, 1, 3).reshape(h, w, SS * SS)
    res = np.full((h, w), '.', '<U1')
    for r in range(h):
        for c in range(w):
            v = blk[r, c]
            s = v[v != '.']
            if len(s) == 0:
                continue
            u, k = np.unique(s, return_counts=True)
            cover = len(s) / v.size
            th = [x for x in u if x in thin]
            if th and k[[i for i, x in enumerate(u) if x in thin]].max() >= v.size * 0.25:
                i = max(range(len(u)), key=lambda i: (u[i] in thin, k[i]))
                res[r, c] = u[i]
            elif cover >= 0.45:
                res[r, c] = u[k.argmax()]
    return res


def to_png(tok, scale=1):
    img = np.zeros(tok.shape + (4,), np.uint8)
    for ch, (_, rgb) in TOK.items():
        if rgb:
            img[tok == ch] = rgb + (255,)
    im = Image.fromarray(img, 'RGBA')
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST) if scale > 1 else im


GROUP = {**{c: 'body' for c in 'SABCOLsabco'}, 'D': 'det', 'E': 'det', 'k': 'dark', 'd': 'dark', 'g': 'glass', 'G': 'glass',
         'w': 'light', 'r': 'chrome', 't': 'tail', 'T': 'tail'}


def lines(tok, rear=False):
    """Linhas escuras de 1 px onde a carroceria encosta em outra parte (vidro sempre; na traseira, tudo)."""
    out = tok.copy()
    h, w = tok.shape
    for r in range(h):
        for c in range(w):
            if GROUP.get(tok[r, c]) != 'body':
                continue
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                rr, cc = r + dr, c + dc
                if 0 <= rr < h and 0 <= cc < w:
                    g = GROUP.get(tok[rr, cc])
                    if g in (None, 'body'):
                        continue
                    if (g == 'glass' and dr != 0) or (rear and g in ('tail', 'chrome', 'light', 'det', 'dark')):
                        out[r, c] = 'k'
                        break
    return out


def rear_details(tok):
    """Traseira: lanternas em barras (vermelho / preto / vermelho) e sombra sob o para-choque."""
    out = tok.copy()
    h, w = tok.shape
    rows = [r for r in range(h) if (tok[r] == 't').any()]
    if len(rows) >= 3:
        for r in rows[1:-1:2]:
            out[r][tok[r] == 't'] = 'k'
        out[rows[0]][tok[rows[0]] == 't'] = 'T' if False else 't'
    # difusor em xadrez (como a grade sob o para-choque dos jogos 16-bit)
    for r in range(h):
        for c in range(w):
            if tok[r, c] == 'd' and (r + c) % 2 == 0 and r > 0 and tok[r - 1, c] == 'd':
                out[r, c] = 'k'
    # sombra: primeira linha abaixo da carroceria em cada coluna vira preta
    for c in range(w):
        col = [GROUP.get(x) for x in tok[:, c]]
        for r in range(h - 1, 0, -1):
            if col[r - 1] == 'body' and col[r] in ('dark', None, 'chrome'):
                if col[r] is not None:
                    out[r, c] = 'k'
                break
    return out


DARKER = {'S': 'A', 'A': 'B', 'B': 'C', 'C': 'O', 'O': 'O', 's': 'a', 'a': 'b', 'b': 'c', 'c': 'o', 'o': 'o', 'D': 'E', 'E': 'E', 'G': 'g'}


def edge_dark(tok):
    """Escurecimento de borda (no lugar do contorno): o pixel da beirada lateral e de baixo fica um tom abaixo;
    nos tamanhos maiores, o segundo pixel também. A borda de cima não escurece (é onde a luz bate)."""
    h, w = tok.shape
    filled = tok != '.'
    def edge(m):
        e = np.zeros_like(m)
        e[:, 1:] |= m[:, 1:] & ~m[:, :-1]
        e[:, :-1] |= m[:, :-1] & ~m[:, 1:]
        e[:, 0] |= m[:, 0]; e[:, -1] |= m[:, -1]
        e[:-1] |= m[:-1] & ~m[1:]
        return e
    e1 = edge(filled)
    out = tok.copy()
    for r, c in zip(*np.where(e1)):
        out[r, c] = DARKER.get(tok[r, c], tok[r, c])
    if w >= 80:
        e2 = edge(filled & ~e1) & ~e1
        for r, c in zip(*np.where(e2)):
            out[r, c] = DARKER.get(out[r, c], out[r, c]) if GROUP.get(out[r, c]) == 'body' and out[r, c] in 'SAsa' else out[r, c]
    return out


def with_livery(S_, lid):
    """Mesma amostragem, com a pintura aplicada só onde já é carroceria (sem refazer a forma)."""
    xs, ys, zs, F, MT = S_
    if not lid:
        return S_
    X, Y = np.meshgrid(xs, ys)
    MT2 = MT.copy()
    fn = M.LIVERIES[lid][1]
    for i, z in enumerate(zs):
        Z = np.full(X.shape, z)
        sel = (MT[i] == M.BODY) & fn(np.abs(X), Y, Z)
        MT2[i][sel] = M.LIV
    return xs, ys, zs, F, MT2


def pipeline(S_):
    sl, wt = build(S_)
    slices = [down(t) for t in sl]
    slices = [lines(t, rear=(i == 0)) for i, t in enumerate(slices)]
    slices[0] = rear_details(slices[0])
    slices = [edge_dark(t) for t in slices]
    return slices, down(wt)


if __name__ == '__main__':
    M.LIVERY = None
    S0 = sample()
    slices, wheel = pipeline(S0)
    masks = {}
    only = os.environ.get('FD_LIV')
    for lid in M.LIVERIES:
        if only and lid not in only.split(','):
            continue
        ls, _ = pipeline(with_livery(S0, lid))
        masks[lid] = [[''.join('x' if ch in 'sabco' else '.' for ch in row) for row in s] for s in ls]
    M.LIVERY = None
    # eixos -> fatia das rodas
    edges = np.linspace(ZA, ZB, N + 1)
    wr = int(np.searchsorted(edges, M.ZR) - 1); wf = int(np.searchsorted(edges, M.ZF) - 1)
    data = {'w': W, 'h': H, 'slices': [[''.join(r) for r in s] for s in slices], 'wheels': [''.join(r) for r in wheel], 'wheelR': wr, 'wheelF': wf, 'liveries': masks}
    json.dump(data, open(f'{OUT}/slices.json', 'w'))
    for i, s in enumerate(slices):
        to_png(s).save(f'{OUT}/fatia_{i:02d}.png')
    to_png(wheel).save(f'{OUT}/rodas.png')
    print('wheelR', wr, 'wheelF', wf)
