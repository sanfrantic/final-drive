# Final Drive — roteiro de produto (29/11/2026)

## Decisões do Victor
- **Produto completo:** o Final Drive deixou de ser um jogo promocional e vai ser um produto completo. Por isso entram no critério:
  - licenças: confirmar ou trocar crowd.wav e music.mp3;
  - marcas: nada de marcas reais; os carros são inspirados nas referências, não réplicas;
  - plataformas a definir;
  - salvamento com versões;
  - acessibilidade;
  - revisão nativa das traduções.
- **Ambiente e horário por pista (P131):** cada pista tem cores e céu próprios (como no Top Gear 2) e um horário padrão, que é o da campanha e vem marcado na corrida única e no Time Attack; o jogador pode correr em qualquer horário em qualquer pista. As pistas serão refeitas no editor de pistas, junto com os ambientes. P132: diferenças mais fortes entre as pistas, inclusive na cor das zebras (vermelho, azul ou preto conforme o esquema da pista) e numa névoa própria.
- **Comandos remapeáveis (P130):** pilotagem, pausa e recomeçar o Time Attack, com 2 teclas e 2 botões por ação, num bloco próprio em OPÇÕES (6 blocos do mesmo tamanho). Também conta para a acessibilidade.
- **Nome da pista:** a pista "Nuuvem" vai se chamar **Victory Bay**. A troca ainda não foi feita, a pedido do Victor.
- **Pipeline:**
  - calibração em JSON, com copiar e colar na tela de Ajustes;
  - projeto local com Git e `npm run dev`;
  - fluxo de arte com paleta mestre para Aseprite e Photoshop;
  - atalhos no endereço;
  - tecla para copiar o estado do jogo;
  - entregas agrupadas;
  - status mais enxuto.

## Ideias avaliadas (29/11)
Tamanho do trabalho: P = pequeno, M = médio, G = grande.

1. **Nome e sobrenome do piloto (P)**
   - Nome completo na apresentação e nos resultados; código de 3 letras no estilo da F1 nas diferenças e posições.
   - Base de uma "ficha do piloto" (equipe e habilidade depois).
2. **Chuva e pneus de chuva (G)**
   - Menos aderência no molhado.
   - Pneus escolhidos no acerto e trocados no box; os oponentes decidem quando trocar.
   - Paleta de chuva (um horário novo), gotas, spray e som.
   - **Clima:** na campanha, uma previsão por evento definida pelo design e sorteada na largada, mostrada antes da escolha de pneus. Na corrida única: seco, chuva ou variável. A chuva começa e para aos poucos.
3. **Endurance com troca de pilotos (M)**
   - Cada carro rival tem uma lista de pilotos com habilidades diferentes; troca a cada parada (o do jogador não troca).
   - Ranking com equipe e pilotos.
   - Usa a ficha do piloto, o box, o horário que muda e a chuva.
4. **Mystery Cup (G)**
   - Série de corridas em circuitos fechados gerados pela planta, com semente compartilhável.
   - Precisa respeitar os limites do pseudo-3D: curvas de até ~120°, reta do box e cruzamento a 90°.
   - Fazer depois das subidas.
5. **Curva de potência (P)**
   - Hoje a aceleração cai em linha reta de 100% (parado) a 40% (na máxima).
   - Proposta: uma curva por pontos no JSON, ligada também ao som do motor.
6. **Subidas e descidas longas com gravidade (M)**
   - Hoje a inclinação só mexe na suspensão.
   - Gravidade nas subidas e descidas; na descida o carro passa um pouco da máxima (~+5%).
   - Mesma regra para os oponentes.
   - Relevo "rampa + platô" na planta e no gerador do infinito.
7. **Peso do carro (P, depois do 6)**
   - Leve: acelera e vira melhor. Pesado: mais embalo na descida e mais força nas batidas.
   - Característica do carro e peças de carroceria (P&D e kit Evo); na tela de acerto, só mostrar.
8. **0–100 km/h (ou 0–60 mph) na tela de acerto (P)**
   - Simulado com o acerto atual.
9. **Unidades (P):** km/h ↔ mph, km ↔ mi, m ↔ ft, kg ↔ lb nas preferências; o padrão segue o idioma.
10. **Hybrid kit (M, fim de jogo, na carreira)**
    - Motor elétrico que preenche a força nas velocidades baixas e médias e reduz o consumo.
    - Sugestão de Claude: bateria que carrega na frenagem e é gasta automaticamente; assim, sem custo de desempenho, quem pilota bem aproveita mais.
    - O nitro continua sendo o empurrão ativo, curto, acima da máxima.
    - Os rivais de fim de jogo também têm o kit.
    - Opcional: o peso da bateria.

