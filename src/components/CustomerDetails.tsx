'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot, collection, query, orderBy, deleteDoc, runTransaction } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import { type Customer, type Work, type Payment, type WorkStatus } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { PlusCircle, Edit, Trash2, ArrowLeft, Loader2, IndianRupee } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Skeleton } from './ui/skeleton';
import CustomerForm from './CustomerForm';
import WorkForm from './WorkForm';
import PaymentForm from './PaymentForm';
import ReminderGenerator from './ReminderGenerator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { formatCurrency } from '@/lib/utils';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';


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

export default function CustomerDetails({ customerId }: { customerId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const customerDocRef = doc(db, 'customers', customerId);
    const unsubCustomer = onSnapshot(customerDocRef, (doc) => {
      if (doc.exists() && doc.data().userId === user.uid) {
        setCustomer({ id: doc.id, ...doc.data() } as Customer);
      } else {
        toast({ title: "Error", description: "Customer not found or access denied.", variant: "destructive" });
        router.push('/admin');
      }
      setLoading(false);
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: customerDocRef.path,
            operation: 'get',
        });
        errorEmitter.emit('permission-error', permissionError);
        setLoading(false);
    });

    const worksQuery = query(collection(db, 'customers', customerId, 'works'), orderBy('date', 'desc'));
    const unsubWorks = onSnapshot(worksQuery, (snapshot) => {
      setWorks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Work)));
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: `customers/${customerId}/works`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    });

    const paymentsQuery = query(collection(db, 'customers', customerId, 'payments'), orderBy('date', 'desc'));
    const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
      setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment)));
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: `customers/${customerId}/payments`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    });

    return () => {
      unsubCustomer();
      unsubWorks();
      unsubPayments();
    };
  }, [user, customerId, router, toast]);
  
  const handleDeleteCustomer = async () => {
    if (!customer) return;
    setIsDeleting(true);
    try {
      const response = await fetch('/api/admin/delete-customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: customer.id, phone: customer.phone }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete customer.');
      }
      
      toast({ title: "Success", description: "Customer and all associated data deleted successfully." });
      router.push('/admin');
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete customer.", variant: "destructive" });
    } finally {
        setIsDeleting(false);
    }
  }

  const handleDeleteWork = async (work: Work) => {
    if (!customer) return;
    const workRef = doc(db, 'customers', customerId, 'works', work.id);
    const customerRef = doc(db, 'customers', customerId);

    runTransaction(db, async (transaction) => {
        const customerDoc = await transaction.get(customerRef);
        if (!customerDoc.exists()) {
            throw "Customer does not exist!";
        }
        
        const newTotalBilled = customerDoc.data().totalBilled - work.amount;
        const newDueAmount = newTotalBilled - customerDoc.data().totalPaid;

        transaction.delete(workRef);
        transaction.update(customerRef, {
            totalBilled: newTotalBilled,
            dueAmount: newDueAmount,
        });
    }).then(() => {
        toast({ title: "Success", description: "Work entry deleted." });
    }).catch((error) => {
        // This will catch both transaction failures and permission errors if they occur inside the transaction
        const permissionError = new FirestorePermissionError({
            path: workRef.path, // or customerRef.path, depending on what you think failed
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error("Transaction failed: ", error);
        toast({ title: "Error", description: "Failed to delete work entry.", variant: "destructive" });
    });
  };

  const handleDeletePayment = async (payment: Payment) => {
    if (!customer) return;
    const paymentRef = doc(db, 'customers', customerId, 'payments', payment.id);
    const customerRef = doc(db, 'customers', customerId);
    
    runTransaction(db, async (transaction) => {
        const customerDoc = await transaction.get(customerRef);
        if (!customerDoc.exists()) {
            throw "Customer does not exist!";
        }

        const newTotalPaid = customerDoc.data().totalPaid - payment.amount;
        const newDueAmount = customerDoc.data().totalBilled - newTotalPaid;
        
        transaction.delete(paymentRef);
        transaction.update(customerRef, {
            totalPaid: newTotalPaid,
            dueAmount: newDueAmount,
        });
    }).then(() => {
        toast({ title: "Success", description: "Payment entry deleted." });
    }).catch((error) => {
        const permissionError = new FirestorePermissionError({
            path: paymentRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error("Transaction failed: ", error);
        toast({ title: "Error", description: "Failed to delete payment entry.", variant: "destructive" });
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!customer) {
    return <div className="text-center py-10">Customer not found.</div>;
  }
  
  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => router.push('/admin/customers')} className="mb-4">
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to All Customers
      </Button>
      
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <div className="flex items-center gap-4">
                <Avatar className="h-24 w-24 border-2 border-primary">
                    <AvatarImage src={customer.photoURL} alt={customer.name} />
                    <AvatarFallback className="text-3xl">{customer.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-3xl font-headline">{customer.name}</CardTitle>
                  <CardDescription>{customer.phone} | {customer.address}</CardDescription>
                  {customer.notes && <p className="text-sm text-muted-foreground mt-2">Notes: {customer.notes}</p>}
                </div>
            </div>
            <div className="flex gap-2">
              <CustomerForm customer={customer}>
                <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
              </CustomerForm>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={isDeleting}><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>আপনি কি নিশ্চিত?</AlertDialogTitle>
                    <AlertDialogDescription>
                      একবার ডিলিট করলে আর ফেরত আনা যাবে না। এতে গ্রাহক, লগইন ও সমস্ত কাজ ও পেমেন্টের তথ্য মুছে যাবে।
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>বাতিল করুন</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteCustomer} disabled={isDeleting}>
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        চালিয়ে যান
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Billed</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{formatCurrency(customer.totalBilled)}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Paid</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{formatCurrency(customer.totalPaid)}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Amount Due</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold text-destructive">{formatCurrency(customer.dueAmount)}</p></CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
      
      <Tabs defaultValue="work">
        <TabsList>
          <TabsTrigger value="work">Work History</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="reminders">AI Reminders</TabsTrigger>
        </TabsList>
        <TabsContent value="work">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Work Entries</CardTitle>
                <WorkForm customer={customer}>
                    <Button className="bg-accent hover:bg-accent/90 text-accent-foreground"><PlusCircle className="mr-2 h-4 w-4" /> Add Work</Button>
                </WorkForm>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {works.map(work => (
                    <Card key={work.id} className="p-4 flex justify-between items-start hover:bg-muted/50 transition-colors">
                        <div className="flex-1">
                            <div className="flex items-center gap-4 mb-1">
                                <p className="font-bold text-lg">{work.title}</p>
                                {work.status && <Badge variant={getStatusVariant(work.status)}>{work.status}</Badge>}
                            </div>
                            <p className="text-sm text-muted-foreground">{format(work.date.toDate(), 'PP')}</p>
                            {work.description && <p className="text-sm mt-2">{work.description}</p>}
                        </div>
                        <div className="flex flex-col items-end gap-2 ml-4">
                           <p className="font-semibold text-xl">{formatCurrency(work.amount)}</p>
                            <div className="flex items-center">
                                <WorkForm customer={customer} work={work}>
                                    <Button variant="ghost" size="icon" className="h-8 w-8"><Edit className="h-4 w-4"/></Button>
                                </WorkForm>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"><Trash2 className="h-4 w-4"/></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>কাজের এন্ট্রি মুছবেন?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        এটি এই কাজের এন্ট্রিটি স্থায়ীভাবে মুছে ফেলবে এবং গ্রাহকের মোট বিলের পরিমাণ আপডেট করবে। এই কাজটি আর ফেরানো যাবে না।
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>বাতিল করুন</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeleteWork(work)}>ডিলিট করুন</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>
                    </Card>
                ))}
                {works.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground">
                    <p>No work entries yet.</p>
                    <p className="text-sm">Click "Add Work" to get started.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Payment History</CardTitle>
                <PaymentForm customer={customer}>
                    <Button className="bg-accent hover:bg-accent/90 text-accent-foreground"><PlusCircle className="mr-2 h-4 w-4" /> Add Payment</Button>
                </PaymentForm>
              </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {payments.map(payment => (
                        <Card key={payment.id} className="p-4 flex justify-between items-start hover:bg-muted/50 transition-colors">
                            <div className="flex-1">
                                <p className="font-semibold text-xl text-green-600">{formatCurrency(payment.amount)}</p>
                                <p className="text-sm text-muted-foreground">{format(payment.date.toDate(), 'PP')}</p>
                                {payment.note && <p className="text-sm mt-2">{payment.note}</p>}
                            </div>
                            <div className="flex items-center">
                                <PaymentForm customer={customer} payment={payment}>
                                    <Button variant="ghost" size="icon" className="h-8 w-8"><Edit className="h-4 w-4"/></Button>
                                </PaymentForm>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                     <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"><Trash2 className="h-4 w-4"/></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>পেমেন্ট এন্ট্রি মুছবেন?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        এটি এই পেমেন্ট এন্ট্রিটি স্থায়ীভাবে মুছে ফেলবে এবং গ্রাহকের মোট পরিশোধের পরিমাণ আপডেট করবে। এই কাজটি আর ফেরানো যাবে না।
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>বাতিল করুন</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeletePayment(payment)}>ডিলিট করুন</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </Card>
                    ))}
                    {payments.length === 0 && (
                       <div className="text-center py-10 text-muted-foreground">
                        <p>No payments recorded yet.</p>
                        <p className="text-sm">Click "Add Payment" to record a payment.</p>
                      </div>
                    )}
                </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="reminders">
          <ReminderGenerator customer={customer} payments={payments} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
