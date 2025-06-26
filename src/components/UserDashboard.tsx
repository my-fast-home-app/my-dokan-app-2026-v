'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { db, auth, app } from '@/lib/firebase';
import { useAuth } from './AuthProvider';
import { signOut, updatePassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import type { Customer, Work, Payment, AppNotification, WorkStatus } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format, formatDistanceToNow } from 'date-fns';
import { LogOut, KeyRound, Loader2, Bell } from 'lucide-react';
import Image from 'next/image';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from './ui/input';
import { useToast } from '@/hooks/use-toast';
import { sendTelegramMessage } from '@/services/telegram';
import { requestNotificationPermissionAndSaveToken, registerServiceWorker } from '@/lib/fcm-client';
import { getMessaging, onMessage } from 'firebase/messaging';
import BloodDonorList from './BloodDonorList';
import { Badge } from './ui/badge';
import { ThemeToggle } from './ThemeToggle';

const passwordFormSchema = z.object({
  newPassword: z.string().min(6, 'Password must be at least 6 characters.'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match.",
  path: ['confirmPassword'],
});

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

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isPaying, setIsPaying] = useState(false);

  const passwordForm = useForm<z.infer<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    registerServiceWorker();
    if (customer) {
        requestNotificationPermissionAndSaveToken(customer.id);
    }
    let unsubscribe: (() => void) | undefined;
    if (app && 'Notification' in window && Notification.permission === 'granted') {
        const messaging = getMessaging(app);
        unsubscribe = onMessage(messaging, (payload) => {
            console.log('Foreground message received.', payload);
            toast({
                title: payload.notification?.title,
                description: payload.notification?.body,
            });
        });
    }
    return () => {
        if (unsubscribe) unsubscribe();
    };
  }, [customer, toast]);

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
        if (!userEmail || !userEmail.startsWith('+88') || !userEmail.endsWith('@customer.lekhajokha')) {
          setError('This is not a valid customer account.');
          setLoading(false);
          return;
        }

        const customerPhone = userEmail.substring(3, userEmail.indexOf('@'));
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

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const sevenDaysAgoTimestamp = Timestamp.fromDate(sevenDaysAgo);

        const notificationsQuery = query(
            collection(db, 'customers', customerData.id, 'notifications'),
            where('timestamp', '>=', sevenDaysAgoTimestamp),
            orderBy('timestamp', 'desc')
        );
        const unsubNotifications = onSnapshot(notificationsQuery, (snapshot) => {
            const fetchedNotifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
            setNotifications(fetchedNotifications);
        });
        
        setLoading(false);
        return () => {
          unsubCustomer();
          unsubWorks();
          unsubPayments();
          unsubNotifications();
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
      if (customer) {
        const message = `*👋 গ্রাহক লগআউট*\n\n*👤 নাম:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\nএই গ্রাহক এইমাত্র সিস্টেম থেকে লগআউট করেছেন।`;
        await sendTelegramMessage(message);
      } else if (user) {
        await sendTelegramMessage(`*👋 গ্রাহক লগআউট*\n\nএকজন গ্রাহক (\`${user.email}\`) এইমাত্র সিস্টেম থেকে লগআউট করেছেন।`);
      }
      await signOut(auth);
    }
    router.push('/login');
  };

  const handlePasswordChange = async (values: z.infer<typeof passwordFormSchema>) => {
    if (!user || !customer) {
      toast({ title: 'Error', description: 'You are not logged in.', variant: 'destructive' });
      return;
    }
    try {
      await updatePassword(user, values.newPassword);
      toast({ title: 'Success', description: 'Your password has been updated.' });
      const message = `*🔑 পাসওয়ার্ড পরিবর্তন*\n\n*👤 নাম:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\nএই গ্রাহক এইমাত্র তার পাসওয়ার্ড পরিবর্তন করেছেন।`;
      await sendTelegramMessage(message);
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

  const handleBkashPayment = async () => {
    if (!customer || customer.dueAmount <= 0) return;
    setIsPaying(true);
    try {
      const response = await fetch('/api/bkash/initiate-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: customer.dueAmount,
          customerPhone: customer.phone,
          invoiceId: `inv-${customer.id}-${Date.now()}`
        })
      });
      const data = await response.json();
      if (response.ok && data.bkashURL) {
        window.location.href = data.bkashURL;
      } else {
        throw new Error(data.error || 'Failed to initiate bKash payment.');
      }
    } catch (error: any) {
      toast({ title: 'Payment Error', description: error.message, variant: 'destructive' });
      setIsPaying(false);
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
            <CardHeader> <CardTitle className="text-destructive">Access Error</CardTitle> </CardHeader>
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

  if (!customer) return null;

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <header className="flex justify-between items-center">
            <h1 className="text-3xl font-bold font-headline">My Dashboard</h1>
            <div className="flex items-center gap-2">
                <ThemeToggle />
                <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
                    <DialogTrigger asChild>
                    <Button variant="outline"> <KeyRound className="mr-2 h-4 w-4" /> Change Password </Button>
                    </DialogTrigger>
                    <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Change Your Password</DialogTitle>
                        <DialogDescription> Enter and confirm your new password below. </DialogDescription>
                    </DialogHeader>
                    <Form {...passwordForm}>
                        <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4 py-4">
                        <FormField control={passwordForm.control} name="newPassword" render={({ field }) => (
                            <FormItem> <FormLabel>New Password</FormLabel> <FormControl> <Input type="password" placeholder="••••••••" {...field} /> </FormControl> <FormMessage /> </FormItem>
                        )}/>
                        <FormField control={passwordForm.control} name="confirmPassword" render={({ field }) => (
                            <FormItem> <FormLabel>Confirm New Password</FormLabel> <FormControl> <Input type="password" placeholder="••••••••" {...field} /> </FormControl> <FormMessage /> </FormItem>
                        )}/>
                        <DialogFooter> <Button type="submit" disabled={passwordForm.formState.isSubmitting}> {passwordForm.formState.isSubmitting ? 'Saving...' : 'Save Password'} </Button> </DialogFooter>
                        </form>
                    </Form>
                    </DialogContent>
                </Dialog>
                <Button variant="outline" onClick={handleSignOut}> <LogOut className="mr-2 h-4 w-4" /> Sign Out </Button>
            </div>
        </header>

        <Card className="shadow-lg">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">{customer.name}</CardTitle>
                <CardDescription>{customer.phone}</CardDescription>
            </CardHeader>
        </Card>

        <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="work">Work History</TabsTrigger>
                <TabsTrigger value="payments">Payment History</TabsTrigger>
                <TabsTrigger value="notifications">Notifications</TabsTrigger>
                <TabsTrigger value="bloodDonors">রক্তদাতার তালিকা</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
                <Card>
                    <CardHeader>
                        <CardTitle>Account Summary</CardTitle>
                        <CardDescription>A quick look at your account status.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid gap-4 md:grid-cols-3">
                            <Card className="shadow-md">
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Billed</CardTitle>
                                    <Image src="https://cdn-icons-png.freepik.com/512/18096/18096271.png" alt="Total Billed" width={24} height={24} unoptimized className="h-6 w-6"/>
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold">{formatCurrency(customer.totalBilled)}</div></CardContent>
                            </Card>
                            <Card className="shadow-md">
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                                    <Image src="https://cdn-icons-png.freepik.com/512/4272/4272841.png" alt="Total Paid" width={24} height={24} unoptimized className="h-6 w-6"/>
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold text-green-600">{formatCurrency(customer.totalPaid)}</div></CardContent>
                            </Card>
                            <Card className="shadow-md">
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Amount Due</CardTitle>
                                    <Image src="https://cdn-icons-png.freepik.com/512/7325/7325341.png" alt="Total Due" width={24} height={24} unoptimized className="h-6 w-6"/>
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold text-destructive">{formatCurrency(customer.dueAmount)}</div></CardContent>
                            </Card>
                        </div>
                        {customer.dueAmount > 0 && (
                        <div className="mt-6 text-center">
                            <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground" onClick={handleBkashPayment} disabled={isPaying}>
                            {isPaying ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</>) : ('Pay with bKash')}
                            </Button>
                        </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="work">
                 <Card>
                    <CardHeader><CardTitle>Work History</CardTitle></CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Details</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {works.map(work => (
                                    <TableRow key={work.id}>
                                        <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                                        <TableCell className="font-medium">{work.title}</TableCell>
                                        <TableCell>
                                            {work.status && <Badge variant={getStatusVariant(work.status)}>{work.status}</Badge>}
                                        </TableCell>
                                        <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                                    </TableRow>
                                ))}
                                {works.length === 0 && (<TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-10">No work history found.</TableCell></TableRow>)}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="payments">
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
                                {payments.length === 0 && (<TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-10">No payment history found.</TableCell></TableRow>)}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="notifications">
                <Card>
                    <CardHeader>
                        <CardTitle>Notifications</CardTitle>
                        <CardDescription>Here are your notifications from the last 7 days.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {notifications.length > 0 ? (
                            <div className="space-y-4">
                                {notifications.map(notif => (
                                    <div key={notif.id} className="p-4 border rounded-md flex items-start gap-4 hover:bg-muted/50">
                                        <div className="bg-primary/10 text-primary p-2 rounded-full mt-1">
                                            <Bell className="h-5 w-5"/>
                                        </div>
                                        <div>
                                            <p className="font-bold">{notif.title}</p>
                                            <p className="text-sm text-muted-foreground">{notif.body}</p>
                                            <p className="text-xs text-muted-foreground mt-2">
                                                {formatDistanceToNow(notif.timestamp.toDate(), { addSuffix: true })}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground">
                                <Bell className="mx-auto h-12 w-12 text-gray-300"/>
                                <h3 className="mt-2 text-sm font-medium">No notifications yet</h3>
                                <p className="mt-1 text-sm text-gray-500">You have no new notifications.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="bloodDonors">
                <BloodDonorList isReadOnly adminId={customer.userId} />
            </TabsContent>
        </Tabs>
    </div>
  );
}
