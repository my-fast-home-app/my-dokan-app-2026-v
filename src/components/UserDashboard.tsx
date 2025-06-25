'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDocs, orderBy } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { useAuth } from './AuthProvider';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import type { Customer, Work, Payment } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { LogOut, RefreshCw } from 'lucide-react';

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !user.phoneNumber) {
      setLoading(false);
      return;
    }

    const fetchCustomerData = async () => {
      setLoading(true);
      setError(null);
      try {
        const q = query(collection(db, 'customers'), where('phone', '==', user.phoneNumber));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          setError('No account found for this phone number. Please contact support.');
          setLoading(false);
          return;
        }

        const customerDoc = querySnapshot.docs[0];
        const customerData = { id: customerDoc.id, ...customerDoc.data() } as Customer;
        setCustomer(customerData);

        // Set up listeners for works and payments
        const worksQuery = query(collection(db, 'customers', customerData.id, 'works'), orderBy('date', 'desc'));
        const unsubWorks = onSnapshot(worksQuery, (snapshot) => {
          setWorks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Work)));
        });

        const paymentsQuery = query(collection(db, 'customers', customerData.id, 'payments'), orderBy('date', 'desc'));
        const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
          setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment)));
        });
        
        setLoading(false);
        return () => {
          unsubWorks();
          unsubPayments();
        };

      } catch (e) {
        console.error("Error fetching customer data:", e);
        setError('Failed to fetch your data. Please try again later.');
        setLoading(false);
      }
    };

    fetchCustomerData();

  }, [user, authLoading]);

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
    }
    router.push('/login');
  };

  if (loading || authLoading) {
    return (
       <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
     return (
      <div className="container mx-auto p-4 sm:p-6 lg:p-8 text-center">
        <Card className="max-w-md mx-auto mt-10">
            <CardHeader>
                <CardTitle className="text-destructive">Access Error</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">{error}</p>
                <Button onClick={handleSignOut} className="mt-6">
                    <LogOut className="mr-2 h-4 w-4" /> Go to Login
                </Button>
            </CardContent>
        </Card>
      </div>
    );
  }

  if (!customer) {
    return null; // Should be handled by error state or redirect
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <header className="flex justify-between items-center">
            <h1 className="text-3xl font-bold font-headline">My Dashboard</h1>
            <Button variant="outline" onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
            </Button>
        </header>

        <Card className="shadow-lg">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">{customer.name}</CardTitle>
                <CardDescription>{customer.phone}</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Billed</CardTitle></CardHeader>
                    <CardContent><p className="text-2xl font-bold">{formatCurrency(customer.totalBilled)}</p></CardContent>
                    </Card>
                    <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Paid</CardTitle></CardHeader>
                    <CardContent><p className="text-2xl font-bold text-green-600">{formatCurrency(customer.totalPaid)}</p></CardContent>
                    </Card>
                    <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Amount Due</CardTitle></CardHeader>
                    <CardContent><p className="text-2xl font-bold text-destructive">{formatCurrency(customer.dueAmount)}</p></CardContent>
                    </Card>
                </div>
                {customer.dueAmount > 0 && (
                     <div className="mt-6 text-center">
                        <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground">Pay with bKash</Button>
                    </div>
                )}
            </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
            <Card>
                <CardHeader><CardTitle>Work History</CardTitle></CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {works.map(work => (
                             <Card key={work.id} className="p-4 flex justify-between items-start">
                                <div>
                                    <p className="font-bold">{work.title}</p>
                                    <p className="text-sm text-muted-foreground">{format(work.date.toDate(), 'PP')}</p>
                                </div>
                                <p className="font-semibold">{formatCurrency(work.amount)}</p>
                            </Card>
                        ))}
                        {works.length === 0 && <p className="text-muted-foreground text-center py-4">No work history found.</p>}
                    </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
                <CardContent>
                     <div className="space-y-4">
                        {payments.map(payment => (
                             <Card key={payment.id} className="p-4 flex justify-between items-start">
                                <div>
                                    <p className="font-bold text-green-600">{formatCurrency(payment.amount)}</p>
                                    <p className="text-sm text-muted-foreground">{format(payment.date.toDate(), 'PP')}</p>
                                </div>
                                {payment.note && <p className="text-sm text-muted-foreground">{payment.note}</p>}
                            </Card>
                        ))}
                        {payments.length === 0 && <p className="text-muted-foreground text-center py-4">No payment history found.</p>}
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
