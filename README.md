# MyLife Finance — Version Firebase Realtime Database (Gratuit) + GitHub Pages

Application complète de gestion financière personnelle étudiante construite en **HTML5, CSS3, JavaScript ES6, Firebase Authentication, Firebase Realtime Database (plan Spark 100% gratuit), Chart.js, Lucide Icons et IndexedDB**.

Fonctionne en **temps réel instantané** (comme une messagerie via WebSocket `onValue`) et est prête à être publiée directement sur **GitHub Pages**.

---

## Étape 1 : Configurer Firebase Realtime Database (100% Gratuit — Plan Spark)

1. Allez sur [Firebase Console](https://console.firebase.google.com/) et créez un projet (ex: `mylife-finance`).
2. **Ajouter une application Web** : cliquez sur l'icône `</>`, donnez un nom, et copiez votre `firebaseConfig`.
3. **Activer l'Authentification** :
   - Menu **Build → Authentication → Get started**.
   - Activez **Google**.
   - Activez **Email/Password**.
4. **Créer la Realtime Database (gratuite)** :
   - Menu **Build → Realtime Database → Create Database**.
   - Choisissez la région la plus proche (ex: `europe-west1`).
   - Démarrez en **Locked mode** (mode verrouillé).
   - Copiez l'URL de votre base (ex: `https://votre-projet-default-rtdb.europe-west1.firebasedatabase.app`).
5. **Appliquer les règles de sécurité** :
   - Allez dans **Realtime Database → Rules**.
   - Copiez tout le contenu du fichier `database.rules.json` et cliquez sur **Publish**.
   - Chaque utilisateur ne peut lire/écrire que sa propre branche `users/{uid}/...`.
6. **Coller votre configuration dans `js/firebase.js`** :
   Ouvrez `js/firebase.js` et remplacez `apiKey`, `authDomain`, **`databaseURL`**, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.

---

## Étape 2 : Publier sur GitHub Pages (Gratuit)

1. Créez un nouveau dépôt public sur GitHub (ex: `mylife-finance`).
2. Uploadez **tous les fichiers** de ce dossier (`index.html`, `css/`, `js/`, `database.rules.json`, `README.md`) à la racine du dépôt :
   ```bash
   git init
   git add .
   git commit -m "Initial commit: MyLife Finance RTDB"
   git branch -M main
   git remote add origin https://github.com/VOTRE_PSEUDO/mylife-finance.git
   git push -u origin main
   ```
3. Sur GitHub, allez dans **Settings → Pages** :
   - Source : **Deploy from a branch**
   - Branch : `main` / `/ (root)` → cliquez sur **Save**.
4. Après 1 minute, votre site est en ligne à l'adresse :
   `https://VOTRE_PSEUDO.github.io/mylife-finance/`
5. **IMPORTANT pour la connexion Google** :
   - Retournez dans **Firebase Console → Authentication → Settings → Authorized domains**.
   - Cliquez sur **Add domain** et ajoutez `VOTRE_PSEUDO.github.io`.

---

## Test en local (avant GitHub)
```bash
python -m http.server 8080
```
Ouvrez `http://localhost:8080`. Vous pouvez aussi cliquer sur **Explorer en Mode Démo** sur l'écran de connexion pour tout tester immédiatement sans Firebase.
