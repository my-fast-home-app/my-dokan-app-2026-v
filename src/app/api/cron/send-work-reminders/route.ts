import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import type { Work, Customer } from '@/lib/types';
import admin from 'firebase-admin';

export async function GET(request: Request) {
    if (!adminDb) {
        return NextResponse.json({ error: 'Firebase Admin is not configured. Cannot send reminders.' }, { status: 500 });
    }
    try {
        const customersSnapshot = await adminDb.collection('customers').get();

        if (customersSnapshot.empty) {
            await sendTelegramMessage('✅ *কাজের রিমাইন্ডার চেক সম্পন্ন!*\n\nসিস্টেমে কোনো গ্রাহক খুঁজে পাওয়া যায়নি।');
            return NextResponse.json({ message: 'No customers found.' });
        }

        const pendingStatuses = ['কাজ জমা দেয়া হয়েছে', 'কাজ শুরু করা হয়েছে'];
        const allPendingWorks: Work[] = [];
        const customerMap = new Map<string, Customer>();

        for (const customerDoc of customersSnapshot.docs) {
            const customer = { id: customerDoc.id, ...customerDoc.data() } as Customer;
            customerMap.set(customer.id, customer);

            const worksRef = customerDoc.ref.collection('works');
            const worksSnapshot = await worksRef.where('status', 'in', pendingStatuses).get();
            
            worksSnapshot.forEach(workDoc => {
                allPendingWorks.push({ id: workDoc.id, ...workDoc.data() } as Work);
            });
        }

        if (allPendingWorks.length === 0) {
            await sendTelegramMessage('✅ *কাজের রিমাইন্ডার চেক সম্পন্ন!*\n\nএই মুহূর্তে কোনো কাজ বাকি নেই। সবকিছু আপ-টু-ডেট আছে।');
            return NextResponse.json({ message: 'No pending work found.' });
        }
        
        const worksByAdmin: { [adminId: string]: string[] } = {};
        for (const work of allPendingWorks) {
            const customer = customerMap.get(work.customerId);
            if (customer) {
                if (!worksByAdmin[work.userId]) {
                    worksByAdmin[work.userId] = [];
                }
                const workEntry = `*👤 গ্রাহক:* ${customer.name}\n*💼 কাজ:* ${work.title}\n*📊 স্ট্যাটাস:* ${work.status}`;
                worksByAdmin[work.userId].push(workEntry);
            }
        }
        
        const allWorkEntries: string[] = Object.values(worksByAdmin).flat();

        if (allWorkEntries.length > 0) {
            const workList = allWorkEntries.join('\n\n');
            const message = `🔔 *পেন্ডিং কাজের রিমাইন্ডার* 🔔\n\nনিম্নলিখিত কাজগুলো এখনো সম্পন্ন হয়নি। অনুগ্রহ করে দ্রুত শেষ করুন:\n\n${workList}\n\nধন্যবাদ!`;
            await sendTelegramMessage(message);
        }

        return NextResponse.json({ message: `Reminder sent successfully.` });

    } catch (error: any) {
        console.error('CRON JOB FAILED: Error sending work reminders:', error);
        
        const isIndexError = error.message?.includes('FAILED_PRECONDITION');
        if (isIndexError) {
             const detailedMessage = `🚨 *গুরুত্বপূর্ণ নোটিশ* 🚨\n\nকাজের রিমাইন্ডার ফিচারটি কাজ করছে না কারণ Firestore ডাটাবেসে একটি ইনডেক্স যোগ করতে হবে। সমস্যা সমাধানের জন্য অনুগ্রহ করে আপনার অ্যাপের সার্ভার লগ চেক করুন।\n\nলগে আপনি একটি লিঙ্ক পাবেন যা দিয়ে ইনডেক্সটি স্বয়ংক্রিয়ভাবে তৈরি করা যাবে।`;
             await sendTelegramMessage(detailedMessage);
        }

        return NextResponse.json({ 
            error: 'Failed to send reminders.', 
            details: error.message 
        }, { status: 500 });
    }
}
