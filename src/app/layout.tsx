import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import ClientAuthProvider from '@/components/ClientAuthProvider';
import { FileKey2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Lekha-Jokha',
  description: 'A simple customer ledger app.',
};

const MissingFirebaseConfig = () => (
    <div className="flex flex-col items-center justify-center min-h-screen bg-muted/40 p-4 sm:p-8">
    <div className="w-full max-w-2xl text-center bg-card p-6 sm:p-8 rounded-xl shadow-2xl border-2 border-primary/50">
      <FileKey2 className="w-16 h-16 text-primary mx-auto mb-5" />
      <h1 className="text-2xl sm:text-3xl font-bold text-primary mb-3">Action Required: Configure Firebase</h1>
      <p className="text-base sm:text-lg text-foreground/80 mb-6">
        This application requires a connection to a Firebase project to function.
      </p>
      <div className="text-left bg-muted p-4 rounded-lg border">
         <p className="text-base font-semibold mb-3">Please follow these steps:</p>
         <ol className="list-decimal list-inside space-y-2 text-foreground/90">
            <li>
                In the file explorer, open the file named: <br/>
                <code className="bg-background px-3 py-1.5 rounded-md text-base font-mono my-1 inline-block border">.env</code>
            </li>
            <li>Replace the placeholder values with your actual Firebase project credentials.</li>
         </ol>
      </div>
      <p className="text-xs text-muted-foreground mt-6">
        You can find your credentials in the Firebase Console: <br/> Project Settings &gt; General &gt; Your apps &gt; SDK setup and configuration.
      </p>
    </div>
  </div>
);

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isFirebaseConfigured = process.env.NEXT_PUBLIC_FIREBASE_API_KEY && !process.env.NEXT_PUBLIC_FIREBASE_API_KEY.includes('your-api-key');

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        {isFirebaseConfigured ? (
          <ClientAuthProvider>
            {children}
          </ClientAuthProvider>
        ) : (
          <MissingFirebaseConfig />
        )}
        <Toaster />
      </body>
    </html>
  );
}
