"use client"

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save, Send, Plus, Trash2, Smartphone, Users, LayoutTemplate, Link2, Bell, BookOpen, X, Loader2, Edit2, Info, BarChart3, TrendingUp, Library, Shield, Key, Eye, EyeOff, ChevronUp, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { Puzzle } from 'lucide-react';
import ApiGalleryPicker from '@/components/ApiGalleryPicker';

const MATERIAL_ICONS = [
    { label: 'Video / Batches', value: 'video_library' },
    { label: 'Play / Continue', value: 'play_lesson' },
    { label: 'Download', value: 'download' },
    { label: 'Person / Profile', value: 'person' },
    { label: 'Home', value: 'home' },
    { label: 'Book', value: 'book' },
    { label: 'Quiz / Test', value: 'assignment' },
    { label: 'Chat', value: 'chat' },
    { label: 'Star / Bookmark', value: 'star' },
];

export default function AppManageHub() {
    const { id } = useParams();
    const router = useRouter();

    const [app, setApp] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    
    // Tab State
    const [activeTab, setActiveTab] = useState<'overview' | 'batches' | 'config' | 'notifications' | 'analytics'>('overview');

    // Analytics State
    const [analytics, setAnalytics] = useState<any>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);

    // Config State
    const [apiRoutes, setApiRoutes] = useState<any[]>([]);
    const [navConfig, setNavConfig] = useState<any[]>([]);
    const [isSavingConfig, setIsSavingConfig] = useState(false);
    const [galleryPickerIdx, setGalleryPickerIdx] = useState<number | null>(null);
    const [showAuthIdx, setShowAuthIdx] = useState<number | null>(null);

    // Logic Module State
    const [modules, setModules] = useState<any[]>([]);
    const [selectedModuleId, setSelectedModuleId] = useState<string>('');
    const [isSavingModule, setIsSavingModule] = useState(false);

    // Notification State
    const [notifTitle, setNotifTitle] = useState('');
    const [notifMessage, setNotifMessage] = useState('');
    const [isSendingNotif, setIsSendingNotif] = useState(false);

    // Batches State
    const [batches, setBatches] = useState<any[]>([]);
    const [batchesLoading, setBatchesLoading] = useState(false);
    const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
    const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
    const [newBatch, setNewBatch] = useState({ title: '', description: '', instructor: '', price: '0', status: 'DRAFT', thumbnail: '', bannerImage: '' });

    useEffect(() => {
        fetchApp();
        fetchModules();
    }, [id]);

    const fetchModules = async () => {
        try {
            const res = await fetch('/api/logic-modules');
            const data = await res.json();
            if (data.success) setModules(data.data || []);
        } catch (e) { console.error(e); }
    };

    const handleSaveModule = async () => {
        setIsSavingModule(true);
        try {
            const res = await fetch(`/api/apps/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ logicModuleId: selectedModuleId || null }),
            });
            const data = await res.json();
            if (data.success) alert('Logic module updated!');
            else alert('Error: ' + data.error);
        } catch (e) { console.error(e); }
        finally { setIsSavingModule(false); }
    };

    const fetchApp = async () => {
        try {
            const res = await fetch(`/api/apps/${id}`);
            const data = await res.json();
            if (data.success && data.data) {
                setApp(data.data);
                if (data.data.apiConfig) {
                    const cfg = data.data.apiConfig;
                    if (cfg.routes && Array.isArray(cfg.routes)) {
                        setApiRoutes(cfg.routes);
                    } else {
                        const migrated: any[] = [];
                        if (cfg.batchesApi) migrated.push({ key: 'batches', url: cfg.batchesApi, responseKey: 'data', label: 'Batches List' });
                        if (cfg.myBatchesApi) migrated.push({ key: 'myBatches', url: cfg.myBatchesApi, responseKey: 'data', label: 'My Batches / Enrolled' });
                        setApiRoutes(migrated);
                    }
                }
                if (data.data.navConfig) setNavConfig(data.data.navConfig);
                if (data.data.logicModuleId) setSelectedModuleId(data.data.logicModuleId);
            } else {
                router.push('/apps');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchBatches = async () => {
        setBatchesLoading(true);
        try {
            const res = await fetch(`/api/batches?appId=${id}`);
            const data = await res.json();
            if (data.success) setBatches(data.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setBatchesLoading(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'batches') fetchBatches();
    }, [activeTab]);

    const handleAddBatch = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmittingBatch(true);
        try {
            const res = await fetch('/api/batches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...newBatch, appId: id })
            });
            const data = await res.json();
            if (data.success) {
                setIsBatchModalOpen(false);
                setNewBatch({ title: '', description: '', instructor: '', price: '0', status: 'DRAFT', thumbnail: '', bannerImage: '' });
                fetchBatches();
            } else {
                alert('Error: ' + data.error);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmittingBatch(false);
        }
    };

    const handleDeleteBatch = async (batchId: string) => {
        if (!confirm('Are you sure you want to delete this batch?')) return;
        try {
            const res = await fetch(`/api/batches/${batchId}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchBatches();
        } catch (error) {
            console.error(error);
        }
    };

    const handleSaveConfig = async () => {
        setIsSavingConfig(true);
        try {
            const res = await fetch(`/api/apps/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    apiConfig: {
                        routes: apiRoutes,
                        // Keep backward compat fields
                        batchesApi: apiRoutes.find((r: any) => r.key === 'batches')?.url || '',
                        myBatchesApi: apiRoutes.find((r: any) => r.key === 'myBatches')?.url || '',
                    },
                    navConfig
                })
            });
            const data = await res.json();
            if (data.success) {
                alert('Configuration saved successfully! Flutter app will update dynamically.');
            }
        } catch (error) {
            console.error(error);
            alert('Failed to save configuration.');
        } finally {
            setIsSavingConfig(false);
        }
    };

    const handleSendNotification = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSendingNotif(true);
        try {
            const res = await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ appId: id, title: notifTitle, message: notifMessage })
            });
            const data = await res.json();
            if (data.success) {
                alert('Notification sent successfully to this app!');
                setNotifTitle('');
                setNotifMessage('');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSendingNotif(false);
        }
    };

    const handleAddNavTab = () => {
        setNavConfig([...navConfig, { label: 'New Tab', icon: 'home' }]);
    };

    const handleRemoveNavTab = (index: number) => {
        const updated = [...navConfig];
        updated.splice(index, 1);
        setNavConfig(updated);
    };

    const handleNavChange = (index: number, field: string, value: string) => {
        const updated = [...navConfig];
        updated[index][field] = value;
        setNavConfig(updated);
    };

    if (loading) return <div className="flex items-center justify-center py-20 text-slate-500"><Loader2 className="w-6 h-6 animate-spin text-[#000AC3] mr-3" /> Loading App Hub...</div>;
    if (!app) return null;

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4 pb-4 border-b border-slate-200">
                <Link href="/apps" className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                    <ArrowLeft className="w-6 h-6 text-slate-600" />
                </Link>
                <div>
                    <div className="flex items-center gap-3">
                        <Smartphone className="w-6 h-6 text-[#000AC3]" />
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{app.title} <span className="text-slate-400 font-normal text-xl">Hub</span></h1>
                    </div>
                    <p className="text-slate-500 mt-1">Manage configuration, batches, users, and routing for this app.</p>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
                <button onClick={() => setActiveTab('overview')} className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === 'overview' ? 'border-[#000AC3] text-[#000AC3]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                    <Users className="w-4 h-4 inline-block mr-2 mb-0.5" /> Overview
                </button>
                <button onClick={() => setActiveTab('batches')} className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === 'batches' ? 'border-[#000AC3] text-[#000AC3]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                    <BookOpen className="w-4 h-4 inline-block mr-2 mb-0.5" /> Batches
                </button>
                <button onClick={() => setActiveTab('config')} className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === 'config' ? 'border-[#000AC3] text-[#000AC3]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                    <LayoutTemplate className="w-4 h-4 inline-block mr-2 mb-0.5" /> API & Nav Config
                </button>
                <button onClick={() => setActiveTab('notifications')} className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === 'notifications' ? 'border-[#000AC3] text-[#000AC3]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                    <Bell className="w-4 h-4 inline-block mr-2 mb-0.5" /> Notifications
                </button>
                <button onClick={() => { setActiveTab('analytics'); if (!analytics) fetchAnalytics(); }} className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === 'analytics' ? 'border-[#000AC3] text-[#000AC3]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                    <BarChart3 className="w-4 h-4 inline-block mr-2 mb-0.5" /> Analytics
                </button>
            </div>

            {/* Tab Contents */}
            <div className="py-4">

                {/* ========== OVERVIEW TAB ========== */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                            <p className="text-sm font-semibold text-slate-500 mb-1">Total Enrolled</p>
                            <h3 className="text-3xl font-black text-slate-900">0</h3>
                            <p className="text-xs text-slate-400 mt-2">Will sync with users table</p>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                            <p className="text-sm font-semibold text-slate-500 mb-1">Active Installs</p>
                            <h3 className="text-3xl font-black text-slate-900">{app.installs || 0}</h3>
                            <p className="text-xs text-slate-400 mt-2">Recorded installations</p>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                            <p className="text-sm font-semibold text-slate-500 mb-1">Current Version</p>
                            <h3 className="text-3xl font-black text-[#000AC3]">{app.version}</h3>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                            <p className="text-sm font-semibold text-slate-500 mb-1">Status</p>
                            <h3 className={`text-3xl font-black ${app.status === 'LIVE' ? 'text-green-600' : 'text-amber-500'}`}>{app.status}</h3>
                        </div>

                        {/* Logic Module Card */}
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm col-span-full lg:col-span-2">
                            <div className="flex items-center gap-2 mb-3">
                                <Puzzle className="w-5 h-5 text-[#000AC3]" />
                                <p className="text-sm font-semibold text-slate-500">Logic Module</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <select value={selectedModuleId} onChange={e => setSelectedModuleId(e.target.value)} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm">
                                    <option value="">No module assigned</option>
                                    {modules.map((m: any) => <option key={m.id} value={m.id}>{m.name} ({m.type})</option>)}
                                </select>
                                <button onClick={handleSaveModule} disabled={isSavingModule} className="px-4 py-2 bg-[#000AC3] text-white text-sm font-bold rounded-lg hover:bg-blue-800 disabled:opacity-50">
                                    {isSavingModule ? '...' : 'Save'}
                                </button>
                            </div>
                            {selectedModuleId && (
                                <Link href={`/modules/${selectedModuleId}`} className="text-xs text-[#000AC3] font-semibold mt-2 inline-block hover:underline">→ Edit Module Pipeline</Link>
                            )}
                        </div>
                    </div>
                )}

                {/* ========== BATCHES TAB ========== */}
                {activeTab === 'batches' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">Batches for {app.title}</h2>
                                <p className="text-sm text-slate-500">Create and manage course batches that students can enroll in.</p>
                            </div>
                            <button onClick={() => setIsBatchModalOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                                <Plus className="w-5 h-5" /> Add Batch
                            </button>
                        </div>

                        {batchesLoading ? (
                            <div className="flex items-center justify-center py-16 text-slate-500">
                                <Loader2 className="w-6 h-6 animate-spin text-[#000AC3] mr-3" /> Loading batches...
                            </div>
                        ) : batches.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-slate-200 shadow-sm text-slate-500">
                                <BookOpen className="w-12 h-12 text-slate-300 mb-4" />
                                <p>No batches created yet for this app.</p>
                                <button onClick={() => setIsBatchModalOpen(true)} className="mt-4 text-[#000AC3] font-bold hover:underline">Create your first batch</button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {batches.map((batch) => (
                                    <div key={batch.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                                        {/* Banner Image */}
                                        {batch.bannerImage ? (
                                            <img src={batch.bannerImage} alt={batch.title} className="w-full h-40 object-cover" />
                                        ) : (
                                            <div className={`h-28 flex items-center justify-center ${batch.status === 'LIVE' ? 'bg-gradient-to-br from-indigo-500 to-blue-600' : 'bg-gradient-to-br from-slate-300 to-slate-400'}`}>
                                                <BookOpen className="w-10 h-10 text-white/60" />
                                            </div>
                                        )}
                                        <div className="p-5">
                                            <div className="flex items-start justify-between mb-3">
                                                <h3 className="text-lg font-bold text-slate-900 line-clamp-1">{batch.title}</h3>
                                                <span className={`ml-2 flex-shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold border ${batch.status === 'LIVE' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                                                    {batch.status}
                                                </span>
                                            </div>
                                            <p className="text-sm text-slate-500 mb-4 line-clamp-2">{batch.description || 'No description'}</p>
                                            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                                <div>
                                                    <p className="text-xs font-semibold text-slate-400 uppercase">Instructor</p>
                                                    <p className="font-semibold text-slate-800 text-sm">{batch.instructor || '—'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs font-semibold text-slate-400 uppercase">Price</p>
                                                    <p className="font-bold text-[#000AC3] text-sm">{batch.price === '0' || !batch.price ? 'FREE' : `₹${batch.price}`}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-slate-50 border-t border-slate-100 px-5 py-2.5 flex items-center justify-between gap-3">
                                            <Link href={`/apps/${id}/batches/${batch.id}`} className="flex items-center gap-1 text-sm font-semibold text-[#000AC3] hover:text-blue-800 transition-colors"><BookOpen className="w-4 h-4" /> Manage Content</Link>
                                            <button onClick={() => handleDeleteBatch(batch.id)} className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /> Delete</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ========== CONFIG TAB ========== */}
                {activeTab === 'config' && (
                    <div className="space-y-8 max-w-4xl">
                        {/* API ROUTE BUILDER */}
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2 text-[#000AC3]">
                                        <Link2 className="w-6 h-6" />
                                        <h2 className="text-xl font-bold">API Route Builder</h2>
                                    </div>
                                    <p className="text-sm text-slate-500 mt-1">
                                        Define external API endpoints for each data source. Use <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs font-mono text-[#000AC3]">{'{batch_id}'}</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs font-mono text-[#000AC3]">{'{subject_id}'}</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs font-mono text-[#000AC3]">{'{chapter_id}'}</code> as dynamic placeholders.
                                    </p>
                                </div>
                                <button onClick={() => setApiRoutes([...apiRoutes, { key: '', url: '', responseKey: 'data', label: '' }])} className="flex items-center gap-1 px-4 py-2 bg-[#000AC3] text-white font-semibold rounded-lg hover:bg-blue-800 text-sm shadow-sm">
                                    <Plus className="w-4 h-4" /> Add Route
                                </button>
                            </div>

                            {/* Helper info */}
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                                <div className="flex gap-2 text-sm text-blue-800 mb-2 font-semibold"><Info className="w-4 h-4 mt-0.5 flex-shrink-0" /> Common Route Keys</div>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs text-blue-700">
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">batches</code> — Batch listing</span>
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">subjects</code> — Subjects in batch</span>
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">chapters</code> — Chapters in subject</span>
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">lectures</code> — Video lectures</span>
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">notes</code> — PDF notes</span>
                                    <span><code className="font-mono bg-blue-100 px-1 rounded">dpp</code> — Practice problems</span>
                                </div>
                            </div>

                            {apiRoutes.length === 0 && (
                                <div className="text-center py-8 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                                    <Link2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                    <p className="font-medium">No API routes configured</p>
                                    <p className="text-xs mt-1">📦 Using internal database for all data</p>
                                </div>
                            )}

                            {/* Route List */}
                            <div className="space-y-4">
                                {apiRoutes.map((route, idx) => (
                                    <div key={idx} className="p-4 border border-slate-200 bg-slate-50 rounded-xl space-y-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${(route.method || 'GET') === 'GET' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{route.method || 'GET'}</span>
                                                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Route #{idx + 1} {route.label && `— ${route.label}`}</span>
                                                {route.auth_type && route.auth_type !== 'none' && <Shield className="w-3.5 h-3.5 text-blue-500" />}
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <button onClick={() => setGalleryPickerIdx(idx)} className="px-2.5 py-1 bg-[#000AC3]/10 text-[#000AC3] rounded-lg text-[10px] font-bold hover:bg-[#000AC3]/20 flex items-center gap-1">
                                                    <Library className="w-3 h-3" /> Gallery
                                                </button>
                                                <button onClick={() => { const u = [...apiRoutes]; u.splice(idx, 1); setApiRoutes(u); }} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Route Key</label>
                                                <select value={route.key} onChange={(e) => { const u = [...apiRoutes]; u[idx].key = e.target.value; u[idx].label = e.target.selectedOptions[0]?.text || ''; setApiRoutes(u); }}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white text-sm">
                                                    <option value="">Select type...</option>
                                                    <option value="batches">Batches List</option>
                                                    <option value="batchDetail">Batch Detail</option>
                                                    <option value="myBatches">My Batches / Enrolled</option>
                                                    <option value="subjects">Subjects</option>
                                                    <option value="chapters">Chapters</option>
                                                    <option value="chapterDetails">Chapter Details (Combined)</option>
                                                    <option value="lectures">Lectures / Videos</option>
                                                    <option value="liveClasses">Live Classes</option>
                                                    <option value="notes">Notes / PDFs</option>
                                                    <option value="dpp">DPP / Practice</option>
                                                    <option value="custom">Custom</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Response Key</label>
                                                <input value={route.responseKey} onChange={(e) => { const u = [...apiRoutes]; u[idx].responseKey = e.target.value; setApiRoutes(u); }}
                                                    type="text" className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" placeholder="e.g. data, results" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">API URL Template</label>
                                            <input value={route.url} onChange={(e) => { const u = [...apiRoutes]; u[idx].url = e.target.value; setApiRoutes(u); }}
                                                type="text" className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm"
                                                placeholder="https://api.example.com/v1/batches/{batch_id}/subjects" />
                                        </div>
                                        <div className="grid grid-cols-3 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Method</label>
                                                <select value={route.method || 'GET'} onChange={(e) => { const u = [...apiRoutes]; u[idx].method = e.target.value; setApiRoutes(u); }}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white text-sm">
                                                    <option value="GET">GET</option><option value="POST">POST</option><option value="PUT">PUT</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Auth Type</label>
                                                <select value={route.auth_type || 'none'} onChange={(e) => { const u = [...apiRoutes]; u[idx].auth_type = e.target.value; setApiRoutes(u); }}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white text-sm">
                                                    <option value="none">No Auth</option>
                                                    <option value="bearer">Bearer Token</option>
                                                    <option value="jwt">JWT</option>
                                                    <option value="api_key">API Key</option>
                                                    <option value="custom_header">Custom Header</option>
                                                </select>
                                            </div>
                                            <div className="flex items-center gap-3 pt-5">
                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                    <input type="checkbox" checked={route.isEncrypted || false}
                                                        onChange={(e) => { const u = [...apiRoutes]; u[idx].isEncrypted = e.target.checked; setApiRoutes(u); }}
                                                        className="w-4 h-4 accent-[#000AC3]" />
                                                    <span className="text-xs font-semibold text-slate-600">Encrypted</span>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Auth Config — shown when auth is not none */}
                                        {route.auth_type && route.auth_type !== 'none' && (
                                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-2">
                                                <h4 className="text-xs font-bold text-blue-700 flex items-center gap-1"><Key className="w-3 h-3" /> Auth Config</h4>
                                                {(route.auth_type === 'bearer' || route.auth_type === 'jwt') && (
                                                    <input type="text" value={route.auth_token || ''} onChange={(e) => { const u = [...apiRoutes]; u[idx].auth_token = e.target.value; setApiRoutes(u); }}
                                                        placeholder="Paste Bearer/JWT token here..." className="w-full px-3 py-2 border border-blue-200 rounded-lg text-xs font-mono bg-white outline-none" />
                                                )}
                                                {route.auth_type === 'api_key' && (
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <input type="text" value={route.auth_header_name || ''} onChange={(e) => { const u = [...apiRoutes]; u[idx].auth_header_name = e.target.value; setApiRoutes(u); }}
                                                            placeholder="Header name (e.g. x-api-key)" className="px-3 py-2 border border-blue-200 rounded-lg text-xs bg-white" />
                                                        <input type="text" value={route.auth_key_value || ''} onChange={(e) => { const u = [...apiRoutes]; u[idx].auth_key_value = e.target.value; setApiRoutes(u); }}
                                                            placeholder="Key value" className="px-3 py-2 border border-blue-200 rounded-lg text-xs font-mono bg-white" />
                                                    </div>
                                                )}
                                                {route.auth_type === 'custom_header' && (
                                                    <textarea value={route.custom_headers || ''} onChange={(e) => { const u = [...apiRoutes]; u[idx].custom_headers = e.target.value; setApiRoutes(u); }}
                                                        rows={2} placeholder={'{"app_id":"123","platform":"3"}'} className="w-full px-3 py-2 border border-blue-200 rounded-lg text-xs font-mono bg-white" />
                                                )}
                                            </div>
                                        )}

                                        {/* POST body */}
                                        {(route.method === 'POST' || route.method === 'PUT') && (
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Payload Template (JSON)</label>
                                                <textarea value={route.payloadTemplate || ''} onChange={(e) => { const u = [...apiRoutes]; u[idx].payloadTemplate = e.target.value; setApiRoutes(u); }}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-xs whitespace-pre"
                                                    placeholder={'{\n  "batch_id": "{batch_id}"\n}'} rows={3} />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* NAV CONFIG */}
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2 text-[#000AC3]">
                                    <LayoutTemplate className="w-6 h-6" />
                                    <h2 className="text-xl font-bold">Dynamic Bottom Navigation</h2>
                                </div>
                                <button onClick={handleAddNavTab} className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 font-semibold rounded-lg hover:bg-slate-200 text-sm">
                                    <Plus className="w-4 h-4" /> Add Tab
                                </button>
                            </div>
                            
                            {navConfig.length === 0 && <p className="text-slate-500 italic">No navigation tabs configured. App will use defaults.</p>}
                            
                            <div className="space-y-3">
                                {navConfig.map((nav, idx) => (
                                    <div key={idx} className="flex items-center gap-4 p-4 border border-slate-100 bg-slate-50 rounded-lg">
                                        <div className="flex-1">
                                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Tab Label</label>
                                            <input value={nav.label} onChange={(e) => handleNavChange(idx, 'label', e.target.value)} type="text" className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" />
                                        </div>
                                        <div className="flex-1">
                                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Material Icon</label>
                                            <select value={nav.icon} onChange={(e) => handleNavChange(idx, 'icon', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white">
                                                {MATERIAL_ICONS.map(mi => (
                                                    <option key={mi.value} value={mi.value}>{mi.label} ({mi.value})</option>
                                                ))}
                                            </select>
                                        </div>
                                        <button onClick={() => handleRemoveNavTab(idx)} className="mt-5 p-2 text-slate-400 hover:text-red-500 transition-colors">
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end pt-4">
                            <button onClick={handleSaveConfig} disabled={isSavingConfig} className="flex items-center gap-2 px-8 py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow hover:bg-blue-800 disabled:opacity-50">
                                <Save className="w-5 h-5" />
                                {isSavingConfig ? 'Saving...' : 'Save Configuration'}
                            </button>
                        </div>
                    </div>
                )}

                {/* ========== NOTIFICATIONS TAB ========== */}
                {activeTab === 'notifications' && (
                    <div className="max-w-2xl bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-2 mb-6 text-[#000AC3]">
                            <Bell className="w-6 h-6" />
                            <h2 className="text-xl font-bold">Broadcast to {app.title}</h2>
                        </div>
                        <form onSubmit={handleSendNotification} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Notification Title</label>
                                <input required value={notifTitle} onChange={e => setNotifTitle(e.target.value)} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Special Discount Inside!" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Message Body</label>
                                <textarea required value={notifMessage} onChange={e => setNotifMessage(e.target.value)} rows={4} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="Write your message here..." />
                            </div>
                            <button type="submit" disabled={isSendingNotif} className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 text-white font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50 mt-4">
                                <Send className="w-5 h-5" />
                                {isSendingNotif ? 'Sending Broadcast...' : 'Send Notification'}
                            </button>
                        </form>
                    </div>
                )}

                {/* ========== ANALYTICS TAB ========== */}
                {activeTab === 'analytics' && (
                    <div className="max-w-5xl space-y-6">
                        {analyticsLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-[#000AC3] mr-3" /> Loading analytics...
                            </div>
                        ) : analytics ? (
                            <>
                                {/* Stats Grid */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center"><BookOpen className="w-5 h-5 text-blue-600" /></div>
                                            <span className="text-xs font-semibold text-slate-400 uppercase">Batches</span>
                                        </div>
                                        <p className="text-3xl font-black text-slate-900">{analytics.batchCount}</p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-emerald-600" /></div>
                                            <span className="text-xs font-semibold text-slate-400 uppercase">Enrollments</span>
                                        </div>
                                        <p className="text-3xl font-black text-slate-900">{analytics.enrollmentCount}</p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 rounded-lg bg-violet-50 flex items-center justify-center"><Users className="w-5 h-5 text-violet-600" /></div>
                                            <span className="text-xs font-semibold text-slate-400 uppercase">Users</span>
                                        </div>
                                        <p className="text-3xl font-black text-slate-900">{analytics.uniqueUserCount}</p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center"><LayoutTemplate className="w-5 h-5 text-amber-600" /></div>
                                            <span className="text-xs font-semibold text-slate-400 uppercase">Subjects</span>
                                        </div>
                                        <p className="text-3xl font-black text-slate-900">{analytics.subjectCount}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* Top Batches */}
                                    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                                        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-[#000AC3]" /> Top Batches</h3>
                                        {analytics.topBatches?.length > 0 ? (
                                            <div className="space-y-3">
                                                {analytics.topBatches.map((batch: any, idx: number) => (
                                                    <div key={batch.id} className="flex items-center gap-3">
                                                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white ${idx === 0 ? 'bg-amber-400' : idx === 1 ? 'bg-slate-400' : idx === 2 ? 'bg-orange-400' : 'bg-slate-300'}`}>{idx + 1}</span>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-semibold text-slate-800 truncate">{batch.title}</p>
                                                            <p className="text-xs text-slate-400">{batch.status}</p>
                                                        </div>
                                                        <span className="text-sm font-bold text-[#000AC3]">{batch.count} enrolled</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-slate-400 py-8 text-center">No enrollment data yet</p>
                                        )}
                                    </div>

                                    {/* Recent Enrollments */}
                                    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                                        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2"><Users className="w-5 h-5 text-emerald-600" /> Recent Enrollments</h3>
                                        {analytics.recentEnrollments?.length > 0 ? (
                                            <div className="space-y-3 max-h-72 overflow-y-auto">
                                                {analytics.recentEnrollments.map((e: any, idx: number) => (
                                                    <div key={idx} className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0">
                                                        <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center">
                                                            <span className="text-xs font-bold text-emerald-600">{e.userId?.slice(0, 2)?.toUpperCase() || '?'}</span>
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-medium text-slate-700 truncate">{e.batch?.title || 'Unknown batch'}</p>
                                                            <p className="text-xs text-slate-400">{e.userId?.slice(0, 12)}...</p>
                                                        </div>
                                                        <span className="text-xs text-slate-400">{new Date(e.enrolledAt).toLocaleDateString()}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-slate-400 py-8 text-center">No enrollments yet</p>
                                        )}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <p className="text-center text-slate-400 py-10">Failed to load analytics</p>
                        )}
                    </div>
                )}
            </div>

            {/* ========== ADD BATCH MODAL ========== */}
            {isBatchModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
                        <button onClick={() => setIsBatchModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-1">Create New Batch</h2>
                        <p className="text-sm text-slate-500 mb-5">This batch will be linked to <strong>{app.title}</strong></p>
                        <form onSubmit={handleAddBatch} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Batch Title *</label>
                                <input required value={newBatch.title} onChange={e => setNewBatch({ ...newBatch, title: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. JEE 2025 Complete Batch" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                                <textarea value={newBatch.description} onChange={e => setNewBatch({ ...newBatch, description: e.target.value })} rows={3} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="Brief info about this batch..." />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Instructor</label>
                                    <input value={newBatch.instructor} onChange={e => setNewBatch({ ...newBatch, instructor: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Alakh Pandey" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Price (₹)</label>
                                    <input value={newBatch.price} onChange={e => setNewBatch({ ...newBatch, price: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="0 for FREE" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Banner Image URL</label>
                                <input value={newBatch.bannerImage} onChange={e => setNewBatch({ ...newBatch, bannerImage: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="https://example.com/banner.jpg" />
                                {newBatch.bannerImage && <img src={newBatch.bannerImage} alt="Preview" className="mt-2 w-full h-32 object-cover rounded-lg border border-slate-200" />}
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Status</label>
                                <select value={newBatch.status} onChange={e => setNewBatch({ ...newBatch, status: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                    <option value="DRAFT">DRAFT</option>
                                    <option value="LIVE">LIVE</option>
                                </select>
                            </div>
                            <button disabled={isSubmittingBatch} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-4">
                                {isSubmittingBatch ? 'Creating...' : 'Create Batch'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
            {/* Gallery Picker Modal */}
            {galleryPickerIdx !== null && (
                <ApiGalleryPicker
                    filterTag={apiRoutes[galleryPickerIdx]?.key || ''}
                    onClose={() => setGalleryPickerIdx(null)}
                    onSelect={(api) => {
                        const u = [...apiRoutes];
                        const idx = galleryPickerIdx;
                        u[idx].url = api.url;
                        u[idx].method = api.method || 'GET';
                        if (api.auth_type && api.auth_type !== 'none') {
                            u[idx].auth_type = api.auth_type;
                            if (api.auth_config?.token) u[idx].auth_token = api.auth_config.token;
                            if (api.auth_config?.api_key) { u[idx].auth_key_value = api.auth_config.api_key; u[idx].auth_header_name = api.auth_config.header_name; }
                        }
                        if (api.headers && Object.keys(api.headers).length > 0) {
                            u[idx].custom_headers = JSON.stringify(api.headers);
                            if (!u[idx].auth_type || u[idx].auth_type === 'none') u[idx].auth_type = 'custom_header';
                        }
                        if (api.request_body) u[idx].payloadTemplate = JSON.stringify(api.request_body, null, 2);
                        u[idx].isEncrypted = api.is_encrypted;
                        if (!u[idx].label) u[idx].label = api.name;
                        setApiRoutes(u);
                        setGalleryPickerIdx(null);
                    }}
                />
            )}
        </div>
    );

    async function fetchAnalytics() {
        setAnalyticsLoading(true);
        try {
            const res = await fetch(`/api/analytics?appId=${id}`);
            const data = await res.json();
            if (data.success) setAnalytics(data.data);
        } catch (e) { console.error(e); }
        finally { setAnalyticsLoading(false); }
    }
}
