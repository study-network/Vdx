'use client';

import { useState } from 'react';
import { Bell, Search, LogOut, Loader2 } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export default function Header() {
    const [loggingOut, setLoggingOut] = useState(false);

    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            const supabase = createClient(supabaseUrl, supabaseAnonKey);
            await supabase.auth.signOut();
            // Clear auth cookies
            document.cookie = 'sb-auth-token=; path=/; max-age=0';
            window.location.href = '/login';
        } catch {
            window.location.href = '/login';
        }
    };

    return (
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-10">
            <div className="flex-1 max-w-xl">
                <div className="relative">
                    <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                        type="text"
                        aria-label="Search across the admin panel"
                        placeholder="Search across the admin panel..."
                        className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all"
                    />
                </div>
            </div>

            <div className="flex items-center gap-4">
                <button
                    aria-label="View notifications"
                    className="relative p-2 text-slate-500 hover:text-slate-800 transition-colors rounded-full hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000AC3]/50 focus-visible:ring-offset-2"
                >
                    <Bell aria-hidden="true" className="w-5 h-5" />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                </button>

                <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                    <div className="text-right hidden md:block">
                        <p className="text-sm font-bold text-slate-800">Admin</p>
                        <p className="text-xs font-medium text-slate-500">Super Admin</p>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-[#000AC3] text-white flex items-center justify-center font-bold text-sm shadow-md">
                        A
                    </div>
                    <button
                        onClick={handleLogout}
                        disabled={loggingOut}
                        aria-disabled={loggingOut}
                        aria-label="Logout"
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 focus-visible:ring-offset-2"
                        title="Logout"
                    >
                        {loggingOut ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" /> : <LogOut aria-hidden="true" className="w-4 h-4" />}
                    </button>
                </div>
            </div>
        </header>
    );
}
