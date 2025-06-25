'use client';
import AppLayout from '@/components/AppLayout';
import { usePathname } from 'next/navigation';

export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  return <AppLayout>{children}</AppLayout>;
}
