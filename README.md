# Final Drive

Jogo de corrida pseudo-3D no estilo 16 bits (OutRun, Top Gear), feito para rodar no navegador.

## Jogar sem instalar nada

Abra **`jogar.html`** com dois cliques. É o jogo inteiro num arquivo só, com música, sons e sprites embutidos.

O `index.html` da raiz é o de desenvolvimento: ele carrega o código-fonte TypeScript e só funciona com `npm run dev`. Aberto direto do disco, ele redireciona para o `jogar.html`.

## Documentos

Status, ideias e roteiro do produto ficam em `docs/` (veja `docs/LEIA.md`).

## Calibração

Os valores ajustáveis (física, curva de potência, gravidade, peso, oponentes, elástico, acerto do carro e modo infinito) ficam em **`src/data/tuning.json`**. Com `npm run dev` rodando, edite e salve: o jogo recarrega com os valores novos. Cada grupo tem uma explicação em `_ajuda`, no próprio arquivo.

Para testar sem mexer no arquivo, use **Ajustes → Calibração**:
- **COPIAR VALORES** copia os valores em uso, no formato do arquivo (dá para colar no tuning.json ou mandar para alguém);
- **APLICAR O TEXTO** aplica um JSON colado, inteiro ou só uma parte (por exemplo `{"infinito": {"folgaFim": 0.9}}`). Nomes desconhecidos e tipos errados são ignorados e avisados. Os valores aplicados ficam salvos no navegador;
- **VOLTAR AO ARQUIVO** apaga os valores aplicados e volta ao tuning.json.

## Comandos

```bash
npm install          # instala Vite, TypeScript e Playwright
npm run dev          # servidor de desenvolvimento com recarga automática
npm run build        # gera a versão final em dist/ (index.html + assets)
npm run build:file   # build + jogar.html (arquivo único que abre direto do disco, sem servidor)
npm run typecheck    # verificação de tipos (TypeScript, modo estrito)
npm test             # teste de fumaça no navegador (rode depois do build)
npm run -s roteiro > a.json   # roteiro determinístico: grava quadros e números de uma partida simulada
```

Para o teste, instale também o navegador do Playwright uma vez: `npx playwright install chromium`.

A pasta `dist/` pode ser publicada como está: os caminhos são relativos.

## Estrutura

```
index.html            marcação e estilos das telas (menus, ajustes, painel de testes)
public/               arquivos copiados como estão: música, som da torcida, planilha de objetos editada
src/
  main.ts             ponto de entrada: chama a inicialização de cada módulo na ordem certa
  global.d.ts         extensões do window (webkitAudioContext, ganchos de teste)
  core/
    types.ts          tipos do jogo: segmento, objetos, carros, corrida, planta dos circuitos, configurações
    config.ts         parâmetros da URL, constantes de velocidade e câmera, física padrão
    util.ts           matemática, tempo e números aleatórios
    state.ts          estado compartilhado do jogo (objeto ST) e o formato dele (GameState)
  track/
    build.ts          montagem da pista e dos trechos especiais (túnel, brita, água, pontes, viadutos, muros, box, arquibancadas)
    plan.ts           circuitos desenhados pela planta, pista em 8 e minimapa
  race/
    rules.ts          regras da corrida única (dificuldade, elástico, combustível, pneus)
    ai.ts             oponentes: traçado, frenagem, ultrapassagem, nitro, box, colisões e classificação
  game/
    world.ts          estado da corrida, tráfego e reinício
    physics.ts        física do carro e colisões com o cenário
    pit.ts            parada no box (no treino, com menu: combustível, pneus, acerto)
    setup.ts          acerto do carro: efeitos de cada ajuste na física e atributos das barras
    camera.ts         introdução, câmera de chegada e transições de tela
    loop.ts           passo de simulação e laço de quadros
  render/
    palette.ts        paleta SNES e horários (dia, entardecer, noite, ciclo)
    font.ts           fonte bitmap 5x7
    sprites.ts        sprites gerados por código, carros em camadas e arte editada
    indexed.ts        sprites em paleta indexada: troca de horário só recalcula a tabela de cores
    car3d.ts          carro em polígonos chapados (tela de acerto): qualquer ângulo, peça em destaque
    fontJP.ts         fonte de pixel japonesa 8×8 (gerada por tools/build-jp-font.mjs)
    background.ts     fundo com parallax
    road.ts           projeção pseudo-3D e desenho da pista
    scenery.ts        cenário 3D: túneis, muros, garagens, arquibancadas, ponte estaiada, viadutos
    render.ts         montagem de cada quadro, partículas e faróis
    pitScene.ts       cena do box vista de cima
    hud.ts            carro do jogador e informações na tela
    color.ts          conversão de cores do modo Mega Drive
  input/input.ts      teclado, toque e controle
  audio/audio.ts      música, motor, efeitos e torcida
  modes/testTrack.ts  pista de testes (debug)
  ui/
    dom.ts            atalhos de DOM tipados ($ e field)
    screens.ts        menus, pausa, ajustes, painel de testes, escala da tela
    gpScreens.ts      menu, HUD e resultado da corrida única
    setupScreen.ts    tela de acerto do carro (antes da corrida e do treino, e no box do treino)
    lang.ts           escolha do idioma (menu principal e Ajustes) e aplicação nos textos HTML
    profile.ts        nome, cor do carro e nomes dos adversários
  main/boot.ts        monta o menu e expõe ganchos de teste (window.__game)
tests/smoke.mjs       teste de fumaça com Playwright
tests/roteiro.mjs     roteiro determinístico para comparar versões quadro a quadro
legacy/               o protótipo 78 em arquivo único, para referência
```

