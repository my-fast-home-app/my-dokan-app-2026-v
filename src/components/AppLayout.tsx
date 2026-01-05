'use client';

import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, UserPlus, Users, BellRing, Briefcase, Banknote, LineChart, Droplet, Wallet } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { signOut } from 'firebase/compat/auth';
import { auth } from '@/lib/firebase';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import DokanLogo from './DokanLogo';
import CustomerForm from './CustomerForm';
import { sendTelegramMessage } from '@/services/telegram';
import { ThemeToggle } from './ThemeToggle';


export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();

  const handleSignOut = async () => {
    if (auth && user) {
      const message = `*👋 অ্যাডমিন লগআউট*\n\nএকজন অ্যাডমিন এইমাত্র সিস্টেম থেকে লগআউট করেছেন:\n*✉️ ইমেইল:* \`${user.email}\``;
      await sendTelegramMessage(message);
      await signOut(auth);
    } else if (auth) {
      await signOut(auth);
    }
    router.push('/admin/login');
  };

  const getInitials = (email: string | null | undefined) => {
    return email ? email.substring(0, 2).toUpperCase() : '..';
  }

  const menuItems = [
    { name: 'ড্যাশবোর্ড', icon: LayoutDashboard, path: '/admin', exact: true },
    { name: 'নোটিফিকেশন পাঠান', icon: BellRing, path: '/admin/notifications' },
    { name: 'সকল গ্রাহক', icon: Users, path: '/admin/customers' },
    { name: 'কাজের তালিকা', icon: Briefcase, path: '/admin/works' },
    { name: 'পেমেন্টের তালিকা', icon: Banknote, path: '/admin/payments' },
    { name: 'মাসিক রিপোর্ট', icon: LineChart, path: '/admin/monthly-report' },
    { name: 'ব্যক্তিগত হিসাব', icon: Wallet, path: '/admin/personal-accounts' },
    { name: 'রক্তদাতার তালিকা', icon: Droplet, path: '/admin/blood-donors' },
  ];

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
            <div className="p-2">
                <DokanLogo textClassName="text-sidebar-foreground" />
            </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
             {menuItems.map((item) => (
                <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                        onClick={() => router.push(item.path)}
                        isActive={item.exact ? pathname === item.path : pathname.startsWith(item.path)}
                        tooltip={item.name}
                    >
                        <item.icon />
                        <span>{item.name}</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            ))}
            <SidebarMenuItem>
              <CustomerForm>
                <SidebarMenuButton tooltip="নতুন গ্রাহক যোগ">
                  <UserPlus />
                  <span>নতুন গ্রাহক যোগ</span>
                </SidebarMenuButton>
              </CustomerForm>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
            {user && (
                <div className="flex items-center gap-2 p-2 rounded-md m-2 hover:bg-sidebar-border">
                    <Avatar className="h-10 w-10">
                        <AvatarImage src="https://cdn-icons-png.freepik.com/512/2419/2419329.png" alt="Admin" />
                        <AvatarFallback>{getInitials(user.email)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 overflow-hidden">
                        <p className="text-sm font-medium leading-none truncate text-sidebar-foreground">{user.displayName ?? 'Admin'}</p>
                        <p className="text-xs leading-none text-muted-foreground truncate">
                            {user.email}
                        </p>
                    </div>
                    <ThemeToggle />
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                           <Button variant="ghost" size="icon" onClick={handleSignOut} className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                              <LogOut className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top" align="center">
                          <p>Log Out</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                </div>
            )}
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex items-center justify-between p-4 border-b bg-background sticky top-0 z-10 md:hidden">
          <DokanLogo textClassName="text-2xl" />
          <SidebarTrigger />
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
            {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
