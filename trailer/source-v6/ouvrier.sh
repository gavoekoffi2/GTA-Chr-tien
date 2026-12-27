# ouvrier.sh <port> <pid à attendre ou -> : prend les demandes de attente.txt une par une (partagée entre les studios) ; attend que le studio soit prêt, remet en file (une fois) un plan raté
P=$1; J=$2; pret() { grep -q '^charge' log/$P.txt; } # le studio écrit « charge N » quand le jeu est vraiment ouvert
if [ "$J" != "-" ]; then while kill -0 "$J" 2>/dev/null; do sleep 2; done; fi
while true; do
  until pret; do sleep 3; [ -e stop.$P ] && exit; done
  L=$(flock verrou bash -c 'head -n 1 attente.txt; sed -i 1d attente.txt')
  if [ -z "$L" ]; then [ -e stop.$P ] && exit; sleep 4; continue; fi
  N=$(echo "$L" | cut -d' ' -f1); D=$(echo "$L" | cut -d' ' -f2-); echo "$(date -u +%H:%M:%S) $P $N" >> log/ouvriers.txt; bash lance.sh "$P" "$D" "q_$N"
  if grep -q '^ERR' "log/q_$N.txt" || ! grep -q erreurs "log/q_$N.txt"; then echo "$(date -u +%H:%M:%S) $P $N RATÉ" >> log/ouvriers.txt; case "$N" in *_r) ;; *) flock verrou bash -c "echo '${N}_r $D' >> attente.txt";; esac; fi
done
