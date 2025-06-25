// This file should not be modified. It's generated automatically.
// It's important that this file is served from the root of your domain.

// We need to import the app and messaging modules
import { initializeApp } from "firebase/app";
import { getMessaging, onBackgroundMessage } from "firebase/messaging/sw";

// Get the config from the query string
const urlParams = new URL(location).searchParams;
const firebaseConfig = Object.fromEntries(urlParams.entries());

// Initialize the Firebase app in the service worker
if (firebaseConfig && firebaseConfig.apiKey) {
  initializeApp(firebaseConfig);

  const messaging = getMessaging();

  onBackgroundMessage(messaging, (payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);
    
    const notificationTitle = payload.notification.title;
    const notificationOptions = {
      body: payload.notification.body,
      icon: payload.notification.icon,
      data: {
        url: payload.fcmOptions.link,
      }
    };
  
    self.registration.showNotification(notificationTitle, notificationOptions);
  });
}

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = new URL(event.notification.data.url || '/', self.location.origin).href;

    event.waitUntil(
        clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
        }).then((windowClients) => {
            let matchingClient = null;
            for (let i = 0; i < windowClients.length; i++) {
                const windowClient = windowClients[i];
                if (windowClient.url === urlToOpen) {
                    matchingClient = windowClient;
                    break;
                }
            }

            if (matchingClient) {
                return matchingClient.focus();
            } else {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});
