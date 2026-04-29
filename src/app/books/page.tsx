"use client"

import { useState, useEffect } from 'react';
import { BookPlus, Search, Edit2, Trash2, Star, X, Loader2, CheckCircle2, XCircle, Clock, Wrench } from 'lucide-react';

export default function ManageBooksPage() {
    const [books, setBooks] = useState<any[]>([]);
    const [pendingBooks, setPendingBooks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBook, setEditingBook] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'approved' | 'pending'>('approved');

    const emptyBook = { title: '', author: '', category: 'JEE', downloads: '0', rating: '5.0', fileUrl: '', description: '' };
    const [formData, setFormData] = useState(emptyBook);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isMaintenance, setIsMaintenance] = useState(false);
    const [togglingMaintenance, setTogglingMaintenance] = useState(false);

    const fetchBooks = async () => {
        try {
            const [approvedRes, pendingRes] = await Promise.all([
                fetch('/api/books?status=all'),
                fetch('/api/books?status=pending'),
            ]);
            const approvedData = await approvedRes.json();
            const pendingData = await pendingRes.json();
            if (approvedData.success) {
                // Show only approved in main tab
                setBooks((approvedData.data || []).filter((b: any) => b.status !== 'pending'));
            }
            if (pendingData.success) setPendingBooks(pendingData.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchBooks(); fetchMaintenance(); }, []);

    const fetchMaintenance = async () => {
        try {
            const res = await fetch('/api/maintenance?section=books');
            const data = await res.json();
            if (data.success) setIsMaintenance(data.maintenance);
        } catch { setIsMaintenance(false); }
    };

    const toggleMaintenance = async () => {
        setTogglingMaintenance(true);
        try {
            const res = await fetch('/api/maintenance', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ section: 'books', enabled: !isMaintenance }),
            });
            const data = await res.json();
            if (data.success) setIsMaintenance(!isMaintenance);
        } catch (e) { console.error(e); }
        finally { setTogglingMaintenance(false); }
    };

    const openAddModal = () => {
        setEditingBook(null);
        setFormData(emptyBook);
        setIsModalOpen(true);
    };

    const openEditModal = (book: any) => {
        setEditingBook(book);
        setFormData({
            title: book.title || '',
            author: book.author || '',
            category: book.category || 'JEE',
            downloads: book.downloads?.toString() || '0',
            rating: book.rating?.toString() || '5.0',
            fileUrl: book.fileUrl || '',
            description: book.description || '',
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            if (editingBook) {
                const res = await fetch(`/api/books?id=${editingBook.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
                const data = await res.json();
                if (data.success) {
                    setIsModalOpen(false);
                    fetchBooks();
                }
            } else {
                // Admin adds books as 'approved' directly
                const res = await fetch('/api/books', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...formData, source: 'admin' })
                });
                const data = await res.json();
                if (data.success) {
                    setIsModalOpen(false);
                    setFormData(emptyBook);
                    fetchBooks();
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this book?')) return;
        try {
            const res = await fetch(`/api/books?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchBooks();
        } catch (error) {
            console.error(error);
        }
    };

    const handleApprove = async (id: string) => {
        try {
            const res = await fetch(`/api/books?id=${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'approved' })
            });
            const data = await res.json();
            if (data.success) fetchBooks();
        } catch (error) {
            console.error(error);
        }
    };

    const handleReject = async (id: string) => {
        if (!confirm('Reject and delete this book submission?')) return;
        try {
            const res = await fetch(`/api/books?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) fetchBooks();
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Manage Books Library</h1>
                    <p className="text-slate-500 mt-1">Add, edit, approve, and manage all books on VidyaX.</p>
                </div>
                <div className="flex items-center gap-3">
                    {/* Maintenance Toggle */}
                    <button
                        onClick={toggleMaintenance}
                        disabled={togglingMaintenance}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm border transition-all ${
                            isMaintenance
                                ? 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        } disabled:opacity-50`}>
                        <Wrench className={`w-4 h-4 ${togglingMaintenance ? 'animate-spin' : ''}`} />
                        {isMaintenance ? 'Maintenance ON' : 'Maintenance'}
                        <div className={`w-9 h-5 rounded-full relative transition-colors ${
                            isMaintenance ? 'bg-orange-500' : 'bg-slate-300'
                        }`}>
                            <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                                isMaintenance ? 'left-[18px]' : 'left-0.5'
                            }`} />
                        </div>
                    </button>
                    <button
                        onClick={openAddModal}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                        <BookPlus className="w-5 h-5" />
                        Add New Book
                    </button>
                </div>
            </div>

            {/* Tab Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg w-fit">
                <button
                    onClick={() => setActiveTab('approved')}
                    className={`px-5 py-2 rounded-md text-sm font-semibold transition-all ${activeTab === 'approved' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                    <span className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        Approved ({books.length})
                    </span>
                </button>
                <button
                    onClick={() => setActiveTab('pending')}
                    className={`px-5 py-2 rounded-md text-sm font-semibold transition-all ${activeTab === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                    <span className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        Pending Review ({pendingBooks.length})
                        {pendingBooks.length > 0 && (
                            <span className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                        )}
                    </span>
                </button>
            </div>

            {/* Pending Books Section */}
            {activeTab === 'pending' && (
                <div className="space-y-4">
                    {pendingBooks.length === 0 ? (
                        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                            <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-3" />
                            <p className="text-slate-500 font-medium">No pending books to review. All caught up! 🎉</p>
                        </div>
                    ) : (
                        pendingBooks.map((book) => (
                            <div key={book.id} className="bg-white rounded-xl border border-orange-200 shadow-sm p-5 flex items-start gap-5 hover:border-orange-300 transition-colors">
                                <div className="w-14 h-20 bg-orange-50 rounded-lg border border-orange-200 flex items-center justify-center shrink-0">
                                    <Clock className="w-6 h-6 text-orange-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-base">{book.title}</h3>
                                            <p className="text-slate-500 text-sm">by {book.author}</p>
                                        </div>
                                        <span className="px-3 py-1 bg-orange-50 text-orange-600 rounded-full text-xs font-bold border border-orange-200 shrink-0">
                                            Pending
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                                        <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-600 font-medium">{book.category}</span>
                                        {book.fileUrl && (
                                            <a href={book.fileUrl} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline truncate max-w-[200px]">
                                                📎 {book.fileUrl}
                                            </a>
                                        )}
                                        {book.description && <span className="truncate max-w-[200px]">📝 {book.description}</span>}
                                    </div>
                                    <div className="flex items-center gap-2 mt-3">
                                        <button
                                            onClick={() => handleApprove(book.id)}
                                            className="flex items-center gap-1.5 px-4 py-1.5 bg-green-50 text-green-700 rounded-lg text-sm font-semibold border border-green-200 hover:bg-green-100 transition-colors">
                                            <CheckCircle2 className="w-4 h-4" />
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleReject(book.id)}
                                            className="flex items-center gap-1.5 px-4 py-1.5 bg-red-50 text-red-600 rounded-lg text-sm font-semibold border border-red-200 hover:bg-red-100 transition-colors">
                                            <XCircle className="w-4 h-4" />
                                            Reject
                                        </button>
                                        <button
                                            onClick={() => openEditModal(book)}
                                            className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-50 text-slate-600 rounded-lg text-sm font-semibold border border-slate-200 hover:bg-slate-100 transition-colors">
                                            <Edit2 className="w-3.5 h-3.5" />
                                            Edit
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Approved Books Table */}
            {activeTab === 'approved' && (
                <>
                    {/* Filters */}
                    <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-2">
                            <button className="px-4 py-2 bg-slate-100 text-slate-700 rounded-md text-sm font-semibold border border-slate-200">All Categories</button>
                            <button className="px-4 py-2 text-slate-600 hover:bg-slate-50 rounded-md text-sm font-medium">JEE</button>
                            <button className="px-4 py-2 text-slate-600 hover:bg-slate-50 rounded-md text-sm font-medium">NEET</button>
                        </div>
                        <div className="relative w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="text" placeholder="Search books..." className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                        </div>
                    </div>

                    {/* Table */}
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-4">Cover</th>
                                        <th className="px-6 py-4">Title & Author</th>
                                        <th className="px-6 py-4">Category</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4">Downloads</th>
                                        <th className="px-6 py-4">Rating</th>
                                        <th className="px-6 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={7} className="text-center py-12 text-slate-500">
                                                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                                Loading books...
                                            </td>
                                        </tr>
                                    ) : books.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="text-center py-12 text-slate-500">
                                                No approved books yet. Click &quot;Add New Book&quot; to get started.
                                            </td>
                                        </tr>
                                    ) : (
                                        books.map((book) => (
                                            <tr key={book.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="w-12 h-16 bg-blue-100 rounded-md border border-blue-200 flex items-center justify-center shrink-0">
                                                        <span className="text-xs font-bold text-blue-500">{book.author?.substring(0, 3).toUpperCase()}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <p className="font-bold text-slate-900 text-base">{book.title}</p>
                                                    <p className="text-slate-500 mt-0.5">by {book.author}</p>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold border border-slate-200">{book.category}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${book.status === 'approved' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-600 border-orange-200'}`}>
                                                        {book.status || 'approved'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 font-semibold">{book.downloads || '0'}</td>
                                                <td className="px-6 py-4 flex items-center gap-1 mt-2 text-amber-500">
                                                    <Star className="w-4 h-4 fill-current" />
                                                    <span className="font-bold text-slate-700 ml-1">{book.rating || '--'}</span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-3 text-slate-400">
                                                        <button onClick={() => openEditModal(book)} className="hover:text-[#000AC3] transition-colors" title="Edit"><Edit2 className="w-4 h-4" /></button>
                                                        <button onClick={() => handleDelete(book.id)} className="hover:text-red-500 transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl relative">
                        <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-4">{editingBook ? 'Edit Book' : 'Add New Book'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Book Title</label>
                                <input required value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. Concept of Physics" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Author Name</label>
                                <input required value={formData.author} onChange={e => setFormData({ ...formData, author: e.target.value })} type="text" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="e.g. H.C. Verma" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
                                <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]">
                                    <option value="JEE">JEE</option>
                                    <option value="NEET">NEET</option>
                                    <option value="Class 11">Class 11</option>
                                    <option value="Class 12">Class 12</option>
                                    <option value="General">General</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">File / PDF URL</label>
                                <input value={formData.fileUrl} onChange={e => setFormData({ ...formData, fileUrl: e.target.value })} type="url" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]" placeholder="https://example.com/book.pdf" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                                <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] resize-none" rows={2} placeholder="Brief description of the book..." />
                            </div>
                            <button disabled={isSubmitting} type="submit" className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 mt-6 md:mt-4">
                                {isSubmitting ? (editingBook ? 'Saving...' : 'Uploading...') : (editingBook ? 'Save Changes' : 'Save Book')}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
