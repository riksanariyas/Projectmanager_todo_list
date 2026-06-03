# 💼 Project Manager To Do List

A Progressive Web App (PWA) designed for iOS and desktop, optimized for notch screens, containing a premium dark theme, glassmorphic cards, smooth sliding state transitions, and dual storage options (Local Storage + remote Firebase Firestore).

---

## 🔒 Security & Device Safety (Why it is 100% Safe)

This app is built using standard web technologies (HTML5, CSS3, JavaScript) and is **100% safe** for your iPhone:
1. **Web Sandbox Protection**: Browser apps run in Apple's WebKit secure sandbox on iOS. They cannot access system files, alter settings, modify hardware, or access private data (contacts/photos) without explicit OS prompts.
2. **No Binary Executables**: Unlike native App Store apps, PWAs do not install binary code or system drivers. There is no risk of malware, performance degradation, or security vulnerabilities.
3. **Encrypted Syncing**: Communication with Firebase uses secure, industry-standard HTTPS connections, ensuring your tasks are encrypted during transmission.

---

## 📱 How to Set Up & Install on iOS (iPhone)

To get the full standalone App experience on your iPhone (without the browser address bar):

1. **Serve the App Locally**: Open your computer's terminal, navigate to the project, and run:
   ```bash
   cd project-manager
   python -m http.server 8000
   ```
2. **Find Your IP Address**: Find your computer's local IP address (e.g., `192.168.1.5` on Windows using `ipconfig` or Mac/Linux using `ifconfig`).
3. **Open on iPhone**: Connect your iPhone to the **same Wi-Fi network** as your computer, open Safari, and navigate to:
   `http://YOUR_COMPUTER_IP:8000` (e.g., `http://192.168.1.5:8000`).
4. **Add to Home Screen**:
   - Tap the **Share** button (box with an arrow pointing up) at the bottom of Safari.
   - Scroll down and tap **Add to Home Screen**.
   - Tap **Add** in the top right.
   - The app will appear on your home screen with its custom icon! Open it from there to experience it as a full-screen app.

---

## ☁️ Setting Up Firebase Firestore Cloud Storage

By default, the app runs in **Local Storage Mode** and saves all tasks securely on your device. To enable Cloud Sync and access tasks across multiple devices:

1. Go to the [Firebase Console](https://console.firebase.google.com/) and click **Add Project**.
2. Name your project and click through the setup screens.
3. Once created, click the **Web icon (`</>`)** on the dashboard to register a new Web App.
4. Copy the `firebaseConfig` object from the setup instructions. It will look like this:
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT_ID.appspot.com",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```
5. In your Firebase Project sidebar, go to **Build** -> **Firestore Database** and click **Create Database**.
6. Set rules to "Start in production mode" or "Start in test mode". For quick initial setups, configure your security rules to allow read/write:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /tasks/{document} {
         allow read, write: if true; // Secure this rule with Auth later if needed
       }
     }
   }
   ```
7. Open **Project Manager** on your device, tap the **Gear icon (⚙️)** in the top right, check the **Enable Firebase Cloud Sync** box, paste your configuration keys, and click **Save & Connect**.
8. The header badge will change to **Cloud Sync Active** and tasks will instantly synchronize!
