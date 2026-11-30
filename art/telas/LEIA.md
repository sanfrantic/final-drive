# Telas do Final Drive (stills para revisão de design)

Capturas de todas as telas do jogo em 426×240, a resolução padrão (P127; atualizadas no P129, com as telas da qualificação, e no P130, com as de CONTROLES: 36 no total).

- `1x/`: tamanho real (426×240), pixel a pixel. No Figma, importe e escale em múltiplos inteiros com
  "Nearest neighbor" (ou trabalhe num frame de 426×240 e dê zoom), para não borrar os pixels.
- `4x/`: as mesmas telas ampliadas 4× (1704×960) sem suavização, prontas para usar como referência.
- `indice.png`: todas as telas numa folha só, com os nomes.

Fontes do jogo: a fonte 5×7 (textos e HUD), a 3×5 (`render/fontSmall.ts`, rótulos e dicas) e a Misaki 8×8 para o
japonês. As cores vêm da paleta do jogo (`render/palette.ts`); o roxo, o dourado e os cinzas dos painéis mudam com o
horário nas telas sobre a pista.

Para gerar de novo depois de mudanças: `npm run telas` (tools/capture-telas.mjs). Desde o P129 o mesmo comando monta também o índice (`indice.png`). As telas novas entram no fim da numeração, para as antigas manterem os números.
