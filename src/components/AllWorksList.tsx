'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs, doc, updateDoc } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import { type Work, type WorkStatus, type Payment, workStatuses } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Wallet, CreditCard, User, Briefcase, Calendar, Tag } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useToast } from '@/hooks/use-toast';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

interface EnrichedWork extends Work {
  customerName?: string;
}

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
        
        setWorks(allWorks);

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

  const { pendingWorks, completedWorks } = useMemo(() => {
    const pending = works
      .filter(w => w.status !== 'কাজ সম্পন্ন করা হয়েছে')
      .sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
    const completed = works
      .filter(w => w.status === 'কাজ সম্পন্ন করা হয়েছে')
      .sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
    return { pendingWorks: pending, completedWorks: completed };
  }, [works]);
  
  const handleStatusChange = async (workId: string, customerId: string, newStatus: WorkStatus) => {
    const workRef = doc(db, 'customers', customerId, 'works', workId);
    const updatedData = { status: newStatus };
    
    updateDoc(workRef, updatedData)
    .then(() => {
        setWorks(currentWorks => currentWorks.map(w => 
            w.id === workId ? { ...w, status: newStatus } : w
        ));
        toast({
            title: 'Status Updated',
            description: 'Work status has been successfully updated.',
        });
    })
    .catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: workRef.path,
            operation: 'update',
            requestResourceData: updatedData,
        });
        errorEmitter.emit('permission-error', permissionError);
        toast({
            title: 'Update Failed',
            description: 'Could not update the work status.',
            variant: 'destructive',
        });
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                 <CardTitle>কাজের তালিকা</CardTitle>
                 <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
                    <Skeleton className="h-20 w-full sm:w-56" />
                    <Skeleton className="h-20 w-full sm:w-56" />
                 </div>
            </div>
        </CardHeader>
        <CardContent>
           <div className="space-y-4">
             {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
             ))}
           </div>
        </CardContent>
      </Card>
    )
  }

  const renderWorkCard = (work: EnrichedWork) => {
    const isCompleted = work.status === 'কাজ সম্পন্ন করা হয়েছে';
    return (
      <Card key={work.id} className={`p-4 hover:shadow-md transition-shadow ${isCompleted ? 'bg-accent/10 border-accent/20' : ''}`}>
          <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
              <div className="flex-1 cursor-pointer" onClick={() => router.push(`/admin/customers/${work.customerId}`)}>
                  <p className="font-bold text-lg flex items-center gap-2"><Briefcase className="h-5 w-5 text-primary"/> {work.title}</p>
                  <div className="text-sm text-muted-foreground space-y-1 mt-2 pl-7">
                      <p className="flex items-center gap-2"><User className="h-4 w-4"/> {work.customerName}</p>
                      <p className="flex items-center gap-2"><Calendar className="h-4 w-4"/> {format(work.date.toDate(), 'PP')}</p>
                  </div>
              </div>
              <div className="flex flex-col items-start sm:items-end gap-3 w-full sm:w-auto">
                  <p className="font-semibold text-xl">{formatCurrency(work.amount)}</p>
                  {work.status ? (() => {
                      const currentIndex = workStatuses.indexOf(work.status);
                      const isLastStatus = currentIndex === workStatuses.length - 1;

                      return (
                      <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-muted-foreground" />
                      <Select
                          value={work.status}
                          onValueChange={(newStatus: WorkStatus) => {
                              handleStatusChange(work.id, work.customerId, newStatus);
                          }}
                          disabled={isLastStatus}
                      >
                          <SelectTrigger className="w-full sm:w-[200px]">
                          <SelectValue placeholder="Set Status" />
                          </SelectTrigger>
                          <SelectContent>
                              {workStatuses.map(status => {
                                  const optionIndex = workStatuses.indexOf(status);
                                  const isDisabled = optionIndex !== currentIndex && optionIndex !== currentIndex + 1;
                                  
                                  return (
                                      <SelectItem key={status} value={status} disabled={isDisabled}>
                                          {status}
                                      </SelectItem>
                                  );
                              })}
                          </SelectContent>
                      </Select>
                      </div>
                      );
                  })() : <span className="text-muted-foreground">Status not set</span>}
              </div>
          </div>
      </Card>
    );
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <CardTitle>কাজের তালিকা</CardTitle>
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
        <div className="space-y-4">
            {pendingWorks.map(renderWorkCard)}

            {pendingWorks.length > 0 && completedWorks.length > 0 && (
                <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center">
                        <span className="bg-background px-4 text-sm text-muted-foreground">
                            সম্পন্ন কাজ
                        </span>
                    </div>
                </div>
            )}
            
            {completedWorks.map(renderWorkCard)}

            {works.length === 0 && (
                <div className="col-span-full text-center py-10">
                    <Briefcase className="mx-auto h-12 w-12 text-gray-300"/>
                    <p className="mt-4 text-muted-foreground">No work history found.</p>
                </div>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
