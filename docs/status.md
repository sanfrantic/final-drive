# Final Drive — status do protótipo

Última versão: **Protótipo 125** (30/11/2026)
Página atual (privada): https://claude.ai/artifact/1MWDXFmvNW4GvGBFG25gbU

As páginas anteriores foram compartilhadas com outras pessoas e não podem mais ser atualizadas por aqui. Quando uma página é compartilhada, as versões novas saem num link novo.

Ideias de design ficam em `ideias.md`; as ideias avaliadas em 29/11, as decisões de produto e a ordem de trabalho ficam em `roadmap.md`.

## Código
- **Desde o Protótipo 79:** o jogo é um projeto TypeScript + Vite com módulos por área: core, track, race, game, render, input, audio, ui e modes. O zip do código foi entregue na conversa e traz um README.md com a estrutura.
- **Estado compartilhado:** fica no objeto `ST` (src/core/state.ts), como passo intermediário. A ideia é quebrá-lo em estados por área.
- **Tipos (desde o Protótipo 80):** todo o código é verificado em modo estrito, sem `any` nem `@ts-nocheck`. Os formatos dos dados ficam em `src/core/types.ts`:
  - `Segment` e `SpriteInst`, para pista e objetos (`Segment.biome` desde o P93);
  - `TrafficCar` e `Rival`, para os carros;
  - `GpState`, `RaceConfig` e `PracticeConfig`, para a corrida única e o treino;
  - `CarSetup` e `Profile`, para o acerto e o perfil (P95);
  - `TrackPlan` e `PlanZone`, para a planta, que é a base do futuro editor.
  - `GameState` lista o tipo de cada campo do `ST`.
- **Módulos novos:**
  - `race/ghost.ts`: fantasma do treino (P90);
  - `modes/endless.ts`: modo infinito (P92);
  - `render/indexed.ts`: paleta indexada (P94);
  - `game/setup.ts`, `ui/setupScreen.ts` e `render/car3d.ts`: acerto do carro (P95);
  - `core/i18n.ts`, `ui/lang.ts` e `render/fontJP.ts`: idiomas (P96).
- **Roteiro determinístico (`tests/roteiro.mjs`):** joga uma partida simulada sempre igual e compara duas versões do código quadro a quadro.
- **Comandos:**
  - `npm run dev`;
  - `npm run build`, que gera dist/ com caminhos relativos;
  - `npm run typecheck`;
  - `npm run build:file` (P96): gera `jogar.html`, o jogo inteiro num arquivo só (JS, música, torcida e folha de sprites embutidos). Abre com dois cliques, sem servidor, e vai no zip. O `index.html` da raiz é o de desenvolvimento (precisa de `npm run dev`); aberto do disco, redireciona para o `jogar.html`. Pedido do Victor, que abria o index do zip e o jogo não carregava;
  - `npm test`, o teste de fumaça com Playwright, que roda sobre o dist/ (rodar `npm run build` antes). Ele passa pelos menus, pela tela de acerto (P95), pelo treino, pela corrida única, pelo infinito e pela pista de testes;
  - `node tests/roteiro.mjs`, a comparação determinística;
  - `node tools/build-jp-font.mjs` (P96): gera a fonte japonesa só com os caracteres usados; rodar depois de mudar textos em japonês;
  - `node tests/paleta.mjs` (P94): confere, pixel a pixel, os sprites da paleta indexada contra os desenhados do jeito antigo em 5 horários.
- **Referência:** o arquivo único do protótipo 78 ficou em legacy/.
- **Próximos passos técnicos:**
  1. Separar o `ST` em estados por área.
  2. Se ainda houver engasgos: levar a paleta indexada também ao fundo (céu, montanhas) e descartar os segmentos do infinito que já ficaram para trás.
  3. Rust/WebAssembly só para o desenho, se as medições indicarem.

## Guia de estilo e carro maior (P102)
- **Guia de estilo visual (doc privado, aprovado pelo Victor "a princípio"):** https://claude.ai/artifact/T13bgeZUAAvJDdXD72w8RC — direção 16-bit "realista" de Top Gear 2/3000 e Lotus II RECS: volume por tons e sem contorno, céu quase liso, poucas nuvens com volume, quatro planos de profundidade com perspectiva atmosférica, objetos sombreados, regras de dither e paleta.
- **Contorno preto retirado (pedido do Victor):** ficou exagerado; os carros do Top Gear não têm contorno. No lugar, escurecimento de borda: o pixel da beirada lateral e de baixo de cada fatia fica um tom abaixo (nos tamanhos maiores, os reflexos do segundo pixel também).
- **Três tamanhos para comparar (escolha do Victor: 80×40 e 96×48; 128×64 descartado):** em Ajustes → "Desenho do carro (corrida)": Bernoullia 64×32 (10 fatias), 80×40 (12 fatias) e 96×48 (15 fatias), além do clássico. Cada tamanho tem a sua pasta em `art/carros/` (`bernoullia_lm`, `bernoullia_lm_80`, `bernoullia_lm_96`).
  - O empilhamento mantém a mesma profundidade total em qualquer tamanho (`sliceStep` em `render/carModels.ts`).
  - Os oponentes usam o mesmo tamanho na pista, na mesma proporção do carro do jogador (só no desenho; a colisão não mudou).
  - O fogo do nitro sai dos escapamentos do modelo (`exhaust`, calculado pelo `npm run carros`).
- **Sombra em xadrez** sob o carro (jogador e oponentes), no lugar da sombra sólida.
- **P102.1, tamanho escolhido: 80×40 (Victor):** o Bernoullia LM Coupe agora é 80×40 com 12 fatias, no id `bernoullia_lm`. Os testes de 64×32 e 96×48 saíram do jogo (o Victor apaga as pastas `art/carros/bernoullia_lm_80`, `art/carros/bernoullia_lm_96` e os arquivos `src/data/cars/bernoullia_lm_80.ts` e `_96.ts`).
  - **Mundo 25% maior, para combinar com o carro (pedido do Victor):** a câmera desceu de 1000 para 800 (`CAM_H` em `core/config.ts`). Pista, objetos, muros, relevo e oponentes aparecem 25% maiores, na escala do carro de 80 px; a física e a colisão não mudam (oponentes no difícil: Victory Bay 34,5 s; Oito 33,6 s).
  - **Nitro alinhado (relato do Victor):** as labaredas (partículas) ainda saíam das posições do carro antigo de 64 px; agora saem dos escapamentos do modelo, como o miolo do fogo.
- **P103, ponto B: modelo guia v2, mais anguloso:**
  - ombros mais marcados (vinco da cintura) e laterais retas embaixo;
  - alargamentos dos para-lamas com platô e borda viva, como os para-lamas aparafusados dos GT;
  - cabine, traseira, bico e arcos das rodas com cantos mais vivos;
  - lábio na tampa traseira (ducktail);
  - vincos de painel (porta, tampa traseira e capô) como material próprio; nas fatias viram a letra `L` (vinco), um tom abaixo da sombra.
  - Folha de vistas, `.glb`, fatias 80×40 e o visualizador 3D atualizados.
- **P103.1, ajustes pedidos pelo Victor:**
  - **Faixa do box se mescla com a pista:** na entrada e na saída, a faixa nasce e morre afinando ao longo de 70 segmentos (`PIT_TAPER` em `track/build.ts`), como os alargamentos da pista, em vez de aparecer inteira de uma vez.
  - **Grama, terra, água e fumaça saem dos pneus traseiros do carro em uso** (`TIRE` em `render/carModels.ts`, calculado a cada quadro); antes usavam as posições do carro antigo de 64 px. As faíscas de raspar no muro também acompanham a largura do carro.
  - **Ponte:** entre a borda da pista e o guard-rail é tabuleiro, não água: não espirra água, não freia como na água e não conta como fora da pista. Encostado no guard-rail, só saem as faíscas.
