// Placas, pórticos, postes, cones e blocos no estilo do guia: volume por tons (luz de cima à esquerda), sem contorno
// preto, bordas um tom acima/abaixo, estrutura metálica sombreada e sombra em xadrez no chão.
// Resolução dobrada em relação aos antigos (a largura no mundo continua a mesma em T): a arte gráfica das placas
// continua desenhada na grade antiga (ampliada 2×), e a estrutura usa a grade fina.
import { P, mixHex } from "./palette";
import { R, mk } from "./sprites";
import { text, textW } from "./font";
import { groundShadow } from "./props";

type G = CanvasRenderingContext2D;
const hi = (c: string, k = 0.4) => mixHex(c, '#ffffff', k);
const lo = (c: string, k = 0.4) => mixHex(c, P.black, k);
const dot = (g: G, c: string, x: number, y: number) => R(g, c, x, y, 1, 1);

/** Perfil metálico vertical: aresta iluminada à esquerda, corpo e lado na sombra à direita. */
export function metalPost(g: G, x: number, y0: number, y1: number, w: number, base = P.rock) {
  const h = y1 - y0;
  R(g, hi(base, 0.35), x, y0, 1, h);
  R(g, base, x + 1, y0, w - 2, h);
  R(g, lo(base, 0.35), x + w - 1, y0, 1, h);
  if (w >= 5) R(g, lo(base, 0.18), x + w - 2, y0, 1, h);
}
/** Moldura com volume: topo e esquerda claros, base e direita escuros; sombra em xadrez da moldura sobre a face. */
export function bevel(g: G, x: number, y: number, w: number, h: number, frame: string, t: number) {
  R(g, hi(frame), x, y, w, 1);
  R(g, hi(frame, 0.25), x, y, 1, h);
  R(g, lo(frame), x, y + h - 1, w, 1);
  R(g, lo(frame, 0.3), x + w - 1, y, 1, h);
  for (let i = x + t; i < x + w - t; i++) if ((i & 1) === 0) dot(g, P.black, i, y + t);
  for (let j = y + t + 1; j < y + h - t; j++) if ((j & 1) === 1) dot(g, P.black, x + t, j);
}

// ---------- outdoors ----------
/** Outdoor 112×80 (mesma largura no mundo do antigo 56×40). 'art' desenha a face na grade antiga (56×26). */
export function billboard(frame: string, t: number, art: (g: G) => void) {
  return mk(112, 80, g => {
    groundShadow(g, 56, 78, 48, 2);
    R(g, lo(P.rock, 0.3), 26, 64, 60, 2); // travessa entre as colunas (atrás)
    R(g, lo(P.rock, 0.5), 26, 66, 60, 1);
    metalPost(g, 20, 50, 78, 7);
    metalPost(g, 85, 50, 78, 7);
    for (let k = 0; k < 4; k++) { dot(g, P.black, 21 + (k & 1) * 2, 52 + k); dot(g, P.black, 86 + (k & 1) * 2, 52 + k); } // sombra da placa nas colunas
    R(g, P.rockD, 18, 77, 11, 2);
    R(g, P.rockD, 83, 77, 11, 2);
    g.save();
    g.scale(2, 2);
    art(g);
    g.restore();
    bevel(g, 0, 0, 112, 52, frame, t);
    // passarela de manutenção sob a placa
    R(g, P.rockD, 8, 52, 96, 2);
    R(g, P.rock, 8, 52, 96, 1);
    for (let x = 10; x < 104; x += 6) R(g, P.rockD, x, 54, 1, 3);
    R(g, P.rockD, 8, 56, 96, 1);
  });
}

