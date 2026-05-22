"use client";

import { useState, useEffect } from 'react';
import { 
    Users, Plus, Search, Trash2, Shield, ShieldAlert, AlertTriangle, 
    X, Loader2, CheckCircle2, Sliders, Globe, Lock, BookOpen, 
    ChevronDown, ChevronUp, UserMinus, UserX, AlertOctagon, HelpCircle, 
    MessageSquare, Pencil 
} from 'lucide-react';
import GroupEditModal from './GroupEditModal';
import AdminChatPanel from './AdminChatPanel';

export default function StudyGroupsAdminPage() {
    const [groups, setGroups] = useState<any[]>([]);
    const [censoredWords, setCensoredWords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'lounges' | 'censorship'>('lounges');
    
    // Modal & creation states
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Selection state for expanded lounge roster
    const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
    const [roster, setRoster] = useState<any[]>([]);
    const [rosterLoading, setRosterLoading] = useState(false);

    // Edit & Chat modal state
    const [editGroup, setEditGroup] = useState<any | null>(null);
    const [chatGroup, setChatGroup] = useState<any | null>(null);

    // Create lounge form states
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        examCategory: 'General',
        isPrivate: false,
        weeklyXpGoal: 5000,
        maxMembers: 90
    });

    // Censorship form states
    const [newWord, setNewWord] = useState('');
    const [isAddingWord, setIsAddingWord] = useState(false);

    const categories = ['General', 'JEE', 'NEET', 'CUET', 'Boards', 'Foundation'];

    useEffect(() => {
        fetchGroups();
        fetchCensorship();
    }, []);

    const fetchGroups = async () => {
        try {
            const res = await fetch('/api/admin/study-groups?action=list');
            const data = await res.json();
            if (data.success) setGroups(data.data || []);
        } catch (e) {
            console.error('Error fetching groups:', e);
        } finally {
            setLoading(false);
        }
    };

    const fetchCensorship = async () => {
        try {
            const res = await fetch('/api/admin/censorship');
            const data = await res.json();
            if (data.success) setCensoredWords(data.data || []);
        } catch (e) {
            console.error('Error fetching censorship:', e);
        }
    };

    const fetchRoster = async (groupId: string) => {
        setRosterLoading(true);
        try {
            const res = await fetch(`/api/admin/study-groups?action=members&groupId=${groupId}`);
            const data = await res.json();
            if (data.success) setRoster(data.data || []);
        } catch (e) {
            console.error('Error fetching roster:', e);
        } finally {
            setRosterLoading(false);
        }
    };

    const handleCreateLounge = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name.trim()) return;

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/admin/study-groups', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create',
                    ...formData
                })
            });
            const data = await res.json();
            if (data.success) {
                setIsCreateModalOpen(false);
                setFormData({
                    name: '',
                    description: '',
                    examCategory: 'General',
                    isPrivate: false,
                    weeklyXpGoal: 5000,
                    maxMembers: 90
                });
                fetchGroups();
            } else {
                alert(`Failed to create lounge: ${data.error}`);
            }
        } catch (e) {
            console.error(e);
            alert('An unexpected error occurred.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteLounge = async (groupId: string) => {
        if (!confirm('Are you sure you want to permanently delete this study lounge? This action is irreversible and deletes all messages & member listings.')) return;

        try {
            const res = await fetch(`/api/admin/study-groups?groupId=${groupId}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                if (expandedGroupId === groupId) setExpandedGroupId(null);
                fetchGroups();
            }
        } catch (e) {
            console.error('Error deleting group:', e);
        }
    };

    const handleToggleExpandGroup = (groupId: string) => {
        if (expandedGroupId === groupId) {
            setExpandedGroupId(null);
        } else {
            setExpandedGroupId(groupId);
            fetchRoster(groupId);
        }
    };

    const handleModerateMember = async (groupId: string, userId: string, isBanned: boolean, suspendedHours: number) => {
        let suspendedUntil: string | null = null;
        if (suspendedHours > 0) {
            const targetTime = new Date();
            targetTime.setHours(targetTime.getHours() + suspendedHours);
            suspendedUntil = targetTime.toISOString();
        }

        try {
            const res = await fetch('/api/admin/study-groups', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'moderate',
                    groupId,
                    userId,
                    isBanned,
                    suspendedUntil
                })
            });
            const data = await res.json();
            if (data.success) {
                fetchRoster(groupId);
            } else {
                alert(`Moderation failed: ${data.error}`);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleAddCensoredWord = async (e: React.FormEvent) => {
        e.preventDefault();
        const word = newWord.trim().toLowerCase();
        if (!word) return;

        setIsAddingWord(true);
        try {
            const res = await fetch('/api/admin/censorship', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ word })
            });
            const data = await res.json();
            if (data.success) {
                setNewWord('');
                fetchCensorship();
            } else {
                alert(data.error || 'Failed to add word.');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsAddingWord(false);
        }
    };

    const handleDeleteCensoredWord = async (id: string) => {
        try {
            const res = await fetch(`/api/admin/censorship?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                fetchCensorship();
            }
        } catch (e) {
            console.error(e);
        }
    };

    const isSuspended = (suspendedUntilStr: string | null) => {
        if (!suspendedUntilStr) return false;
        return new Date(suspendedUntilStr) > new Date();
    };

    return (
        <div className="w-full mx-auto space-y-6">
            {/* Header section with rich aesthetics */}
            <div className="relative p-8 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div className="absolute top-0 right-0 w-96 h-96 bg-[#000AC3]/5 rounded-full blur-3xl -z-10 pointer-events-none" />
                <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 text-[10px] font-black tracking-wider uppercase bg-[#000AC3]/10 text-[#000AC3] rounded-full">Moderation Suite</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Study Lounges Admin</h1>
                    <p className="text-slate-500 max-w-2xl text-sm font-medium">
                        Create collaborative study rooms, enforce the 90-member limit, moderate active members, and configure real-time chat exception word filters.
                    </p>
                </div>
                <button
                    onClick={() => setIsCreateModalOpen(true)}
                    id="btn-create-lounge"
                    className="flex items-center justify-center gap-2 px-6 py-3.5 bg-[#000AC3] text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-800 hover:shadow-xl transition-all duration-200 shrink-0">
                    <Plus className="w-5 h-5" />
                    Create New Lounge
                </button>
            </div>

            {/* Tab switch mechanism with elegant design */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl w-fit">
                <button
                    onClick={() => setActiveTab('lounges')}
                    id="tab-lounges"
                    className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 ${activeTab === 'lounges' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50/50'}`}>
                    <span className="flex items-center gap-2">
                        <Users className="w-4.5 h-4.5" />
                        Lounges ({groups.length})
                    </span>
                </button>
                <button
                    onClick={() => setActiveTab('censorship')}
                    id="tab-censorship"
                    className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 ${activeTab === 'censorship' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50/50'}`}>
                    <span className="flex items-center gap-2">
                        <ShieldAlert className="w-4.5 h-4.5" />
                        Censorship Words ({censoredWords.length})
                    </span>
                </button>
            </div>

            {/* Active Lounges tab panel */}
            {activeTab === 'lounges' && (
                <div className="space-y-4">
                    {loading ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                            <Loader2 className="w-10 h-10 animate-spin text-[#000AC3] mx-auto mb-3" />
                            <p className="text-slate-500 font-bold">Loading active lounges...</p>
                        </div>
                    ) : groups.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                            <BookOpen className="w-12 h-12 text-[#000AC3]/20 mx-auto mb-3" />
                            <p className="text-slate-500 font-bold text-lg">No Active Study Lounges</p>
                            <p className="text-slate-400 text-sm mt-1 mb-6">Create a study room above to get started.</p>
                            <button
                                onClick={() => setIsCreateModalOpen(true)}
                                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-sm transition-colors">
                                Add Lounge
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4">
                            {groups.map((group) => {
                                const isExpanded = expandedGroupId === group.id;
                                return (
                                    <div 
                                        key={group.id} 
                                        className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden shadow-sm hover:shadow-md ${isExpanded ? 'border-[#000AC3]/40 ring-1 ring-[#000AC3]/20' : 'border-slate-200'}`}>
                                        <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 rounded-xl bg-[#000AC3]/5 border border-[#000AC3]/10 flex items-center justify-center font-black text-lg text-[#000AC3] shrink-0 uppercase">
                                                    {group.name?.substring(0, 2)}
                                                </div>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="font-bold text-slate-900 text-lg">{group.name}</h3>
                                                        <span className="px-2 py-0.5 bg-slate-100 text-[10px] text-slate-600 font-black rounded uppercase border border-slate-200">{group.exam_category}</span>
                                                        {group.is_private ? (
                                                            <span className="flex items-center gap-1 px-2 py-0.5 bg-red-50 text-[10px] text-red-600 font-bold rounded border border-red-100"><Lock className="w-3 h-3" /> Private</span>
                                                        ) : (
                                                            <span className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-[10px] text-green-600 font-bold rounded border border-green-100"><Globe className="w-3 h-3" /> Public</span>
                                                        )}
                                                    </div>
                                                    <p className="text-slate-500 text-sm font-medium line-clamp-1">{group.description || 'No description provided.'}</p>
                                                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-400 pt-1">
                                                        <span>Invite Code: <span className="text-[#000AC3] font-bold select-all bg-blue-50/50 px-1.5 py-0.5 rounded border border-blue-100/50">{group.invite_code}</span></span>
                                                        <span>•</span>
                                                        <span>XP Goal: <span className="text-slate-600 font-bold">{group.weekly_xp_goal} XP</span></span>
                                                        <span>•</span>
                                                        <span>Created: <span className="text-slate-500 font-medium">{new Date(group.created_at).toLocaleDateString()}</span></span>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-2 md:self-center shrink-0 flex-wrap">
                                                <button
                                                    onClick={() => setEditGroup(group)}
                                                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all">
                                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => setChatGroup(group)}
                                                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 transition-all">
                                                    <MessageSquare className="w-3.5 h-3.5" /> Chat
                                                </button>
                                                <button
                                                    onClick={() => handleToggleExpandGroup(group.id)}
                                                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition-all border ${
                                                        isExpanded 
                                                            ? 'bg-slate-100 border-slate-300 text-slate-700' 
                                                            : 'bg-[#000AC3]/5 border-transparent text-[#000AC3] hover:bg-[#000AC3]/10'
                                                    }`}>
                                                    <Users className="w-3.5 h-3.5" /> Roster
                                                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteLounge(group.id)}
                                                    className="p-2 border border-slate-200 hover:border-red-200 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                                                    title="Delete Lounge">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Expanded roster moderation drawer */}
                                        {isExpanded && (
                                            <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-5 space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-bold text-slate-800 text-sm tracking-wide uppercase">Lounge Roster & Moderation Controls</h4>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500/20 flex items-center justify-center">
                                                            <span className="w-1.5 h-1.5 bg-[#000AC3] rounded-full" />
                                                        </span>
                                                        <span className="text-xs font-bold text-slate-500 uppercase">Limit: 90 Users max</span>
                                                    </div>
                                                </div>

                                                {rosterLoading ? (
                                                    <div className="py-8 text-center text-slate-400 font-bold flex items-center justify-center gap-2">
                                                        <Loader2 className="w-4.5 h-4.5 animate-spin text-[#000AC3]" />
                                                        Retrieving member profiles...
                                                    </div>
                                                ) : roster.length === 0 ? (
                                                    <div className="py-6 text-center text-slate-400 font-semibold text-sm">
                                                        No members have joined this lounge yet.
                                                    </div>
                                                ) : (
                                                    <div className="overflow-hidden border border-slate-200/60 rounded-xl bg-white shadow-sm">
                                                        <table className="w-full text-left text-xs whitespace-nowrap">
                                                            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                                                                <tr>
                                                                    <th className="px-5 py-3">Member Name / ID</th>
                                                                    <th className="px-5 py-3">Role</th>
                                                                    <th className="px-5 py-3">Joined Date</th>
                                                                    <th className="px-5 py-3">Moderation Action</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                                                {roster.map((member) => {
                                                                    const userBanned = member.isBanned;
                                                                    const userSuspended = isSuspended(member.suspendedUntil);

                                                                    return (
                                                                        <tr key={member.userId} className="hover:bg-slate-50/50">
                                                                            <td className="px-5 py-3.5">
                                                                                <div className="flex flex-col">
                                                                                    <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                                                                                        {member.name}
                                                                                        {userBanned && (
                                                                                            <span className="px-2 py-0.5 bg-red-100 text-red-700 text-[9px] font-black rounded uppercase">Banned</span>
                                                                                        )}
                                                                                        {userSuspended && (
                                                                                            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-[9px] font-black rounded uppercase">Suspended</span>
                                                                                        )}
                                                                                    </span>
                                                                                    <span className="text-[10px] text-slate-400 select-all font-mono">{member.userId}</span>
                                                                                </div>
                                                                            </td>
                                                                            <td className="px-5 py-3.5 uppercase font-bold text-[10px] tracking-wide">
                                                                                {member.role === 'admin' || member.userId === 'admin_panel' ? (
                                                                                    <span className="text-purple-600 bg-purple-50 px-2 py-0.5 rounded border border-purple-100">★ Owner</span>
                                                                                ) : (
                                                                                    <span className="text-slate-500">Student</span>
                                                                                )}
                                                                            </td>
                                                                            <td className="px-5 py-3.5 text-slate-500">
                                                                                {new Date(member.joinedAt).toLocaleDateString()}
                                                                            </td>
                                                                            <td className="px-5 py-3.5">
                                                                                <div className="flex items-center gap-2">
                                                                                    {/* Ban toggle */}
                                                                                    <button
                                                                                        onClick={() => handleModerateMember(group.id, member.userId, !userBanned, 0)}
                                                                                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase border transition-all ${
                                                                                            userBanned 
                                                                                                ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                                                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                                                                                        }`}>
                                                                                        <UserX className="w-3.5 h-3.5" />
                                                                                        {userBanned ? 'Unban' : 'Ban'}
                                                                                    </button>

                                                                                    {/* Suspension controls */}
                                                                                    {!userBanned && (
                                                                                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                                                                                            {userSuspended ? (
                                                                                                <button
                                                                                                    onClick={() => handleModerateMember(group.id, member.userId, false, 0)}
                                                                                                    className="px-2.5 py-1 bg-white hover:bg-orange-50 text-orange-600 font-bold rounded text-[9px] uppercase shadow-sm">
                                                                                                    Lift Susp.
                                                                                                </button>
                                                                                            ) : (
                                                                                                <>
                                                                                                    <button
                                                                                                        onClick={() => handleModerateMember(group.id, member.userId, false, 1)}
                                                                                                        className="px-2 py-1 text-slate-500 hover:bg-white hover:text-slate-800 font-bold rounded text-[9px] uppercase">
                                                                                                        1h
                                                                                                    </button>
                                                                                                    <button
                                                                                                        onClick={() => handleModerateMember(group.id, member.userId, false, 24)}
                                                                                                        className="px-2 py-1 text-slate-500 hover:bg-white hover:text-slate-800 font-bold rounded text-[9px] uppercase">
                                                                                                        24h
                                                                                                    </button>
                                                                                                    <button
                                                                                                        onClick={() => handleModerateMember(group.id, member.userId, false, 72)}
                                                                                                        className="px-2 py-1 text-slate-500 hover:bg-white hover:text-slate-800 font-bold rounded text-[9px] uppercase">
                                                                                                        3d
                                                                                                    </button>
                                                                                                </>
                                                                                            )}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Censorship Words Management panel */}
            {activeTab === 'censorship' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-6">
                    <div className="space-y-1.5">
                        <h2 className="text-xl font-bold text-slate-900">Exception / Filtered Words Manager</h2>
                        <p className="text-slate-500 text-sm font-medium">
                            Add words below to censor them inside the mobile study rooms. Messages containing these words will be blocked in-app.
                        </p>
                    </div>

                    {/* Add censorship word form */}
                    <form onSubmit={handleAddCensoredWord} className="flex gap-3 max-w-lg">
                        <input
                            type="text"
                            required
                            value={newWord}
                            onChange={(e) => setNewWord(e.target.value)}
                            placeholder="Add exception word (e.g. spam)..."
                            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] text-sm transition-all"
                        />
                        <button
                            type="submit"
                            disabled={isAddingWord}
                            className="px-6 py-3 bg-[#000AC3] hover:bg-blue-800 text-white rounded-xl font-bold shadow-lg shadow-blue-100 transition-all flex items-center justify-center shrink-0 text-sm">
                            {isAddingWord ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add Word'}
                        </button>
                    </form>

                    <hr className="border-slate-100" />

                    {/* Exceptions word list with luxury tag design */}
                    <div className="space-y-4">
                        <h3 className="font-bold text-slate-700 text-xs uppercase tracking-wider">Active Censor List ({censoredWords.length} words)</h3>
                        {censoredWords.length === 0 ? (
                            <div className="py-8 text-center text-slate-400 font-semibold text-sm">
                                No exception words configured yet.
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2.5">
                                {censoredWords.map((item) => (
                                    <div 
                                        key={item.id} 
                                        className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 bg-red-50/50 hover:bg-red-50 text-red-700 rounded-xl border border-red-100 shadow-sm transition-colors text-sm font-bold">
                                        <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                                        <span>{item.word}</span>
                                        <button
                                            onClick={() => handleDeleteCensoredWord(item.id)}
                                            className="p-1 hover:bg-red-100 rounded-lg text-red-400 hover:text-red-700 transition-colors"
                                            title="Delete Word">
                                            <X className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Create Lounge Modal Dialog */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl relative border border-slate-100">
                        <div className="sticky top-0 bg-white/90 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Users className="w-5 h-5 text-[#000AC3]" />
                                Create Study Lounge
                            </h2>
                            <button 
                                onClick={() => setIsCreateModalOpen(false)} 
                                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateLounge} className="p-6 space-y-6">
                            <div className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Lounge Name</label>
                                    <input 
                                        required 
                                        value={formData.name} 
                                        onChange={e => setFormData({ ...formData, name: e.target.value })} 
                                        type="text" 
                                        maxLength={80}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all text-sm" 
                                        placeholder="e.g. JEE Scholars 2026" 
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Description</label>
                                    <textarea 
                                        value={formData.description} 
                                        onChange={e => setFormData({ ...formData, description: e.target.value })} 
                                        maxLength={200}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all resize-none text-sm" 
                                        rows={3} 
                                        placeholder="Short details about who this room is for..." 
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Exam Category</label>
                                        <select 
                                            value={formData.examCategory} 
                                            onChange={e => setFormData({ ...formData, examCategory: e.target.value })}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] transition-all text-sm font-semibold text-slate-700">
                                            {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                        </select>
                                    </div>

                                    <div className="space-y-1 flex flex-col justify-end">
                                        <div className="flex items-center justify-between border border-slate-200 bg-slate-50 rounded-xl px-4 py-3 h-[46px]">
                                            <span className="text-xs font-bold text-slate-500 uppercase">Private Room</span>
                                            <input 
                                                type="checkbox" 
                                                checked={formData.isPrivate}
                                                onChange={e => setFormData({ ...formData, isPrivate: e.target.checked })}
                                                className="w-4 h-4 accent-[#000AC3] cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-2 pt-2">
                                    <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                                        <span className="text-slate-500">Weekly XP Goal</span>
                                        <span className="text-[#000AC3] bg-blue-50 px-2 py-0.5 rounded">{formData.weeklyXpGoal} XP</span>
                                    </div>
                                    <input 
                                        type="range" 
                                        min={1000} 
                                        max={20000} 
                                        step={1000}
                                        value={formData.weeklyXpGoal}
                                        onChange={e => setFormData({ ...formData, weeklyXpGoal: parseInt(e.target.value) })}
                                        className="w-full accent-[#000AC3] h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                                    />
                                </div>

                                <div className="space-y-2 pt-2">
                                    <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                                        <span className="text-slate-500">Member Limit Capacity</span>
                                        <span className="text-slate-800 bg-slate-100 px-2 py-0.5 rounded">{formData.maxMembers} / 90 Users</span>
                                    </div>
                                    <input 
                                        type="range" 
                                        min={5} 
                                        max={90} 
                                        step={5}
                                        value={formData.maxMembers}
                                        onChange={e => setFormData({ ...formData, maxMembers: parseInt(e.target.value) })}
                                        className="w-full accent-[#000AC3] h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                                    />
                                </div>
                            </div>

                            <button 
                                type="submit" 
                                disabled={isSubmitting} 
                                className="w-full py-4 bg-[#000AC3] text-white font-black rounded-xl shadow-xl shadow-blue-100 hover:bg-blue-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2 text-base mt-4">
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Establishing Lounge...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="w-5 h-5" />
                                        Save & Publish Lounge
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editGroup && (
                <GroupEditModal
                    group={editGroup}
                    onClose={() => setEditGroup(null)}
                    onSaved={() => { setEditGroup(null); fetchGroups(); }}
                />
            )}

            {/* Admin Chat Panel */}
            {chatGroup && (
                <AdminChatPanel
                    group={chatGroup}
                    onClose={() => setChatGroup(null)}
                />
            )}
        </div>
    );
}
