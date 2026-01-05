'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, setDoc, Timestamp } from 'firebase/compat/firestore';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Switch } from './ui/switch';
import { Calendar } from './ui/calendar';
import { useToast } from '@/hooks/use-toast';
import type { BloodDonor } from '@/lib/types';
import { Loader2, CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { ScrollArea } from './ui/scroll-area';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits.'),
  address: z.string().min(3, 'Address is required.'),
  bloodGroup: z.string().min(1, 'Blood group is required.'),
  lastDonationDate: z.date(),
  isAvailable: z.boolean().default(true),
  totalDonations: z.coerce.number().min(0, 'Total donations cannot be negative.').default(0),
});

type BloodDonorFormProps = {
  children: React.ReactNode;
  donor?: BloodDonor;
  onSuccess?: () => void;
};

export default function BloodDonorForm({ children, donor, onSuccess }: BloodDonorFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: donor?.name ?? '',
      phone: donor?.phone ?? '',
      address: donor?.address ?? '',
      bloodGroup: donor?.bloodGroup ?? '',
      lastDonationDate: donor ? donor.lastDonationDate.toDate() : new Date(),
      isAvailable: donor?.isAvailable ?? true,
      totalDonations: donor?.totalDonations ?? 0,
    },
  });
  
  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) {
      toast({ title: 'Error', description: 'You must be logged in as an admin.', variant: 'destructive' });
      return;
    }
    setLoading(true);

    try {
      const donorData = {
        ...values,
        userId: user.uid,
        lastDonationDate: Timestamp.fromDate(values.lastDonationDate),
      };

      if (donor) {
        // Edit existing donor
        const donorRef = doc(db, 'blood_donors', donor.id);
        setDoc(donorRef, donorData, { merge: true }).catch(async (serverError) => {
          const permissionError = new FirestorePermissionError({
            path: donorRef.path,
            operation: 'update',
            requestResourceData: donorData,
          });
          errorEmitter.emit('permission-error', permissionError);
        });
        toast({ title: 'Success', description: 'Donor updated successfully.' });
      } else {
        // Add new donor
        const collectionRef = collection(db, 'blood_donors');
        addDoc(collectionRef, donorData).catch(async (serverError) => {
            const permissionError = new FirestorePermissionError({
                path: collectionRef.path,
                operation: 'create',
                requestResourceData: donorData,
            });
            errorEmitter.emit('permission-error', permissionError);
        });
        toast({ title: 'Success', description: 'Donor added successfully.' });
      }
      form.reset();
      onSuccess?.();
      setOpen(false);
    } catch (error: any) {
      // This will catch client-side errors, not the Firestore permission errors
      console.error('Error saving donor: ', error);
      toast({ title: 'Error', description: 'Failed to save donor.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex flex-col">
        <DialogHeader className='flex-shrink-0'>
          <DialogTitle>{donor ? 'Edit Donor' : 'Add New Donor'}</DialogTitle>
          <DialogDescription>
            {donor ? 'Update the details for this donor.' : 'Fill in the details for the new donor.'}
          </DialogDescription>
        </DialogHeader>
        <div className='flex-grow overflow-y-auto'>
            <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 h-full flex flex-col">
                <ScrollArea className="pr-6 flex-grow">
                <div className="space-y-4 py-4">
                    <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                            <Input placeholder="e.g. John Doe" {...field} disabled={loading} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="bloodGroup"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Blood Group</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loading}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a blood group" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            {bloodGroups.map(group => (
                                    <SelectItem key={group} value={group}>{group}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl>
                            <Input placeholder="e.g. 017..." {...field} disabled={loading} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                            <Input placeholder="e.g. Dhaka, Bangladesh" {...field} disabled={loading} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="totalDonations"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Total Donations</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="e.g., 5" {...field} disabled={loading} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="lastDonationDate"
                    render={({ field }) => (
                        <FormItem className="flex flex-col">
                        <FormLabel>Last Donation Date</FormLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                            <FormControl>
                                <Button
                                variant={"outline"}
                                className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                disabled={loading}
                                >
                                {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                            </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                            </PopoverContent>
                        </Popover>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                        control={form.control}
                        name="isAvailable"
                        render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                            <div className="space-y-0.5">
                                <FormLabel>Available to Donate</FormLabel>
                            </div>
                            <FormControl>
                                <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={loading}
                                />
                            </FormControl>
                            </FormItem>
                        )}
                    />
                </div>
                </ScrollArea>
                <DialogFooter className="pt-4 flex-shrink-0">
                <Button type="submit" disabled={loading} className="w-full">
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {loading ? 'Saving...' : 'Save Donor'}
                </Button>
                </DialogFooter>
            </form>
            </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
