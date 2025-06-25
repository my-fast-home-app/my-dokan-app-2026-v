// Using compat libraries for broader browser support in service workers.
importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker from the URL query params
const urlParams = new URLSearchParams(self.location.search);
const firebaseConfig = {
    apiKey: urlParams.get('apiKey'),
    authDomain: urlParams.get('authDomain'),
    projectId: urlParams.get('projectId'),
    storageBucket: urlParams.get('storageBucket'),
    messagingSenderId: urlParams.get('messagingSenderId'),
    appId: urlParams.get('appId'),
};

if (firebaseConfig.apiKey) {
    firebase.initializeApp(firebaseConfig);

    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
        console.log('[firebase-messaging-sw.js] Received background message ', payload);

        const notificationTitle = payload.notification.title;
        // Use the icon from the webpush config if available
        const icon = payload.webpush?.notification?.icon || payload.notification?.icon;
        
        const notificationOptions = {
            body: payload.notification.body,
            icon: icon,
            // Pass the link from fcmOptions to the data object for the click handler
            data: {
                url: payload.fcmOptions?.link 
            }
        };

        self.registration.showNotification(notificationTitle, notificationOptions);
    });

    // Handle notification click
    self.addEventListener('notificationclick', (event) => {
        event.notification.close(); // Close the notification

        const notificationUrl = event.notification.data.url;
        
        if (notificationUrl) {
            // This code opens a new tab or focuses an existing one
            event.waitUntil(
                clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
                    // If a window for the URL is already open, focus it.
                    for (const client of clientList) {
                        if (client.url === notificationUrl && 'focus' in client) {
                            return client.focus();
                        }
                    }
                    // Otherwise, open a new window.
                    if (clients.openWindow) {
                        return clients.openWindow(notificationUrl);
                    }
                })
            );
        }
    });
} else {
    console.error('Firebase config not found in service worker URL.');
}
