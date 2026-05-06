'use client';

import { useState, useEffect } from 'react';
import { Database, Trash2, Loader2, RefreshCw, Clock, Zap, Save, Settings, AlertTriangle, Filter, ShieldX } from 'lucide-react';

export default function CacheManagerPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [clearing, setClearing] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [showSettings, setShowSettings] = useState(false);
    const [savingConfig, setSavingConfig] = useState(false);
    const [configSaved, setConfigSaved] = useState(false);

    const [cacheConfig, setCacheConfig] = useState({
        defaultTtlSeconds: '1800',
        autoSyncInterval: '30',
        cacheCondition: '{"success":true}',
        exceptions: '["promo","error","maintenance"]',
        serveStaleFallback: 'true',
    });

    const fetchCache = async () => {
        try {
            const res = await fetch('/api/cache');
            const json = await res.json();
            if (json.success) setData(json.data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const fetchConfig = async () => {
        try {
            const res = await fetch('/api/app-config');
            const json = await res.json();
            if (json.success && json.data) {
                setCacheConfig(prev => ({
                    defaultTtlSeconds: json.data.cacheTtlSeconds || prev.defaultTtlSeconds,
                    autoSyncInterval: json.data.cacheAutoSyncMinutes || prev.autoSyncInterval,
                    cacheCondition: json.data.cacheCondition || prev.cacheCondition,
                    exceptions: json.data.cacheExceptions || prev.exceptions,
                    serveStaleFallback: json.data.cacheServeStaleFallback || prev.serveStaleFallback,
                }));
            }
        } catch (e) { console.error(e); }
    };

    useEffect(() => { fetchCache(); fetchConfig(); }, []);

    const clearAll = async () => {
        if (!confirm('Clear ALL cached API responses?')) return;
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

    const saveConfig = async () => {
        setSavingConfig(true);
        try {
            await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cacheTtlSeconds: cacheConfig.defaultTtlSeconds,
                    cacheAutoSyncMinutes: cacheConfig.autoSyncInterval,
                    cacheCondition: cacheConfig.cacheCondition,
                    cacheExceptions: cacheConfig.exceptions,
                    cacheServeStaleFallback: cacheConfig.serveStaleFallback,
                }),
            });
            setConfigSaved(true);
            setTimeout(() => setConfigSaved(false), 2500);
        } catch (e) { console.error(e); }
        finally { setSavingConfig(false); }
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
                    <p className="text-slate-500 mt-1">Configure auto-sync, conditions, and manage cached API responses</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => setShowSettings(!showSettings)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${showSettings ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                        <Settings className="w-4 h-4" /> Config
                    </button>
                    <button onClick={() => { setLoading(true); fetchCache(); }}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={clearAll} disabled={clearing || entries.length === 0}
                        className="flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-lg font-bold shadow-md hover:bg-red-700 transition-colors disabled:opacity-50">
                        <Trash2 className="w-5 h-5" />
                        {clearing ? 'Clearing...' : 'Clear All'}
                    </button>
                </div>
            </div>

            {/* Cache Config Panel */}
            {showSettings && (
                <div className="bg-white rounded-xl border-2 border-[#000AC3]/20 shadow-lg p-6 space-y-5">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <Settings className="w-5 h-5 text-[#000AC3]" /> Cache Configuration
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {/* TTL */}
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Default TTL (seconds)</label>
                            <input type="number" value={cacheConfig.defaultTtlSeconds}
                                onChange={e => setCacheConfig({ ...cacheConfig, defaultTtlSeconds: e.target.value })}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono outline-none focus:ring-2 focus:ring-[#000AC3]/20" />
                            <p className="text-[10px] text-slate-400 mt-1">How long cached data is valid ({Math.round(Number(cacheConfig.defaultTtlSeconds) / 60)} min)</p>
                        </div>

                        {/* Auto Sync */}
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Auto-Sync Interval (min)</label>
                            <select value={cacheConfig.autoSyncInterval}
                                onChange={e => setCacheConfig({ ...cacheConfig, autoSyncInterval: e.target.value })}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none bg-white">
                                <option value="0">Disabled</option>
                                <option value="5">Every 5 min</option>
                                <option value="15">Every 15 min</option>
                                <option value="30">Every 30 min</option>
                                <option value="60">Every 1 hour</option>
                                <option value="120">Every 2 hours</option>
                                <option value="360">Every 6 hours</option>
                                <option value="720">Every 12 hours</option>
                                <option value="1440">Every 24 hours</option>
                            </select>
                            <p className="text-[10px] text-slate-400 mt-1">Automatically refresh cache at this interval</p>
                        </div>

                        {/* Serve Stale */}
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Stale Fallback</label>
                            <button onClick={() => setCacheConfig({ ...cacheConfig, serveStaleFallback: cacheConfig.serveStaleFallback === 'true' ? 'false' : 'true' })}
                                className={`w-full px-4 py-2.5 rounded-lg border font-bold text-sm flex items-center gap-2 ${cacheConfig.serveStaleFallback === 'true' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                                <Zap className="w-4 h-4" />
                                {cacheConfig.serveStaleFallback === 'true' ? 'ON — Serve stale while refreshing' : 'OFF — Wait for fresh data'}
                            </button>
                            <p className="text-[10px] text-slate-400 mt-1">Serve old cache instantly, refresh in background</p>
                        </div>
                    </div>

                    {/* Conditions & Exceptions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-100">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider flex items-center gap-1">
                                <Filter className="w-3 h-3" /> Cache Condition (JSON pattern)
                            </label>
                            <textarea value={cacheConfig.cacheCondition}
                                onChange={e => setCacheConfig({ ...cacheConfig, cacheCondition: e.target.value })}
                                rows={3} placeholder='{"success":true}'
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono outline-none resize-none focus:ring-2 focus:ring-[#000AC3]/20" />
                            <p className="text-[10px] text-slate-400 mt-1">Only cache responses matching this JSON pattern</p>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider flex items-center gap-1">
                                <ShieldX className="w-3 h-3" /> Exception Keywords (JSON array)
                            </label>
                            <textarea value={cacheConfig.exceptions}
                                onChange={e => setCacheConfig({ ...cacheConfig, exceptions: e.target.value })}
                                rows={3} placeholder='["promo","error","maintenance"]'
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono outline-none resize-none focus:ring-2 focus:ring-[#000AC3]/20" />
                            <p className="text-[10px] text-slate-400 mt-1">Skip cache if response contains any of these keywords</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                        <button onClick={saveConfig} disabled={savingConfig}
                            className="flex items-center gap-2 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 disabled:opacity-50">
                            {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {savingConfig ? 'Saving...' : configSaved ? '✓ Saved!' : 'Save Config'}
                        </button>
                    </div>
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                    { label: 'Cached Entries', value: totalEntries, icon: Database, color: 'indigo' },
                    { label: 'Total Hits', value: entries.reduce((s: number, e: any) => s + (e.hit_count || 0), 0).toLocaleString(), icon: Zap, color: 'emerald' },
                    { label: 'Avg TTL', value: `${entries.length > 0 ? Math.round(entries.reduce((s: number, e: any) => s + (e.ttl_seconds || 0), 0) / entries.length) : 0}s`, icon: Clock, color: 'amber' },
                    { label: 'Auto-Sync', value: cacheConfig.autoSyncInterval === '0' ? 'Off' : `${cacheConfig.autoSyncInterval}m`, icon: RefreshCw, color: 'blue' },
                ].map(stat => (
                    <div key={stat.label} className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-2">
                            <div className={`w-10 h-10 rounded-lg bg-${stat.color}-50 text-${stat.color}-600 flex items-center justify-center`}>
                                <stat.icon className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{stat.label}</span>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900">{stat.value}</h3>
                    </div>
                ))}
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
                                                <button onClick={() => deleteEntry(entry.id)} disabled={deletingId === entry.id}
                                                    className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50">
                                                    {deletingId === entry.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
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
                    <li>• <strong>Auto-sync</strong> refreshes cache at your configured interval</li>
                    <li>• <strong>Conditions</strong> ensure only valid responses get cached (e.g. success:true)</li>
                    <li>• <strong>Exceptions</strong> skip caching for promo/error/maintenance responses</li>
                    <li>• <strong>Stale fallback</strong> serves old cache instantly while fetching fresh data in background</li>
                    <li>• Expired entries are still served as fallback if no fresh data is available</li>
                </ul>
            </div>
        </div>
    );
}
