'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import { formatCurrency } from '@/lib/utils';

export async function POST(request: Request) {
    try {
        const { customerId, phone } = await request.json();

        if (!customerId || !phone) {
            return NextResponse.json({ error: 'Customer ID and phone are required.' }, { status: 400 });
        }
        
        const customerRef = adminDb.collection('customers').doc(customerId);
        const customerDoc = await customerRef.get();
        const customerData = customerDoc.exists ? customerDoc.data() : null;

        // 1. Delete from Firebase Auth
        const customerEmail = `+88${phone}@customer.lekhajokha`;
        try {
            const userRecord = await admin.auth().getUserByEmail(customerEmail);
            await admin.auth().deleteUser(userRecord.uid);
        } catch (error: any) {
            if (error.code !== 'auth/user-not-found') {
                throw error; // Re-throw other auth errors
            }
            console.log(`Auth user for ${customerEmail} not found, proceeding with Firestore deletion.`);
        }

        // 2. Delete from Firestore (including subcollections)
        const worksRef = customerRef.collection('works');
        const paymentsRef = customerRef.collection('payments');

        // Delete subcollections
        const worksSnapshot = await worksRef.get();
        const paymentsSnapshot = await paymentsRef.get();
        
        const batch = adminDb.batch();
        
        worksSnapshot.docs.forEach(doc => batch.delete(doc.ref));
        paymentsSnapshot.docs.forEach(doc => batch.delete(doc.ref));
        
        // Delete customer document
        batch.delete(customerRef);

        await batch.commit();

        if (customerData) {
            const message = `*🗑️ গ্রাহক ডিলিট করা হয়েছে*\n\nএকজন অ্যাডমিন এইমাত্র একজন গ্রাহককে সিস্টেম থেকে মুছে দিয়েছেন:\n\n*👤 নাম:* ${customerData.name}\n*📞 ফোন:* \`+88${customerData.phone}\`\n*💵 মোট বকেয়া:* ${formatCurrency(customerData.dueAmount)}\n*💰 মোট পরিশোধিত:* ${formatCurrency(customerData.totalPaid)}`;
            await sendTelegramMessage(message);
        }

        return NextResponse.json({ message: 'Customer deleted successfully.' });

    } catch (error: any) {
        console.error('Error deleting customer:', error);
        return NextResponse.json({ error: 'Failed to delete customer.', details: error.message }, { status: 500 });
    }
}
