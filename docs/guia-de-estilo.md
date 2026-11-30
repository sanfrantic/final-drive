# Final Drive — Guia de estilo visual

Cópia do doc do claude.ai (29/11/2026, aprovado pelo Victor "a princípio"), exportada em 30/11 para levar à conta nova.
**Atualizações depois do guia** (ver `status.md`): o carro ficou em 80×40 (P102.1) e ganhou a versão 106×53 para a tela
padrão de 426×240 (P121, P123); a tela base agora é 426×240, com 320×180 como opção leve; o céu, as nuvens, os
horizontes, os objetos, as placas, os muros e os viadutos já seguem este guia (P104 a P112); o contorno preto saiu (P102).

---

## Direção geral

O Final Drive sai do visual cartunesco e vai para o 16-bit "realista" de Top Gear 2, Top Gear 3000 e Lotus II RECS: formas definidas por luz e sombra, não por contorno, e uma tela com planos claros (frente nítida e contrastada, fundo suave e enevoado).

| Queremos | Evitamos |
| --- | --- |
| Volume por tons: borda escura, reflexo nítido, sombra embaixo | Contorno preto de 1 px em volta de tudo |
| Céu quase liso, clareando só perto do horizonte | Gradiente forte e muito saturado |
| Poucas nuvens, com volume e lado de sombra | Nuvens redondas de desenho animado, brancas e chapadas |
| Fundo mais claro, frio e com menos contraste quanto mais longe | Todos os planos com a mesma saturação e contraste |
| Cores um pouco dessaturadas, com rampas de 4 a 6 tons | Cores puras de 2 tons |
| Detalhe onde o olho para: carro, primeiro plano, pista | Detalhe espalhado igual pela tela inteira |

Referências do Victor: traseiras do Top Gear 3000 (carro roxo) e Top Gear 2 (amarelo e vermelho), a folha de horizontes do Top Gear 1 e 2 e o Lotus II RECS.

## Luz e paleta

Uma luz só, vinda de cima e um pouco de trás da câmera (sol alto), vale para carros, objetos e relevo; o horário muda a cor da luz, nunca a direção.

- **Rampas por material:** carroceria com 5 tons (reflexo, claro, base, escuro, sombra); vidro com 3 (reflexo, base, escuro); borracha e plástico preto com 2 ou 3; cromado com 3.
- **Desvio de matiz nas rampas:** os tons claros puxam para o quente (amarelo) e os escuros para o frio (azul ou roxo), em vez de só misturar com branco e preto. É isso que dá o aspecto "pintado" do Top Gear 3000.
- **Sombra nunca é preto puro:** o tom mais escuro de um material é a cor dele bem escura e azulada. Preto puro só em frestas, pneus e grades.
- **Saturação por plano:** primeiro plano com a saturação cheia; plano médio a cerca de 70%; fundo a cerca de 40%, puxado para a cor do céu perto do horizonte.
- **Reflexo especular:** um ou dois pixels quase brancos, só em bordas curvas que viram para a luz (borda da tampa traseira, topo dos para-lamas, vidro traseiro). Poucos e nítidos.

Questão aberta: a paleta mestre (todas as rampas do jogo num arquivo só) entra junto com o fluxo de arte no Aseprite e no Photoshop.

## Carros

O carro é a peça mais detalhada da tela: forma definida por tons, sem contorno, e maior que hoje para caber linhas, lanternas e reflexos.

| Tamanho da fatia | Largura na tela (320 px) | Situação |
| --- | --- | --- |
| 64×32 | 20% | atual |
| 80×40 | 25% | em teste |
| 96×48 | 30% (perto do Top Gear) | em teste |
| 128×64 | 40% | descartado: tapa a pista |

