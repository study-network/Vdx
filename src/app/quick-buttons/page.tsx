"use client"

import { useState, useEffect } from 'react';
import { Plus, ListFilter, Trash2, Loader2, X } from 'lucide-react';

export default function QuickButtonsPage() {
    const [buttons, setButtons] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const [newButton, setNewButton] = useState({ title: '', isActive: false });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchButtons = async () => {
        try {
            const res = await fetch('/api/quick-buttons');
            const data = await res.json();
            if (data.success) {
                setButtons(data.data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchButtons();
    }, []);

    const handleAddButton = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/quick-buttons', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newButton)
            });
            const data = await res.json();
            if (data.success) {
                setIsAddModalOpen(false);
                setNewButton({ title: '', isActive: false });
                fetchButtons(); // refresh list
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this button?')) return;
        try {
            const res = await fetch(`/api/quick-buttons/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchButtons();
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Quick Buttons Manager</h1>
                    <p className="text-slate-500 mt-1">Manage dynamic filter categories/buttons for the VidyaX app.</p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" />
                    Add New Button
                </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ListFilter className="w-5 h-5 text-indigo-500" /> Active Quick Buttons</h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-white text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4">Title</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={3} className="text-center py-12 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading categories...
                                    </td>
                                </tr>
                            ) : buttons.length === 0 ? (
                                <tr>
                                    <td colSpan={3} className="text-center py-12 text-slate-500">
                                        No buttons found. Click "Add New Button" to get started.
                                    </td>
                                </tr>
                            ) : (
                                buttons.map((btn) => (
                                    <tr key={btn.id} className="transition-colors hover:bg-slate-50">
                                        <td className="px-6 py-4 font-bold text-slate-900 text-base">{btn.title}</td>
                                        <td className="px-6 py-4">
                                            {btn.isActive ? (
                                                <span className="px-3 py-1 bg-green-100 text-green-700 rounded-md font-bold text-xs">Active</span>
                                            ) : (
                                                <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-md font-bold text-xs">Inactive</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-3 text-slate-400">
                                                <button onClick={() => handleDelete(btn.id)} className="hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-slate-900">Add New Quick Button</h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleAddButton} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Button Title</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                    placeholder="e.g. Brahmastra, PYQs, 12th"
                                    value={newButton.title}
                                    onChange={(e) => setNewButton({ ...newButton, title: e.target.value })}
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    className="w-4 h-4 rounded text-[#000AC3] focus:ring-[#000AC3]"
                                    checked={newButton.isActive}
                                    onChange={(e) => setNewButton({ ...newButton, isActive: e.target.checked })}
                                />
                                <label htmlFor="isActive" className="text-sm font-semibold text-slate-700">Set as Active by Default</label>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="flex-1 px-4 py-2 hover:bg-slate-50 text-slate-700 font-bold rounded-lg transition-colors border border-slate-200">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex-1 px-4 py-2 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 transition-colors disabled:opacity-50">
                                    {isSubmitting ? 'Saving...' : 'Save Button'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
