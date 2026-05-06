'use client';

import { useState, useEffect } from 'react';
import {
    Library, Plus, Trash2, Loader2, RefreshCw, Save, TestTube,
    Shield, Key, Globe, Tag, Lock, Clock, Zap, Terminal,
    CheckCircle2, XCircle, Eye, EyeOff, Copy, Search, X
} from 'lucide-react';
import CurlImportModal from '@/components/CurlImportModal';

const AUTH_TYPES = [
    { value: 'none', label: 'No Auth', icon: Globe },
    { value: 'api_key', label: 'API Key', icon: Key },
    { value: 'bearer', label: 'Bearer', icon: Shield },
    { value: 'jwt', label: 'JWT', icon: Lock },
    { value: 'custom_header', label: 'Custom', icon: Tag },
];

const TAG_PRESETS = ['batches', 'video', 'video-fallback', 'content', 'auth', 'subjects', 'lectures', 'drm', 'proxy'];

interface ApiEntry {
    id: string; name: string; url: string; method: string; tags: string[];
    auth_type: string; auth_config: any; headers: any; request_body: any;
    is_encrypted: boolean; response_format: string; description: string;
    last_tested_at: string | null; last_test_status: string | null;
    last_test_latency_ms: number | null; last_test_response: any;
    created_at: string; updated_at: string;
}