// ---------- placas de curva ----------
/** Placa de seta (dir 1 = direita): vermelha com seta branca grossa, poste sombreado. 32×48. */
export function chevron(dir: number) {
  return mk(32, 48, g => {
    groundShadow(g, 16, 46, 7, 1);
    metalPost(g, 14, 29, 47, 4);
    R(g, P.rumR, 0, 0, 32, 30);
    // seta: lado iluminado branco, borda da sombra cinza
    for (let r = 0; r < 22; r++) {
      const o = r < 11 ? r : 21 - r,
        x = dir > 0 ? 8 + o : 20 - o;
      R(g, P.white, x, 4 + r, 4, 1);
      dot(g, P.rockL, dir > 0 ? x + 4 : x + 4, 4 + r);
    }
    R(g, lo(P.rumR, 0.25), 1, 24, 30, 5); // metade de baixo da placa um tom abaixo (dobra da chapa)
    for (let x = 1; x < 31; x += 2) dot(g, lo(P.rumR, 0.25), x, 23);
    bevel(g, 0, 0, 32, 30, P.rumR, 1);
  });
}
/** Placa de frenagem (150, 100, 50 m antes da curva): chapa branca com número preto num poste. 30×50. */
export function brakeBoard(n: number) {
  return mk(30, 50, g => {
    groundShadow(g, 15, 48, 6, 1);
    metalPost(g, 13, 20, 49, 4);
    R(g, P.white, 0, 0, 30, 20);
    R(g, P.rockL, 0, 14, 30, 6);
    for (let x = 0; x < 30; x += 2) dot(g, P.rockL, x, 13);
    const s = String(n);
    text(g, s, 15 - Math.ceil(textW(s) / 2), 7, P.black, 1, null);
    bevel(g, 0, 0, 30, 20, P.rockL, 1);
    R(g, P.rumR, 1, 1, 28, 2); // faixa vermelha no topo
    R(g, lo(P.rumR, 0.2), 1, 2, 28, 1);
  });
}
/** Placa amarela com texto (pista de teste). */
export function textSign(label: string) {
  const w = Math.max(80, textW(label, 2) + 24);
  return mk(w, 68, g => {
    groundShadow(g, w / 2, 66, w / 2 - 6, 1.5);
    metalPost(g, 12, 40, 67, 6);
    metalPost(g, w - 18, 40, 67, 6);
    R(g, P.yel, 0, 0, w, 44);
    R(g, lo(P.yel, 0.15), 1, 30, w - 2, 13);
    text(g, label, Math.floor((w - textW(label, 2)) / 2), 14, P.black, 2, null);
    bevel(g, 0, 0, w, 44, P.yel, 1);
  });
}

// ---------- pórticos ----------
/** Pórtico 320×120 (mesma largura no mundo do antigo 160×60): colunas sombreadas ou de treliça, faixa ampliada 2×. */
export function gantry(label: string, bg: string, fg: string, trim: string, style: string, art?: (g: G) => void) {
  return mk(320, 120, g => {
    groundShadow(g, 9, 118, 12, 2);
    groundShadow(g, 311, 118, 12, 2);
    for (const x0 of [0, 304]) {
      if (style === 'trelica') {
        // torre de treliça: dois banzos, diagonais em zigue-zague e travessas
        metalPost(g, x0, 0, 116, 4);
        metalPost(g, x0 + 12, 0, 116, 4);
        for (let y = 2; y < 114; y += 12) {
          R(g, P.rock, x0 + 4, y, 8, 1);
          for (let k = 0; k < 12; k++) dot(g, k < 6 ? P.rockL : P.rock, x0 + 4 + Math.round(k * 8 / 12), y + k);
        }
      } else {
        metalPost(g, x0 + 1, 0, 114, 14);
        for (let y = 10; y < 112; y += 16) R(g, lo(P.rock, 0.25), x0 + 2, y, 12, 1); // juntas das chapas
      }
      // base de concreto
      R(g, P.rockL, x0 - 2, 112, 20, 1);
      R(g, P.rock, x0 - 2, 113, 20, 6);
      R(g, P.rockD, x0 + 14, 113, 4, 6);
      // sombra da faixa sobre as colunas
      for (let y = 52; y < 58; y++) for (let x = x0; x < x0 + 16; x++) if ((x + y) % 2 === 0) dot(g, P.black, x, y);
    }
    g.save();
    g.scale(2, 2);
    R(g, P.black, 0, 4, 160, 22);
    if (style === 'xadrez') for (let k = 0; k < 40; k++) {
      R(g, k % 2 ? P.white : P.black, k * 4, 4, 4, 2);
      R(g, k % 2 ? P.black : P.white, k * 4, 24, 4, 2);
    }
    if (style === 'luzes') for (let k = 0; k < 20; k++) {
      R(g, k % 2 ? P.gold : P.tailL, 4 + k * 8, 5, 3, 2);
      R(g, k % 2 ? P.tailL : P.gold, 4 + k * 8, 23, 3, 2);
    }
    if (style === 'trelica') {
      R(g, trim, 0, 4, 160, 3);
      R(g, trim, 0, 23, 160, 3);
    }
    R(g, bg, 8, 7, 144, 16);
    g.restore();
    // volume da faixa: face de baixo um tom abaixo, aresta de cima pegando luz, sombra da moldura sobre o painel
    R(g, lo(bg, 0.22), 16, 38, 288, 8);
    for (let x = 16; x < 304; x += 2) dot(g, lo(bg, 0.22), x + 1, 37);
    if (label) { g.save(); g.scale(2, 2); text(g, label, 80 - Math.floor(textW(label) / 2), 11, fg, 1, trim); g.restore(); }
    if (art) { g.save(); g.scale(2, 2); art(g); g.restore(); }
    for (let x = 16; x < 304; x += 2) dot(g, P.black, x, 14);
    for (let y = 15; y < 46; y += 2) dot(g, P.black, 16, y);
    R(g, hi(P.black, 0.35), 0, 8, 320, 1);
    R(g, lo(P.rock, 0.5), 0, 52, 320, 1);
  });
}

