'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import { formatCurrency } from '@/lib/utils';

async function deleteCollection(collectionPath: string, batchSize: number) {
    if (!adminDb) {
        console.error("Firebase Admin is not initialized. Cannot delete collection.");
        return;
    }
    const collectionRef = adminDb.collection(collectionPath);
    const query = collectionRef.orderBy('__name__').limit(batchSize);

    return new Promise((resolve, reject) => {
        deleteQueryBatch(query, resolve).catch(reject);
    });
}

async function deleteQueryBatch(query: admin.firestore.Query, resolve: (value: unknown) => void) {
    if (!adminDb) {
        console.error("Firebase Admin is not initialized. Cannot delete batch.");
        resolve(true); // Resolve to not block the process
        return;
    }
    const snapshot = await query.get();

    if (snapshot.size === 0) {
        // When there are no documents left, we are done
        resolve(true);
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
    if (!adminDb) {
        return NextResponse.json({ error: 'Firebase Admin is not configured. Cannot delete customer.' }, { status: 500 });
    }
    try {
        const { customerId, phone } = await request.json();

        if (!customerId || !phone) {
            return NextResponse.json({ error: 'Customer ID and phone are required.' }, { status: 400 });
        }
        
        const customerRef = adminDb.collection('customers').doc(customerId);
        const customerDoc = await customerRef.get();
        const customerData = customerDoc.exists ? customerDoc.data() : null;

        // 1. Delete all subcollections from Firestore first.
        const subcollections = ['works', 'payments', 'notifications'];
        for (const subcollection of subcollections) {
            const subcollectionPath = `customers/${customerId}/${subcollection}`;
            await deleteCollection(subcollectionPath, 200);
        }
        
        // 2. Then, delete the customer document itself.
        await customerRef.delete();
        
        // 3. Attempt to delete the auth user.
        let userRecord;
        const customerEmail = `+88${phone}@customer.lekhajokha`;
        try {
            userRecord = await admin.auth().getUserByEmail(customerEmail);
            await admin.auth().deleteUser(userRecord.uid);
        } catch (error: any) {
            if (error.code !== 'auth/user-not-found') {
                console.error(`Could not delete Firebase Auth user for ${customerEmail}. This might result in an orphaned auth account.`, error);
            }
        }
        
        // 4. Delete photo from ImgBB if delete URL exists
        if(customerData?.photoDeleteURL){
            try {
                // The delete URL from ImgBB is a simple GET request.
                // We use a secret key to make it a POST request for security.
                const secretKey = process.env.IMGBB_SECRET_DELETION_KEY;
                if (secretKey) {
                    const deleteUrl = customerData.photoDeleteURL;
                    const url = new URL(deleteUrl);
                    url.searchParams.set('key', secretKey);

                    await fetch(url.toString(), { method: 'POST' });
                }
            } catch (imgbbError: any) {
                console.error(`Could not delete customer photo from ImgBB.`, imgbbError);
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
