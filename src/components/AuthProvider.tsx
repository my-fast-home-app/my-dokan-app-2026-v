'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/compat/auth';
import { auth } from '@/lib/firebase';
import { usePathname, useRouter } from 'next/navigation';
import AppLayout from './AppLayout'; // Admin layout

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean | null;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true, isAdmin: null });

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      if (user) {
        const providerId = user.providerData[0]?.providerId;
        // A customer's email will be in the format +88...@customer.lekhajokha
        const isCustomer = user.email?.includes('@customer.lekhajokha');

        // An admin is someone logged in with Google, or with a password but not a customer email format.
        const isAdminUser = providerId === 'google.com' || (providerId === 'password' && !isCustomer);
        setIsAdmin(isAdminUser);
      } else {
        setIsAdmin(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading || !auth) {
      return;
    }

    const isRootPage = pathname === '/';
    const isUserLoginPage = pathname === '/login';
    const isAdminLoginPage = pathname === '/admin/login';
    const isUserDashboard = pathname.startsWith('/dashboard');

    // Allow access to login pages and root (which handles its own redirects)
    if (!user && !isUserLoginPage && !isAdminLoginPage && !isRootPage) {
      router.push('/login');
      return;
    }
    
    if (user) {
      if (isAdmin) {
        // If admin is on a user page, redirect to admin dashboard.
        if (isUserLoginPage || isUserDashboard) {
          router.push('/admin');
        }
      } else { // is a normal user
        // If user is on an admin page, redirect to user dashboard
        if (isAdminLoginPage || pathname.startsWith('/admin')) {
          router.push('/dashboard');
        }
      }
    }
  }, [user, loading, pathname, router, auth, isAdmin]);

  if (loading || (!user && !pathname.startsWith('/login') && !pathname.startsWith('/admin/login') && pathname !== '/' && !!auth)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isLoginPage = pathname === '/login' || pathname === '/admin/login';

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin }}>
      {isLoginPage ? children : children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