// ---------- postes, cones e blocos ----------
/** Poste de luz 48×160 (side -1: na esquerda, braço para a direita). */
export function lamp(side: number) {
  return mk(48, 160, g => {
    const px = side < 0 ? 6 : 38,
      dir = side < 0 ? 1 : -1;
    groundShadow(g, px + 2, 157, 7, 1.5);
    // coluna afinando para cima
    for (let y = 14; y < 152; y++) {
      const w = y > 110 ? 5 : y > 60 ? 4 : 3,
        x = px + 2 - Math.floor(w / 2);
      R(g, hi(P.rock, 0.3), x, y, 1, 1);
      R(g, P.rock, x + 1, y, w - 2, 1);
      R(g, P.rockD, x + w - 1, y, 1, 1);
    }
    // base
    R(g, P.rockL, px - 2, 150, 9, 1);
    R(g, P.rock, px - 2, 151, 9, 6);
    R(g, P.rockD, px + 5, 151, 2, 6);
    // braço curvo
    for (let i = 0; i <= 22; i++) {
      const x = px + 2 + dir * i,
        y = 14 - Math.round(4 * Math.sin(Math.min(1, i / 14) * Math.PI / 2));
      R(g, P.rockL, x, y, 1, 1);
      R(g, P.rockD, x, y + 1, 1, 1);
    }
    // luminária
    const hx = side < 0 ? 22 : 12;
    R(g, P.rockL, hx, 8, 14, 1);
    R(g, P.rock, hx, 9, 14, 2);
    R(g, P.rockD, hx + 1, 11, 12, 1);
    R(g, P.lamp, hx + 2, 12, 10, 2);
    R(g, hi(P.lamp, 0.5), hx + 4, 12, 4, 1);
  });
}
/** Cone 20×24: volume por tons, faixa refletiva branca, base escura. */
export function cone() {
  return mk(20, 24, g => {
    groundShadow(g, 10, 22, 10, 1.5);
    R(g, hi(P.dark, 0.2), 0, 20, 20, 1);
    R(g, P.dark, 0, 21, 20, 2);
    const O = [hi(P.orange, 0.3), P.orange, lo(P.orange, 0.3)],
      W = [P.white, P.rockL, P.rock];
    for (let r = 0; r < 20; r++) {
      const hw = 1 + r * 0.42,
        tones = r >= 8 && r <= 12 ? W : O;
      for (let x = Math.floor(10 - hw); x < Math.ceil(10 + hw); x++) {
        const u = (x + 0.5 - 10) / hw;
        const c = u < -0.35 || u < -0.25 && (x + r) % 2 ? tones[0] : u < 0.4 || u < 0.5 && (x + r) % 2 ? tones[1] : tones[2];
        dot(g, c, x, r);
      }
    }
  });
}
/** Bloco de concreto (barreira new jersey) 40×24. */
export function jersey() {
  return mk(40, 24, g => {
    R(g, P.rockL, 6, 2, 28, 2);   // topo
    R(g, P.rock, 6, 4, 28, 8);    // face vertical
    R(g, P.rockL, 4, 12, 32, 1);
    R(g, lo(P.rock, 0.12), 2, 13, 36, 5); // base inclinada
    R(g, P.rockD, 0, 18, 40, 4);
    for (let x = 6; x < 34; x += 2) dot(g, P.rockD, x, 11);
    R(g, P.rockD, 33, 2, 1, 10);
    R(g, P.orange, 16, 6, 8, 3);  // refletor
    R(g, hi(P.orange, 0.4), 16, 6, 8, 1);
    for (let x = 0; x < 40; x += 2) dot(g, P.black, x, 22);
  });
}

