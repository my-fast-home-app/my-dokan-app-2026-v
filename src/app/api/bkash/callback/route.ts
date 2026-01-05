import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';
import { sendTelegramMessage } from '@/services/telegram';
import { formatCurrency } from '@/lib/utils';

async function getBkashToken() {
    const response = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/token/grant`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'username': process.env.BKASH_USERNAME!,
            'password': process.env.BKASH_PASSWORD!,
        },
        body: JSON.stringify({
            app_key: process.env.BKASH_APP_KEY,
            app_secret: process.env.BKASH_APP_SECRET,
        }),
    });
    const data = await response.json();
    if (data && data.id_token) {
        return data.id_token;
    }
    throw new Error('Failed to get bKash token');
}

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const paymentID = searchParams.get('paymentID');
    const status = searchParams.get('status');
    const app_key = process.env.BKASH_APP_KEY!;
    
    const redirectUrl = new URL('/payment-status', origin);
    redirectUrl.searchParams.set('status', status || 'unknown');
    redirectUrl.searchParams.set('paymentID', paymentID || 'none');

    if (status === 'success' && paymentID) {
        if (!adminDb) {
            const errorMsg = 'Firebase Admin is not initialized. Cannot process payment.';
            console.error(errorMsg);
            redirectUrl.searchParams.set('status', 'failure');
            redirectUrl.searchParams.set('error', errorMsg);
            return NextResponse.redirect(redirectUrl);
        }

        try {
            const id_token = await getBkashToken();

            const executeResponse = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/execute`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Authorization': id_token,
                    'X-APP-Key': app_key,
                },
                body: JSON.stringify({ paymentID })
            });

            const executeData = await executeResponse.json();
            
            if (executeData.statusCode === '0000' && executeData.transactionStatus === 'Completed') {
                const invoiceId = executeData.merchantInvoiceNumber;
                const customerId = invoiceId.split('-')[1];
                const amount = parseFloat(executeData.amount);

                const customerRef = adminDb.collection('customers').doc(customerId);
                const paymentsCollectionRef = customerRef.collection('payments');

                await adminDb.runTransaction(async (transaction) => {
                    const customerDoc = await transaction.get(customerRef);
                    if (!customerDoc.exists) {
                        throw "Customer does not exist!";
                    }
                    const currentData = customerDoc.data()!;
                    const newTotalPaid = currentData.totalPaid + amount;
                    const newDueAmount = currentData.totalBilled - newTotalPaid;
                    
                    transaction.set(paymentsCollectionRef.doc(), {
                        amount: amount,
                        date: admin.firestore.Timestamp.now(),
                        note: `Paid via bKash. TrxID: ${executeData.trxID}`,
                        userId: currentData.userId,
                        customerId: customerId,
                    });

                    transaction.update(customerRef, {
                        totalPaid: newTotalPaid,
                        dueAmount: newDueAmount,
                    });

                    const message = `*💳 বিকাশ পেমেন্ট সফল*\n\n*👤 গ্রাহক:* ${currentData.name}\n*📞 ফোন:* \`+88${currentData.phone}\`\n\n*💰 জমার পরিমাণ:* ${formatCurrency(amount)}\n*📄 ট্রানজেকশন আইডি:* \`${executeData.trxID}\`\n\n*📊 নতুন হিসাব:*\n*💵 মোট বকেয়া:* ${formatCurrency(newDueAmount)}\n*💰 মোট পরিশোধিত:* ${formatCurrency(newTotalPaid)}`;
                    await sendTelegramMessage(message);
                });
                
                redirectUrl.searchParams.set('trxID', executeData.trxID);
            } else {
                 redirectUrl.searchParams.set('status', 'failure');
                 redirectUrl.searchParams.set('error', executeData.statusMessage || 'Payment execution failed.');
            }
        } catch (error: any) {
            console.error("bKash callback processing error:", error);
            redirectUrl.searchParams.set('status', 'failure');
            redirectUrl.searchParams.set('error', 'Internal server error during payment verification.');
        }
    }

    return NextResponse.redirect(redirectUrl);
}
