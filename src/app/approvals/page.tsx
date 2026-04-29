"use client"

import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, FileText, ChevronRight, Loader2, Trophy, BookOpen, Inbox } from 'lucide-react';

interface ReviewItem {
    id: string;
    type: 'book' | 'achiever';
    title: string;
    subtitle: string;
    author: string;
    email: string;
    date: string;
    status: 'pending' | 'approved' | 'rejected';
}

export default function ApprovalsPage() {
    const [items, setItems] = useState<ReviewItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'book' | 'achiever'>('all');
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    const fetchItems = async () => {
        try {
            const [booksRes, achieversRes] = await Promise.all([
                fetch('/api/books').then(r => r.json()),
                fetch('/api/achievers').then(r => r.json()),
            ]);

            const bookItems: ReviewItem[] = (booksRes.data || []).map((b: any) => ({
                id: b.id,
                type: 'book' as const,
                title: b.title,
                subtitle: `${b.category} • ${b.author}`,
                author: b.author || 'Admin',
                email: 'admin@vidyax.com',
                date: b.createdAt || new Date().toISOString(),
                status: b.status || 'pending',
            }));

            const achieverItems: ReviewItem[] = (achieversRes.data || []).map((a: any) => ({
                id: a.id,
                type: 'achiever' as const,
                title: a.name,
                subtitle: `AIR ${a.rank} • ${a.exam}`,
                author: a.name || 'Student',
                email: a.email || '',
                date: a.createdAt || new Date().toISOString(),
                status: a.status || 'pending',
            }));

            setItems([...bookItems, ...achieverItems].sort((a, b) =>
                new Date(b.date).getTime() - new Date(a.date).getTime()
            ));
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchItems(); }, []);

    const handleAction = async (item: ReviewItem, action: 'approved' | 'rejected') => {
        setActionLoading(item.id);
        try {
            const endpoint = item.type === 'book' ? '/api/books' : '/api/achievers';

            if (action === 'rejected') {
                // Delete on reject
                await fetch(`${endpoint}?id=${item.id}`, { method: 'DELETE' });
                setItems(prev => prev.filter(i => i.id !== item.id));
            } else {
                // Approve — update status
                await fetch(`${endpoint}?id=${item.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'approved' })
                });
                setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'approved' } : i));
            }
        } catch (error) {
            console.error(error);
        } finally {
            setActionLoading(null);
        }
    };

    const filtered = filter === 'all' ? items : items.filter(i => i.type === filter);
    const bookCount = items.filter(i => i.type === 'book').length;
    const achieverCount = items.filter(i => i.type === 'achiever').length;

    const formatDate = (dateStr: string) => {
        try {
            const d = new Date(dateStr);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch { return dateStr; }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Content Review Queue</h1>
                    <p className="text-slate-500 mt-1">Review and manage all books and achiever entries on the platform.</p>
                </div>

                <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
                    <button onClick={() => setFilter('all')} className={`px-4 py-1.5 rounded-md text-sm font-bold transition-colors ${filter === 'all' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                        All ({items.length})
                    </button>
                    <button onClick={() => setFilter('book')} className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${filter === 'book' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                        Books ({bookCount})
                    </button>
                    <button onClick={() => setFilter('achiever')} className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${filter === 'achiever' ? 'bg-white text-[#000AC3] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                        Achievers ({achieverCount})
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">Review Queue</h2>
                    <span className="text-sm text-slate-500 font-medium">{filtered.length} items</span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-white text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4">Item Type</th>
                                <th className="px-6 py-4">Title / Name</th>
                                <th className="px-6 py-4">Added By</th>
                                <th className="px-6 py-4">Date</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-16 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading review queue...
                                    </td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-16 text-slate-400">
                                        <Inbox className="w-12 h-12 mx-auto mb-3 text-slate-200" />
                                        <p className="font-semibold text-slate-500">Queue is empty</p>
                                        <p className="text-sm mt-1">No items to review right now.</p>
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((item) => (
                                    <tr key={`${item.type}-${item.id}`} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            {item.type === 'book' ? (
                                                <span className="flex items-center gap-1.5 text-slate-600 font-bold bg-slate-100 px-3 py-1 rounded-md text-xs w-max">
                                                    <BookOpen className="w-3 h-3" /> Book
                                                </span>
                                            ) : (
                                                <span className="flex items-center gap-1.5 text-blue-600 font-bold bg-blue-50 px-3 py-1 rounded-md text-xs w-max border border-blue-100">
                                                    <Trophy className="w-3 h-3" /> Achiever
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="font-bold text-slate-900 text-base">{item.title}</p>
                                            <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                                                    {item.author.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-800">{item.author}</p>
                                                    {item.email && <p className="text-xs text-slate-500">{item.email}</p>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-slate-600">
                                            {formatDate(item.date)}
                                        </td>
                                        <td className="px-6 py-4">
                                            {item.status === 'approved' ? (
                                                <span className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-xs font-bold border border-green-200">Approved ✓</span>
                                            ) : item.status === 'rejected' ? (
                                                <span className="px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-bold border border-red-200">Rejected</span>
                                            ) : (
                                                <span className="px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-xs font-bold border border-amber-200">Pending Review</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2">
                                                {item.status !== 'approved' && (
                                                    <button
                                                        onClick={() => handleAction(item, 'approved')}
                                                        disabled={actionLoading === item.id}
                                                        className="p-2 bg-green-50 text-green-600 hover:bg-green-100 hover:text-green-700 rounded-md transition-colors disabled:opacity-50" title="Approve">
                                                        {actionLoading === item.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleAction(item, 'rejected')}
                                                    disabled={actionLoading === item.id}
                                                    className="p-2 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 rounded-md transition-colors disabled:opacity-50" title="Reject / Delete">
                                                    <XCircle className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
