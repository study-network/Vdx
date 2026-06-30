"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  Layers,
  CheckSquare,
  Trophy,
  UserCheck,
  Settings,
  ListFilter,
  Bell,
  Rocket,
  Puzzle,
  BarChart3,
  Activity,
  Plug2,
  Database,
  FolderOpen,
  Bug,
  Megaphone,
  Users,
} from "lucide-react";

const navSections = [
  {
    label: "Overview",
    items: [
      { name: "Command Center", path: "/", icon: LayoutDashboard },
      { name: "Analytics", path: "/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Content",
    items: [
      { name: "Promotions", path: "/promotions", icon: Megaphone },
      { name: "Manage Apps", path: "/apps", icon: Layers },
      { name: "Logic Modules", path: "/modules", icon: Puzzle },
      { name: "Manage Books", path: "/books", icon: Library },
      { name: "Categories", path: "/categories", icon: ListFilter },
      { name: "Test Series", path: "/tests", icon: CheckSquare },
    ],
  },
  {
    label: "Users",
    items: [
      { name: "Top Achievers", path: "/achievers", icon: Trophy },
      { name: "User Approvals", path: "/approvals", icon: UserCheck },
      { name: "Study Groups", path: "/groups", icon: Users },
      { name: "Notifications", path: "/notifications", icon: Bell },
    ],
  },
  {
    label: "System",
    items: [
      { name: "API Health", path: "/api-health", icon: Activity },
      { name: "API Connector", path: "/api-connector", icon: Plug2 },
      { name: "API Gallery", path: "/api-gallery", icon: FolderOpen },
      { name: "Crash Reports", path: "/crash-reports", icon: Bug },
      { name: "App Manager", path: "/app-version", icon: Rocket },
      { name: "Quick Buttons", path: "/quick-buttons", icon: ListFilter },
      { name: "Cache Manager", path: "/cache", icon: Database },
      { name: "Settings", path: "/settings", icon: Settings },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r border-slate-200 h-screen fixed left-0 top-0 flex flex-col z-20">
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b border-slate-100">
        <Image
          src="https://res.cloudinary.com/dpt91jg72/image/upload/q_auto/f_auto/v1780755718/V_u7jh9x.png"
          alt="VidyaX Logo"
          width={120}
          height={40}
          className="h-8 w-auto object-contain select-none"
          priority
          unoptimized
        />
        <span className="ml-auto text-[9px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
          ADMIN
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto scrollbar-thin">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.path;
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    href={item.path}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:ring-offset-1 ${
                      isActive
                        ? "bg-[#000AC3] text-white shadow-md shadow-[#000AC3]/20"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`w-4.5 h-4.5 ${isActive ? "text-white" : "text-slate-400"}`}
                    />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Status */}
      <div className="p-3 border-t border-slate-100">
        <div className="bg-slate-50 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-xs font-semibold text-slate-600">
              System Online
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            v1.0.1 · Powered by VidyaX
          </p>
        </div>
      </div>
    </aside>
  );
}
