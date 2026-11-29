# Gerador do modelo guia (Python)

Scripts que geraram o Bernoullia LM Coupe: a forma do carro é descrita por funções (`model.py`) e daí saem
o modelo 3D, a folha de vistas e as fatias no formato do jogo. Não é preciso rodar nada disto para jogar
nem para redesenhar as fatias; serve para refazer o guia se a forma mudar.

Requisitos: Python 3 com `numpy`, `scipy`, `scikit-image`, `pillow` e `trimesh`.

Rodar dentro desta pasta (os arquivos saem em `out/`):

- `python slices.py` → fatias em tokens (`out/<L>x<A>/slices.json`). Tamanho e número de fatias pela variável `FD_SIZE` (padrão `64x32x10`; também `80x40x12` e `96x48x15`)
- `python sheet.py` → `fatias.png`, `carro.json`, guia ampliado e paleta-chave (`FD_ID` = id do carro)
- `python sizeprev.py` → os três tamanhos lado a lado, empilhados como no jogo
- `python mesh.py` → modelo 3D (`.glb` e `.obj`)
- `python refsheet.py` → folha de vistas (lado, topo, frente, traseira, 3/4)
- `python stackprev.py` → prévia das fatias empilhadas como no jogo

Depois copie `out/<L>x<A>/fatias.png` e `carro.json` para `art/carros/<id>/` e rode `npm run carros`.
