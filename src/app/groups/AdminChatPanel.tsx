"use client";
import { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';

interface ChatPanelProps {
    group: any;
    onClose: () => void;
}

export default function AdminChatPanel({ group, onClose }: ChatPanelProps) {
    const [messages, setMessages] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const intervalRef = useRef<any>(null);

    const fetchMessages = async () => {
        try {
            const res = await fetch(`/api/admin/study-groups?action=messages&groupId=${group.id}`);
            const data = await res.json();
            if (data.success) setMessages(data.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        fetchMessages();
        intervalRef.current = setInterval(fetchMessages, 4000);
        return () => clearInterval(intervalRef.current);
    }, [group.id]);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, [messages]);

    const handleSend = async () => {
        if (!text.trim() || sending) return;
        setSending(true);
        try {
            const res = await fetch('/api/admin/study-groups', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'send_message', groupId: group.id, messageText: text.trim() })
            });
            const data = await res.json();
            if (data.success) { setText(''); fetchMessages(); }
        } catch (e) { console.error(e); }
        finally { setSending(false); }
    };

    const isAdmin = (msg: any) => msg.user_id === 'admin_panel' || msg.sender_name === 'VidyaX Admin';

    const formatTime = (ts: string) => {
        const d = new Date(ts);
        return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
                {/* Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-gradient-to-r from-[#000AC3]/5 to-transparent">
                    <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-5 h-5 text-slate-500" /></button>
                    <div className="w-10 h-10 rounded-xl bg-[#000AC3]/10 flex items-center justify-center text-lg font-black text-[#000AC3]">
                        {group.name?.substring(0, 2)}
                    </div>
                    <div className="flex-1">
                        <h3 className="font-bold text-slate-900">{group.name}</h3>
                        <p className="text-[11px] text-slate-400 font-semibold">Admin Chat · Messages visible to all members</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-5 h-5 text-slate-400" /></button>
                </div>

                {/* Messages */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-slate-50/50">
                    {loading ? (
                        <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-[#000AC3]" /></div>
                    ) : messages.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-slate-400 font-semibold text-sm">No messages yet. Start the conversation!</div>
                    ) : (
                        messages.map((msg) => {
                            const admin = isAdmin(msg);
                            return (
                                <div key={msg.id} className={`flex ${admin ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${admin ? 'bg-gradient-to-br from-[#000AC3] to-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-800'}`}>
                                        <div className="flex items-center gap-1.5 mb-0.5">
                                            <span className={`text-[11px] font-bold ${admin ? 'text-blue-200' : 'text-slate-500'}`}>{msg.sender_name}</span>
                                            {admin && (
                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-white/20 rounded text-[8px] font-black uppercase tracking-wider text-white/90">
                                                    <ShieldCheck className="w-2.5 h-2.5" /> Admin
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.message_text}</p>
                                        <p className={`text-[10px] mt-1 ${admin ? 'text-blue-200/70' : 'text-slate-400'} text-right`}>{formatTime(msg.created_at)}</p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Input */}
                <div className="px-5 py-3 border-t border-slate-100 bg-white">
                    <div className="flex gap-2">
                        <input
                            value={text} onChange={e => setText(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                            placeholder="Type as VidyaX Admin..."
                            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]"
                        />
                        <button onClick={handleSend} disabled={sending || !text.trim()} className="px-5 py-3 bg-[#000AC3] text-white rounded-xl font-bold hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5">
                            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
