#!/bin/bash
# final6.sh <L|P> [fin] : montage complet en 3 tranches parallèles, puis son, puis versions HD et WhatsApp (« fin » : reprend les tranches déjà montées ; « fin liste » : prend la liste out/<F>.txt telle quelle)
F=$1; PY=../ve/bin/python; N=$([ "$F" = L ] && echo YouTube_16x9 || echo TikTok_9x16); W=$([ "$F" = L ] && echo 1280:720 || echo 720:1280); T0=$(date +%s) # TikTok : moins de 70 Mo, pour passer aussi depuis un téléphone Android
if [ "$2" != fin ]; then B=(0 27 54 80.4); for i in 0 1 2; do $PY monte6.py $F out/${F}_$i.mp4 ${B[$i]} ${B[$((i+1))]} > log/m_${F}_$i.txt 2>&1 & done; wait; fi
[ "$3" = liste ] || for i in 0 1 2; do echo "file '${F}_$i.mp4'"; done > out/$F.txt; SRC="-f concat -safe 0 -i out/$F.txt -i son/mix.wav -map 0:v"
hd() { ffmpeg -y -v error $SRC -map 1:a -c:v libx264 $([ "$F" = L ] && echo "-preset medium -crf 20 -maxrate 9M -bufsize 18M" || echo "-preset slow -crf 20 -maxrate 6400k -bufsize 13M") -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -metadata title="Zion City" out/ZionCity_v6_$N.mp4; }
wa() { for p in 1 2; do ffmpeg -y -v error $SRC $([ $p = 1 ] || echo "-map 1:a") -vf "scale=$W:flags=lanczos,hqdn3d=1.2:1:2:2" -c:v libx264 -preset slow -profile:v high -b:v 830k -maxrate 1900k -bufsize 3800k -pass $p -passlogfile out/p$F $([ $p = 1 ] && echo "-an -f null /dev/null" || echo "-pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart -metadata title=Zion_City out/ZionCity_v6_${N}_WhatsApp.mp4"); done; }
hd & wa & wait
ls -la out/ZionCity_v6_$N*.mp4 | awk '{print $5,$9}'; ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate -of csv out/ZionCity_v6_$N.mp4; echo "FIN en $(( $(date +%s) - T0 )) s"