export default function ApiGalleryPage() {
    const [apis, setApis] = useState<ApiEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState('');
    const [filterTag, setFilterTag] = useState('');
    const [testingId, setTestingId] = useState<string | null>(null);
    const [viewResponseId, setViewResponseId] = useState<string | null>(null);
    const [showSecret, setShowSecret] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);
    const [showCurlImport, setShowCurlImport] = useState(false);

    const [form, setForm] = useState({
        name: '', url: '', method: 'GET', tags: [] as string[], auth_type: 'none',
        auth_config: {} as Record<string, string>, headers: {} as Record<string, string>,
        request_body: null as any, is_encrypted: false,
        response_format: 'json', description: '', customTag: '',
    });

    const fetchApis = async () => {
        try {
            const url = filterTag ? `/api/api-gallery?tag=${filterTag}` : '/api/api-gallery';
            const res = await fetch(url);
            const json = await res.json();
            if (json.success) setApis(json.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchApis(); }, [filterTag]);

    const handleSubmit = async () => {
        if (!form.name || !form.url) return;
        setSaving(true);
        try {
            const payload = { ...form, customTag: undefined, request_body: form.request_body || undefined };
            const method = editId ? 'PUT' : 'POST';
            const body = editId ? { ...payload, id: editId } : payload;
            const res = await fetch('/api/api-gallery', {
                method, headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const json = await res.json();
            if (json.success) {
                resetForm();
                fetchApis();
            }
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const resetForm = () => {
        setShowForm(false); setEditId(null);
        setForm({ name: '', url: '', method: 'GET', tags: [], auth_type: 'none', auth_config: {}, headers: {}, request_body: null, is_encrypted: false, response_format: 'json', description: '', customTag: '' });
    };

    const deleteApi = async (id: string) => {
        if (!confirm('Remove this API from gallery?')) return;
        await fetch(`/api/api-gallery?id=${id}`, { method: 'DELETE' });
        fetchApis();
    };

    const testApi = async (api: ApiEntry) => {
        setTestingId(api.id);
        try {
            const start = Date.now();
            const headers: Record<string, string> = { 'Accept': 'application/json' };
            if (api.auth_type === 'bearer' || api.auth_type === 'jwt') {
                headers['Authorization'] = `Bearer ${api.auth_config?.token || ''}`;
            } else if (api.auth_type === 'api_key') {
                headers[api.auth_config?.header_name || 'x-api-key'] = api.auth_config?.api_key || '';
            }
            const res = await fetch(api.url, { headers, signal: AbortSignal.timeout(15000) });
            const latency = Date.now() - start;
            const ct = res.headers.get('content-type') || '';
            let body: any;
            try { body = await res.json(); } catch { body = await res.text().catch(() => 'No body'); }

            const status = res.ok ? 'healthy' : 'error';
            const truncatedResponse = typeof body === 'object'
                ? JSON.parse(JSON.stringify(body).substring(0, 5000))
                : { raw: String(body).substring(0, 2000) };

            await fetch('/api/api-gallery', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: api.id,
                    last_tested_at: new Date().toISOString(),
                    last_test_status: status,
                    last_test_latency_ms: latency,
                    last_test_response: truncatedResponse,
                    is_encrypted: typeof body === 'object' && typeof body?.data === 'string' && /^[0-9a-f]{16,}:[0-9a-f]{32,}$/i.test(body.data),
                }),
            });
            fetchApis();
        } catch (e: any) {
            await fetch('/api/api-gallery', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: api.id, last_tested_at: new Date().toISOString(), last_test_status: 'error', last_test_response: { error: e.message } }),
            });
            fetchApis();
        }
        finally { setTestingId(null); }
    };

    const editApi = (api: ApiEntry) => {
        setEditId(api.id);
        setForm({ name: api.name, url: api.url, method: api.method || 'GET', tags: api.tags || [], auth_type: api.auth_type, auth_config: api.auth_config || {}, headers: api.headers || {}, request_body: api.request_body || null, is_encrypted: api.is_encrypted, response_format: api.response_format, description: api.description, customTag: '' });
        setShowForm(true);
    };

    const toggleTag = (tag: string) => {
        setForm(f => ({ ...f, tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag] }));
    };

    const addCustomTag = () => {
        if (form.customTag.trim() && !form.tags.includes(form.customTag.trim())) {
            setForm(f => ({ ...f, tags: [...f.tags, f.customTag.trim()], customTag: '' }));
        }
    };

    const filtered = apis.filter(a => {
        if (search && !a.name.toLowerCase().includes(search.toLowerCase()) && !a.url.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
    });

    const copyUrl = (url: string) => { navigator.clipboard.writeText(url); };

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Loading API Gallery...</span>
        </div>
    );

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <Library className="w-8 h-8 text-[#000AC3]" /> API Gallery
                    </h1>
                    <p className="text-slate-500 mt-1">Save, test, and manage all your APIs in one place</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => { setLoading(true); fetchApis(); }}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={() => setShowCurlImport(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg font-bold text-sm hover:bg-slate-700">
                        <Terminal className="w-4 h-4" /> Import cURL
                    </button>
                    <button onClick={() => { resetForm(); setShowForm(true); }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                        <Plus className="w-5 h-5" /> Add API
                    </button>
                </div>
            </div>

            {/* Search + Filter */}
            <div className="flex items-center gap-3">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)}
                        placeholder="Search APIs..." className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                </div>
                <div className="flex gap-1.5 flex-wrap">
                    <button onClick={() => setFilterTag('')}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${!filterTag ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                        All
                    </button>
                    {TAG_PRESETS.slice(0, 6).map(tag => (
                        <button key={tag} onClick={() => setFilterTag(filterTag === tag ? '' : tag)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${filterTag === tag ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                            {tag}
                        </button>
                    ))}
                </div>
            </div>

            {/* Add/Edit Form */}
            {showForm && (
                <div className="bg-white rounded-xl border-2 border-[#000AC3]/20 shadow-lg p-6 space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-800">{editId ? 'Edit API' : 'Add New API'}</h2>
                        <select value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold bg-white">
                            <option value="GET">GET</option>
                            <option value="POST">POST</option>
                            <option value="PUT">PUT</option>
                            <option value="PATCH">PATCH</option>
                            <option value="DELETE">DELETE</option>
                        </select>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Name</label>
                            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                placeholder="Delta Study Batches API" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">URL</label>
                            <input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })}
                                placeholder="https://api.example.com/v1/data" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Description</label>
                        <input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                            placeholder="What does this API do?" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none" />
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Tags</label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {TAG_PRESETS.map(tag => (
                                <button key={tag} onClick={() => toggleTag(tag)}
                                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${form.tags.includes(tag) ? 'bg-[#000AC3] text-white scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                    {tag}
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input value={form.customTag} onChange={e => setForm({ ...form, customTag: e.target.value })}
                                onKeyDown={e => e.key === 'Enter' && addCustomTag()}
                                placeholder="Custom tag..." className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm flex-1" />
                            <button onClick={addCustomTag} className="px-3 py-1.5 bg-slate-100 rounded-lg text-sm font-bold text-slate-600"><Plus className="w-4 h-4" /></button>
                        </div>
                    </div>

                    {/* Auth + Encryption */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Auth Type</label>
                            <select value={form.auth_type} onChange={e => setForm({ ...form, auth_type: e.target.value })}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none bg-white">
                                {AUTH_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </select>
                        </div>
                        <div className="flex items-end gap-3">
                            <label className="flex items-center gap-2 cursor-pointer px-4 py-2.5 border border-slate-200 rounded-lg">
                                <input type="checkbox" checked={form.is_encrypted} onChange={e => setForm({ ...form, is_encrypted: e.target.checked })} className="accent-[#000AC3]" />
                                <span className="text-sm font-semibold text-slate-700">Encrypted Response</span>
                            </label>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Response Format</label>
                            <select value={form.response_format} onChange={e => setForm({ ...form, response_format: e.target.value })}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none bg-white">
                                <option value="json">JSON</option>
                                <option value="xml">XML</option>
                                <option value="text">Plain Text</option>
                            </select>
                        </div>
                    </div>

                    {/* Auth Config */}
                    {form.auth_type !== 'none' && (
                        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                            <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2"><Key className="w-4 h-4 text-[#000AC3]" /> Auth Config</h3>
                            {(form.auth_type === 'bearer' || form.auth_type === 'jwt') ? (
                                <div className="relative">
                                    <input type={showSecret ? 'text' : 'password'} value={form.auth_config.token || ''}
                                        onChange={e => setForm({ ...form, auth_config: { ...form.auth_config, token: e.target.value } })}
                                        placeholder="Enter token..." className="w-full px-4 py-2.5 pr-12 border border-slate-200 rounded-lg text-sm font-mono outline-none" />
                                    <button onClick={() => setShowSecret(!showSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                                        {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            ) : form.auth_type === 'api_key' ? (
                                <div className="grid grid-cols-2 gap-3">
                                    <input value={form.auth_config.header_name || ''} onChange={e => setForm({ ...form, auth_config: { ...form.auth_config, header_name: e.target.value } })}
                                        placeholder="Header (e.g. x-api-key)" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                                    <input type={showSecret ? 'text' : 'password'} value={form.auth_config.api_key || ''}
                                        onChange={e => setForm({ ...form, auth_config: { ...form.auth_config, api_key: e.target.value } })}
                                        placeholder="Key value" className="px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono" />
                                </div>
                            ) : null}
                        </div>
                    )}

                    <div className="flex items-center gap-3 pt-2">
                        <button onClick={handleSubmit} disabled={saving || !form.name || !form.url}
                            className="flex items-center gap-2 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 disabled:opacity-50">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Saving...' : editId ? 'Update API' : 'Save to Gallery'}
                        </button>
                        <button onClick={resetForm} className="px-4 py-2 text-slate-500 font-semibold">Cancel</button>
                    </div>
                </div>
            )}

            {/* API Cards Grid */}
            {filtered.length === 0 && !showForm ? (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-16 text-center">
                    <Library className="w-14 h-14 mx-auto mb-4 text-slate-200" />
                    <h3 className="text-lg font-bold text-slate-700">No APIs in Gallery</h3>
                    <p className="text-sm text-slate-500 mt-1 mb-6">Save your APIs here for quick access when configuring apps</p>
                    <button onClick={() => setShowForm(true)}
                        className="px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800">
                        <Plus className="w-4 h-4 inline mr-2" /> Add Your First API
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filtered.map(api => (
                        <div key={api.id} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
                            {/* Card Header */}
                            <div className="p-5 pb-3">
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${(api.method||'GET') === 'GET' ? 'bg-emerald-100 text-emerald-700' : (api.method||'GET') === 'POST' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>{api.method || 'GET'}</span>
                                        <h3 className="font-bold text-slate-800 text-base truncate">{api.name}</h3>
                                    </div>
                                    <div className="flex items-center gap-1 ml-2 shrink-0">
                                        {api.is_encrypted && <Lock className="w-3.5 h-3.5 text-amber-500" />}
                                        {api.last_test_status === 'healthy'
                                            ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                            : api.last_test_status === 'error'
                                                ? <XCircle className="w-4 h-4 text-red-500" />
                                                : <Clock className="w-4 h-4 text-slate-300" />}
                                    </div>
                                </div>
                                <p className="text-xs text-slate-500 font-mono truncate mb-2" title={api.url}>{api.url}</p>
                                {api.description && <p className="text-xs text-slate-400 mb-2 line-clamp-2">{api.description}</p>}

                                {/* Tags */}
                                <div className="flex flex-wrap gap-1 mb-3">
                                    {(api.tags || []).map(tag => (
                                        <span key={tag} className="px-2 py-0.5 bg-[#000AC3]/10 text-[#000AC3] rounded-full text-[10px] font-bold">{tag}</span>
                                    ))}
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${api.auth_type === 'none' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700'}`}>
                                        {AUTH_TYPES.find(t => t.value === api.auth_type)?.label}
                                    </span>
                                </div>

                                {/* Test Stats */}
                                {api.last_tested_at && (
                                    <div className="flex items-center gap-3 text-[10px] text-slate-400">
                                        <span>Tested {new Date(api.last_tested_at).toLocaleDateString()}</span>
                                        {api.last_test_latency_ms && <span className="flex items-center gap-0.5"><Zap className="w-3 h-3" />{api.last_test_latency_ms}ms</span>}
                                    </div>
                                )}
                            </div>

                            {/* Card Actions */}
                            <div className="border-t border-slate-100 px-4 py-3 flex items-center gap-2 bg-slate-50/50">
                                <button onClick={() => testApi(api)} disabled={testingId === api.id}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-200 disabled:opacity-50">
                                    {testingId === api.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <TestTube className="w-3 h-3" />}
                                    Test
                                </button>
                                {api.last_test_response && (
                                    <button onClick={() => setViewResponseId(viewResponseId === api.id ? null : api.id)}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-100 text-purple-700 rounded-lg text-xs font-bold hover:bg-purple-200">
                                        <Eye className="w-3 h-3" /> Response
                                    </button>
                                )}
                                <button onClick={() => copyUrl(api.url)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200">
                                    <Copy className="w-3 h-3" />
                                </button>
                                <button onClick={() => editApi(api)}
                                    className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200 ml-auto">
                                    Edit
                                </button>
                                <button onClick={() => deleteApi(api.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Response Viewer */}
                            {viewResponseId === api.id && api.last_test_response && (
                                <div className="border-t border-slate-200 p-4 bg-slate-900 max-h-64 overflow-auto">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase">Cached Response</span>
                                        <button onClick={() => setViewResponseId(null)} className="text-slate-500 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                                    </div>
                                    <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap break-all">
                                        {JSON.stringify(api.last_test_response, null, 2)}
                                    </pre>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-blue-800 mb-1">📚 How API Gallery Works</h3>
                <ul className="text-xs text-blue-700 space-y-1">
                    <li>• <strong>Save APIs</strong> with name, URL, auth config, and tags for quick access</li>
                    <li>• <strong>Test APIs</strong> directly — response is cached and shown with field details</li>
                    <li>• <strong>Tag APIs</strong> (batches, video, content) to filter and pick them when configuring apps</li>
                    <li>• <strong>Auto-detect encryption</strong> — test reveals if response is AES-GCM encrypted</li>
                    <li>• <strong>Pick from gallery</strong> when setting up batch APIs in app config</li>
                </ul>
            </div>

            {showCurlImport && (
                <CurlImportModal
                    onClose={() => setShowCurlImport(false)}
                    onImport={async (data) => {
                        try {
                            const res = await fetch('/api/api-gallery', {
                                method: 'POST', headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(data),
                            });
                            const json = await res.json();
                            if (json.success) { setShowCurlImport(false); fetchApis(); }
                        } catch (e) { console.error(e); }
                    }}
                />
            )}
        </div>
    );
}
