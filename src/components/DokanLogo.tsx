import { cn } from '@/lib/utils';
import React from 'react';

const DokanLogo = ({ className, textClassName }: { className?: string; textClassName?: string }) => {
    return (
        <div className={cn("flex items-center gap-2", className)}>
            <svg
                viewBox="0 0 64 36"
                className="h-8 w-auto"
                xmlns="http://www.w3.org/2000/svg"
            >
                {/* Motion lines */}
                <rect x="0" y="15" width="20" height="2" rx="1" className="fill-primary" />
                <rect x="5" y="20" width="15" height="2" rx="1" className="fill-primary" />
                {/* House */}
                <path d="M56 12 L56 26 L28 26 L28 17 L42 6 Z" className="fill-primary" />
                {/* Window */}
                <rect x="38" y="16" width="8" height="6" fill="hsl(var(--primary-foreground))" />
                <line x1="42" y1="16" x2="42" y2="22" className="stroke-primary" strokeWidth="1" />
                <line x1="38" y1="19" x2="46" y2="19" className="stroke-primary" strokeWidth="1" />
                {/* Platform */}
                <rect x="25" y="28" width="35" height="3" className="fill-foreground" />
                {/* Wheels */}
                <circle cx="30" cy="33" r="3" className="fill-foreground" />
                <circle cx="38" cy="33" r="3" className="fill-foreground" />
                <circle cx="48" cy="33" r="3" className="fill-foreground" />
                <circle cx="56" cy="33" r="3" className="fill-foreground" />
            </svg>
            <span className={cn("text-3xl font-bold font-headline", textClassName)}>
                Dokan
            </span>
        </div>
    )
};

export default DokanLogo;