// ---------- área de escape ----------
/** Pilha de pneus 48×40 (1,2 m × 1 m): dois montes de 4 pneus, bandas pintadas (branco ou vermelho e branco). */
export function tireStack(red: boolean) {
  return mk(48, 40, g => {
    groundShadow(g, 24, 38, 24, 2);
    const rub = [hi(P.dark, 0.25), P.dark, lo(P.dark, 0.5)];
    for (let col = 0; col < 2; col++) for (let row = 0; row < 4; row++) {
      const x0 = col * 24, y0 = 2 + row * 9, paint = red ? (row + col) % 2 ? P.rumR : P.white : P.white;
      // pneu visto de lado: banda de rodagem arredondada nas pontas
      for (let y = 0; y < 9; y++) {
        const ins = y === 0 || y === 8 ? 2 : y === 1 || y === 7 ? 1 : 0,
          tone = y < 2 ? rub[0] : y > 6 ? rub[2] : rub[1];
        R(g, tone, x0 + ins, y0 + y, 24 - 2 * ins, 1);
        dot(g, rub[2], x0 + 23 - ins, y0 + y);
        dot(g, y < 5 ? rub[0] : rub[1], x0 + ins, y0 + y);
      }
      // faixa pintada no meio do pneu
      R(g, paint, x0 + 1, y0 + 3, 22, 3);
      R(g, hi(paint, 0.3), x0 + 1, y0 + 3, 22, 1);
      R(g, lo(paint, 0.3), x0 + 21, y0 + 3, 2, 3);
      for (let x = x0 + 2; x < x0 + 22; x += 2) dot(g, lo(P.dark, 0.6), x, y0 + 8);
    }
  });
}

