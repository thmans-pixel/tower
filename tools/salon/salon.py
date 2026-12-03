#!/usr/bin/env python3
"""Salons de la coopération à deux des Tours du Royaume (spec 027).

Petit relais WebSocket en bibliothèque standard seulement, derrière nginx (`/api/salon`). Il met en relation un hôte et
un invité (code de 4 lettres, accord de l'hôte) puis passe leurs messages de l'un à l'autre, sans les lire.

Tout reste en mémoire : ce service n'écrit AUCUN fichier, ne note aucune adresse IP (les limites se comptent en
mémoire) et ne tient pas de journal d'accès. Les seuls textes qu'un joueur voit de l'autre avant la partie : son
pseudo, filtré comme au hall of fame (tools/hall/hall.py).

    python3 salon.py serveur           écoute 127.0.0.1:8030

Variables : SALON_PORT (défaut 8030), SALON_ORIGINES (origines acceptées, séparées par des virgules ; défaut
https://tower.izicraft.fr).

Messages du jeu (JSON) :  {t:'creer', pseudo, enfant} · {t:'rejoindre', code, pseudo, enfant} · {t:'accepter', n} ·
{t:'refuser', n} · {t:'relai', d} (une fois accepté) · {t:'quitter'}
Messages du salon :       salon{code} · attente · demande{n, pseudo} · entre{autre} · refuse · parti · ferme ·
relai{d} · expire (invité) · expiree (hôte) · epuise · personne · erreur{raison, erreur}
"""
import asyncio
import base64
import binascii
import hashlib
import json
import os
import secrets
import struct
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'hall'))
sys.dont_write_bytecode = True   # pas même un cache de Python sur le disque
import hall as regles_hall   # noqa: E402  (mêmes filtres de pseudos que le hall of fame)

LETTRES = 'BCDFGHJKLMNPQRSTVWXZ'   # sans voyelles : un code ne forme jamais un mot
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

LIMITES = {
    'salons': 20,                  # ouverts en tout
    'salonsParAdresse': 3,
    'connexions': 80,
    'connexionsParAdresse': 8,
    'essais': (10, 60),            # essais de code par adresse : 10 par minute
    'creations': (10, 60),         # parties créées (ou pseudos essayés) par adresse
    'codesFaux': (100, 60),        # mauvais codes, toutes adresses réunies : au-delà, personne n'entre pendant la minute
    'fermeture': 5,                # secondes laissées pour vider le tampon avant d'abandonner la connexion
    'tailleAvant': 1024,           # tant qu'on n'est pas accepté
    'tailleInvite': 2048,          # l'invité n'envoie que des gestes
    'tailleHote': 65536,           # l'hôte envoie la partie
    'debitAvant': (5, 4096),       # messages et octets par seconde (réserve : deux secondes)
    'debitInvite': (40, 20_000),
    'debitHote': (40, 200_000),
    'entete': 8192,
    'attenteEntete': 10,           # secondes pour la poignée de main
    'attenteSalon': 30,            # secondes pour créer ou rejoindre
    'attenteInvite': 900,          # un salon sans invité accepté ferme au bout de 15 minutes
    'attenteAccord': 60,           # une demande sans réponse expire
    'demandesPerdues': 3,          # refusées, expirées ou retirées : à la troisième, le salon ferme (nouveau code)
    'ping': 25,
    'silence': 70,                 # sans rien recevoir (même pas un « pong ») : coupé
    'tampon': 1_000_000,           # un destinataire trop lent est coupé
}

OP_SUITE, OP_TEXTE, OP_FERMER, OP_PING, OP_PONG = 0x0, 0x1, 0x8, 0x9, 0xA


class Coupure(Exception):
    def __init__(self, code=1000):
        super().__init__(code)
        self.code = code


class Seau:
    """Débit permis : `par_seconde`, avec une réserve de deux secondes."""

    def __init__(self, par_seconde):
        self.taux, self.max = par_seconde, 2 * par_seconde
        self.reste, self.quand = self.max, time.monotonic()

    def prendre(self, n):
        t = time.monotonic()
        self.reste = min(self.max, self.reste + (t - self.quand) * self.taux)
        self.quand = t
        if n > self.reste:
            return False
        self.reste -= n
        return True


def trame(op, data=b''):
    """Une trame du serveur vers le navigateur (jamais masquée)."""
    n = len(data)
    if n < 126:
        tete = struct.pack('!BB', 0x80 | op, n)
    elif n < 65536:
        tete = struct.pack('!BBH', 0x80 | op, 126, n)
    else:
        tete = struct.pack('!BBQ', 0x80 | op, 127, n)
    return tete + data


