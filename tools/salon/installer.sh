#!/usr/bin/env bash
# Installe (ou réinstalle, sans danger) les salons à deux sur thnas. À lancer une fois, en administrateur :
#
#   sudo bash /var/lib/tower/source/tools/salon/installer.sh
#
# Il faut d'abord avoir mis le jeu en ligne (tools/deploiement/mettre-a-jour.sh). Rien n'est supprimé.
set -euo pipefail

ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NGINX_DIR="${TOWER_NGINX_DIR:-/etc/nginx/conf.d/tower.izicraft.fr.d}"

if [ "$(id -u)" -ne 0 ]; then
  echo "À lancer avec sudo." >&2
  exit 1
fi
command -v python3 >/dev/null || { echo "Il manque python3." >&2; exit 1; }
if [ ! -d "$NGINX_DIR" ]; then
  echo "Dossier nginx introuvable : $NGINX_DIR (là où se trouve tower-hall.conf)." >&2
  exit 1
fi

PYTHONDONTWRITEBYTECODE=1 python3 -I -B -m unittest discover -s "$ICI" >/dev/null

install -m 644 "$ICI/tower-salon.service" /etc/systemd/system/tower-salon.service
install -m 644 "$ICI/tower-salon.conf" "$NGINX_DIR/tower-salon.conf"

# Si nginx refuse la configuration, on retire notre fichier : YunoHost ne doit jamais se retrouver avec un nginx cassé.
if ! nginx -t; then
  rm -f "$NGINX_DIR/tower-salon.conf"
  echo "nginx refuse la configuration : fichier tower-salon.conf retiré, rien n'a été rechargé." >&2
  exit 1
fi
systemctl daemon-reload
systemctl enable --now tower-salon
systemctl restart tower-salon
systemctl reload nginx

sleep 1
# Sans poignée de main WebSocket, le service répond 426 : c'est qu'il écoute.
CODE="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8030/api/salon || true)"
if [ "$CODE" != "426" ]; then
  echo "Le service ne répond pas (code $CODE). Voir : journalctl -u tower-salon -n 50" >&2
  exit 1
fi
echo "Salons à deux en service (127.0.0.1:8030, rien sur disque)."
