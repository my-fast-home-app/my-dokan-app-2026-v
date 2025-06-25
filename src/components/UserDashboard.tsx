'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDocs, orderBy } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { useAuth } from './AuthProvider';
import { signOut, updatePassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import type { Customer, Work, Payment } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { LogOut, KeyRound } from 'lucide-react';
import Image from 'next/image';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from './ui/input';
import { useToast } from '@/hooks/use-toast';

const passwordFormSchema = z.object({
  newPassword: z.string().min(6, 'Password must be at least 6 characters.'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match.",
  path: ['confirmPassword'],
});

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isBkashDialogOpen, setIsBkashDialogOpen] = useState(false);

  const passwordForm = useForm<z.infer<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user || !user.email) {
      setLoading(false);
      return;
    }

    const fetchCustomerData = async () => {
      setLoading(true);
      setError(null);
      try {
        const userEmail = user.email;
        if (!userEmail || !userEmail.includes('@customer.lekhajokha')) {
          setError('This is not a valid customer account.');
          setLoading(false);
          return;
        }

        const customerPhone = userEmail.split('@')[0].replace('+88', '');
        const q = query(collection(db, 'customers'), where('phone', '==', customerPhone));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          setError('No account found for this phone number. Please contact support.');
          setLoading(false);
          return;
        }

        const customerDoc = querySnapshot.docs[0];
        const customerData = { id: customerDoc.id, ...customerDoc.data() } as Customer;
        
        const unsubCustomer = onSnapshot(doc(db, 'customers', customerData.id), (doc) => {
            setCustomer({ id: doc.id, ...doc.data() } as Customer);
        });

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
          unsubCustomer();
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

  const handlePasswordChange = async (values: z.infer<typeof passwordFormSchema>) => {
    if (!user) {
      toast({ title: 'Error', description: 'You are not logged in.', variant: 'destructive' });
      return;
    }
    try {
      await updatePassword(user, values.newPassword);
      toast({ title: 'Success', description: 'Your password has been updated.' });
      passwordForm.reset();
      setIsPasswordDialogOpen(false);
    } catch (error: any) {
      let description = 'Failed to update password. Please try again.';
      if (error.code === 'auth/requires-recent-login') {
        description = 'This is a security-sensitive operation. Please sign out and sign back in before changing your password.';
      }
      toast({ title: 'Error', description, variant: 'destructive' });
    }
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
            <div className="flex items-center gap-2">
              <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <KeyRound className="mr-2 h-4 w-4" />
                    Change Password
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Change Your Password</DialogTitle>
                    <DialogDescription>
                      Enter and confirm your new password below.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...passwordForm}>
                    <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4 py-4">
                      <FormField
                        control={passwordForm.control}
                        name="newPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>New Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={passwordForm.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Confirm New Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                          {passwordForm.formState.isSubmitting ? 'Saving...' : 'Save Password'}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
              <Button variant="outline" onClick={handleSignOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
              </Button>
            </div>
        </header>

        <Card className="shadow-lg">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">{customer.name}</CardTitle>
                <CardDescription>{customer.phone}</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="grid gap-4 md:grid-cols-3">
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Billed</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/18096/18096271.png" alt="Total Billed" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{formatCurrency(customer.totalBilled)}</div>
                        </CardContent>
                    </Card>
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/4272/4272841.png" alt="Total Paid" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">{formatCurrency(customer.totalPaid)}</div>
                        </CardContent>
                    </Card>
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Amount Due</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/7325/7325341.png" alt="Total Due" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-destructive">{formatCurrency(customer.dueAmount)}</div>
                        </CardContent>
                    </Card>
                </div>
                {customer.dueAmount > 0 && (
                  <div className="mt-6 text-center">
                    <Dialog open={isBkashDialogOpen} onOpenChange={setIsBkashDialogOpen}>
                      <DialogTrigger asChild>
                        <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground">Pay with bKash</Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Pay with bKash</DialogTitle>
                          <DialogDescription>
                            অনুগ্রহ করে নিচের নির্দেশনা অনুসরণ করে আপনার পেমেন্ট সম্পন্ন করুন।
                          </DialogDescription>
                        </DialogHeader>
                        <div className="py-4 space-y-4 text-center">
                          <p>
                            দয়া করে{' '}
                            <strong className="text-primary">{formatCurrency(customer.dueAmount)}</strong>{' '}
                            নিচের বিকাশ মার্চেন্ট নম্বরে পাঠান:
                          </p>
                          <div className="p-4 bg-muted rounded-lg border my-2">
                            <p className="text-2xl font-bold tracking-widest">017XXXXXXXX</p>
                          </div>
                          <p className="text-sm">
                            রেফারেন্স হিসেবে আপনার ফোন নম্বর (<strong className="text-primary">{customer.phone}</strong>) ব্যবহার করুন।
                          </p>
                          <p className="text-xs text-muted-foreground mt-4">
                            পেমেন্টের পর আপনার অ্যাকাউন্টে তথ্য আপডেট হতে কিছুটা সময় লাগতে পারে।
                          </p>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setIsBkashDialogOpen(false)}>বন্ধ করুন</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
            </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
            <Card>
                <CardHeader><CardTitle>Work History</CardTitle></CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Details</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {works.map(work => (
                                <TableRow key={work.id}>
                                    <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                                    <TableCell className="font-medium">{work.title}</TableCell>
                                    <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                                </TableRow>
                            ))}
                            {works.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={3} className="text-center text-muted-foreground py-10">
                                        No work history found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
                <CardContent>
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Note</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {payments.map(payment => (
                                <TableRow key={payment.id}>
                                    <TableCell>{format(payment.date.toDate(), 'PP')}</TableCell>
                                    <TableCell>{payment.note || '-'}</TableCell>
                                    <TableCell className="text-right font-medium text-green-600">{formatCurrency(payment.amount)}</TableCell>
                                </TableRow>
                            ))}
                            {payments.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={3} className="text-center text-muted-foreground py-10">
                                        No payment history found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
