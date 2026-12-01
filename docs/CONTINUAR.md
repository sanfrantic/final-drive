# Final Drive — como continuar (leia primeiro)

Documento de passagem para uma conversa nova com o Claude (inclusive em outra conta), escrito em 30/11/2026, no
**Protótipo 128** (versão 1.0.39; atualizado no P134, versão 1.0.45). Ele junta o que estava só no contexto das conversas: como trabalhamos, onde fica
cada coisa, as decisões do Victor e o que vem a seguir.

**Ordem de leitura:** este arquivo → `roadmap.md` (decisões de produto e ordem de trabalho) → o topo de `status.md`
(o que existe; o histórico completo vai do P79 ao P134) → `guia-de-estilo.md` → `ideias.md` quando o assunto for campanha.

---

## 1. Como trabalhamos

- **Pasta do projeto:** `F:\FINAL DRIVE\final-drive` (Windows), repositório Git privado no GitHub. O Victor roda
  `npm run dev`, revisa e **faz os commits ele mesmo** no GitHub Desktop. O Claude nunca faz commit nem push.
- **No Cowork:** abrir a tarefa pelo app desktop, ligada a este computador, e conectar essa pasta.
- **Entrega de arquivos (sem sobrescrever o que o Victor mudou):**
  1. ler do computador do Victor os arquivos que serão alterados e anotar o horário de modificação de cada um;
  2. comparar com a última versão entregue (ignorando `\r`); se forem diferentes, o Victor mexeu: juntar as mudanças
     antes de seguir;
  3. gravar de volta no computador exigindo o mesmo horário de modificação (se o arquivo mudou no meio, a gravação é
     recusada);
  4. cada entrega é um "Protótipo N" (P135 é o próximo): subir a versão do `package.json`, registrar em `docs/status.md`
     e atualizar o `jogar.html` (`npm run build:file`).
- **O Claude não apaga arquivos** no computador do Victor; quando algo precisa sair, ele avisa e o Victor apaga.
- **Antes de entregar:** medição de desempenho do que foi mexido (ver a regra em 2), `npm run build`, `npm test` (30 verificações), `node tests/paleta.mjs` (tudo com
  `"diferentes": 0`) e capturas de tela das partes mexidas (Playwright, mostradas ao Victor).
- **Na conta nova (Claude na nuvem, ligado ao PC do Victor):** o Claude copia o código (sem `node_modules` e sem a
  arte) para a área de trabalho dele, roda `npm ci`, os testes e as capturas lá, e grava de volta só os arquivos mudados.
  O Playwright não consegue baixar o navegador dele por lá; usa o Chromium que já vem instalado, apontando
  `PLAYWRIGHT_BROWSERS_PATH` para uma pasta com atalhos `chromium-<revisão>` e `chromium_headless_shell-<revisão>`.
- **Português** em tudo: conversa, comentários do código, documentos e commits sugeridos.

## 2. Preferências do Victor

- **"Responda antes"** = responder e esperar; não mexer em nada até ele confirmar.
- **Construir já otimizado (regra do Victor, 01/12):** tudo nasce com o melhor desempenho possível e a máxima
  qualidade, em vez de fazer primeiro e otimizar depois (evitar retrabalho como o do P134). Ao implementar qualquer
  coisa: pensar no custo por quadro desde o desenho da solução, **medir** antes de entregar (tempo por quadro no trecho
  ou na tela afetada, com o pior caso: noite, muitos carros, carro colado na câmera, 426×240) e comparar com a versão
  anterior; informar os números na entrega. Se a solução otimizada não for simples, ou se desempenho e qualidade
  entrarem em conflito, **parar e analisar o caso junto com o Victor** antes de construir.
- Antes de mudanças grandes ou ambíguas, perguntar; depois de decidido, fazer sem pedir de novo.
- **Nada de marcas ou logos reais** nas placas, carros e telas (a arte com marcas está guardada em `art/marcas/`).
  Os carros são inspirados em referências, nunca réplicas. Logos do estúdio e do jogo: o Victor vai desenhar
  (`art/logos/LEIA.md`).
