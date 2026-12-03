"""Salons à deux (spec 027, lot 1) : python3 -m unittest discover -s tools/salon"""
import asyncio
import base64
import json
import os
import struct
import sys
import tempfile
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import salon  # noqa: E402

ORIGINE = 'https://tower.izicraft.fr'


class Client:
    """Un navigateur très simple."""

    def __init__(self, lecteur, ecrivain, etat):
        self.lecteur, self.ecrivain, self.etat = lecteur, ecrivain, etat

    @classmethod
    async def ouvrir(cls, port, origine=ORIGINE, ip=None, chemin='/api/salon'):
        lecteur, ecrivain = await asyncio.open_connection('127.0.0.1', port)
        cle = base64.b64encode(os.urandom(16)).decode()
        entetes = [f'GET {chemin} HTTP/1.1', 'Host: x', 'Upgrade: websocket', 'Connection: Upgrade',
                   f'Sec-WebSocket-Key: {cle}', 'Sec-WebSocket-Version: 13']
        if origine:
            entetes.append(f'Origin: {origine}')
        if ip:
            entetes.append(f'X-Real-IP: {ip}')
        ecrivain.write(('\r\n'.join(entetes) + '\r\n\r\n').encode())
        reponse = await asyncio.wait_for(lecteur.readuntil(b'\r\n\r\n'), 2)
        return cls(lecteur, ecrivain, int(reponse.split()[1]))

    def trame(self, data, op=1, fin=True):
        n, masque = len(data), os.urandom(4)
        tete = bytes([(0x80 if fin else 0) | op])
        if n < 126:
            tete += bytes([0x80 | n])
        elif n < 65536:
            tete += bytes([0x80 | 126]) + struct.pack('!H', n)
        else:
            tete += bytes([0x80 | 127]) + struct.pack('!Q', n)
        self.ecrivain.write(tete + masque + bytes(b ^ masque[i % 4] for i, b in enumerate(data)))

    def dire(self, **m):
        self.trame(json.dumps(m).encode())

    async def trame_recue(self, delai=2):
        b1, b2 = await asyncio.wait_for(self.lecteur.readexactly(2), delai)
        n = b2 & 0x7F
        if n == 126:
            n = struct.unpack('!H', await self.lecteur.readexactly(2))[0]
        elif n == 127:
            n = struct.unpack('!Q', await self.lecteur.readexactly(8))[0]
        return b1 & 0x0F, await self.lecteur.readexactly(n)

    async def lire(self):
        """Le prochain message ; {'t': 'coupe', 'code': n} si le serveur ferme."""
        while True:
            try:
                op, data = await self.trame_recue()
            except (asyncio.IncompleteReadError, ConnectionError):
                return {'t': 'coupe', 'code': None}
            if op == 1:
                return json.loads(data)
            if op == 8:
                return {'t': 'coupe', 'code': struct.unpack('!H', data[:2])[0]}

    async def silence(self):
        try:
            op, data = await self.trame_recue(0.15)
        except asyncio.TimeoutError:
            return True
        return False

    def fermer(self):
        self.ecrivain.close()


