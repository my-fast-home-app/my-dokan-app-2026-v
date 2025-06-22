'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, Timestamp, runTransaction } from 'firebase/firestore';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import type { Payment } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from './ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const formSchema = z.object({
  amount: z.coerce.number().positive('Amount must be positive.'),
  date: z.date(),
  note: z.string().optional(),
});

type PaymentFormProps = {
  children: React.ReactNode;
  customerId: string;
  payment?: Payment;
  onSuccess?: () => void;
};

export default function PaymentForm({ children, customerId, payment, onSuccess }: PaymentFormProps) {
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
    if (!user) return;
    setLoading(true);
    
    try {
        await runTransaction(db, async (transaction) => {
            const customerRef = doc(db, 'customers', customerId);
            const customerDoc = await transaction.get(customerRef);

            if (!customerDoc.exists()) {
                throw "Customer does not exist!";
            }
            
            const currentData = customerDoc.data();
            let newTotalPaid = currentData.totalPaid;

            if (payment) {
                // Editing existing payment
                const paymentRef = doc(db, 'customers', customerId, 'payments', payment.id);
                newTotalPaid = currentData.totalPaid - payment.amount + values.amount;
                transaction.set(paymentRef, {
                    ...values,
                    date: Timestamp.fromDate(values.date),
                    userId: user.uid,
                    customerId,
                });
            } else {
                // Adding new payment
                const paymentRef = doc(collection(db, 'customers', customerId, 'payments'));
                newTotalPaid = currentData.totalPaid + values.amount;
                transaction.set(paymentRef, {
                    ...values,
                    date: Timestamp.fromDate(values.date),
                    userId: user.uid,
                    customerId,
                });
            }

            const newDueAmount = currentData.totalBilled - newTotalPaid;
            transaction.update(customerRef, {
                totalPaid: newTotalPaid,
                dueAmount: newDueAmount,
            });
        });
        toast({ title: 'Success', description: `Payment ${payment ? 'updated' : 'added'} successfully.` });
        form.reset({ amount: 0, date: new Date(), note: '' });
        onSuccess?.();
        setOpen(false);
    } catch (error) {
        console.error('Error saving payment: ', error);
        toast({ title: 'Error', description: 'Failed to save payment.', variant: 'destructive' });
    } finally {
        setLoading(false);
    }
  };
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{payment ? 'Edit Payment' : 'Add New Payment'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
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
            <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
              {loading ? 'Saving...' : 'Save Payment'}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
