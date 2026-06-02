"use client"

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save, Plus, Trash2, Loader2, ArrowRight, GripVertical, Puzzle, Play, FileText, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import Link from 'next/link';

const MODULE_TYPES = [
    { value: 'drm_clearkey', label: 'DRM ClearKey' },
    { value: 'direct', label: 'Direct Play' },
    { value: 'hls', label: 'HLS Stream' },
    { value: 'custom', label: 'Custom' },
];

const EMPTY_STEP = {
    id: '',
    name: '',
    url: '',
    method: 'GET',
    params: [],
    responseKey: 'data',
    outputKeys: [],
    isEncrypted: false,
    description: '',
};

export default function ModuleBuilderPage() {
    const { id } = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [module, setModule] = useState<any>(null);

    // Editable state
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState('direct');
    const [steps, setSteps] = useState<any[]>([]);
    const [contentSteps, setContentSteps] = useState<any[]>([]);
    const [expandedStep, setExpandedStep] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'video' | 'content'>('video');

    useEffect(() => { fetchModule(); }, [id]);

    const fetchModule = async () => {
        try {
            const res = await fetch(`/api/logic-modules/${id}`);
            const data = await res.json();
            if (data.success && data.data) {
                const m = data.data;
                setModule(m);
                setName(m.name);
                setDescription(m.description || '');
                setType(m.type);
                setSteps(m.steps || []);
                setContentSteps(m.contentSteps || []);
            } else {
                router.push('/modules');
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch(`/api/logic-modules/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description, type, steps, contentSteps }),
            });
            const data = await res.json();
            if (data.success) {
                alert('Module saved successfully!');
            } else {
                alert('Error: ' + data.error);
            }
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const addStep = (isContent: boolean) => {
        const newStep = { ...EMPTY_STEP, id: `step-${Date.now()}`, name: isContent ? 'New Content Step' : 'New Video Step' };
        if (isContent) {
            setContentSteps([...contentSteps, newStep]);
        } else {
            setSteps([...steps, newStep]);
        }
        setExpandedStep(newStep.id);
    };

    const removeStep = (stepId: string, isContent: boolean) => {
        if (isContent) {
            setContentSteps(contentSteps.filter((s: any) => s.id !== stepId));
        } else {
            setSteps(steps.filter((s: any) => s.id !== stepId));
        }
    };

    const updateStep = (stepId: string, field: string, value: any, isContent: boolean) => {
        const setter = isContent ? setContentSteps : setSteps;
        const list = isContent ? contentSteps : steps;
        setter(list.map((s: any) => s.id === stepId ? { ...s, [field]: value } : s));
    };

    const moveStep = (index: number, direction: 'up' | 'down', isContent: boolean) => {
        const list = isContent ? [...contentSteps] : [...steps];
        const newIndex = direction === 'up' ? index - 1 : index + 1;
        if (newIndex < 0 || newIndex >= list.length) return;
        [list[index], list[newIndex]] = [list[newIndex], list[index]];
        (isContent ? setContentSteps : setSteps)(list);
    };

    if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-[#000AC3] mr-3" /> Loading module...</div>;
    if (!module) return null;

    const renderStepEditor = (stepList: any[], isContent: boolean) => (
        <div className="space-y-4">
            {stepList.length === 0 && (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl text-slate-400">
                    <p className="font-medium">No steps configured</p>
                    <p className="text-xs mt-1">Add a step to define the pipeline</p>
                </div>
            )}

            {/* Pipeline visualization */}
            {stepList.length > 0 && (
                <div className="flex items-center gap-1 p-4 bg-slate-50 rounded-xl overflow-x-auto">
                    {stepList.map((step: any, idx: number) => (
                        <div key={step.id} className="flex items-center gap-1 flex-shrink-0">
                            <div className={`px-3 py-2 rounded-lg text-xs font-bold border ${expandedStep === step.id ? 'bg-[#000AC3] text-white border-[#000AC3]' : 'bg-white text-slate-700 border-slate-200'} cursor-pointer transition-colors`}
                                onClick={() => setExpandedStep(expandedStep === step.id ? null : step.id)}>
                                {step.name || `Step ${idx + 1}`}
                            </div>
                            {idx < stepList.length - 1 && <ArrowRight className="w-4 h-4 text-slate-300 flex-shrink-0" />}
                        </div>
                    ))}
                </div>
            )}

            {/* Step detail editors */}
            {stepList.map((step: any, idx: number) => (
                <div key={step.id} className={`border rounded-xl overflow-hidden transition-all ${expandedStep === step.id ? 'border-[#000AC3] shadow-md' : 'border-slate-200'}`}>
                    {/* Step header */}
                    <div className="flex items-center justify-between px-4 py-3 bg-slate-50 cursor-pointer" onClick={() => setExpandedStep(expandedStep === step.id ? null : step.id)}>
                        <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-[#000AC3] text-white text-xs font-bold flex items-center justify-center">{idx + 1}</span>
                            <span className="font-semibold text-slate-800 text-sm">{step.name || 'Unnamed Step'}</span>
                            {step.isEncrypted && <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-bold rounded">ENCRYPTED</span>}
                            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[10px] font-bold rounded font-mono">{step.method || 'GET'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button aria-label={`Move step ${step.name} up`} onClick={(e) => { e.stopPropagation(); moveStep(idx, 'up', isContent); }} disabled={idx === 0} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"><ChevronUp aria-hidden="true" className="w-4 h-4" /></button>
                            <button aria-label={`Move step ${step.name} down`} onClick={(e) => { e.stopPropagation(); moveStep(idx, 'down', isContent); }} disabled={idx === stepList.length - 1} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"><ChevronDown aria-hidden="true" className="w-4 h-4" /></button>
                            <button aria-label={`Delete step ${step.name}`} onClick={(e) => { e.stopPropagation(); removeStep(step.id, isContent); }} className="p-1 text-slate-400 hover:text-red-500"><Trash2 aria-hidden="true" className="w-4 h-4" /></button>
                        </div>
                    </div>

                    {/* Expanded editor */}
                    {expandedStep === step.id && (
                        <div className="p-5 space-y-4 bg-white">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor={`step-${step.id}-id`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Step ID</label>
                                    <input id={`step-${step.id}-id`} value={step.id} onChange={e => updateStep(step.id, 'id', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''), isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="e.g. fetchVideo" />
                                </div>
                                <div>
                                    <label htmlFor={`step-${step.id}-name`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Step Name</label>
                                    <input id={`step-${step.id}-name`} value={step.name} onChange={e => updateStep(step.id, 'name', e.target.value, isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" placeholder="e.g. Fetch Video URL" />
                                </div>
                            </div>

                            <div>
                                <label htmlFor={`step-${step.id}-url`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">API URL</label>
                                <input id={`step-${step.id}-url`} value={step.url} onChange={e => updateStep(step.id, 'url', e.target.value, isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="https://apiserverpro.netlify.app/api/pw/video" />
                                <p className="text-[10px] text-slate-400 mt-1">The external API URL this step will call</p>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label htmlFor={`step-${step.id}-method`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Method</label>
                                    <select id={`step-${step.id}-method`} value={step.method || 'GET'} onChange={e => updateStep(step.id, 'method', e.target.value, isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white text-sm">
                                        <option value="GET">GET</option>
                                        <option value="POST">POST</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor={`step-${step.id}-responseKey`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Response Key</label>
                                    <input id={`step-${step.id}-responseKey`} value={step.responseKey || ''} onChange={e => updateStep(step.id, 'responseKey', e.target.value, isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="data" />
                                </div>
                                <div className="flex items-end pb-1">
                                    <label htmlFor={`step-${step.id}-encrypted`} className="flex items-center gap-2 cursor-pointer">
                                        <input id={`step-${step.id}-encrypted`} type="checkbox" checked={step.isEncrypted || false} onChange={e => updateStep(step.id, 'isEncrypted', e.target.checked, isContent)} className="w-4 h-4 text-[#000AC3] border-gray-300 rounded" />
                                        <span className="text-sm font-medium text-slate-700">Encrypted</span>
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label htmlFor={`step-${step.id}-params`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Input Params (comma-separated)</label>
                                <input id={`step-${step.id}-params`} value={(step.params || []).join(', ')} onChange={e => updateStep(step.id, 'params', e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean), isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="batchId, childId, subjectId" />
                                <p className="text-[10px] text-slate-400 mt-1">Query params sent to this API. Values come from Flutter request or previous step outputs.</p>
                            </div>

                            <div>
                                <label htmlFor={`step-${step.id}-outputKeys`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Output Keys (comma-separated)</label>
                                <input id={`step-${step.id}-outputKeys`} value={(step.outputKeys || []).join(', ')} onChange={e => updateStep(step.id, 'outputKeys', e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean), isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="url, signedUrl, kid, key" />
                                <p className="text-[10px] text-slate-400 mt-1">Keys to extract from response. These become available as inputs for the next step.</p>
                            </div>

                            <div>
                                <label htmlFor={`step-${step.id}-description`} className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Description</label>
                                <input id={`step-${step.id}-description`} value={step.description || ''} onChange={e => updateStep(step.id, 'description', e.target.value, isContent)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" placeholder="What this step does..." />
                            </div>
                        </div>
                    )}
                </div>
            ))}

            <button onClick={() => addStep(isContent)} className="w-full py-3 border-2 border-dashed border-slate-300 rounded-xl text-sm font-semibold text-slate-500 hover:border-[#000AC3] hover:text-[#000AC3] transition-colors flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" /> Add Step
            </button>
        </div>
    );

    return (
        <div className="w-full mx-auto space-y-6 max-w-4xl">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div className="flex items-center gap-4">
                    <Link aria-label="Back to Modules" href="/modules" className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ArrowLeft aria-hidden="true" className="w-6 h-6 text-slate-600" /></Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">{name}</h1>
                        <p className="text-sm text-slate-500 font-mono">{id}</p>
                    </div>
                </div>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 disabled:opacity-50 transition-colors">
                    <Save aria-hidden="true" className="w-5 h-5" /> {saving ? 'Saving...' : 'Save Module'}
                </button>
            </div>

            {/* Basic Info */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Puzzle className="w-5 h-5 text-[#000AC3]" /> Module Info</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="moduleName" className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Name</label>
                        <input id="moduleName" value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" />
                    </div>
                    <div>
                        <label htmlFor="moduleType" className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Type</label>
                        <select id="moduleType" value={type} onChange={e => setType(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] bg-white text-sm">
                            {MODULE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                    </div>
                </div>
                <div>
                    <label htmlFor="moduleDescription" className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Description</label>
                    <textarea id="moduleDescription" value={description} onChange={e => setDescription(e.target.value)} rows={2} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm" />
                </div>
            </div>

            {/* Pipeline Tabs */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex border-b border-slate-200">
                    <button onClick={() => setActiveTab('video')} className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'video' ? 'bg-[#000AC3]/5 text-[#000AC3] border-b-2 border-[#000AC3]' : 'text-slate-500 hover:text-slate-800'}`}>
                        <Play className="w-4 h-4" /> Video Pipeline ({steps.length} steps)
                    </button>
                    <button onClick={() => setActiveTab('content')} className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'content' ? 'bg-[#000AC3]/5 text-[#000AC3] border-b-2 border-[#000AC3]' : 'text-slate-500 hover:text-slate-800'}`}>
                        <FileText className="w-4 h-4" /> Content Pipeline ({contentSteps.length} steps)
                    </button>
                </div>

                <div className="p-6">
                    {activeTab === 'video' && renderStepEditor(steps, false)}
                    {activeTab === 'content' && renderStepEditor(contentSteps, true)}
                </div>
            </div>
        </div>
    );
}
