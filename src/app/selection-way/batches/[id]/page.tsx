'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface BatchContentResponse {
    batchId: string;
    totalClasses: number;
    classes: {
        course: {
            title: string;
            isLive: boolean;
            isFree: boolean;
        };
        classes: Topic[];
    };
}

interface Topic {
    topicName: string;
    topicId: string;
    classes: Lecture[];
}

interface Lecture {
    _id: string;
    title: string;
    description: string;
    teacherName: string;
    class_link: string;
    startDate: string;
    classPdf: { name: string; url: string }[];
}

export default function SelectionWayBatchDetails({ params }: { params: { id: string } }) {
    const [content, setContent] = useState<BatchContentResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTopic, setActiveTopic] = useState<string | null>(null);

    useEffect(() => {
        async function fetchContent() {
            try {
                const res = await fetch(`/api/selection-way/batch-contents?id=${params.id}`);
                const result = await res.json();
                if (result.success && result.data) {
                    setContent(result.data);
                    if (result.data.classes?.classes?.length > 0) {
                        setActiveTopic(result.data.classes.classes[0].topicId);
                    }
                } else {
                    throw new Error(result.error || 'Failed to fetch batch contents');
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }
        fetchContent();
    }, [params.id]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
        );
    }

    if (error || !content) {
        return (
            <div className="min-h-screen bg-slate-950 text-white p-6 flex items-center justify-center">
                <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800 text-center max-w-md">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold mb-2">Error Loading Batch</h2>
                    <p className="text-slate-400 mb-6">{error || 'Unknown error occurred'}</p>
                    <Link href="/selection-way/batches" className="text-indigo-400 hover:text-indigo-300 font-medium">
                        &larr; Back to Batches
                    </Link>
                </div>
            </div>
        );
    }

    const course = content.classes.course;
    const topics = content.classes.classes || [];
    const currentTopic = topics.find(t => t.topicId === activeTopic) || topics[0];

    return (
        <div className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500/30">
            {/* Header */}
            <div className="bg-slate-900 border-b border-slate-800 pt-12 pb-8 px-6 lg:px-12 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto">
                    <Link href="/selection-way/batches" className="text-slate-400 hover:text-white font-medium mb-6 inline-flex items-center text-sm transition-colors">
                        <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back to Batches
                    </Link>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2">{course.title}</h1>
                            <div className="flex gap-3 text-sm">
                                {course.isLive && <span className="bg-red-500/20 text-red-400 px-2.5 py-0.5 rounded font-medium border border-red-500/20">Live Classes</span>}
                                {course.isFree && <span className="bg-emerald-500/20 text-emerald-400 px-2.5 py-0.5 rounded font-medium border border-emerald-500/20">Free Batch</span>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 lg:px-12 py-8 flex flex-col md:flex-row gap-8">
                {/* Topics Sidebar */}
                <div className="w-full md:w-64 flex-shrink-0">
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 px-3">Topics</h3>
                    <div className="space-y-1">
                        {topics.map(topic => (
                            <button
                                key={topic.topicId}
                                onClick={() => setActiveTopic(topic.topicId)}
                                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                                    activeTopic === topic.topicId 
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' 
                                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="truncate pr-2">{topic.topicName}</span>
                                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                                        activeTopic === topic.topicId ? 'bg-indigo-500/50 text-white' : 'bg-slate-800 text-slate-500'
                                    }`}>
                                        {topic.classes?.length || 0}
                                    </span>
                                </div>
                            </button>
                        ))}
                        {topics.length === 0 && (
                            <div className="text-sm text-slate-500 px-3 italic">No topics available.</div>
                        )}
                    </div>
                </div>

                {/* Lectures List */}
                <div className="flex-1">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                        <span className="text-indigo-400">{currentTopic?.topicName || 'Select a topic'}</span>
                        <span className="text-slate-600 font-normal">/</span>
                        <span>Lectures</span>
                    </h3>
                    
                    <div className="space-y-4">
                        {currentTopic?.classes?.map((lecture, index) => (
                            <div key={lecture._id || index} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-colors">
                                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className="bg-slate-800 text-slate-300 text-xs font-bold px-2 py-1 rounded">Lec {index + 1}</span>
                                            {lecture.startDate && (
                                                <span className="text-sm text-slate-500 flex items-center">
                                                    <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                    {new Date(lecture.startDate).toLocaleDateString()}
                                                </span>
                                            )}
                                        </div>
                                        <h4 className="text-lg font-bold text-white mb-2">{lecture.title}</h4>
                                        <div className="flex items-center text-sm text-slate-400 mb-4">
                                            <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                            </svg>
                                            {lecture.teacherName || 'Unknown Teacher'}
                                        </div>
                                        
                                        {/* PDFs */}
                                        {lecture.classPdf?.length > 0 && (
                                            <div className="flex flex-wrap gap-2 mt-4">
                                                {lecture.classPdf.map((pdf, idx) => (
                                                    <a key={idx} href={pdf.url} target="_blank" rel="noreferrer" className="inline-flex items-center text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 px-3 py-1.5 rounded-lg transition-colors border border-red-500/20">
                                                        <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                                        {pdf.name}
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    
                                    {/* Play Button */}
                                    <div className="flex-shrink-0">
                                        <a 
                                            href={lecture.class_link} 
                                            target="_blank" 
                                            rel="noreferrer"
                                            className="flex items-center justify-center w-full md:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 px-6 rounded-xl transition-all hover:scale-105 shadow-lg shadow-indigo-500/20"
                                        >
                                            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M8 5v14l11-7z" />
                                            </svg>
                                            Play Lecture
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {(!currentTopic?.classes || currentTopic.classes.length === 0) && (
                            <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-2xl">
                                <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <h4 className="text-lg font-medium text-white mb-1">No lectures available</h4>
                                <p className="text-slate-400">There are no lectures in this topic yet.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
