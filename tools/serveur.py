#!/usr/bin/env python3
"""Sert le jeu en local sans laisser le navigateur garder d'anciens fichiers.

Avec `python3 -m http.server`, le navigateur peut réutiliser un ancien module après une mise à jour :
le jeu tourne alors avec un mélange de versions. Ici, chaque fichier est redemandé à chaque chargement.

Usage, depuis le dossier du jeu : python3 tools/serveur.py [port]   (8028 par défaut)
"""
import http.client
import os
import select
import socket
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class SansCache(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".json": "application/json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):
        pass

    # /api/ : renvoyé vers le hall of fame local (tools/hall/hall.py serveur, port HALL_PORT, 8029 par défaut), comme le fait nginx en ligne.
    # Sur thnas, 8029 est le VRAI hall : pour essayer, lancer les deux avec HALL_PORT=8039 HALL_DB=/tmp/h.db.
    def api(self):
        taille = int(self.headers.get("Content-Length") or 0)
        corps = self.rfile.read(taille) if taille else None
        try:
            c = http.client.HTTPConnection("127.0.0.1", int(os.environ.get("HALL_PORT", "8029")), timeout=5)
            entetes = {"Content-Type": "application/json"}
            if self.headers.get("X-Jeton-Admin"):   # vidage du hall depuis admin.html (spec 025)
                entetes["X-Jeton-Admin"] = self.headers["X-Jeton-Admin"]
            c.request(self.command, self.path, body=corps, headers=entetes)
            r = c.getresponse()
            data = r.read()
            self.send_response(r.status)
            self.send_header("Content-Type", r.getheader("Content-Type", "application/json"))
        except OSError:
            data = b"{}"
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    # /api/salon : WebSocket passée telle quelle au serveur de salons local (tools/salon/salon.py serveur, port
    # SALON_PORT, 8030 par défaut — le VRAI service sur thnas). Pour essayer : lancer les deux avec SALON_PORT=8040,
    # et le salon avec SALON_ORIGINES=http://localhost:8028 (l'adresse tapée dans le navigateur).
    def salon(self):
        self.close_connection = True
        try:
            distant = socket.create_connection(("127.0.0.1", int(os.environ.get("SALON_PORT", "8030"))), timeout=5)
        except OSError:
            return self.send_error(502)
        with distant:
            lignes = [self.requestline] + [f"{k}: {v}" for k, v in self.headers.items() if k.lower() != "x-real-ip"]
            distant.sendall(("\r\n".join(lignes) + "\r\n\r\n").encode("latin-1"))
            distant.settimeout(None)
            paire = {self.connection: distant, distant: self.connection}
            try:
                while True:
                    for s in select.select(list(paire), [], [])[0]:
                        data = s.recv(65536)
                        if not data:
                            return
                        paire[s].sendall(data)
            except OSError:
                pass

    def do_GET(self):
        if self.path.split("?")[0] == "/api/salon":
            return self.salon()
        if self.path.startswith("/api/"):
            return self.api()
        super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self.api()
        self.send_error(405)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8028
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    print(f"Les Tours du Royaume : http://localhost:{port}/  (Ctrl+C pour arrêter)")
    ThreadingHTTPServer(("", port), SansCache).serve_forever()
