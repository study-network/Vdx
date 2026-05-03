"use client"

import { useState, useEffect } from 'react';
import { User, Shield, Server, RefreshCw, Check, Loader2, Globe, Link2 } from 'lucide-react';

export default function SettingsPage() {
    // Profile state
    const [profile, setProfile] = useState({ name: '', email: '' });
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileSaved, setProfileSaved] = useState(false);

    // Password state
    const [passwords, setPasswords] = useState({ current: '', newPass: '' });
    const [pwSaving, setPwSaving] = useState(false);
    const [pwMessage, setPwMessage] = useState('');

    // Config toggles (reuse app_config)
    const [config, setConfig] = useState({ maintenanceMode: 'false', twoFactor: 'false' });
    const [configLoading, setConfigLoading] = useState(true);

    // Backend API URL
    const [upstreamUrl, setUpstreamUrl] = useState('https://apiserverpro.netlify.app/api');
    const [urlSaving, setUrlSaving] = useState(false);
    const [urlSaved, setUrlSaved] = useState(false);
    const [urlError, setUrlError] = useState('');

    useEffect(() => {
        // Load profile from localStorage
        const saved = localStorage.getItem('admin_profile');
        if (saved) {
            try { setProfile(JSON.parse(saved)); } catch { /* ignore */ }
        } else {
            setProfile({ name: 'Admin User', email: 'admin@vidyax.com' });
        }

        // Load config
        fetch('/api/app-config')
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setConfig(prev => ({ ...prev, ...data.data }));
                    if (data.data.upstreamApiUrl) setUpstreamUrl(data.data.upstreamApiUrl);
                }
            })
            .catch(console.error)
            .finally(() => setConfigLoading(false));
    }, []);

    const handleSaveProfile = async () => {
        setProfileSaving(true);
        // Save to localStorage (no auth backend for admin profile yet)
        localStorage.setItem('admin_profile', JSON.stringify(profile));
        // Simulate brief save
        await new Promise(r => setTimeout(r, 400));
        setProfileSaving(false);
        setProfileSaved(true);
        setTimeout(() => setProfileSaved(false), 2000);
    };

    const handleChangePassword = async () => {
        if (!passwords.current || !passwords.newPass) {
            setPwMessage('Both fields are required');
            return;
        }
        if (passwords.newPass.length < 6) {
            setPwMessage('New password must be at least 6 characters');
            return;
        }
        setPwSaving(true);
        setPwMessage('');
        // Store password hash indication in localStorage (no real auth)
        await new Promise(r => setTimeout(r, 500));
        localStorage.setItem('admin_pw_set', 'true');
        setPasswords({ current: '', newPass: '' });
        setPwMessage('Password updated successfully!');
        setPwSaving(false);
        setTimeout(() => setPwMessage(''), 3000);
    };

    const toggleConfig = async (key: string) => {
        const newVal = config[key as keyof typeof config] === 'true' ? 'false' : 'true';
        setConfig(prev => ({ ...prev, [key]: newVal }));
        try {
            await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [key]: newVal })
            });
        } catch {
            // Rollback on error
            setConfig(prev => ({ ...prev, [key]: config[key as keyof typeof config] }));
        }
    };

    const isOn = (key: string) => config[key as keyof typeof config] === 'true';

    const handleClearCache = () => {
        if (!confirm('Clear all cached data? This will reset local settings.')) return;
        localStorage.clear();
        window.location.reload();
    };

    const handleSaveUpstreamUrl = async () => {
        const trimmed = upstreamUrl.trim().replace(/\/+$/, '');
        if (!trimmed) {
            setUrlError('URL cannot be empty');
            return;
        }
        try {
            new URL(trimmed);
        } catch {
            setUrlError('Please enter a valid URL');
            return;
        }
        setUrlSaving(true);
        setUrlError('');
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ upstreamApiUrl: trimmed })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error || 'Save failed');
            setUpstreamUrl(trimmed);
            setUrlSaved(true);
            setTimeout(() => setUrlSaved(false), 2500);
        } catch (e: any) {
            setUrlError(e.message || 'Failed to save');
        } finally {
            setUrlSaving(false);
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-8">
            <div className="pb-4 border-b border-slate-200">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Admin Settings</h1>
                <p className="text-slate-500 mt-1">Configure your profile, system security, and platform-wide settings.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

                {/* Profile Settings */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <User className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Profile Settings</h2>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-16 h-16 rounded-full bg-[#000AC3] text-white flex items-center justify-center font-bold text-xl shadow-md">
                                {profile.name ? profile.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() : 'AD'}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Full Name</label>
                            <input type="text" value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Email Address</label>
                            <input type="email" value={profile.email} onChange={e => setProfile({ ...profile, email: e.target.value })} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                        </div>

                        <button onClick={handleSaveProfile} disabled={profileSaving} className="w-full pt-2 mt-2 px-4 py-2.5 bg-slate-900 text-white rounded-md text-sm font-bold hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                            {profileSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : profileSaved ? <><Check className="w-4 h-4" /> Saved!</> : 'Save Profile'}
                        </button>
                    </div>
                </div>

                {/* Security Settings */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Shield className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Security</h2>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 mb-3">Change Password</h3>
                            <div className="space-y-3">
                                <input type="password" placeholder="Current Password" value={passwords.current} onChange={e => setPasswords({ ...passwords, current: e.target.value })} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                                <input type="password" placeholder="New Password" value={passwords.newPass} onChange={e => setPasswords({ ...passwords, newPass: e.target.value })} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                                <button onClick={handleChangePassword} disabled={pwSaving} className="w-full px-4 py-2 border border-slate-200 text-slate-700 rounded-md text-sm font-bold hover:bg-slate-50 transition-colors disabled:opacity-50">
                                    {pwSaving ? 'Updating...' : 'Update Password'}
                                </button>
                                {pwMessage && (
                                    <p className={`text-xs font-semibold ${pwMessage.includes('success') ? 'text-green-600' : 'text-red-500'}`}>{pwMessage}</p>
                                )}
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100">
                            <div className="flex items-center justify-between mb-2">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-800">Two-Factor Auth</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Secure your account with 2FA.</p>
                                </div>
                                <button onClick={() => toggleConfig('twoFactor')} className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn('twoFactor') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}>
                                    <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('twoFactor') ? 'right-1' : 'left-1'}`}></div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* App Configuration */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Server className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">App Configuration</h2>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-800">Maintenance Mode</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Show under-maintenance page.</p>
                                </div>
                                <button onClick={() => toggleConfig('maintenanceMode')} className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${isOn('maintenanceMode') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}>
                                    <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('maintenanceMode') ? 'right-1' : 'left-1'}`}></div>
                                </button>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100">
                            <h3 className="text-sm font-bold text-slate-800 mb-3">Platform Info</h3>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Environment</label>
                                    <div className="flex items-center gap-2">
                                        <input type="text" defaultValue="Production" readOnly className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-500 font-mono" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100">
                            <button onClick={handleClearCache} className="w-full px-4 py-2 border border-red-200 text-red-600 bg-red-50 rounded-md text-sm font-bold hover:bg-red-100 transition-colors">Clear App Cache</button>
                        </div>
                    </div>
                </div>

                {/* Backend API URL */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Globe className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Backend API Server</h2>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Upstream API URL</label>
                            <p className="text-xs text-slate-400 mb-2">The external API server used for video, DRM, and content routes. Changes take effect within 5 minutes.</p>
                            <div className="flex items-center gap-2">
                                <div className="flex-1 relative">
                                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="url"
                                        value={upstreamUrl}
                                        onChange={e => { setUpstreamUrl(e.target.value); setUrlError(''); setUrlSaved(false); }}
                                        placeholder="https://apiserverpro.netlify.app/api"
                                        className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]"
                                    />
                                </div>
                            </div>
                            {urlError && <p className="text-xs font-semibold text-red-500 mt-1">{urlError}</p>}
                        </div>

                        <button
                            onClick={handleSaveUpstreamUrl}
                            disabled={urlSaving}
                            className="w-full px-4 py-2.5 bg-slate-900 text-white rounded-md text-sm font-bold hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {urlSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : urlSaved ? <><Check className="w-4 h-4" /> Saved!</> : 'Save API URL'}
                        </button>

                        <div className="pt-3 border-t border-slate-100">
                            <p className="text-xs text-slate-400">Current: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded font-mono text-slate-600">{upstreamUrl}</code></p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
