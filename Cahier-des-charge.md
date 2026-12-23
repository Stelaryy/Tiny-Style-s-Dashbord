# Cahier des charges — Tiny-style's Dashboard

| | |
|---|---|
| **Auteur** | Ahmed |
| **Création** | 15/12/2026 |
| **Version du document** | 0.2 |
| **Version du projet visée** | v1.0 |

> Ce fichier est vivant : on coche les cases, on met à jour les statuts et on ajoute une ligne au
> journal (section 9) à chaque séance de travail.

**Légende des statuts :** ⬜ à faire · 🔄 en cours ou à valider · ✅ fait et validé · ⏸ reporté (version ultérieure)

---

## 1. Présentation

Tiny-style's Dashboard est un tableau de bord personnel, léger et conçu sur mesure, écrit en Python.
Il affiche en un coup d'œil l'heure, la météo, la musique en cours et l'état de la machine
(températures CPU/GPU, vitesse des ventilateurs, stockage). Il se lance comme une vraie application
Windows (`.exe`) et doit **ressembler à son auteur** : identité visuelle entièrement personnalisable.

## 2. Contexte et besoin

- Aujourd'hui : **un seul PC** (le portable). Le PC fixe (jeu) arrivera plus tard.
- Besoin immédiat : voir en un coup d'œil l'état de sa machine, sans ouvrir plusieurs outils.
- Besoin futur : voir l'état des deux PC (fixe + portable) sur un seul écran.
- Projet personnel, également un terrain d'apprentissage (Python, FastAPI, TypeScript, packaging).

## 3. Objectifs

1. Un dashboard léger, qui consomme très peu de ressources (utilisable pendant le jeu).
2. Une interface au style entièrement personnel.
3. Une application autonome lançable par double-clic (`.exe`).
4. *(Plus tard, v2.0)* Une supervision des deux PC depuis un seul écran, via le réseau local.

## 4. Périmètre

**Inclus (v1.0) :** widgets de base, capteurs matériels, stockage et `.exe`, pour **un seul PC**.

**Hors périmètre pour l'instant :** accès depuis Internet, version mobile/téléphone, macOS/Linux,
historique long terme des mesures, alertes par notification.

## 5. Stack technique (décidée)

| Couche | Choix | Raison |
|---|---|---|
| Langage | Python | Simple, propre, bon accès au système |
| Agent / API | FastAPI + uvicorn (REST + WebSocket) | Léger, temps réel, même code pour les deux PC |
| Système | psutil | CPU, RAM, disques, batterie |
| Capteurs | LibreHardwareMonitor via pythonnet ; pynvml si GPU NVIDIA | psutil ne lit pas les températures sous Windows |
| Météo | API Open-Meteo (httpx) | Gratuite, sans clé |
| Musique | API média Windows (paquets `winrt`) | Fonctionne avec n'importe quel lecteur |
| Interface | HTML / CSS / JavaScript (TypeScript plus tard) | Liberté totale de design |
| Fenêtre | pywebview | Fenêtre native autour de l'interface web |
| Packaging | PyInstaller (Nuitka envisagé plus tard) | Génération du `.exe` |

## 6. Fonctionnalités

### 6.1 Widgets de base

| ID | Fonctionnalité | Priorité | Statut |
|---|---|---|---|
| F01 | Heure et date (locale, mise à jour chaque seconde) | Haute | ✅ |
| F02 | Météo actuelle (température, ressenti, vent, icône) | Haute | ✅ |
| F03 | Musique : titre, artiste, contrôles lecture/pause | Moyenne | ✅ |

### 6.2 Informations machine

| ID | Fonctionnalité | Priorité | Statut |
|---|---|---|---|
| F04 | Charge CPU et RAM, avec graphique en direct | Haute | ✅ |
| F05 | Stockage : espace utilisé/libre par disque | Haute | ✅ |
| F06 | Batterie du portable | Basse | ✅ |
| F07 | Température CPU | Haute | ✅ |
| F08 | Température GPU | Haute | ✅ |
| F09 | Vitesse des ventilateurs | Moyenne | ✅ |

