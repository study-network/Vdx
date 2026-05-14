"use client"

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    AlertTriangle, Download, RefreshCw, Smartphone, Activity,
    Shield, Bug, ChevronDown, ChevronUp, Search, Filter, Loader2,
    BarChart3, Users, Zap, Clock
} from 'lucide-react';

interface CrashReport {
    id: string;
    user_id: string;
    device_id: string;
    device_name: string;
    device_model: string;
    os_version: string;
    app_version: string;
    error_message: string;
    stack_trace: string;
    screen_name: string;
    is_fatal: boolean;
    metadata: Record<string, unknown>;
    created_at: string;
}

interface DeviceCrash { model: string; count: number; }

export default function CrashReportsPage() {
    const [crashes, setCrashes] = useState<CrashReport[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [topDevices, setTopDevices] = useState<DeviceCrash[]>([]);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [searchQ, setSearchQ] = useState('');
    const [filterFatal, setFilterFatal] = useState<'all' | 'fatal' | 'nonfatal'>('all');

    // Overview stats
    const [stats, setStats] = useState({ totalCrashes: 0, crashFreeRate: 0, totalDevices: 0, activeUsers: 0 });

    const fetchCrashes = useCallback(async () => {
        setLoading(true);
        try {
            const [crashRes, overviewRes] = await Promise.all([
                fetch(`/api/analytics-events?q=crashes&page=${page}`),
                fetch('/api/analytics-events?q=overview&days=30'),
            ]);
            const crashData = await crashRes.json();
            const overviewData = await overviewRes.json();
            if (crashData.success) {
                setCrashes(crashData.data || []);
                setTotal(crashData.total || 0);
                setTopDevices(crashData.topDevices || []);
            }
            if (overviewData.success) {
                setStats(overviewData.data);
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [page]);

    useEffect(() => { fetchCrashes(); }, [fetchCrashes]);

    // Filter crashes
    // ⚡ Bolt: Memoize filtered array to prevent unnecessary O(n) array operations on every render.
    // Impact: Avoids re-running string manipulations and filtering when expanding/collapsing crash items.
    const filtered = useMemo(() => {
        return crashes.filter(c => {
            if (searchQ && !c.error_message.toLowerCase().includes(searchQ.toLowerCase()) && !c.device_model.toLowerCase().includes(searchQ.toLowerCase())) return false;
            if (filterFatal === 'fatal' && !c.is_fatal) return false;
            if (filterFatal === 'nonfatal' && c.is_fatal) return false;
            return true;
        });
    }, [crashes, searchQ, filterFatal]);

    // Download CSV report
    const downloadReport = () => {
        const headers = ['Date', 'Error', 'Screen', 'Device', 'Model', 'OS', 'Version', 'Fatal', 'Stack Trace'];
        const rows = crashes.map(c => [
            new Date(c.created_at).toLocaleString(),
            `"${c.error_message.replace(/"/g, '""')}"`,
            c.screen_name,
            c.device_name,
            c.device_model,
            c.os_version,
            c.app_version,
            c.is_fatal ? 'YES' : 'NO',
            `"${(c.stack_trace || '').replace(/"/g, '""').substring(0, 500)}"`,
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `VidyaX-CrashReport-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const maxDeviceCount = Math.max(...topDevices.map(d => d.count), 1);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-red-50/20 to-slate-50 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                            <Bug className="w-6 h-6 text-red-500" /> Crash Reports
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">{total} total crashes tracked</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={fetchCrashes} className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1">
                            <RefreshCw className="w-4 h-4" /> Refresh
                        </button>
                        <button onClick={downloadReport} className="px-3 py-2 bg-[#000AC3] text-white rounded-lg text-sm font-bold hover:bg-blue-800 flex items-center gap-1">
                            <Download className="w-4 h-4" /> Download Report
                        </button>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-4 gap-4">
                    {[
                        { label: 'Total Crashes', value: stats.totalCrashes, icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
                        { label: 'Crash-Free Rate', value: `${stats.crashFreeRate}%`, icon: Shield, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                        { label: 'Total Devices', value: stats.totalDevices, icon: Smartphone, color: 'text-blue-500', bg: 'bg-blue-50' },
                        { label: 'Active Users', value: stats.activeUsers, icon: Users, color: 'text-purple-500', bg: 'bg-purple-50' },
                    ].map((s, i) => (
                        <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{s.label}</span>
                                <div className={`w-8 h-8 rounded-lg ${s.bg} flex items-center justify-center`}>
                                    <s.icon className={`w-4 h-4 ${s.color}`} />
                                </div>
                            </div>
                            <p className="text-2xl font-extrabold text-slate-900">{s.value}</p>
                        </div>
                    ))}
                </div>

                {/* Crash-Free Rate Bar */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-500" /> Crash-Free Users
                    </h3>
                    <div className="relative w-full h-8 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-1000"
                            style={{
                                width: `${stats.crashFreeRate}%`,
                                background: stats.crashFreeRate >= 95 ? 'linear-gradient(90deg, #059669, #10B981)' :
                                    stats.crashFreeRate >= 80 ? 'linear-gradient(90deg, #D97706, #F59E0B)' :
                                    'linear-gradient(90deg, #DC2626, #EF4444)',
                            }} />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-slate-700">
                            {stats.crashFreeRate}% crash-free
                        </span>
                    </div>
                </div>

                {/* Top Crashing Devices */}
                {topDevices.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                            <Smartphone className="w-4 h-4 text-orange-500" /> Top Crashing Devices
                        </h3>
                        <div className="space-y-3">
                            {topDevices.map((d, i) => (
                                <div key={i} className="flex items-center gap-3">
                                    <span className="w-24 text-xs font-semibold text-slate-600 truncate">{d.model}</span>
                                    <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full bg-gradient-to-r from-orange-400 to-red-500 transition-all"
                                            style={{ width: `${(d.count / maxDeviceCount) * 100}%` }} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 w-10 text-right">{d.count}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 p-3 shadow-sm">
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                            type="text" placeholder="Search errors, devices..."
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#000AC3]" />
                    </div>
                    <div className="flex items-center gap-1">
                        <Filter className="w-4 h-4 text-slate-400" />
                        {(['all', 'fatal', 'nonfatal'] as const).map(f => (
                            <button key={f} onClick={() => setFilterFatal(f)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${filterFatal === f ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                {f === 'all' ? 'All' : f === 'fatal' ? '🔴 Fatal' : '🟡 Non-Fatal'}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Crash List */}
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="w-8 h-8 text-[#000AC3] animate-spin" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-xl border border-slate-200">
                        <Shield className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                        <p className="text-lg font-bold text-slate-700">No crashes found!</p>
                        <p className="text-sm text-slate-400 mt-1">Your app is running smoothly 🎉</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {filtered.map(c => (
                            <div key={c.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                <button onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 text-left">
                                    <div className={`w-2.5 h-2.5 rounded-full ${c.is_fatal ? 'bg-red-500' : 'bg-amber-400'}`} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{c.error_message}</p>
                                        <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                                            <Clock className="w-3 h-3" /> {new Date(c.created_at).toLocaleString()}
                                            {c.screen_name && <><span className="text-slate-300">•</span> {c.screen_name}</>}
                                            {c.device_model && <><span className="text-slate-300">•</span> {c.device_model}</>}
                                        </p>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${c.is_fatal ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                                        {c.is_fatal ? 'FATAL' : 'NON-FATAL'}
                                    </span>
                                    {expandedId === c.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                                </button>
                                {expandedId === c.id && (
                                    <div className="px-4 pb-4 border-t border-slate-100 pt-3 space-y-3">
                                        <div className="grid grid-cols-3 gap-3">
                                            {[
                                                { label: 'Device', value: c.device_name || c.device_id },
                                                { label: 'Model', value: c.device_model },
                                                { label: 'OS', value: c.os_version },
                                                { label: 'App Version', value: c.app_version },
                                                { label: 'Screen', value: c.screen_name || '—' },
                                                { label: 'User ID', value: c.user_id || '—' },
                                            ].map((f, i) => (
                                                <div key={i}>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase">{f.label}</span>
                                                    <p className="text-xs font-semibold text-slate-700 truncate">{f.value || '—'}</p>
                                                </div>
                                            ))}
                                        </div>
                                        {c.stack_trace && (
                                            <div>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase">Stack Trace</span>
                                                <pre className="mt-1 p-3 bg-slate-900 text-green-400 rounded-lg text-xs overflow-x-auto max-h-48 whitespace-pre-wrap font-mono">
                                                    {c.stack_trace}
                                                </pre>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* Pagination */}
                {total > 50 && (
                    <div className="flex items-center justify-center gap-2">
                        <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                            className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold disabled:opacity-40">Previous</button>
                        <span className="text-sm text-slate-500 font-semibold">Page {page} of {Math.ceil(total / 50)}</span>
                        <button onClick={() => setPage(p => p + 1)} disabled={page * 50 >= total}
                            className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold disabled:opacity-40">Next</button>
                    </div>
                )}
            </div>
        </div>
    );
}