- **Sem contorno preto.** A silhueta aparece porque o pixel da borda é um ou dois tons mais escuro que o vizinho de dentro (escurecimento de borda), como no Top Gear. Preto só em frestas: entre para-choque e carroceria, em volta das lanternas, na grade.
- **Traseira, que é o que mais se vê:** tampa com faixa de reflexo na borda de cima; lanternas em barras (2 ou 3 linhas de vermelho, separadas por linhas escuras), com um pixel claro de brilho; placa ou painel central; para-choque com sombra embaixo.
- **Laterais nas curvas:** a lateral visível fica um tom abaixo da traseira, escurecendo para baixo; pneus com um reflexo vertical na banda de rodagem.
- **Sombra no chão:** xadrez (dither 50%) sob o carro, um pouco mais larga que ele, como em Top Gear 2 e 3000. Substitui a sombra sólida de hoje.
- **Vidros:** escuros, com um reflexo diagonal claro; o interior quase não aparece.
- **Cores do carro:** a carroceria e os detalhes são trocados por código (cor principal e cor de detalhes de cada carro); o resto é fixo (vidro, borracha, lanterna, cromado).

## Céu

O céu fica quase liso, como no Top Gear 2: uma cor dominante no alto e só a faixa perto do horizonte clareando e esfriando (névoa).

- **Faixas:** 3 a 4 tons no total, com a maior parte da altura no tom de cima. A transição fica nos últimos 25 a 30% acima do horizonte.
- **Diferença entre o tom de cima e o do horizonte:** pequena, de no máximo 10 a 15% de luminosidade, e com menos saturação embaixo.
- **Dither só na emenda entre faixas** (uma ou duas linhas em xadrez), nunca no céu inteiro.
- **Horários:** o dia fica azul acinzentado e um pouco dessaturado; o entardecer, laranja só perto do horizonte, com o alto ainda azul ou lilás; a noite fica azul-marinho quase liso, com estrelas esparsas e um brilho de cidade no horizonte quando o cenário pedir.
- **Com a paleta indexada**, as faixas do céu viram entradas da paleta e mudam com o horário sem redesenhar.

## Nuvens

Nuvens são raras e servem de fundo, não de personagem: poucas, baixas no contraste e com volume dado pela luz de cima.

- **Forma:** aglomerados irregulares e achatados (cúmulos baixos, cirros em faixas finas), largos e baixos, nunca redondinhos e simétricos.
- **Tons:** 3 ou 4 — topo iluminado (quase branco, levemente quente), corpo (cinza-azulado claro), base em sombra (um tom do céu, mais escuro). Sem contorno.
- **Borda:** dither de um ou dois pixels contra o céu, para a nuvem se desfazer em vez de terminar em linha dura.
- **Quantidade:** 0 a 3 na tela; várias pistas sem nenhuma (como no Top Gear 2).
- **Profundidade:** as mais perto do horizonte são menores, mais finas e quase da cor do céu.

## Horizonte e profundidade

A tela se organiza em quatro planos, e cada um fica mais claro, mais frio e menos contrastado que o da frente; é isso que separa o primeiro do segundo plano e limpa a tela.

| Plano | O que tem | Contraste | Saturação | Detalhe |
| --- | --- | --- | --- | --- |
| 1. Pista e carros | asfalto, zebras, carros, objetos perto | cheio | 100% | máximo |
| 2. Beira da pista | árvores, arquibancadas, muros a média distância | 70% | 70 a 80% | médio, silhuetas com luz e sombra |
| 3. Horizonte perto | morros, cidade, mar, vegetação (camada da frente do fundo) | 40 a 50% | 50% | formas e janelas, sem textura fina |
| 4. Horizonte longe | montanhas, skyline distante | 20 a 30% | 30 a 40%, puxado para a cor do céu | só silhueta e uma face iluminada |

- **Camadas de fundo:** 2 ou 3 faixas com parallax, como a folha de horizontes do Top Gear; cada pista ou paisagem tem o seu conjunto (praia, cânion, deserto, cidade, campo).
- **Linha do horizonte:** uma faixa fina de névoa (o tom de baixo do céu) entre o fundo e o chão, para os planos 3 e 4 "assentarem".
- **Altura:** as camadas de fundo ocupam pouca altura (15 a 25% da tela); o céu fica limpo acima delas.
- **Relevo da pista:** o deslocamento do horizonte nas subidas e descidas (P100.1) continua, movendo todas as camadas juntas.

## Objetos de pista e cenário

Os objetos seguem a mesma luz dos carros: volume por tons, sem contorno, e menos detalhe quanto mais longe eles ficam no plano.

