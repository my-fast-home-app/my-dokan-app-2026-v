'use client';

import { useState, useEffect } from 'react';
import { collectionGroup, query, onSnapshot, getDocs, collection, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Payment } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';

interface EnrichedPayment extends Payment {
  customerName?: string;
}

export default function AllPaymentsList() {
  const { user } = useAuth();
  const router = useRouter();
  const [payments, setPayments] = useState<EnrichedPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const fetchPaymentsAndCustomers = async () => {
      // 1. Fetch all customers and create a map
      const customersRef = collection(db, 'customers');
      const customersQuery = query(customersRef, where('userId', '==', user.uid));
      const customerSnapshot = await getDocs(customersQuery);
      const customerMap = new Map<string, string>();
      customerSnapshot.forEach(doc => {
        customerMap.set(doc.id, doc.data().name);
      });

      // 2. Query all payments using a collection group query
      const paymentsQuery = query(
        collectionGroup(db, 'payments'),
        where('userId', '==', user.uid)
        // orderBy('date', 'desc') // This requires a composite index, so we sort on the client
      );

      const unsubscribe = onSnapshot(paymentsQuery, (querySnapshot) => {
        const paymentsData: EnrichedPayment[] = [];
        querySnapshot.forEach((doc) => {
          const payment = { id: doc.id, ...doc.data() } as Payment;
          paymentsData.push({
            ...payment,
            customerName: customerMap.get(payment.customerId) || 'Unknown Customer',
          });
        });
        // Sort on the client side to avoid needing a composite index
        paymentsData.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setPayments(paymentsData);
        setLoading(false);
      });

      return unsubscribe;
    };

    let unsubscribe: (() => void) | undefined;
    fetchPaymentsAndCustomers().then(unsub => { unsubscribe = unsub });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user]);

  if (loading) {
    return (
      <Card>
        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
        <CardContent>
           <div className="space-y-2">
             {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
             ))}
           </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle>All Payment History</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {payments.map(payment => (
                    <TableRow key={payment.id} className="cursor-pointer" onClick={() => router.push(`/admin/customers/${payment.customerId}`)}>
                        <TableCell>{format(payment.date.toDate(), 'PP')}</TableCell>
                        <TableCell className="font-medium">{payment.customerName}</TableCell>
                        <TableCell>{payment.note}</TableCell>
                        <TableCell className="text-right font-medium text-green-600">{formatCurrency(payment.amount)}</TableCell>
                    </TableRow>
                ))}
                {payments.length === 0 && (
                    <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                            No payment history found.
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
