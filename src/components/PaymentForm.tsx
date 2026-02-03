'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { db, firebase } from '@/lib/firebase';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import type { Customer, Payment } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from './ui/calendar';
import { cn, formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { sendTelegramMessage } from '@/services/telegram';
import { ScrollArea } from './ui/scroll-area';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

const formSchema = z.object({
  amount: z.coerce.number().positive('Amount must be positive.'),
  date: z.date(),
  note: z.string().optional(),
});

type PaymentFormProps = {
  children: React.ReactNode;
  customer: Customer;
  payment?: Payment;
  onSuccess?: () => void;
};

export default function PaymentForm({ children, customer, payment, onSuccess }: PaymentFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: payment?.amount ?? 0,
      date: payment ? payment.date.toDate() : new Date(),
      note: payment?.note ?? '',
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user || !db || !firebase) return;
    setLoading(true);
    
    let newDueAmount = 0;
    let newTotalPaid = 0;

    db.runTransaction(async (transaction) => {
        const customerRef = db.collection('customers').doc(customer.id);
        const customerDoc = await transaction.get(customerRef);

        if (!customerDoc.exists) {
            throw "Customer does not exist!";
        }
        
        const currentData = customerDoc.data()!;
        let calculatedTotalPaid = currentData.totalPaid;
        const paymentData = {
            ...values,
            date: firebase.firestore.Timestamp.fromDate(values.date),
            userId: user.uid,
            customerId: customer.id,
        };

        if (payment) {
            // Editing existing payment
            const paymentRef = db.collection('customers').doc(customer.id).collection('payments').doc(payment.id);
            calculatedTotalPaid = currentData.totalPaid - payment.amount + values.amount;
            transaction.set(paymentRef, paymentData);
        } else {
            // Adding new payment
            const paymentRef = db.collection('customers').doc(customer.id).collection('payments').doc();
            calculatedTotalPaid = currentData.totalPaid + values.amount;
            transaction.set(paymentRef, paymentData);
        }
        
        newTotalPaid = calculatedTotalPaid;
        newDueAmount = currentData.totalBilled - newTotalPaid;
        transaction.update(customerRef, {
            totalPaid: newTotalPaid,
            dueAmount: newDueAmount,
        });
    }).then(async () => {
        toast({ title: 'Success', description: `Payment ${payment ? 'updated' : 'added'} successfully.` });
        
        const message = `*💸 ম্যানুয়াল পেমেন্ট গ্রহণ*\n\n*👤 গ্রাহক:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\n*💰 জমার পরিমাণ:* ${formatCurrency(values.amount)}\n\n*📊 নতুন হিসাব:*\n*💵 মোট বকেয়া:* ${formatCurrency(newDueAmount)}\n*💰 মোট পরিশোধিত:* ${formatCurrency(newTotalPaid)}`;
        await sendTelegramMessage(message);

        form.reset({ amount: 0, date: new Date(), note: '' });
        onSuccess?.();
        setOpen(false);
    }).catch((error) => {
        const permissionError = new FirestorePermissionError({
            path: `customers/${customer.id}/payments`,
            operation: 'write',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error('Error saving payment: ', error);
        toast({ title: 'Error', description: 'Failed to save payment.', variant: 'destructive' });
    }).finally(() => {
        setLoading(false);
    });
  };
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex flex-col">
        <DialogHeader className='flex-shrink-0'>
          <DialogTitle>{payment ? 'Edit Payment' : 'Add New Payment'}</DialogTitle>
        </DialogHeader>
        <div className='flex-grow overflow-y-auto'>
            <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 h-full flex flex-col">
                <ScrollArea className="pr-6 flex-grow">
                <div className="space-y-4 py-4">
                    <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Amount</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="e.g., 3000" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                        <FormItem className="flex flex-col">
                        <FormLabel>Date</FormLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                            <FormControl>
                                <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full pl-3 text-left font-normal",
                                    !field.value && "text-muted-foreground"
                                )}
                                >
                                {field.value ? (
                                    format(field.value, "PPP")
                                ) : (
                                    <span>Pick a date</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                            </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                initialFocus
                            />
                            </PopoverContent>
                        </Popover>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="note"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Note (Optional)</FormLabel>
                        <FormControl>
                            <Textarea placeholder="e.g., Cash payment" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                </div>
                </ScrollArea>
                <DialogFooter className="pt-4 flex-shrink-0">
                <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                    {loading ? 'Saving...' : 'Save Payment'}
                </Button>
                </DialogFooter>
            </form>
            </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
