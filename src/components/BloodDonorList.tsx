'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where, deleteDoc, doc } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import type { BloodDonor } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Search, Droplet, Phone, MapPin, Calendar, PlusCircle, Edit, Trash2, Loader2, Repeat, Copy } from 'lucide-react';
import { Skeleton } from './ui/skeleton';
import { Button } from './ui/button';
import { format } from 'date-fns';
import BloodDonorForm from './BloodDonorForm';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useToast } from '@/hooks/use-toast';
import { sendTelegramMessage } from '@/services/telegram';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

export default function BloodDonorList({ isReadOnly = false, adminId }: { isReadOnly?: boolean; adminId?: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [donors, setDonors] = useState<BloodDonor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('all');
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  
  const ownerId = adminId || user?.uid;

  useEffect(() => {
    if (!ownerId) {
        setLoading(false);
        return;
    }
    setLoading(true);
    
    const q = query(collection(db, 'blood_donors'), where('userId', '==', ownerId));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const allDonors: BloodDonor[] = [];
      querySnapshot.forEach((doc) => {
        allDonors.push({ id: doc.id, ...doc.data() } as BloodDonor);
      });

      // Sort the filtered donors.
      allDonors.sort((a, b) => a.name.localeCompare(b.name));
      
      setDonors(allDonors);
      setLoading(false);
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: `blood_donors`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error("Error fetching blood donors snapshot:", error);
        toast({ title: "Error", description: "Could not fetch blood donor data.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [ownerId, toast]);

  const filteredDonors = useMemo(() => {
    return donors.filter(donor => {
      const matchesSearchTerm =
        donor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        donor.phone.includes(searchTerm);
      const matchesBloodGroup =
        bloodGroupFilter === 'all' || donor.bloodGroup === bloodGroupFilter;
      return matchesSearchTerm && matchesBloodGroup;
    });
  }, [donors, searchTerm, bloodGroupFilter]);
  
  const handleDeleteDonor = async (donorId: string) => {
    setIsDeleting(donorId);
    const donorRef = doc(db, "blood_donors", donorId);
    deleteDoc(donorRef)
    .then(() => {
      toast({ title: "Success", description: "Donor deleted successfully." });
    })
    .catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: donorRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    })
    .finally(() => {
        setIsDeleting(null);
    });
  }

  const handleCopyAndNotify = async (donor: BloodDonor) => {
    navigator.clipboard.writeText(donor.phone);

    const message = `🩸 *রক্তদাতার তথ্য*\n\n*👤 নাম:* ${donor.name}\n*💉 রক্তের গ্রুপ:* ${donor.bloodGroup}\n*📞 ফোন:* \`${donor.phone}\`\n*🏠 ঠিকানা:* ${donor.address}\n*🗓️ শেষ রক্তদান:* ${format(donor.lastDonationDate.toDate(), 'PP')}`;
    
    try {
      await sendTelegramMessage(message);
      toast({
        title: "তথ্য পাঠানো হয়েছে",
        description: "নম্বর কপি করা হয়েছে এবং টেলিগ্রাম বটে তথ্য পাঠানো হয়েছে।",
      });
    } catch (error) {
        console.error("Failed to send donor info to Telegram:", error);
        toast({
            title: "ত্রুটি",
            description: "টেলিগ্রামে তথ্য পাঠাতে ব্যর্থ হয়েছে।",
            variant: "destructive",
        });
    }
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <CardTitle className="text-xl">রক্তদাতার তালিকা</CardTitle>
          <div className="flex w-full md:w-auto gap-2 flex-wrap">
            <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/>
              <Input
                placeholder="নাম বা ফোন দিয়ে খুঁজুন"
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select onValueChange={setBloodGroupFilter} defaultValue="all">
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="রক্তের গ্রুপ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সকল গ্রুপ</SelectItem>
                {bloodGroups.map(group => (
                    <SelectItem key={group} value={group}>{group}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!isReadOnly && (
              <BloodDonorForm>
                  <Button className="w-full sm:w-auto flex-grow sm:flex-grow-0"><PlusCircle className="mr-2 h-4 w-4"/> নতুন রক্তদাতা যোগ</Button>
              </BloodDonorForm>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading && Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-full" />
            </Card>
          ))}
          {!loading && filteredDonors.map(donor => (
            <Card 
              key={donor.id} 
              className="p-4 flex flex-col justify-between hover:shadow-xl hover:border-primary transition-all"
            >
              <div>
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-lg font-headline">{donor.name}</h3>
                   <div className={`text-xs font-bold p-1 rounded-full px-2 ${donor.isAvailable ? 'text-green-800 bg-green-200' : 'text-red-800 bg-red-200'}`}>
                    {donor.isAvailable ? 'Available' : 'Unavailable'}
                  </div>
                </div>
                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    <p className="flex items-center gap-2 font-semibold text-destructive"><Droplet className="h-4 w-4" /> {donor.bloodGroup}</p>
                     <div className="flex items-center justify-between gap-1">
                        <p className="flex items-center gap-2 truncate">
                            <Phone className="h-4 w-4 flex-shrink-0" />
                            <span className="truncate">{donor.phone}</span>
                        </p>
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 flex-shrink-0" 
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCopyAndNotify(donor);
                            }}
                            title="Copy phone and send details to bot"
                        >
                            <Copy className="h-4 w-4" />
                        </Button>
                    </div>
                    <p className="flex items-center gap-2"><MapPin className="h-4 w-4" /> {donor.address}</p>
                    <p className="flex items-center gap-2"><Calendar className="h-4 w-4" /> শেষ রক্তদান: {format(donor.lastDonationDate.toDate(), 'PP')}</p>
                    <p className="flex items-center gap-2"><Repeat className="h-4 w-4" /> মোট রক্তদান: {donor.totalDonations ?? 0}</p>
                </div>
              </div>
              {!isReadOnly && (
                <div className="mt-4 border-t pt-3 flex gap-2">
                  <BloodDonorForm donor={donor}>
                      <Button variant="outline" className="w-full"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
                  </BloodDonorForm>
                  <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" className="w-full"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>আপনি কি নিশ্চিত?</AlertDialogTitle>
                          <AlertDialogDescription>
                            এই রক্তদাতার তথ্য মুছে ফেলা হবে। এই কাজটি আর ফেরানো যাবে না।
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>বাতিল করুন</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDeleteDonor(donor.id)} disabled={isDeleting === donor.id}>
                              {isDeleting === donor.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              ডিলিট করুন
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                </div>
              )}
            </Card>
          ))}
          {!loading && filteredDonors.length === 0 && (
            <div className="col-span-full text-center py-10">
              <p className="text-muted-foreground">কোনো রক্তদাতা পাওয়া যায়নি।</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
