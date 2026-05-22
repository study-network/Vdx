"use client";
import { useState } from 'react';
import { X, Loader2, RefreshCw, Clock, Bomb, Users, Image, CheckCircle2 } from 'lucide-react';

interface EditModalProps {
    group: any;
    onClose: () => void;
    onSaved: () => void;
}

export default function GroupEditModal({ group, onClose, onSaved }: EditModalProps) {
    const [form, setForm] = useState({
        name: group.name || '',
        description: group.description || '',
        avatarUrl: group.avatar_url || '',
        maxMembers: group.max_members || 90,
        isPrivate: group.is_private || false,
        weeklyXpGoal: group.weekly_xp_goal || 5000,
        chatStartTime: group.chat_start_time || '',
        chatEndTime: group.chat_end_time || '',
        selfDestructEnabled: group.self_destruct_enabled || false,
        selfDestructHours: group.self_destruct_hours || 24,
    });
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [inviteCode, setInviteCode] = useState(group.invite_code);

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch('/api/admin/study-groups', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'update', groupId: group.id, ...form })
            });
            const data = await res.json();
            if (data.success) onSaved();
            else alert(data.error);
        } catch (e) { console.error(e); }
        finally { setSaving(false); }
    };

    const handleRefreshInvite = async () => {
        setRefreshing(true);
        try {
            const res = await fetch('/api/admin/study-groups', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'refresh_invite', groupId: group.id })
            });
            const data = await res.json();
            if (data.success) setInviteCode(data.data.invite_code);
        } catch (e) { console.error(e); }
        finally { setRefreshing(false); }
    };

    const inputCls = "w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] text-sm transition-all";
    const labelCls = "text-xs font-bold uppercase tracking-wider text-slate-500";

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
                <div className="sticky top-0 bg-white/90 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
                    <h2 className="text-xl font-bold text-slate-900">Edit Study Lounge</h2>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"><X className="w-5 h-5" /></button>
                </div>
                <div className="p-6 space-y-5">
                    {/* Name */}
                    <div className="space-y-1">
                        <label className={labelCls}>Lounge Name</label>
                        <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={inputCls} />
                    </div>
                    {/* Description */}
                    <div className="space-y-1">
                        <label className={labelCls}>Description</label>
                        <textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={2} className={inputCls} />
                    </div>
                    {/* Avatar URL */}
                    <div className="space-y-1">
                        <label className={labelCls}><Image className="w-3 h-3 inline mr-1" />Profile Picture URL</label>
                        <input value={form.avatarUrl} onChange={e => setForm({...form, avatarUrl: e.target.value})} placeholder="https://..." className={inputCls} />
                        {form.avatarUrl && <img src={form.avatarUrl} className="w-16 h-16 rounded-xl object-cover mt-2 border" alt="avatar" />}
                    </div>
                    {/* Invite Code */}
                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <div>
                            <p className={labelCls}>Invite Code</p>
                            <p className="text-lg font-black text-[#000AC3] mt-1 select-all">{inviteCode}</p>
                        </div>
                        <button onClick={handleRefreshInvite} disabled={refreshing} className="flex items-center gap-1.5 px-4 py-2 bg-[#000AC3] text-white rounded-lg text-sm font-bold hover:bg-blue-800 disabled:opacity-50">
                            {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Refresh
                        </button>
                    </div>
                    {/* Member Limit */}
                    <div className="space-y-2">
                        <div className="flex justify-between"><span className={labelCls}><Users className="w-3 h-3 inline mr-1" />Member Limit</span><span className="text-sm font-bold text-[#000AC3]">{form.maxMembers}/90</span></div>
                        <input type="range" min={5} max={90} step={5} value={form.maxMembers} onChange={e => setForm({...form, maxMembers: parseInt(e.target.value)})} className="w-full accent-[#000AC3]" />
                    </div>
                    {/* Private Toggle */}
                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <span className="text-sm font-bold text-slate-700">Private Room</span>
                        <input type="checkbox" checked={form.isPrivate} onChange={e => setForm({...form, isPrivate: e.target.checked})} className="w-5 h-5 accent-[#000AC3]" />
                    </div>
                    {/* Chat Schedule */}
                    <div className="bg-amber-50/50 rounded-xl p-4 border border-amber-200/50 space-y-3">
                        <p className="text-sm font-bold text-amber-800 flex items-center gap-1.5"><Clock className="w-4 h-4" /> Chat Schedule (IST)</p>
                        <p className="text-xs text-amber-600">Set active hours. Leave empty for 24/7.</p>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className={labelCls}>Opens at</label>
                                <input type="time" value={form.chatStartTime} onChange={e => setForm({...form, chatStartTime: e.target.value})} className={inputCls} />
                            </div>
                            <div className="space-y-1">
                                <label className={labelCls}>Closes at</label>
                                <input type="time" value={form.chatEndTime} onChange={e => setForm({...form, chatEndTime: e.target.value})} className={inputCls} />
                            </div>
                        </div>
                    </div>
                    {/* Self-Destruct */}
                    <div className="bg-red-50/50 rounded-xl p-4 border border-red-200/50 space-y-3">
                        <div className="flex items-center justify-between">
                            <p className="text-sm font-bold text-red-800 flex items-center gap-1.5"><Bomb className="w-4 h-4" /> Self-Destruct Messages</p>
                            <input type="checkbox" checked={form.selfDestructEnabled} onChange={e => setForm({...form, selfDestructEnabled: e.target.checked})} className="w-5 h-5 accent-red-500" />
                        </div>
                        {form.selfDestructEnabled && (
                            <div className="space-y-1">
                                <label className={labelCls}>Auto-delete after (hours)</label>
                                <select value={form.selfDestructHours} onChange={e => setForm({...form, selfDestructHours: parseInt(e.target.value)})} className={inputCls}>
                                    <option value={1}>1 Hour</option><option value={6}>6 Hours</option><option value={12}>12 Hours</option><option value={24}>24 Hours</option>
                                </select>
                            </div>
                        )}
                    </div>
                    {/* Save Button */}
                    <button onClick={handleSave} disabled={saving} className="w-full py-4 bg-[#000AC3] text-white font-black rounded-xl shadow-xl hover:bg-blue-800 disabled:opacity-50 flex items-center justify-center gap-2">
                        {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>
        </div>
    );
}
