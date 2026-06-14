"use client"

import { useState, useEffect } from 'react';
import { Plus, AppWindow, Trash2, Smartphone, Loader2, X, Settings2, ImageIcon, Edit2 } from 'lucide-react';
import Link from 'next/link';

export default function ManageAppsPage() {
    const [apps, setApps] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingApp, setEditingApp] = useState<any>(null);

    const emptyApp = { title: '', description: '', version: '1.0.0', status: 'DRAFT', badge: 'NONE', installs: '0', iconUrl: '', appUrl: '' };
    const [formData, setFormData] = useState(emptyApp);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchApps = async () => {
        try {
            const res = await fetch('/api/apps');
            const data = await res.json();
            if (data.success) setApps(data.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchApps(); }, []);

    const openAddModal = () => {
        setEditingApp(null);
        setFormData(emptyApp);
        setIsModalOpen(true);
    };

    const openEditModal = (app: any) => {
        setEditingApp(app);
        setFormData({
            title: app.title || '',
            description: app.description || '',
            version: app.version || '1.0.0',
            status: app.status || 'DRAFT',
            badge: app.badge || 'NONE',
            installs: app.installs?.toString() || '0',
            iconUrl: app.iconUrl || '',
            appUrl: app.appUrl || '',
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const url = editingApp ? `/api/apps?id=${editingApp.id}` : '/api/apps';
            const method = editingApp ? 'PATCH' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await res.json();
            if (data.success) {
                setIsModalOpen(false);
                setFormData(emptyApp);
                fetchApps();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string, title: string) => {
        if (!confirm(`Delete "${title}"? This action cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/apps?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchApps();
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header Section */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Manage Applications</h1>
                    <p className="text-slate-500 mt-1">Configure and monitor standalone educational apps published under VidyaX.</p>
                </div>
                <button
                    onClick={openAddModal}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" />
                    Publish New App
                </button>
            </div>

            {/* Apps Grid */}
            {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mb-4" />
                    Loading applications...
                </div>
            ) : apps.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-slate-200 shadow-sm text-slate-500">
                    <AppWindow className="w-12 h-12 text-slate-300 mb-4" />
                    <p>No applications found.</p>
                    <button onClick={openAddModal} className="mt-4 text-[#000AC3] font-bold hover:underline">Create your first app</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {apps.map((app) => (
                        <div key={app.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow flex flex-col">
                            <div className="p-6 flex-1">
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`w-14 h-14 rounded-2xl shadow-inner flex items-center justify-center overflow-hidden text-white ${app.status === 'LIVE' ? 'bg-gradient-to-br from-indigo-500 to-blue-600' : app.status === 'UPCOMING' ? 'bg-gradient-to-br from-purple-500 to-pink-600' : 'bg-gradient-to-br from-slate-400 to-slate-500'}`}>
                                        {app.iconUrl ? (
                                            <img src={app.iconUrl} alt={app.title} className="w-full h-full object-cover" />
                                        ) : app.status === 'LIVE' ? <AppWindow className="w-7 h-7" /> : <Smartphone className="w-7 h-7" />}
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${app.status === 'LIVE' ? 'bg-green-100 text-green-700 border-green-200' : app.status === 'UPCOMING' ? 'bg-purple-100 text-purple-700 border-purple-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                                            {app.status}
                                        </span>
                                        {app.appUrl && (
                                            <span className="px-2 py-0.5 rounded bg-blue-50 text-[#000AC3] border border-blue-100 text-[10px] font-extrabold uppercase tracking-wider">
                                                Web App
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <h3 className="text-lg font-black text-slate-900 mb-1">{app.title}</h3>
                                <p className="text-sm text-slate-500 mb-4 line-clamp-2">{app.description}</p>

                                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                    <div>
                                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Version</p>
                                        <p className="font-bold text-slate-800">{app.version}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                            {app.status === 'UPCOMING' ? 'Notify Clicks' : 'Active Installs'}
                                        </p>
                                        <p className="font-bold text-slate-800">{app.installs || '0'}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-50 border-t border-slate-100 px-6 py-3 flex items-center justify-end gap-3">
                                <Link href={`/apps/${app.id}`} className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#000AC3] transition-colors"><Settings2 className="w-4 h-4" /> Manage</Link>
                                <button onClick={() => openEditModal(app)} className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#000AC3] transition-colors"><Edit2 className="w-4 h-4" /> Edit</button>
                                <button onClick={() => handleDelete(app.id, app.title)} className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /> Delete</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
                        <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-4">{editingApp ? 'Edit App' : 'Publish New App'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">App Title</label>
                                <input required value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Math Master Pro" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                                <textarea required value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} rows={3} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="Short description about the app capabilities" />
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Version</label>
                                    <input required value={formData.version} onChange={e => setFormData({ ...formData, version: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="1.0.0" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Status</label>
                                    <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                        <option value="DRAFT">DRAFT</option>
                                        <option value="UPCOMING">UPCOMING</option>
                                        <option value="LIVE">LIVE</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Badge</label>
                                    <select value={formData.badge} onChange={e => setFormData({ ...formData, badge: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                        <option value="NONE">NONE</option>
                                        <option value="NEW">NEW</option>
                                        <option value="HOT">HOT</option>
                                        <option value="POPULAR">POPULAR</option>
                                    </select>
                                </div>
                            </div>
                            {/* Icon URL */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">App Icon URL</label>
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden">
                                        {formData.iconUrl ? (
                                            <img src={formData.iconUrl} alt="Icon" className="w-full h-full object-cover" />
                                        ) : <ImageIcon className="w-5 h-5 text-slate-300" />}
                                    </div>
                                    <input value={formData.iconUrl} onChange={e => setFormData({ ...formData, iconUrl: e.target.value })} type="url" className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" placeholder="https://example.com/icon.png" />
                                </div>
                                <p className="text-xs text-slate-400 mt-1">Paste a direct image URL. Leave empty for default icon.</p>
                            </div>
                            {/* App URL (Optional WebView) */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">App URL (Optional WebView)</label>
                                <input value={formData.appUrl} onChange={e => setFormData({ ...formData, appUrl: e.target.value })} type="url" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" placeholder="https://mywebapp.com" />
                                <p className="text-xs text-slate-400 mt-1">Provide a URL if you want this app to open as a Web View inside VidyaX.</p>
                            </div>
                            <button disabled={isSubmitting} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-6 md:mt-4">
                                {isSubmitting ? 'Saving...' : (editingApp ? 'Save Changes' : 'Publish App')}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
