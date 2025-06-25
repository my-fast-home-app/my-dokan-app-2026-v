'use server';

import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';

interface NotificationPayload {
    title: string;
    body: string;
}

interface ActionResult {
    success: boolean;
    message: string;
    successCount?: number;
    failureCount?: number;
}

export async function sendPushNotificationToAll(payload: NotificationPayload): Promise<ActionResult> {
    try {
        const customersSnapshot = await adminDb.collection('customers').get();
        if (customersSnapshot.empty) {
            return { success: false, message: 'No customers found.' };
        }

        let allTokens: string[] = [];
        customersSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.fcmTokens && Array.isArray(data.fcmTokens)) {
                allTokens.push(...data.fcmTokens);
            }
        });
        
        const uniqueTokens = [...new Set(allTokens)];

        if (uniqueTokens.length === 0) {
            return { success: true, message: 'No customers have enabled notifications.', successCount: 0, failureCount: 0 };
        }

        const messaging = admin.messaging();
        
        const appUrl = process.env.APP_URL || 'http://localhost:9002';

        const message: admin.messaging.MulticastMessage = {
            notification: {
                title: payload.title,
                body: payload.body,
            },
            tokens: uniqueTokens,
            webpush: {
                notification: {
                    icon: 'https://cdn-icons-png.freepik.com/512/2419/2419329.png'
                },
                fcmOptions: {
                    link: `${appUrl}/dashboard`
                }
            }
        };

        const response = await messaging.sendMulticast(message);
        
        console.log(`Successfully sent message to ${response.successCount} devices.`);
        if (response.failureCount > 0) {
            const failedTokens: string[] = [];
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    failedTokens.push(uniqueTokens[idx]);
                }
            });
            console.log('List of tokens that caused failures: ' + failedTokens);
        }

        return {
            success: true,
            message: 'Notifications sent.',
            successCount: response.successCount,
            failureCount: response.failureCount,
        };

    } catch (error: any) {
        console.error('Error sending push notifications:', error);
        return { success: false, message: 'Failed to send notifications: ' + error.message };
    }
}
