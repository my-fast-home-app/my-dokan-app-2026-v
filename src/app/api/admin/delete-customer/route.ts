'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import { formatCurrency } from '@/lib/utils';

// Helper function to delete a collection in batches.
// This is necessary to avoid exceeding memory limits on large collections.
async function deleteCollection(collectionRef: admin.firestore.CollectionReference, batchSize: number) {
    const query = collectionRef.limit(batchSize);

    return new Promise<void>((resolve, reject) => {
        deleteQueryBatch(query, resolve).catch(reject);
    });
}

async function deleteQueryBatch(query: admin.firestore.Query, resolve: () => void) {
    const snapshot = await query.get();

    // When there are no documents left, we are done
    if (snapshot.size === 0) {
        resolve();
        return;
    }

    // Delete documents in a batch
    const batch = adminDb.batch();
    snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
    });
    await batch.commit();

    // Recurse on the next process tick, to avoid
    // exploding the stack.
    process.nextTick(() => {
        deleteQueryBatch(query, resolve);
    });
}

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
            // If the user is not found, it's not an error in this context.
            // For any other auth errors, we'll log it and proceed anyway,
            // as deleting the customer data is the primary goal.
            if (error.code !== 'auth/user-not-found') {
                console.error('Could not delete Firebase Auth user. This might result in an orphaned auth account.', error);
            }
        }

        // 2. Delete all subcollections from Firestore
        const subcollections = ['works', 'payments', 'notifications'];
        for (const subcollection of subcollections) {
            const subcollectionRef = customerRef.collection(subcollection);
            await deleteCollection(subcollectionRef, 200); // Use a batch size of 200
        }
        
        // 3. Finally, delete the customer document itself
        await customerRef.delete();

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