### 6.3 Application et réseau

| ID | Fonctionnalité | Priorité | Statut |
|---|---|---|---|
| F10 | Lancement comme application (`.exe`) | Haute | ✅ |
| F11 | Thème personnalisable (variables CSS) | Moyenne | ✅ |
| F12 | Affichage des infos du 2e PC (réseau local) | Haute | ⏸ v2.0 |
| F13 | Sécurité : token partagé, écoute limitée au réseau local | Haute | ⏸ v2.0 |
| F14 | Découverte automatique des PC (zeroconf) | Basse | ⏸ v2.0 |
| F15 | Menu déroulant en haut (paramètres, options, accent, forme des cartes) | Haute | ✅ |
| F16 | Cartes modulables : placement et taille libres au pixel près (glisser, coin de redimensionnement), masquer, sauvegarde | Haute | ✅ |
| F17 | Cartes interactives : clic pour agrandir et voir plus de détails | Haute | ✅ |
| F18 | Météo refondue : lieu par ville ou latitude/longitude, prévisions heure par heure et sur 7 jours | Haute | ✅ |
| F19 | Horloge complète : fuseaux mondiaux, 12/24 h, alarmes, minuteur, chronomètre | Haute | ✅ |
| F20 | Style "liquid glass" (Tailwind) : cartes en verre dépoli, flou réglable, fond d'écran au choix, couleurs adaptées au fond | Haute | ✅ |

## 7. Contraintes et exigences

**Performance :** lecture des capteurs 1 fois par seconde au maximum, impact négligeable en jeu.

**Compatibilité :** Windows 10/11. Python récent compatible avec pythonnet (à vérifier avant de figer).

**Droits :** la lecture des capteurs via LibreHardwareMonitor demande les droits administrateur.

**Sécurité :** aucun secret dans le code (config hors Git), aucune redirection de port sur la box,
écoute locale par défaut.

**Qualité des données :** tout champ de mesure peut être absent (`null`) ; l'interface ne plante pas.

## 8. Feuille de route

| Jalon | Contenu | Statut |
|---|---|---|
| **v0.1 — Prototype de base** | Agent FastAPI, heure, météo, CPU/RAM, stockage, thème CSS, lanceur | ✅ validé sur le portable |
| **v0.2 — Capteurs** | Températures CPU/GPU, ventilateurs (sur le PC disponible) | ✅ validé en administrateur (pilote PawnIO requis) |
| **v0.3 — Musique** | Widget lecteur via l'API média Windows | ✅ validé |
| **v0.4 — Application** | `.exe` fonctionnel (droits admin, DLL embarquée) | ✅ validé (admin OK) |
| **v1.0 — Un PC, finitions** | Identité visuelle finale, stabilité, documentation | ✅ validé |
| **v1.1 — Personnalisation** | Menu déroulant, cartes modulables, cartes cliquables avec détails | ✅ |
| **v1.2 — Météo et horloge** | Refonte de la météo (lieu, semaine) et horloge complète | ✅ |
| **v1.3 — Style liquid glass** | Refonte visuelle (Tailwind, verre dépoli), fond d'écran personnalisable | ✅ |
| **v2.0 — Deux PC** (version de développement, quand le 2e PC sera là) | Lien réseau entre fixe et portable, token, pare-feu | ⏸ |

## 9. Journal d'avancement

