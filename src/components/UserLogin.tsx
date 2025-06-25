'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Smartphone, KeyRound } from 'lucide-react';
import { useAuth } from './AuthProvider';
import DokanLogo from './DokanLogo';

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
    confirmationResult?: ConfirmationResult;
  }
}

export default function UserLogin() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [showOtpInput, setShowOtpInput] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  
  useEffect(() => {
    if (user) {
      router.push('/dashboard');
    }
  }, [user, router]);

  const setupRecaptcha = () => {
    if (!auth) return;
    if (window.recaptchaVerifier) window.recaptchaVerifier.clear();
    
    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      'size': 'invisible',
      'callback': (response: any) => {
        // reCAPTCHA solved, allow signInWithPhoneNumber.
      }
    });
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setLoading(true);
    setupRecaptcha();
    
    // Format phone number to E.164 standard
    const formattedPhone = `+88${phone.replace(/\D/g, '')}`;

    try {
      const appVerifier = window.recaptchaVerifier!;
      const confirmationResult = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      window.confirmationResult = confirmationResult;
      setShowOtpInput(true);
      toast({ title: 'OTP Sent', description: 'Please check your phone for the OTP.' });
    } catch (error: any) {
      console.error(error);
      let title = "Error"
      let description = "Failed to send OTP. Please try again.";
      if (error.code === 'auth/invalid-phone-number') {
        description = "Invalid phone number provided. Please enter a valid number.";
      } else if (error.code === 'auth/too-many-requests') {
        description = "Too many requests. Please try again later.";
      } else if (error.code === 'auth/billing-not-enabled') {
        title = "Configuration Error"
        description = "Phone Authentication requires upgrading your Firebase project to the Blaze plan. Please enable billing in your Firebase Console.";
      }
      toast({ title: title, description, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (window.confirmationResult) {
        await window.confirmationResult.confirm(otp);
        toast({ title: 'Success!', description: 'You have been logged in successfully.' });
        router.push('/dashboard');
      }
    } catch (error: any) {
      console.error(error);
       let description = "Failed to verify OTP. Please try again.";
       if (error.code === 'auth/invalid-verification-code') {
           description = "Invalid OTP. Please check the code and try again.";
       }
      toast({ title: 'Error', description, variant: 'destructive' });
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
          <CardTitle className="text-2xl">Customer Login</CardTitle>
          <CardDescription>Enter your phone number to receive an OTP.</CardDescription>
        </CardHeader>
        <CardContent>
          {!showOtpInput ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <Label htmlFor="phone">Phone Number</Label>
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
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Send OTP'}
                <Smartphone className="ml-2 h-4 w-4" />
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <Label htmlFor="otp">Enter OTP</Label>
                <Input
                  id="otp"
                  type="text"
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify OTP'}
                <KeyRound className="ml-2 h-4 w-4" />
              </Button>
               <Button variant="link" onClick={() => setShowOtpInput(false)}>Back to phone number</Button>
            </form>
          )}
           <p className="mt-6 text-center text-sm text-muted-foreground">
             Are you an admin?{' '}
            <a href="/admin/login" className="font-semibold text-primary hover:underline">
              Admin Login
            </a>
          </p>
        </CardContent>
      </Card>
      <div id="recaptcha-container"></div>
    </main>
  );
}
