'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot, collection, query, orderBy, deleteDoc, runTransaction } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Customer, Work, Payment } from '@/lib/types';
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

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 }).format(amount);
}

export default function CustomerDetails({ customerId }: { customerId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const unsubCustomer = onSnapshot(doc(db, 'customers', customerId), (doc) => {
      if (doc.exists() && doc.data().userId === user.uid) {
        setCustomer({ id: doc.id, ...doc.data() } as Customer);
      } else {
        toast({ title: "Error", description: "Customer not found or access denied.", variant: "destructive" });
        router.push('/');
      }
      setLoading(false);
    });

    const worksQuery = query(collection(db, 'customers', customerId, 'works'), orderBy('date', 'desc'));
    const unsubWorks = onSnapshot(worksQuery, (snapshot) => {
      setWorks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Work)));
    });

    const paymentsQuery = query(collection(db, 'customers', customerId, 'payments'), orderBy('date', 'desc'));
    const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
      setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment)));
    });

    return () => {
      unsubCustomer();
      unsubWorks();
      unsubPayments();
    };
  }, [user, customerId, router, toast]);
  
  const handleDeleteCustomer = async () => {
    try {
      await deleteDoc(doc(db, 'customers', customerId));
      toast({ title: "Success", description: "Customer deleted successfully." });
      router.push('/');
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete customer.", variant: "destructive" });
    }
  }

  const handleDeleteWork = async (work: Work) => {
    if (!customer) return;
    try {
        await runTransaction(db, async (transaction) => {
            const customerRef = doc(db, 'customers', customerId);
            const workRef = doc(db, 'customers', customerId, 'works', work.id);
            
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
        });
        toast({ title: "Success", description: "Work entry deleted." });
    } catch (e) {
        console.error("Transaction failed: ", e);
        toast({ title: "Error", description: "Failed to delete work entry.", variant: "destructive" });
    }
  };

  const handleDeletePayment = async (payment: Payment) => {
    if (!customer) return;
    try {
        await runTransaction(db, async (transaction) => {
            const customerRef = doc(db, 'customers', customerId);
            const paymentRef = doc(db, 'customers', customerId, 'payments', payment.id);
            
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
        });
        toast({ title: "Success", description: "Payment entry deleted." });
    } catch (e) {
        console.error("Transaction failed: ", e);
        toast({ title: "Error", description: "Failed to delete payment entry.", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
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
      <Button variant="ghost" onClick={() => router.push('/')} className="mb-4">
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Dashboard
      </Button>
      
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <div>
              <CardTitle className="text-3xl font-headline">{customer.name}</CardTitle>
              <CardDescription>{customer.phone} | {customer.address}</CardDescription>
              {customer.notes && <p className="text-sm text-muted-foreground mt-2">Notes: {customer.notes}</p>}
            </div>
            <div className="flex gap-2">
              <CustomerForm customer={customer}>
                <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
              </CustomerForm>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete the customer and all their associated work and payment data.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteCustomer}>Continue</AlertDialogAction>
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
                <WorkForm customerId={customerId}>
                    <Button className="bg-accent hover:bg-accent/90 text-accent-foreground"><PlusCircle className="mr-2 h-4 w-4" /> Add Work</Button>
                </WorkForm>
              </div>
            </CardHeader>
            <CardContent>
               <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {works.map(work => (
                        <TableRow key={work.id}>
                            <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                            <TableCell className="font-medium">{work.title}</TableCell>
                            <TableCell>{work.description}</TableCell>
                            <TableCell className="text-right">{formatCurrency(work.amount)}</TableCell>
                            <TableCell className="text-right">
                                <WorkForm customerId={customerId} work={work}>
                                    <Button variant="ghost" size="icon"><Edit className="h-4 w-4"/></Button>
                                </WorkForm>
                                <Button variant="ghost" size="icon" onClick={() => handleDeleteWork(work)}><Trash2 className="h-4 w-4 text-destructive"/></Button>
                            </TableCell>
                        </TableRow>
                    ))}
                    {works.length === 0 && <TableRow><TableCell colSpan={5} className="text-center">No work entries yet.</TableCell></TableRow>}
                </TableBody>
               </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Payment History</CardTitle>
                <PaymentForm customerId={customerId}>
                    <Button className="bg-accent hover:bg-accent/90 text-accent-foreground"><PlusCircle className="mr-2 h-4 w-4" /> Add Payment</Button>
                </PaymentForm>
              </div>
            </CardHeader>
            <CardContent>
               <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Note</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {payments.map(payment => (
                        <TableRow key={payment.id}>
                            <TableCell>{format(payment.date.toDate(), 'PP')}</TableCell>
                            <TableCell>{payment.note}</TableCell>
                            <TableCell className="text-right">{formatCurrency(payment.amount)}</TableCell>
                            <TableCell className="text-right">
                                <PaymentForm customerId={customerId} payment={payment}>
                                    <Button variant="ghost" size="icon"><Edit className="h-4 w-4"/></Button>
                                </PaymentForm>
                                <Button variant="ghost" size="icon" onClick={() => handleDeletePayment(payment)}><Trash2 className="h-4 w-4 text-destructive"/></Button>
                            </TableCell>
                        </TableRow>
                    ))}
                    {payments.length === 0 && <TableRow><TableCell colSpan={4} className="text-center">No payment entries yet.</TableCell></TableRow>}
                </TableBody>
               </Table>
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
