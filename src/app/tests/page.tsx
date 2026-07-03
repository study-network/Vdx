"use client"

import { useState, useEffect } from 'react';
import { FileText, Plus, BarChart2, Edit2, Trash2, Loader2, X } from 'lucide-react';

export default function TestSeriesPage() {
    const [tests, setTests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTest, setEditingTest] = useState<any>(null);

    const emptyTest = { title: '', category: 'JEE', scheduledDate: '', status: 'Upcoming' };
    const [formData, setFormData] = useState(emptyTest);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchTests = async () => {
        try {
            const res = await fetch('/api/tests');
            const data = await res.json();
            if (data.success) setTests(data.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchTests(); }, []);

    const openAddModal = () => {
        setEditingTest(null);
        setFormData(emptyTest);
        setIsModalOpen(true);
    };

    const openEditModal = (test: any) => {
        setEditingTest(test);
        setFormData({
            title: test.title || '',
            category: test.category || 'JEE',
            scheduledDate: test.scheduledDate || '',
            status: test.status || 'Upcoming',
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const url = editingTest ? `/api/tests?id=${editingTest.id}` : '/api/tests';
            const method = editingTest ? 'PATCH' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await res.json();
            if (data.success) {
                setIsModalOpen(false);
                setFormData(emptyTest);
                fetchTests();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string, title: string) => {
        if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/tests?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchTests();
        } catch (error) {
            console.error(error);
        }
    };

    const getStatusStyles = (status: string) => {
        switch (status) {
            case 'Active':
                return { bg: 'bg-green-50', text: 'text-green-600', dot: 'bg-green-500 animate-pulse' };
            case 'Upcoming':
                return { bg: 'bg-blue-50', text: 'text-blue-600', dot: 'bg-blue-500' };
            case 'Completed':
            default:
                return { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' };
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Mock Tests & Series</h1>
                    <p className="text-slate-500 mt-1">Create, schedule and analyze performance of competitive mock tests.</p>
                </div>
                <button
                    onClick={openAddModal}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" />
                    Create New Test
                </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4">Test Name</th>
                                <th className="px-6 py-4">Category</th>
                                <th className="px-6 py-4">Scheduled Date</th>
                                <th className="px-6 py-4">Enrolled Students</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-12 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading tests...
                                    </td>
                                </tr>
                            ) : tests.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-12 text-slate-500">
                                        No tests found. Click &quot;Create New Test&quot; to get started.
                                    </td>
                                </tr>
                            ) : (
                                tests.map((test) => {
                                    const styles = getStatusStyles(test.status);
                                    return (
                                        <tr key={test.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2 rounded-lg ${test.status === 'Completed' ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-[#000AC3]'}`}>
                                                        <FileText className="w-5 h-5" />
                                                    </div>
                                                    <p className="font-bold text-slate-900">{test.title}</p>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-md font-bold text-xs">{test.category}</span>
                                            </td>
                                            <td className={`px-6 py-4 ${test.status === 'Completed' ? 'font-medium text-slate-500' : 'font-medium'}`}>
                                                {test.scheduledDate || 'Not Set'}
                                            </td>
                                            <td className="px-6 py-4 font-bold">{test.enrolledStudents || '0'}</td>
                                            <td className="px-6 py-4">
                                                <span className={`flex items-center gap-1.5 font-bold px-3 py-1 rounded-full text-xs w-max ${styles.bg} ${styles.text}`}>
                                                    <span className={`w-2 h-2 rounded-full ${styles.dot}`}></span> {test.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-3 text-slate-400">
                                                    <button aria-label="View Analytics" className="hover:text-[#000AC3] transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#000AC3] rounded-md outline-none" title="View Analytics"><BarChart2 className="w-4 h-4" aria-hidden="true" /></button>
                                                    <button aria-label="Edit" onClick={() => openEditModal(test)} className="hover:text-[#000AC3] transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#000AC3] rounded-md outline-none" title="Edit"><Edit2 className="w-4 h-4" aria-hidden="true" /></button>
                                                    <button aria-label="Delete" onClick={() => handleDelete(test.id, test.title)} className="hover:text-red-500 transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-red-500 rounded-md outline-none" title="Delete"><Trash2 className="w-4 h-4" aria-hidden="true" /></button>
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
                        <h2 className="text-xl font-bold text-slate-900 mb-4">{editingTest ? 'Edit Test' : 'Create New Test'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Test Title</label>
                                <input required value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. JEE Mains Full Mock 1" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Scheduled Date & Time</label>
                                <input required value={formData.scheduledDate} onChange={e => setFormData({ ...formData, scheduledDate: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Oct 25, 2023 - 09:00 AM" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
                                    <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                        <option value="JEE">JEE</option>
                                        <option value="NEET">NEET</option>
                                        <option value="UPSC">UPSC</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Status</label>
                                    <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                        <option value="Active">Active</option>
                                        <option value="Upcoming">Upcoming</option>
                                        <option value="Completed">Completed</option>
                                    </select>
                                </div>
                            </div>
                            <button disabled={isSubmitting} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-6 md:mt-4">
                                {isSubmitting ? 'Saving...' : (editingTest ? 'Save Changes' : 'Create Test')}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
