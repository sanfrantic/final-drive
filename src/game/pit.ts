// Parada no box (troca de pneus e abastecimento).
import { ST } from "../core/state";
import { t as tr } from "../core/i18n";
import { sfx } from "../audio/audio";
import { KMH_BASE, SEG } from "../core/config";
import { clamp } from "../core/util";
import { startTrans } from "./camera";
import { nitro, nitroRecharge } from "./world";
import { keys, readPad, touch } from "../input/input";
import { openSetup } from "../ui/setupScreen";

// parada: troca de pneus obrigatória; o combustível enche ao mesmo tempo.
// Com os pneus trocados, tocar o acelerador libera o carro (desde que o tanque não esteja vazio);
// se o tanque encher antes, o carro sai sozinho. O nitro não é reabastecido: só recarrega como na pista.
export function rawGas() {
  const p = readPad();
  return !!(keys.gas || touch.gas || p.gas);
}
export function startPit() {
  ST.state = 'pit';
  ST.pitDone = true;
  ST.speed = 0;
  const T0 = 1.0,
    T1 = T0 + 0.35;
  ST.pit = {
    t: 0,
    fuel0: ST.fuel,
    tire0: ST.tire,
    T0,
    T1,
    tiresT: T1 + ST.phys.tireT,
    fillT: 3 * (1 - ST.fuel) + 0.2,
    goT: null,
    gasHeld: rawGas(),
    wheel: -1,
    ready: false,
    leaveT: 0,
    exiting: false,
    choice: isPractice() ? null : 'full',
    menuSel: 1
  };
  ST.pitTap = false;
  ST.steer = 0;
  ST.outF = 0;
  sfx('beep');
}
export const isPractice = () => ST.mode === 'gp' && !!ST.gp && ST.gp.practice;
/** Menu do box no treino: só combustível, pneus e combustível, acerto do carro ou sair. */
export const PIT_MENU = ['pitFuel', 'pitFull', 'pitSetup', 'pitLeave']; // chaves de core/i18n
export const pitMenuOpen = () => !!ST.pit && ST.pit.choice === null && ST.pit.t >= ST.pit.T0;
export function pitChoose(i: number) {
  const pit = ST.pit;
  if (!pit || pit.choice !== null) return;
  pit.menuSel = i;
  if (i === 2) {
    // acerto: abre a tela de acerto e volta para este menu
    openSetup({ title: tr('box') + ' - ' + tr('practiceShort'), go: tr('st_backPit'), flyby: false, paint: false, onGo: () => { ST.state = 'pit'; }, onBack: () => { ST.state = 'pit'; } });
    return;
  }
  sfx('beep');
  pit.choice = i === 0 ? 'fuel' : i === 1 ? 'full' : 'none';
  if (pit.choice === 'fuel') pit.tiresT = pit.T1;
  if (pit.choice === 'none') {
    pit.goT = pit.t;
    pit.leaveT = pit.t + 0.25;
    sfx('go');
  }
}
export function pitMenuKey(code: string): boolean {
  if (!pitMenuOpen()) return false;
  const pit = ST.pit!, n = PIT_MENU.length;
  if (code === 'ArrowUp' || code === 'KeyW') pit.menuSel = ((pit.menuSel || 0) + n - 1) % n;
  else if (code === 'ArrowDown' || code === 'KeyS') pit.menuSel = ((pit.menuSel || 0) + 1) % n;
  else if (code === 'Enter' || code === 'Space') pitChoose(pit.menuSel || 0);
  else return false;
  return true;
}
export function updatePit(dt: number) {
  const pit = ST.pit!;
  const t0 = pit.t;
  // treino: com o carro parado, espera a escolha no menu
  if (pit.choice === null && pit.t >= pit.T0) {
    pit.gasHeld = true;
    ST.lapTime += dt;
    return;
  }
  pit.t += dt;
  if (pit.choice === null && pit.t > pit.T0) pit.t = pit.T0;
  const t = pit.t;
  ST.lapTime += dt;
  if (t0 === 0 && ST.mode === 'gp' && ST.gp) ST.gp.stops++;
  // nitro recarrega normalmente durante a parada
  nitroRecharge(nitro, dt);
  if (t0 < pit.T1 && t >= pit.T1) sfx('clank');
  const working = pit.goT === null;
  // pneus: as quatro rodas são trocadas em sequência
  if (working && pit.choice !== 'fuel' && t >= pit.T1 && ST.tire < 1) {
    const u = clamp((t - pit.T1) / ST.phys.tireT, 0, 1),
      w = Math.min(3, Math.floor(u * 4));
    if (w !== pit.wheel) {
      pit.wheel = w;
      sfx('gun');
    }
    ST.tire = u >= 1 ? 1 : pit.tire0 + (1 - pit.tire0) * u;
    if (u >= 1) {
      ST.tire = 1;
      sfx('clank');
    }
  }
  // combustível
  if (working && t >= pit.T1 && ST.fuel < 1) {
    ST.fuel = Math.min(1, pit.fuel0 + (1 - pit.fuel0) * (t - pit.T1) / pit.fillT);
    if (Math.floor(t * 9) !== Math.floor(t0 * 9)) sfx('pump');
    if (ST.fuel >= 1) sfx('clank');
  }
  const tiresDone = pit.choice === 'fuel' ? t >= pit.T1 : t >= pit.tiresT && ST.tire >= 1;
  pit.ready = working && tiresDone && ST.fuel > 0;
  const g = rawGas();
  if (!g) pit.gasHeld = false;
  const press = g && !pit.gasHeld || ST.pitTap;
  ST.pitTap = false;
  if (pit.ready && (press || ST.fuel >= 1)) {
    pit.goT = t;
    pit.leaveT = t + 0.25;
    sfx('go');
  }
  if (pit.goT !== null && t >= pit.leaveT + 0.75 && !pit.exiting) {
    pit.exiting = true;
    startTrans(() => {
      ST.state = 'race';
      ST.pit = null;
      if (ST.pitInfo) {
        ST.pos = ((ST.pitInfo.lane * SEG - ST.PLAYER_Z) % ST.trackLength + ST.trackLength) % ST.trackLength;
        const lq = ST.segs[ST.pitInfo.lane].pit!;
        ST.playerX = (lq.a + lq.b) / 2;
      }
      ST.speed = ST.phys.pitLim / KMH_BASE * ST.BASE_SPEED;
      ST.goFlash = 0.8;
    });
  }
}
export function init() {
  addEventListener('pointerdown', e => {
    if (ST.state !== 'pit') return;
    if (pitMenuOpen()) {
      // toque numa opção do menu (mesma posição desenhada em render/pitScene.ts)
      const r = ST.canvas.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width * ST.W,
        y = (e.clientY - r.top) / r.height * ST.H,
        m = pitMenuBox();
      if (x >= m.x && x < m.x + m.w) {
        const i = Math.floor((y - m.y - 14) / 11);
        if (i >= 0 && i < PIT_MENU.length) pitChoose(i);
      }
      return;
    }
    ST.pitTap = true;
  });
}
/** Caixa do menu do box (compartilhada com o desenho). */
export function pitMenuBox() {
  const w = 132, h = 14 + PIT_MENU.length * 11 + 4;
  return { x: Math.round(ST.W / 2 - w / 2), y: Math.round(ST.H / 2 - h / 2), w, h };
}
