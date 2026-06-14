"use client"

import { useState, useEffect } from 'react';
import { Bell, Send, Trash2, X, Loader2, Info, Zap, AlertTriangle, Megaphone, ChevronDown, Link, Image } from 'lucide-react';

const TYPES = [
    { value: 'info', label: 'Info', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Info },
    { value: 'update', label: 'Update', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: Zap },
    { value: 'alert', label: 'Alert', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: AlertTriangle },
    { value: 'promo', label: 'Promo', color: 'bg-pink-100 text-pink-700 border-pink-200', icon: Megaphone },
];

function getTypeConfig(type: string) {
    return TYPES.find(t => t.value === type) || TYPES[0];
}

function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function parseMessageContent(rawMessage: string) {
    try {
        if (rawMessage.startsWith('{') && rawMessage.endsWith('}')) {
            const parsed = JSON.parse(rawMessage);
            if (parsed && typeof parsed === 'object') {
                return {
                    message: parsed.text || '',
                    image: parsed.image || '',
                    link: parsed.link || '',
                };
            }
        }
    } catch (_) {}
    return {
        message: rawMessage,
        image: '',
        link: '',
    };
}

export default function NotificationsPage() {
    const [notifications, setNotifications] = useState<any[]>([]);
    const [apps, setApps] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const [form, setForm] = useState({
        appId: 'vidyax',
        title: '',
        message: '',
        type: 'info',
        image: '',
        link: '',
    });

    const fetchData = async () => {
        try {
            const [nRes, aRes] = await Promise.all([
                fetch('/api/notifications'),
                fetch('/api/apps'),
            ]);
            const nData = await nRes.json();
            const aData = await aRes.json();
            if (nData.success) setNotifications(nData.data);
            if (aData.success) setApps(aData.data);
        } catch (err) {
            console.error('Failed to fetch:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title.trim() || !form.message.trim()) return;
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (data.success) {
                setIsModalOpen(false);
                setForm({ appId: 'vidyax', title: '', message: '', type: 'info', image: '', link: '' });
                fetchData();
            }
        } catch (err) {
            console.error('Send error:', err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/notifications?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setNotifications(prev => prev.filter(n => n.id !== id));
            }
        } catch (err) {
            console.error('Delete error:', err);
        } finally {
            setDeletingId(null);
        }
    };

    const globalCount = notifications.filter(n => n.appId === 'vidyax').length;
    const appCount = notifications.filter(n => n.appId !== 'vidyax').length;

    const getAppName = (appId: string) => {
        if (appId === 'vidyax') return 'VidyaX (Global)';
        const app = apps.find(a => a.id === appId);
        return app?.title || app?.name || appId;
    };

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Notifications</h1>
                    <p className="text-slate-500 mt-1">Send and manage push notifications for VidyaX and connected apps.</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors"
                >
                    <Send className="w-5 h-5" />
                    Send Notification
                </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                    <p className="text-sm font-semibold text-slate-500">Total Sent</p>
                    <p className="text-3xl font-black text-slate-900 mt-1">{notifications.length}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#000AC3]"></div>
                        <p className="text-sm font-semibold text-slate-500">VidyaX Global</p>
                    </div>
                    <p className="text-3xl font-black text-[#000AC3] mt-1">{globalCount}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                        <p className="text-sm font-semibold text-slate-500">App-Specific</p>
                    </div>
                    <p className="text-3xl font-black text-emerald-600 mt-1">{appCount}</p>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4">Type</th>
                                <th className="px-6 py-4">Title</th>
                                <th className="px-6 py-4">Message</th>
                                <th className="px-6 py-4">Target</th>
                                <th className="px-6 py-4">Sent</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-12 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading notifications...
                                    </td>
                                </tr>
                            ) : notifications.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-12 text-slate-500">
                                        <Bell className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                                        <p className="font-semibold">No notifications yet</p>
                                        <p className="text-sm mt-1">Click &ldquo;Send Notification&rdquo; to get started.</p>
                                    </td>
                                </tr>
                            ) : (
                                notifications.map((n) => {
                                    const typeConf = getTypeConfig(n.type || 'info');
                                    const TypeIcon = typeConf.icon;
                                    const { message: displayMsg, image, link } = parseMessageContent(n.message || '');
                                    return (
                                        <tr key={n.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${typeConf.color}`}>
                                                    <TypeIcon className="w-3.5 h-3.5" />
                                                    {typeConf.label}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-slate-900 max-w-[200px] truncate">{n.title}</td>
                                            <td className="px-6 py-4 text-slate-500 max-w-[280px] truncate">
                                                <div>{displayMsg}</div>
                                                {(image || link) && (
                                                    <div className="flex gap-2 mt-1">
                                                        {image && (
                                                            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100">
                                                                <Image className="w-2.5 h-2.5" /> Image
                                                            </span>
                                                        )}
                                                        {link && (
                                                            <span className="inline-flex items-center gap-1 text-[10px] bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 truncate max-w-[150px]" title={link}>
                                                                <Link className="w-2.5 h-2.5 text-slate-400" /> Link
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${n.appId === 'vidyax' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                                    {getAppName(n.appId)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 text-sm">{n.createdAt ? timeAgo(n.createdAt) : '--'}</td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleDelete(n.id)}
                                                    disabled={deletingId === n.id}
                                                    className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50"
                                                >
                                                    {deletingId === n.id
                                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                                        : <Trash2 className="w-4 h-4" />}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Send Notification Modal ── */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl relative">
                        <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold text-slate-900 mb-1">Send Notification</h2>
                        <p className="text-sm text-slate-500 mb-5">Choose a target and compose your message.</p>

                        <form onSubmit={handleSend} className="space-y-4">
                            {/* Target */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Target</label>
                                <div className="relative">
                                    <select
                                        value={form.appId}
                                        onChange={e => setForm({ ...form, appId: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] appearance-none bg-white pr-10"
                                    >
                                        <option value="vidyax">VidyaX (Global — all users)</option>
                                        {apps.map(app => (
                                            <option key={app.id} value={app.id}>{app.title || app.name}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Type Pills */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Type</label>
                                <div className="flex gap-2">
                                    {TYPES.map(t => {
                                        const Icon = t.icon;
                                        const isSelected = form.type === t.value;
                                        return (
                                            <button
                                                key={t.value}
                                                type="button"
                                                onClick={() => setForm({ ...form, type: t.value })}
                                                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold border transition-all ${isSelected
                                                    ? t.color + ' ring-2 ring-offset-1 ring-current shadow-sm'
                                                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                                                    }`}
                                            >
                                                <Icon className="w-4 h-4" />
                                                {t.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Title */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Title</label>
                                <input
                                    required
                                    maxLength={150}
                                    value={form.title}
                                    onChange={e => setForm({ ...form, title: e.target.value })}
                                    type="text"
                                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3]"
                                    placeholder="e.g. New Chapter Released!"
                                />
                                <p className="text-xs text-slate-400 mt-1 text-right">{form.title.length}/150</p>
                            </div>

                            {/* Message */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Message</label>
                                <textarea
                                    required
                                    value={form.message}
                                    onChange={e => setForm({ ...form, message: e.target.value })}
                                    rows={3}
                                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] resize-none"
                                    placeholder="Write the notification body..."
                                />
                            </div>

                            {/* Image URL */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Image URL (Optional)</label>
                                <input
                                    value={form.image}
                                    onChange={e => setForm({ ...form, image: e.target.value })}
                                    type="url"
                                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm"
                                    placeholder="https://example.com/image.jpg"
                                />
                            </div>

                            {/* Redirect Link */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Redirect Link (Optional)</label>
                                <input
                                    value={form.link}
                                    onChange={e => setForm({ ...form, link: e.target.value })}
                                    type="text"
                                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#000AC3] text-sm"
                                    placeholder="https://example.com/page or webview url"
                                />
                            </div>

                            <button
                                disabled={isSubmitting}
                                type="submit"
                                className="w-full py-3 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
                            >
                                {isSubmitting ? (
                                    <><Loader2 className="w-5 h-5 animate-spin" /> Sending...</>
                                ) : (
                                    <><Send className="w-5 h-5" /> Send Notification</>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
