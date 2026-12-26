#!/bin/sh
# Depois do deploy: o app abre e os dados continuam trancados. Uso: fumaca.sh https://endereco-do-app
set -eu
base="${1%/}"
curl -fsS --retry 5 --retry-delay 3 --retry-all-errors "$base/" | grep -q 'Tá caro?' || { echo "A página inicial não abriu direito"; exit 1; }
corpo=$(mktemp)
codigo=$(curl -sS -o "$corpo" -w '%{http_code}' "$base/api/dados")
# 401 com o recado do app = trancado e configurado. 500 = falta variável na Vercel. 200 = dados abertos.
if [ "$codigo" != 401 ] || ! grep -q 'Entre com a senha' "$corpo"; then echo "Esperava 401 do app, veio $codigo"; exit 1; fi
echo "No ar e trancado: $base"
