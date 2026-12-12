#!/bin/sh
# Stämplar sidan med en ny version så att öppna webbläsare hämtar den direkt. Kör före varje uppladdning.
cd "$(dirname "$0")/.." && sed -i "s/^const BUILD = \"[^\"]*\"/const BUILD = \"$(date -u +%Y%m%d-%H%M%S)\"/" index.html && grep -o 'const BUILD = "[^"]*"' index.html
