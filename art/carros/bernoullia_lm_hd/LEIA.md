# Bernoullia LM Coupe — versão ampliada (106×53)

Usada quando a tela tem 400 px de largura ou mais (426×240): o carro fica na mesma proporção que o de 80×40 em 320×180.
Nas resoluções menores o jogo continua com `art/carros/bernoullia_lm/`.

## De onde veio
- Base gerada por `node tools/car-upscale.mjs bernoullia_lm bernoullia_lm_hd` (P121): Scale2x duas vezes (4×) e redução
  3:1 por voto da cor mais frequente, com prioridade para linhas finas. Mesmas 12 fatias, mesmos eixos, mesmas pinturas.
- Retoque da fatia 0 (traseira): lanternas em 3 gomos com brilho, aba (gurney) sob o aerofólio, difusor com aletas e
  escapamentos redondos cromados.

## Atenção
- **Este `fatias.png` agora é o original**: rodar o `car-upscale` de novo sobrescreve os retoques. Use o script só para
  gerar uma base nova (por exemplo, para outro carro) e retoque por cima.
- As máscaras `pintura_*.png` foram ampliadas do mesmo jeito; ao mexer no contorno da carroceria, confira as pinturas
  que passam por ali.
- Mesmas cores-chave e mesmo fluxo do carro original (`npm run carros`). Ver `art/carros/bernoullia_lm/LEIA.md`.
