#!/usr/bin/env bash
# Ejecutar SOLAMENTE en Google Cloud Shell, desde la carpeta del proyecto.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT=sigeac-1fc0c
if [ ! -f firebase.json ] || [ ! -f firestore.rules ] || [ ! -f functions/institutional-access.js ]; then
  echo "Faltan archivos. Vuelve a extraer el ZIP completo."; exit 1
fi
echo "Proyecto Firebase de NODO: $PROJECT"
echo "Comprueba que es el proyecto existente y que tienes una copia de las reglas actuales."
read -r -p "Escribe exactamente PUBLICAR para continuar: " consent
[ "$consent" = PUBLICAR ] || { echo "Cancelado; no se publicó nada."; exit 0; }
npx --yes firebase-tools@14.27.0 projects:list
echo "Preparando dependencias en la nube (no en tu laptop)."
npm --prefix functions ci --omit=dev --no-audit --no-fund
echo "Primero se publican únicamente las tres funciones nuevas de accesos."
npx --yes firebase-tools@14.27.0 deploy --project "$PROJECT" --only functions:manageAccessUser,functions:submitPendingChange,functions:reviewPendingChange
echo "Ahora se publican las reglas de seguridad. No se modifica Authentication ni se borran datos."
npx --yes firebase-tools@14.27.0 deploy --project "$PROJECT" --only firestore:rules
echo "FIREBASE LISTO. Continúa con el despliegue del portal en el proyecto Vercel existente."
