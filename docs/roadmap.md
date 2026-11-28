# Final Drive — roteiro de produto (29/11/2026)

## Decisões do Victor
- **Produto completo:** o Final Drive deixou de ser um jogo promocional e vai ser um produto completo. Por isso entram no critério:
  - licenças: confirmar ou trocar crowd.wav e music.mp3;
  - marcas: nada de marcas reais; os carros são inspirados nas referências, não réplicas;
  - plataformas a definir;
  - salvamento com versões;
  - acessibilidade;
  - revisão nativa das traduções.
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