- **Árvores:** copa com massas de folhas (3 ou 4 tons, claro em cima à esquerda, sombra embaixo), borda irregular com pixels soltos; tronco com lado de sombra. Nada de círculos lisos.
- **Pedras:** facetas com um lado iluminado e um em sombra, textura de 2 ou 3 pixels; base escurecida onde encosta no chão.
- **Arquibancadas e prédios:** sombra projetada da cobertura sobre os degraus; torcida como textura de baixo contraste, não confete colorido.
- **Placas e muros:** cores um pouco dessaturadas; painéis com a borda de cima clara e a de baixo escura, em vez de contorno.
- **Sombra no chão:** todo objeto grande ganha uma sombra em xadrez ou um tom mais escuro do chão na base.
- **Ordem de trabalho:** primeiro o que mais aparece (árvores, arquibancadas, placas), depois o resto.

## Técnicas de pixel

As técnicas ficam simples e consistentes: contorno só por dentro, dither só em transições e sombras, e sem antisserrilhado contra o fundo.

| Técnica | Usar | Não usar |
| --- | --- | --- |
| Contorno | linhas internas escuras em frestas e entre peças | contorno externo preto; os 16-bit de referência definem a silhueta pelo tom |
| Escurecimento de borda | 1 a 2 px na beirada de carros e objetos, um ou dois tons abaixo | preto puro na borda |
| Dither (xadrez) | sombras no chão, emendas do céu, borda de nuvens, transições largas | em superfícies pequenas, onde vira ruído |
| Antisserrilhado | dentro do sprite, entre tons do mesmo material | contra o fundo, porque o sprite muda de cenário e de horário |
| Reflexos | 1 a 2 px quase brancos em bordas curvas | faixas largas de branco |
| Cores por sprite | 12 a 20 no carro; 6 a 10 em objetos; 4 a 8 por camada de fundo | gradientes contínuos |

## Formatos e fluxo de produção

Todo sprite editável mora em `art/`, desenhado com cores-chave, e um comando o converte para o jogo; a tela base continua 320×180 *(depois: 426×240, P123)*.

| Peça | Formato | Onde | Comando |
| --- | --- | --- | --- |
| Carro | fatias vistas de trás, lado a lado, + pneus (tamanho a definir: 80×40 ou 96×48) | `art/carros/<id>/fatias.png` + `carro.json` | `npm run carros` |
| Guia 3D do carro | `.glb` + folha de vistas | `art/carros/<id>/guia/` | `tools/carro3d/` |
| Camadas de fundo | faixas largas que se repetem, uma por plano | a definir (`art/fundos/`) | a criar |
| Objetos de pista | folha com manifesto (nome, posição, tamanho) | a definir (`art/objetos/`) | a criar |

- **Cores-chave:** cada cor do PNG vira um papel (carroceria clara, vidro, lanterna...), e o jogo troca pela cor do carro e do horário. A lista fica no `.json` de cada peça e numa imagem de paleta.
- **Aseprite e Photoshop:** PNG de 8 bits, sem suavização, fundo transparente. No Aseprite, a folha abre como sprite sheet; no Photoshop, com a grade do tamanho da célula.

## Próximos passos e testes (de 29/11; quase todos já feitos, ver `status.md`)

Primeiro o Victor revisa este guia; depois aplicamos no carro e no céu, que é onde a mudança mais aparece.

1. Victor revisa e ajusta este guia (comentários ou edição direta).
2. Carro: tirar o contorno preto externo, trocar pelo escurecimento de borda, e gerar o Bernoullia em 80×40 e 96×48 para comparar na pista.
3. Sombra do carro em xadrez.
4. Céu: gradiente sutil no estilo Top Gear 2 em todos os horários.
5. Nuvens novas (poucas, com volume) e perspectiva atmosférica nas camadas de fundo.
6. Modelo 3D mais anguloso (ponto B), depois de escolhido o tamanho.
7. Objetos de pista no estilo novo, começando por árvores, arquibancadas e placas.

Perguntas abertas (de 29/11):

- O tamanho do carro vale para todos os carros, inclusive o tráfego civil do modo infinito?
- O visual novo entra de uma vez ou fica como opção em Ajustes durante a transição, como fizemos com o carro clássico?
