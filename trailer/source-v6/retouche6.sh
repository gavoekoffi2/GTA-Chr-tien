#!/bin/bash
# retouche6.sh <L|P> <de> <a> : remonte seulement le passage [de, a[ (secondes) et refait les versions finales à partir des tranches déjà montées
F=$1; A=$2; B=$3; PY=../ve/bin/python; N=$([ "$F" = L ] && echo YouTube_16x9 || echo TikTok_9x16); W=$([ "$F" = L ] && echo 1280:720 || echo 720:1280); T0=$(date +%s)
$PY monte6.py $F out/${F}_r.mp4 $A $B > log/m_${F}_r.txt 2>&1 || { cat log/m_${F}_r.txt; exit 1; }
n0=$(python3 -c "print(round($A*30))"); n1=$(python3 -c "print(round($B*30))")
FC="[0:v][1:v][2:v]concat=n=3:v=1:a=0,split[a][b];[a]trim=end_frame=$n0,setpts=PTS-STARTPTS[a1];[b]trim=start_frame=$n1,setpts=PTS-STARTPTS[b1];[a1][3:v][b1]concat=n=3:v=1:a=0"
IN="-i out/${F}_0.mp4 -i out/${F}_1.mp4 -i out/${F}_2.mp4 -i out/${F}_r.mp4 -i son/mix.wav"
ffmpeg -y -v error $IN -filter_complex "$FC[v]" -map "[v]" -map 4:a -c:v libx264 -preset medium -crf 20 -maxrate 9M -bufsize 18M -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -metadata title="Zion City" out/ZionCity_v6_$N.mp4 &
( for p in 1 2; do ffmpeg -y -v error $IN -filter_complex "$FC,scale=$W:flags=lanczos,hqdn3d=1.2:1:2:2[v]" -map "[v]" $([ $p = 1 ] || echo "-map 4:a") -c:v libx264 -preset slow -profile:v high -b:v 830k -maxrate 1900k -bufsize 3800k -pass $p -passlogfile out/p$F $([ $p = 1 ] && echo "-an -f null /dev/null" || echo "-pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart -metadata title=Zion_City out/ZionCity_v6_${N}_WhatsApp.mp4"); done ) &
wait; ls -la out/ZionCity_v6_$N*.mp4 | awk '{print $5,$9}'; ffprobe -v error -count_packets -show_entries stream=nb_read_packets,width,height:format=duration -of csv out/ZionCity_v6_$N.mp4; echo "FIN en $(( $(date +%s) - T0 )) s"
