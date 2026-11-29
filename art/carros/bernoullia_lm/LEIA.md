# Bernoullia LM Coupe

Primeiro carro com fatias geradas a partir de um modelo 3D (v1, 28/11/2026).

## Arquivos
- `fatias.png`: as 11 células de 64×32 lado a lado. 0 = traseira ... 9 = bico; a 11ª são os pneus vistos de trás.
- `carro.json`: nome, em que fatias ficam os eixos (os pneus são desenhados logo atrás delas) e as cores-chave.
- `guia/bernoullia_lm.glb`: modelo 3D (abre no Blender, no Visualizador 3D do Windows etc.).
- `guia/bernoullia_lm_referencia.png`: vistas lateral, topo, frente, traseira e 3/4.
- `guia/fatias_guia.png`: as fatias ampliadas 10× com grade (linhas fortes a cada 8 px).
- `guia/paleta_chave.png`: as cores-chave.

## Como redesenhar
1. Abra `fatias.png` no Aseprite ou no Photoshop (no Aseprite dá para importar como sprite sheet de 64×32).
2. Pinte só com as cores-chave de `carro.json > cores` (estão em `guia/paleta_chave.png`). Transparente = vazio.
   - carroceria clara / normal / escura → viram as três cores da carroceria de cada carro;
   - detalhe claro / escuro → viram a cor dos detalhes (aerofólio e faixas);
   - as outras (vidro, preto, cinza, farol, cromado, lanterna) são cores fixas da paleta do jogo.
   Uma cor fora da lista é trocada pela mais próxima, com aviso.
3. Salve o PNG (8 bits, RGBA) e rode `npm run carros`. Com `npm run dev` aberto, o jogo recarrega sozinho.
4. As luzes de freio acendem sobre os pixels de lanterna da fatia 0.