## Como o código está organizado

- **Funções e constantes fixas** são exportadas pelo módulo onde vivem e importadas por quem usa.
- **Tudo que muda durante o jogo** (posição, velocidade, pista atual, oponentes, paleta etc.) fica no objeto `ST`, em `src/core/state.ts`. Lá está a lista de todos os campos e de qual módulo eles vêm. É um passo intermediário: a ideia é ir quebrando o `ST` em objetos menores (carro, corrida, câmera, pista) conforme os módulos forem tipados.
- **Inicialização:** cada módulo que precisa preparar algo ao carregar tem uma função `init`. O `main.ts` chama essas funções na mesma ordem do protótipo original.

## Tipos

Desde o protótipo 80 todo o código é verificado pelo TypeScript em modo estrito (`strict: true`), sem `any` nem `@ts-nocheck`.

- **`core/types.ts`** descreve os dados do jogo:
  - `Segment`, o pedaço de pista, com todos os campos opcionais de cada tipo de trecho;
  - `SpriteDef` e `SpriteInst`, para os objetos;
  - `TrafficCar` e `Rival`, que juntos formam `Car`;
  - `GpState` e `RaceConfig`, para a corrida única;
  - `TrackPlan`, `PlanZone` e `PlanVertex`, para a planta dos circuitos, que é a base do futuro editor;
  - `Settings`, `Physics` e `Profile`.
- **`GameState`**, em `core/state.ts`, lista o tipo de cada campo do `ST`.
- **Valores que podem faltar** aparecem como `| null` ou opcionais: `ST.gp` fora da corrida única, `ST.pit` fora do box, `seg.pit` fora da faixa do box. O compilador obriga a tratar esses casos.
  - Onde o código sabe que o valor existe, há um `!` e um comentário dizendo por quê. É o caso de `updatePit` e `renderPit`, que só rodam no box.
- **Áudio:** os nós de som são criados juntos em `audioInit`. Em `audio.ts` eles são lidos pela visão `AU`, que os declara como existentes. Por isso, confira `ST.ac` antes de usá-los.

Ao criar um campo novo no `ST`, declare o tipo em `GameState`. Ao criar um tipo de trecho, inclua-o em `ZoneType` e, se for o caso, crie o campo em `Segment`.

## Roteiro determinístico

O `tests/roteiro.mjs` joga uma partida simulada sempre igual. O laço do jogo é chamado à mão, `Math.random` tem semente fixa e as teclas são eventos sintéticos. A partida passa por:
- corrida única com paradas dos oponentes;
- Oito à noite, com chegada e resultado;
- treino livre;
- pista de testes, com parada no box;
- a campanha guardada.

A cada ponto de controle, o roteiro grava o hash do quadro e os números do estado. Para conferir que uma refatoração não mudou o jogo:

```bash
node tests/roteiro.mjs ../versao-antiga > a.json
node tests/roteiro.mjs . > b.json
node tests/roteiro.mjs --compare a.json b.json
```

Se a mudança altera o jogo de propósito, uma mecânica nova por exemplo, as diferenças são esperadas. Nesse caso, gere o arquivo de referência de novo.

## Próximos passos

1. **Separar o `ST`** em estados por área (carro do jogador, corrida, câmera, pista, áudio), agora com os tipos ajudando.
2. **Paleta indexada também no chão e no fundo** (os sprites já usam desde o P94). Depois, avaliar Rust/WebAssembly só para o desenho, se as medições indicarem.

## Migração

**Protótipo 80, tipagem.** A partida completa do roteiro determinístico deu resultado idêntico ao do protótipo 79: 271 pontos de controle, com quadros e estado iguais. Os tipos revelaram três trechos de código morto, que foram removidos:
- no `quantize`, a tabela de cores dos 15 bits nunca era usada;
- no `setZone`, o ramo de `bridge` dentro do laço geral nunca rodava, porque a ponte é tratada antes;
- na física, a batida do jogador num oponente pelo laço do tráfego nunca rodava, porque essas batidas são tratadas em `race/ai`.

Os tipos também mostraram que o botão "correr de novo" passava o evento de clique como se fosse o parâmetro do treino livre. Isso só funcionava por causa de uma checagem `=== true`. Agora o botão chama `startGp()` sem argumento.

**Protótipo 79, módulos.** O código saiu do protótipo de arquivo único (versão 78) por uma conversão automática: a divisão em módulos, os imports e a troca das variáveis globais pelo `ST`. O comportamento foi conferido de três formas:
- a mesma imagem, pixel a pixel, num quadro de referência;
- os mesmos números nos testes de física, colisão, box e corrida com oponentes;
- o teste de fumaça acima.

## Idiomas (desde o protótipo 96)

Português, inglês e japonês. Todos os textos ficam em `src/core/i18n.ts`: cada chave tem as três versões, e `t('chave', ...)` devolve a do idioma atual. As chaves `h.*` são das telas em HTML, ligadas pelo atributo `data-i18n` no index.html. A janela de Ajustes do protótipo e a pista de testes continuam em português.

O japonês desenhado no jogo usa a fonte de pixel Misaki Gothic 8×8 (Num Kadoma, uso livre: `tools/fonts/misaki-LICENSE.txt`). O arquivo `src/render/fontJP.ts` traz só os caracteres usados. Depois de mudar textos em japonês, rode:

```
node tools/build-jp-font.mjs
```
