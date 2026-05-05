'use client';

import { useState, useEffect } from 'react';
import { BarChart3, Users, Smartphone, Clock, TrendingUp, Loader2, RefreshCw, Monitor, Globe } from 'lucide-react';

const VERSION_COLORS = [
    '#000AC3', '#4F46E5', '#7C3AED', '#2563EB',
    '#0891B2', '#059669', '#D97706', '#DC2626',
];

export default function AnalyticsPage() {
    const [data, setData] = useState<any>(null);
    const [healthData, setHealthData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        try {
            const [vRes, hRes] = await Promise.all([
                fetch('/api/version-analytics'),
                fetch('/api/health'),
            ]);
            const vData = await vRes.json();
            const hData = await hRes.json();
            if (vData.success) setData(vData.data);
            if (hData.success) setHealthData(hData.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const refresh = () => {
        setRefreshing(true);
        fetchData();
    };

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Loading analytics...</span>
        </div>
    );

    const versions = data?.versionDistribution || [];
    const totalUsers = data?.totalUsers || 0;
    const maxCount = Math.max(...versions.map((v: any) => v.count), 1);

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <BarChart3 className="w-8 h-8 text-[#000AC3]" /> Platform Analytics
                    </h1>
                    <p className="text-slate-500 mt-1">User distribution, device metrics, and API performance</p>
                </div>
                <button onClick={refresh} disabled={refreshing}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200 transition-colors disabled:opacity-50">
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Users className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Tracked</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900">{totalUsers.toLocaleString()}</h3>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active 24h</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900">{(data?.active24h || 0).toLocaleString()}</h3>
                    <p className="text-xs text-slate-400 mt-1">{totalUsers > 0 ? Math.round((data?.active24h / totalUsers) * 100) : 0}% of total</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Clock className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active 7d</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900">{(data?.active7d || 0).toLocaleString()}</h3>
                    <p className="text-xs text-slate-400 mt-1">{totalUsers > 0 ? Math.round((data?.active7d / totalUsers) * 100) : 0}% of total</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Versions Active</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900">{versions.length}</h3>
                </div>
            </div>

            {/* Version Distribution — Large Chart */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
                <div className="px-6 py-5 border-b border-slate-100">
                    <h2 className="text-lg font-bold text-slate-800">Version Distribution</h2>
                    <p className="text-sm text-slate-500 mt-0.5">How many users are on each app version</p>
                </div>
                <div className="p-6">
                    {versions.length === 0 ? (
                        <div className="text-center py-16 text-slate-400">
                            <BarChart3 className="w-12 h-12 mx-auto mb-3 text-slate-200" />
                            <p className="font-semibold">No data yet</p>
                            <p className="text-sm mt-1">Users will automatically report their version when they open the app</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {versions.map((v: any, i: number) => {
                                const pct = totalUsers > 0 ? Math.round((v.count / totalUsers) * 100) : 0;
                                const barWidth = Math.max((v.count / maxCount) * 100, 3);
                                const color = VERSION_COLORS[i % VERSION_COLORS.length];
                                return (
                                    <div key={v.version} className="group">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <div className="flex items-center gap-2.5">
                                                <span className="w-4 h-4 rounded" style={{ backgroundColor: color }} />
                                                <span className="text-sm font-bold text-slate-800">v{v.version}</span>
                                                {i === 0 && <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-full">LATEST</span>}
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="text-lg font-black text-slate-900">{v.count.toLocaleString()}</span>
                                                <span className="text-sm font-bold text-slate-400 w-12 text-right">{pct}%</span>
                                            </div>
                                        </div>
                                        <div className="w-full h-8 bg-slate-50 rounded-lg overflow-hidden border border-slate-100">
                                            <div
                                                className="h-full rounded-lg transition-all duration-700 ease-out flex items-center justify-end pr-3"
                                                style={{ width: `${barWidth}%`, backgroundColor: color }}
                                            >
                                                {barWidth > 15 && (
                                                    <span className="text-[10px] font-bold text-white/80">{v.count} users</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* API Health Detail */}
            {healthData && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
                    <div className="px-6 py-5 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Globe className="w-5 h-5 text-[#000AC3]" /> API Health (24h)
                        </h2>
                    </div>
                    <div className="p-6">
                        {healthData.current && healthData.current.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {healthData.current.map((h: any, i: number) => (
                                    <div key={i} className={`p-5 rounded-xl border-2 ${h.status === 'healthy'
                                        ? 'border-emerald-200 bg-emerald-50/30'
                                        : h.status === 'promo'
                                            ? 'border-amber-200 bg-amber-50/30'
                                            : 'border-red-200 bg-red-50/30'
                                        }`}>
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="font-bold text-slate-800">{h.name}</span>
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black ${h.status === 'healthy'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : h.status === 'promo'
                                                    ? 'bg-amber-100 text-amber-700'
                                                    : 'bg-red-100 text-red-700'
                                                }`}>{h.status.toUpperCase()}</span>
                                        </div>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">Latency</span>
                                                <span className="font-bold text-slate-800">{h.latencyMs}ms</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">HTTP</span>
                                                <span className="font-bold text-slate-800">{h.httpStatus || '—'}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">JSON</span>
                                                <span className={`font-bold ${h.isJson ? 'text-emerald-600' : 'text-red-600'}`}>
                                                    {h.isJson ? '✓ Yes' : '✗ No'}
                                                </span>
                                            </div>
                                        </div>
                                        {h.error && (
                                            <p className="mt-3 text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-100">{h.error}</p>
                                        )}
                                        <p className="mt-2 text-[10px] text-slate-400 font-mono truncate">{h.url}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-center text-slate-400 py-8">No health check data available</p>
                        )}

                        {/* Uptime Stats */}
                        {healthData.uptime24h && healthData.uptime24h.length > 0 && (
                            <div className="mt-6 pt-6 border-t border-slate-100">
                                <h3 className="text-sm font-bold text-slate-700 mb-3">24h Uptime Summary</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {healthData.uptime24h.map((u: any, i: number) => (
                                        <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                            <span className="text-sm font-semibold text-slate-700">{u.name}</span>
                                            <div className="flex items-center gap-4">
                                                <span className={`text-sm font-black ${u.uptimePercent >= 95 ? 'text-emerald-600' : u.uptimePercent >= 70 ? 'text-amber-600' : 'text-red-600'}`}>
                                                    {u.uptimePercent}% uptime
                                                </span>
                                                <span className="text-xs text-slate-400">{u.avgLatencyMs}ms avg</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
