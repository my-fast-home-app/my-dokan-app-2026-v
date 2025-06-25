import admin from 'firebase-admin';

if (!admin.apps.length) {
  const serviceAccountString = process.env.FIREBASE_ADMIN_SDK_CONFIG;

  if (!serviceAccountString) {
    throw new Error(
      'CRITICAL: FIREBASE_ADMIN_SDK_CONFIG environment variable is not set. The application cannot start without it.'
    );
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    
    // Replace the escaped newline characters in the private key
    if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
    }

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (e: any) {
    console.error(
      'CRITICAL: Failed to parse or initialize Firebase Admin SDK. Please ensure FIREBASE_ADMIN_SDK_CONFIG in your .env file is a valid, single-line JSON string.'
    );
    // Re-throw the original error to halt execution and provide a clear stack trace.
    throw e;
  }
}

// This line will only be reached if initializeApp() was successful.
export const adminDb = admin.firestore();
