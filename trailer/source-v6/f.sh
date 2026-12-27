#!/bin/bash
# a.sh <port> '<json>'  ou  a.sh <port> @fichier
curl -sS -m ${TMO:-110} -X POST --data-binary "$2" http://127.0.0.1:$1/
