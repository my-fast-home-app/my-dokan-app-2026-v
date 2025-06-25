// These scripts are required for Firebase to work in the service worker.
// Using the compat libraries for broad browser support.
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// The service worker is registered with the Firebase config as query parameters.
// This line retrieves them from the service worker's URL.
const urlParams = new URLSearchParams(self.location.search);

const firebaseConfig = {
    apiKey: urlParams.get('apiKey'),
    authDomain: urlParams.get('authDomain'),
    projectId: urlParams.get('projectId'),
    storageBucket: urlParams.get('storageBucket'),
    messagingSenderId: urlParams.get('messagingSenderId'),
    appId: urlParams.get('appId'),
};

// We only initialize Firebase if the config is present.
if (firebaseConfig.apiKey) {
    // Initialize the Firebase app in the service worker.
    firebase.initializeApp(firebaseConfig);
    
    // Retrieve an instance of Firebase Messaging to handle background messages.
    const messaging = firebase.messaging();
    
    // Optional: Set up a handler for messages received while the app is in the background.
    messaging.onBackgroundMessage((payload) => {
        console.log(
            '[firebase-messaging-sw.js] Received background message ', 
            payload
        );
        
        // Customize the notification that is shown to the user.
        const notificationTitle = payload.notification.title;
        const notificationOptions = {
            body: payload.notification.body,
            icon: payload.notification.icon,
        };
        
        // The service worker needs to show the notification.
        self.registration.showNotification(notificationTitle, notificationOptions);
    });
}
