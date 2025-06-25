'use client';
import AppLayout from '@/components/AppLayout';

export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppLayout>{children}</AppLayout>;
}
