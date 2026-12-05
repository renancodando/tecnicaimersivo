#!/usr/bin/env bash
# RNCWEB · produção completa do filme: arte da placa, simulação, render das duas orientações e codificação para o site
# uso: BLENDER=/caminho/blender producao/filme/produzir.sh   (retomável: quadros já renderizados são pulados)
set -euo pipefail
BLENDER=${BLENDER:-blender}
AQUI=$(cd "$(dirname "$0")" && pwd)
SAIDA="$AQUI/../saida"
RAIZ="$AQUI/../.."
RESOLUCAO=${RESOLUCAO:-200}
QUADROS=${QUADROS:-1-112:1,113-330:2}
mkdir -p "$SAIDA"

[ -f "$SAIDA/circuito-cor.png" ] || python3 "$AQUI/circuito.py" "$SAIDA"
if [ ! -f "$SAIDA/newsreader.ttf" ]; then
  python3 -c "from fontTools.ttLib import TTFont; f = TTFont('$RAIZ/public/fontes/newsreader-rncweb-normal.woff2'); f.flavor = None; f.save('$SAIDA/newsreader.ttf')"
fi

# a simulação é o passo caro: só assa de novo se o cache não existir
if [ -f "$SAIDA/liquido.blend" ]; then
  "$BLENDER" -b --factory-startup --python "$AQUI/cena.py"
else
  "$BLENDER" -b --factory-startup --python "$AQUI/cena.py" -- --assar --resolucao "$RESOLUCAO"
fi

for orientacao in paisagem retrato; do
  "$BLENDER" -b "$SAIDA/filme.blend" --python "$AQUI/renderizar.py" -- --orientacao "$orientacao" --quadros "$QUADROS"
done
python3 "$AQUI/codificar.py"
