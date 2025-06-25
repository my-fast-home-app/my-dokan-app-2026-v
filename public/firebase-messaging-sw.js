// public/firebase-messaging-sw.js

// Scripts for Firebase products are imported using a script loader.
self.importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
self.importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

// Parse the config from the query string that was passed from the client.
const urlParams = new URLSearchParams(location.search);
const firebaseConfig = Object.fromEntries(urlParams.entries());

// Initialize the Firebase app in the service worker.
if (firebaseConfig.apiKey) {
    firebase.initializeApp(firebaseConfig);

    // Retrieve an instance of Firebase Messaging so that it can handle background messages.
    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
        console.log('[firebase-messaging-sw.js] Received background message ', payload);

        // Customize notification here
        const notificationTitle = payload.notification.title;
        const notificationOptions = {
            body: payload.notification.body,
            icon: payload.notification.icon,
        };

        self.registration.showNotification(notificationTitle, notificationOptions);
    });
}
