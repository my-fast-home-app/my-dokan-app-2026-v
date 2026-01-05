'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';
import { getStorage, ref, deleteObject } from "firebase/storage";
import { sendTelegramMessage } from '@/services/telegram';
import { formatCurrency } from '@/lib/utils';

// A more robust, iterative approach to deleting subcollections.
// This avoids recursion and potential stack depth issues in serverless environments.
async function deleteCollection(collectionRef: admin.firestore.CollectionReference, batchSize: number) {
    const query = collectionRef.orderBy('__name__').limit(batchSize);

    while (true) {
        const snapshot = await query.get();
        if (snapshot.empty) {
            // When there are no documents left, we are done
            break;
        }

        // Delete documents in a batch
        const batch = adminDb.batch();
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        await batch.commit();
    }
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

        // 1. Delete all subcollections from Firestore first.
        // This is safer in case of partial failures.
        const subcollections = ['works', 'payments', 'notifications'];
        for (const subcollection of subcollections) {
            const subcollectionRef = customerRef.collection(subcollection);
            await deleteCollection(subcollectionRef, 200);
        }
        
        // 2. Then, delete the customer document itself.
        await customerRef.delete();
        
        // 3. Attempt to delete the auth user.
        // We do this last because it's the most likely to fail if the user was created improperly,
        // but we still want the Firestore data gone.
        let userRecord;
        const customerEmail = `+88${phone}@customer.lekhajokha`;
        try {
            userRecord = await admin.auth().getUserByEmail(customerEmail);
            await admin.auth().deleteUser(userRecord.uid);
        } catch (error: any) {
            // If the user is not found, it's not an error in this context.
            // For any other auth errors, we'll log it. The main goal (data deletion) is complete.
            if (error.code !== 'auth/user-not-found') {
                console.error(`Could not delete Firebase Auth user for ${customerEmail}. This might result in an orphaned auth account.`, error);
            }
        }
        
        // 4. Delete photo from storage if it exists
        if(customerData?.photoURL){
            try {
                const storage = getStorage();
                const photoRef = ref(storage, customerData.photoURL);
                await deleteObject(photoRef);
            } catch (storageError: any) {
                 if (storageError.code !== 'storage/object-not-found') {
                    console.error(`Could not delete customer photo from storage.`, storageError);
                 }
            }
        }

        // 5. Send notification on success.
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
