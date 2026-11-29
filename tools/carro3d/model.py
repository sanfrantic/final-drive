"""Bernoullia LM Coupe: forma implícita (campo < 0 = dentro), em metros.
x: lateral (+ direita), y: altura (0 = chão), z: comprimento (0 = traseira, ~4,45 = bico)."""
import numpy as np

# materiais
NONE, BODY, DETAIL, CARBON, GLASS, HEAD, TAIL, TIRE, RIM, MESH, CHROME, BRAKE, PANEL, LIV = range(14)
MAT_NAMES = ['vazio', 'carroceria', 'detalhe', 'carbono', 'vidro', 'farol', 'lanterna', 'pneu', 'roda', 'grade', 'cromado', 'freio', 'vinco', 'pintura']
# pintura (livery) em uso: regiões da carroceria que vão para a cor de detalhes (None = sem pintura)
LIVERY = None
def _sst(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# cada pintura: (nome, regra(ax, y, z) -> máscara). ax = |x| (simétrica), y = altura, z = 0 na traseira até ~4,45 no bico.
# Inspiradas em pinturas de corrida dos anos 90, sem logos nem marcas.
LIVERIES = {
    'listra': ('Listra central', lambda ax, y, z: ax < 0.22),
    'duplas': ('Faixas duplas', lambda ax, y, z: np.abs(ax - 0.17) < 0.06),
    'bicolor': ('Two-tone', lambda ax, y, z: y < 0.58 + 0.03 * np.sin(z * 2.2)),
    'topo': ('Capô e teto', lambda ax, y, z: (y > 0.70) & (ax < 0.58)),
    'lateral': ('Faixa lateral', lambda ax, y, z: (ax > 0.55) & (y > 0.36) & (y < 0.54)),
    'banana': ('Banana', lambda ax, y, z: ((ax > 0.42) & (np.abs(y - (0.30 + 0.85 * np.clip((4.3 - z) / 2.4, 0, 1) ** 1.6)) < 0.13))
               | ((y > 0.98) & (np.abs(z - 1.8) < 0.26))),
    'traseira': ('Traseira', lambda ax, y, z: z < 0.95 + 0.25 * (y - 0.5)),
    'diagonais': ('Diagonais', lambda ax, y, z: (np.mod(z + 1.5 * y, 0.62) < 0.2) & (z < 2.7)),
    'alvo': ('Alvo', lambda ax, y, z: ((np.mod(np.sqrt((z - 2.3) ** 2 + ((y - 0.52) * 1.4) ** 2), 0.22) < 0.11) & (np.sqrt((z - 2.3) ** 2 + ((y - 0.52) * 1.4) ** 2) < 0.56) & (ax > 0.6))
             | ((np.mod(np.sqrt(ax ** 2 + ((y - 0.56) * 1.3) ** 2), 0.2) < 0.1) & (np.sqrt(ax ** 2 + ((y - 0.56) * 1.3) ** 2) < 0.5) & (z < 0.45))
             | ((np.mod(np.sqrt(ax ** 2 + (z - 3.85) ** 2), 0.22) < 0.11) & (np.sqrt(ax ** 2 + (z - 3.85) ** 2) < 0.5) & (y > 0.6))),
    'tigre': ('Tigre', lambda ax, y, z: np.mod(z * 2.6 + 1.4 * y + 0.35 * np.sin(y * 11 + ax * 6) + 0.3 * ax, 1.0) < 0.3),
    'cunha': ('Cunha', lambda ax, y, z: z + 1.3 * (y - 0.45) > 2.7),
}
MAT_RGB = {BODY: (34, 126, 190), DETAIL: (236, 236, 240), CARBON: (34, 36, 42), GLASS: (24, 34, 52), HEAD: (232, 238, 250),
           TAIL: (220, 40, 36), PANEL: (12, 48, 84), LIV: (236, 236, 240), TIRE: (22, 22, 24), RIM: (92, 96, 104), MESH: (16, 16, 20), CHROME: (190, 194, 200), BRAKE: (200, 30, 30)}

L = 4.45           # comprimento da carroceria
ZR, ZF = 1.00, 3.45  # eixos traseiro e dianteiro (entre-eixos 2,45 m)
WR = 0.345         # raio da roda com pneu
WX = 0.80          # centro da roda (lateral)
WW = 0.30          # largura do pneu
ROOF = [(1.00, 0.86), (1.35, 1.00), (1.75, 1.13), (2.10, 1.19), (2.45, 1.19), (2.75, 1.13), (3.20, 0.84), (3.35, 0.76)]


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def lerp(z, pts):
    p = np.array(pts, float)
    return np.interp(z, p[:, 0], p[:, 1])


def sell(u, v, n):
    return (np.abs(u) ** n + np.abs(v) ** n) ** (1 / n)


def bump(z, zc, half):
    t = np.clip(1 - ((z - zc) / half) ** 2, 0, 1)
    return t * t * (3 - 2 * t)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def flat(z, zc, half):
    """Perfil de platô: cheio no meio e caindo rápido nas pontas (bordas vivas)."""
    t = np.clip(1 - ((z - zc) / half) ** 6, 0, 1)
    return t ** 0.5


def body_field(x, y, z):
    ax = np.abs(x)
    # linha de cima no centro: traseira alta e curta, cintura baixa na cabine, capô baixo, bico arredondado
    top = lerp(z, [(0, 0.70), (0.15, 0.84), (0.5, 0.90), (1.15, 0.88), (1.6, 0.80), (3.1, 0.78), (3.5, 0.74), (3.95, 0.68), (4.25, 0.58), (4.45, 0.40)])
    # para-lamas que sobem acima do capô e do deck (picos dos para-lamas)
    outer = sstep(0.30, 0.66, ax)
    top = top + outer * (0.10 * bump(z, ZF, 0.75) + 0.07 * bump(z, ZR, 0.80))
    bot = lerp(z, [(0, 0.34), (0.45, 0.30), (0.66, 0.13), (4.0, 0.12), (4.45, 0.17)])
    bot = bot + (1 - sstep(0.55, 0.62, ax)) * lerp(z, [(0, -0.12), (0.45, -0.10), (0.66, 0.0)])
    # largura: base, mais os alargamentos dos para-lamas (estilo GT)
    hw = lerp(z, [(0, 0.78), (0.3, 0.86), (1.6, 0.86), (2.4, 0.84), (3.2, 0.84), (4.0, 0.80), (4.3, 0.70), (4.45, 0.56)])
    # alargamentos com bordas vivas: platô largo e queda curta (como os para-lamas aparafusados dos GT)
    ybr = sstep(0.08, 0.26, y) * (1 - sstep(0.84, 0.93, y))
    ybf = sstep(0.08, 0.26, y) * (1 - sstep(0.76, 0.85, y))
    hw = hw + ybr * 0.15 * flat(z, ZR, 0.80) + ybf * 0.12 * flat(z, ZF, 0.74)
    cy, b = (top + bot) / 2, (top - bot) / 2
    vv = (y - cy) / b
    # ombro mais marcado (vinco da cintura) e laterais retas embaixo
    n = np.where(vv > 0, 4.2, 5.5)
    g = ((np.abs(x / hw) ** n + np.abs(vv) ** n) ** (1 / n) - 1) * np.minimum(hw, b)
    g = smax(g, -z, 0.05)
    g = smax(g, z - L, 0.07)
    return g


def cabin_field(x, y, z):
    roof = lerp(z, ROOF)
    # meia largura: base 0,74, teto 0,52 (tumblehome)
    t = np.clip((y - 0.78) / np.maximum(roof - 0.78, 0.05), 0, 1)
    wb = lerp(z, [(1.0, 0.60), (1.6, 0.74), (2.8, 0.76), (3.35, 0.72)])
    wt = lerp(z, [(1.0, 0.36), (1.6, 0.50), (2.6, 0.54), (3.35, 0.58)])
    hw = wb + (wt - wb) * t ** 1.4
    g = smax(np.abs(x) - hw, y - roof, 0.035)
    g = smax(g, 1.0 - z, 0.05)
    g = smax(g, z - 3.35, 0.05)
    g = smax(g, 0.6 - y, 0.01)
    return g


def wheel_cut(x, y, z):
    # arco da roda: cilindro em torno do eixo
    out = 1e9
    for zc in (ZR, ZF):
        r = np.sqrt((y - WR) ** 2 + (z - zc) ** 2) - (WR + 0.05)
        lat = 0.56 - np.abs(x)
        out = np.minimum(out, smax(r, lat, 0.02))
    return out


def wheels(x, y, z):
    tire = 1e9
    rim = 1e9
    for zc in (ZR, ZF):
        r = np.sqrt((y - WR) ** 2 + (z - zc) ** 2)
        lat = np.abs(np.abs(x) - WX) - WW / 2
        t = smax(r - WR, lat, 0.03)
        tire = np.minimum(tire, t)
        rm = smax(r - 0.24, np.abs(np.abs(x) - (WX + 0.01)) - WW / 2 + 0.005, 0.01)
        rim = np.minimum(rim, rm)
    return tire, rim


def box(x, y, z, cx, cy, cz, hx, hy, hz, r=0.0):
    q = np.stack([np.abs(x - cx) - hx, np.abs(y - cy) - hy, np.abs(z - cz) - hz])
    out = np.linalg.norm(np.maximum(q, 0), axis=0) + np.minimum(q.max(axis=0), 0)
    return out - r


def aero(x, y, z):
    ax = np.abs(x)
    # splitter dianteiro, saias laterais, difusor
    split = box(ax, y, z, 0, 0.10, 4.30, 0.80, 0.018, 0.18, 0.01)
    skirt = box(ax, y, z, 0.84, 0.15, 2.22, 0.06, 0.045, 0.72, 0.02)
    diff = box(ax, y, z, 0, 0.19, 0.12, 0.56, 0.07, 0.22, 0.01)
    carbon = np.minimum(split, skirt)
    # asa traseira (pescoço de cisne)
    wing = box(ax, y, z, 0, 1.30, 0.02, 0.92, 0.022, 0.19, 0.012)
    plate = box(ax, y, z, 0.93, 1.25, 0.02, 0.012, 0.11, 0.24, 0.005)
    # suportes: lâminas finas que sobem do deck e se curvam por cima da asa
    sup = box(ax, y, z, 0.36, 1.10, 0.20, 0.012, 0.22, 0.05, 0.004)
    hook = box(ax, y, z, 0.36, 1.345, 0.10, 0.012, 0.02, 0.12, 0.004)
    stays = np.minimum(sup, hook)
    # espelhos
    mirror = smin(box(ax, y, z, 0.86, 0.96, 2.98, 0.07, 0.045, 0.055, 0.02), box(ax, y, z, 0.76, 0.92, 2.98, 0.08, 0.012, 0.02, 0.005), 0.02)
    return carbon, diff, wing, plate, stays, mirror


def field(x, y, z):
    """Campo total e campos das partes (para os materiais)."""
    bd = body_field(x, y, z)
    cab = cabin_field(x, y, z)
    shell = smin(bd, cab, 0.045)
    # lábio da tampa traseira (ducktail): aba fina e viva na borda de trás do deck
    lip = box(np.abs(x), y, z, 0, 0.895, 0.30, 0.66, 0.022, 0.16, 0.006)
    shell = smin(shell, lip, 0.03)
    shell = smax(shell, -wheel_cut(x, y, z), 0.012)
    # entradas de ar: frente (rebaixos) e laterais atrás das portas
    tire, rim = wheels(x, y, z)
    carbon, diff, wing, plate, stays, mirror = aero(x, y, z)
    parts = dict(shell=shell, tire=tire, rim=rim, carbon=carbon, diff=diff, wing=wing, plate=plate, stays=stays, mirror=mirror, cab=cab, bd=bd)
    total = shell
    for k in ('tire', 'rim', 'carbon', 'diff', 'wing', 'plate', 'stays', 'mirror'):
        total = np.minimum(total, parts[k])
    return total, parts


def material(x, y, z, parts):
    """Material de cada ponto da superfície."""
    ax = np.abs(x)
    keys = ['shell', 'tire', 'rim', 'carbon', 'wing', 'plate', 'stays', 'mirror', 'diff']
    st = np.stack([parts[k] for k in keys])
    idx = st.argmin(axis=0)
    m = np.full(x.shape, BODY, np.int32)
    m[idx == 1] = TIRE
    m[idx == 2] = RIM
    m[idx == 3] = CARBON
    m[idx == 4] = DETAIL
    m[idx == 5] = DETAIL
    m[idx == 6] = CARBON
    m[idx == 7] = BODY
    m[idx == 8] = MESH
    sh = idx == 0
    cab = parts['cab']
    oncab = sh & (cab < parts['bd'] + 0.01) & (y > 0.84)
    roof = lerp(z, ROOF)
    # vidros: laterais (janela com coluna B), para-brisa e vigia
    side = oncab & (y < roof - 0.07) & (y > 0.88) & (z > 1.50) & (z < 3.05) & (ax > 0.45)
    wind = oncab & (z > 2.62) & (z < 3.28) & (ax < 0.64)
    rear = oncab & (z > 1.10) & (z < 1.85) & (ax < 0.40) & (y > 0.92)
    m[side | wind | rear] = GLASS
    # caixa de roda escura
    well = sh & (np.abs(wheel_cut(x, y, z)) < 0.035)
    m[well] = CARBON
    # faixas na cor de detalhe sobre o teto e o capô (estilo corrida, fora do centro)
    # vincos (linhas de painel): porta, tampa do motor traseira e capô
    W_ = 0.014
    door = sh & (ax > 0.70) & (y > 0.24) & (y < 0.84) & ((np.abs(z - 1.74) < W_) | (np.abs(z - 2.92) < W_))
    door |= sh & (ax > 0.70) & (z > 1.74) & (z < 2.92) & (np.abs(y - 0.24) < W_)
    deck = sh & (y > 0.80) & (z > 0.30) & (z < 1.02) & ((np.abs(z - 1.00) < W_) & (ax < 0.56) | (np.abs(ax - 0.56) < W_))
    hood = sh & (y > 0.62) & (z > 3.52) & (z < 4.20) & ((np.abs(z - 3.54) < W_) & (ax < 0.55) | (np.abs(ax - 0.55) < W_))
    m[(door | deck | hood) & (m == BODY)] = PANEL
    if LIVERY:
        m[(m == BODY) & LIVERIES[LIVERY][1](ax, y, z)] = LIV
    # faróis ovais inclinados na frente dos para-lamas
    hx = (ax - 0.58) / 0.16
    hy = (y - 0.60 - (ax - 0.58) * 0.15) / 0.045
    head = sh & (z > 3.95) & (hx ** 2 + hy ** 2 < 1)
    m[head] = HEAD
    # lanternas: ovais horizontais finas na traseira
    tx = (ax - 0.56) / 0.25
    ty = (y - 0.60) / 0.058
    tail = sh & (z < 0.30) & (tx ** 2 + ty ** 2 < 1)
    m[tail] = TAIL
    # grade e entradas de ar dianteiras
    intake = sh & (z > 4.15) & (y < 0.44) & (y > 0.14) & (ax < 0.78) & ~(np.abs(ax - 0.27) < 0.04)
    m[intake] = MESH
    # traseira: painel inferior escuro (difusor/escapamentos)
    rpanel = sh & (z < 0.45) & (y < 0.40) & (ax < 0.72) & (y < 0.40 + 0.0 * z)
    m[rpanel] = MESH
    ex = sh & (z < 0.45) & (((ax - 0.22) ** 2 + (y - 0.30) ** 2) < 0.055 ** 2)
    m[ex] = CHROME
    # entrada lateral atrás da porta (estilo motor central)
    side_in = sh & (z > 1.42) & (z < 1.72) & (y > 0.42) & (y < 0.70) & (ax > 0.78)
    m[side_in] = MESH
    # retrovisor: vidro escuro na face traseira
    return m
