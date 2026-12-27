# lance.sh <port> <json> <journal> : demande au studio, en arrière-plan
curl -s -m 7000 -d "$2" "localhost:$1" > "log/$3.txt" 2>&1
echo FIN >> "log/$3.txt"
