'use client';
import { useState, useEffect } from 'react';
import { Library, Search, X, CheckCircle2, Zap, Shield, Lock } from 'lucide-react';

interface ApiEntry {
    id: string; name: string; url: string; method: string; tags: string[];
    auth_type: string; auth_config: Record<string, unknown> | null; headers: Record<string, string> | null; request_body: Record<string, unknown> | string | null;
    is_encrypted: boolean; last_test_status: string | null;
    last_test_latency_ms: number | null;
}

interface Props {
    onSelect: (api: ApiEntry) => void;
    onClose: () => void;
    filterTag?: string;
}

export default function ApiGalleryPicker({ onSelect, onClose, filterTag }: Props) {
    const [apis, setApis] = useState<ApiEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [activeTag, setActiveTag] = useState(filterTag || '');

    useEffect(() => {
        const url = activeTag ? `/api/api-gallery?tag=${activeTag}` : '/api/api-gallery';
        fetch(url).then(r => r.json()).then(d => { if (d.success) setApis(d.data || []); }).finally(() => setLoading(false));
    }, [activeTag]);

    const filtered = apis.filter(a =>
        !search || a.name.toLowerCase().includes(search.toLowerCase()) || a.url.toLowerCase().includes(search.toLowerCase())
    );

    const tags = ['batches', 'subjects', 'lectures', 'notes', 'content', 'video', 'auth', 'drm'];

    return (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl max-h-[85vh] flex flex-col">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Library aria-hidden="true" className="w-5 h-5 text-[#000AC3]" /> Pick from API Gallery
                    </h2>
                    <button onClick={onClose} aria-label="Close" title="Close" className="text-slate-400 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-[#000AC3] outline-none rounded-md"><X aria-hidden="true" className="w-5 h-5" /></button>
                </div>

                <div className="px-5 py-3 border-b border-slate-50 shrink-0 space-y-3">
                    <div className="relative">
                        <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input value={search} onChange={e => setSearch(e.target.value)}
                            aria-label="Search APIs"
                            placeholder="Search APIs..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#000AC3]/20" />
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                        <button onClick={() => setActiveTag('')}
                            aria-pressed={!activeTag}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold focus-visible:ring-2 focus-visible:ring-[#000AC3] outline-none ${!activeTag ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-500'}`}>All</button>
                        {tags.map(t => (
                            <button key={t} onClick={() => setActiveTag(activeTag === t ? '' : t)}
                                aria-pressed={activeTag === t}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold focus-visible:ring-2 focus-visible:ring-[#000AC3] outline-none ${activeTag === t ? 'bg-[#000AC3] text-white' : 'bg-slate-100 text-slate-500'}`}>{t}</button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-2">
                    {loading ? (
                        <div className="py-12 text-center text-slate-400 text-sm">Loading gallery...</div>
                    ) : filtered.length === 0 ? (
                        <div className="py-12 text-center text-slate-400">
                            <Library aria-hidden="true" className="w-10 h-10 mx-auto mb-2 text-slate-200" />
                            <p className="text-sm font-semibold">No APIs found</p>
                            <p className="text-xs mt-1">Add APIs to your gallery first</p>
                        </div>
                    ) : filtered.map(api => (
                        <button key={api.id} onClick={() => onSelect(api)}
                            className="w-full text-left p-4 border border-slate-200 rounded-xl hover:border-[#000AC3]/40 hover:bg-[#000AC3]/5 transition-all group focus-visible:ring-2 focus-visible:ring-[#000AC3] outline-none">
                            <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${(api.method || 'GET') === 'GET' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {api.method || 'GET'}
                                    </span>
                                    <h3 className="font-bold text-slate-800 text-sm">{api.name}</h3>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {api.is_encrypted && <Lock aria-hidden="true" className="w-3 h-3 text-amber-500" />}
                                    {api.auth_type !== 'none' && <Shield aria-hidden="true" className="w-3 h-3 text-blue-500" />}
                                    {api.last_test_status === 'healthy' && <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 text-emerald-500" />}
                                    {api.last_test_latency_ms && <span className="text-[10px] text-slate-400 flex items-center gap-0.5"><Zap aria-hidden="true" className="w-2.5 h-2.5" />{api.last_test_latency_ms}ms</span>}
                                </div>
                            </div>
                            <p className="text-xs font-mono text-slate-500 truncate">{api.url}</p>
                            <div className="flex gap-1 mt-2">
                                {(api.tags || []).slice(0, 4).map(t => (
                                    <span key={t} className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[9px] font-bold">{t}</span>
                                ))}
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${api.auth_type === 'none' ? 'bg-slate-50 text-slate-400' : 'bg-amber-50 text-amber-600'}`}>
                                    {api.auth_type === 'none' ? 'No Auth' : api.auth_type}
                                </span>
                            </div>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
