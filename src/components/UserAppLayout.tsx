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
import { LayoutDashboard, LogOut, Briefcase, IndianRupee, BellRing, Droplet, KeyRound } from 'lucide-react';
import { Button } from './ui/button';
import { Avatar, AvatarFallback } from './ui/avatar';
import { ThemeToggle } from './ThemeToggle';
import { type Customer } from '@/lib/types';
import type { User } from 'firebase/auth';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";


type UserAppLayoutProps = {
  children: React.ReactNode;
  user: User | null;
  customer: Customer | null;
  onSignOut: () => void;
  onPasswordChangeClick: () => void;
  onViewChange: (view: string) => void;
  activeView: string;
};

export default function UserAppLayout({
  children,
  user,
  customer,
  onSignOut,
  onPasswordChangeClick,
  onViewChange,
  activeView,
}: UserAppLayoutProps) {
  const getInitials = (name: string | null | undefined) => {
    return name ? name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : '..';
  }

  const menuItems = [
    { name: 'সংক্ষিপ্ত বিবরণ', icon: LayoutDashboard, view: 'overview' },
    { name: 'কাজের ইতিহাস', icon: Briefcase, view: 'work' },
    { name: 'পেমেন্টের ইতিহাস', icon: IndianRupee, view: 'payments' },
    { name: 'নোটিফিকেশন', icon: BellRing, view: 'notifications' },
    { name: 'রক্তদাতার তালিকা', icon: Droplet, view: 'bloodDonors' },
  ];

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="p-4 text-2xl font-bold text-sidebar-foreground">
            আমার ড্যাশবোর্ড
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
             {menuItems.map((item) => (
                <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                        onClick={() => onViewChange(item.view)}
                        isActive={activeView === item.view}
                        tooltip={item.name}
                    >
                        <item.icon />
                        <span>{item.name}</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            ))}
             <SidebarMenuItem>
                <SidebarMenuButton onClick={onPasswordChangeClick} tooltip="পাসওয়ার্ড পরিবর্তন">
                  <KeyRound />
                  <span>পাসওয়ার্ড পরিবর্তন</span>
                </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
            {customer && (
                <div className="flex items-center gap-2 p-2 rounded-md m-2 hover:bg-sidebar-border">
                    <Avatar className="h-10 w-10">
                        <AvatarFallback>{getInitials(customer.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 overflow-hidden">
                        <p className="text-sm font-medium leading-none truncate text-sidebar-foreground">{customer.name}</p>
                        <p className="text-xs leading-none text-muted-foreground truncate">
                            {customer.phone}
                        </p>
                    </div>
                    <ThemeToggle />
                     <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                           <Button variant="ghost" size="icon" onClick={onSignOut} className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                              <LogOut className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top" align="center">
                          <p>সাইন আউট</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                </div>
            )}
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex items-center justify-between p-4 border-b bg-background sticky top-0 z-10 md:hidden">
          <h1 className="text-2xl font-bold">ড্যাশবোর্ড</h1>
          <SidebarTrigger />
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
            {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
