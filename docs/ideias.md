# Final Drive — ideias de design (Victor, 27/11/2026)

Ideias registradas para depois, principalmente para a campanha. As notas de Claude estão marcadas como tal. As ideias avaliadas em 29/11 e a ordem combinada estão em `roadmap.md`. Já implementados:
- setores (P83 e P84);
- modo infinito (P92);
- tela de acerto (P95).

Os detalhes de como ficou cada um estão em `status.md`.

## Setores e diferenças na tela (implementado no P83 e no P84)
- **Divisão:** a volta é dividida em até 3 setores, sem marcação visual na pista, em corridas de circuito e em sprints de A até B. O modo infinito fica de fora.
- **Quando a diferença aparece:** a diferença para o carro da frente e para o de trás só aparece ao passar por uma divisa de setor. Assim ela não fica o tempo todo na tela.

**Como ficou:**
- **Divisas:** por padrão, os setores terminam em 1/3 e 2/3 da volta e na linha de chegada. A planta da pista aceita `sectors` para mudar isso, o que deixa a escolha pronta para o editor.
- **Corrida (P83):** a diferença é o tempo real entre as passagens pela mesma divisa, com duas casas decimais, como na F1:
  - **Carro da frente:** aparece em vermelho quando o jogador passa pela divisa.
  - **Carro de trás:** aparece em verde quando ele passa pela mesma divisa.
  - Cada linha fica 3 s na tela.
- **Treino livre (P84, aprovado pelo Victor):**
  - em cada divisa aparece a diferença para a melhor volta do próprio jogador, por 3 s: "SETOR 1", "SETOR 2" e "VOLTA";
  - verde = mais rápido, vermelho = mais lento;
  - a 1ª volta conta desde a largada, como o tempo de volta oficial.
  - **P90:** o treino ganhou menu próprio, com fantasma da melhor volta e partida no setor 2 ou 3, entre outras opções.
- **Próximos usos:**
  - A tomada de tempo da carreira deve usar a mesma comparação com a melhor volta.
  - Quando a corrida sprint de A até B existir, ela deve usar a mesma lógica, dividindo o percurso em 3.

## Tela de setup (implementada no P95)
Serve para compensar um pouco as características de cada carro, já que cada montadora terá um chassi diferente.

- **Downforce:** mais downforce dá melhor dirigibilidade, mas menos velocidade final.
- **Pneus:** escolha de pneus, caso a chuva seja implementada.
- **Mapa de combustível:** mais alto dá mais aceleração e velocidade final, mas consome mais combustível.
- **Nitro:** regula a força do jato contra a duração total. O padrão é 50:50.

**Notas de Claude:**
- **Ligação com a física atual:** os ajustes já existem na física do jogo:
  - downforce → `grip`, `out` (centrífuga) e velocidade máxima;
  - mapa de combustível → aceleração, velocidade máxima e consumo;
  - nitro → `nAcc` e `nTop` contra `nDur`.
- **Risco do mapa de combustível:** em corridas curtas, onde parar no box não é necessário, o mapa mais forte vira escolha óbvia. Ele só é uma decisão de verdade quando o combustível pesa. Algumas formas de fazer pesar:
  - eventos com tanque limitado e sem reabastecimento;
  - peso do combustível;
  - aquecimento do motor.
- **Ajustes ligados às pistas:** cada pista deveria favorecer acertos diferentes. O Oito, com mais retas, pede menos downforce. O Nuuvem, mais técnico, pede mais.
- **Feedback para o jogador:** mostrar o efeito de cada ajuste com números ou barras. Depois da corrida, dar uma dica de onde se perdeu tempo, como curvas ou retas. As diferenças por setor no treino já ajudam nisso.

## Carreira: World Tour
Um tour mundial com várias pistas e eventos ou desafios extras, como provas de resistência e tomadas de tempo.

- **Montadora:** o jogador escolhe uma montadora para representá-lo. Cada carro tem suas características.
- **Pesquisa e desenvolvimento:** é aqui que o setup entra.
  - O jogador paga a um construtor para desenvolver peças novas.
  - O tempo de produção varia: 1, 2, 3 corridas, por exemplo.
  - Uma vez liberada, a peça é do jogador para sempre.
  - As peças ampliam a faixa de acerto do carro. Por exemplo, um ajuste com 3 posições passa a ter 6 com uma peça nova.
- **Kit Evo:** melhorias na carroceria, que reduzem problemas e reforçam as qualidades do carro. Fica para o fim do jogo.
- **Hybrid kit:** upgrade de fim de jogo (detalhes em `roadmap.md`).
- **Estratégia de box:** as corridas mais longas da campanha são o lugar da estratégia de box. Nas pistas iniciais não é preciso parar.

**Notas de Claude:**
- **Peças que ampliam a faixa:** é uma boa escolha, porque a peça dá opções em vez de força pura. O jogo fica equilibrado e a habilidade continua decidindo.
  - Para isso funcionar, o jogador precisa entender o efeito de cada ajuste; daí a importância do feedback citado acima.
- **Tempo de produção:** cria planejamento entre as corridas, por exemplo: encomendar agora a asa para a pista rápida daqui a 3 etapas.
- **Equipes rivais:** os oponentes também poderiam evoluir ao longo do tour, para o meio da temporada não ficar fácil demais.
- **Dinheiro:** vem de prêmios por posição e de patrocinadores com metas. Cuidar para não virar repetição forçada de corridas.
- **Eventos:**
  - a tomada de tempo pode reaproveitar a contagem por trecho da pista de testes e as diferenças por setor do treino;
  - a prova de resistência usa combustível, pneus e box.

## Survival / Endless (implementado no P92)
Modo infinito numa pista gerada proceduralmente, com tráfego.

- A pista fica mais complexa a cada checkpoint, até um limite a definir.
- Quem não passa pelo checkpoint antes de o tempo acabar perde.
- O objetivo é percorrer a maior distância possível.

**Decisões do Victor (28/11):** tráfego civil, bônus de tempo somado no checkpoint como no OutRun, e dificuldade subindo até o 10º checkpoint.

**Ideias de Claude ainda não feitas:**
- pista do dia com a mesma semente para todos, o que permite um ranking;
- o viaduto entre os trechos especiais;
- tráfego que muda de faixa.
