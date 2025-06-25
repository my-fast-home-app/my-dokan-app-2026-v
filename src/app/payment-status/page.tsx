'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

export default function PaymentStatusPage() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const status = searchParams.get('status');
    const trxID = searchParams.get('trxID');
    const error = searchParams.get('error');

    useEffect(() => {
        if (!status) {
            router.replace('/dashboard');
        }
    }, [status, router]);

    const statusConfig = {
        success: {
            icon: <CheckCircle2 className="h-16 w-16 text-green-500" />,
            title: 'Payment Successful!',
            description: `Your payment has been processed successfully.`,
            details: trxID ? `Transaction ID: ${trxID}` : '',
        },
        failure: {
            icon: <XCircle className="h-16 w-16 text-destructive" />,
            title: 'Payment Failed',
            description: 'There was an issue with your payment.',
            details: error || 'Please try again or contact support.',
        },
        cancel: {
             icon: <AlertTriangle className="h-16 w-16 text-yellow-500" />,
            title: 'Payment Cancelled',
            description: 'Your payment process was cancelled.',
            details: 'You can try paying again from your dashboard.',
        }
    };
    
    const currentStatusKey = status === 'success' ? 'success' : status === 'failure' ? 'failure' : 'cancel';
    const config = statusConfig[currentStatusKey];

    if (!status) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background">
                <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <main className="flex items-center justify-center min-h-screen bg-background p-4">
            <Card className="w-full max-w-md text-center">
                <CardHeader>
                    <div className="mx-auto mb-4">{config.icon}</div>
                    <CardTitle className="text-2xl">{config.title}</CardTitle>
                    <CardDescription>{config.description}</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">{config.details}</p>
                </CardContent>
                <CardFooter>
                    <Button className="w-full" onClick={() => router.push('/dashboard')}>
                        Back to Dashboard
                    </Button>
                </CardFooter>
            </Card>
        </main>
    );
}
