'use client';

import { useState, useEffect } from 'react';
import { collectionGroup, query, onSnapshot, getDocs, collection, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Work } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';

interface EnrichedWork extends Work {
  customerName?: string;
}

export default function AllWorksList() {
  const { user } = useAuth();
  const router = useRouter();
  const [works, setWorks] = useState<EnrichedWork[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const fetchWorksAndCustomers = async () => {
      // 1. Fetch all customers and create a map
      const customersRef = collection(db, 'customers');
      const customersQuery = query(customersRef, where('userId', '==', user.uid));
      const customerSnapshot = await getDocs(customersQuery);
      const customerMap = new Map<string, string>();
      customerSnapshot.forEach(doc => {
        customerMap.set(doc.id, doc.data().name);
      });

      // 2. Query all works using a collection group query
      const worksQuery = query(
        collectionGroup(db, 'works'),
        where('userId', '==', user.uid)
        // orderBy('date', 'desc') // This requires a composite index, so we sort on the client
      );

      const unsubscribe = onSnapshot(worksQuery, (querySnapshot) => {
        const worksData: EnrichedWork[] = [];
        querySnapshot.forEach((doc) => {
          const work = { id: doc.id, ...doc.data() } as Work;
          worksData.push({
            ...work,
            customerName: customerMap.get(work.customerId) || 'Unknown Customer',
          });
        });
        // Sort on the client side to avoid needing a composite index
        worksData.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setWorks(worksData);
        setLoading(false);
      });

      return unsubscribe;
    };

    let unsubscribe: (() => void) | undefined;
    fetchWorksAndCustomers().then(unsub => { unsubscribe = unsub });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user]);

  if (loading) {
    return (
      <Card>
        <CardHeader><CardTitle>Work History</CardTitle></CardHeader>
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
        <CardTitle>All Work History</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Work Title</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {works.map(work => (
                    <TableRow key={work.id} className="cursor-pointer" onClick={() => router.push(`/admin/customers/${work.customerId}`)}>
                        <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                        <TableCell className="font-medium">{work.customerName}</TableCell>
                        <TableCell>{work.title}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                    </TableRow>
                ))}
                {works.length === 0 && (
                    <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                            No work history found.
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
