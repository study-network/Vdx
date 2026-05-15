"use client"

import { useState, useEffect } from 'react';
import {
    Rocket, Plus, X, Save, Loader2, ToggleLeft, ToggleRight,
    Link2, Sparkles, Trash2, UploadCloud, AlertTriangle,
    ShieldCheck, Smartphone, RefreshCw, Check
} from 'lucide-react';

interface AppConfig {
    currentVersion: string;
    buildNumber: string;
    forceUpdate: string;
    maintenanceMode: string;
    disableSignups: string;
    releaseNotes: string;
    latestVersion: string;
    downloadUrl: string;
    features: string[];
    message: string;
    [key: string]: any;
}

const defaultConfig: AppConfig = {
    currentVersion: '1.0.0', buildNumber: '1', forceUpdate: 'false',
    maintenanceMode: 'false', disableSignups: 'false', releaseNotes: '',
    latestVersion: '1.0.0', downloadUrl: '', features: [], message: '',
};

export default function AppManagerPage() {
    const [config, setConfig] = useState<AppConfig>(defaultConfig);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState('');
    const [isRolloutOpen, setIsRolloutOpen] = useState(false);
    const [newVersion, setNewVersion] = useState({ version: '', buildNumber: '', releaseNotes: '', forceUpdate: false });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [newFeature, setNewFeature] = useState('');

    const fetchConfig = async () => {
        try {
            const [configRes, versionRes] = await Promise.all([
                fetch('/api/app-config'), fetch('/api/app-version')
            ]);
            const configData = await configRes.json();
            const versionData = await versionRes.json();
            if (configData.success) setConfig(prev => ({ ...prev, ...configData.data }));
            if (versionData.success && versionData.data) {
                setConfig(prev => ({
                    ...prev,
                    latestVersion: versionData.data.latestVersion || prev.latestVersion,
                    downloadUrl: versionData.data.downloadUrl || prev.downloadUrl,
                    features: versionData.data.features || prev.features,
                    message: versionData.data.message || prev.message,
                    forceUpdate: versionData.data.forceUpdate !== undefined ? String(versionData.data.forceUpdate) : prev.forceUpdate,
                }));
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchConfig(); }, []);

    const toggleSetting = async (key: string) => {
        const newVal = config[key] === 'true' ? 'false' : 'true';
        const prev = { ...config };
        setConfig({ ...config, [key]: newVal });
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [key]: newVal })
            });

            // Also update app-version if it's forceUpdate to sync both tables
            if (key === 'forceUpdate') {
                await fetch('/api/app-version', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ forceUpdate: newVal === 'true' })
                });
            }

            const data = await res.json();
            if (!data.success) setConfig(prev);
        } catch { setConfig(prev); }
    };

    const saveVersion = async () => {
        setSaving(true);
        try {
            await fetch('/api/app-version', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    latestVersion: config.latestVersion,
                    downloadUrl: config.downloadUrl,
                    features: config.features,
                    message: config.message,
                    forceUpdate: config.forceUpdate === 'true',
                }),
            });
            setToast('Version settings saved!');
            setTimeout(() => setToast(''), 3000);
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const handleRollout = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    currentVersion: newVersion.version,
                    buildNumber: newVersion.buildNumber,
                    releaseNotes: newVersion.releaseNotes,
                    forceUpdate: String(newVersion.forceUpdate),
                })
            });
            await fetch('/api/app-version', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    latestVersion: newVersion.version,
                    message: newVersion.releaseNotes,
                    forceUpdate: newVersion.forceUpdate
                }),
            });
            setIsRolloutOpen(false);
            setNewVersion({ version: '', buildNumber: '', releaseNotes: '', forceUpdate: false });
            fetchConfig();
            setToast('Update rolled out!');
            setTimeout(() => setToast(''), 3000);
        } catch (e) { console.error(e); }
        finally { setIsSubmitting(false); }
    };

    const addFeature = () => {
        const t = newFeature.trim();
        if (t && !config.features.includes(t)) {
            setConfig({ ...config, features: [...config.features, t] });
            setNewFeature('');
        }
    };

    const isOn = (key: string) => config[key] === 'true';

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Loading App Manager...</span>
        </div>
    );

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <Smartphone className="w-8 h-8 text-[#000AC3]" /> App Manager
                    </h1>
                    <p className="text-slate-500 mt-1">Version control, updates, system toggles — all in one place</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => { setLoading(true); fetchConfig(); }}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={() => setIsRolloutOpen(true)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                        <UploadCloud className="w-5 h-5" /> Rollout Update
                    </button>
                </div>
            </div>

            {toast && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> {toast}
                </div>
            )}

            {/* Row 1: Live Version + System Toggles */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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
                            <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                                <h4 className="text-xs font-bold text-slate-800 mb-1">Release Notes:</h4>
                                <p className="text-sm text-slate-600 whitespace-pre-line">{config.releaseNotes}</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* System Toggles */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 pb-4 border-b border-slate-100 mb-4">
                        <ShieldCheck className="w-5 h-5 text-[#000AC3]" /> System Toggles
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {[
                            { key: 'forceUpdate', label: 'Force Update', desc: 'Block older app versions', color: 'red' },
                            { key: 'maintenanceMode', label: 'Maintenance Mode', desc: 'Show maintenance screen', color: 'amber' },
                            { key: 'disableSignups', label: 'Disable Sign-ups', desc: 'Pause new registrations', color: 'blue' },
                        ].map(toggle => (
                            <div key={toggle.key} className={`rounded-lg border p-4 ${isOn(toggle.key) ? `border-${toggle.color}-200 bg-${toggle.color}-50/50` : 'border-slate-100 bg-slate-50'}`}>
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-bold text-slate-800">{toggle.label}</h3>
                                    <button onClick={() => toggleSetting(toggle.key)}
                                        className={`w-11 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn(toggle.key) ? (toggle.color === 'red' ? 'bg-red-500' : toggle.color === 'amber' ? 'bg-amber-500' : 'bg-[#000AC3]') : 'bg-slate-200'}`}>
                                        <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn(toggle.key) ? 'right-1' : 'left-1'}`}></div>
                                    </button>
                                </div>
                                <p className="text-xs text-slate-500">{toggle.desc}</p>
                                <span className={`mt-2 inline-block px-2 py-0.5 rounded text-[10px] font-black ${isOn(toggle.key) ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                    {isOn(toggle.key) ? 'ON' : 'OFF'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Row 2: Version Config */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                        <Rocket className="w-4 h-4 inline mr-2" />Latest Version Number
                    </label>
                    <input type="text" value={config.latestVersion}
                        onChange={e => setConfig({ ...config, latestVersion: e.target.value })}
                        placeholder="1.2.0"
                        className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 text-lg font-mono font-bold focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                        <Link2 className="w-4 h-4 inline mr-2" />Download URL
                    </label>
                    <input type="url" value={config.downloadUrl}
                        onChange={e => setConfig({ ...config, downloadUrl: e.target.value })}
                        placeholder="https://drive.google.com/..."
                        className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 font-mono focus:ring-2 focus:ring-[#000AC3]/20 outline-none" />
                </div>
            </div>

            {/* Update Message */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <label className="block text-sm font-semibold text-slate-700 mb-2">Update Message</label>
                <textarea value={config.message} onChange={e => setConfig({ ...config, message: e.target.value })} rows={2}
                    placeholder="Bug fixes and performance improvements"
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 resize-none focus:ring-2 focus:ring-[#000AC3]/20 outline-none" />
            </div>

            {/* Features */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <label className="block text-sm font-semibold text-slate-700 mb-3">
                    <Sparkles className="w-4 h-4 inline mr-2" />Features in This Update
                </label>
                <div className="flex gap-2 mb-4">
                    <input type="text" value={newFeature} onChange={e => setNewFeature(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && addFeature()}
                        placeholder="e.g. Dark mode support"
                        className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-sm outline-none" />
                    <button onClick={addFeature}
                        className="px-4 py-2.5 bg-[#000AC3]/10 text-[#000AC3] rounded-lg font-bold text-sm hover:bg-[#000AC3]/20">
                        <Plus className="w-4 h-4" />
                    </button>
                </div>
                {config.features.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">No features listed yet</p>
                ) : (
                    <div className="space-y-2">
                        {config.features.map((f, i) => (
                            <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-slate-50 rounded-lg border border-slate-100">
                                <span className="text-sm text-slate-700 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 bg-[#000AC3] rounded-full" /> {f}
                                </span>
                                <button onClick={() => setConfig({ ...config, features: config.features.filter((_, idx) => idx !== i) })}
                                    className="text-slate-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Save */}
            <div className="flex justify-end">
                <button onClick={saveVersion} disabled={saving}
                    className="flex items-center gap-2 px-8 py-3 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 disabled:opacity-50">
                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {saving ? 'Saving...' : 'Save All Changes'}
                </button>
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
                                    <input required value={newVersion.version} onChange={e => setNewVersion({ ...newVersion, version: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#000AC3]" placeholder="2.1.0" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Build</label>
                                    <input required value={newVersion.buildNumber} onChange={e => setNewVersion({ ...newVersion, buildNumber: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#000AC3]" placeholder="46" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Release Notes</label>
                                <textarea value={newVersion.releaseNotes} onChange={e => setNewVersion({ ...newVersion, releaseNotes: e.target.value })} rows={3}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#000AC3]" placeholder="Bug fixes..." />
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={newVersion.forceUpdate}
                                    onChange={e => setNewVersion({ ...newVersion, forceUpdate: e.target.checked })} className="accent-[#000AC3]" />
                                <span className="text-sm font-semibold text-slate-700">Force update (block older versions)</span>
                            </label>
                            <button disabled={isSubmitting} type="submit"
                                className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-2">
                                {isSubmitting ? 'Deploying...' : 'Deploy Update'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