| Date | Ce qui a été fait | Prochaine étape |
|---|---|---|
| 15/12/2026 | Choix de la stack, prototype v0.1 écrit, squelette du dépôt, ce cahier des charges | Tester le prototype sur le portable |
| 15/12/2026 | Périmètre recentré sur un seul PC ; lien entre deux PC reporté en v2.0 | Valider v0.1 puis v0.2 (capteurs) |
| 15/12/2026 | v0.1 validée : la fenêtre s'ouvre avec les données | Démarrer v0.2 (températures CPU/GPU, ventilateurs) |
| 15/12/2026 | v0.2 écrite : capteurs via LibreHardwareMonitor (pythonnet), carte « Capteurs » | Tester en administrateur sur le portable |
| 16/12/2026 | v0.2 validée : températures affichées en mode administrateur (PawnIO installé) | Démarrer v0.3 (musique) |
| 16/12/2026 | v0.3 écrite : widget musique (titre, artiste, pochette, précédent/pause/suivant) | Tester dans la fenêtre |
| 16/12/2026 | v0.3 validée : carte musique affichée, boutons précédent/pause/suivant fonctionnels | Démarrer v0.4 (`.exe`) |
| 16/12/2026 | v0.4 : `scripts/build.bat` génère `dist/TinyStylesDashboard.exe` (admin, frontend et DLL embarqués) | Tester le .exe (capteurs, musique, antivirus) |
| 16/12/2026 | v0.4 validée : le .exe se lance sans erreur, droits administrateur OK (correctif logs uvicorn en mode `--windowed`) | Démarrer v1.0 (identité visuelle, stabilité, documentation) |
| 16/12/2026 | v1.0 : thème « nature » (vert #4ade80), bannière de connexion perdue, retry météo, erreur de port explicite, échappement HTML, README et architecture à jour | Valider visuellement dans le .exe |
| 16/12/2026 | v1.0 validée : l'application se lance proprement avec le thème nature | v2.0 (deux PC) quand le 2e PC sera disponible |
| 16/12/2026 | v1.1 écrite : menu du haut, disposition modulable (glisser, taille, masquer), cartes agrandissables avec détails, préférences dans `prefs.json` | Tester dans le .exe |
| 19/12/2026 | v1.1 validée : placement et taille libres, contenu adaptatif, zone fixe sans défilement | Démarrer v1.2 (météo et horloge) |
| 19/12/2026 | v1.2 validée : météo par ville ou coordonnées avec prévisions sur 7 jours, horloge complète (fuseaux, alarmes, minuteur, chronomètre) | v2.0 (deux PC) quand le 2e PC sera disponible |
| 23/12/2026 | v1.3 validée : style liquid glass (Tailwind), flou et voile réglables, fond d'écran au choix avec couleurs de cartes et d'écriture adaptées | v2.0 (deux PC) quand le 2e PC sera disponible |

## 10. Risques

| Risque | Impact | Parade |
|---|---|---|
| Anti-cheat qui n'aime pas le driver de LibreHardwareMonitor | Bloquer le jeu | Tester avec ses jeux ; pouvoir arrêter l'agent facilement |
| Faux positifs antivirus sur le `.exe` | Application bloquée | Tester tôt ; envisager Nuitka |
| DLL .NET difficile à embarquer avec PyInstaller | Pas de `.exe` fonctionnel | Tester le packaging dès v0.2 |
| Incompatibilité pythonnet / version de Python | Capteurs illisibles | Vérifier avant de choisir la version |
| Capteurs différents entre les deux PC | Données manquantes | Contrat JSON avec champs optionnels |

## 11. Décisions prises

- **Un seul PC pour la v1.0** : le dashboard lit uniquement la machine locale. Le 2e PC viendra dans une version de développement (v2.0), quand il sera disponible.
- **Réseau plutôt que câble USB** pour relier les deux PC (v2.0) : le PC fixe n'a pas de Thunderbolt/USB4.
- **Architecture déjà prête pour le 2e PC** : l'agent est séparé de l'interface et le contrat JSON contient `host`, donc la v2.0 n'impose pas de tout réécrire.
- **Interface web dans une fenêtre pywebview** plutôt que Qt ou Flet : liberté de design et compétences web existantes.
- **Prototype d'abord sans capteurs**, testé sur le portable.

## 12. Idées pour plus tard

- Historique des températures, graphiques sur plusieurs minutes
- Alertes (température trop haute, disque presque plein)
- Plusieurs thèmes, mode clair/sombre
- Widgets déplaçables et personnalisables
- Version consultable depuis le téléphone
- Réseau : débit, ping