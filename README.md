# Albert Chat — Interface Vocale

Interface web pour parler avec l'Albert API (DINUM).  
Transcription audio via **Whisper** + chat en streaming avec **Mistral/GPT OSS**.

## Prérequis

- [Node.js](https://nodejs.org) v18 ou plus récent
- clef albert dans .env

## Installation & lancement

```bash
# 1. Installer les dépendances
npm install

# 2. Lancer le serveur
npm start
```

Puis ouvrir **http://localhost:3000** dans votre navigateur.

## Utilisation

1. Entrez votre clé API Albert dans le champ en haut
2. Cliquez sur le 🎙 bouton micro pour parler
3. L'enregistrement s'arrête automatiquement après 2 secondes de silence
4. La transcription Whisper se fait côté serveur, puis la réponse est streamée

## Structure

```
albert-app/
├── server.js        ← Serveur Express (proxy vers Albert API)
├── package.json
├── .env
└── public/
    └── index.html   ← Interface utilisateur
```

## Clé API

Obtenez une clé sur : https://albert.sites.beta.gouv.fr  
(Réservé aux agents de la fonction publique d'État)
