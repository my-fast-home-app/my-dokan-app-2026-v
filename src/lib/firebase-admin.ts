import admin from 'firebase-admin';

let adminDb: admin.firestore.Firestore | null = null;
let initialized = false;

if (!admin.apps.length && !initialized) {
  initialized = true;
  const serviceAccountString = process.env.FIREBASE_ADMIN_SDK_CONFIG;

  if (!serviceAccountString) {
    console.warn(
      'WARNING: FIREBASE_ADMIN_SDK_CONFIG is not set. Admin features will be disabled.'
    );
  } else {
    try {
      // Basic check to see if it's a JSON string before parsing
      if (serviceAccountString.trim().startsWith('{')) {
        const serviceAccount = JSON.parse(serviceAccountString);
        
        if (serviceAccount.private_key) {
            serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n').trim();
        }

        const projectId = serviceAccount.project_id;

        if (!projectId) {
            throw new Error('CRITICAL: project_id not found in FIREBASE_ADMIN_SDK_CONFIG.');
        }

        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: projectId,
        });
        
        adminDb = admin.firestore();
      } else {
         console.warn(
          'WARNING: FIREBASE_ADMIN_SDK_CONFIG is not a valid JSON. Admin features will be disabled.'
        );
      }
    } catch (e: any) {
      console.error(
        'CRITICAL: Failed to parse or initialize Firebase Admin SDK. Please ensure FIREBASE_ADMIN_SDK_CONFIG in your .env file is a valid, single-line JSON string.',
        e.message
      );
    }
  }
} else if (admin.apps.length > 0) {
    adminDb = admin.firestore();
}

// Export adminDb, but it could be null if initialization failed
export { adminDb };
