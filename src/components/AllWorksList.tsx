'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { type Work, type WorkStatus, type Payment, workStatuses } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Badge } from './ui/badge';
import { Wallet, CreditCard } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useToast } from '@/hooks/use-toast';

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
  const { toast } = useToast();
  const [works, setWorks] = useState<EnrichedWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCash, setTotalCash] = useState(0);
  const [totalBkash, setTotalBkash] = useState(0);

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

        // 2. Fetch works and payments for each customer
        const workPromises = customerSnapshot.docs.map(customerDoc => 
            getDocs(collection(db, 'customers', customerDoc.id, 'works'))
        );
        const paymentPromises = customerSnapshot.docs.map(customerDoc => 
            getDocs(collection(db, 'customers', customerDoc.id, 'payments'))
        );
        
        const [workSnapshotsByCustomer, paymentSnapshotsByCustomer] = await Promise.all([
          Promise.all(workPromises),
          Promise.all(paymentPromises)
        ]);

        // Process Works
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
        allWorks.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setWorks(allWorks);

        // Process Payments
        const allPayments: Payment[] = [];
        paymentSnapshotsByCustomer.forEach(paymentSnapshot => {
            paymentSnapshot.forEach(paymentDoc => {
                allPayments.push({ id: paymentDoc.id, ...paymentDoc.data() } as Payment);
            });
        });
        
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        let cashSum = 0;
        let bkashSum = 0;

        allPayments.forEach(payment => {
            if (payment.date.toDate() >= thirtyDaysAgo) {
                if (payment.note && payment.note.toLowerCase().includes('bkash')) {
                    bkashSum += payment.amount;
                } else {
                    cashSum += payment.amount;
                }
            }
        });
        
        setTotalCash(cashSum);
        setTotalBkash(bkashSum);

      } catch (error) {
          console.error("Error fetching all works and payments:", error);
      } finally {
          setLoading(false);
      }
    };

    fetchAllData();
  }, [user]);
  
  const handleStatusChange = async (workId: string, customerId: string, newStatus: WorkStatus) => {
    const workRef = doc(db, 'customers', customerId, 'works', workId);
    try {
        await updateDoc(workRef, { status: newStatus });
        setWorks(currentWorks => currentWorks.map(w => 
            w.id === workId ? { ...w, status: newStatus } : w
        ));
        toast({
            title: 'Status Updated',
            description: 'Work status has been successfully updated.',
        });
    } catch (error) {
        console.error('Error updating work status:', error);
        toast({
            title: 'Update Failed',
            description: 'Could not update the work status.',
            variant: 'destructive',
        });
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                 <CardTitle>All Work History</CardTitle>
                 <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
                    <Skeleton className="h-20 w-full sm:w-56" />
                    <Skeleton className="h-20 w-full sm:w-56" />
                 </div>
            </div>
        </CardHeader>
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
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <CardTitle>All Work History</CardTitle>
            <div className="flex flex-col sm:flex-row gap-4 text-sm w-full md:w-auto">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted flex-1">
                    <Wallet className="h-6 w-6 text-primary"/>
                    <div>
                        <div className="text-muted-foreground">ক্যাশ (গত ৩০ দিনে)</div>
                        <div className="font-bold text-lg">{formatCurrency(totalCash)}</div>
                    </div>
                </div>
                 <div className="flex items-center gap-3 p-3 rounded-lg bg-muted flex-1">
                    <CreditCard className="h-6 w-6 text-accent"/>
                    <div>
                        <div className="text-muted-foreground">বিকাশ (গত ৩০ দিনে)</div>
                        <div className="font-bold text-lg">{formatCurrency(totalBkash)}</div>
                    </div>
                </div>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Work Title</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {works.map(work => (
                    <TableRow key={work.id} className="cursor-pointer" onClick={() => router.push(`/admin/customers/${work.customerId}`)}>
                        <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                        <TableCell className="font-medium">{work.customerName}</TableCell>
                        <TableCell>{work.title}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                           {work.status ? (() => {
                                const currentIndex = workStatuses.indexOf(work.status);
                                const isLastStatus = currentIndex === workStatuses.length - 1;

                                return (
                                  <Select
                                    value={work.status}
                                    onValueChange={(newStatus: WorkStatus) => {
                                        handleStatusChange(work.id, work.customerId, newStatus);
                                    }}
                                    disabled={isLastStatus}
                                  >
                                    <SelectTrigger className="w-[200px]">
                                      <SelectValue placeholder="Set Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {workStatuses.map(status => {
                                            const optionIndex = workStatuses.indexOf(status);
                                            // Disable options that are not the current status or the next sequential status.
                                            const isDisabled = optionIndex !== currentIndex && optionIndex !== currentIndex + 1;
                                            
                                            return (
                                                <SelectItem key={status} value={status} disabled={isDisabled}>
                                                    {status}
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                  </Select>
                                );
                           })() : <span className="text-muted-foreground">N/A</span>}
                        </TableCell>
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
