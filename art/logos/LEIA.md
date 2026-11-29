# Logos da abertura

A abertura do jogo (src/ui/attract.ts) procura dois arquivos:

| Arquivo | Onde aparece | Tamanho sugerido |
|---|---|---|
| `public/sprites/logo_estudio.png` | tela de logo, centralizado sobre preto | até ~160×90 |
| `public/sprites/logo_jogo.png` | tela de título, no alto, centralizado | até ~280×80 |

- PNG em pixel art no tamanho real (1 pixel da arte = 1 pixel do jogo; a tela tem 384×216), fundo transparente.
- Sem os arquivos, o jogo mostra logos provisórios.
- As fontes de trabalho (.aseprite, .psd etc.) podem ficar aqui em `art/logos/`; só o PNG final vai para `public/sprites/`.
- O `npm run build:file` embute os dois PNGs no `jogar.html` quando eles existem.
