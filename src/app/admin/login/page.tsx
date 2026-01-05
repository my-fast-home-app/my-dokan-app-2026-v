'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/compat/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import DokanLogo from '@/components/DokanLogo';
import { sendTelegramMessage } from '@/services/telegram';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('admin@gmail.com');
  const [password, setPassword] = useState('Bangla@123');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!auth) throw new Error("Firebase Auth is not initialized.");
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await sendTelegramMessage(`*🔐 অ্যাডমিন লগইন (ইমেইল)*\n\nএকজন অ্যাডমিন এইমাত্র সিস্টেমে লগইন করেছেন:\n*✉️ ইমেইল:* \`${user.email}\``);
      router.push('/admin');
    } catch (error: any) {
      let description = "An unexpected error occurred. Please try again.";
      
      switch (error.code) {
        case 'auth/user-not-found':
        case 'auth/invalid-credential':
          description = 'Invalid email or password. Please check your credentials.';
          break;
        case 'auth/wrong-password':
          description = 'Incorrect password. Please try again.';
          break;
        case 'auth/operation-not-allowed':
          description = 'Email/Password sign-in is not enabled. Please enable it in your Firebase console.';
          break;
        case 'auth/configuration-not-found':
          description = 'Authentication method not enabled. Please enable Email/Password sign-in in your Firebase Console.';
          break;
        default:
          description = error.message;
          break;
      }

      toast({
        title: 'Authentication Error',
        description: description,
        variant: 'destructive',
      });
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
          <CardTitle className="text-2xl">Admin Login</CardTitle>
          <CardDescription>Sign in to the Dokan admin dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                disabled={loading}
              />
            </div>
            <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={loading}>
              {loading ? 'Processing...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
