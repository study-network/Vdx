'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface Batch {
    id: string;
    title: string;
    price: number;
    discount_price: number;
    is_live: boolean;
    is_recorded: boolean;
    is_free: boolean;
    validity: string;
    category: {
        categoryName: string;
        id: string;
    };
    banner: string | null;
}

export default function SelectionWayBatches() {
    const [batches, setBatches] = useState<Batch[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        async function fetchBatches() {
            try {
                const res = await fetch('/api/selection-way/aggregate');
                const result = await res.json();
                if (result.success && result.data?.batches) {
                    setBatches(result.data.batches);
                } else {
                    throw new Error(result.error || 'Failed to fetch batches');
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }
        fetchBatches();
    }, []);

    return (
        <div className="min-h-screen bg-slate-950 text-white p-6 lg:p-12 selection:bg-indigo-500/30">
            <div className="max-w-7xl mx-auto">
                <div className="mb-12 flex justify-between items-end border-b border-slate-800 pb-6">
                    <div>
                        <Link href="/selection-way" className="text-indigo-400 hover:text-indigo-300 font-medium mb-4 inline-flex items-center">
                            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            Back to Home
                        </Link>
                        <h1 className="text-4xl font-extrabold tracking-tight">Available Batches</h1>
                        <p className="text-slate-400 mt-2 text-lg">Select a batch to view its detailed contents.</p>
                    </div>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <div key={i} className="animate-pulse bg-slate-900 rounded-2xl h-80 border border-slate-800"></div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400">
                        {error}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {batches.map((batch) => (
                            <Link key={batch.id} href={`/selection-way/batches/${batch.id}`} className="group block">
                                <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 hover:border-indigo-500/50 transition-all shadow-lg hover:shadow-indigo-500/10 h-full flex flex-col">
                                    <div className="h-48 bg-slate-800 relative overflow-hidden flex-shrink-0">
                                        {batch.banner ? (
                                            <img src={batch.banner} alt={batch.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-900/50 to-slate-900">
                                                <span className="text-indigo-300 font-medium">{batch.category?.categoryName || 'Batch'}</span>
                                            </div>
                                        )}
                                        <div className="absolute top-4 right-4 flex gap-2">
                                            {batch.is_live && <span className="bg-red-500/90 backdrop-blur text-white text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wide">Live</span>}
                                            {batch.is_recorded && <span className="bg-emerald-500/90 backdrop-blur text-white text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wide">VOD</span>}
                                        </div>
                                    </div>
                                    <div className="p-6 flex-1 flex flex-col">
                                        <div className="text-xs font-semibold text-indigo-400 mb-2 uppercase tracking-wider">{batch.category?.categoryName}</div>
                                        <h3 className="text-xl font-bold mb-4 group-hover:text-indigo-300 transition-colors line-clamp-2 leading-tight">{batch.title}</h3>
                                        
                                        <div className="mt-auto">
                                            <div className="flex items-center gap-2 mb-4">
                                                <span className="text-sm text-slate-400 bg-slate-800 px-2 py-1 rounded">Validity: {batch.validity}</span>
                                            </div>
                                            <div className="flex items-end justify-between">
                                                {batch.is_free ? (
                                                    <span className="text-2xl font-bold text-emerald-400">FREE</span>
                                                ) : (
                                                    <div>
                                                        <span className="text-2xl font-bold text-white">₹{batch.discount_price}</span>
                                                        <span className="text-sm text-slate-500 line-through ml-2">₹{batch.price}</span>
                                                    </div>
                                                )}
                                                <div className="w-10 h-10 rounded-full bg-slate-800 group-hover:bg-indigo-600 flex items-center justify-center transition-colors">
                                                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                    </svg>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
