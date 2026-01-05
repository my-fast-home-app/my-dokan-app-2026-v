'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/compat/auth';
import { auth, db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Smartphone, KeyRound } from 'lucide-react';
import { useAuth } from './AuthProvider';
import DokanLogo from './DokanLogo';
import { sendTelegramMessage } from '@/services/telegram';
import { collection, getDocs, query, where } from 'firebase/compat/firestore';
import { formatCurrency } from '@/lib/utils';

export default function UserLogin() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  
  useEffect(() => {
    if (user) {
      router.push('/dashboard');
    }
  }, [user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !db) return;
    setLoading(true);

    const cleanedPhone = phone.replace(/\D/g, '');
    const formattedEmail = `+88${cleanedPhone}@customer.lekhajokha`;

    try {
      await signInWithEmailAndPassword(auth, formattedEmail, password);
      
      // Fetch customer details to include in the notification
      try {
        const q = query(collection(db, 'customers'), where('phone', '==', cleanedPhone));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          const customerData = querySnapshot.docs[0].data();
          const message = `*👤 গ্রাহক লগইন*\n\nএকজন গ্রাহক এইমাত্র সিস্টেমে লগইন করেছেন:\n\n*👤 নাম:* ${customerData.name}\n*📞 ফোন:* \`+88${customerData.phone}\`\n*💰 মোট পরিশোধিত:* ${formatCurrency(customerData.totalPaid)}\n*💵 মোট বকেয়া:* ${formatCurrency(customerData.dueAmount)}`;
          await sendTelegramMessage(message);
        } else {
            // Fallback if customer data not found
            const userPhone = `+88${cleanedPhone}`;
            await sendTelegramMessage(`*👤 গ্রাহক লগইন*\n\nএকজন গ্রাহক (\`${userPhone}\`) এইমাত্র লগইন করেছেন (গ্রাহকের বিস্তারিত তথ্য পাওয়া যায়নি)।`);
        }
      } catch (telemetryError) {
          console.error("Failed to send detailed Telegram message:", telemetryError);
          // Fallback message in case of error
          const userPhone = `+88${cleanedPhone}`;
          await sendTelegramMessage(`*👤 গ্রাহক লগইন*\n\nএকজন গ্রাহক (\`${userPhone}\`) এইমাত্র লগইন করেছেন।`);
      }
      
      toast({ title: 'সাফল্য!', description: 'আপনি সফলভাবে লগইন করেছেন।' });
      router.push('/dashboard');
    } catch (error: any) {
      console.error("Login failed:", error.code);
      let description = "লগইন ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।";
      switch (error.code) {
        case 'auth/user-not-found':
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
          description = 'আপনার ফোন নম্বর বা পাসওয়ার্ড ভুল।';
          break;
        case 'auth/invalid-email':
            description = 'ফোন নম্বরটি সঠিক নয়।';
            break;
        default:
          description = "একটি অপ্রত্যাশিত সমস্যা হয়েছে।";
          break;
      }
      toast({ title: 'ত্রুটি', description, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <DokanLogo />
          </div>
          <CardTitle className="text-2xl">গ্রাহক লগইন</CardTitle>
          <CardDescription>আপনার ফোন নম্বর এবং পাসওয়ার্ড দিন।</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="phone">ফোন নম্বর</Label>
               <div className="flex items-center gap-2">
                  <span className="border rounded-md p-2 bg-muted text-muted-foreground">+88</span>
                  <Input
                      id="phone"
                      type="tel"
                      placeholder="01..."
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      disabled={loading}
                  />
               </div>
            </div>
            <div>
              <Label htmlFor="password">পাসওয়ার্ড</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'প্রসেসিং...' : 'লগইন করুন'}
              <KeyRound className="ml-2 h-4 w-4" />
            </Button>
          </form>
           <p className="mt-6 text-center text-sm text-muted-foreground">
             আপনি কি অ্যাডমিন?{' '}
            <a href="/admin/login" className="font-semibold text-primary hover:underline">
              অ্যাডমিন লগইন
            </a>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
