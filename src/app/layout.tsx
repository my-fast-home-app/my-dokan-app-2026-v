import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Lekha-Jokha',
  description: 'A simple customer ledger app.',
};

const MissingFirebaseConfig = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
    <div className="max-w-2xl text-center bg-card p-8 rounded-lg shadow-2xl border border-destructive">
      <h1 className="text-3xl font-bold text-destructive mb-4">Firebase Configuration Error</h1>
      <p className="text-lg mb-4">
        Your Firebase API key is missing or is still using the placeholder value. The application cannot start without valid credentials.
      </p>
      <p className="text-base mb-6">
        Please open the <code className="bg-muted px-2 py-1 rounded-md text-sm font-mono">.env</code> file in the root of your project and replace the placeholder values with your actual Firebase project credentials.
      </p>
      <p className="text-sm text-muted-foreground">
        You can find these credentials in your Firebase project settings under "General" &gt; "Your apps" &gt; "SDK setup and configuration".
      </p>
    </div>
  </div>
);

const AuthProvider = dynamic(() => import('@/components/AuthProvider').then((mod) => mod.AuthProvider), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
    </div>
  ),
});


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
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        {isFirebaseConfigured ? (
          <AuthProvider>
            {children}
          </AuthProvider>
        ) : (
          <MissingFirebaseConfig />
        )}
        <Toaster />
      </body>
    </html>
  );
}
