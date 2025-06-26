import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import type { Work, Customer } from '@/lib/types';
import admin from 'firebase-admin';

export async function GET() {
    try {
        const pendingStatuses = ['কাজ জমা দেয়া হয়েছে', 'কাজ শুরু করা হয়েছে'];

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
        // Log the full error to the server console for debugging.
        console.error('CRON JOB FAILED: Error sending work reminders:', error);

        // Check if this is a missing index error. The gRPC code for FAILED_PRECONDITION is 9.
        if (error.code === 9 || (error.message && (error.message.includes('requires an index') || error.message.includes('FAILED_PRECONDITION')))) {
            const indexCreationDetails = "This operation requires a Firestore index. The full error message, including a link to create the index automatically, can be found in your server's logs. Please check your hosting provider's logging section for an error message starting with 'CRON JOB FAILED'. The link in the log will create the index for you in one click.";
            const userFriendlyError = "ডাটাবেসের একটি ইনডেক্স প্রয়োজন। এই ফিচারটি কাজ করার জন্য আপনার সার্ভার লগ চেক করে ইনডেক্সটি তৈরি করুন।";
            
            // Attempt to send a notification to Telegram.
            try {
                await sendTelegramMessage(`🚨 *গুরুত্বপূর্ণ নোটিশ* 🚨\n\nকাজের রিমাইন্ডার ফিচারটি কাজ করছে না কারণ Firestore ডাটাবেসে একটি ইনডেক্স যোগ করতে হবে। সমস্যা সমাধানের জন্য অনুগ্রহ করে আপনার অ্যাপের সার্ভার লগ চেক করুন।`);
            } catch (e) {
                console.error("Failed to send Telegram alert about missing index.", e);
            }
            
            // Return a clear error message to the user.
            return NextResponse.json({ 
                error: userFriendlyError,
                details: indexCreationDetails
            }, { status: 500 });
        }

        // For any other errors, return a generic message.
        return NextResponse.json({ 
            error: 'Failed to send reminders.', 
            details: error.message 
        }, { status: 500 });
    }
}
