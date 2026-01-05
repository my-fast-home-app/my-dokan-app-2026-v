'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import admin from 'firebase-admin';

export async function POST(request: Request) {
    if (!adminDb) {
        return NextResponse.json({ error: 'Firebase Admin is not configured. Cannot update phone.' }, { status: 500 });
    }
    try {
        const { customerId, oldPhone, newPhone } = await request.json();

        if (!customerId || !oldPhone || !newPhone) {
            return NextResponse.json({ error: 'Customer ID, old phone, and new phone are required.' }, { status: 400 });
        }
        
        const cleanedNewPhone = newPhone.replace(/\D/g, '');
        if (cleanedNewPhone === oldPhone) {
             return NextResponse.json({ message: 'Phone number is the same, no changes made.' });
        }

        const oldEmail = `+88${oldPhone}@customer.lekhajokha`;
        const newEmail = `+88${cleanedNewPhone}@customer.lekhajokha`;

        // Check if new phone number (email) is already in use
        try {
            await admin.auth().getUserByEmail(newEmail);
            return NextResponse.json({ error: 'A customer with this new phone number already exists.' }, { status: 409 });
        } catch (error: any) {
            if (error.code !== 'auth/user-not-found') {
                throw error;
            }
        }

        // 1. Update Firebase Auth email
        try {
            const userRecord = await admin.auth().getUserByEmail(oldEmail);
            await admin.auth().updateUser(userRecord.uid, { email: newEmail });
        } catch (error: any) {
             if (error.code === 'auth/user-not-found') {
                console.warn(`Auth user for old phone ${oldPhone} not found. Updating Firestore only.`);
            } else {
                throw error;
            }
        }
        
        // 2. Update Firestore phone number
        const customerRef = adminDb.collection('customers').doc(customerId);
        await customerRef.update({ phone: cleanedNewPhone });

        return NextResponse.json({ message: 'Customer phone number updated successfully.' });

    } catch (error: any) {
        console.error('Error updating customer phone:', error);
        if (error.code === 'auth/email-already-exists') {
            return NextResponse.json({ error: 'A customer with this new phone number already exists.' }, { status: 409 });
        }
        return NextResponse.json({ error: 'Failed to update phone number.', details: error.message }, { status: 500 });
    }
}
