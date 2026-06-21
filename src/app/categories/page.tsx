"use client"

import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, GripVertical, Tag, Loader2, Search, ArrowUpDown, X, Check, AlertCircle } from 'lucide-react';

interface Category {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    sortOrder: number;
    isActive: boolean;
    createdAt: string;
}

export default function CategoryManagerPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [formData, setFormData] = useState({ name: '', slug: '', icon: '', sortOrder: 0 });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Delete confirmation
    const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchCategories = useCallback(async () => {
        try {
            const res = await fetch('/api/categories?all=true');
            const data = await res.json();
            if (data.success) setCategories(data.data || []);
        } catch (err) {
            console.error('Failed to fetch categories', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchCategories(); }, [fetchCategories]);

    const openAddModal = () => {
        setEditingCategory(null);
        const maxSort = categories.reduce((max, c) => Math.max(max, c.sortOrder), 0);
        setFormData({ name: '', slug: '', icon: '', sortOrder: maxSort + 1 });
        setFormError('');
        setIsModalOpen(true);
    };

    const openEditModal = (cat: Category) => {
        setEditingCategory(cat);
        setFormData({
            name: cat.name,
            slug: cat.slug,
            icon: cat.icon || '',
            sortOrder: cat.sortOrder,
        });
        setFormError('');
        setIsModalOpen(true);
    };

    const handleSave = async () => {
        if (!formData.name.trim()) {
            setFormError('Category name is required');
            return;
        }
        const slug = formData.slug.trim() || formData.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        setIsSubmitting(true);
        setFormError('');

        try {
            const payload = { ...formData, slug };
            let res: Response;

            if (editingCategory) {
                res = await fetch(`/api/categories?id=${editingCategory.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            } else {
                res = await fetch('/api/categories', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            }

            const data = await res.json();
            if (!data.success) {
                setFormError(data.error || 'Operation failed');
                return;
            }

            setIsModalOpen(false);
            await fetchCategories();
        } catch (err) {
            setFormError('Network error. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const toggleActive = async (cat: Category) => {
        try {
            const res = await fetch(`/api/categories?id=${cat.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isActive: !cat.isActive }),
            });
            const data = await res.json();
            if (data.success) {
                setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, isActive: !c.isActive } : c));
            }
        } catch (err) {
            console.error('Toggle failed', err);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/categories?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setCategories(prev => prev.filter(c => c.id !== deleteTarget.id));
                setDeleteTarget(null);
            }
        } catch (err) {
            console.error('Delete failed', err);
        } finally {
            setIsDeleting(false);
        }
    };

    const filteredCategories = categories.filter(c =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.slug.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const activeCount = categories.filter(c => c.isActive).length;
    const inactiveCount = categories.filter(c => !c.isActive).length;

    return (
        <div className="ml-64 p-8 min-h-screen bg-[#FAFBFC]">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#000AC3] to-[#4F46E5] flex items-center justify-center shadow-lg shadow-[#000AC3]/20">
                            <Tag className="w-5 h-5 text-white" />
                        </div>
                        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Category Manager</h1>
                    </div>
                    <p className="text-sm text-slate-500 ml-[52px]">Manage categories across the entire platform — books, profiles, and filters</p>
                </div>
                <button
                    onClick={openAddModal}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-xl text-sm font-bold hover:bg-[#000AC3]/90 transition-all shadow-lg shadow-[#000AC3]/20 hover:shadow-xl hover:shadow-[#000AC3]/30 active:scale-95"
                >
                    <Plus className="w-4 h-4" /> Add Category
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total</p>
                    <p className="text-3xl font-black text-slate-900">{categories.length}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <p className="text-xs font-bold text-emerald-500 uppercase tracking-widest mb-1">Active</p>
                    <p className="text-3xl font-black text-emerald-600">{activeCount}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <p className="text-xs font-bold text-amber-500 uppercase tracking-widest mb-1">Inactive</p>
                    <p className="text-3xl font-black text-amber-600">{inactiveCount}</p>
                </div>
            </div>

            {/* Search */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm mb-6">
                <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100">
                    <Search className="w-4.5 h-4.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search categories..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="flex-1 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none bg-transparent"
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery('')} aria-label="Clear search" className="text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-[#000AC3] rounded">
                            <X aria-hidden="true" className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="w-6 h-6 animate-spin text-[#000AC3]" />
                    </div>
                ) : filteredCategories.length === 0 ? (
                    <div className="text-center py-20">
                        <Tag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-sm font-semibold text-slate-400">
                            {searchQuery ? 'No categories found' : 'No categories yet'}
                        </p>
                    </div>
                ) : (
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/60">
                                <th className="text-left px-6 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Order</th>
                                <th className="text-left px-6 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</th>
                                <th className="text-left px-6 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Slug</th>
                                <th className="text-left px-6 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                                <th className="text-right px-6 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCategories.map((cat, idx) => (
                                <tr key={cat.id} className={`border-b border-slate-50 hover:bg-slate-50/50 transition-colors ${!cat.isActive ? 'opacity-50' : ''}`}>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <GripVertical className="w-3.5 h-3.5 text-slate-300" />
                                            <span className="text-xs font-bold text-slate-400 tabular-nums w-6 text-center">{cat.sortOrder}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#000AC3]/10 to-[#4F46E5]/10 flex items-center justify-center">
                                                <Tag className="w-3.5 h-3.5 text-[#000AC3]" />
                                            </div>
                                            <span className="text-sm font-bold text-slate-900">{cat.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <code className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-1 rounded-md">{cat.slug}</code>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button onClick={() => toggleActive(cat)} role="switch" aria-checked={cat.isActive} aria-label={`Toggle ${cat.name} active status`} className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000AC3] rounded-full">
                                            {cat.isActive ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 group-hover:bg-emerald-100 transition-colors">
                                                    <ToggleRight aria-hidden="true" className="w-3.5 h-3.5" /> Active
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 group-hover:bg-amber-100 transition-colors">
                                                    <ToggleLeft aria-hidden="true" className="w-3.5 h-3.5" /> Inactive
                                                </span>
                                            )}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                onClick={() => openEditModal(cat)}
                                                aria-label={`Edit ${cat.name}`}
                                                className="p-2 text-slate-400 hover:text-[#000AC3] hover:bg-[#000AC3]/5 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000AC3]"
                                                title="Edit"
                                            >
                                                <Pencil aria-hidden="true" className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setDeleteTarget(cat)}
                                                aria-label={`Delete ${cat.name}`}
                                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                                                title="Delete"
                                            >
                                                <Trash2 aria-hidden="true" className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setIsModalOpen(false)}>
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-0 overflow-hidden animate-in fade-in zoom-in-95" onClick={e => e.stopPropagation()}>
                        {/* Modal header */}
                        <div className="px-6 pt-6 pb-4 border-b border-slate-100">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#000AC3] to-[#4F46E5] flex items-center justify-center">
                                        {editingCategory ? <Pencil className="w-4 h-4 text-white" /> : <Plus className="w-4 h-4 text-white" />}
                                    </div>
                                    <h3 className="text-lg font-extrabold text-slate-900">
                                        {editingCategory ? 'Edit Category' : 'Add Category'}
                                    </h3>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} aria-label="Close modal" className="p-2 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000AC3]">
                                    <X aria-hidden="true" className="w-5 h-5 text-slate-400" />
                                </button>
                            </div>
                        </div>

                        {/* Modal body */}
                        <div className="px-6 py-5 space-y-4">
                            {formError && (
                                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl">
                                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                                    <p className="text-xs font-semibold text-red-700">{formError}</p>
                                </div>
                            )}

                            {/* Name */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Name *</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={e => setFormData(prev => ({
                                        ...prev,
                                        name: e.target.value,
                                        slug: prev.slug || e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
                                    }))}
                                    placeholder="e.g. JEE"
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all"
                                />
                            </div>

                            {/* Slug */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Slug</label>
                                <input
                                    type="text"
                                    value={formData.slug}
                                    onChange={e => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                                    placeholder="auto-generated from name"
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all"
                                />
                            </div>

                            {/* Sort Order */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Sort Order</label>
                                <input
                                    type="number"
                                    value={formData.sortOrder}
                                    onChange={e => setFormData(prev => ({ ...prev, sortOrder: parseInt(e.target.value) || 0 }))}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all"
                                />
                            </div>

                            {/* Icon hint */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Icon (optional)</label>
                                <input
                                    type="text"
                                    value={formData.icon}
                                    onChange={e => setFormData(prev => ({ ...prev, icon: e.target.value }))}
                                    placeholder="e.g. school, biotech"
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all"
                                />
                            </div>
                        </div>

                        {/* Modal footer */}
                        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2.5 text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={isSubmitting}
                                className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-xl text-sm font-bold hover:bg-[#000AC3]/90 transition-all disabled:opacity-50 shadow-lg shadow-[#000AC3]/20"
                            >
                                {isSubmitting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Check className="w-4 h-4" />
                                )}
                                {editingCategory ? 'Save Changes' : 'Create Category'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 animate-in fade-in zoom-in-95" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
                            <Trash2 className="w-6 h-6 text-red-500" />
                        </div>
                        <h3 className="text-lg font-extrabold text-slate-900 text-center mb-2">Delete Category</h3>
                        <p className="text-sm text-slate-500 text-center mb-6">
                            Are you sure you want to delete <strong className="text-slate-900">{deleteTarget.name}</strong>? This action cannot be undone. Books and profiles using this category will retain their current value.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setDeleteTarget(null)}
                                className="flex-1 py-2.5 text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={isDeleting}
                                className="flex-1 py-2.5 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
