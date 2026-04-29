"use client"

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, GripVertical, FileText, PlayCircle, ClipboardList, ChevronDown, ChevronRight, Save, Loader2, BookOpen, Film, X } from 'lucide-react';
import Link from 'next/link';

type ContentItem = { id?: string; title: string; type: string; url: string; duration: string; sortOrder: number; chapterId?: string };
type Chapter = { id?: string; title: string; sortOrder: number; content: ContentItem[]; subjectId?: string; isExpanded?: boolean };
type Subject = { id?: string; title: string; sortOrder: number; chapters: Chapter[]; batchId?: string };

export default function BatchContentManager() {
    const { id: appId, batchId } = useParams();
    const router = useRouter();

    const [batch, setBatch] = useState<any>(null);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Modals
    const [showSubjectModal, setShowSubjectModal] = useState(false);
    const [showChapterModal, setShowChapterModal] = useState(false);
    const [showContentModal, setShowContentModal] = useState(false);
    const [newSubjectTitle, setNewSubjectTitle] = useState('');
    const [newChapterTitle, setNewChapterTitle] = useState('');
    const [activeSubjectIdx, setActiveSubjectIdx] = useState(-1);
    const [activeChapterIdx, setActiveChapterIdx] = useState(-1);
    const [newContent, setNewContent] = useState<ContentItem>({ title: '', type: 'lecture', url: '', duration: '', sortOrder: 0 });

    useEffect(() => {
        fetchData();
    }, [batchId]);

    const fetchData = async () => {
        try {
            const [batchRes, subjectsRes] = await Promise.all([
                fetch(`/api/batches/${batchId}`),
                fetch(`/api/subjects?batchId=${batchId}`),
            ]);
            const batchData = await batchRes.json();
            const subjectsData = await subjectsRes.json();

            if (batchData.success) setBatch(batchData.data);
            if (subjectsData.success) {
                setSubjects((subjectsData.data || []).map((s: any) => ({
                    ...s,
                    chapters: (s.chapters || []).map((c: any) => ({ ...c, isExpanded: false }))
                })));
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    // ========== SUBJECT CRUD ==========
    const handleAddSubject = async () => {
        if (!newSubjectTitle.trim()) return;
        try {
            const res = await fetch('/api/subjects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ batchId, title: newSubjectTitle, sortOrder: subjects.length }),
            });
            const data = await res.json();
            if (data.success) {
                setSubjects([...subjects, { ...data.data, chapters: [] }]);
                setNewSubjectTitle('');
                setShowSubjectModal(false);
            }
        } catch (e) { console.error(e); }
    };

    const handleDeleteSubject = async (subjectId: string, idx: number) => {
        if (!confirm('Delete this subject and all its chapters/content?')) return;
        try {
            await fetch(`/api/subjects`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: subjectId }) });
            const updated = [...subjects];
            updated.splice(idx, 1);
            setSubjects(updated);
        } catch (e) { console.error(e); }
    };

    // ========== CHAPTER CRUD ==========
    const handleAddChapter = async () => {
        if (!newChapterTitle.trim() || activeSubjectIdx < 0) return;
        const subject = subjects[activeSubjectIdx];
        try {
            const res = await fetch('/api/chapters', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subjectId: subject.id, title: newChapterTitle, sortOrder: subject.chapters.length }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = [...subjects];
                updated[activeSubjectIdx].chapters.push({ ...data.data, content: [], isExpanded: true });
                setSubjects(updated);
                setNewChapterTitle('');
                setShowChapterModal(false);
            }
        } catch (e) { console.error(e); }
    };

    const handleDeleteChapter = async (subjectIdx: number, chapterIdx: number) => {
        const chapter = subjects[subjectIdx].chapters[chapterIdx];
        if (!confirm(`Delete "${chapter.title}" and all its content?`)) return;
        try {
            await fetch(`/api/chapters`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: chapter.id }) });
            const updated = [...subjects];
            updated[subjectIdx].chapters.splice(chapterIdx, 1);
            setSubjects(updated);
        } catch (e) { console.error(e); }
    };

    // ========== CONTENT CRUD ==========
    const handleAddContent = async () => {
        if (!newContent.title.trim() || activeSubjectIdx < 0 || activeChapterIdx < 0) return;
        const chapter = subjects[activeSubjectIdx].chapters[activeChapterIdx];
        try {
            const res = await fetch('/api/content', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chapterId: chapter.id,
                    title: newContent.title,
                    type: newContent.type,
                    url: newContent.url,
                    duration: newContent.duration,
                    sortOrder: chapter.content.length,
                }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = [...subjects];
                updated[activeSubjectIdx].chapters[activeChapterIdx].content.push(data.data);
                setSubjects(updated);
                setNewContent({ title: '', type: 'lecture', url: '', duration: '', sortOrder: 0 });
                setShowContentModal(false);
            }
        } catch (e) { console.error(e); }
    };

    const handleDeleteContent = async (subjectIdx: number, chapterIdx: number, contentIdx: number) => {
        const content = subjects[subjectIdx].chapters[chapterIdx].content[contentIdx];
        try {
            await fetch(`/api/content`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: content.id }) });
            const updated = [...subjects];
            updated[subjectIdx].chapters[chapterIdx].content.splice(contentIdx, 1);
            setSubjects(updated);
        } catch (e) { console.error(e); }
    };

    const toggleChapter = (sIdx: number, cIdx: number) => {
        const updated = [...subjects];
        updated[sIdx].chapters[cIdx].isExpanded = !updated[sIdx].chapters[cIdx].isExpanded;
        setSubjects(updated);
    };

    const getContentIcon = (type: string) => {
        switch (type) {
            case 'lecture': return <PlayCircle className="w-4 h-4 text-blue-500" />;
            case 'notes': return <FileText className="w-4 h-4 text-emerald-500" />;
            case 'dpp': return <ClipboardList className="w-4 h-4 text-amber-500" />;
            default: return <FileText className="w-4 h-4 text-slate-400" />;
        }
    };

    const getContentColor = (type: string) => {
        switch (type) {
            case 'lecture': return 'bg-blue-50 border-blue-100';
            case 'notes': return 'bg-emerald-50 border-emerald-100';
            case 'dpp': return 'bg-amber-50 border-amber-100';
            default: return 'bg-slate-50 border-slate-100';
        }
    };

    // Stats
    const totalChapters = subjects.reduce((a, s) => a + s.chapters.length, 0);
    const totalContent = subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + (c.content?.length || 0), 0), 0);
    const totalLectures = subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + (c.content?.filter(x => x.type === 'lecture').length || 0), 0), 0);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#000AC3]" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-4">
                    <Link href={`/apps/${appId}`} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
                        <ArrowLeft className="w-5 h-5 text-slate-600" />
                    </Link>
                    <div className="flex-1">
                        <h1 className="text-xl font-bold text-slate-900">{batch?.title || 'Batch'}</h1>
                        <p className="text-xs text-slate-500">Content Manager • {subjects.length} Subjects • {totalChapters} Chapters • {totalContent} Items</p>
                    </div>
                    <button onClick={() => setShowSubjectModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#000AC3] text-white font-semibold rounded-lg hover:bg-blue-800 text-sm shadow-sm">
                        <Plus className="w-4 h-4" /> Add Subject
                    </button>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="max-w-6xl mx-auto px-6 py-4">
                <div className="grid grid-cols-4 gap-4 mb-6">
                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <p className="text-xs font-semibold text-slate-400 uppercase">Subjects</p>
                        <p className="text-2xl font-black text-slate-900">{subjects.length}</p>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <p className="text-xs font-semibold text-slate-400 uppercase">Chapters</p>
                        <p className="text-2xl font-black text-slate-900">{totalChapters}</p>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <p className="text-xs font-semibold text-slate-400 uppercase">Lectures</p>
                        <p className="text-2xl font-black text-blue-600">{totalLectures}</p>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <p className="text-xs font-semibold text-slate-400 uppercase">Total Items</p>
                        <p className="text-2xl font-black text-emerald-600">{totalContent}</p>
                    </div>
                </div>

                {/* Empty State */}
                {subjects.length === 0 && (
                    <div className="text-center py-20 bg-white rounded-xl border-2 border-dashed border-slate-200">
                        <BookOpen className="w-14 h-14 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-bold text-slate-500">No subjects added yet</h3>
                        <p className="text-sm text-slate-400 mt-1">Start by adding a subject like &quot;Physics&quot;, &quot;Chemistry&quot;, etc.</p>
                        <button onClick={() => setShowSubjectModal(true)} className="mt-4 px-5 py-2 bg-[#000AC3] text-white font-semibold rounded-lg text-sm">
                            <Plus className="w-4 h-4 inline mr-1" /> Add First Subject
                        </button>
                    </div>
                )}

                {/* Subjects List */}
                <div className="space-y-6">
                    {subjects.map((subject, sIdx) => (
                        <div key={subject.id || sIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            {/* Subject Header */}
                            <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-[#000AC3]/10 flex items-center justify-center">
                                        <BookOpen className="w-5 h-5 text-[#000AC3]" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-slate-900">{subject.title}</h3>
                                        <p className="text-xs text-slate-400">{subject.chapters.length} chapters • {subject.chapters.reduce((a, c) => a + (c.content?.length || 0), 0)} items</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button onClick={() => { setActiveSubjectIdx(sIdx); setShowChapterModal(true); }} className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200">
                                        <Plus className="w-3 h-3" /> Chapter
                                    </button>
                                    <button onClick={() => handleDeleteSubject(subject.id!, sIdx)} className="p-1.5 text-slate-400 hover:text-red-500">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Chapters */}
                            {subject.chapters.length === 0 && (
                                <div className="px-5 py-6 text-center text-slate-400 text-sm">
                                    No chapters yet. Click &quot;+ Chapter&quot; to add one.
                                </div>
                            )}

                            {subject.chapters.map((chapter, cIdx) => (
                                <div key={chapter.id || cIdx} className="border-b border-slate-100 last:border-b-0">
                                    {/* Chapter Row */}
                                    <div className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 cursor-pointer" onClick={() => toggleChapter(sIdx, cIdx)}>
                                        <div className="flex items-center gap-3">
                                            {chapter.isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                                            <span className="font-semibold text-sm text-slate-800">{chapter.title}</span>
                                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{chapter.content?.length || 0} items</span>
                                        </div>
                                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                            <button onClick={() => { setActiveSubjectIdx(sIdx); setActiveChapterIdx(cIdx); setShowContentModal(true); }} className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 rounded-md text-xs font-semibold hover:bg-blue-100">
                                                <Plus className="w-3 h-3" /> Content
                                            </button>
                                            <button onClick={() => handleDeleteChapter(sIdx, cIdx)} className="p-1 text-slate-400 hover:text-red-500">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Content Items (expanded) */}
                                    {chapter.isExpanded && (
                                        <div className="px-5 pb-3 pl-12 space-y-2">
                                            {(!chapter.content || chapter.content.length === 0) && (
                                                <p className="text-xs text-slate-400 py-2">No content yet. Add lectures, notes, or DPP.</p>
                                            )}
                                            {(chapter.content || []).map((item, iIdx) => (
                                                <div key={item.id || iIdx} className={`flex items-center justify-between px-3 py-2 rounded-lg border ${getContentColor(item.type)}`}>
                                                    <div className="flex items-center gap-2">
                                                        {getContentIcon(item.type)}
                                                        <span className="text-sm font-medium text-slate-700">{item.title}</span>
                                                        {item.duration && <span className="text-xs text-slate-400 ml-2">{item.duration}</span>}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-slate-400 uppercase font-semibold">{item.type}</span>
                                                        <button onClick={() => handleDeleteContent(sIdx, cIdx, iIdx)} className="p-1 text-slate-400 hover:text-red-500">
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            {/* ===== MODALS ===== */}

            {/* Add Subject Modal */}
            {showSubjectModal && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
                        <h2 className="text-lg font-bold text-slate-900 mb-4">Add Subject</h2>
                        <input autoFocus value={newSubjectTitle} onChange={e => setNewSubjectTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddSubject()} type="text" className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] mb-4" placeholder="e.g. Physics, Chemistry, Maths" />
                        <div className="flex gap-3">
                            <button onClick={() => setShowSubjectModal(false)} className="flex-1 py-2.5 border border-slate-300 rounded-lg font-semibold text-slate-600">Cancel</button>
                            <button onClick={handleAddSubject} className="flex-1 py-2.5 bg-[#000AC3] text-white rounded-lg font-semibold">Add Subject</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Chapter Modal */}
            {showChapterModal && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
                        <h2 className="text-lg font-bold text-slate-900 mb-1">Add Chapter</h2>
                        <p className="text-sm text-slate-500 mb-4">To: <strong>{subjects[activeSubjectIdx]?.title}</strong></p>
                        <input autoFocus value={newChapterTitle} onChange={e => setNewChapterTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddChapter()} type="text" className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] mb-4" placeholder="e.g. Laws of Motion, Thermodynamics" />
                        <div className="flex gap-3">
                            <button onClick={() => setShowChapterModal(false)} className="flex-1 py-2.5 border border-slate-300 rounded-lg font-semibold text-slate-600">Cancel</button>
                            <button onClick={handleAddChapter} className="flex-1 py-2.5 bg-[#000AC3] text-white rounded-lg font-semibold">Add Chapter</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Content Modal */}
            {showContentModal && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Add Content</h2>
                                <p className="text-sm text-slate-500">To: <strong>{subjects[activeSubjectIdx]?.chapters[activeChapterIdx]?.title}</strong></p>
                            </div>
                            <button onClick={() => setShowContentModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Title *</label>
                                <input value={newContent.title} onChange={e => setNewContent({ ...newContent, title: e.target.value })} type="text" className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Lecture 1 - Introduction" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Type</label>
                                    <select value={newContent.type} onChange={e => setNewContent({ ...newContent, type: e.target.value })} className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                        <option value="lecture">📹 Lecture / Video</option>
                                        <option value="notes">📄 Notes / PDF</option>
                                        <option value="dpp">📝 DPP / Practice</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Duration</label>
                                    <input value={newContent.duration} onChange={e => setNewContent({ ...newContent, duration: e.target.value })} type="text" className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. 45 min" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">URL (Video/PDF link)</label>
                                <input value={newContent.url} onChange={e => setNewContent({ ...newContent, url: e.target.value })} type="text" className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] font-mono text-sm" placeholder="https://youtube.com/watch?v=... or PDF link" />
                            </div>
                            <button onClick={handleAddContent} className="w-full py-3 bg-[#000AC3] text-white rounded-lg font-bold mt-2 hover:bg-blue-800">Add Content</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
