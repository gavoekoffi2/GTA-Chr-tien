# demarre.sh <port> [ville] : (re)démarre un studio proprement
P=$1; V=${2:-lome}
O=$(pgrep -f "node film6.cjs $P"); for p in $O; do pkill -9 -P $p; kill -9 $p; done; sleep 1
: > log/$P.txt; setsid nohup node film6.cjs $P $V > log/$P.txt 2>&1 &
