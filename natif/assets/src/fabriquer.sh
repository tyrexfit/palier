#!/bin/sh
# Refait les images sources de l'icône et de l'écran de démarrage (natif/assets/*.png) à partir des SVG de ce dossier,
# avec Chrome sans fenêtre. Ensuite : npx @capacitor/assets generate (depuis natif/) pose toutes les tailles iPhone / Android.
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { # $1 fichier sortie, $2 taille, $3 html
  printf '%s' "$3" > /tmp/dinokal-$$.html
  "$CHROME" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 \
    --window-size="$2,$2" --screenshot="$PWD/../$1" "file:///tmp/dinokal-$$.html" 2>/dev/null
  rm -f /tmp/dinokal-$$.html
}
img() { echo "<html><body style='margin:0;background:$3'><img src='file://$PWD/$1' style='display:block;width:$2px;height:$2px;margin:auto;position:absolute;inset:0'></body></html>"; }
shot icon-only.png 1024 "$(img icon.svg 1024 transparent)"
shot icon-foreground.png 1024 "$(img icon-foreground.svg 1024 transparent)"
shot icon-background.png 1024 "$(img icon-background.svg 1024 transparent)"
shot splash.png 2732 "$(img rex.svg 620 '#f2f4f3')"
shot splash-dark.png 2732 "$(img rex.svg 620 '#101413')"
