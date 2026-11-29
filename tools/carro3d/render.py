"""Amostra o campo numa grade e renderiza vistas (ortográficas ou em perspectiva leve) por ray marching na grade."""
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
import model as M

H = 0.012
X0, X1, Y0, Y1, Z0, Z1 = -1.1, 1.1, -0.02, 1.50, -0.30, 4.70


def grid(h=H):
    xs = np.arange(X0, X1 + h / 2, h, dtype=np.float32)
    ys = np.arange(Y0, Y1 + h / 2, h, dtype=np.float32)
    zs = np.arange(Z0, Z1 + h / 2, h, dtype=np.float32)
    F = np.empty((len(xs), len(ys), len(zs)), np.float32)
    MAT = np.empty(F.shape, np.int8)
    Y, Z = np.meshgrid(ys, zs, indexing='ij')
    for i, x in enumerate(xs):
        X = np.full(Y.shape, x, np.float32)
        f, parts = M.field(X, Y, Z)
        F[i] = f
        MAT[i] = M.material(X, Y, Z, parts)
    return xs, ys, zs, F, MAT


def view(G, yaw_deg, pitch_deg, W=640, Hh=360, scale=None, center=(0, 0.6, 2.2), bg=(236, 238, 242), ortho=True):
    xs, ys, zs, F, MAT = G
    h = xs[1] - xs[0]
    yaw, pit = np.radians(yaw_deg), np.radians(pitch_deg)
    # direção da câmera (olhando para o carro): yaw 0 = vista de trás (olhando para +z)
    d = np.array([np.sin(yaw) * np.cos(pit), -np.sin(pit), np.cos(yaw) * np.cos(pit)])
    right = np.cross([0, 1, 0], d); right /= np.linalg.norm(right)
    up = np.cross(d, right)
    scale = scale or 5.2 / W
    u = (np.arange(W) - W / 2) * scale
    v = (Hh / 2 - np.arange(Hh)) * scale
    U, V = np.meshgrid(u, v)
    o = np.array(center)[None, None, :] + U[..., None] * right + V[..., None] * up - d * 6
    t = np.zeros(U.shape, np.float32)
    hit = np.zeros(U.shape, bool)
    pos = o.copy()
    for _ in range(2500):
        p = o + t[..., None] * d
        c = np.stack([(p[..., 0] - X0) / h, (p[..., 1] - Y0) / h, (p[..., 2] - Z0) / h])
        f = map_coordinates(F, c.reshape(3, -1), order=1, mode='constant', cval=0.05).reshape(U.shape)
        newhit = (f < 0.002) & ~hit
        pos[newhit] = p[newhit]
        hit |= newhit
        step = np.where(hit, 0, np.maximum(f * 0.8, h * 0.4))
        t += step
        if (hit | (t > 14)).all():
            break
    c = np.stack([(pos[..., 0] - X0) / h, (pos[..., 1] - Y0) / h, (pos[..., 2] - Z0) / h]).reshape(3, -1)
    n = []
    for a in range(3):
        e = np.zeros((3, 1)); e[a] = 1
        n.append(map_coordinates(F, c + e, order=1, cval=1) - map_coordinates(F, c - e, order=1, cval=1))
    n = np.stack(n, -1).reshape(U.shape + (3,))
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    # material: vizinho mais próximo, empurrando um pouco para dentro
    ci = np.round(c - n.reshape(-1, 3).T * 0.6).astype(int)
    for a, s in enumerate(MAT.shape):
        ci[a] = np.clip(ci[a], 0, s - 1)
    mat = MAT[ci[0], ci[1], ci[2]].reshape(U.shape)
    L = np.array([-0.4, 0.8, -0.45]); L /= np.linalg.norm(L)
    lam = np.clip((n * L).sum(-1), 0, 1)
    rim = np.clip(1 + (n * d).sum(-1), 0, 1) ** 3
    img = np.zeros(U.shape + (3,), np.float32) + np.array(bg)
    base = np.zeros(U.shape + (3,), np.float32)
    for k, rgb in M.MAT_RGB.items():
        base[mat == k] = rgb
    spec = np.clip((n * (L - d) / np.linalg.norm(L - d)).sum(-1), 0, 1) ** 24
    shade = base * (0.48 + 0.62 * lam)[..., None] + 90 * spec[..., None] + 25 * rim[..., None]
    img[hit] = shade[hit]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
