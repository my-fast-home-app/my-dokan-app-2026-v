'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import FirebaseErrorListener from './FirebaseErrorListener';

const AuthProvider = dynamic(
  () => import('@/components/AuthProvider').then((mod) => mod.AuthProvider),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
      </div>
    ),
  }
);

export default function ClientAuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthProvider>
      <FirebaseErrorListener />
      {children}
    </AuthProvider>
  );
}
