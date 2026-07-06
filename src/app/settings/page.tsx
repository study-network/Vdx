"use client"

import { useState, useEffect } from 'react';
import { User, Shield, Server, Check, Loader2, Globe, Link2, Key, Clock, Mail, Eye, EyeOff } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export default function SettingsPage() {
    const [userEmail, setUserEmail] = useState('');
    const [lastSignIn, setLastSignIn] = useState('');
    const [userId, setUserId] = useState('');
    const [sessionLoading, setSessionLoading] = useState(true);

    // Password
    const [newPass, setNewPass] = useState('');
    const [confirmPass, setConfirmPass] = useState('');
    const [showPass, setShowPass] = useState(false);
    const [pwSaving, setPwSaving] = useState(false);
    const [pwMessage, setPwMessage] = useState({ text: '', ok: false });
    const [lastPwChange, setLastPwChange] = useState('');

    // Config
    const [config, setConfig] = useState({ maintenanceMode: 'false', twoFactor: 'false' });
    const [configLoading, setConfigLoading] = useState(true);

    // Upstream URL
    const [upstreamUrl, setUpstreamUrl] = useState('');
    const [urlSaving, setUrlSaving] = useState(false);
    const [urlSaved, setUrlSaved] = useState(false);
    const [urlError, setUrlError] = useState('');
    const [urlNotConfigured, setUrlNotConfigured] = useState(false);

    // PW Bypass Cookies
    const [pwCfClearance, setPwCfClearance] = useState('');
    const [pwAuthToken, setPwAuthToken] = useState('');
    const [pwCookiesSaving, setPwCookiesSaving] = useState(false);
    const [pwCookiesSaved, setPwCookiesSaved] = useState(false);
    const [pwCookiesError, setPwCookiesError] = useState('');

    useEffect(() => {
        // Load real user session from Supabase
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        supabase.auth.getUser().then(({ data }) => {
            if (data.user) {
                setUserEmail(data.user.email || '');
                setUserId(data.user.id);
                setLastSignIn(data.user.last_sign_in_at || '');
            }
            setSessionLoading(false);
        });

        // Load config
        fetch('/api/app-config')
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setConfig(prev => ({ ...prev, ...data.data }));
                    if (data.data.upstreamApiUrl) {
                        setUpstreamUrl(data.data.upstreamApiUrl);
                        setUrlNotConfigured(false);
                    } else {
                        setUrlNotConfigured(true); // Not set in DB
                    }
                    if (data.data.pwCfClearance) setPwCfClearance(data.data.pwCfClearance);
                    if (data.data.pwAuthToken) setPwAuthToken(data.data.pwAuthToken);
                    if (data.data.lastPasswordChange) setLastPwChange(data.data.lastPasswordChange);
                }
            })
            .catch(console.error)
            .finally(() => setConfigLoading(false));
    }, []);

    const handleSavePwCookies = async () => {
        setPwCookiesSaving(true);
        setPwCookiesError('');
        setPwCookiesSaved(false);
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pwCfClearance: pwCfClearance.trim(),
                    pwAuthToken: pwAuthToken.trim()
                })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            setPwCookiesSaved(true);
            setTimeout(() => setPwCookiesSaved(false), 2500);
        } catch (e: any) {
            setPwCookiesError(e.message);
        } finally {
            setPwCookiesSaving(false);
        }
    };

    const handleChangePassword = async () => {
        if (!newPass) { setPwMessage({ text: 'Password cannot be empty', ok: false }); return; }
        if (newPass.length < 8) { setPwMessage({ text: 'Password must be at least 8 characters', ok: false }); return; }
        if (newPass !== confirmPass) { setPwMessage({ text: 'Passwords do not match', ok: false }); return; }

        setPwSaving(true);
        setPwMessage({ text: '', ok: false });
        try {
            const supabase = createClient(supabaseUrl, supabaseAnonKey);
            const { error } = await supabase.auth.updateUser({ password: newPass });
            if (error) throw error;

            // Save timestamp
            const now = new Date().toISOString();
            await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ lastPasswordChange: now })
            });
            setLastPwChange(now);
            setNewPass('');
            setConfirmPass('');
            setPwMessage({ text: 'Password updated successfully!', ok: true });
        } catch (e: any) {
            setPwMessage({ text: e.message || 'Failed to update password', ok: false });
        }
        setPwSaving(false);
        setTimeout(() => setPwMessage({ text: '', ok: false }), 5000);
    };

    const toggleConfig = async (key: string) => {
        const newVal = config[key as keyof typeof config] === 'true' ? 'false' : 'true';
        setConfig(prev => ({ ...prev, [key]: newVal }));
        try {
            await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [key]: newVal })
            });
        } catch {
            setConfig(prev => ({ ...prev, [key]: config[key as keyof typeof config] }));
        }
    };

    const isOn = (key: string) => config[key as keyof typeof config] === 'true';

    const handleSaveUpstreamUrl = async () => {
        const trimmed = upstreamUrl.trim().replace(/\/+$/, '');
        if (!trimmed) { setUrlError('URL cannot be empty'); return; }
        try { new URL(trimmed); } catch { setUrlError('Invalid URL format'); return; }

        setUrlSaving(true); setUrlError('');
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ upstreamApiUrl: trimmed })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            setUrlNotConfigured(false);
            setUrlSaved(true);
            setTimeout(() => setUrlSaved(false), 2500);
        } catch (e: any) { setUrlError(e.message); }
        finally { setUrlSaving(false); }
    };

    const handleLogout = async () => {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        await supabase.auth.signOut();
        document.cookie = 'sb-auth-token=; path=/; max-age=0';
        window.location.href = '/login';
    };

    const formatDate = (d: string) => {
        if (!d) return 'Never';
        return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-8">
            <div className="pb-4 border-b border-slate-200">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Admin Settings</h1>
                <p className="text-slate-500 mt-1">Manage your account, security, and platform configuration.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

                {/* Profile / Account */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <User className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Account</h2>
                    </div>

                    {sessionLoading ? (
                        <div className="flex items-center gap-2 text-slate-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading...</div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-16 h-16 rounded-full bg-[#000AC3] text-white flex items-center justify-center font-bold text-xl shadow-md">
                                    {userEmail ? userEmail[0].toUpperCase() : 'A'}
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Admin</p>
                                    <p className="text-sm text-slate-500">{userEmail || 'Not signed in'}</p>
                                </div>
                            </div>

                            <div className="space-y-3 text-sm">
                                <div className="flex items-center gap-2 text-slate-600">
                                    <Mail className="w-4 h-4 text-slate-400" />
                                    <span className="font-mono text-xs bg-slate-50 px-2 py-1 rounded border">{userEmail}</span>
                                </div>
                                <div className="flex items-center gap-2 text-slate-600">
                                    <Clock className="w-4 h-4 text-slate-400" />
                                    <span>Last sign in: <strong>{formatDate(lastSignIn)}</strong></span>
                                </div>
                                <div className="flex items-center gap-2 text-slate-600">
                                    <Key className="w-4 h-4 text-slate-400" />
                                    <span>Password changed: <strong>{formatDate(lastPwChange)}</strong></span>
                                </div>
                            </div>

                            <button onClick={handleLogout}
                                className="w-full mt-4 px-4 py-2 border border-red-200 text-red-600 bg-red-50 rounded-lg text-sm font-bold hover:bg-red-100">
                                Sign Out
                            </button>
                        </div>
                    )}
                </div>

                {/* Security — Password + 2FA */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Shield className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Security</h2>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 mb-3">Change Password</h3>
                            <div className="space-y-3">
                                <div className="relative">
                                    <input type={showPass ? 'text' : 'password'} placeholder="New Password (min 8 chars)"
                                        value={newPass} onChange={e => setNewPass(e.target.value)}
                                        className="w-full px-4 py-2 pr-10 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                                    <button
                                        onClick={() => setShowPass(!showPass)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:outline-none rounded"
                                        aria-label={showPass ? 'Hide password' : 'Show password'}
                                        title={showPass ? 'Hide password' : 'Show password'}
                                    >
                                        {showPass ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                                    </button>
                                </div>
                                <input type="password" placeholder="Confirm New Password"
                                    value={confirmPass} onChange={e => setConfirmPass(e.target.value)}
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3]" />
                                <button onClick={handleChangePassword} disabled={pwSaving}
                                    className="w-full px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-50 disabled:opacity-50">
                                    {pwSaving ? 'Updating...' : 'Update Password'}
                                </button>
                                {pwMessage.text && (
                                    <p className={`text-xs font-semibold ${pwMessage.ok ? 'text-green-600' : 'text-red-500'}`}>{pwMessage.text}</p>
                                )}
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100">
                            <div className="flex items-center justify-between mb-2">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-800">Two-Factor Auth</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Extra security with TOTP codes</p>
                                </div>
                                <button
                                    onClick={() => toggleConfig('twoFactor')}
                                    role="switch"
                                    aria-checked={isOn('twoFactor')}
                                    aria-label="Toggle Two-Factor Authentication"
                                    className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:outline-none focus-visible:ring-offset-1 ${isOn('twoFactor') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}
                                >
                                    <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('twoFactor') ? 'right-1' : 'left-1'}`}></div>
                                </button>
                            </div>
                            {isOn('twoFactor') && (
                                <div className="mt-3 p-3 bg-[#000AC3]/5 border border-[#000AC3]/20 rounded-lg">
                                    <p className="text-xs text-[#000AC3] font-semibold">✓ 2FA is enabled. Users will need a TOTP authenticator app.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Backend API URL */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Globe className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">Backend API</h2>
                    </div>

                    <div className="space-y-4">
                        {/* ⚠️ Not configured warning */}
                        {urlNotConfigured && (
                            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <Server className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                                <p className="text-xs text-amber-700 font-semibold">
                                    ⚠️ No upstream API configured! Videos, notes, and DPP will not work until you set this URL.
                                </p>
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Upstream API URL</label>
                            <p className="text-xs text-slate-400 mb-2">External API base URL for video, DRM, notes, and content. Changes take effect within 5 min (cached).</p>
                            <div className="relative">
                                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input type="url" value={upstreamUrl}
                                    onChange={e => { setUpstreamUrl(e.target.value); setUrlError(''); setUrlSaved(false); }}
                                    placeholder="https://your-api-server.com/api"
                                    className={`w-full pl-9 pr-4 py-2 bg-slate-50 border rounded-lg text-sm font-mono outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] ${
                                        urlNotConfigured ? 'border-amber-300' : 'border-slate-200'
                                    }`} />
                            </div>
                            {urlError && <p className="text-xs font-semibold text-red-500 mt-1">{urlError}</p>}
                        </div>

                        <button onClick={handleSaveUpstreamUrl} disabled={urlSaving}
                            className="w-full px-4 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-2">
                            {urlSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : urlSaved ? <><Check className="w-4 h-4" /> Saved!</> : 'Save API URL'}
                        </button>

                        {!urlNotConfigured && upstreamUrl && (
                            <div className="pt-3 border-t border-slate-100">
                                <p className="text-xs text-slate-400">Active: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded font-mono text-slate-600">{upstreamUrl}</code></p>
                            </div>
                        )}

                        <div className="pt-4 border-t border-slate-100">
                            <h3 className="text-sm font-bold text-slate-800 mb-2">Maintenance Mode</h3>
                            <div className="flex items-center justify-between">
                                <p className="text-xs text-slate-500">Show under-maintenance page globally</p>
                                <button
                                    onClick={() => toggleConfig('maintenanceMode')}
                                    role="switch"
                                    aria-checked={isOn('maintenanceMode')}
                                    aria-label="Toggle Maintenance Mode"
                                    className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:outline-none focus-visible:ring-offset-1 ${isOn('maintenanceMode') ? 'bg-[#000AC3]' : 'bg-slate-200'}`}
                                >
                                    <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${isOn('maintenanceMode') ? 'right-1' : 'left-1'}`}></div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Physics Wallah Bypass Config */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <Key className="w-6 h-6 text-[#000AC3]" />
                        <h2 className="text-xl font-bold text-slate-800">PW Bypass Config</h2>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">cf_clearance Cookie</label>
                            <p className="text-xs text-slate-400 mb-2">Used to bypass Cloudflare protection. Copy this from browser devtools on pwthor.live.</p>
                            <textarea
                                value={pwCfClearance}
                                onChange={e => { setPwCfClearance(e.target.value); setPwCookiesError(''); setPwCookiesSaved(false); }}
                                placeholder="e.g. k7KaI_7gysqkNOZ..."
                                rows={3}
                                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] resize-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-600 mb-1.5">auth_token Cookie</label>
                            <p className="text-xs text-slate-400 mb-2">The logged-in user auth JWT token required for study content APIs.</p>
                            <textarea
                                value={pwAuthToken}
                                onChange={e => { setPwAuthToken(e.target.value); setPwCookiesError(''); setPwCookiesSaved(false); }}
                                placeholder="e.g. eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                                rows={3}
                                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-[#000AC3]/20 focus:border-[#000AC3] resize-none"
                            />
                        </div>

                        {pwCookiesError && <p className="text-xs font-semibold text-red-500 mt-1">{pwCookiesError}</p>}

                        <button onClick={handleSavePwCookies} disabled={pwCookiesSaving}
                            className="w-full px-4 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-2">
                            {pwCookiesSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : pwCookiesSaved ? <><Check className="w-4 h-4" /> Saved!</> : 'Save PW Cookies'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
