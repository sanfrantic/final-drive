// Extensões do objeto window usadas pelo jogo.
interface Window {
  /** Safari antigo */
  webkitAudioContext?: typeof AudioContext;
  /** Ganchos de depuração usados pelos testes automáticos (main/boot). */
  __game?: Record<string, unknown>;
}
