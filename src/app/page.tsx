import { Users, Library, CheckSquare, TrendingUp, AppWindow, Bell } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import Link from 'next/link';

export const revalidate = 0; // Disable static caching so it always fetches fresh data

async function getDashboardStats() {
  try {
    const [usersRes, booksRes, testsRes, appsRes, notifRes] = await Promise.all([
      supabaseAdmin.from('users').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('books').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('tests').select('*', { count: 'exact', head: true }).eq('status', 'Active'),
      supabaseAdmin.from('apps').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('notifications').select('*').order('createdAt', { ascending: false }).limit(5),
    ]);

    return {
      usersCount: usersRes.count || 0,
      booksCount: booksRes.count || 0,
      activeTestsCount: testsRes.count || 0,
      appsCount: appsRes.count || 0,
      recentNotifications: notifRes.data || [],
    };
  } catch (e: any) {
    console.error('Error fetching dashboard stats', e.message);
    return { usersCount: 0, booksCount: 0, activeTestsCount: 0, appsCount: 0, recentNotifications: [] };
  }
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const d = new Date(dateStr);
  const diffMs = now.getTime() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default async function Home() {
  const stats = await getDashboardStats();

  return (
    <div className="w-full mx-auto space-y-8">
      {/* Welcome Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard Overview</h1>
        <p className="text-slate-500 mt-1">Good morning, Admin. Here is what&apos;s happening today.</p>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Students */}
        <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm flex items-start gap-4 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 rounded-full bg-[#000AC3]/10 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-[#000AC3]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Total Students</p>
            <h3 className="text-3xl font-black text-slate-900 mt-1">{stats.usersCount.toLocaleString()}</h3>
            <p className="text-xs font-medium text-green-600 mt-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Live Users
            </p>
          </div>
        </div>

        {/* Total Books */}
        <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm flex items-start gap-4 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 rounded-full bg-[#000AC3]/10 flex items-center justify-center shrink-0">
            <Library className="w-6 h-6 text-[#000AC3]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Total Books</p>
            <h3 className="text-3xl font-black text-slate-900 mt-1">{stats.booksCount.toLocaleString()}</h3>
            <p className="text-xs font-medium text-green-600 mt-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Books Available
            </p>
          </div>
        </div>

        {/* Active Tests */}
        <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm flex items-start gap-4 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 rounded-full bg-[#000AC3]/10 flex items-center justify-center shrink-0">
            <CheckSquare className="w-6 h-6 text-[#000AC3]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Active Tests</p>
            <h3 className="text-3xl font-black text-slate-900 mt-1">{stats.activeTestsCount.toLocaleString()}</h3>
            <p className="text-xs font-medium text-slate-500 mt-2">Currently running mock tests</p>
          </div>
        </div>

        {/* Published Apps */}
        <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm flex items-start gap-4 hover:shadow-md transition-shadow">
          <div className="w-12 h-12 rounded-full bg-[#000AC3]/10 flex items-center justify-center shrink-0">
            <AppWindow className="w-6 h-6 text-[#000AC3]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Published Apps</p>
            <h3 className="text-3xl font-black text-slate-900 mt-1">{stats.appsCount.toLocaleString()}</h3>
            <p className="text-xs font-medium text-green-600 mt-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> On VidyaX Platform
            </p>
          </div>
        </div>
      </div>

      {/* Recent Activity — from Notifications */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#000AC3]" /> Recent Activity
          </h2>
          <Link href="/notifications" className="text-sm font-semibold text-[#000AC3] hover:underline">View All</Link>
        </div>

        <div className="divide-y divide-slate-100">
          {stats.recentNotifications.length === 0 ? (
            <div className="px-6 py-12 text-center text-slate-400">
              <Bell className="w-10 h-10 mx-auto mb-3 text-slate-200" />
              <p className="font-semibold">No recent activity</p>
              <p className="text-sm mt-1">Notifications you send will appear here.</p>
            </div>
          ) : (
            stats.recentNotifications.map((n: any, i: number) => {
              const typeColors: Record<string, string> = {
                info: 'bg-blue-100 text-blue-700',
                update: 'bg-green-100 text-green-700',
                alert: 'bg-red-100 text-red-700',
                promo: 'bg-purple-100 text-purple-700',
              };
              return (
                <div key={n.id || i} className="px-6 py-4 flex items-start gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className={`px-2.5 py-1 rounded-md text-xs font-bold mt-0.5 shrink-0 ${typeColors[n.type] || 'bg-slate-100 text-slate-600'}`}>
                    {(n.type || 'info').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900 text-sm">{n.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">{n.message}</p>
                  </div>
                  <div className="text-xs text-slate-400 shrink-0 mt-0.5 font-medium">
                    {n.createdAt ? timeAgo(n.createdAt) : '—'}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Manage Books', href: '/books', icon: Library },
          { label: 'Test Series', href: '/tests', icon: CheckSquare },
          { label: 'Manage Apps', href: '/apps', icon: AppWindow },
          { label: 'Notifications', href: '/notifications', icon: Bell },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 hover:shadow-md hover:border-[#000AC3]/30 transition-all group">
            <item.icon className="w-6 h-6 text-[#000AC3] mb-3 group-hover:scale-110 transition-transform" />
            <p className="font-bold text-slate-800 text-sm">{item.label}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