- **P103.2, Ajustes do protótipo em abas (pedido do Victor):**
  - abas Geral, Gráficos, Som, Carro, Física, Nitro e vácuo, Combustível e box, Calibração; a última aba aberta fica salva (`finaldrive.setTab`);
  - as linhas continuam no `index.html` com os mesmos ids; `src/ui/settingsTabs.ts` distribui cada uma na sua aba (uma linha nova sem aba vai para "Outros");
  - tecla **F2** (ou **'**) abre e fecha em qualquer tela; **Esc** fecha; na corrida, abrir pausa;
  - o botão virou um ⚙ pequeno e discreto no canto superior esquerdo (fica opaco ao passar o mouse).
- **P104, céu e nuvens no estilo do guia:**
  - **Céu quase liso (Top Gear 2):** o tom de cima ocupa ~70% da altura; a transição fica nos ~30% acima do horizonte, com uma linha de xadrez em cada emenda. Cores novas, um pouco dessaturadas: dia azul acinzentado; entardecer com o alto azul-lilás e laranja só perto do horizonte; noite azul-marinho quase lisa, com metade das estrelas.
  - **Nuvens novas:** três grandes no alto e quatro pequenas e apagadas perto do horizonte (numa faixa de 2 telas), mais dois cirros finos. Cada nuvem é um grupo de "bolas" de tamanhos variados, iluminadas de cima à esquerda (claro, médio e sombra, com xadrez entre os tons), base achatada em sombra e borda desfeita em xadrez.
- **P104.1, perspectiva atmosférica no fundo:** as cores das camadas são misturadas com a cor do horizonte (`sky4`) do horário em uso.
  - **Montanhas (plano 4):** ~45% puxadas para o horizonte; face iluminada à esquerda e face em sombra com pouco contraste; o terço de baixo mais enevoado (com xadrez na emenda); neve só nos picos mais altos, também apagada.
  - **Morros com mata (plano 3):** ~30% puxados para o horizonte; copas com topo claro à esquerda e sombra embaixo; faixa de névoa de 2 a 3 px onde o fundo encontra o chão.
- **P105, horizontes novos (pedido do Victor: montanhas com mais detalhe e outros cenários baseados em lugares reais):** `src/render/horizons.ts`. Cada horizonte é um conjunto de 3 ou 4 camadas (longe → perto), com parallax próprio e perspectiva atmosférica; as cores saem da paleta do horário (à noite as janelas das cidades acendem).
  - **Montanhas (Alpes):** cordilheira longe e apagada; cordilheira principal com crista, face iluminada e face em sombra, ravinas, neve com borda dentada e mata na base; morros com pinheiros na frente.
  - **Baía (Rio de Janeiro):** serra ao fundo; morros de granito em forma de pão de açúcar, com mata subindo pelas encostas; cidade baixa na beira; palmeiras na frente.
  - **Metrópole (São Paulo):** duas camadas de prédios (a de trás enevoada), com janelas em grade e antenas; mata baixa na frente.
  - **Cânion (Monument Valley):** mesas e torres de pedra com estratos e fendas e rampas de detritos largas; chão de deserto com arbustos.
  - **Escolha:** Ajustes → Gráficos → Horizonte. No automático: Victory Bay = Baía; Oito e pista de testes = Montanhas; infinito pela paisagem do trecho (campo = Montanhas, praia = Baía, cânion e deserto = Cânion). Fica salvo em `finaldrive.horizon`.
- **P106, objetos no estilo do guia e escala realista:**
  - **Novos desenhos (`src/render/props.ts`):** árvore, pinheiro, coqueiro, arbusto, pedra, cacto e baliza, em resolução maior (o dobro), com luz de cima à esquerda em 3 ou 4 tons e xadrez nas transições, borda um tom mais escura (sem contorno) e sombra em xadrez no chão.
  - **Escala (200 unidades = 1 m; carro com 2 m de largura):** árvore ~9,4 m de altura (era 11,8), pinheiro 10 m (13), coqueiro 10,6 m (12,2), pedra 2,1 × 1,5 m (3,3 × 2,3), arbusto 2,8 × 1,4 m (3,8 × 1,9), baliza 0,3 × 1 m (0,6 × 1,9), cone 0,55 × 0,65 m (1,3 × 1,6), placa de seta 1,6 m de largura (2,8). A colisão acompanha a largura nova.
  - **Prédio dos boxes:** 9 m de altura (era 10; no P106 ficou em 8 e o Victor achou baixo), portões de ~5 m e um andar de cima com faixa de janelas.
  - **Arquibancadas:** torcida com cores apagadas (puxadas para o concreto) e as duas fileiras de cima na sombra da cobertura.
  - Mantidos: placas grandes (10 m), pórticos (15 × 5,6 m), postes (10 m), muros (2,1 m), guard-rail (1 m), mureta do box (1,5 m), arquibancada (14,5 m até a cobertura).
- **Pendente:** placas, pórticos, postes e muros no estilo novo; revisar a fachada lateral do prédio dos boxes.
- **P107, pinturas (liveries), primeira versão (pedido do Victor: começar simples):**
  - **Sistema:** cada pintura é uma máscara por fatia (`art/carros/<id>/pintura_<id>.png`, branco = vai para a cor de detalhes). Os pixels mascarados mantêm o tom de luz da carroceria e usam uma rampa de 5 tons gerada a partir da cor de detalhes (reflexo, claro, normal, escuro, sombra). Continua tudo controlado pelas duas cores do carro.
  - **Geradas a partir do modelo 3D** (`tools/carro3d/model.py > LIVERIES`): a mesma regra vale para todas as fatias, sem pintar à mão fatia por fatia. Pinturas iniciais: `listra` (listra central de ~45 cm, de ponta a ponta) e `duplas` (as faixas duplas que antes eram fixas).
  - **No jogo:** Ajustes → Carro → "Pintura do seu carro" (nenhuma, listra central, faixas duplas; salva em `finaldrive.livery`; padrão: listra central). Oponentes alternam entre as pinturas, com detalhes brancos nos carros escuros e grafite nos claros (o aerofólio acompanha).
  - **Observação do Victor:** o modelo 3D da tela de acerto ainda é o carro antigo e não combina com o Bernoullia na pista.
  - **Próximo:** validar com o Victor; depois, padrões mais complexos (two-tone, capô e teto, faixa lateral, "banana" JGTC).
- **P107.1, pintura na tela de acerto (pedido do Victor):**
  - item **PINTURA** (LIVERY / カラーリング) logo abaixo de COR DETALHES: setas ou clique trocam entre nenhuma, listra e faixas; o painel de baixo lista as opções e mostra o carro como fica na pista (vista de trás, com as cores e a pintura escolhidas). Troca refaz os sprites (~0,1 s). A escolha é a mesma de Ajustes → Carro.
  - **No box do treino** (carro já na pista), a tela de acerto não mostra COR PRINCIPAL, COR DETALHES nem PINTURA: só o acerto e a vista (`SetupOpen.paint = false`).
- **P108, mais pinturas (o Victor aprovou a listra na pista):** 11 pinturas + nenhuma, todas geradas do modelo 3D e controladas pelas duas cores:
  - simples: listra, faixas duplas, two-tone (metade de baixo), capô e teto, faixa lateral, banana (faixa curva da lateral ao teto, estilo JGTC), traseira (tampa e para-choque);
  - elaboradas, inspiradas nas referências do Victor sem logos nem marcas: diagonais (estilo HKS), alvo (círculos concêntricos na traseira, nas portas e no capô, estilo BASF), tigre (listras onduladas), cunha (frente em diagonal, estilo GT-One 1998).
  - Na pista (vista de trás) as que mais aparecem são traseira, capô e teto, alvo, tigre, two-tone e listra; banana, faixa lateral e cunha aparecem mais nas curvas.
  - Tela de acerto: PINTURA agora mostra "< NOME >" com a posição (ex.: 3/12) e a prévia do carro na pista; as setas também são clicáveis.
  - As máscaras foram compactadas no arquivo do jogo (corridas de vazio/marcado por linha).
  - Os oponentes passam por todas as pinturas.
- **Decisão (29/11):** as pinturas ficam só com as duas cores (base e detalhes). Formas grandes e a traseira são prioridade, porque detalhes finos somem com a distância.
- **P109, placas, pórticos e postes no estilo do guia + galeria:**
  - novo `render/signs.ts`: outdoors, placas de seta, placas de texto, pórticos, postes de luz, cones e blocos de concreto em resolução dobrada (mesmo tamanho no mundo), com volume por tons, bordas um tom acima/abaixo, sem contorno preto, estrutura metálica sombreada e sombra em xadrez no chão. A arte das placas continua na grade antiga (ampliada 2×);
  - objeto novo: placas de frenagem (150, 100 e 50 m) antes das curvas fortes, no lado de fora, quando a aproximação permite (`addChevrons`);
  - trecho novo: **galeria**, túnel aberto de um lado (estilos `galeriaL` / `galeriaR` em `setTunnel` e nas zonas `tunnel` da planta): teto com vigas, parede com meio-fio zebrado no lado fechado, mureta zebrada, colunas a cada 4 m e viga de borda no lado aberto, faixas de sol no asfalto entre as colunas, chão lá fora ao sol, neblina normal e boca com encosta de morro. A física é a do túnel (mureta no lugar da parede);
  - a galeria aparece na pista de testes (seção 17; o box virou 18) e no infinito (35% dos túneis no campo e no cânion). Ainda não está em nenhuma pista oficial.
- **P110, trechos e objetos novos (o Victor escolheu as sugestões 3 a 7):**
  - **Túnel de árvores** (zona `canopy`, `setCanopy` em `track/build.ts`): copa vista de baixo desenhada linha a linha com uma textura de folhas com buracos de céu (`canopyImg` em `render/props.ts`, `canopyFill` e `canopyTop` em `render/scenery.ts`), fileira densa de árvores dos dois lados, asfalto na sombra com manchas de sol. Na pista de testes (seção 18) e no infinito (campo).
  - **Áreas de escape** (`addRunoff`): guard-rail metálico por fora das curvas fortes, a 0,75 largura da borda (estilo de muro `runoff`, com colisão de muro), e pilhas de pneus (brancas ou vermelhas e brancas) no meio da curva, na frente do guard-rail. Só onde o lado de fora está livre; a arquibancada substitui o guard-rail. Vale para todas as pistas que passam por `finalizeTrack` (Victory Bay, Oito, testes); o infinito ainda não.
  - **Largada:** torre de controle (~22 m) do lado do box, logo depois da linha, e passarela de pedestres envidraçada sobre a pista, depois da arquibancada da saída (Victory Bay e Oito).
  - **Cascata** (zona e estilo de muro `falls`): paredão de pedra com quedas d'água animadas a cada 40 m (listras descendo, espuma nas bordas e névoa na base). Na pista de testes (seção 19) e no infinito (parte dos paredões do campo).
  - **Muros no estilo do guia:** concreto com capa clara, sombra em xadrez, juntas entre placas e base escura; paredão em blocos irregulares com fendas e mato no topo; guard-rail com lâmina de dupla onda sombreada e postes; arenito com juntas. Prédio dos boxes: beiral com sombra e a ponta do prédio (empena) com janelas, faixa na sombra, porta de serviço e tubo de descida.
  - **Pista de testes:** 20 seções (18 árvores, 19 cascata, 20 box).
  - **A "cunha escura" das capturas automáticas** era a transição de persianas do box: as capturas punham o carro direto na faixa do box. Não é um defeito do jogo. Aproveitei para corrigir o beiral das garagens perto da câmera, que podia descer além do lugar.
  - **Paleta indexada:** os sprites passaram de ~0,5 para ~1 milhão de pixels (objetos em resolução dobrada); a troca de horário ficou em ~9 ms, ainda idêntica pixel a pixel ao desenho direto.
- **P111, abertura no estilo da época (pedido do Victor; sem tela de recordes):** `src/ui/attract.ts`.
  - **Sequência:** logo do estúdio (entra e sai em degraus de xadrez, ~3,4 s) → tela de título com o logo do jogo e "APERTE START" piscando (fundo: a câmera passeia pelo Victory Bay, sem carro) → depois de 25 s sem comando, **demonstração** → volta ao título → laço até o comando.
  - **Comando:** qualquer tecla, clique, toque ou botão do controle. No logo, pula para o título; no título ou na demonstração, vai ao menu principal (com a transição de persianas). F2 e os Ajustes continuam funcionando.
  - **Demonstração:** corrida única sorteada (Victory Bay 60% / Oito, 5 a 8 oponentes, dia/entardecer/noite, sem combustível e pneus), 45 s de corrida depois da introdução. O carro do jogador é guiado por um piloto automático com o traçado e os limites de curva dos oponentes, desvio de quem está à frente e nitro nas retas (medido: nada de fora da pista nem de raspadas, chega entre 3º e 5º). Textos "DEMONSTRACAO" e "APERTE START" piscando. As escolhas da corrida única e o horário dos Ajustes são restaurados ao sair.
  - **Som:** o navegador só libera o áudio depois do primeiro comando; a abertura e as demonstrações antes disso ficam mudas.
  - **Logos:** `public/sprites/logo_estudio.png` e `public/sprites/logo_jogo.png` (instruções em `art/logos/LEIA.md`); sem eles, aparecem logos provisórios. O `build:file` embute os dois.
  - **Desenvolvimento:** `?abertura=0` no endereço ou Ajustes → Geral → "Pular a abertura" vão direto ao menu. Os testes `roteiro` e `paleta` usam `?abertura=0`; o teste de fumaça passa pela abertura.
  - A versão do `package.json` aparece no canto do título (`__VERSION__`, definido no `vite.config.ts`).
- **P112, viadutos no estilo do guia (pedido do Victor):** `overpassFill` e `overpassBackFill` em `render/scenery.ts`.
  - **Tabuleiro:** capa clara com aresta branca e sombra em xadrez, juntas de dilatação, pingadeira escura e sombra em xadrez embaixo; a faixa de patrocínio continua.
  - **Guarda-corpo:** mureta de concreto com capa clara e corrimão metálico com montantes (no tabuleiro e nas rampas).
  - **Pilares:** fuste com volume (lado iluminado à esquerda, sombra à direita), capitel (travessa) sob o tabuleiro com a sombra dele no fuste, bloco de fundação e sombra no chão; a fila de trás fica na sombra do tabuleiro.
  - **Por baixo:** o fundo do tabuleiro ganhou vigas longitudinais (faixas um tom acima com sombra em xadrez).
  - **Cabeceiras e rampas:** placas alternando o tom, juntas, sombra do tabuleiro e da capa.
  - **Postes do viaduto:** cinza com lado iluminado e luminária, como os postes da pista.
- **P113, sombra do viaduto no chão:** a sombra sob o tabuleiro (asfalto, zebra e chão ~38% mais escuros) ganhou penumbra: um segmento antes e um depois com a sombra em linhas alternadas, à moda 16-bit (`shadeEdge`). A sombra (viaduto, galeria e túnel de árvores) agora respeita o chão de areia e terra (`SHBCOL`), em vez de virar grama. Corrigido também o par claro/escuro das faixas nos trechos de sombra (vinha sempre "escuro"), que afetava as cores dos postes acesos e o sol da galeria.
- **P114, sombras e luzes sobre os carros (níveis 1 e 2; o Victor descartou a luz direcional, que fugiria da direção de arte):** `src/render/carLight.ts`.
  - Cada carro (jogador e oponentes) é dividido em 8 faixas da frente (topo do sprite) à traseira (base); cada faixa recebe a sombra ou a luz do segmento de pista em que aquela parte do carro está, só nos pixels do carro. Sem efeito no trecho, o carro é desenhado direto (custo zero).
  - **Sombra do viaduto:** escurece como o asfalto (38%) e a borda varre o carro ao entrar e sair.
  - **Túnel:** tom frio mais escuro (menos à noite, porque a paleta já escureceu o carro) e faixas de luz das luminárias do teto passando.
  - **Galeria:** sombra cheia no segmento da coluna e sol entre as colunas (do lado aberto), piscando no ritmo das colunas.
  - **Túnel de árvores:** manchas de sol fixas por segmento passando pelo carro.
  - **Noite:** passar sob um poste aceso clareia o carro de leve.
  - A sombra em xadrez no chão fica de fora do efeito; luzes de freio e fogo do nitro também (são luz própria).
  - **P114.1 (Victor: túnel mais forte, por ser fechado):** sombra no túnel de 40% para 55% (à noite, 22%) e luz das luminárias de 12% para 20%.
- **P115, ajustes pedidos pelo Victor:**
  - **Colunas da galeria:** agora vão do chão ao teto (passam na frente da mureta e da viga de borda), com base escura e capitel; a face da frente encosta na face interna com 1 px de sobra, sem a fresta que aparecia entre as duas.
  - **Cascata mais natural:** uma queda a cada 44 m, com largura (14 a 23 m) e posição sorteadas por trecho (`fallsGeom`); estreita na crista, abrindo até a base, com bordas irregulares; 2 ou 3 fios com rocha molhada entre eles; listras longas descendo em velocidades diferentes; espuma na crista, nas bordas e um véu de espuma na base. Para sair do paredão: borrifo (sprite `spray`, 8 m) no pé de cada queda e um riacho entre a pista e a rocha ao longo da cascata (chão de água; a água só vai até o paredão).
- **P116, cascata refeita (diagrama do Victor: formas orgânicas, encosta que continua para fora, vão protegido entre a pista e a queda):**
  - **Mureta de proteção** junto à pista (é ela que colide, como um muro); a **encosta** fica 1,7 largura de pista além da borda (`CLIFF_OFF`), com um **poço** de água no vão.
  - **Crista orgânica:** altura da encosta por ruído em três escalas (picos e selas, ~17 a 33 m), com um entalhe onde cada queda passa (`cliffH`).
  - **Volume na rocha:** manchas de rocha em quatro tons por ruído inclinado (blocos), arestas claras no alto dos blocos, musgo nas saliências, fendas finas, base úmida e mato de espessura irregular no alto (`cliffTone`).
  - **A montanha continua para fora:** nas duas pontas do trecho, o flanco da encosta segue até a borda da tela, com base de pedra e mata subindo (`cliffFlank`).
  - Quedas: uma a cada 44 m (12 a 20 m de largura), saindo do entalhe; borrifo no pé de cada uma, dentro do poço.
- **P117 (pedidos do Victor):**
  - **Água fora da pista:** entre a pista e a mureta agora é chão firme; o poço começa bem atrás da mureta (0,42 largura de pista além da borda, `POOL_IN`), escondido por ela, e a física não trata mais esse vão como água. A encosta deixou de depender do estilo do muro: é a propriedade `Segment.cliff` ('rock' ou 'sand'), desenhada por `cliffFill`.
  - **Cânion no mesmo molde da cascata:** mureta de proteção que colide + paredão de arenito afastado, com crista orgânica (~19 a 38 m), estratos ondulados em tons próximos, manchas iluminadas e reentrâncias, fendas, topo de cascalho com arbustos secos e o flanco nas pontas seguindo até a borda da tela (sem mata). Vale para os paredões do infinito (cânion e deserto).
  - **Variações de lado:** cascata e cânion de um lado ou dos dois (infinito: 30% dos dois lados); galeria aberta à esquerda ou à direita (já sorteada no infinito; na pista de testes, a seção 17 tem as duas).
  - **Ponte baixa + cascata** (`addCliff`): encosta com quedas de um lado só, o guard-rail da ponte protege; no infinito, 35% das pontes baixas do campo.
  - **Flanco das pontas:** silhueta com mais detalhe e textura de mata e pedra na escala da tela (sem as faixas diagonais).
  - **Pista de testes:** 19 CASCATA (esquerda numa curva, depois dos dois lados), 20 CANION, 21 PONTE CASCATA, 22 BOX, 23 VITRINE.
- **P118, desempenho das encostas + textura do chão (relato do Victor: 75 → 68 fps na cascata dupla e < 30 fps no cânion):**
  - **Encostas em textura pronta:** a face da pedra e do arenito é gerada uma vez (`cliffTexture`, 384×112, período de 96 m; `forestTexture` para a mata dos flancos) dentro da paleta indexada; cada coluna da tela copia uma fatia (`texCol`), com colunas de 2 a 3 px quando a encosta está perto. Antes cada pixel era calculado com ruído e mistura de cores a cada quadro.
  - **Cascata:** cores da água guardadas por paleta, tabelas da forma da queda, linhas seguidas da mesma cor viram um retângulo só.
  - **Texto do HUD:** cada letra é um glifo pronto (por cor e escala) em vez de um retângulo por pixel (~1.500 chamadas a menos por quadro). Os sprites continuam desenhando o texto pixel a pixel.
  - **Muretas de longe:** só corpo e aresta quando têm menos de 5 px de altura.
  - **Medido (mesma máquina, sem placa de vídeo):** reta ~3 ms por quadro; cascata dos dois lados 25 → ~9 ms; cânion 51 → ~7 ms.
  - **Textura leve do chão e do asfalto** (`render/groundTex.ts`, Ajustes → Gráficos → "Textura no chão e no asfalto"): detalhes presos ao mundo, só perto da câmera (somem quando a célula tem menos de ~3 px, sem chuvisco no horizonte), com cores tiradas da própria linha (sombra, postes e horário já aplicados).
    - grama: tufos escuros e pontinhos claros; areia (deserto, praia): ondulações claras e escuras e pedrinhas; terra (cânion): pedras claras e escuras e sulcos; brita das áreas de escape: pedras de dois tons;
    - asfalto: granulado, emenda transversal a cada 40 m, remendos e **marcas de freada** antes das curvas fortes (dois carros, em pontos diferentes; `Segment.skid`, gerado em `addChevrons`).
  - Pista de testes: a seção 20 CANION tem chão de terra.
- **P119, interface (início): menu principal no canvas** (`src/ui/mainMenu.ts`), a partir dos desenhos do Victor e do mockup. O menu em HTML fica guardado e escondido (`body.cmenu`).
  - **Tela:** logo FINAL DRIVE com brilho passando; painel do perfil no canto (cor do carro e nome); abas JOGAR e PERFIL (Q / E, LB / RB ou clique); painéis com o canto chanfrado; faixa de dica correndo embaixo; legenda de botões e versão.
  - **JOGAR:** cartão grande CORRIDA ÚNICA (com o carro do jogador, nas cores e na pintura escolhidas, numa pista animada) e quatro menores: TREINO LIVRE, INFINITO, PISTA DE TESTES e AJUSTES, cada um com um ícone animado. Os cartões entram deslizando em cascata; o escolhido tem borda dourada piscando e o ícone acende.
  - **PERFIL:** NOME e SOBRENOME (Enter ou clique para editar; campo escondido, funciona também com o teclado do celular) e IDIOMA (< >).
  - **Controles:** setas ou direcional, Enter / Espaço / A escolhe, Esc / B volta à tela de título, clique ou toque nos cartões. O fundo é a pista com a câmera passeando devagar.
  - **Layout relativo à resolução** (256×224 a 426×240); nomes longos quebram em duas linhas nos cartões pequenos. Textos em i18n (`mm_*`), sem acentos (a fonte do jogo não tem).
  - Os submenus (corrida única, treino) e os resultados continuam em HTML por enquanto. O teste de fumaça usa `__game.menuGo(id)` e `__game.setLang(l)`.
- **P120, menu reorganizado (pedidos do Victor):**
  - **Abas JOGAR, OPÇÕES e RECORDES.**
  - **JOGAR:** o cartão grande ficou reservado à **CAMPANHA** (trancada, com cadeado e EM BREVE; escolher faz um som e o cartão treme); menores: **CORRIDA ÚNICA**, **MULTIPLAYER** (trancado), **INFINITO** e **TIME ATTACK** (o treino livre atual, com outro nome no menu). Sem subtítulo nem carro andando; ícones em pixel art (troféu, bandeira tremulando, dois controles, ∞, cronômetro).
  - **OPÇÕES** (lista com rolagem, seções em fonte pequena): perfil (nome, sobrenome, idioma), unidades (velocidade, distância, peso), som (música, efeitos e motor, torcida, com barra), gráficos para aparelhos mais fracos (resolução, textura do chão, balizas, névoa) e AJUSTES AVANÇADOS (abre o painel F2). Cada linha usa o controle equivalente dos Ajustes, então salva e aplica do mesmo jeito.
  - **RECORDES:** melhor volta do Time Attack e da corrida única por circuito (novo `race/records.ts`, guardado no navegador em `finaldrive.records`; a demonstração não conta) e a maior distância do Infinito.
  - **Pista de testes** saiu do menu: Ajustes (F2) → Geral → ABRIR, ou tecla T no menu.
  - **Fundo** em cor sólida com listras diagonais sutis (a pista não é mais desenhada atrás do menu, o que também poupa processamento).
  - **Fonte pequena 3×5** (`render/fontSmall.ts`) na faixa de dica, na legenda de botões, na versão e nos títulos das seções; japonês cai na fonte normal.
  - Multiplayer: avaliado e adiado (decisão do Victor); a opção fica no menu, trancada.
- **P121, carro ampliado para 426×240 (pedido do Victor: redesenhar a partir do sprite atual, sem voltar ao 3D):**
  - **Nova versão `bernoullia_lm_hd` (106×53, 12 fatias)** em `art/carros/bernoullia_lm_hd/`, gerada por `tools/car-upscale.mjs` (Scale2x duas vezes + redução 3:1 por voto, com prioridade para vincos, lanternas e faróis). As 11 pinturas foram ampliadas junto.
  - **Retoque da traseira:** lanternas em 3 gomos com brilho, aba escura sob o aerofólio, difusor com aletas verticais e escapamentos redondos cromados.
  - **Troca automática pela resolução:** largura ≥ 400 px usa a versão ampliada (o carro ocupa a mesma fração da tela que o de 80×40 em 320×180); abaixo disso, a original. Trocar a resolução refaz os sprites (`setModelScale` em `render/carModels.ts`). Oponentes usam a mesma versão.
  - A tela de acerto (ainda fixa em 320×180) mostra o carro reduzido a 80×40 na prévia da pintura.
  - `tools/png.mjs`: leitura e gravação de PNG compartilhadas por `car-sheet` e `car-upscale`.
  - **Próximo:** mais detalhe nas outras fatias (laterais, cabine, bico) e, se aprovado, 426×240 como padrão, HUD e tela de acerto redesenhados para ela.
- **P122, OPÇÕES em blocos e mais respiro no menu (pedidos do Victor):**
  - **OPÇÕES** agora tem o mesmo formato de JOGAR: bloco grande **PERFIL** (cor do carro, nome, sobrenome e idioma) e quatro menores, **UNIDADES**, **SOM**, **GRÁFICOS** e **RECORDES**, com ícones em pixel art (régua, alto-falante, monitor, pódio). Escolher um bloco abre a lista dele, com o caminho no topo (OPÇÕES / GRÁFICOS); B, Esc ou clique no título voltam aos blocos. AJUSTES AVANÇADOS ficou como última linha de GRÁFICOS.
  - **A aba RECORDES saiu:** virou o bloco RECORDES dentro de OPÇÕES. O menu tem só JOGAR e OPÇÕES.
  - **Sem fade** entre as telas do menu (troca de aba e de bloco); os cartões continuam entrando deslizando.
  - **Respiro:** margens e espaços proporcionais à largura (4,5% e 2,8%: 14 e 9 px em 320, 19 e 12 px em 426), linhas das listas com 4 px entre elas, mais espaço entre as abas e dentro dos cartões. Em 320×180 os cartões pequenos ficam baixos: quando o ícone encostaria no título, ele não é desenhado (o texto vem primeiro); em 426×240 todos aparecem.
  - Dicas novas na faixa de baixo para cada bloco (`mm_dUnits`, `mm_dSound`, `mm_dGraphics`) e para as listas.
- **P123, 426×240 é a resolução padrão (decisão do Victor):** o carro ampliado (P121) passa a ser o padrão. A resolução escolhida agora fica salva no navegador (`finaldrive.res`; antes voltava a 320×180 a cada recarga). 320×180 continua como opção "leve"; eliminar as resoluções menores ainda está em aberto (Victor). Falta redesenhar para 426×240 a tela de acerto, que ainda é desenhada em 320×180 e ampliada (escala não inteira, 1,33×).
- **P124, desempenho (medição + otimizações):**
  - **Medição dentro do jogo** (`src/debug/bench.ts`; Ajustes → Geral → "Medir desempenho"): percorre as 23 seções da pista de testes com a câmera andando (3 s por seção, sem física) e mede o tempo de JavaScript do desenho (média, p95, pior) e o intervalo real entre quadros (fps e pior quadro). Roda duas vezes, com o canvas na CPU e na placa de vídeo, recarregando a página entre elas, e mostra as duas tabelas lado a lado com botão COPIAR. `?bench=cpu` ou `?bench=gpu` faz uma rodada só.
  - **Canvas na placa de vídeo** (Ajustes → Gráficos, vale ao recarregar; `?gpu=1/0`): o canvas principal era criado com `willReadFrequently`, que no Chrome deixa o desenho na CPU. A opção só é necessária para o modo de cor Mega Drive e o contador de cores do debug. Padrão: desligado até o Victor comparar os números na máquina dele.
  - **Oclusão das encostas** (`cliffCull` em `render/scenery.ts`): antes do desenho, uma passada da frente para trás marca as colunas da face e dos flancos que ficam inteiras atrás das encostas mais perto; essas colunas não são desenhadas. Resultado idêntico pixel a pixel. Medido (só o desenho, 426×240, sem placa de vídeo): cascata dos dois lados 12,4 → 3,7 ms; cânion 5,2 → 2,8 ms.
  - **Horizonte na paleta indexada** (`indexLate` em `render/indexed.ts`): as camadas do horizonte eram redesenhadas a cada troca de paleta, ~40 ms num quadro só (o 1º quadro depois da troca levava ~55 ms). Agora são desenhadas uma vez em cores-chave e só recoloridas; o 1º quadro caiu para ~5 ms. Refeitas só quando muda a resolução, a captura dos sprites ou o lado dia/noite (janelas da cidade). Idêntico pixel a pixel nos 4 horizontes em 6 paletas.
  - **Ainda pesado:** a seção do BOX (arquibancadas desenhadas polígono a polígono): ~6 ms de média e p95 de ~11 ms em 426×240. Candidata seguinte, depois dos números do Victor.
  - Observação: com "Mostrar FPS e cores" ligado, o contador de cores lê a tela inteira a cada 30 quadros (um engasgo periódico); a medição desliga isso.
- **P125, medição do Victor (Windows, Edge 158, monitor de 75 Hz, 426×240):** 75 fps cravados em todas as 23 seções, nos dois modos. Desenho de 1 a 3,6 ms por quadro em média (BOX 3,6 e CASCATA 3,0 os maiores; pior quadro 7,6 ms, de um orçamento de 13,3 ms). Na placa de vídeo o desenho ficou 10–20% mais rápido na maioria das seções, com um tranco único de 40 ms na primeira seção (preparação inicial da placa). **Decisão do Victor: canvas na placa de vídeo como padrão** (quem desligar em Ajustes → Gráficos continua na CPU). Falta medir numa máquina mais fraca (vídeo integrado, Steam Deck).

## Primeiro carro novo: Bernoullia LM Coupe (P101, pedido do Victor)
- **Pausa no núcleo do jogo:** o Victor vai fazer um playtest para colher opiniões; enquanto isso, começamos os sprites dos carros.
- **O carro:** Bernoullia LM Coupe (Bernoullia é a montadora). Cupê esportivo inspirado no Alpine A110 e no conceito GTA, no Alfa Romeo 4C, no Mole 001 e um pouco no Peugeot RCZ, preparado como GT3 ou JGTC/Super GT da era JAF-GT (antes do Class 1).
- **Caminho escolhido pelo Victor:** os dois. Modelo 3D com fatias guia e uma primeira versão das fatias já no jogo, para comparar.
- **Modelo guia v1:**
  - forma descrita por funções em Python (`tools/carro3d/`, com LEIA.md);
  - medidas: 4,45 m de carroceria (4,72 m com asa e splitter), 1,99 m de largura, teto a 1,19 m, asa a 1,37 m, entre-eixos 2,45 m;
  - elementos: para-lamas alargados com picos acima do capô, cabine em bolha, faróis ovais inclinados, entradas de ar grandes, splitter, saias, difusor, lanternas ovais horizontais, dois escapamentos, asa pescoço de cisne, faixas duplas na cor de detalhe;
  - arquivos em `art/carros/bernoullia_lm/guia/`: `.glb`, folha de vistas, fatias ampliadas com grade e paleta-chave;
  - visualizador 3D (página privada): https://claude.ai/artifact/MgR5GdMvyZprenZ4CXmc6G — gira, troca de câmera (inclusive a do jogo) e de cores.
- **Fatias no jogo:**
  - mesmo formato do carro antigo: 10 fatias de 64×32 vistas de trás e a fatia dos pneus, que agora ficam atrás das fatias 2 e 7;
  - altura achatada para 74% (estilo do jogo), para a asa caber nos 32 px;
  - cada pixel é uma letra (carroceria clara/normal/escura, detalhe claro/escuro, preto, cinza, vidro, farol, cromado, lanterna). A carroceria e o detalhe viram as cores de cada carro, então os oponentes usam o mesmo desenho com as cores deles; o tráfego civil continua com o desenho antigo;
  - as luzes de freio acendem sobre as lanternas do modelo.
- **Fluxo de arte:** o Victor redesenha `art/carros/bernoullia_lm/fatias.png` com as cores-chave e roda `npm run carros` (`tools/car-sheet.mjs`), que gera `src/data/cars/bernoullia_lm.ts`.
- **Ajustes:** "Desenho do carro (corrida)" alterna entre o Bernoullia LM Coupe (padrão) e o clássico. Fica salvo em `finaldrive.carModel`.
- **Ainda não muda:** o modelo da tela de acerto (`render/car3d.ts`) continua o antigo.
- **P101.1, acabamento estilo Top Gear 3000 (ponto A, pedido do Victor):** referência: a traseira do carro roxo do Top Gear 3000, com linhas, sombras e reflexos bem definidos.
  - **Contorno preto de 1 px** em volta do carro inteiro, em qualquer ângulo: as silhuetas das fatias são desenhadas em preto 1 px para os lados e para cima, por baixo do carro. Vale para o jogador e os oponentes (de perto).
  - **5 tons na carroceria:** reflexo (quase branco, nas bordas que espelham a luz para a câmera, como a borda da tampa traseira), claro, normal, escuro e sombra (superfícies voltadas para baixo). Letras novas `S` e `O` na paleta-chave.
  - **Linhas internas:** preto entre a carroceria e as outras partes da traseira (lanternas, difusor, escapamentos) e acima e abaixo dos vidros.
  - **Traseira:** lanternas mais altas e em barras (vermelho, linha preta, vermelho); sombra preta sob o para-choque; difusor em xadrez.
  - **Freio:** acende os próprios pixels das lanternas, em vez de um retângulo.
  - **Pendente:** o Victor avaliar e editar; depois, ponto B (modelo mais anguloso) e ponto C (fatias maiores, se precisar).

## Etapa 2 do roteiro: potência, gravidade e peso (P100, baseline aprovado pelo Victor)
- **Curva de potência (`tuning.json > potencia`):**
  - pontos [velocidade, força]: [0; 0,32], [0,1; 0,62], [0,3; 1], [0,55; 0,95], [0,8; 0,62], [1; 0,36]. Antes era uma reta de 1 (parado) a 0,4 (na máxima).
  - 0–100 km/h: 1,16 s → 1,65 s; 0–200: 2,60 → 2,75 s; 0 a 90% da máxima: 4,53 → 4,32 s.
  - Vale para o jogador e para os oponentes.
- **Gravidade (`tuning.json > gravidade`):**
  - 4 km/h por segundo a cada 1% de inclinação;
  - na descida o carro pode passar até +6% da máxima (~354 km/h), e o excesso some como depois do nitro;
  - mesma regra para os oponentes (`game/power.ts`).
- **Peso (`tuning.json > peso`):**
  - 1.100 kg para todos os carros;
  - a cada +100 kg: −4% de aceleração, −2% de volante, +2% de centrífuga, +0,5 ponto de excesso na descida e 5% mais tempo para o excesso sumir;
  - a tela de acerto mostra "PESO 1100 KG" (ou lb).
  - Com todos iguais, o peso ainda não muda nada.
- **Relevo "rampa + platô":**
  - a planta aceita `ramps` (subida com inclinação máxima, platô e descida até a altura que a pista já tinha);
  - **Victory Bay (Nuuvem), teste:** subida de 10% por 150 segmentos depois da curva 1, platô de 120 e descida de ~12% até a curva grande da direita, no lugar da crista;
  - **Infinito:** rampas de 4% a 11%, com platô (menos na praia), mais íngremes com a dificuldade.
- **Medição:**
  - Na velocidade máxima, uma subida de 6% não tira velocidade, porque a força do motor na máxima (0,36) ainda vence a gravidade. Por isso a rampa de teste ficou em 10%, e mesmo assim o carro só cai de 334 para ~327 km/h. Na descida chega a 353 km/h.
  - Para as subidas pesarem mais: `gravidade.kmhPorPorcento` em 6–8, ou baixar o fim da curva de potência.
  - Oponentes no difícil (melhor volta, sem elástico): Nuuvem 33,4 → 33,9 s; Oito 34,3 → 34,4 s. O "limite sem nitro" ficou igual (~35,9 s).
- **P100.1, relevo visível (pedido do Victor):** no P100 o relevo quase não aparecia; só se percebia pela velocidade.
  - **Causa:** no pseudo-3D, uma rampa de inclinação constante só desloca a pista inteira alguns pixels; o que se vê é a mudança de inclinação.
  - **Correção 1, rampas mais íngremes:** Victory Bay com 25% (descida de ~27%) e infinito de 10% a 28%. A gravidade caiu para 1,6 km/h/s por 1%, para manter a mesma perda de velocidade (25% × 1,6 = 40 km/h/s, como 10% × 4). As lombadas antigas passam a frear menos.
  - **Correção 2, horizonte que acompanha o relevo (`tuning.json > relevo`):** céu, montanhas e morros descem na subida e sobem na descida. São 1 px por 1% de inclinação (numa tela de 180 px), com suavização de 0,3 s.
  - **Medido:** subindo a 25%, de ~300 para ~265 km/h; descendo, até ~354. Oponentes no difícil: Nuuvem 33,7 s; Oito 34,6 s.
- **P100.2, relevo mais suave e vácuo novo (pedido do Victor):**
  - **Rampas:** Victory Bay em 16% (subida 180 segmentos, platô 60, descida 180); infinito de 7% a 18% (antes 10–28%).
  - **Gravidade gradual:** nova chave `gravidade.resposta` (0,8 s). A inclinação "sentida" pelo carro (jogador e oponentes) se aproxima da real nesse tempo, então a perda e o ganho entram aos poucos. `kmhPorPorcento` subiu para 4,5 para a subida continuar pesando.
  - **Medido:** subida de 16%, de 333 para ~300 km/h em ~2,5 s; descida de volta a 353 em ~2 s. Oponentes no difícil: Nuuvem 34,1 s; Oito 33,9 s.
  - **Vácuo (`fisica`):** alcance `vacLen` 14 → 40 segmentos (~54 m); força total até 35% do alcance (`vacCheio`) e depois enfraquece até o fim; desalinhamento aceito 0,4 → 0,5 (`vacLargura`); entra em ~1,7 s (`vacSubida` 0,6/s) e sai em ~0,8 s (`vacQueda` 1,2/s). Antes entrava em 0,5 s e só funcionava colado. O ganho (`vac`, +8%) não mudou. O controle de alcance em Ajustes vai até 80.
- **P101.2, correção urgente (relato do Victor):** parado numa subida, o carro não saía do lugar sem nitro. Na arrancada o motor tem só 32% da força (curva de potência), e a gravidade de uma rampa de 16% (72 km/h por segundo) era maior que isso.
  - **Correção (`gravidade.arrancada`, 0,4):** em baixa velocidade numa subida, o carro sempre mantém pelo menos 40% da aceleração que teria no plano. Vale até 20% da velocidade máxima e some aos poucos até 40%, então a perda de velocidade nas subidas em alta continua igual. Mesma regra para os oponentes.
  - **Medido na rampa de 16%, saindo parado:** 14, 35, 62 e 92 km/h em 1, 2, 3 e 4 s (no plano: 47, 130, 219 e 284).
- **Pendente:** recalibração pelo Victor (oponentes e folga do infinito).

## Etapa 1 do roteiro (P99)
- **Nome e sobrenome do jogador:**
  - no menu principal, dois campos de até 12 letras cada;
  - o nome completo aparece na apresentação ("PILOTO"; se for comprido, em tamanho normal) e nos resultados.
- **Adversários:**
  - nome e sobrenome, até 25 caracteres, editáveis na lista;
  - nomes padrão novos (MARCOS ALVES, LUCAS BRUNO...); perfis com os sobrenomes padrão antigos passam para eles, e nomes editados ficam;
  - nas diferenças por setor aparece a forma curta ("M. ALVES").
- **Decisões do Victor:**
  - código de 3 letras: fica para depois, ainda sem decisão;
  - números de corrida: descartados por enquanto, porque sem uso no HUD seriam só decoração.
- **Unidades (`src/core/units.ts`):**
  - três seletores independentes em Ajustes: velocidade (km/h ou mph), distância (km e m, ou mi e ft) e peso (kg ou lb);
  - decisão do Victor: as unidades não têm relação com o idioma, e o jogador combina como quiser; o padrão é o métrico; a escolha fica salva (`finaldrive.units`);
  - afeta o velocímetro, as barras da tela de acerto, a distância do infinito e o aviso de box (m ↔ ft).
- **0–100 km/h (0–60 mph):**
  - na tela de acerto, no lugar da porcentagem de aceleração;
  - simulado com a mesma conta da física e o acerto atual.
  - Hoje dá 1,16 s, porque a aceleração do jogo é de arcade. A curva de potência da etapa 2 pode trazer um número mais crível.

## Calibração em JSON (P98, etapa 0 do roteiro)
- **Onde ficam os valores:** em `src/data/tuning.json`, com uma explicação de cada grupo em `_ajuda`. Os grupos são:
  - física do jogador (os mesmos controles de Ajustes);
  - dificuldade dos oponentes;
  - elástico;
  - efeitos do acerto do carro;
  - modo infinito (trecho, nível máximo, ciclo de horário, folga de tempo, arrancada e tráfego).
- **Recarga automática:** com `npm run dev`, editar e salvar recarrega o jogo com os valores novos.
- **Ajustes → Calibração:**
  - COPIAR VALORES (no formato do arquivo, já com os controles de física);
  - APLICAR O TEXTO (JSON inteiro ou parcial; nomes e tipos inválidos são ignorados e avisados; fica salvo no navegador em `finaldrive.tuning`);
  - VOLTAR AO ARQUIVO.
- **No código:** `src/core/tuning.ts` (objeto `T` com os valores em uso). O comportamento é idêntico ao do P97.2 com os valores padrão.
- **Desde o P98, Claude trabalha direto na pasta do Victor** (`F:\FINAL DRIVE\final-drive`, Windows, com Git e GitHub Desktop, repositório privado). O Victor roda `npm run dev` e revisa e faz os commits no GitHub Desktop.

## Carros em polígonos na pista: testado e descartado (P97 → P97.1)
- **O teste:** no P97, os carros da pista foram gerados a partir do modelo da tela de acerto, desenhado de trás em vários ângulos, e a tecla G alternava com os carros em camadas.
- **Decisão do Victor:** não gostou do resultado na pista. O código foi retirado no P97.1 e a pista segue com os carros em camadas.
- **O modelo 3D fica na tela de acerto.**
- **Fluxo combinado:**
  1. o Victor manda referências de carros;
  2. Claude monta modelos 3D com base nelas;
  3. o Victor usa os modelos como guia para desenhar os sprites em camadas (sprite stacking).
  - Assim a tela de acerto e a pista ficam com o mesmo carro.
  - Ideia de Claude: exportar do modelo as fatias no formato dos carros em camadas do jogo, como guia de desenho.
- **Câmera da tela de acerto (P97.1, pedido do Victor):**
  - trocar de vista (lado ↔ 3/4) gira a câmera em volta do carro, com aceleração e frenagem suaves, em vez de cortar;
  - LARGAR/COMECAR sai sempre na vista 3/4: se estiver de lado, a câmera gira primeiro e só então o carro arranca;
  - durante a saída, a câmera continua girando um pouco, acompanhando o carro.
- **P97.2 (ajustes do Victor):**
  - a câmera gira em 0,4 s (era 0,6 s);
  - o carro sai em 0,9 s até a transição (era 1,15 s), indo mais longe;
  - o som de passagem foi encurtado junto;
  - ao largar, só a câmera vai para 3/4: a opção VISTA do menu não muda.

## Placas sem marcas (P96.1, pedido do Victor)
- **Por enquanto, nada de Nuuvem, spawnd, Critical Leap ou Jed1 nas placas, faixas e portais.**
- **Arte com marcas:** a folha editada (`objetos.png`) foi guardada em `art/marcas/`, fora do jogo e do `jogar.html`. O LEIA.md da pasta explica como religar: copiar o arquivo para `public/sprites/` e trocar `USE_BRAND_SHEET` para `true` em render/sprites.ts.
- **Placas novas, com logos genéricos desenhados por código e sem texto:**
  - código de barras com cunha vermelha, no estilo das pinturas de F1 dos anos 90;
  - asa branca sobre vermelho;
  - bandeira quadriculada com setas;
  - TURBO.
  - Um primeiro anel amarelo com faixa lembrava o símbolo do metrô de Londres e foi trocado pela bandeira.
- **Faixas dos muros e arquibancadas:** código de barras, setas, FINAL DRIVE e TURBO.
- **Portal de luzes:** códigos de barras dourados.
- **Continua com o nome:** o circuito se chama "Nuuvem". Dá para renomear se o Victor quiser.

## Idiomas (P96, pedido do Victor)
- **Idiomas:** português, inglês e japonês.
- **Onde escolher (escolha do Victor):** botões PORTUGUÊS / ENGLISH / 日本語 no menu principal e um seletor em Ajustes.
  - O primeiro idioma vem do navegador: japonês, português, ou inglês para os demais.
  - A escolha fica salva (`finaldrive.lang`).
  - A troca vale na hora, inclusive com o jogo aberto.
- **O que foi traduzido (escolha do Victor: tudo que o jogador vê):**
  - menus em HTML;
  - HUD e avisos da corrida (volta, setores, vácuo, box, combustível, lugar);
  - modo infinito, com paisagens e checkpoints;
  - tela de acerto, com descrições, barras e os nomes das 32 cores;
  - box e menu do box;
  - resultados;
  - pórticos de LARGADA e CHEGADA na pista. São sprites: a troca de idioma refaz a captura da paleta indexada.
  - Ficam em português: a janela de Ajustes do protótipo (física e debug), a pista de testes e a campanha antiga.
- **Japonês no jogo (escolha do Victor):** fonte de pixel Misaki Gothic 8×8, de Num Kadoma, com licença de uso livre, inclusive comercial (`tools/fonts/misaki-LICENSE.txt`).
  - O texto mistura as duas fontes: letras e números na fonte 5×7 do jogo, kana e kanji na 8×8.
  - O arquivo gerado traz só os ~240 caracteres usados.
  - Nas telas em HTML o japonês usa a fonte do navegador.
- **No código:**
  - todas as frases ficam em `src/core/i18n.ts`, com as três versões por chave;
  - `t('chave', ...)` devolve a versão do idioma atual;
  - as chaves `h.*` são das telas em HTML, ligadas por `data-i18n` no index.html;
  - em inglês os lugares usam ordinal (1ST, 2ND...).
- **Traduções:** feitas por Claude. Vale uma revisão de alguém nativo, principalmente no japonês.

## Tela de acerto (P95, pedido do Victor)
- **Quando aparece:**
  - na corrida única, depois do menu (LARGAR);
  - no treino, depois do menu (COMECAR);
  - no box do treino, pela opção ACERTO DO CARRO.
  - Escolha do Victor. O modo infinito usa sempre o carro padrão, para os recordes serem comparáveis.
- **Ajustes (escolha do Victor):** cada um tem 5 posições, de -2 a +2, com 0 como padrão. O acerto fica salvo no perfil, no navegador.
  - **Downforce:** cada passo dá 8% menos força centrífuga e 3% mais força no volante, ao custo de 2% de velocidade máxima.
  - **Combustível (mapa):** cada passo dá 6% de aceleração e 1,5% de velocidade máxima, com 20% mais consumo. Do lado econômico, o consumo cai 17% por passo.
  - **Nitro (força × duração):** cada passo dá um jato 15% mais forte (empurrão e quanto passa da máxima) e 12% mais curto.
  - Os valores são iniciais, de Claude, para calibrar jogando. Ficam em `setupK` (game/setup.ts).
  - Os efeitos valem só para o jogador. O ritmo dos oponentes continua medido pela velocidade máxima padrão.
- **Tela (desenhada no canvas, 320×180):**
  - **Menu à esquerda:** DOWNFORCE, COMBUSTIVEL, NITRO, COR PRINCIPAL, COR DETALHES, VISTA, o botão de seguir e VOLTAR.
  - **Carro:** em polígonos chapados, no estilo Super FX / Stunt Race FX. O mesmo modelo serve para qualquer ângulo.
    - O Victor pediu para comparar a vista de lado e a de 3/4 de frente. A troca é pelo item VISTA ou pela tecla V.
    - **Peça em destaque, piscando em amarelo com contorno:** asas (downforce), grelha e entrada de ar do motor (combustível) e escapamentos com chama azul (nitro).
  - **Régua do ajuste:** com os extremos nomeados (VELOCIDADE ↔ CURVA, ECONOMIA ↔ POTENCIA, DURACAO ↔ FORCA) e descrição de 3 linhas.
  - **Barras de atributos:** velocidade máxima (km/h), aceleração, curva, força do nitro (km/h), duração do nitro (s) e economia (duração do tanque em s).
    - Um traço branco marca o carro padrão.
    - O ganho aparece em verde e a perda em vermelho, também no número.
  - **Cores:** paleta de 32 cores no estilo 16-bit, com cor principal (carroceria) e cor dos detalhes (aerofólio e faixas). As 10 cores antigas mantêm o índice.
    - A cor dos detalhes também aparece no aerofólio do carro na corrida.
    - A escolha de cor saiu do menu principal.
  - **Controles:** setas, Enter e Esc; controle (direcional, A, B); toque ou clique nos itens, na régua e nas cores.
- **Saída:** o carro arranca e sai da tela, com chama no escapamento e som de passagem sintetizado. O som tem motor com efeito Doppler, vento e vai da esquerda para a direita. Depois vem a transição em persianas e a corrida começa. Saindo para o box não há passagem.
- **Box no treino (pedido do Victor):**
  - entrar na faixa do box sempre para o carro, mesmo com combustível e pneus desligados;
  - parado, abre o menu: SO COMBUSTIVEL, PNEUS E COMBUSTIVEL, ACERTO DO CARRO e SAIR;
  - o acerto abre a tela de acerto e volta para o mesmo menu (VOLTAR AO BOX);
  - o tempo parado no menu conta na volta.
- **Corrida única:** o box continua como antes, sem menu, com troca de pneus obrigatória.

## Paleta indexada e engasgos (P93–P94, relato e pedido do Victor)
- **Causa medida no P93:** cada troca de paleta (horário) custava 14–17 ms num quadro só, quase tudo para redesenhar os sprites (~12 ms).
- **P94, paleta indexada:** os sprites são desenhados uma única vez, com "cores-chave" no lugar das cores da paleta; cada pixel guarda o número de uma entrada (130 entradas, ~512 mil pixels em 209 imagens). Trocar de horário recalcula a tabela e reescreve os pixels, sem desenhar nada: ~1,8 ms para os sprites e ~3–4 ms para a troca inteira.
  - Conferido: idêntico pixel a pixel ao jeito antigo em 5 horários (só 1 nível de arredondamento em 3 placas da folha no entardecer).
  - O infinito voltou a ter transição de horário fina: 48 passos por trecho do caminho de cores.
- **Ainda visto nos testes:** picos isolados no navegador sem placa de vídeo, também sem troca de paleta. Falta o Victor confirmar jogando.
- **P94.1:** na introdução do infinito o carro parecia dar ré, porque a câmera ficava presa no começo da pista. A largada ganhou 30 segmentos de reta atrás do carro.

## Modos
- **Corrida única:** circuito (Nuuvem ou Oito), 1–99 voltas, 0–19 oponentes, dificuldade, elástico, horário, consumo e desgaste; você larga em último; minimapa com os carros. Desde o P95, LARGAR passa pela tela de acerto.
- **Treino livre (menu próprio desde o P90):**
  - sem oponentes e sem limite de voltas;
  - volta atual, melhor e última;
  - diferença para a melhor volta em cada divisa de setor (P84);
  - opções: circuito, ponto de partida (largada, setor 2 ou setor 3), fantasma da melhor volta, consumo, desgaste e nitro cheio a cada volta;
  - R recomeça do ponto de partida;
  - o fantasma refaz a melhor volta, translúcido;
  - a melhor volta fica guardada por circuito enquanto a página estiver aberta;
  - desde o P95, COMECAR passa pela tela de acerto, e o box tem menu.
- **Modo infinito (P92):**
  - **Pista:** trechos de 1.900 segmentos gerados à frente do carro, cada um terminando num checkpoint, com trechos especiais.
  - **Paisagens (P93):** campo, praia (com mar), cânion e deserto. Trechos especiais nunca dividem espaço com outros objetos, e os muros não têm patrocínio.
  - **Dificuldade:** sobe até o 10º checkpoint.
  - **Tempo:** a folga cai de 1,10 a 0,95 do tempo de referência (P93).
  - **Tráfego civil:** de 7 a 27 carros.
  - **Horário:** o ciclo de horário dura 16 checkpoints.
  - **Recorde:** salvo no navegador.
  - **Acerto:** usa o carro padrão.
- **Pista de testes (debug):** 23 seções. B leva ao box e V à vitrine de objetos.
- **Campanha antiga (guardada):** abre com `?campanha=1` no endereço.
- **Menu principal:** Enter abre a corrida única, com o circuito Nuuvem ao fundo. Desde o P95 o menu tem só o nome; a cor foi para a tela de acerto.

## Horário (P89)
- Na corrida única: dia, entardecer, noite, dia → entardecer, entardecer → noite ou noite → dia. A mudança vai de 8% a 92% da corrida, em 24 passos por trecho.
- `TOD_PATHS` em render/palette.ts define as sequências.

## Box e estratégia (decisão do Victor)
- **Corridas curtas:** nas pistas iniciais não é para precisar parar no box.
- **Campanha:** corridas mais longas, com a parada no box como estratégia.
- **Corrida única:** o jogador configura consumo e desgaste.

## Tamanho das voltas (decisão do Victor)
- **Pistas iniciais (P82):** volta de 30–40 s.
- **Tempos do Victor no Nuuvem (P87):** 33,2–33,5 s; melhor volta 32,86 s, com vácuo.
- **Oponentes no P88:**
  - difícil: 33,4–35,3 s no Nuuvem e 34,3–35,9 s no Oito;
  - médio: ~34,6–36,6 s e ~36,1–37,8 s;
  - fácil: ~36,9–39,0 s e ~37,8–40,5 s.
- **Pistas maiores:** menos retas e mais curvas.
- **Reta principal:** ~380 segmentos antes da linha, por causa do box.

## Circuitos desenhados pela planta
- **Formato:** polígono fechado visto de cima. Cada vértice tem x, y, raio, altura e, opcionalmente, um raio final. A volta sempre fecha e o minimapa é exato.
- **Escala e setores:** a escala encurta só as retas. Os setores ficam em `sectors` (padrão 1/3 e 2/3).
- **Raios:**
  - 15–25 = curva fechada;
  - 30–60 = curva média;
  - 120 ou mais = curva rápida;
  - raio 0 marca só relevo.
- **Tipos de trecho:**
  - largura, túnel, brita, água;
  - ponte rente à água e ponte alta estaiada;
  - viaduto;
  - muro com patrocínio, muro liso e paredão de arenito, paredão de pedra;
  - grampo e arquibancadas.
- **Pista em 8:** o cruzamento é detectado sozinho: a primeira passagem vai por baixo do viaduto, a segunda sobe a rampa.
- **Circuitos:**
  - Nuuvem (P82): 17 vértices, escala 0,85, 2.505 segmentos;
  - Oito (P81/P82): 12 vértices, 2.658 segmentos.

## Valores padrão definidos pelo Victor
- **Combustível e pneus:**
  - tanque: 300 s;
  - pneus: 300 s;
  - desgaste extra: 1,25×;
  - aderência perdida no fim: 0,25.
- **Elástico:** Leve 0,15 · Médio 0,35 · Forte 0,7.
- **Nitro:** a recarga espera 2 s depois do uso (P82).
- **Vácuo (P100.2):** +8%, alcance de 40 segmentos, força total até 35% do alcance, entra em ~1,7 s (falta avaliar).
- **Oponentes:** habilidade nas curvas no difícil de 1,10–1,17 (aprovado no Nuuvem).
- **Infinito:** folga de 1,10 → 0,95 (para calibrar).
- **Acerto (P95):** valores iniciais de Claude, para calibrar. Ficam em `setupK`.

## Sistemas
- **Oponentes:**
  - traçado, frenagem, ultrapassagem, nitro, vácuo, colisões, combustível, pneus e box;
  - dificuldade aprovada no Nuuvem; falta avaliar o Oito;
  - elástico de até +12% × força atrás e −10% × força à frente.
- **Vácuo (P85):** até +8% na velocidade máxima, com som (P91).
- **Diferenças por setor:** na corrida (P83) e no treino (P84).
- **Nitro (P82):** acionamento imediato; ao soltar, a recarga espera 2 s.
- **Batida por trás:** rebote; quem bate fica com no máximo 82% da velocidade do carro da frente.
- **Box:** troca de pneus obrigatória na corrida única; no treino, menu de opções (P95).
- **Cenário:** som da torcida provisório (crowd.wav do Max Downforce, licença a confirmar).
- **Perfil:** nome, cor principal e cor dos detalhes (32 cores), acerto e nomes dos adversários, salvos no navegador.

## Pendências / ideias
- **Modelos 3D a partir das referências do Victor**, como guia para os sprites em camadas; talvez um exportador de fatias.
- **Idiomas:** revisão das traduções por falantes nativos (inglês e japonês); traduzir também os Ajustes, se fizer sentido.
- **Calibrar jogando:**
  - acerto (P95): se cada ajuste vale a pena, por pista, e se o mapa forte vira escolha óbvia com o consumo desligado;
  - qual vista do carro fica melhor na tela de acerto (lado ou 3/4).
- **Infinito:**
  - calibrar a folga de tempo e confirmar se os engasgos sumiram;
  - pista do dia com ranking, viaduto, tráfego que muda de faixa, mais paisagens e descarte de segmentos antigos.
- **Acerto, próximos passos possíveis:**
  - giro do carro na tela (turntable);
  - o carro do box visto de cima com a cor dos detalhes;
  - pneus de chuva quando houver chuva;
  - peças de P&D que ampliam a faixa de cada ajuste (carreira).
- **Com a paleta indexada:** luzes piscando, água animada e relâmpagos.
- **Código:** separar o estado `ST` por área.
- **Campanha e editor:**
  - nova campanha (final-drive-ideias.md);
  - editor de planta.
- **Avaliar jogando:** a dificuldade no Oito e o vácuo.
- **Oponentes:** estilos diferentes.
- **Arte e som:** arte editável de arquibancada e garagens; som definitivo da torcida.
