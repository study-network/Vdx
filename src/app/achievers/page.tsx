"use client"

import { useState, useEffect } from 'react';
import { Plus, Trophy, Edit2, Trash2, Filter, Loader2, X } from 'lucide-react';

export default function AchieversPage() {
    const [achievers, setAchievers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingAchiever, setEditingAchiever] = useState<any>(null);

    const emptyAchiever = { name: '', email: '', exam: 'JEE Advanced', rank: '', score: '' };
    const [formData, setFormData] = useState(emptyAchiever);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchAchievers = async () => {
        try {
            const res = await fetch('/api/achievers');
            const data = await res.json();
            if (data.success) setAchievers(data.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchAchievers(); }, []);

    const openAddModal = () => {
        setEditingAchiever(null);
        setFormData(emptyAchiever);
        setIsModalOpen(true);
    };

    const openEditModal = (a: any) => {
        setEditingAchiever(a);
        setFormData({
            name: a.name || '',
            email: a.email || '',
            exam: a.exam || 'JEE Advanced',
            rank: a.rank?.toString() || '',
            score: a.score || '',
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const payload = { ...formData, rank: Number(formData.rank) };
            const url = editingAchiever ? `/api/achievers?id=${editingAchiever.id}` : '/api/achievers';
            const method = editingAchiever ? 'PATCH' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.success) {
                setIsModalOpen(false);
                setFormData(emptyAchiever);
                fetchAchievers();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string, name: string) => {
        if (!confirm(`Remove "${name}" from achievers? This cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/achievers?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchAchievers();
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Top Achievers Hall of Fame</h1>
                    <p className="text-slate-500 mt-1">Manage and highlight the top performers of the VidyaX platform across various exams.</p>
                </div>
                <button
                    onClick={openAddModal}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" />
                    Add New Achiever
                </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-500" /> Achievers Leaderboard</h2>
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-500">Filter by Exam:</span>
                        <button className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-md text-sm font-semibold text-slate-700 hover:bg-slate-50">
                            All Exams <Filter className="w-3 h-3" />
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-white text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 w-16 text-center">Rank</th>
                                <th className="px-6 py-4">Student Name</th>
                                <th className="px-6 py-4">Exam</th>
                                <th className="px-6 py-4">Score/Percentile</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading achievers...
                                    </td>
                                </tr>
                            ) : achievers.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-500">
                                        No achievers found. Click &quot;Add New Achiever&quot; to get started.
                                    </td>
                                </tr>
                            ) : (
                                achievers.map((achiever, index) => {
                                    const isTop3 = index < 3;
                                    return (
                                        <tr key={achiever.id} className={`transition-colors ${isTop3 ? (index === 0 ? 'bg-amber-50/50 hover:bg-amber-50' : 'bg-slate-50/50 hover:bg-slate-50') : 'hover:bg-slate-50'}`}>
                                            <td className="px-6 py-4">
                                                <div className={`flex items-center justify-center font-black rounded-full w-8 h-8 mx-auto shadow-sm
                                                    ${index === 0 ? 'text-amber-500 bg-amber-100' :
                                                        index === 1 ? 'text-slate-500 bg-slate-200' :
                                                            index === 2 ? 'text-orange-700 bg-orange-100' :
                                                                'text-slate-600 bg-slate-100 text-sm font-bold shadow-none'
                                                    }
                                                `}>
                                                    {achiever.rank || index + 1}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-sm font-bold text-slate-600 border border-slate-300">
                                                        {achiever.name?.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-900 text-base">{achiever.name}</p>
                                                        <p className="text-xs text-slate-500 mt-0.5">{achiever.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-md font-bold text-xs">{achiever.exam}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-black text-slate-900 text-lg">AIR {achiever.rank}</p>
                                                <p className="text-xs text-green-600 font-bold mt-0.5">{achiever.score}</p>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-3 text-slate-400">
                                                    <button onClick={() => openEditModal(achiever)} className="hover:text-[#000AC3] transition-colors" title="Edit"><Edit2 className="w-4 h-4" /></button>
                                                    <button onClick={() => handleDelete(achiever.id, achiever.name)} className="hover:text-red-500 transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl relative">
                        <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-4">{editingAchiever ? 'Edit Achiever' : 'Add New Achiever'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Student Name</label>
                                <input required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Arjun Sharma" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Student Email</label>
                                <input required type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. arjun@student.com" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Exam Category</label>
                                <input required value={formData.exam} onChange={e => setFormData({ ...formData, exam: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. JEE Advanced 2023" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">All India Rank (AIR)</label>
                                    <input required value={formData.rank} onChange={e => setFormData({ ...formData, rank: e.target.value })} type="number" min="1" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="45" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Score / Percentile</label>
                                    <input required value={formData.score} onChange={e => setFormData({ ...formData, score: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="99.8%" />
                                </div>
                            </div>
                            <button disabled={isSubmitting} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-6 md:mt-4">
                                {isSubmitting ? 'Saving...' : (editingAchiever ? 'Save Changes' : 'Add Achiever')}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
