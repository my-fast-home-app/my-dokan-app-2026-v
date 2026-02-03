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
import { type Customer, type Work, workStatuses, type WorkStatus } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from './ui/calendar';
import { cn, formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { sendTelegramMessage } from '@/services/telegram';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ScrollArea } from './ui/scroll-area';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

const formSchema = z.object({
  title: z.string().min(2, 'Title is required.'),
  description: z.string().optional(),
  amount: z.coerce.number().positive('Amount must be positive.'),
  paidAmount: z.coerce.number().min(0).optional(),
  date: z.date(),
  status: z.enum(workStatuses).default('কাজ জমা দেয়া হয়েছে'),
});

type WorkFormProps = {
  children: React.ReactNode;
  customer: Customer;
  work?: Work;
  onSuccess?: () => void;
};

export default function WorkForm({ children, customer, work, onSuccess }: WorkFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: work?.title ?? '',
      description: work?.description ?? '',
      amount: work?.amount ?? 0,
      paidAmount: 0,
      date: work ? work.date.toDate() : new Date(),
      status: work?.status ?? 'কাজ জমা দেয়া হয়েছে',
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user || !db || !firebase) return;
    setLoading(true);

    let newDueAmount = 0;
    let initialPaymentAmount = 0;
    let isNewWork = !work;

    db.runTransaction(async (transaction) => {
        const customerRef = db.collection('customers').doc(customer.id);
        const customerDoc = await transaction.get(customerRef);

        if (!customerDoc.exists) {
            throw "Customer does not exist!";
        }

        const currentData = customerDoc.data()!;
        
        const { paidAmount, ...workValues } = values;
        initialPaymentAmount = paidAmount ?? 0;

        const workData = {
            ...workValues,
            date: firebase.firestore.Timestamp.fromDate(values.date),
            userId: user.uid,
            customerId: customer.id,
        };

        if (work) {
            // Editing existing work
            const workRef = db.collection('customers').doc(customer.id).collection('works').doc(work.id);
            const newTotalBilled = currentData.totalBilled - work.amount + values.amount;
            
            transaction.set(workRef, workData);

            newDueAmount = newTotalBilled - currentData.totalPaid;
            transaction.update(customerRef, {
                totalBilled: newTotalBilled,
                dueAmount: newDueAmount,
            });

        } else {
            // Adding new work
            const workRef = db.collection('customers').doc(customer.id).collection('works').doc();
            
            const newTotalBilled = currentData.totalBilled + values.amount;
            let newTotalPaid = currentData.totalPaid;

            transaction.set(workRef, workData);

            if (initialPaymentAmount > 0) {
                const paymentRef = db.collection('customers').doc(customer.id).collection('payments').doc();
                newTotalPaid += initialPaymentAmount;
                transaction.set(paymentRef, {
                    amount: initialPaymentAmount,
                    date: firebase.firestore.Timestamp.fromDate(values.date),
                    note: `Initial payment for: ${values.title}`,
                    userId: user.uid,
                    customerId: customer.id,
                });
            }
            
            newDueAmount = newTotalBilled - newTotalPaid;
            transaction.update(customerRef, {
                totalBilled: newTotalBilled,
                totalPaid: newTotalPaid,
                dueAmount: newDueAmount,
            });
        }
    }).then(async () => {
        toast({ title: 'Success', description: `Work entry ${work ? 'updated' : 'added'} successfully.` });
        if (isNewWork) {
            const workMessage = `*📝 নতুন কাজের এন্ট্রি*\n\n*👤 গ্রাহক:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\n*📋 কাজের বিবরণ:*\n*কাজ:* ${values.title}\n*পরিমাণ:* ${formatCurrency(values.amount)}\n*স্ট্যাটাস:* ${values.status}\n\n*💵 নতুন বকেয়া:* ${formatCurrency(newDueAmount)}`;
            await sendTelegramMessage(workMessage);

            if (initialPaymentAmount > 0) {
                const paymentMessage = `*💸 প্রাথমিক পেমেন্ট*\n\n*👤 গ্রাহক:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n*💼 কাজের জন্য:* ${values.title}\n\n*💰 জমার পরিমাণ:* ${formatCurrency(initialPaymentAmount)}\n*💵 নতুন বকেয়া:* ${formatCurrency(newDueAmount)}`;
                await sendTelegramMessage(paymentMessage);
            }
        }
        form.reset({ title: '', description: '', amount: 0, paidAmount: 0, date: new Date(), status: 'কাজ জমা দেয়া হয়েছে' });
        onSuccess?.();
        setOpen(false);
    }).catch((error) => {
        const permissionError = new FirestorePermissionError({
            path: `customers/${customer.id}/works`,
            operation: 'write',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error('Error saving work: ', error);
        toast({ title: 'Error', description: 'Failed to save work entry.', variant: 'destructive' });
    }).finally(() => {
        setLoading(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
            form.reset({
                title: work?.title ?? '',
                description: work?.description ?? '',
                amount: work?.amount ?? 0,
                paidAmount: 0,
                date: work ? work.date.toDate() : new Date(),
                status: work?.status ?? 'কাজ জমা দেয়া হয়েছে',
            });
        }
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex flex-col">
        <DialogHeader className='flex-shrink-0'>
          <DialogTitle>{work ? 'Edit Work Entry' : 'Add New Work Entry'}</DialogTitle>
        </DialogHeader>
        <div className='flex-grow overflow-y-auto'>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 h-full flex flex-col">
            <ScrollArea className="pr-6 flex-grow">
              <div className="space-y-4 py-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Work Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Iron Gate Work" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description (Optional)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="e.g., 12 ft iron gate welding" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total Amount</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="e.g., 10000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {!work && (
                  <FormField
                    control={form.control}
                    name="paidAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Initial Payment (Optional)</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="e.g., 5000" {...field} value={field.value ?? 0} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Work Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {workStatuses.map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
              </div>
            </ScrollArea>
            <DialogFooter className="pt-4 flex-shrink-0">
              <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                {loading ? 'Saving...' : 'Save Work'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
