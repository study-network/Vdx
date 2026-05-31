'use client';
import { useState } from 'react';
import { Terminal, CheckCircle2, X, Zap } from 'lucide-react';
import { parseCurl } from '@/lib/curl-parser';

interface Props {
    onImport: (data: any) => void;
    onClose: () => void;
}

export default function CurlImportModal({ onImport, onClose }: Props) {
    const [raw, setRaw] = useState('');
    const [parsed, setParsed] = useState<any>(null);
    const [error, setError] = useState('');

    const handleParse = () => {
        setError('');
        const result = parseCurl(raw);
        if (!result) { setError('Could not parse cURL command. Make sure it starts with "curl"'); return; }
        setParsed(result);
    };

    const handleImport = () => {
        if (!parsed) return;
        onImport({
            name: parsed.name,
            url: parsed.url,
            method: parsed.method,
            description: parsed.description,
            auth_type: parsed.auth_type,
            auth_config: parsed.auth_config,
            headers: parsed.headers,
            request_body: parsed.body,
            tags: [],
            is_encrypted: false,
            response_format: 'json',
        });
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-auto">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Terminal aria-hidden="true" className="w-5 h-5 text-[#000AC3]" /> Import from cURL
                    </h2>
                    <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-[#000AC3] outline-none rounded-lg p-1"><X aria-hidden="true" className="w-5 h-5" /></button>
                </div>

                <div className="p-6 space-y-4">
                    <div>
                        <label htmlFor="curl-input" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Paste cURL Command</label>
                        <textarea id="curl-input" value={raw} onChange={e => { setRaw(e.target.value); setParsed(null); setError(''); }}
                            rows={6} placeholder={'curl -X POST \'https://api.example.com/data\' \\\n  -H \'authorization: Bearer eyJ...\' \\\n  -H \'content-type: application/json\' \\\n  -d \'{"key":"value"}\''}
                            className="w-full px-4 py-3 border border-slate-200 rounded-lg text-sm font-mono bg-slate-50 outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] resize-none" />
                    </div>

                    {error && <p className="text-sm text-red-500 font-semibold">{error}</p>}

                    {!parsed && (
                        <button onClick={handleParse} disabled={!raw.trim()}
                            className="flex items-center gap-2 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold hover:bg-blue-800 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#000AC3] outline-none">
                            <Zap aria-hidden="true" className="w-4 h-4" /> Analyze cURL
                        </button>
                    )}

                    {parsed && (
                        <div className="space-y-3">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2">
                                <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-emerald-600" />
                                <span className="text-sm font-bold text-emerald-700">Parsed successfully!</span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-slate-50 rounded-lg p-3 border">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Method</p>
                                    <span className={`px-2 py-0.5 rounded text-xs font-black ${parsed.method === 'GET' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {parsed.method}
                                    </span>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-3 border">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Auth</p>
                                    <span className="text-sm font-bold text-slate-700">{parsed.auth_type === 'none' ? 'No Auth' : parsed.auth_type.toUpperCase()}</span>
                                </div>
                            </div>

                            <div className="bg-slate-50 rounded-lg p-3 border">
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Name</p>
                                <p className="text-sm font-bold text-slate-800">{parsed.name}</p>
                            </div>

                            <div className="bg-slate-50 rounded-lg p-3 border">
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">URL</p>
                                <p className="text-xs font-mono text-slate-600 break-all">{parsed.url}</p>
                            </div>

                            {Object.keys(parsed.headers).length > 0 && (
                                <div className="bg-slate-50 rounded-lg p-3 border">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Custom Headers ({Object.keys(parsed.headers).length})</p>
                                    {Object.entries(parsed.headers).map(([k, v]) => (
                                        <p key={k} className="text-xs font-mono text-slate-600"><span className="text-[#000AC3]">{k}</span>: {String(v).substring(0, 60)}...</p>
                                    ))}
                                </div>
                            )}

                            {parsed.body && (
                                <div className="bg-slate-50 rounded-lg p-3 border">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Request Body</p>
                                    <pre className="text-xs font-mono text-slate-600 whitespace-pre-wrap max-h-24 overflow-auto">
                                        {typeof parsed.body === 'object' ? JSON.stringify(parsed.body, null, 2) : parsed.body}
                                    </pre>
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button onClick={handleImport}
                                    className="flex-1 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold hover:bg-blue-800 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#000AC3] outline-none">
                                    Save to Gallery
                                </button>
                                <button onClick={() => { setParsed(null); setRaw(''); }}
                                    className="px-4 py-2.5 text-slate-500 font-semibold focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#000AC3] outline-none rounded-lg">Clear</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
