import { Users, Library, CheckSquare, TrendingUp, AppWindow, Bell, Activity, Wifi, WifiOff, Shield, Clock, Zap, BarChart3, ArrowUpRight, ArrowDownRight, RefreshCw, Bug, Smartphone, AlertTriangle } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import Link from 'next/link';
import { VersionChart } from './VersionChart';
import { HealthStatus } from './HealthStatus';

export const revalidate = 0;

// ─── Data Fetchers ────────────────────────────────────────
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
    } catch {
        return { usersCount: 0, booksCount: 0, activeTestsCount: 0, appsCount: 0, recentNotifications: [] };
    }
}

async function getVersionStats() {
    try {
        const { data: sessions } = await supabaseAdmin
            .from('user_sessions')
            .select('app_version, last_seen');
        if (!sessions) return { versionDistribution: [], active24h: 0, active7d: 0, total: 0 };

        const now = Date.now();
        const versionMap: Record<string, number> = {};
        let active24h = 0;
        let active7d = 0;

        sessions.forEach((s) => {
            const v = s.app_version || 'unknown';
            versionMap[v] = (versionMap[v] || 0) + 1;
            const diff = now - new Date(s.last_seen).getTime();
            if (diff < 24 * 60 * 60 * 1000) active24h++;
            if (diff < 7 * 24 * 60 * 60 * 1000) active7d++;
        });

        return {
            versionDistribution: Object.entries(versionMap)
                .map(([version, count]) => ({ version, count }))
                .sort((a, b) => b.count - a.count),
            active24h,
            active7d,
            total: sessions.length,
        };
    } catch {
        return { versionDistribution: [], active24h: 0, active7d: 0, total: 0 };
    }
}

async function getHealthSummary() {
    try {
        // Get latest health check per API
        const { data: logs } = await supabaseAdmin
            .from('api_health_log')
            .select('api_name, status, latency_ms, checked_at, base_url')
            .order('checked_at', { ascending: false })
            .limit(20);

        if (!logs || logs.length === 0) return [];

        // Group by api_name, take latest
        const latestMap: Record<string, typeof logs[0]> = {};
        logs.forEach((l) => {
            if (!latestMap[l.api_name]) latestMap[l.api_name] = l;
        });

        return Object.values(latestMap);
    } catch {
        return [];
    }
}

async function getXpLeaderboard() {
    try {
        const { data } = await supabaseAdmin
            .from('user_exp')
            .select('userId, totalXp')
            .order('totalXp', { ascending: false })
            .limit(5);
        return data || [];
    } catch {
        return [];
    }
}