- **Pinturas (liveries) só com 2 cores** (principal e detalhes).
- **Luz nos carros:** só os níveis 1 e 2 (sombra/luz por trecho, `render/carLight.ts`). Luz direcional dinâmica foi
  descartada por fugir da direção de arte.
- Visual 16-bit "realista" (Top Gear 2/3000, Lotus II RECS): ver `guia-de-estilo.md`.
- Revisão de design: o Victor revisa as telas no **FigCraft** (https://github.com/storytold/figcraft), um programa próprio
  de design de interface no estilo do Figma (não é plugin do Figma), com os stills de `art/telas/`. Ele se liga ao Claude
  por MCP local: `figcraft-cli mcp --attach 7979`, com o app aberto com `figcraft --control 7979`, configurado no Claude
  Desktop. O fluxo proposto: o Claude monta o arquivo de revisão (stills em frames de 426×240 e a paleta como
  variáveis), o Victor ajusta e anota, e o Claude lê as mudanças e aplica no código do canvas.
  - **Arquivo de revisão:** `F:\pseudo3D\FINAL DRIVE UI and HUD.figcraft` (o executável fica em
    `F:\ArtCraft\FigCraft\`). Páginas: "Page 1" (do Victor), "Revisão P130 — telas" (36 stills em 8 seções, imagem
    trancada no fundo de cada quadro) e "Paleta do jogo (dia)" (61 cores de `P`, ligadas à coleção de variáveis
    "Final Drive — paleta"; arquivos de origem em `art/telas/figcraft/`). Os stills ficam embutidos: depois de um
    `npm run telas` novo, trocar com `image.replace`.
  - **Sempre salvar** o arquivo no FigCraft (`save_file`) ao terminar de mexer nele, e avisar o Victor (pedido dele).
  - O Victor pode deixar comentários do FigCraft presos às telas; o Claude lê com `comment.list`.

## 3. Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | jogo em desenvolvimento (recarrega sozinho) |
| `npm run build` / `npm run typecheck` | build em `dist/` / checagem de tipos (modo estrito) |
| `npm test` | teste de fumaça com Playwright sobre o `dist/` (rodar o build antes) |
| `node tests/paleta.mjs` | sprites da paleta indexada idênticos ao desenho direto, em 5 horários |
| `npm run roteiro` | partida simulada sempre igual, comparada quadro a quadro entre duas versões |
| `npm run build:file` | `jogar.html`: o jogo inteiro num arquivo (abre com dois cliques) |
| `npm run carros` | converte `art/carros/<id>/fatias.png` em `src/data/cars/<id>.ts` |
| `npm run telas` | stills de todas as telas em `art/telas/1x` e `4x` |
| `node tools/build-jp-font.mjs` | refaz a fonte japonesa depois de textos novos em japonês |
| `node tools/car-upscale.mjs <id> <novo>` | amplia um carro (base para retoque; sobrescreve o destino) |

Atalhos no endereço: `?abertura=0` (pula a abertura), `?debug=1`, `?gpu=1/0`, `?bench=cpu|gpu`, `?campanha=1`.
Teclas: F2 abre os Ajustes de desenvolvimento; T no menu abre a pista de testes.

## 4. Regras técnicas que quebram fácil

- **Paleta indexada** (`render/indexed.ts`): sprites são desenhados uma vez com cores-chave e recoloridos por tabela a
  cada horário. Em sprites, usar só cores de `P` e `mixHex` (que passa por `CAP.mix` durante a captura); nada de ler e
  reescrever pixels depois. Imagens montadas depois da captura entram com `indexLate` (é assim com os horizontes).
  Conferir com `node tests/paleta.mjs`.
- **Unidades do mundo:** 200 = 1 m; 1 segmento = 1 m; `ROAD_W` 1100 = meia largura da pista; câmera `CAM_H` 800.
- **Resolução:** padrão **426×240** (salva em `finaldrive.res`); 320×180 é a opção "leve" (as menores ainda existem;
  eliminar está em aberto). Com largura ≥ 400 o carro usa `bernoullia_lm_hd` (106×53); abaixo, `bernoullia_lm` (80×40).
- **Canvas na placa de vídeo** por padrão (`gpuCanvas` em `core/config.ts`).
- **Textos:** todos em `core/i18n.ts` (pt, en, ja), **sem acentos** nas telas do canvas (a fonte do jogo não tem);
  fontes 5×7 (`render/font.ts`), 3×5 (`render/fontSmall.ts`) e Misaki 8×8 para japonês (`render/fontJP.ts`, gerada).
  A fonte não tem parênteses.
- **Telas no canvas:** peças comuns em `ui/widgets.ts` (painel chanfrado, listas `Row`, campo de texto escondido,
  legenda, controle). Cada tela lê teclado, controle, mouse e toque sozinha. HTML só no painel F2, no painel da pista de
  testes e na campanha antiga.
- **Importações circulares:** arrays no nível do módulo que guardam funções de outro módulo devem usar `() => f()`
  (já quebrou o menu uma vez).
- **Ganchos de teste** em `window.__game` (`main/boot.ts`): `menuGo`, `setLang`, `raceSet(circuito, oponentes, quali)`,
  `raceGo`, `dlg`, `gp`, `cars`, `keys`, `binds`…
- **Cores do mundo por pista:** não mudar `ST.P_DAY` direto para o cenário; usar o ambiente (`applyAmbient(id, horário)`).
  O carro do jogador e a interface não entram no ambiente. Zebras da pista usam `curbW`/`curbR` (mudam por pista);
  `rumW`/`rumR` são da interface, placas e balizas e não mudam.
- **Interface por cima do jogo** (HUD, pausa, resultados, menus, acerto): desenhar dentro de `withUI` (`render/ambient.ts`),
  que usa as cores de dia neutras; nunca com a paleta do horário ou da pista.
- **Desempenho (P134):** nada de laços com um `fillRect` por pixel a cada quadro em áreas grandes (xadrez, listras):
  gerar uma imagem pronta e desenhar com `drawImage`. Quadros à parte (`carLight.ts`) ficam do tamanho da tela. A pausa
  guarda o fundo escurecido e não desenha a pista enquanto estiver aberta.
- **Comandos:** nada de ler teclas ou botões de pilotagem, pausa ou recomeçar direto; usar `input/binds.ts` (`kbIs`,
  `padDown`, `padActionEdges`). O controle tem um leitor só para pausa e recomeçar (`padRaceButtons`).

## 5. Mapa do código (`src/`)

- `core/`: configuração, estado global `ST`, tipos, i18n, unidades, calibração (`data/tuning.json`).
- `game/`: laço (`loop.ts`), física, câmera, box, acerto, potência/gravidade.
- `race/`: oponentes (`ai.ts`, inclui `makeRoster`, `simFlyingLap`), regras, fantasma, recordes, **qualificação** (`quali.ts`).
- `track/`: planta dos circuitos (`plan.ts`) e montagem da pista (`build.ts`: túneis, galerias, encostas, áreas de escape…).
- `render/`: pista, cenário (`scenery.ts`, o maior), sprites, placas, objetos, horizontes, HUD, carros em fatias,
  luz nos carros, textura do chão, paleta e paleta indexada.
- `modes/`: infinito e pista de testes (23 seções). `ui/`: abertura, menu principal, telas de corrida, acerto, perfil.
- `debug/bench.ts`: medição de desempenho (Ajustes → Geral → "Medir desempenho").
- `art/`: carros (fatias, pinturas, guia 3D), logos, marcas guardadas, stills das telas. `tools/`: conversores e capturas.

## 6. Decisões já tomadas (resumo; detalhes em `roadmap.md` e `status.md`)

- Produto completo (não promocional); pista "Nuuvem" será renomeada **Victory Bay** (já no jogo como nome exibido).
- Menu: JOGAR (CAMPANHA trancada, CORRIDA ÚNICA, MULTIPLAYER trancado, INFINITO, TIME ATTACK) e OPÇÕES em 6 blocos
  iguais (PERFIL, CONTROLES, SOM / GRÁFICOS, UNIDADES, RECORDES). Pista de testes só no debug. Abertura: logos → título → demonstração.
- Multiplayer avaliado e adiado (a opção fica no menu, trancada).
- Qualificação: volta lançada única com tempos simulados dos rivais; pular = largar em último. Na campanha: dinheiro
  pela pole, clima próprio e acerto separado (ainda não feitos).
- Ambiente por pista (P131): paleta de dia, ajustes de entardecer e noite, céu e horizonte por circuito
  (`render/ambient.ts`); cada pista tem um horário padrão (o da campanha, marcado ao escolher a pista), mas todos os
  horários ficam disponíveis. Infinito e pista de testes usam o ambiente neutro. P132: zebras por pista (Victory Bay
  azul e branco, Oito preto e branco, neutro vermelho e branco) e névoa própria (`haze`, ligada no Oito).
- Comandos (P130): 7 ações remapeáveis (pilotagem, pausa e recomeçar o Time Attack), 2 teclas e 2 botões cada, no
  bloco CONTROLES de OPÇÕES (6 blocos iguais). Menus, analógico e Esc ficam fixos.
- Recordes (P129): por circuito, Time Attack, volta da qualificação, volta em corrida e tempo total (este por número
  de voltas). A volta da qualificação nunca conta como volta de corrida.
- Executável de PC: empacotar com Electron quando chegar perto de uma versão jogável; reescrever em outra linguagem só
  com consoles no plano ou se uma máquina fraca não passar de 60 fps (ver `roadmap.md`).
- Desempenho medido no PC do Victor: 75 fps cravados em todas as seções (desenho de 1 a 3,6 ms por quadro).

## 7. Próximos passos (em ordem)

1. **Revisão de design de todas as telas** pelo Victor no FigCraft (36 stills em `art/telas/`, com as da qualificação
   desde o P129 e as de CONTROLES desde o P130); depois aplicar no jogo.
2. **Carro HD:** retocar as outras fatias de `art/carros/bernoullia_lm_hd/` (só a traseira foi retocada); o
   `fatias.png` de lá é o original agora.
3. **Resoluções menores:** decidir se saem (simplifica HUD, acerto e carro). O HUD ainda é o mesmo de antes.
4. **Logos** do estúdio e do jogo (Victor) em `public/sprites/logo_estudio.png` e `logo_jogo.png`.
5. **Pendências antigas:** apagar `art/carros/bernoullia_lm_80`, `bernoullia_lm_96` e `src/data/cars/bernoullia_lm_80.ts`
   / `_96.ts` (Victor); o modelo 3D da tela de acerto não é o Bernoullia; renomear "Nuuvem" no código; recalibrar
   oponentes e infinito; licenças de `crowd.wav` e `music.mp3`; revisão nativa das traduções.
6. **Roteiro de produto:** etapa 3 (chuva e pneus de chuva), 4 (endurance), 5 (Mystery Cup) e a campanha/carreira.
7. Executável (Electron) e medição numa máquina fraca / Steam Deck, quando fizer sentido.

## 8. O que ficou na conta antiga do Claude

- Docs do projeto "[SQD] Pseudo 3D Racing Game": `final-drive-status`, `-roadmap` e `-ideias` são cópias de `docs/`.
- Páginas privadas: o guia de estilo (agora em `docs/guia-de-estilo.md`), o visualizador 3D do Bernoullia (o modelo
  está em `art/carros/bernoullia_lm/guia/bernoullia_lm.glb`; dá para publicar de novo) e a página do protótipo
  (substituída pelo `jogar.html`).