class Joueur:
    def __init__(self, relais, ecrivain, adresse):
        self.relais, self.ecrivain, self.adresse = relais, ecrivain, adresse
        self.role = None           # None, 'hote' ou 'invite'
        self.salon = None
        self.pseudo = None
        self.enfant = False
        self.ferme = False
        self.sorte = 'Avant'
        self.debit(LIMITES['debitAvant'])

    def debit(self, d):
        self.messages, self.octets = Seau(d[0]), Seau(d[1])

    def promouvoir(self, sorte):
        """Limites d'un joueur accepté. L'hôte les garde si l'invité part : sa partie est peut-être en route."""
        self.sorte = sorte
        self.debit(LIMITES['debit' + sorte])

    def taille_max(self):
        return LIMITES['taille' + self.sorte]

    def ecrire(self, data):
        if self.ferme:
            return
        if self.ecrivain.transport.get_write_buffer_size() > LIMITES['tampon']:
            self.ferme = True
            self.ecrivain.transport.abort()   # il ne lit plus : le tampon ne se viderait jamais
            return
        self.ecrivain.write(data)

    def dire(self, **message):
        self.ecrire(trame(OP_TEXTE, json.dumps(message, ensure_ascii=False, separators=(',', ':')).encode('utf-8')))

    def erreur(self, raison, texte):
        """Un refus ferme la connexion : chaque nouvel essai repasse par les limites."""
        self.dire(t='erreur', raison=raison, erreur=texte)
        self.couper()

    def couper(self, code=1000):
        if self.ferme:
            return
        try:
            self.ecrivain.write(trame(OP_FERMER, struct.pack('!H', code)))
        except Exception:
            pass
        self.ferme = True
        self.fermer()

    def fermer(self):
        self.ecrivain.close()
        asyncio.get_running_loop().call_later(LIMITES['fermeture'], self.ecrivain.transport.abort)


class Salon:
    def __init__(self, code, hote):
        self.code, self.hote = code, hote
        self.invite = None
        self.accepte = False
        self.n = 0                 # numéro de la demande : « accepter » vise celle que l'hôte a vue
        self.refusees = set()      # adresses refusées : elles ne dérangent plus ce salon (en mémoire)
        self.perdues = 0
        self.minuteur = None       # expiration de la demande en attente
        self.solitude = None       # fermeture faute d'invité accepté

    def arreter_solitude(self):
        if self.solitude:
            self.solitude.cancel()
            self.solitude = None

    def arreter_minuteur(self):
        if self.minuteur:
            self.minuteur.cancel()
            self.minuteur = None


