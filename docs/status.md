# Final Drive — status do protótipo

Última versão: **Protótipo 98** (28/11/2026)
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
- **Pista de testes (debug):** 18 seções. B leva ao box e V à vitrine de objetos.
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
- **Vácuo:** +8%, alcance de 14 segmentos (falta avaliar).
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