## Ordem combinada
| Etapa | Conteúdo |
|---|---|
| 0 | Projeto local com Git e calibração em JSON |
| 1 | Ficha do piloto, unidades e 0–100 |
| 2 | Curva de potência, gravidade e peso, com uma recalibração única dos oponentes e do infinito |
| 3 | Chuva e pneus de chuva |
| 4 | Endurance |
| 5 | Mystery Cup |
| Carreira | P&D, kit Evo e hybrid kit, com teste mínimo opcional depois da etapa 2 |

**Atenção:** a etapa 2 invalida calibrações já aprovadas (oponentes no Nuuvem e tempo do infinito). Por isso é feita de uma vez, com recalibração única.

## Plataformas e executável de PC (avaliação de 30/11)
**Medição de referência (P125):** no PC do Victor (Windows, monitor de 75 Hz, 426×240), 75 fps em todas as seções da pista de testes; o desenho usa de 1 a 3,6 ms por quadro, de um orçamento de 13,3 ms. Canvas na placa de vídeo como padrão (decisão do Victor).

**Conclusão:** um executável de PC não exige reescrever o jogo. O caminho é empacotar a base atual com **Electron**, que traz o próprio motor do Chrome (mesmo desempenho medido), como fizeram Vampire Survivors e CrossCode na Steam. Reescrever só faz sentido para consoles (Switch, PlayStation, Xbox não aceitam Electron) ou se uma máquina fraca / Steam Deck ficar abaixo de 60 fps.

**Avaliação por etapas:**
1. **Medir no pior caso:** rodar Ajustes → Geral → "Medir desempenho" num notebook com vídeo integrado ou no Steam Deck. Se der 60 fps com folga, o Electron resolve o PC.
2. **Protótipo em Electron (P):** .exe com tela cheia, controle e saves em arquivo; medir de novo no Deck (Linux), conferir tamanho (~80–120 MB) e tempo de abertura. Tauri gera arquivos menores, mas usa o navegador do sistema, e no Linux o canvas varia muito: evitar por causa do Deck. Momento: mais perto de ter uma versão jogável para mostrar.
3. **Só se 1 ou 2 mostrarem limite, ou se consoles entrarem nos planos:** portar o que pesa. A lógica (pista, física, oponentes) já é separada do desenho.

| Caminho | O que muda | Esforço | Ganho |
|---|---|---|---|
| Desenho em WebGL | Só o desenho; a lógica fica | M | Grande no desenho; continua web e Electron |
| Desenho em Rust/WASM | O desenho vira pixels num buffer, como num console | M–G | Grande e previsível; abre caminho para nativo |
| Reescrita nativa (C++, Rust ou C# com Godot/MonoGame) | Tudo | G (meses) | Consoles e desempenho máximo |

**A favor de portar depois, se precisar:** sprites e cores já seguem o modelo dos consoles 16-bit (índices de paleta, troca de horário por tabela), então a reescrita seria tradução, não projeto novo; o roteiro determinístico e o teste da paleta servem de referência quadro a quadro.
**Contra reescrever agora:** congelaria a criação de conteúdo (pistas, carros, interface) por meses, sem ganho visível no PC.

**Recomendação (Claude):** seguir na base atual; medir numa máquina fraca quando der; protótipo em Electron perto da primeira versão jogável; reescrita só com consoles no plano ou se a medição na máquina fraca não passar. Decisão das plataformas continua com o Victor.

## Tomada de tempo (decisão do Victor, 30/11)
- **Feito no P128 para a corrida única** (volta lançada, tempos simulados dos oponentes, opção de pular = larga em último). Na campanha faltam: dinheiro pela pole, clima e acerto separado.
- **Formato:** volta lançada única. O carro começa num ponto antes da linha de chegada, já em movimento, e faz uma volta cronometrada sozinho. Os tempos dos rivais vêm de uma simulação da volta de cada um (ritmo e habilidade de curva que eles já têm), com uma pequena variação; o resultado monta o grid.
- **Pular a qualificação:** sempre disponível; quem pula larga em último (decisão do Victor).
- **Recordes (decisão do Victor, P129):** a volta da qualificação tem recorde próprio e não conta como volta de corrida. Por circuito ficam três recordes da corrida única: volta da qualificação, volta em corrida e tempo total (por número de voltas).
- **Dinheiro pela pole** (e talvez pelas primeiras posições), na economia da carreira.
- **Clima:** a tomada de tempo tem previsão própria, junto com o sistema de chuva (etapa 3).
- **Acerto separado:** um acerto para a tomada de tempo (pouco combustível, mapa forte) e outro, travado, para a corrida (estilo parc fermé).
- **Base que já existe:** largada em movimento do Time Attack (ponto de partida por setor), setores, fantasma, grid por posições (`startGp` em `race/ai.ts`) e a tela de classificação no canvas (`ui/raceScreens.ts`).
- **Avaliados e deixados de lado por enquanto:** sessão com tempo (pista vazia ou com rivais na pista), eliminatória Q1/Q2/Q3, bateria classificatória.
