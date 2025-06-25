import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import type { Work, Customer } from '@/lib/types';
import { workStatuses } from '@/lib/types';
import admin from 'firebase-admin';

export async function GET() {
    try {
        const pendingStatuses = workStatuses.filter(s => s !== 'কাজ সম্পন্ন করা হয়েছে');

        const worksSnapshot = await adminDb.collectionGroup('works')
            .where('status', 'in', pendingStatuses)
            .get();

        if (worksSnapshot.empty) {
            // Still send a success message to the global chat to confirm cron is working
            await sendTelegramMessage('✅ কাজের রিমাইন্ডার চেক সম্পন্ন। কোনো কাজ বাকি নেই।');
            return NextResponse.json({ message: 'No pending work found.' });
        }

        const pendingWorks: Work[] = [];
        worksSnapshot.forEach(doc => {
            pendingWorks.push({ id: doc.id, ...doc.data() } as Work);
        });

        const customerIds = [...new Set(pendingWorks.map(work => work.customerId))];
        
        // Fetch all required customers in one go if possible, or chunk it.
        // Firestore 'in' query limit is 30.
        const customerMap = new Map<string, Customer>();
        const chunkSize = 30;
        for (let i = 0; i < customerIds.length; i += chunkSize) {
            const chunk = customerIds.slice(i, i + chunkSize);
            if (chunk.length > 0) {
                 const customerDocs = await adminDb.collection('customers').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get();
                customerDocs.forEach(doc => {
                    customerMap.set(doc.id, doc.data() as Customer);
                });
            }
        }
        
        const worksByAdmin: { [adminId: string]: string[] } = {};
        for (const work of pendingWorks) {
            const customer = customerMap.get(work.customerId);
            if (customer) {
                if (!worksByAdmin[work.userId]) {
                    worksByAdmin[work.userId] = [];
                }
                const workEntry = `*গ্রাহক: ${customer.name}*\n  - কাজ: ${work.title} (স্ট্যাটাস: ${work.status})`;
                worksByAdmin[work.userId].push(workEntry);
            }
        }
        
        let messagesSent = 0;
        // This app sends to a single global chat ID from env.
        // If it were per-admin, we'd need to fetch each admin's chat ID.
        // So we'll combine all pending work into one message for the single admin.
        const allWorkEntries: string[] = Object.values(worksByAdmin).flat();

        if (allWorkEntries.length > 0) {
            const workList = allWorkEntries.join('\n\n');
            const message = `🕒 *কাজের অনুস্মারক* 🕒\n\nআপনার নিম্নলিখিত কাজগুলো এখনো সম্পন্ন হয়নি:\n\n${workList}\n\nঅনুগ্রহ করে কাজগুলো যত দ্রুত সম্ভব সম্পন্ন করুন।`;
            await sendTelegramMessage(message);
            messagesSent = 1;
        }

        if (messagesSent === 0) {
             return NextResponse.json({ message: 'No pending work found for known customers.' });
        }

        return NextResponse.json({ message: `Reminder sent successfully.` });

    } catch (error: any) {
        console.error('Error sending work reminders:', error);
        
        if (error.message && error.message.includes('requires an index')) {
             const friendlyMessage = `A Firestore index is required for this feature. Please create it here: ${error.message.substring(error.message.indexOf('https://'))}`;
             console.error(friendlyMessage);
             // Attempt to send this config error to Telegram
             try {
                await sendTelegramMessage(`🚨 *গুরুত্বপূর্ণ নোটিশ* 🚨\n\nকাজের রিমাইন্ডার ফিচারটি কাজ করছে না। Firestore ডাটাবেসে একটি ইনডেক্স যোগ করতে হবে। অনুগ্রহ করে আপনার অ্যাপের সার্ভার লগ চেক করুন।`);
             } catch (e) {
                console.error("Failed to send Telegram alert about missing index.", e)
             }
             return NextResponse.json({ error: 'Failed to send reminders due to missing Firestore index.', details: friendlyMessage }, { status: 500 });
        }

        return NextResponse.json({ error: 'Failed to send reminders.', details: error.message }, { status: 500 });
    }
}
