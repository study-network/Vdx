"use client"

import { useState, useEffect } from 'react';
import { BookPlus, Search, Edit2, Trash2, Star, X, Loader2, CheckCircle2, XCircle, Clock, Wrench, UploadCloud, FileText, ImageIcon, Link2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase-client';

export default function ManageBooksPage() {
    const [books, setBooks] = useState<any[]>([]);
    const [pendingBooks, setPendingBooks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBook, setEditingBook] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'approved' | 'pending'>('approved');

    const emptyBook = { 
        title: '', 
        author: '', 
        category: 'JEE', 
        bookType: 'New Edition',
        bookType2: 'Study',
        class: '11th',
        downloads: '0', 
        rating: '5.0', 
        fileUrl: '', 
        coverUrl: '',
        description: '' 
    };

    const [formData, setFormData] = useState(emptyBook);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isMaintenance, setIsMaintenance] = useState(false);
    const [togglingMaintenance, setTogglingMaintenance] = useState(false);

    // Upload states
    const [pdfUploadMethod, setPdfUploadMethod] = useState<'upload' | 'link'>('link');
    const [coverUploadMethod, setCoverUploadMethod] = useState<'upload' | 'link'>('link');
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [uploadProgress, setUploadProgress] = useState<{ pdf: number, cover: number }>({ pdf: 0, cover: 0 });

    const fetchBooks = async () => {
        try {
            const [approvedRes, pendingRes] = await Promise.all([
                fetch('/api/books?status=all'),
                fetch('/api/books?status=pending'),
            ]);
            const approvedData = await approvedRes.json();
            const pendingData = await pendingRes.json();
            if (approvedData.success) {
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
        setPdfUploadMethod('link');
        setCoverUploadMethod('link');
        setPdfFile(null);
        setCoverFile(null);
        setUploadProgress({ pdf: 0, cover: 0 });
        setIsModalOpen(true);
    };

    const openEditModal = (book: any) => {
        setEditingBook(book);
        setFormData({
            title: book.title || '',
            author: book.author || '',
            category: book.category || 'JEE',
            bookType: book.bookType || 'New Edition',
            bookType2: book.bookType2 || 'Study',
            class: book.class || '11th',
            downloads: book.downloads?.toString() || '0',
            rating: book.rating?.toString() || '5.0',
            fileUrl: book.fileUrl || '',
            coverUrl: book.coverUrl || '',
            description: book.description || '',
        });
        setPdfUploadMethod('link');
        setCoverUploadMethod('link');
        setPdfFile(null);
        setCoverFile(null);
        setUploadProgress({ pdf: 0, cover: 0 });
        setIsModalOpen(true);
    };

    const uploadFile = async (file: File, bucket: string, setProgress: (p: number) => void) => {
        const fileName = `${Date.now()}-${file.name.replace(/\s/g, '_')}`;
        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: false,
            });

        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage
            .from(bucket)
            .getPublicUrl(data.path);

        return publicUrl;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            let finalFileUrl = formData.fileUrl;
            let finalCoverUrl = formData.coverUrl;

            // Handle PDF Upload
            if (pdfUploadMethod === 'upload' && pdfFile) {
                if (pdfFile.size > 50 * 1024 * 1024) {
                    alert('PDF file size must be less than 50MB. Please use a link instead.');
                    setIsSubmitting(false);
                    return;
                }
                finalFileUrl = await uploadFile(pdfFile, 'books', (p) => setUploadProgress(prev => ({ ...prev, pdf: p })));
            }

            // Handle Cover Image Upload
            if (coverUploadMethod === 'upload' && coverFile) {
                finalCoverUrl = await uploadFile(coverFile, 'cover_image', (p) => setUploadProgress(prev => ({ ...prev, cover: p })));
            }

            const submissionData = {
                ...formData,
                fileUrl: finalFileUrl,
                coverUrl: finalCoverUrl
            };

            if (editingBook) {
                const res = await fetch(`/api/books?id=${editingBook.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(submissionData)
                });
                const data = await res.json();
                if (data.success) {
                    setIsModalOpen(false);
                    fetchBooks();
                }
            } else {
                const res = await fetch('/api/books', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...submissionData, source: 'admin', uploadedBy: 'admin' })
                });
                const data = await res.json();
                if (data.success) {
                    setIsModalOpen(false);
                    setFormData(emptyBook);
                    fetchBooks();
                }
            }
        } catch (error: any) {
            console.error(error);
            alert(`Error: ${error.message}`);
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
                                {book.coverUrl ? (
                                    <img src={book.coverUrl} alt={book.title} className="w-16 h-24 rounded-lg object-cover border border-orange-100 shadow-sm" />
                                ) : (
                                    <div className="w-16 h-24 bg-orange-50 rounded-lg border border-orange-200 flex items-center justify-center shrink-0">
                                        <Clock className="w-6 h-6 text-orange-400" />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-base">{book.title}</h3>
                                            <p className="text-slate-500 text-sm">by {book.author}</p>
                                        </div>
                                        <span className="px-3 py-1 bg-orange-50 text-orange-600 rounded-full text-xs font-bold border border-orange-200 shrink-0">
                                            Pending Review
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 mt-2">
                                        <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] text-slate-600 font-bold border border-slate-200 uppercase">{book.category}</span>
                                        {book.class && <span className="text-[10px] text-slate-400 font-bold uppercase">Class {book.class}</span>}
                                        {book.bookType && <span className="text-[10px] text-blue-500 font-bold uppercase">{book.bookType}</span>}
                                    </div>
                                    <div className="mt-2 text-xs text-slate-500 line-clamp-1">
                                        {book.fileUrl && (
                                            <a href={book.fileUrl} target="_blank" rel="noreferrer" className="text-[#000AC3] hover:underline flex items-center gap-1">
                                                <FileText className="w-3 h-3" />
                                                View PDF Source
                                            </a>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-4">
                                        <button
                                            onClick={() => handleApprove(book.id)}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-bold shadow-md shadow-green-100 hover:bg-green-700 transition-colors">
                                            <CheckCircle2 className="w-4 h-4" />
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleReject(book.id)}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-white text-red-600 rounded-lg text-sm font-bold border border-red-200 hover:bg-red-50 transition-colors">
                                            <XCircle className="w-4 h-4" />
                                            Reject
                                        </button>
                                        <button
                                            onClick={() => openEditModal(book)}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-slate-50 text-slate-600 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-100 transition-colors">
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
                                                    {book.coverUrl ? (
                                                        <img src={book.coverUrl} alt={book.title} className="w-12 h-16 rounded-md object-cover border border-slate-200 shadow-sm" />
                                                    ) : (
                                                        <div className="w-12 h-16 bg-blue-100 rounded-md border border-blue-200 flex items-center justify-center shrink-0">
                                                            <span className="text-xs font-bold text-blue-500">{book.author?.substring(0, 3).toUpperCase()}</span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <p className="font-bold text-slate-900 text-base">{book.title}</p>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <span className="text-slate-500 text-xs">by {book.author}</span>
                                                            {book.bookType && <span className="text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded-md font-bold uppercase">{book.bookType}</span>}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col gap-1">
                                                        <span className="w-fit px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold border border-slate-200">{book.category}</span>
                                                        {book.class && <span className="text-[10px] text-slate-400 font-bold ml-1">Class {book.class}</span>}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${book.status === 'approved' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-600 border-orange-200'}`}>
                                                        {book.status || 'approved'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 font-semibold">{book.downloads || '0'}</td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-1 text-amber-500">
                                                        <Star className="w-4 h-4 fill-current" />
                                                        <span className="font-bold text-slate-700 ml-1">{book.rating || '--'}</span>
                                                    </div>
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
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
                        <div className="sticky top-0 bg-white/80 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
                            <h2 className="text-xl font-bold text-slate-900">{editingBook ? 'Edit Book' : 'Add New Book'}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6">
                            {/* Basic Info Section */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Book Title</label>
                                    <input required value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} type="text" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all" placeholder="e.g. Concept of Physics" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Author Name</label>
                                    <input required value={formData.author} onChange={e => setFormData({ ...formData, author: e.target.value })} type="text" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all" placeholder="e.g. H.C. Verma" />
                                </div>
                            </div>

                            {/* Classification Section */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Book Type</label>
                                    <select value={formData.bookType} onChange={e => setFormData({ ...formData, bookType: e.target.value })} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all">
                                        <option value="New Edition">New Edition</option>
                                        <option value="Old Edition">Old Edition</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Sub Type</label>
                                    <select value={formData.bookType2} onChange={e => setFormData({ ...formData, bookType2: e.target.value })} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all">
                                        <option value="Study">Study</option>
                                        <option value="Entertainment">Entertainment</option>
                                        <option value="Comic">Comic</option>
                                        <option value="Notes">Notes</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Exam Category</label>
                                    <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all">
                                        <option value="JEE">JEE</option>
                                        <option value="NEET">NEET</option>
                                        <option value="CUET">CUET</option>
                                        <option value="Boards">Boards</option>
                                        <option value="Foundation">Foundation</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Class</label>
                                    <select value={formData.class} onChange={e => setFormData({ ...formData, class: e.target.value })} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all">
                                        <option value="6th">6th</option>
                                        <option value="7th">7th</option>
                                        <option value="8th">8th</option>
                                        <option value="9th">9th</option>
                                        <option value="10th">10th</option>
                                        <option value="11th">11th</option>
                                        <option value="12th">12th</option>
                                        <option value="Dropper">Dropper</option>
                                    </select>
                                </div>
                            </div>

                            {/* Description */}
                            <div className="space-y-1">
                                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Book Description</label>
                                <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all resize-none" rows={3} placeholder="Tell students what's special about this book..." />
                            </div>

                            {/* Book Upload Section */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                                        <FileText className="w-4 h-4 text-[#000AC3]" />
                                        Book PDF Source
                                    </label>
                                    <div className="flex bg-slate-100 p-1 rounded-lg">
                                        <button type="button" onClick={() => setPdfUploadMethod('upload')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${pdfUploadMethod === 'upload' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-500'}`}>Upload PDF</button>
                                        <button type="button" onClick={() => setPdfUploadMethod('link')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${pdfUploadMethod === 'link' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-500'}`}>Link</button>
                                    </div>
                                </div>
                                {pdfUploadMethod === 'upload' ? (
                                    <div className={`relative border-2 border-dashed rounded-2xl p-8 transition-all flex flex-col items-center justify-center gap-2 ${pdfFile ? 'border-green-400 bg-green-50/30' : 'border-slate-200 hover:border-[#000AC3]/40 bg-slate-50/50'}`}>
                                        <input type="file" accept=".pdf" onChange={e => setPdfFile(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer" />
                                        <UploadCloud className={`w-10 h-10 ${pdfFile ? 'text-green-500' : 'text-slate-300'}`} />
                                        <div className="text-center">
                                            <p className="text-sm font-bold text-slate-700">{pdfFile ? pdfFile.name : 'Click or drag to upload PDF'}</p>
                                            <p className="text-[10px] text-slate-400 mt-1 font-medium">Max size: 50MB · Only .pdf allowed</p>
                                        </div>
                                        {pdfFile && (
                                            <div className="mt-2 flex items-center gap-2 text-[10px] font-bold text-green-600 bg-green-100 px-3 py-1 rounded-full">
                                                <CheckCircle2 className="w-3 h-3" />
                                                File selected ({(pdfFile.size / (1024 * 1024)).toFixed(2)} MB)
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input value={formData.fileUrl} onChange={e => setFormData({ ...formData, fileUrl: e.target.value })} type="url" className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all" placeholder="https://example.com/book-file.pdf" />
                                    </div>
                                )}
                            </div>

                            {/* Cover Image Upload Section */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                                        <ImageIcon className="w-4 h-4 text-[#000AC3]" />
                                        Book Cover Image
                                    </label>
                                    <div className="flex bg-slate-100 p-1 rounded-lg">
                                        <button type="button" onClick={() => setCoverUploadMethod('upload')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${coverUploadMethod === 'upload' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-500'}`}>Upload Image</button>
                                        <button type="button" onClick={() => setCoverUploadMethod('link')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${coverUploadMethod === 'link' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-500'}`}>Link</button>
                                    </div>
                                </div>
                                {coverUploadMethod === 'upload' ? (
                                    <div className={`relative border-2 border-dashed rounded-2xl p-8 transition-all flex flex-col items-center justify-center gap-2 ${coverFile ? 'border-green-400 bg-green-50/30' : 'border-slate-200 hover:border-[#000AC3]/40 bg-slate-50/50'}`}>
                                        <input type="file" accept="image/*" onChange={e => setCoverFile(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer" />
                                        <UploadCloud className={`w-10 h-10 ${coverFile ? 'text-green-500' : 'text-slate-300'}`} />
                                        <div className="text-center">
                                            <p className="text-sm font-bold text-slate-700">{coverFile ? coverFile.name : 'Click or drag to upload Cover'}</p>
                                            <p className="text-[10px] text-slate-400 mt-1 font-medium">Recommended: 300x450px</p>
                                        </div>
                                        {coverFile && (
                                            <div className="mt-2 flex items-center gap-2 text-[10px] font-bold text-green-600 bg-green-100 px-3 py-1 rounded-full">
                                                <CheckCircle2 className="w-3 h-3" />
                                                Cover selected
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input value={formData.coverUrl} onChange={e => setFormData({ ...formData, coverUrl: e.target.value })} type="url" className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all" placeholder="https://example.com/cover.jpg" />
                                    </div>
                                )}
                            </div>

                            <button disabled={isSubmitting} type="submit" className="w-full py-4 bg-[#000AC3] text-white font-black rounded-2xl shadow-xl shadow-blue-200 hover:bg-blue-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2 text-lg">
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        {editingBook ? 'Saving Changes...' : 'Uploading Book...'}
                                    </>
                                ) : (
                                    <>
                                        <BookPlus className="w-5 h-5" />
                                        {editingBook ? 'Update Book' : 'Save & Publish Book'}
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