class Salons(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.avant = dict(salon.LIMITES)
        self.relais = salon.Relais([ORIGINE])
        self.serveur = await salon.ouvrir(self.relais, 0)
        self.port = self.serveur.sockets[0].getsockname()[1]
        self.clients = []

    async def asyncTearDown(self):
        for c in self.clients:
            c.fermer()
        self.serveur.close()
        await asyncio.sleep(0.05)
        salon.LIMITES.clear()
        salon.LIMITES.update(self.avant)

    async def client(self, **k):
        c = await Client.ouvrir(self.port, **k)
        self.clients.append(c)
        return c

    async def hote(self, pseudo='Gros Dragon', enfant=False, **k):
        c = await self.client(**k)
        c.dire(t='creer', pseudo=pseudo, enfant=enfant)
        m = await c.lire()
        self.assertEqual(m['t'], 'salon')
        self.assertRegex(m['code'], f'^[{salon.LETTRES}]{{4}}$')
        return c, m['code']

    async def demander(self, code, pseudo='Petit Troll', enfant=False, **k):
        c = await self.client(**k)
        c.dire(t='rejoindre', code=code, pseudo=pseudo, enfant=enfant)
        return c, await c.lire()

    # critère 1
    async def test_accepte_les_deux_voient_le_pseudo(self):
        h, code = await self.hote()
        i, m = await self.demander(code, pseudo='Renard Bleu 27', enfant=True)
        self.assertEqual(m, {'t': 'attente'})   # rien sur l'hôte avant l'accord
        demande = await h.lire()
        self.assertEqual(demande, {'t': 'demande', 'n': 1, 'pseudo': 'Renard Bleu 27'})
        h.dire(t='relai', d='secret')            # avant l'accord : rien ne passe
        i.dire(t='relai', d='secret')
        self.assertTrue(await i.silence())
        h.dire(t='accepter', n=1)
        self.assertEqual(await h.lire(), {'t': 'entre', 'autre': 'Renard Bleu 27'})
        self.assertEqual(await i.lire(), {'t': 'entre', 'autre': 'Gros Dragon'})
        h.dire(t='relai', d={'vague': 1})
        self.assertEqual(await i.lire(), {'t': 'relai', 'd': {'vague': 1}})
        i.dire(t='relai', d=['poser'])
        self.assertEqual(await h.lire(), {'t': 'relai', 'd': ['poser']})

    async def test_refuse_ne_recoit_rien(self):
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        h.dire(t='refuser', n=1)
        self.assertEqual(await i.lire(), {'t': 'refuse'})
        self.assertEqual((await i.lire())['t'], 'coupe')
        _, m = await self.demander(code)          # même connexion internet : plus rien n'arrive à l'hôte
        self.assertEqual(m, {'t': 'refuse'})
        self.assertTrue(await h.silence())
        _, m = await self.demander(code, ip='10.8.0.1')
        self.assertEqual(m['t'], 'attente')

    async def test_trois_refus_ferment_le_salon(self):
        h, code = await self.hote()
        for n in (1, 2, 3):
            i, _ = await self.demander(code, ip=f'10.8.1.{n}')
            await h.lire()
            h.dire(t='refuser', n=n)
            self.assertEqual(await i.lire(), {'t': 'refuse'})
        self.assertEqual(await h.lire(), {'t': 'epuise'})
        _, m = await self.demander(code, ip='10.8.1.9')
        self.assertEqual(m['raison'], 'code')

    async def test_demandes_retirees_comptent(self):
        h, code = await self.hote()
        for n in (1, 2, 3):
            i, _ = await self.demander(code)
            await h.lire()
            i.dire(t='quitter')
            self.assertEqual(await h.lire(), {'t': 'parti'})
        self.assertEqual(await h.lire(), {'t': 'epuise'})
        self.assertEqual(self.relais.salons, {})

    async def test_demande_sans_reponse_expire(self):
        salon.LIMITES['attenteAccord'] = 0.1
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        self.assertEqual(await i.lire(), {'t': 'expire'})
        self.assertEqual(await h.lire(), {'t': 'expiree'})
        j, m = await self.demander(code)          # expirée n'est pas refusée
        self.assertEqual(m['t'], 'attente')
        n = (await h.lire())['n']
        h.dire(t='accepter', n=n)
        self.assertEqual((await h.lire())['t'], 'entre')
        await asyncio.sleep(0.2)                  # l'accord arrête le minuteur
        self.assertTrue(await h.silence())

    async def test_accepter_ne_vise_que_la_demande_vue(self):
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        i.dire(t='quitter')
        self.assertEqual(await h.lire(), {'t': 'parti'})
        j, _ = await self.demander(code, pseudo='Autre Venu')
        self.assertEqual((await h.lire())['n'], 2)
        h.dire(t='accepter', n=1)                 # clic en retard sur la première demande
        self.assertTrue(await j.silence())

    async def test_hote_parti_le_salon_disparait(self):
        h, code = await self.hote()
        i, _ = await self.demander(code)
        h.fermer()
        self.assertEqual(await i.lire(), {'t': 'ferme'})
        _, m = await self.demander(code)
        self.assertEqual(m['raison'], 'code')

    # critère 2
    async def test_troisieme_joueur_refuse(self):
        h, code = await self.hote()
        await self.demander(code)
        _, m = await self.demander(code)
        self.assertEqual(m['raison'], 'complet')

    async def test_mauvais_codes_limites_par_adresse(self):
        h, code = await self.hote(ip='10.0.0.1')
        for _ in range(10):
            c, m = await self.demander('AAAA', ip='10.0.0.2')
            self.assertEqual(m['raison'], 'code')
            self.assertEqual((await c.lire())['t'], 'coupe')   # un refus ferme la connexion
            await asyncio.sleep(0.01)
        _, m = await self.demander(code, ip='10.0.0.2')   # même le bon code attend
        self.assertEqual(m['raison'], 'limite')
        _, m = await self.demander(code, ip='10.0.0.3')   # une autre adresse passe
        self.assertEqual(m['t'], 'attente')

    async def test_adresses_ipv6_du_meme_foyer(self):
        a = salon.regles_hall.cle_adresse('2001:db8::1111:2:3:4')
        self.assertEqual(a, salon.regles_hall.cle_adresse('2001:db8:0:0:2222:2:3:4'))
        self.assertNotEqual(a, salon.regles_hall.cle_adresse('2001:db8:0:1::1'))

    async def test_trop_de_mauvais_codes_en_tout(self):
        salon.LIMITES['codesFaux'] = (3, 60)
        self.relais.codes_faux = salon.regles_hall.Limite(3, 60)
        h, code = await self.hote()
        for i in range(4):
            _, m = await self.demander('AAAA', ip=f'10.5.0.{i}')
            self.assertEqual(m['raison'], 'code')
        _, m = await self.demander(code, ip='10.5.1.1')
        self.assertEqual(m['raison'], 'limite')

    async def test_creations_limitees(self):
        for i in range(10):
            c = await self.client(ip='10.6.0.1')
            c.dire(t='creer', pseudo='Léo', enfant=True)
            self.assertEqual((await c.lire())['raison'], 'prenom')
            self.assertEqual((await c.lire())['t'], 'coupe')
            await asyncio.sleep(0.01)
        c = await self.client(ip='10.6.0.1')
        c.dire(t='creer', pseudo='Gros Dragon', enfant=False)
        self.assertEqual((await c.lire())['raison'], 'limite')

    async def test_invite_parti_la_partie_en_route_ne_coupe_pas_l_hote(self):
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        h.dire(t='accepter', n=1)
        await h.lire()
        i.fermer()
        self.assertEqual(await h.lire(), {'t': 'parti'})
        h.dire(t='relai', d='x' * 40_000)
        self.assertTrue(await h.silence())
        self.assertIn(code, self.relais.salons)

    async def test_destinataire_qui_ne_lit_pas(self):
        salon.LIMITES.update(tampon=10_000, debitHote=(1000, 100_000_000))
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        h.dire(t='accepter', n=1)
        await h.lire()
        i.ecrivain.transport.pause_reading()
        for _ in range(300):
            h.dire(t='relai', d='x' * 60_000)
            await h.ecrivain.drain()
        self.assertEqual(await h.lire(), {'t': 'parti'})

    async def test_pings_meme_quand_on_parle(self):
        salon.LIMITES['ping'] = 0.1
        h, code = await self.hote()
        for _ in range(4):
            h.dire(t='relai', d=1)
            await asyncio.sleep(0.05)
        self.assertEqual((await h.trame_recue())[0], 9)

    async def test_autre_origine_et_autre_chemin(self):
        for k, etat in (({'origine': 'https://ailleurs.example'}, 403), ({'origine': None}, 403),
                        ({'chemin': '/api/hall'}, 404), ({}, 101)):
            self.assertEqual((await self.client(**k)).etat, etat, k)

    async def test_message_trop_gros(self):
        c = await self.client()
        c.trame(b'x' * (salon.LIMITES['tailleAvant'] + 1))
        self.assertEqual(await c.lire(), {'t': 'coupe', 'code': 1009})

    async def test_message_trop_gros_en_morceaux(self):
        c = await self.client()
        c.trame(b'x' * 800, fin=False)
        c.trame(b'x' * 800, op=0)
        self.assertEqual(await c.lire(), {'t': 'coupe', 'code': 1009})

    async def test_message_en_morceaux(self):
        c = await self.client()
        texte = json.dumps({'t': 'creer', 'pseudo': 'Gros Dragon', 'enfant': False}).encode()
        c.trame(texte[:10], fin=False)
        c.trame(texte[10:], op=0)
        self.assertEqual((await c.lire())['t'], 'salon')

    async def test_tailles_apres_accord(self):
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        h.dire(t='accepter', n=1)
        await h.lire()
        await i.lire()
        gros = 'x' * 40_000
        h.dire(t='relai', d=gros)
        self.assertEqual((await i.lire())['d'], gros)
        i.dire(t='relai', d='x' * salon.LIMITES['tailleInvite'])
        self.assertEqual(await i.lire(), {'t': 'coupe', 'code': 1009})
        self.assertEqual(await h.lire(), {'t': 'parti'})

    async def test_trop_de_messages(self):
        c = await self.client()
        for _ in range(30):
            c.trame(b'', op=9)
        while (m := await c.lire())['t'] != 'coupe':
            pass
        self.assertEqual(m['code'], 1008)

    async def test_messages_incorrects(self):
        for brut in (b'pas du json', b'[1]', b'{"t":"inconnu"}', b'{"t":"creer","pseudo":5,"enfant":false}',
                     b'{"t":"accepter","n":1}', b'[' * 1000):
            c = await self.client()
            c.trame(brut)
            self.assertEqual((await c.lire())['t'], 'coupe', brut[:40])
        self.assertEqual(self.relais.salons, {})

    async def test_trois_salons_par_adresse_vingt_en_tout(self):
        for _ in range(3):
            await self.hote(ip='10.1.0.1')
        c = await self.client(ip='10.1.0.1')
        c.dire(t='creer', pseudo='Gros Dragon', enfant=False)
        self.assertEqual((await c.lire())['raison'], 'trop')
        for i in range(17):
            await self.hote(ip=f'10.2.0.{i}')
        c = await self.client(ip='10.3.0.1')
        c.dire(t='creer', pseudo='Gros Dragon', enfant=False)
        self.assertEqual((await c.lire())['raison'], 'plein')

    async def test_connexions_par_adresse(self):
        for _ in range(salon.LIMITES['connexionsParAdresse']):
            self.assertEqual((await self.client(ip='10.4.0.1')).etat, 101)
        self.assertEqual((await self.client(ip='10.4.0.1')).etat, 429)

    async def test_sans_salon_on_est_coupe(self):
        salon.LIMITES['attenteSalon'] = 0.1
        c = await self.client()
        self.assertEqual((await c.lire())['t'], 'coupe')

    async def test_silence_coupe_et_libere_le_salon(self):
        salon.LIMITES.update(ping=0.05, silence=0.2)
        h, code = await self.hote()
        self.assertEqual((await h.lire())['t'], 'coupe')   # ne répond pas aux « ping »
        await asyncio.sleep(0.05)
        self.assertEqual(self.relais.salons, {})

    async def test_pseudos_filtres(self):
        for pseudo, enfant, raison in (('Léo', True, 'prenom'), ('ajoute mon snap', True, 'pseudo'),
                                       ('Renard Bleu 27', False, 'pseudo'), ('<b>x</b>', False, 'pseudo')):
            c = await self.client()
            c.dire(t='creer', pseudo=pseudo, enfant=enfant)
            self.assertEqual((await c.lire())['raison'], raison, pseudo)
        h, code = await self.hote()
        _, m = await self.demander(code, pseudo='Arthur26', enfant=True)
        self.assertEqual(m['raison'], 'prenom')
        self.assertTrue(await h.silence())   # l'hôte ne voit jamais un pseudo refusé

    async def test_invitation_a_se_contacter_refusee_a_tous(self):
        c = await self.client()
        c.dire(t='creer', pseudo='Ajoute mon snap', enfant=False)
        self.assertEqual((await c.lire())['raison'], 'pseudo')

    async def test_le_filtre_protege_l_enfant_qui_lit(self):
        h, code = await self.hote(pseudo='Renard Bleu 27', enfant=True)   # hôte enfant, invité qui se dit adulte
        _, m = await self.demander(code, pseudo='Leo Martin')
        self.assertEqual(m['raison'], 'ensemble')
        self.assertTrue(await h.silence())
        _, m = await self.demander(code, pseudo='Gros Dragon')
        self.assertEqual(m['t'], 'attente')
        h, code = await self.hote(pseudo='Leo Martin', ip='10.7.0.1')     # hôte adulte, invité enfant
        _, m = await self.demander(code, pseudo='Renard Bleu 27', enfant=True)
        self.assertEqual(m['raison'], 'ensemble')
        self.assertTrue(await h.silence())
        _, m = await self.demander(code, pseudo='Paul Durand')            # entre adultes : permis
        self.assertEqual(m['t'], 'attente')

    async def test_personne_ne_vient(self):
        salon.LIMITES['attenteInvite'] = 0.1
        h, code = await self.hote()
        i, _ = await self.demander(code)          # une demande en attente ne retient pas le salon
        await h.lire()
        self.assertEqual(await h.lire(), {'t': 'personne'})
        self.assertEqual(await i.lire(), {'t': 'ferme'})
        self.assertEqual(self.relais.salons, {})

    async def test_partie_a_deux_gardee_puis_delai_relance(self):
        salon.LIMITES['attenteInvite'] = 0.2
        h, code = await self.hote()
        i, _ = await self.demander(code)
        await h.lire()
        h.dire(t='accepter', n=1)
        await h.lire()
        await asyncio.sleep(0.3)
        self.assertIn(code, self.relais.salons)
        i.fermer()
        self.assertEqual(await h.lire(), {'t': 'parti'})
        self.assertEqual(await h.lire(), {'t': 'personne'})

    # critère 3
    async def test_rien_sur_le_disque(self):
        ecritures = []

        def noter(evenement, args):
            if not actif:
                return
            if evenement == 'open':
                mode, drapeaux = args[1], args[2]
                if (isinstance(mode, str) and set(mode) & set('wax+')) or drapeaux & (os.O_WRONLY | os.O_RDWR | os.O_CREAT):
                    ecritures.append(args[0])
            elif evenement in ('os.mkdir', 'os.rename', 'os.remove', 'sqlite3.connect'):
                ecritures.append(evenement)

        actif = False
        sys.addaudithook(noter)
        ici = os.getcwd()
        with tempfile.TemporaryDirectory() as d:
            os.chdir(d)
            actif = True
            try:
                h, code = await self.hote()
                i, _ = await self.demander(code)
                await h.lire()
                h.dire(t='accepter', n=1)
                await i.lire()
                h.fermer()
                await i.lire()
                actif = False
                self.assertEqual(os.listdir(d), [])
            finally:
                actif = False
                os.chdir(ici)
        self.assertEqual(ecritures, [])


if __name__ == '__main__':
    unittest.main()
