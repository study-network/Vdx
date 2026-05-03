"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Library,
  Layers,
  CheckSquare,
  Trophy,
  UserCheck,
  Smartphone,
  Settings,
  ListFilter,
  Bell,
  Rocket,
  Puzzle
} from 'lucide-react';

const navItems = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Manage Books', path: '/books', icon: Library },
  { name: 'Manage Apps', path: '/apps', icon: Layers },
  { name: 'Logic Modules', path: '/modules', icon: Puzzle },
  { name: 'Test Series', path: '/tests', icon: CheckSquare },
  { name: 'Top Achievers', path: '/achievers', icon: Trophy },
  { name: 'User Approvals', path: '/approvals', icon: UserCheck },
  { name: 'Quick Buttons', path: '/quick-buttons', icon: ListFilter },
  { name: 'Notifications', path: '/notifications', icon: Bell },
  { name: 'App Control', path: '/app-control', icon: Smartphone },
  { name: 'App Version', path: '/app-version', icon: Rocket },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r border-slate-200 h-screen fixed left-0 top-0 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-slate-100">
        <h1 className="text-2xl font-black text-[#000AC3] tracking-tight">VidyaX<span className="text-slate-800">.</span></h1>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-colors ${isActive
                ? 'bg-[#000AC3]/10 text-[#000AC3]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-[#000AC3]' : 'text-slate-400'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-50 rounded-lg p-4">
          <p className="text-xs font-semibold text-slate-500 mb-1">System Status</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-sm font-medium text-slate-700">All Systems Operational</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
