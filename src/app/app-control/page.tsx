"use client"

import { useState, useEffect } from 'react';
import { Smartphone, UploadCloud, AlertTriangle, ShieldCheck, RefreshCw, Loader2, Check, X, Plus } from 'lucide-react';

interface AppConfig {
    currentVersion: string;
    buildNumber: string;
    forceUpdate: string;
    maintenanceMode: string;
    disableSignups: string;
    releaseNotes: string;
    [key: string]: string;
}

const defaultConfig: AppConfig = {
    currentVersion: '1.0.0',
    buildNumber: '1',
    forceUpdate: 'false',
    maintenanceMode: 'false',
    disableSignups: 'false',
    releaseNotes: '',
};

export default function AppControlPage() {
    const [config, setConfig] = useState<AppConfig>(defaultConfig);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [isRolloutOpen, setIsRolloutOpen] = useState(false);
    const [newVersion, setNewVersion] = useState({ version: '', buildNumber: '', releaseNotes: '', forceUpdate: false });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchConfig = async () => {
        try {
            const res = await fetch('/api/app-config');
            const data = await res.json();
            if (data.success) {
                setConfig({ ...defaultConfig, ...data.data });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchConfig(); }, []);

    const toggleSetting = async (key: string) => {
        const newVal = config[key] === 'true' ? 'false' : 'true';
        const prev = { ...config };
        setConfig({ ...config, [key]: newVal });

        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [key]: newVal })
            });
            const data = await res.json();
            if (!data.success) setConfig(prev); // rollback
        } catch {
            setConfig(prev);
        }
    };

    const handleRollout = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    currentVersion: newVersion.version,
                    buildNumber: newVersion.buildNumber,
                    releaseNotes: newVersion.releaseNotes,
                    forceUpdate: String(newVersion.forceUpdate),
                })
            });
            const data = await res.json();
            if (data.success) {
                setIsRolloutOpen(false);
                setNewVersion({ version: '', buildNumber: '', releaseNotes: '', forceUpdate: false });
                fetchConfig();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-32 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mb-4" />
                Loading app configuration...
            </div>
        );
    }

    const isOn = (key: string) => config[key] === 'true';

    return (
        <div className="w-full max-w-7xl mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Android App Control & Release Management</h1>
                    <p className="text-slate-500 mt-1">Manage live versions, force updates, and system-wide toggles.</p>
                </div>
                <button onClick={() => setIsRolloutOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <UploadCloud className="w-5 h-5" />
                    Rollout New Update
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left Column - Current Version & Toggles */}
                <div className="lg:col-span-1 space-y-6">
                    {/* Live Version Card */}
                    <div className="bg-white rounded-xl border border-[#000AC3]/20 shadow-md overflow-hidden relative">
                        <div className="absolute top-0 left-0 w-full h-1 bg-[#000AC3]"></div>
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Current Live Version</h2>
                                <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-black rounded-lg">ACTIVE</span>
                            </div>

                            <div className="flex items-baseline gap-2 mb-4">
                                <h3 className="text-5xl font-black text-[#000AC3]">v{config.currentVersion}</h3>
                                <span className="text-slate-500 font-semibold">(Build {config.buildNumber})</span>
                            </div>

                            {config.releaseNotes && (
                                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100 mb-6">
                                    <h4 className="text-xs font-bold text-slate-800 mb-2">Release Notes:</h4>
                                    <p className="text-sm text-slate-600 whitespace-pre-line">{config.releaseNotes}</p>
                                </div>
                            )}

                            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                                <div>
                                    <h3 className="text-sm font-bold text-red-600 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Force Update Required</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Users on older versions will be blocked.</p>
                                </div>
                                <button onClick={() => toggleSetting('forceUpdate')} className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn('forceUpdate') ? 'bg-red-500' : 'bg-slate-200'}`}>
                                    <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('forceUpdate') ? 'right-1' : 'left-1'}`}></div>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* System Toggles */}
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 pb-4 border-b border-slate-100"><ShieldCheck className="w-5 h-5 text-[#000AC3]" /> System Toggles</h2>

                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-800">Global App Maintenance Mode</h3>
                                <p className="text-xs text-slate-500 mt-0.5">Shows &apos;Under Maintenance&apos; screen globally.</p>
                            </div>
                            <button onClick={() => toggleSetting('maintenanceMode')} className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn('maintenanceMode') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}>
                                <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('maintenanceMode') ? 'right-1' : 'left-1'}`}></div>
                            </button>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                            <div>
                                <h3 className="text-sm font-bold text-slate-800">Disable New Sign-ups</h3>
                                <p className="text-xs text-slate-500 mt-0.5">Pause new registrations temporarily.</p>
                            </div>
                            <button onClick={() => toggleSetting('disableSignups')} className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn('disableSignups') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}>
                                <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('disableSignups') ? 'right-1' : 'left-1'}`}></div>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column - Info */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm h-full flex flex-col">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><RefreshCw className="w-5 h-5 text-slate-400" /> Configuration Status</h2>
                        </div>

                        <div className="p-6 flex-1 space-y-6">
                            {/* Status Grid */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">App Version</p>
                                    <p className="text-2xl font-black text-slate-900">v{config.currentVersion}</p>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Build Number</p>
                                    <p className="text-2xl font-black text-slate-900">{config.buildNumber}</p>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Force Update</p>
                                    <p className={`text-lg font-black ${isOn('forceUpdate') ? 'text-red-600' : 'text-green-600'}`}>
                                        {isOn('forceUpdate') ? '⚠ Enabled' : '✓ Disabled'}
                                    </p>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Maintenance</p>
                                    <p className={`text-lg font-black ${isOn('maintenanceMode') ? 'text-amber-600' : 'text-green-600'}`}>
                                        {isOn('maintenanceMode') ? '🔧 Active' : '✓ Off'}
                                    </p>
                                </div>
                            </div>

                            {/* Toggle Summary Table */}
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                                <table className="w-full text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-slate-500 font-semibold">Setting</th>
                                            <th className="px-4 py-3 text-left text-slate-500 font-semibold">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {[
                                            { label: 'Force Update', key: 'forceUpdate' },
                                            { label: 'Maintenance Mode', key: 'maintenanceMode' },
                                            { label: 'Disable Sign-ups', key: 'disableSignups' },
                                        ].map((item) => (
                                            <tr key={item.key} className="hover:bg-slate-50">
                                                <td className="px-4 py-3 font-bold text-slate-800">{item.label}</td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${isOn(item.key) ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-green-100 text-green-700 border border-green-200'}`}>
                                                        {isOn(item.key) ? 'ON' : 'OFF'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Rollout Modal */}
            {isRolloutOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl relative">
                        <button onClick={() => setIsRolloutOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-4">Rollout New Update</h2>
                        <form onSubmit={handleRollout} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Version</label>
                                    <input required value={newVersion.version} onChange={e => setNewVersion({ ...newVersion, version: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="2.1.0" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Build Number</label>
                                    <input required value={newVersion.buildNumber} onChange={e => setNewVersion({ ...newVersion, buildNumber: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="46" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Release Notes</label>
                                <textarea value={newVersion.releaseNotes} onChange={e => setNewVersion({ ...newVersion, releaseNotes: e.target.value })} rows={3} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="Bug fixes, new features..." />
                            </div>
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="forceUpd" className="w-4 h-4 rounded text-[#000AC3] focus:ring-[#000AC3]" checked={newVersion.forceUpdate} onChange={e => setNewVersion({ ...newVersion, forceUpdate: e.target.checked })} />
                                <label htmlFor="forceUpd" className="text-sm font-semibold text-slate-700">Force update (block older versions)</label>
                            </div>
                            <button disabled={isSubmitting} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-4">
                                {isSubmitting ? 'Deploying...' : 'Deploy Update'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
