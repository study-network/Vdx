'use client';

import { useState, useEffect } from 'react';
import { Database, Trash2, Loader2, RefreshCw, Clock, Zap, AlertTriangle } from 'lucide-react';

export default function CacheManagerPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [clearing, setClearing] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const fetchCache = async () => {
        try {
            const res = await fetch('/api/cache');
            const json = await res.json();
            if (json.success) setData(json.data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchCache(); }, []);

    const clearAll = async () => {
        if (!confirm('Clear ALL cached API responses? The app will fetch fresh data on next request.')) return;
        setClearing(true);
        try {
            await fetch('/api/cache?clearAll=true', { method: 'DELETE' });
            fetchCache();
        } catch (e) { console.error(e); }
        finally { setClearing(false); }
    };

    const deleteEntry = async (id: string) => {
        setDeletingId(id);
        try {
            await fetch(`/api/cache?id=${id}`, { method: 'DELETE' });
            fetchCache();
        } catch (e) { console.error(e); }
        finally { setDeletingId(null); }
    };

    const timeAgo = (dateStr: string) => {
        const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ago`;
        return `${Math.floor(hrs / 24)}d ago`;
    };

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Loading cache data...</span>
        </div>
    );

    const entries = data?.entries || [];
    const totalEntries = data?.totalEntries || 0;

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <Database className="w-8 h-8 text-[#000AC3]" /> Cache Manager
                    </h1>
                    <p className="text-slate-500 mt-1">View and manage cached API responses used for fallback</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => { setLoading(true); fetchCache(); }}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={clearAll} disabled={clearing || entries.length === 0}
                        className="flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-lg font-bold shadow-md hover:bg-red-700 transition-colors disabled:opacity-50">
                        <Trash2 className="w-5 h-5" />
                        {clearing ? 'Clearing...' : 'Clear All Cache'}
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Database className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cached Entries</span>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">{totalEntries}</h3>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Zap className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Hits</span>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">
                        {entries.reduce((sum: number, e: any) => sum + (e.hit_count || 0), 0).toLocaleString()}
                    </h3>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Clock className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Avg TTL</span>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">
                        {entries.length > 0 ? Math.round(entries.reduce((sum: number, e: any) => sum + (e.ttl_seconds || 0), 0) / entries.length) : 0}s
                    </h3>
                </div>
            </div>

            {/* Cache Entries Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-lg font-bold text-slate-800">Cached Responses</h2>
                </div>
                {entries.length === 0 ? (
                    <div className="px-6 py-16 text-center text-slate-400">
                        <Database className="w-12 h-12 mx-auto mb-3 text-slate-200" />
                        <p className="font-semibold">No cached data</p>
                        <p className="text-sm mt-1">Cache entries are created automatically when the proxy fetches from external APIs</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Cache Key</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Endpoint</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Cached</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Hits</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">TTL</th>
                                    <th className="px-4 py-3 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {entries.map((entry: any) => {
                                    const isExpired = entry.ttl_seconds &&
                                        (Date.now() - new Date(entry.cached_at).getTime()) > entry.ttl_seconds * 1000;
                                    return (
                                        <tr key={entry.id} className={`hover:bg-slate-50 ${isExpired ? 'opacity-60' : ''}`}>
                                            <td className="px-4 py-3 font-mono text-xs text-slate-600 max-w-[200px] truncate">{entry.cache_key}</td>
                                            <td className="px-4 py-3 font-mono text-xs text-slate-500 max-w-[250px] truncate">{entry.endpoint}</td>
                                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                {timeAgo(entry.cached_at)}
                                                {isExpired && <span className="ml-1 text-red-500 font-bold">EXPIRED</span>}
                                            </td>
                                            <td className="px-4 py-3 font-bold text-slate-800">{entry.hit_count || 0}</td>
                                            <td className="px-4 py-3 text-xs text-slate-500">{entry.ttl_seconds}s</td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    onClick={() => deleteEntry(entry.id)}
                                                    disabled={deletingId === entry.id}
                                                    className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50"
                                                >
                                                    {deletingId === entry.id
                                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                                        : <Trash2 className="w-4 h-4" />}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-blue-800 mb-1">💡 Cache Behavior</h3>
                <ul className="text-xs text-blue-700 space-y-1">
                    <li>• Proxy automatically caches successful API responses</li>
                    <li>• When an upstream API returns promo/error, the cached version is served</li>
                    <li>• Expired entries are still served as fallback if no fresh data is available</li>
                    <li>• Clearing cache forces the next request to fetch fresh data from upstream</li>
                </ul>
            </div>
        </div>
    );
}