async function getCrashOverview() {
    try {
        const since = new Date(Date.now() - 7 * 86400000).toISOString();
        const [devicesRes, crashesRes, recentRes] = await Promise.all([
            supabaseAdmin.from('devices').select('id', { count: 'exact', head: true }),
            supabaseAdmin.from('crash_reports').select('device_id').gte('created_at', since),
            supabaseAdmin.from('crash_reports').select('error_message, device_model, is_fatal, created_at')
                .order('created_at', { ascending: false }).limit(3),
        ]);
        const totalDevices = devicesRes.count || 0;
        const crashDeviceIds = new Set((crashesRes.data || []).map((c: any) => c.device_id).filter(Boolean));
        const crashFreeRate = totalDevices > 0 ? Math.round(((totalDevices - crashDeviceIds.size) / totalDevices) * 100) : 100;
        return {
            totalDevices,
            totalCrashes: crashesRes.data?.length || 0,
            crashFreeRate,
            recentCrashes: recentRes.data || [],
        };
    } catch {
        return { totalDevices: 0, totalCrashes: 0, crashFreeRate: 100, recentCrashes: [] };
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

// ─── Color Helpers ────────────────────────────────────────
const VERSION_COLORS = [
    '#000AC3', '#4F46E5', '#7C3AED', '#2563EB',
    '#0891B2', '#059669', '#D97706', '#DC2626',
];

// ─── Page Component ────────────────────────────────────────
export default async function Home() {
    const [stats, versionStats, healthSummary, xpLeaders, crashData] = await Promise.all([
        getDashboardStats(),
        getVersionStats(),
        getHealthSummary(),
        getXpLeaderboard(),
        getCrashOverview(),
    ]);

    const totalTracked = versionStats.total;
    const allHealthy = healthSummary.length > 0 && healthSummary.every(h => h.status === 'healthy');
    const anyDown = healthSummary.some(h => h.status !== 'healthy');

    return (
        <div className="w-full mx-auto space-y-6">
            {/* ── Header ── */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Command Center</h1>
                    <p className="text-slate-500 mt-1">Real-time overview of your platform, APIs, and users.</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold border ${allHealthy
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : anyDown
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}>
                        <span className={`w-2.5 h-2.5 rounded-full animate-pulse ${allHealthy ? 'bg-emerald-500' : anyDown ? 'bg-red-500' : 'bg-slate-400'}`}></span>
                        {allHealthy ? 'All Systems Online' : anyDown ? 'Issues Detected' : 'Checking...'}
                    </div>
                </div>
            </div>

            {/* ── Stats Row ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard icon={<Users className="w-5 h-5" />} label="Total Users" value={stats.usersCount} color="indigo" />
                <StatCard icon={<Smartphone className="w-5 h-5" />} label="Devices" value={crashData.totalDevices} color="blue" subtitle="Real app installs" />
                <StatCard icon={<Activity className="w-5 h-5" />} label="Active 24h" value={versionStats.active24h} color="emerald" subtitle={`of ${totalTracked} tracked`} />
                <StatCard icon={<Shield className="w-5 h-5" />} label="Crash-Free" value={crashData.crashFreeRate} color="emerald" subtitle={`${crashData.totalCrashes} crashes (7d)`} />
                <StatCard icon={<AppWindow className="w-5 h-5" />} label="Published Apps" value={stats.appsCount} color="amber" />
            </div>

            {/* ── Crash-Free Rate Bar ── */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        <Bug className="w-4 h-4 text-red-500" /> App Stability (7 Days)
                    </h3>
                    <Link href="/crash-reports" className="text-xs font-bold text-[#000AC3] hover:underline flex items-center gap-1">
                        View Crash Reports <ArrowUpRight className="w-3 h-3" />
                    </Link>
                </div>
                <div className="relative w-full h-7 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{
                        width: `${crashData.crashFreeRate}%`,
                        background: crashData.crashFreeRate >= 95 ? 'linear-gradient(90deg, #059669, #10B981)' :
                            crashData.crashFreeRate >= 80 ? 'linear-gradient(90deg, #D97706, #F59E0B)' :
                            'linear-gradient(90deg, #DC2626, #EF4444)',
                    }} />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-slate-700">
                        {crashData.crashFreeRate}% crash-free users
                    </span>
                </div>
                {crashData.recentCrashes.length > 0 && (
                    <div className="mt-3 space-y-1">
                        {crashData.recentCrashes.map((c: any, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-slate-500">
                                <div className={`w-1.5 h-1.5 rounded-full ${c.is_fatal ? 'bg-red-500' : 'bg-amber-400'}`} />
                                <span className="truncate flex-1">{c.error_message}</span>
                                <span className="text-slate-300">{c.device_model}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ── Main Grid: Version + Health ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Version Distribution */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <BarChart3 className="w-5 h-5 text-[#000AC3]" /> Version Distribution
                        </h2>
                        <span className="text-xs font-semibold text-slate-400">{totalTracked} devices tracked</span>
                    </div>
                    <div className="p-6">
                        {versionStats.versionDistribution.length === 0 ? (
                            <div className="text-center py-12 text-slate-400">
                                <BarChart3 className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                                <p className="font-semibold">No version data yet</p>
                                <p className="text-sm mt-1">Users will report their app version on startup</p>
                            </div>
                        ) : (
                            <VersionChart
                                versions={versionStats.versionDistribution}
                                colors={VERSION_COLORS}
                                total={totalTracked}
                            />
                        )}
                    </div>
                </div>

                {/* API Health Monitor */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            {allHealthy ? <Wifi className="w-5 h-5 text-emerald-500" /> : <WifiOff className="w-5 h-5 text-red-500" />}
                            API Health
                        </h2>
                        <HealthStatus />
                    </div>
                    <div className="p-4 space-y-3">
                        {healthSummary.length === 0 ? (
                            <div className="text-center py-8 text-slate-400">
                                <Shield className="w-8 h-8 mx-auto mb-2 text-slate-200" />
                                <p className="text-sm font-semibold">No health checks yet</p>
                                <p className="text-xs mt-1">Click refresh to check APIs</p>
                            </div>
                        ) : (
                            healthSummary.map((h, i) => (
                                <div key={i} className={`p-4 rounded-lg border ${h.status === 'healthy'
                                    ? 'bg-emerald-50/50 border-emerald-100'
                                    : h.status === 'promo'
                                        ? 'bg-amber-50/50 border-amber-100'
                                        : 'bg-red-50/50 border-red-100'
                                    }`}>
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-bold text-slate-800">{h.api_name}</span>
                                        <span className={`text-xs font-black px-2 py-0.5 rounded-full ${h.status === 'healthy'
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : h.status === 'promo'
                                                ? 'bg-amber-100 text-amber-700'
                                                : 'bg-red-100 text-red-700'
                                            }`}>
                                            {h.status.toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-slate-500">
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3 h-3" /> {h.latency_ms}ms
                                        </span>
                                        <span>{timeAgo(h.checked_at)}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 mt-1 truncate font-mono">{h.base_url}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* ── Bottom Grid: Leaderboard + Activity ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* XP Leaderboard Preview */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Zap className="w-5 h-5 text-amber-500" /> Top XP Earners
                        </h2>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {xpLeaders.length === 0 ? (
                            <div className="px-6 py-10 text-center text-slate-400">
                                <Zap className="w-8 h-8 mx-auto mb-2 text-slate-200" />
                                <p className="text-sm font-semibold">No XP data yet</p>
                            </div>
                        ) : (
                            xpLeaders.map((u: any, i: number) => (
                                <div key={u.userId} className="px-6 py-3 flex items-center gap-4 hover:bg-slate-50/50">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${i === 0 ? 'bg-amber-100 text-amber-700' :
                                        i === 1 ? 'bg-slate-100 text-slate-600' :
                                            i === 2 ? 'bg-orange-100 text-orange-700' :
                                                'bg-slate-50 text-slate-400'
                                        }`}>
                                        {i + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold text-slate-800 truncate">{u.userId?.substring(0, 20)}...</p>
                                    </div>
                                    <span className="text-sm font-black text-[#000AC3]">{u.totalXp?.toLocaleString()} XP</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Recent Activity */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Bell className="w-5 h-5 text-[#000AC3]" /> Recent Activity
                        </h2>
                        <Link href="/notifications" className="text-sm font-semibold text-[#000AC3] hover:underline">View All</Link>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {stats.recentNotifications.length === 0 ? (
                            <div className="px-6 py-10 text-center text-slate-400">
                                <Bell className="w-8 h-8 mx-auto mb-2 text-slate-200" />
                                <p className="text-sm font-semibold">No recent activity</p>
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
                                    <div key={n.id || i} className="px-6 py-3.5 flex items-start gap-3 hover:bg-slate-50/50 transition-colors">
                                        <div className={`px-2 py-0.5 rounded text-[10px] font-black mt-0.5 shrink-0 ${typeColors[n.type] || 'bg-slate-100 text-slate-600'}`}>
                                            {(n.type || 'info').toUpperCase()}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-bold text-slate-900 text-sm">{n.title}</p>
                                            <p className="text-xs text-slate-500 mt-0.5 truncate">{n.message}</p>
                                        </div>
                                        <span className="text-xs text-slate-400 shrink-0 mt-0.5 font-medium">
                                            {n.createdAt ? timeAgo(n.createdAt) : '—'}
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* ── Quick Links ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {[
                    { label: 'Manage Books', href: '/books', icon: Library },
                    { label: 'Test Series', href: '/tests', icon: CheckSquare },
                    { label: 'Manage Apps', href: '/apps', icon: AppWindow },
                    { label: 'Crash Reports', href: '/crash-reports', icon: Bug },
                    { label: 'App Manager', href: '/app-version', icon: TrendingUp },
                    { label: 'Analytics', href: '/analytics', icon: BarChart3 },
                ].map((item) => (
                    <Link key={item.href} href={item.href} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 hover:shadow-md hover:border-[#000AC3]/30 transition-all group text-center">
                        <item.icon className="w-5 h-5 text-[#000AC3] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                        <p className="font-bold text-slate-800 text-xs">{item.label}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
}

// ─── Stat Card Component ────────────────────────────────────────
function StatCard({ icon, label, value, color, subtitle }: {
    icon: React.ReactNode; label: string; value: number; color: string; subtitle?: string;
}) {
    const colorClasses: Record<string, string> = {
        indigo: 'bg-indigo-50 text-indigo-600',
        emerald: 'bg-emerald-50 text-emerald-600',
        blue: 'bg-blue-50 text-blue-600',
        purple: 'bg-purple-50 text-purple-600',
        amber: 'bg-amber-50 text-amber-600',
    };

    return (
        <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClasses[color] || colorClasses.indigo}`}>
                    {icon}
                </div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</p>
            </div>
            <h3 className="text-2xl font-black text-slate-900">{value.toLocaleString()}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
        </div>
    );
}
