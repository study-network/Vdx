'use client';

import { useState, useEffect } from 'react';
import { Activity, RefreshCw, Loader2, Wifi, WifiOff, Clock, Globe, AlertTriangle, CheckCircle2, XCircle, Shield } from 'lucide-react';

export default function ApiHealthPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [checking, setChecking] = useState(false);
    const [autoRefresh, setAutoRefresh] = useState(false);

    const fetchHealth = async () => {
        try {
            const res = await fetch('/api/health');
            const json = await res.json();
            if (json.success) setData(json.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
            setChecking(false);
        }
    };

    useEffect(() => { fetchHealth(); }, []);

    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(fetchHealth, 30000); // 30 sec auto-refresh
        return () => clearInterval(interval);
    }, [autoRefresh]);

    const runCheck = () => {
        setChecking(true);
        fetchHealth();
    };

    const statusIcon = (status: string) => {
        switch (status) {
            case 'healthy': return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
            case 'promo': return <AlertTriangle className="w-5 h-5 text-amber-500" />;
            case 'timeout': return <Clock className="w-5 h-5 text-orange-500" />;
            default: return <XCircle className="w-5 h-5 text-red-500" />;
        }
    };

    const statusColor = (status: string) => {
        switch (status) {
            case 'healthy': return 'border-emerald-200 bg-emerald-50/50';
            case 'promo': return 'border-amber-200 bg-amber-50/50';
            case 'timeout': return 'border-orange-200 bg-orange-50/50';
            default: return 'border-red-200 bg-red-50/50';
        }
    };

    const statusBadge = (status: string) => {
        switch (status) {
            case 'healthy': return 'bg-emerald-100 text-emerald-700';
            case 'promo': return 'bg-amber-100 text-amber-700';
            case 'timeout': return 'bg-orange-100 text-orange-700';
            default: return 'bg-red-100 text-red-700';
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Running health checks...</span>
        </div>
    );

    const current = data?.current || [];
    const uptime = data?.uptime24h || [];
    const allHealthy = current.length > 0 && current.every((c: any) => c.status === 'healthy');

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <Activity className="w-8 h-8 text-[#000AC3]" /> API Health Monitor
                    </h1>
                    <p className="text-slate-500 mt-1">Real-time monitoring of all connected external APIs</p>
                </div>
                <div className="flex items-center gap-3">
                    {/* Auto-refresh toggle */}
                    <button
                        onClick={() => setAutoRefresh(!autoRefresh)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold border transition-colors ${autoRefresh
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                    >
                        <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                        Auto {autoRefresh ? 'ON' : 'OFF'}
                    </button>
                    <button onClick={runCheck} disabled={checking}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors disabled:opacity-50">
                        <RefreshCw className={`w-5 h-5 ${checking ? 'animate-spin' : ''}`} />
                        {checking ? 'Checking...' : 'Run Check'}
                    </button>
                </div>
            </div>

            {/* Overall Status Banner */}
            <div className={`p-6 rounded-xl border-2 flex items-center gap-4 ${allHealthy
                ? 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-white'
                : 'border-red-200 bg-gradient-to-r from-red-50 to-white'
                }`}>
                {allHealthy
                    ? <Wifi className="w-10 h-10 text-emerald-500" />
                    : <WifiOff className="w-10 h-10 text-red-500" />}
                <div>
                    <h2 className={`text-xl font-black ${allHealthy ? 'text-emerald-800' : 'text-red-800'}`}>
                        {allHealthy ? 'All APIs are Healthy' : 'Issues Detected'}
                    </h2>
                    <p className={`text-sm ${allHealthy ? 'text-emerald-600' : 'text-red-600'}`}>
                        {current.length} API{current.length !== 1 ? 's' : ''} monitored · Last checked {current[0]?.checkedAt ? new Date(current[0].checkedAt).toLocaleTimeString() : 'never'}
                    </p>
                </div>
            </div>

            {/* API Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {current.map((api: any, i: number) => (
                    <div key={i} className={`rounded-xl border-2 overflow-hidden ${statusColor(api.status)}`}>
                        <div className="p-6">
                            <div className="flex items-start justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    {statusIcon(api.status)}
                                    <div>
                                        <h3 className="font-bold text-slate-900">{api.name}</h3>
                                        <p className="text-xs text-slate-500 font-mono mt-0.5 truncate max-w-[300px]">{api.url}</p>
                                    </div>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-black ${statusBadge(api.status)}`}>
                                    {api.status.toUpperCase()}
                                </span>
                            </div>

                            {/* Metrics */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-white/70 rounded-lg p-3 text-center">
                                    <p className="text-xs font-semibold text-slate-500">Latency</p>
                                    <p className={`text-lg font-black ${api.latencyMs < 500 ? 'text-emerald-600' : api.latencyMs < 2000 ? 'text-amber-600' : 'text-red-600'}`}>
                                        {api.latencyMs}ms
                                    </p>
                                </div>
                                <div className="bg-white/70 rounded-lg p-3 text-center">
                                    <p className="text-xs font-semibold text-slate-500">HTTP</p>
                                    <p className="text-lg font-black text-slate-800">{api.httpStatus || '—'}</p>
                                </div>
                                <div className="bg-white/70 rounded-lg p-3 text-center">
                                    <p className="text-xs font-semibold text-slate-500">JSON</p>
                                    <p className={`text-lg font-black ${api.isJson ? 'text-emerald-600' : 'text-red-600'}`}>
                                        {api.isJson ? '✓' : '✗'}
                                    </p>
                                </div>
                            </div>

                            {api.error && (
                                <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-lg">
                                    <p className="text-xs font-semibold text-red-700 flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3" /> {api.error}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* 24h Uptime Table */}
            {uptime.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Shield className="w-5 h-5 text-[#000AC3]" /> 24-Hour Uptime Report
                        </h2>
                    </div>
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">API</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Uptime</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Avg Latency</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Checks</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {uptime.map((u: any, i: number) => (
                                <tr key={i} className="hover:bg-slate-50">
                                    <td className="px-6 py-4 font-bold text-slate-800 text-sm">{u.name}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${u.uptimePercent >= 95 ? 'bg-emerald-500' : u.uptimePercent >= 70 ? 'bg-amber-500' : 'bg-red-500'}`}
                                                    style={{ width: `${u.uptimePercent}%` }}
                                                />
                                            </div>
                                            <span className={`text-sm font-black ${u.uptimePercent >= 95 ? 'text-emerald-600' : u.uptimePercent >= 70 ? 'text-amber-600' : 'text-red-600'}`}>
                                                {u.uptimePercent}%
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm font-semibold text-slate-600">{u.avgLatencyMs}ms</td>
                                    <td className="px-6 py-4 text-sm font-semibold text-slate-500">{u.checksCount}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-blue-800 mb-1">💡 How Health Monitoring Works</h3>
                <ul className="text-xs text-blue-700 space-y-1">
                    <li>• Each configured API is pinged and validated (JSON response, status code, latency)</li>
                    <li>• <strong>Promo Detection:</strong> If an API returns HTML/promo instead of JSON, it's flagged as "PROMO"</li>
                    <li>• <strong>Auto-Refresh:</strong> Enable to check every 30 seconds automatically</li>
                    <li>• Results are logged and used to calculate 24h uptime percentage</li>
                    <li>• When an API is down, the proxy serves cached responses to keep the app running</li>
                </ul>
            </div>
        </div>
    );
}
