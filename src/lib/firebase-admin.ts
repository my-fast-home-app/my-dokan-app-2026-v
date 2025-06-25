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
    
    if (serviceAccount.private_key) {
        // The key from the env var needs its escaped newlines (`\n`) converted to actual newlines.
        // We also trim it to remove any potential leading/trailing whitespace which can cause parsing errors.
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n').trim();
    }

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || serviceAccount.project_id;

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: projectId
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