// ---------- largada ----------
/** Passarela de pedestres 384×192 sobre a pista (3600 de largura no mundo): torres de escada nas pontas, vão envidraçado. */
export function footbridge() {
  return mk(384, 192, g => {
    groundShadow(g, 22, 190, 26, 2);
    groundShadow(g, 362, 190, 26, 2);
    const conc = P.rockL, concM = P.rock, concD = P.rockD;
    // torres das escadas
    for (const x0 of [0, 340]) {
      R(g, conc, x0, 36, 44, 156);
      R(g, concM, x0 + 34, 36, 10, 156);           // lado na sombra
      R(g, hi(conc, 0.4), x0, 36, 44, 2);           // topo
      R(g, lo(conc, 0.3), x0, 38, 44, 1);
      // janela alta da escada, com degraus em diagonal atrás do vidro
      R(g, P.glassD, x0 + 6, 46, 24, 128);
      R(g, P.glass, x0 + 6, 46, 24, 3);
      for (let k = 0; k < 8; k++) for (let i = 0; i < 16; i++) dot(g, lo(P.glassD, 0.35), x0 + 7 + i + (k % 2 ? 0 : 0), 52 + k * 16 + (k % 2 ? 15 - i : i));
      for (let y = 62; y < 174; y += 16) R(g, conc, x0 + 6, y, 24, 2); // lajes dos patamares
      for (let y = 47; y < 174; y += 2) dot(g, P.black, x0 + 6, y); // sombra do caixilho
      // porta embaixo
      R(g, P.dark, x0 + 10, 176, 16, 16);
      R(g, P.glassD, x0 + 12, 178, 12, 12);
      R(g, concD, x0, 190, 44, 2);
    }
    // vão: viga de concreto, guarda-corpo envidraçado com montantes e cobertura
    const by0 = 64, by1 = 76;
    R(g, conc, 44, by0, 296, by1 - by0);           // viga
    R(g, hi(conc, 0.35), 44, by0, 296, 1);
    R(g, lo(conc, 0.35), 44, by1 - 2, 296, 2);
    for (let x = 44; x < 340; x += 2) dot(g, P.black, x, by1);  // sombra sob a viga
    // faixa com setas na viga
    R(g, P.bluD, 60, by0 + 3, 264, 6);
    for (let x = 64; x < 320; x += 12) for (let r = 0; r < 6; r++) dot(g, P.white, x + (r < 3 ? r : 5 - r), by0 + 3 + r);
    // vidro
    R(g, P.glassD, 44, 46, 296, 18);
    R(g, P.glass, 44, 46, 296, 4);
    for (let x = 44; x < 340; x += 2) dot(g, hi(P.glass, 0.4), x, 47);
    for (let x = 52; x < 340; x += 24) { R(g, concM, x, 46, 2, 18); dot(g, P.rockL, x, 46); }
    // cobertura com beiral
    R(g, P.rock, 40, 40, 304, 6);
    R(g, hi(P.rock, 0.4), 40, 40, 304, 1);
    R(g, lo(P.rock, 0.4), 40, 45, 304, 1);
    for (let x = 44; x < 340; x += 2) dot(g, P.black, x + 1, 46);
  });
}
/** Torre de controle 128×448 (1280 de largura no mundo, ~22 m de altura): base, fuste e cabine de vidro inclinado. */
export function controlTower() {
  return mk(128, 448, g => {
    groundShadow(g, 64, 445, 62, 3);
    const W = P.white, Wm = P.rockL, Wd = P.rock;
    // base de dois andares (frente iluminada, lado direito na sombra)
    R(g, W, 4, 360, 104, 88);
    R(g, Wm, 108, 364, 20, 84);
    R(g, hi(W, 0.3), 4, 360, 104, 2);
    for (let f = 0; f < 2; f++) {
      const y = 372 + f * 36;
      R(g, P.glassD, 12, y, 88, 18);
      R(g, P.glass, 12, y, 88, 4);
      for (let x = 12; x < 100; x += 11) R(g, Wd, x, y, 1, 18);
      for (let x = 12; x < 100; x += 2) dot(g, P.black, x, y);
      R(g, P.glassD, 112, y, 12, 18);
      R(g, lo(P.glassD, 0.2), 112, y, 12, 4);
    }
    R(g, P.pur, 4, 394, 104, 4);       // faixa
    R(g, lo(P.pur, 0.3), 108, 396, 20, 4);
    R(g, P.dark, 44, 428, 24, 20);     // porta
    R(g, P.glassD, 46, 430, 20, 16);
    R(g, P.rockD, 0, 446, 128, 2);
    // fuste
    R(g, W, 40, 112, 40, 248);
    R(g, Wm, 80, 116, 16, 244);
    R(g, hi(W, 0.25), 40, 112, 2, 248);
    for (let y = 130; y < 350; y += 22) { R(g, P.glassD, 52, y, 16, 10); R(g, P.glass, 52, y, 16, 2); R(g, Wd, 52, y + 10, 16, 1); }
    for (let y = 360; y < 366; y++) for (let x = 40; x < 96; x++) if ((x + y) % 2 === 0) dot(g, P.black, x, y); // sombra do fuste no topo da base
    // cabine: laje, vidros inclinados para fora e cobertura
    R(g, Wm, 16, 104, 100, 8);
    R(g, lo(Wm, 0.25), 16, 110, 100, 2);
    for (let r = 0; r < 40; r++) {
      const ins = Math.round(8 - r * 0.2);   // vidro inclinado: mais largo em cima
      R(g, r < 6 ? P.glass : P.glassD, 16 + ins, 64 + r, 84 - 2 * ins + 16, 1);
    }
    for (let x = 18; x < 116; x += 14) R(g, P.dark, x, 64, 1, 40);
    R(g, lo(P.glassD, 0.25), 100, 64, 16, 40);   // lado na sombra
    R(g, P.rock, 4, 54, 120, 10);    // cobertura com beiral
    R(g, hi(P.rock, 0.4), 4, 54, 120, 2);
    R(g, lo(P.rock, 0.4), 4, 62, 120, 2);
    for (let x = 8; x < 120; x += 2) dot(g, P.black, x, 64);
    // antena e luz
    R(g, P.rockD, 62, 10, 3, 44);
    R(g, P.rockL, 62, 10, 1, 44);
    R(g, P.tailL, 61, 6, 5, 4);
    R(g, P.dark, 30, 46, 20, 8);     // equipamento no teto
    R(g, P.rockD, 80, 44, 14, 10);
  });
}
