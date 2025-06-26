import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import type { Work, Customer } from '@/lib/types';
import admin from 'firebase-admin';

export async function GET() {
    try {
        const customersSnapshot = await adminDb.collection('customers').get();

        if (customersSnapshot.empty) {
            await sendTelegramMessage('✅ কাজের রিমাইন্ডার চেক সম্পন্ন। কোনো গ্রাহক নেই।');
            return NextResponse.json({ message: 'No customers found.' });
        }

        const pendingStatuses = ['কাজ জমা দেয়া হয়েছে', 'কাজ শুরু করা হয়েছে'];
        const allPendingWorks: Work[] = [];
        const customerMap = new Map<string, Customer>();

        // Iterate through each customer to find pending works.
        // This avoids a collection group query that requires a manual index.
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
            // Still send a success message to the global chat to confirm cron is working
            await sendTelegramMessage('✅ কাজের রিমাইন্ডার চেক সম্পন্ন। কোনো কাজ বাকি নেই।');
            return NextResponse.json({ message: 'No pending work found.' });
        }
        
        const worksByAdmin: { [adminId: string]: string[] } = {};
        for (const work of allPendingWorks) {
            const customer = customerMap.get(work.customerId);
            if (customer) {
                if (!worksByAdmin[work.userId]) {
                    worksByAdmin[work.userId] = [];
                }
                const workEntry = `*গ্রাহক: ${customer.name}*\n  - কাজ: ${work.title} (স্ট্যাটাস: ${work.status})`;
                worksByAdmin[work.userId].push(workEntry);
            }
        }
        
        const allWorkEntries: string[] = Object.values(worksByAdmin).flat();

        if (allWorkEntries.length > 0) {
            const workList = allWorkEntries.join('\n\n');
            const message = `🕒 *কাজের অনুস্মারক* 🕒\n\nআপনার নিম্নলিখিত কাজগুলো এখনো সম্পন্ন হয়নি:\n\n${workList}\n\nঅনুগ্রহ করে কাজগুলো যত দ্রুত সম্ভব সম্পন্ন করুন।`;
            await sendTelegramMessage(message);
        }

        return NextResponse.json({ message: `Reminder sent successfully.` });

    } catch (error: any) {
        console.error('CRON JOB FAILED: Error sending work reminders:', error);
        return NextResponse.json({ 
            error: 'Failed to send reminders.', 
            details: error.message 
        }, { status: 500 });
    }
}
