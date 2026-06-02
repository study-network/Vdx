"use client"

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Puzzle, Plus, Trash2, Loader2, ArrowRight, Layers, Zap, Shield, Play, FileText, X } from 'lucide-react';

const MODULE_TYPES = [
    { value: 'drm_clearkey', label: 'DRM ClearKey', color: 'bg-purple-100 text-purple-700 border-purple-200', icon: Shield },
    { value: 'direct', label: 'Direct Play', color: 'bg-green-100 text-green-700 border-green-200', icon: Play },
    { value: 'hls', label: 'HLS Stream', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Zap },
    { value: 'custom', label: 'Custom', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: Layers },
];

export default function ModulesPage() {
    const [modules, setModules] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newModule, setNewModule] = useState({ id: '', name: '', description: '', type: 'direct' });

    useEffect(() => { fetchModules(); }, []);

    const fetchModules = async () => {
        try {
            const res = await fetch('/api/logic-modules');
            const data = await res.json();
            if (data.success) setModules(data.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreating(true);
        try {
            const res = await fetch('/api/logic-modules', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newModule),
            });
            const data = await res.json();
            if (data.success) {
                setShowCreate(false);
                setNewModule({ id: '', name: '', description: '', type: 'direct' });
                fetchModules();
            } else {
                alert('Error: ' + data.error);
            }
        } catch (e) { console.error(e); }
        finally { setCreating(false); }
    };

    const handleDelete = async (id: string) => {
        if (!confirm(`Delete module "${id}"? This cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/logic-modules/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchModules();
            else alert('Error: ' + data.error);
        } catch (e) { console.error(e); }
    };

    const getTypeInfo = (type: string) => MODULE_TYPES.find(t => t.value === type) || MODULE_TYPES[3];

    if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-[#000AC3] mr-3" /> Loading modules...</div>;

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <div className="flex items-center gap-3">
                        <Puzzle className="w-7 h-7 text-[#000AC3]" />
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Logic Modules</h1>
                    </div>
                    <p className="text-slate-500 mt-1">Reusable video playback & content pipelines. Assign to apps for plug-and-play logic.</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" /> Create Module
                </button>
            </div>

            {/* Module Cards */}
            {modules.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-slate-200 shadow-sm">
                    <Puzzle className="w-16 h-16 text-slate-200 mb-4" />
                    <p className="text-lg font-semibold text-slate-400">No modules yet</p>
                    <p className="text-sm text-slate-400 mt-1">Create your first logic module to get started</p>
                    <button onClick={() => setShowCreate(true)} className="mt-6 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold hover:bg-blue-800">Create Module</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {modules.map((mod) => {
                        const typeInfo = getTypeInfo(mod.type);
                        const TypeIcon = typeInfo.icon;
                        const videoSteps = mod.steps?.length || 0;
                        const contentSteps = mod.contentSteps?.length || 0;

                        return (
                            <div key={mod.id} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                                {/* Type banner */}
                                <div className={`px-5 py-3 flex items-center justify-between border-b ${typeInfo.color.replace('text-', 'border-').split(' ')[0]} bg-gradient-to-r from-white ${typeInfo.color.split(' ')[0]}`}>
                                    <div className="flex items-center gap-2">
                                        <TypeIcon className="w-4 h-4" />
                                        <span className={`text-xs font-bold uppercase tracking-wider ${typeInfo.color.split(' ')[1]}`}>{typeInfo.label}</span>
                                    </div>
                                    <span className="text-xs font-mono text-slate-400">{mod.id}</span>
                                </div>

                                <div className="p-5">
                                    <h3 className="text-lg font-bold text-slate-900 mb-1">{mod.name}</h3>
                                    <p className="text-sm text-slate-500 mb-4 line-clamp-2">{mod.description || 'No description'}</p>

                                    {/* Stats */}
                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                        <div className="text-center p-2 bg-slate-50 rounded-lg">
                                            <p className="text-lg font-black text-[#000AC3]">{videoSteps}</p>
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Video Steps</p>
                                        </div>
                                        <div className="text-center p-2 bg-slate-50 rounded-lg">
                                            <p className="text-lg font-black text-emerald-600">{contentSteps}</p>
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Content Steps</p>
                                        </div>
                                        <div className="text-center p-2 bg-slate-50 rounded-lg">
                                            <p className="text-lg font-black text-amber-600">{mod.usageCount || 0}</p>
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Apps Using</p>
                                        </div>
                                    </div>

                                    {/* Pipeline preview */}
                                    {videoSteps > 0 && (
                                        <div className="flex items-center gap-1 mb-4 overflow-x-auto pb-1">
                                            {mod.steps.map((step: any, idx: number) => (
                                                <div key={step.id} className="flex items-center gap-1 flex-shrink-0">
                                                    <span className="px-2 py-1 bg-blue-50 border border-blue-100 rounded text-[10px] font-semibold text-blue-700 whitespace-nowrap">
                                                        {step.name}
                                                    </span>
                                                    {idx < videoSteps - 1 && <ArrowRight className="w-3 h-3 text-slate-300 flex-shrink-0" />}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="bg-slate-50 border-t border-slate-100 px-5 py-2.5 flex items-center justify-between">
                                    <Link href={`/modules/${mod.id}`} className="flex items-center gap-1 text-sm font-semibold text-[#000AC3] hover:text-blue-800 transition-colors">
                                        <Puzzle className="w-4 h-4" /> Edit Pipeline
                                    </Link>
                                    <button aria-label={`Delete module ${mod.name}`} onClick={() => handleDelete(mod.id)} className="flex items-center gap-1 text-sm font-semibold text-slate-400 hover:text-red-500 transition-colors">
                                        <Trash2 aria-hidden="true" className="w-4 h-4" /> Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl relative">
                        <button aria-label="Close modal" onClick={() => setShowCreate(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"><X aria-hidden="true" className="w-5 h-5" /></button>
                        <h2 className="text-xl font-bold text-slate-900 mb-1">Create Logic Module</h2>
                        <p className="text-sm text-slate-500 mb-5">Define a reusable playback pipeline</p>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label htmlFor="moduleId" className="block text-sm font-semibold text-slate-700 mb-1">Module ID (slug) *</label>
                                <input id="moduleId" required value={newModule.id} onChange={e => setNewModule({ ...newModule, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono" placeholder="e.g. pw-drm, direct-play" />
                            </div>
                            <div>
                                <label htmlFor="moduleName" className="block text-sm font-semibold text-slate-700 mb-1">Display Name *</label>
                                <input id="moduleName" required value={newModule.name} onChange={e => setNewModule({ ...newModule, name: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. PW DRM Player" />
                            </div>
                            <div>
                                <label htmlFor="moduleType" className="block text-sm font-semibold text-slate-700 mb-1">Type</label>
                                <select id="moduleType" value={newModule.type} onChange={e => setNewModule({ ...newModule, type: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                    {MODULE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="moduleDescription" className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                                <textarea id="moduleDescription" value={newModule.description} onChange={e => setNewModule({ ...newModule, description: e.target.value })} rows={2} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="Describe what this module does..." />
                            </div>
                            <button disabled={creating} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-2">
                                {creating ? 'Creating...' : 'Create Module'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
