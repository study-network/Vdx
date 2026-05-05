'use client';

import { useState, useEffect } from 'react';
import {
    Plug2, Plus, Trash2, Loader2, RefreshCw, Save, TestTube,
    Shield, Key, Globe, ArrowRight, ChevronDown, ChevronUp,
    CheckCircle2, XCircle, AlertTriangle, Eye, EyeOff
} from 'lucide-react';

const AUTH_TYPES = [
    { value: 'none', label: 'No Auth', desc: 'Public API, no authentication needed' },
    { value: 'api_key', label: 'API Key', desc: 'Send key via header or query param' },
    { value: 'bearer', label: 'Bearer Token', desc: 'Authorization: Bearer <token>' },
    { value: 'jwt', label: 'JWT Token', desc: 'JSON Web Token authentication' },
    { value: 'custom_header', label: 'Custom Headers', desc: 'Custom key-value headers' },
];

interface Connector {
    id: string;
    name: string;
    slug: string;
    base_url: string;
    auth_type: string;
    auth_config: any;
    health_endpoint: string | null;
    field_mappings: any;
    is_active: boolean;
    last_health_status: string | null;
    last_health_check: string | null;
    created_at: string;
}

export default function ApiConnectorPage() {
    const [connectors, setConnectors] = useState<Connector[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<any>(null);
    const [testLoading, setTestLoading] = useState(false);

    // Form state
    const [formData, setFormData] = useState({
        name: '', base_url: '', auth_type: 'none', health_endpoint: '',
        auth_config: {} as Record<string, string>,
        field_mappings: {} as Record<string, string>,
    });
    const [newFieldFrom, setNewFieldFrom] = useState('');
    const [newFieldTo, setNewFieldTo] = useState('');
    const [showSecret, setShowSecret] = useState(false);

    const fetchConnectors = async () => {
        try {
            const res = await fetch('/api/connectors');
            const json = await res.json();
            if (json.success) setConnectors(json.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchConnectors(); }, []);

    const handleSubmit = async () => {
        if (!formData.name || !formData.base_url) return;
        setSaving(true);
        try {
            const res = await fetch('/api/connectors', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const json = await res.json();
            if (json.success) {
                setShowForm(false);
                setFormData({ name: '', base_url: '', auth_type: 'none', health_endpoint: '', auth_config: {}, field_mappings: {} });
                fetchConnectors();
            }
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const deleteConnector = async (id: string) => {
        if (!confirm('Delete this API connector?')) return;
        try {
            await fetch(`/api/connectors?id=${id}`, { method: 'DELETE' });
            fetchConnectors();
        } catch (e) { console.error(e); }
    };

    const toggleActive = async (connector: Connector) => {
        try {
            await fetch('/api/connectors', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: connector.id, is_active: !connector.is_active }),
            });
            fetchConnectors();
        } catch (e) { console.error(e); }
    };

    const updateFieldMappings = async (connector: Connector, mappings: Record<string, string>) => {
        try {
            await fetch('/api/connectors', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: connector.id, field_mappings: mappings }),
            });
            fetchConnectors();
        } catch (e) { console.error(e); }
    };

    const testEndpoint = async (url: string) => {
        setTestLoading(true);
        setTestResult(null);
        try {
            const start = Date.now();
            const res = await fetch(url);
            const latency = Date.now() - start;
            const ct = res.headers.get('content-type') || '';
            let body: any;
            if (ct.includes('json')) {
                body = await res.json();
            } else {
                body = await res.text();
            }
            setTestResult({
                status: res.status,
                latency,
                isJson: ct.includes('json'),
                body: typeof body === 'string' ? body.substring(0, 500) : body,
                fields: typeof body === 'object' && body !== null ? Object.keys(body) : [],
            });
        } catch (e: any) {
            setTestResult({ error: e.message });
        }
        finally { setTestLoading(false); }
    };

    const addFieldMapping = () => {
        if (!newFieldFrom || !newFieldTo) return;
        setFormData({
            ...formData,
            field_mappings: { ...formData.field_mappings, [newFieldFrom]: newFieldTo }
        });
        setNewFieldFrom('');
        setNewFieldTo('');
    };

    const removeFieldMapping = (key: string) => {
        const updated = { ...formData.field_mappings };
        delete updated[key];
        setFormData({ ...formData, field_mappings: updated });
    };

    const statusBadge = (status: string | null) => {
        if (!status) return 'bg-slate-100 text-slate-500';
        if (status === 'healthy') return 'bg-emerald-100 text-emerald-700';
        if (status === 'promo') return 'bg-amber-100 text-amber-700';
        return 'bg-red-100 text-red-700';
    };

    if (loading) return (
        <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#000AC3] mr-3" />
            <span className="text-slate-500 font-semibold">Loading connectors...</span>
        </div>
    );

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <Plug2 className="w-8 h-8 text-[#000AC3]" /> API Connector
                    </h1>
                    <p className="text-slate-500 mt-1">Connect any external API, manage auth tokens, and map response fields</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => { setLoading(true); fetchConnectors(); }}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={() => setShowForm(!showForm)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                        <Plus className="w-5 h-5" /> Add Connector
                    </button>
                </div>
            </div>

            {/* New Connector Form */}
            {showForm && (
                <div className="bg-white rounded-xl border-2 border-[#000AC3]/20 shadow-lg p-6 space-y-5">
                    <h2 className="text-lg font-bold text-slate-800">New API Connector</h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Name</label>
                            <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Delta Study API" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Base URL</label>
                            <input value={formData.base_url} onChange={e => setFormData({ ...formData, base_url: e.target.value })}
                                placeholder="https://api.example.com/v1" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Auth Type</label>
                            <select value={formData.auth_type} onChange={e => setFormData({ ...formData, auth_type: e.target.value })}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none bg-white">
                                {AUTH_TYPES.map(t => (
                                    <option key={t.value} value={t.value}>{t.label} — {t.desc}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Health Check Endpoint</label>
                            <input value={formData.health_endpoint} onChange={e => setFormData({ ...formData, health_endpoint: e.target.value })}
                                placeholder="/health or /ping" className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] outline-none" />
                        </div>
                    </div>

                    {/* Auth Config */}
                    {formData.auth_type !== 'none' && (
                        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                            <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                                <Key className="w-4 h-4 text-[#000AC3]" /> Authentication Config
                            </h3>
                            {formData.auth_type === 'bearer' || formData.auth_type === 'jwt' ? (
                                <div className="relative">
                                    <input
                                        type={showSecret ? 'text' : 'password'}
                                        value={formData.auth_config.token || ''}
                                        onChange={e => setFormData({ ...formData, auth_config: { ...formData.auth_config, token: e.target.value } })}
                                        placeholder="Enter token..."
                                        className="w-full px-4 py-2.5 pr-12 border border-slate-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-[#000AC3]/20 outline-none"
                                    />
                                    <button onClick={() => setShowSecret(!showSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                        {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            ) : formData.auth_type === 'api_key' ? (
                                <div className="grid grid-cols-2 gap-3">
                                    <input value={formData.auth_config.header_name || ''}
                                        onChange={e => setFormData({ ...formData, auth_config: { ...formData.auth_config, header_name: e.target.value } })}
                                        placeholder="Header name (e.g. x-api-key)" className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                                    <div className="relative">
                                        <input type={showSecret ? 'text' : 'password'} value={formData.auth_config.api_key || ''}
                                            onChange={e => setFormData({ ...formData, auth_config: { ...formData.auth_config, api_key: e.target.value } })}
                                            placeholder="API key value" className="w-full px-3 py-2 pr-10 border border-slate-200 rounded-lg text-sm font-mono" />
                                        <button onClick={() => setShowSecret(!showSecret)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                                            {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500">Add custom key-value pairs in the field mappings section below</p>
                            )}
                        </div>
                    )}

                    {/* Field Mappings */}
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                        <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                            <ArrowRight className="w-4 h-4 text-[#000AC3]" /> Field Mappings
                        </h3>
                        <p className="text-xs text-slate-500 mb-3">Map external API field names to VidyaX internal fields</p>

                        {/* Existing mappings */}
                        {Object.entries(formData.field_mappings).map(([from, to]) => (
                            <div key={from} className="flex items-center gap-2 mb-2">
                                <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-mono flex-1">{from}</span>
                                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="px-3 py-1.5 bg-[#000AC3]/10 border border-[#000AC3]/20 rounded-lg text-sm font-mono flex-1 text-[#000AC3]">{to as string}</span>
                                <button onClick={() => removeFieldMapping(from)} className="p-1 text-slate-400 hover:text-red-500">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}

                        {/* Add new mapping */}
                        <div className="flex items-center gap-2 mt-2">
                            <input value={newFieldFrom} onChange={e => setNewFieldFrom(e.target.value)}
                                placeholder="External field (e.g. courseId)" className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono flex-1" />
                            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                            <input value={newFieldTo} onChange={e => setNewFieldTo(e.target.value)}
                                placeholder="VidyaX field (e.g. batchId)" className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono flex-1" />
                            <button onClick={addFieldMapping} disabled={!newFieldFrom || !newFieldTo}
                                className="px-3 py-1.5 bg-[#000AC3] text-white rounded-lg text-sm font-bold disabled:opacity-30">
                                <Plus className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                        <button onClick={handleSubmit} disabled={saving || !formData.name || !formData.base_url}
                            className="flex items-center gap-2 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 disabled:opacity-50">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {saving ? 'Saving...' : 'Save Connector'}
                        </button>
                        <button onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-500 font-semibold">Cancel</button>
                    </div>
                </div>
            )}

            {/* Connector Cards */}
            {connectors.length === 0 && !showForm ? (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-16 text-center">
                    <Plug2 className="w-14 h-14 mx-auto mb-4 text-slate-200" />
                    <h3 className="text-lg font-bold text-slate-700">No API Connectors Yet</h3>
                    <p className="text-sm text-slate-500 mt-1 mb-6">Add external APIs to connect with your VidyaX platform</p>
                    <button onClick={() => setShowForm(true)}
                        className="px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800">
                        <Plus className="w-4 h-4 inline mr-2" /> Add Your First Connector
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    {connectors.map(connector => (
                        <div key={connector.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            {/* Header Row */}
                            <div className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 transition-colors"
                                onClick={() => setExpandedId(expandedId === connector.id ? null : connector.id)}>
                                <div className="flex items-center gap-4">
                                    <div className={`w-3 h-3 rounded-full ${connector.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                    <div>
                                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                            {connector.name}
                                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${statusBadge(connector.last_health_status)}`}>
                                                {(connector.last_health_status || 'unknown').toUpperCase()}
                                            </span>
                                        </h3>
                                        <p className="text-xs text-slate-500 font-mono mt-0.5">{connector.base_url}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${connector.auth_type === 'none' ? 'bg-slate-100 text-slate-500' : 'bg-blue-100 text-blue-700'}`}>
                                        {AUTH_TYPES.find(t => t.value === connector.auth_type)?.label || connector.auth_type}
                                    </span>
                                    <span className="text-xs text-slate-400">{Object.keys(connector.field_mappings || {}).length} mappings</span>
                                    {expandedId === connector.id ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                                </div>
                            </div>

                            {/* Expanded Content */}
                            {expandedId === connector.id && (
                                <div className="border-t border-slate-100 p-5 bg-slate-50/30 space-y-4">
                                    {/* Field Mappings */}
                                    <div>
                                        <h4 className="text-sm font-bold text-slate-700 mb-2">Field Mappings</h4>
                                        {Object.keys(connector.field_mappings || {}).length === 0 ? (
                                            <p className="text-xs text-slate-400">No field mappings configured</p>
                                        ) : (
                                            <div className="space-y-1.5">
                                                {Object.entries(connector.field_mappings).map(([from, to]) => (
                                                    <div key={from} className="flex items-center gap-2">
                                                        <span className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs font-mono">{from}</span>
                                                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                                        <span className="px-2.5 py-1 bg-[#000AC3]/10 border border-[#000AC3]/20 rounded text-xs font-mono text-[#000AC3]">{to as string}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center gap-3 pt-3 border-t border-slate-200">
                                        <button onClick={() => toggleActive(connector)}
                                            className={`px-4 py-2 rounded-lg text-sm font-bold ${connector.is_active ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'}`}>
                                            {connector.is_active ? 'Disable' : 'Enable'}
                                        </button>
                                        <button onClick={() => testEndpoint(connector.base_url)}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-bold hover:bg-blue-200">
                                            <TestTube className="w-4 h-4" /> Test
                                        </button>
                                        <button onClick={() => deleteConnector(connector.id)}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-red-100 text-red-700 rounded-lg text-sm font-bold hover:bg-red-200 ml-auto">
                                            <Trash2 className="w-4 h-4" /> Delete
                                        </button>
                                    </div>

                                    {/* Test Result */}
                                    {testResult && (
                                        <div className="bg-white rounded-lg border border-slate-200 p-4">
                                            <h4 className="text-sm font-bold text-slate-700 mb-2">Test Result</h4>
                                            {testResult.error ? (
                                                <p className="text-sm text-red-600 flex items-center gap-1"><XCircle className="w-4 h-4" /> {testResult.error}</p>
                                            ) : (
                                                <div className="space-y-2">
                                                    <div className="flex gap-4 text-sm">
                                                        <span className={`font-bold ${testResult.status < 400 ? 'text-emerald-600' : 'text-red-600'}`}>HTTP {testResult.status}</span>
                                                        <span className="text-slate-500">{testResult.latency}ms</span>
                                                        <span className={testResult.isJson ? 'text-emerald-600' : 'text-red-600'}>{testResult.isJson ? '✓ JSON' : '✗ Not JSON'}</span>
                                                    </div>
                                                    {testResult.fields?.length > 0 && (
                                                        <div>
                                                            <p className="text-xs font-bold text-slate-500 mb-1">Response Fields:</p>
                                                            <div className="flex flex-wrap gap-1">
                                                                {testResult.fields.map((f: string) => (
                                                                    <span key={f} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-mono">{f}</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-blue-800 mb-1">💡 How API Connectors Work</h3>
                <ul className="text-xs text-blue-700 space-y-1">
                    <li>• <strong>Add any external API</strong> — Set base URL and authentication (API key, Bearer, JWT)</li>
                    <li>• <strong>Map fields</strong> — Transform response fields (e.g., <code>courseId</code> → <code>batchId</code>) automatically</li>
                    <li>• <strong>Health monitoring</strong> — Each connector is checked periodically from the API Health page</li>
                    <li>• <strong>Test endpoint</strong> — Hit the API and see raw response fields to set up mappings</li>
                    <li>• <strong>Disable/Enable</strong> — Toggle connectors without deleting them</li>
                </ul>
            </div>
        </div>
    );
}