class Relais:
    def __init__(self, origines):
        self.origines = set(origines)
        self.salons = {}
        self.connexions = {}       # adresse -> nombre
        self.essais = regles_hall.Limite(*LIMITES['essais'])
        self.creations = regles_hall.Limite(*LIMITES['creations'])
        self.codes_faux = regles_hall.Limite(*LIMITES['codesFaux'])
        self.bloque_jusqua = 0     # trop de mauvais codes en tout

    # ---------- salons ----------

    def pseudo_refuse(self, joueur, m):
        pseudo, enfant = m.get('pseudo'), m.get('enfant')
        if not isinstance(enfant, bool) or not isinstance(pseudo, str):
            raise Coupure(1008)
        if enfant:
            erreur = regles_hall.pseudo_enfant_erreur(pseudo)
        else:
            ok = regles_hall.pseudo_adulte_ok(pseudo) and not regles_hall.invite_contact(pseudo)   # pour tous, à deux
            erreur = None if ok else 'pseudo'
        if erreur:
            joueur.erreur(erreur, 'Pas de vrai prénom ni de nom.' if erreur == 'prenom' else 'Ce pseudo n’est pas accepté.')
            return True
        joueur.pseudo, joueur.enfant = pseudo, enfant
        return False

    def creer(self, joueur, m):
        if not self.creations.permis(joueur.adresse):
            return joueur.erreur('limite', 'Trop d’essais : attendez une minute.')
        if self.pseudo_refuse(joueur, m):
            return
        if sum(s.hote.adresse == joueur.adresse for s in self.salons.values()) >= LIMITES['salonsParAdresse']:
            return joueur.erreur('trop', 'Trop de parties ouvertes depuis cette connexion.')
        if len(self.salons) >= LIMITES['salons']:
            return joueur.erreur('plein', 'Trop de parties en ce moment : réessayez plus tard.')
        code = None
        while code is None or code in self.salons:
            code = ''.join(secrets.choice(LETTRES) for _ in range(4))
        joueur.role, joueur.salon = 'hote', Salon(code, joueur)
        self.salons[code] = joueur.salon
        joueur.dire(t='salon', code=code)
        self.attendre_invite(joueur.salon)

    def rejoindre(self, joueur, m):
        if not self.essais.permis(joueur.adresse) or time.monotonic() < self.bloque_jusqua:
            return joueur.erreur('limite', 'Trop d’essais : attendez une minute.')
        if self.pseudo_refuse(joueur, m):
            return
        code = m.get('code')
        salon = self.salons.get(code) if isinstance(code, str) else None
        if salon is None:
            if not self.codes_faux.permis('tous'):
                self.bloque_jusqua = time.monotonic() + LIMITES['codesFaux'][1]
            return joueur.erreur('code', 'Aucune partie avec ce code.')
        if salon.invite is not None:
            return joueur.erreur('complet', 'Cette partie a déjà deux joueurs.')
        if joueur.adresse in salon.refusees:   # l'hôte n'en voit rien
            joueur.dire(t='refuse')
            return joueur.couper()
        # Le filtre protège celui qui lit : avec un enfant, les deux pseudos suivent les règles des enfants, avant tout
        # affichage. Le message ne dit ni lequel gêne, ni qui est un enfant.
        hote = salon.hote
        if (hote.enfant or joueur.enfant) and any(regles_hall.pseudo_enfant_erreur(p) for p in (hote.pseudo, joueur.pseudo)):
            return joueur.erreur('ensemble', 'Pseudo refusé pour cette partie : les deux joueurs doivent en prendre un '
                                             'sans prénom ni nom.')
        salon.invite, salon.accepte = joueur, False
        salon.n += 1
        joueur.role, joueur.salon = 'invite', salon
        joueur.dire(t='attente')
        salon.hote.dire(t='demande', n=salon.n, pseudo=joueur.pseudo)
        salon.minuteur = asyncio.get_running_loop().call_later(LIMITES['attenteAccord'], self.expirer, salon, salon.n)

    def attendre_invite(self, salon):
        salon.arreter_solitude()
        salon.solitude = asyncio.get_running_loop().call_later(LIMITES['attenteInvite'], self.fermer_salon, salon, 'personne')

    def fermer_salon(self, salon, message):
        """Ferme un salon de l'intérieur : l'hôte reçoit `message`, un invité en attente « ferme »."""
        salon.arreter_minuteur()
        salon.arreter_solitude()
        self.salons.pop(salon.code, None)
        if salon.invite:
            self.ecarter(salon, 'ferme')
        hote = salon.hote
        hote.role = hote.salon = None
        hote.dire(t=message)
        hote.couper()

    def ecarter(self, salon, message):
        """Renvoie l'invité d'une demande en attente."""
        invite, salon.invite = salon.invite, None
        invite.role = invite.salon = None
        invite.dire(t=message)
        invite.couper()
        return invite

    def demande_perdue(self, salon):
        """Chaque demande montre un pseudo à l'hôte : un code n'en laisse passer que quelques-unes sans accord."""
        salon.arreter_minuteur()
        salon.perdues += 1
        if salon.perdues >= LIMITES['demandesPerdues']:
            self.fermer_salon(salon, 'epuise')

    def expirer(self, salon, n):
        if self.salons.get(salon.code) is not salon or salon.invite is None or salon.accepte or salon.n != n:
            return
        self.ecarter(salon, 'expire')
        salon.hote.dire(t='expiree')
        self.demande_perdue(salon)

    def repondre(self, joueur, m, oui):
        salon = joueur.salon
        if joueur.role != 'hote' or salon.invite is None or salon.accepte or m.get('n') != salon.n:
            return   # demande disparue entre-temps : rien à faire
        if oui:
            salon.arreter_minuteur()
            salon.arreter_solitude()
            invite = salon.invite
            salon.accepte = True
            joueur.promouvoir('Hote')
            invite.promouvoir('Invite')
            joueur.dire(t='entre', autre=invite.pseudo)
            invite.dire(t='entre', autre=joueur.pseudo)
        else:
            salon.refusees.add(self.ecarter(salon, 'refuse').adresse)
            self.demande_perdue(salon)

    def quitter(self, joueur):
        """Départ d'un joueur : l'hôte emporte le salon, l'invité libère sa place."""
        salon, role = joueur.salon, joueur.role
        joueur.salon = joueur.role = None
        if salon is None:
            return
        if role == 'hote':
            salon.arreter_minuteur()
            salon.arreter_solitude()
            self.salons.pop(salon.code, None)
            invite, salon.invite = salon.invite, None
            if invite:
                invite.salon = invite.role = None
                invite.dire(t='ferme')
                invite.couper()
        elif salon.invite is joueur:
            en_attente = not salon.accepte
            salon.invite, salon.accepte = None, False
            salon.hote.dire(t='parti')
            if en_attente:
                self.demande_perdue(salon)
            else:
                self.attendre_invite(salon)   # un invité accepté s'en va : le délai repart de zéro

    def recevoir(self, joueur, texte):
        try:
            m = json.loads(texte)
            t = m['t']
        except (ValueError, TypeError, KeyError, RecursionError):
            raise Coupure(1008)
        if t == 'quitter':
            raise Coupure(1000)
        if joueur.role is None and t == 'creer':
            self.creer(joueur, m)
        elif joueur.role is None and t == 'rejoindre':
            self.rejoindre(joueur, m)
        elif joueur.role == 'hote' and t in ('accepter', 'refuser'):
            self.repondre(joueur, m, t == 'accepter')
        elif t == 'relai':
            salon = joueur.salon
            if salon and salon.accepte:   # sinon : message en retard, perdu
                autre = salon.invite if joueur.role == 'hote' else salon.hote
                autre.dire(t='relai', d=m.get('d'))
        else:
            raise Coupure(1008)

    # ---------- WebSocket ----------

    async def poignee(self, lecteur, ecrivain):
        """Lit la demande HTTP. Renvoie l'adresse du visiteur, ou None après avoir répondu un refus."""
        def refus(etat):
            ecrivain.write(f'HTTP/1.1 {etat}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'.encode('ascii'))

        brut = await asyncio.wait_for(lecteur.readuntil(b'\r\n\r\n'), LIMITES['attenteEntete'])
        lignes = brut.decode('latin-1').split('\r\n')
        entetes = {}
        for ligne in lignes[1:]:
            nom, sep, valeur = ligne.partition(':')
            if sep:
                entetes[nom.strip().lower()] = valeur.strip()
        demande = lignes[0].split(' ')
        if len(demande) != 3 or demande[0] != 'GET' or demande[1].split('?')[0] != '/api/salon':
            return refus('404 Not Found')
        cle = entetes.get('sec-websocket-key', '')
        try:
            cle_ok = len(base64.b64decode(cle, validate=True)) == 16
        except (binascii.Error, ValueError):
            cle_ok = False
        if (entetes.get('upgrade', '').lower() != 'websocket' or entetes.get('sec-websocket-version') != '13' or not cle_ok):
            return refus('426 Upgrade Required')
        if entetes.get('origin') not in self.origines:
            return refus('403 Forbidden')
        adresse = (ecrivain.get_extra_info('peername') or ('?',))[0]
        if adresse == '127.0.0.1':   # nginx : c'est lui qui connaît le vrai visiteur
            adresse = entetes.get('x-real-ip', adresse)[:64]
        adresse = regles_hall.cle_adresse(adresse)
        if (sum(self.connexions.values()) >= LIMITES['connexions']
                or self.connexions.get(adresse, 0) >= LIMITES['connexionsParAdresse']):
            return refus('429 Too Many Requests')
        accord = base64.b64encode(hashlib.sha1((cle + GUID).encode('ascii')).digest()).decode('ascii')
        ecrivain.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                        f'Sec-WebSocket-Accept: {accord}\r\n\r\n').encode('ascii'))
        return adresse

    async def lire_trame(self, lecteur, joueur, deja):
        b1, b2 = await lecteur.readexactly(2)
        fin, op, n = b1 & 0x80, b1 & 0x0F, b2 & 0x7F
        if b1 & 0x70 or not b2 & 0x80:   # le navigateur masque toujours ses trames
            raise Coupure(1002)
        if n == 126:
            n = struct.unpack('!H', await lecteur.readexactly(2))[0]
        elif n == 127:
            n = struct.unpack('!Q', await lecteur.readexactly(8))[0]
        if op >= 0x8:
            if not fin or n > 125:
                raise Coupure(1002)
        elif deja + n > joueur.taille_max():   # refusé sur la longueur annoncée, sans rien lire de plus
            raise Coupure(1009)
        if not joueur.messages.prendre(1) or not joueur.octets.prendre(n):
            raise Coupure(1008)
        masque = await lecteur.readexactly(4)
        data = await lecteur.readexactly(n)
        if n:
            cle = int.from_bytes((masque * (n // 4 + 1))[:n], 'big')
            data = (int.from_bytes(data, 'big') ^ cle).to_bytes(n, 'big')
        return bool(fin), op, data

    async def converser(self, lecteur, joueur):
        morceaux = None   # message découpé en plusieurs trames
        debut = time.monotonic()
        entendu = ping = debut
        attente = None
        try:
            while not joueur.ferme:
                if attente is None:
                    attente = asyncio.ensure_future(
                        self.lire_trame(lecteur, joueur, len(morceaux) if morceaux is not None else 0))
                pas = max(0.01, ping + LIMITES['ping'] - time.monotonic())
                if joueur.salon is None:
                    pas = min(pas, max(0.01, debut + LIMITES['attenteSalon'] - time.monotonic()))
                finis, _ = await asyncio.wait({attente}, timeout=pas)
                t = time.monotonic()
                if joueur.salon is None and t - debut >= LIMITES['attenteSalon']:
                    raise Coupure(1008)
                if not finis and t - entendu >= LIMITES['silence']:
                    raise Coupure(1001)
                if t - ping >= LIMITES['ping']:   # à intervalle fixe, même si l'autre parle sans arrêt (nginx)
                    ping = t
                    joueur.ecrire(trame(OP_PING))
                if not finis:
                    continue
                fin, op, data = attente.result()
                attente, entendu = None, t
                if op == OP_FERMER:
                    raise Coupure(1000)
                if op == OP_PING:
                    joueur.ecrire(trame(OP_PONG, data))
                    continue
                if op == OP_PONG:
                    continue
                if op == OP_TEXTE and morceaux is None:
                    morceaux = bytearray(data)
                elif op == OP_SUITE and morceaux is not None:
                    morceaux += data
                else:
                    raise Coupure(1003)
                if fin:
                    try:
                        texte = bytes(morceaux).decode('utf-8')
                    except UnicodeDecodeError:
                        raise Coupure(1007)
                    morceaux = None
                    self.recevoir(joueur, texte)
        finally:
            if attente is not None:
                attente.cancel()
                try:
                    await attente
                except BaseException:
                    pass

    async def accueillir(self, lecteur, ecrivain):
        joueur = None
        try:
            adresse = await self.poignee(lecteur, ecrivain)
            if adresse is None:
                return
            joueur = Joueur(self, ecrivain, adresse)
            self.connexions[adresse] = self.connexions.get(adresse, 0) + 1
            await self.converser(lecteur, joueur)
        except Coupure as c:
            if joueur:
                joueur.couper(c.code)
        except (asyncio.TimeoutError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, ConnectionError, OSError):
            pass
        except Exception as e:   # le journal ne reçoit que la sorte d'erreur : ni adresse, ni message d'un joueur
            print(f'Erreur de salon : {type(e).__name__}', file=sys.stderr, flush=True)
        finally:
            if joueur:
                self.quitter(joueur)
                joueur.couper()
                reste = self.connexions.get(joueur.adresse, 1) - 1
                if reste > 0:
                    self.connexions[joueur.adresse] = reste
                else:
                    self.connexions.pop(joueur.adresse, None)
            else:
                ecrivain.close()


async def ouvrir(relais, port, hote='127.0.0.1'):
    boucle = asyncio.get_running_loop()
    # Même les erreurs imprévues d'asyncio ne doivent pas écrire d'adresse dans le journal.
    boucle.set_exception_handler(lambda _b, c: print(f"Erreur de salon : {type(c.get('exception')).__name__}",
                                                     file=sys.stderr, flush=True))
    return await asyncio.start_server(relais.accueillir, hote, port, limit=LIMITES['entete'])


async def servir(port, origines):
    s = await ouvrir(Relais(origines), port)
    print(f'Salons : 127.0.0.1:{port}', flush=True)
    async with s:
        await s.serve_forever()


def principal(argv):
    if argv[1:] != ['serveur']:
        print(__doc__)
        return 2
    origines = os.environ.get('SALON_ORIGINES', 'https://tower.izicraft.fr')
    asyncio.run(servir(int(os.environ.get('SALON_PORT', '8030')), [o.strip() for o in origines.split(',') if o.strip()]))
    return 0


if __name__ == '__main__':
    sys.exit(principal(sys.argv))
