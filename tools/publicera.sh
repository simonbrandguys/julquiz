#!/bin/sh
# Stämplar sidan med en ny version så att öppna webbläsare hämtar den direkt, och kopierar den till varianternas
# undermappar (t.ex. benefits/). Kör före varje uppladdning.
cd "$(dirname "$0")/.." && sed -i "s/^const BUILD = \"[^\"]*\"/const BUILD = \"$(date -u +%Y%m%d-%H%M%S)\"/" index.html && grep -o 'const BUILD = "[^"]*"' index.html
for v in benefits revival; do mkdir -p "$v" && cp index.html "$v/index.html"; done
