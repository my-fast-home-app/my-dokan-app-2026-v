'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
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
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!auth) throw new Error("Firebase Auth is not initialized.");
      if (isLogin) {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await sendTelegramMessage(`*🔐 অ্যাডমিন লগইন (ইমেইল)*\n\nএকজন অ্যাডমিন এইমাত্র সিস্টেমে লগইন করেছেন:\n*✉️ ইমেইল:* \`${user.email}\``);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
      router.push('/admin');
    } catch (error: any) {
      let description = "An unexpected error occurred. Please try again.";
      
      switch (error.code) {
        case 'auth/user-not-found':
        case 'auth/invalid-credential':
          description = 'Invalid email or password. Please check your credentials or sign up.';
          break;
        case 'auth/wrong-password':
          description = 'Incorrect password. Please try again.';
          break;
        case 'auth/email-already-in-use':
          description = 'An account with this email already exists. Please sign in.';
          break;
        case 'auth/operation-not-allowed':
          description = 'Email/Password sign-in is not enabled. Please enable it in your Firebase console.';
          break;
        case 'auth/weak-password':
          description = 'The password is too weak. Please use a stronger password.';
          break;
        case 'auth/configuration-not-found':
          description = 'Authentication method not enabled. Please enable Email/Password and Google sign-in in your Firebase Console.';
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

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      if (!auth) throw new Error("Firebase Auth is not initialized.");
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      await sendTelegramMessage(`*🔐 অ্যাডমিন লগইন (গুগল)*\n\nএকজন অ্যাডমিন গুগলের মাধ্যমে সিস্টেমে লগইন করেছেন:\n*👤 নাম:* ${user.displayName}\n*✉️ ইমেইল:* \`${user.email}\``);
      router.push('/admin');
    } catch (error: any) {
       let description = "An unexpected error occurred. Please try again.";
       
       switch (error.code) {
          case 'auth/operation-not-allowed':
            description = 'Google Sign-In is not enabled. Please enable it in your Firebase console.';
            break;
          case 'auth/popup-closed-by-user':
            setLoading(false);
            return; 
          case 'auth/configuration-not-found':
            description = 'Authentication method not enabled. Please enable Email/Password and Google sign-in in your Firebase Console.';
            break;
          default:
            description = error.message;
            break;
       }
      
       toast({
        title: 'Google Sign-In Error',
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
          <CardTitle className="text-2xl">Admin {isLogin ? 'Login' : 'Sign Up'}</CardTitle>
          <CardDescription>{isLogin ? 'Sign in to the Dokan admin dashboard.' : 'Sign up to get started.'}</CardDescription>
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
              {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Sign Up'}
            </Button>
          </form>
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>
          <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={loading}>
            <svg className="mr-2 h-4 w-4" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512"><path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 126 23.4 172.9 61.9l-76.2 64.5C308 95.6 282.2 80 248 80c-82.6 0-150.2 65.5-150.2 176s67.6 176 150.2 176c98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 26.9 3.9 41.4z"></path></svg>
            Google
          </Button>
          <p className="mt-4 text-center text-sm">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
            <button onClick={() => setIsLogin(!isLogin)} className="font-semibold text-primary hover:underline ml-1">
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
