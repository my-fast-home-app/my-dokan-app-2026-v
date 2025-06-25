'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { type Work, type WorkStatus } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Badge } from './ui/badge';

interface EnrichedWork extends Work {
  customerName?: string;
}

const getStatusVariant = (status: WorkStatus): 'default' | 'secondary' | 'accent' | 'destructive' => {
    switch (status) {
        case 'কাজ শুরু করা হয়েছে':
            return 'secondary';
        case 'কাজ জমা দেয়া হয়েছে':
            return 'default';
        case 'কাজ সম্পন্ন করা হয়েছে':
            return 'accent';
        default:
            return 'secondary';
    }
};

export default function AllWorksList() {
  const { user } = useAuth();
  const router = useRouter();
  const [works, setWorks] = useState<EnrichedWork[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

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
            setWorks([]);
            setLoading(false);
            return;
        }

        // 2. For each customer, fetch their works
        const workPromises = customerSnapshot.docs.map(customerDoc => 
            getDocs(collection(db, 'customers', customerDoc.id, 'works'))
        );

        const workSnapshotsByCustomer = await Promise.all(workPromises);

        const allWorks: EnrichedWork[] = [];
        workSnapshotsByCustomer.forEach(workSnapshot => {
            workSnapshot.forEach(workDoc => {
                const work = { id: workDoc.id, ...workDoc.data() } as Work;
                allWorks.push({
                    ...work,
                    customerName: customerMap.get(work.customerId) || 'Unknown Customer',
                });
            });
        });

        // 3. Sort and set state
        allWorks.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setWorks(allWorks);
      } catch (error) {
          console.error("Error fetching all works:", error);
      } finally {
          setLoading(false);
      }
    };

    fetchAllData();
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
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {works.map(work => (
                    <TableRow key={work.id} className="cursor-pointer" onClick={() => router.push(`/admin/customers/${work.customerId}`)}>
                        <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                        <TableCell className="font-medium">{work.customerName}</TableCell>
                        <TableCell>{work.title}</TableCell>
                        <TableCell>
                           {work.status && <Badge variant={getStatusVariant(work.status)}>{work.status}</Badge>}
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                    </TableRow>
                ))}
                {works.length === 0 && (
                    <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-10">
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
