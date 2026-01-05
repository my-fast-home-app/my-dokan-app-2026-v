'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/compat/firestore';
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
    if (!user) {
      setLoading(false);
      return;
    };

    const fetchAllData = async () => {
      setLoading(true);
      try {
        // 1. Fetch all customers for the user and create a map
        const customersRef = collection(db, 'customers');
        const customersQuery = query(customersRef, where('userId', '==', user.uid));
        const customerSnapshot = await getDocs(customersQuery);
        
        const customerMap = new Map<string, string>();
        customerSnapshot.forEach(doc => {
            customerMap.set(doc.id, doc.data().name);
        });

        if (customerSnapshot.empty) {
            setPayments([]);
            setLoading(false);
            return;
        }

        // 2. For each customer, fetch their payments
        const paymentPromises = customerSnapshot.docs.map(customerDoc => 
            getDocs(collection(db, 'customers', customerDoc.id, 'payments'))
        );

        const paymentSnapshotsByCustomer = await Promise.all(paymentPromises);

        const allPayments: EnrichedPayment[] = [];
        paymentSnapshotsByCustomer.forEach(paymentSnapshot => {
            paymentSnapshot.forEach(paymentDoc => {
                const payment = { id: paymentDoc.id, ...paymentDoc.data() } as Payment;
                allPayments.push({
                    ...payment,
                    customerName: customerMap.get(payment.customerId) || 'Unknown Customer',
                });
            });
        });

        // 3. Sort and set state
        allPayments.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setPayments(allPayments);
      } catch (error) {
          console.error("Error fetching all payments:", error);
      } finally {
          setLoading(false);
      }
    };

    fetchAllData();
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
