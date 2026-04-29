"use client"

import { useState, useEffect } from 'react';
import { Rocket, Plus, X, Save, Loader2, ToggleLeft, ToggleRight, Link2, Sparkles, Trash2 } from 'lucide-react';

export default function AppVersionPage() {
    const [version, setVersion] = useState('1.0.0');
    const [forceUpdate, setForceUpdate] = useState(false);
    const [downloadUrl, setDownloadUrl] = useState('');
    const [features, setFeatures] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [newFeature, setNewFeature] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState('');

    useEffect(() => { fetchVersion(); }, []);

    const fetchVersion = async () => {
        try {
            const res = await fetch('/api/app-version');
            const data = await res.json();
            if (data.success && data.data) {
                setVersion(data.data.latestVersion || '1.0.0');
                setForceUpdate(data.data.forceUpdate || false);
                setDownloadUrl(data.data.downloadUrl || '');
                setFeatures(data.data.features || []);
                setMessage(data.data.message || '');
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const saveVersion = async () => {
        setSaving(true);
        try {
            const res = await fetch('/api/app-version', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ latestVersion: version, forceUpdate, downloadUrl, features, message }),
            });
            const data = await res.json();
            if (data.success) {
                setToast('Version updated successfully!');
                setTimeout(() => setToast(''), 3000);
            }
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const addFeature = () => {
        const trimmed = newFeature.trim();
        if (trimmed && !features.includes(trimmed)) {
            setFeatures([...features, trimmed]);
            setNewFeature('');
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        </div>
    );

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">App Version Control</h1>
                    <p className="text-slate-500 mt-1">Manage app updates, force update, and download links.</p>
                </div>
                <button onClick={saveVersion} disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors disabled:opacity-50">
                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {saving ? 'Saving...' : 'Save Changes'}
                </button>
            </div>

            {toast && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> {toast}
                </div>
            )}

            {/* Version + Force Update */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                        <Rocket className="w-4 h-4 inline mr-2" />Latest Version
                    </label>
                    <input type="text" value={version} onChange={e => setVersion(e.target.value)}
                        placeholder="e.g. 1.2.0"
                        className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 text-lg font-mono font-bold focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                    <p className="text-xs text-slate-400 mt-2">Semantic version: major.minor.patch</p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Force Update</label>
                    <button onClick={() => setForceUpdate(!forceUpdate)}
                        className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg border transition-all ${
                            forceUpdate
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}>
                        {forceUpdate
                            ? <ToggleRight className="w-6 h-6 text-red-500" />
                            : <ToggleLeft className="w-6 h-6 text-slate-400" />}
                        <span className="font-semibold text-sm">
                            {forceUpdate ? 'ON — Users MUST update to continue' : 'OFF — Optional update popup'}
                        </span>
                    </button>
                    <p className="text-xs text-slate-400 mt-2">
                        {forceUpdate
                            ? '⚠️ Users will see a full-screen blocking page until they update.'
                            : 'Users will see a dismissible bottom popup about the update.'}
                    </p>
                </div>
            </div>

            {/* Download URL */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                    <Link2 className="w-4 h-4 inline mr-2" />Download URL
                </label>
                <input type="url" value={downloadUrl} onChange={e => setDownloadUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... or Play Store link"
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                <p className="text-xs text-slate-400 mt-2">Where users will be redirected to download the update</p>
            </div>

            {/* Update Message */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <label className="block text-sm font-semibold text-slate-700 mb-2">Update Message (optional)</label>
                <textarea value={message} onChange={e => setMessage(e.target.value)} rows={2}
                    placeholder="e.g. Bug fixes and performance improvements"
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 text-slate-900 resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>

            {/* Features List */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <label className="block text-sm font-semibold text-slate-700 mb-3">
                    <Sparkles className="w-4 h-4 inline mr-2" />New Features in this Update
                </label>
                <div className="flex gap-2 mb-4">
                    <input type="text" value={newFeature}
                        onChange={e => setNewFeature(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && addFeature()}
                        placeholder="e.g. Dark mode support"
                        className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm" />
                    <button onClick={addFeature}
                        className="px-4 py-2.5 bg-indigo-50 text-indigo-700 rounded-lg font-semibold text-sm hover:bg-indigo-100 transition-colors border border-indigo-200">
                        <Plus className="w-4 h-4" />
                    </button>
                </div>
                {features.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">No features added yet. Add features that will show on the update screen.</p>
                ) : (
                    <div className="space-y-2">
                        {features.map((f, i) => (
                            <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-slate-50 rounded-lg border border-slate-100">
                                <span className="text-sm text-slate-700 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full" /> {f}
                                </span>
                                <button onClick={() => setFeatures(features.filter((_, idx) => idx !== i))}
                                    className="text-slate-400 hover:text-red-500 transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
