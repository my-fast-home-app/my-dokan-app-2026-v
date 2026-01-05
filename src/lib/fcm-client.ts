'use client';
import { getMessaging, getToken } from 'firebase/messaging';
import { app, db } from './firebase';
import { doc, setDoc, arrayUnion } from 'firebase/compat/firestore';

export const requestNotificationPermissionAndSaveToken = async (customerId: string) => {
    if (!app || !db || typeof window === 'undefined' || !('Notification' in window)) {
        console.log('Firebase not initialized or notifications not supported.');
        return;
    }

    const messaging = getMessaging(app);

    try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            console.log('Notification permission granted.');
            const currentToken = await getToken(messaging, {
                vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
            });
            if (currentToken) {
                console.log('FCM Token:', currentToken);
                // Save the token to Firestore
                const customerRef = doc(db, 'customers', customerId);
                // Use setDoc with merge: true to prevent an error if the document
                // was deleted between the time the page loaded and this function was called.
                await setDoc(customerRef, {
                    fcmTokens: arrayUnion(currentToken),
                }, { merge: true });
                console.log('FCM token saved for customer:', customerId);
            } else {
                console.log('No registration token available. Request permission to generate one.');
            }
        } else {
            console.log('Unable to get permission to notify.');
        }
    } catch (err) {
        console.error('An error occurred while retrieving token. ', err);
    }
};

export const registerServiceWorker = () => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
        const firebaseConfig = new URLSearchParams({
            apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
            authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
            storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
            messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
            appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
        }).toString();
        
        navigator.serviceWorker
            .register(`/firebase-messaging-sw.js?${firebaseConfig}`)
            .then((registration) => {
                console.log('Service Worker registration successful, scope is:', registration.scope);
            })
            .catch((err) => {
                console.error('Service Worker registration failed:', err);
            });
    }
};
