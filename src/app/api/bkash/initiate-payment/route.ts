import { NextResponse } from 'next/server';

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
    console.error("bKash Token Grant Error:", data);
    throw new Error(data.statusMessage || 'Failed to get bKash token. Please check credentials.');
}

export async function POST(request: Request) {
    try {
        const { amount, customerPhone, invoiceId } = await request.json();

        const id_token = await getBkashToken();
        
        const appUrl = process.env.APP_URL;
        let callbackURL: string;

        if (appUrl) {
            callbackURL = `${appUrl}/api/bkash/callback`;
        } else {
            // Fallback for local development if APP_URL is not set
            const host = request.headers.get('host');
            const isLocal = host?.includes('localhost') || host?.includes('127.0.0.1');
            const protocol = isLocal ? 'http' : 'https';
            callbackURL = `${protocol}://${host}/api/bkash/callback`;
        }


        const createPaymentResponse = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': id_token,
                'x-app-key': process.env.BKASH_APP_KEY!,
            },
            body: JSON.stringify({
                mode: '0011',
                payerReference: customerPhone,
                callbackURL: callbackURL,
                amount: amount.toString(),
                currency: 'BDT',
                intent: 'sale',
                merchantInvoiceNumber: invoiceId,
            }),
        });
        
        const paymentData = await createPaymentResponse.json();

        if (paymentData && paymentData.bkashURL) {
            return NextResponse.json({ bkashURL: paymentData.bkashURL });
        } else {
            console.error("bKash Create Payment Error:", paymentData);
            throw new Error(paymentData.statusMessage || 'Failed to create bKash payment.');
        }

    } catch (error: any) {
        console.error('bKash initiation failed:', error);
        return NextResponse.json({ error: error.message || 'An internal server error occurred.' }, { status: 500 });
    }
}
