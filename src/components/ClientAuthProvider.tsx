'use client';

import { AuthProvider } from '@/components/AuthProvider';
import type { ReactNode } from 'react';
import FirebaseErrorListener from './FirebaseErrorListener';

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
