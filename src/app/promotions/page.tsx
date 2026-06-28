"use client"

import { useState, useEffect } from 'react';
import { Plus, Megaphone, Trash2, Loader2, X, Image as ImageIcon } from 'lucide-react';

export default function PromotionsPage() {
    const [banners, setBanners] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const [newBanner, setNewBanner] = useState({ image_url: '', link_url: '', sort_order: 0, is_active: true, section_id: 'home' });

    const [isSubmitting, setIsSubmitting] = useState(false);

    // Promo Strip State
    const [stripImageUrl, setStripImageUrl] = useState('');
    const [stripLinkUrl, setStripLinkUrl] = useState('');
    const [stripActive, setStripActive] = useState(true);
    const [isSavingStrip, setIsSavingStrip] = useState(false);

    const fetchBanners = async () => {
        try {
            const [bannersRes, configRes] = await Promise.all([
                fetch('/api/promotions'),
                fetch('/api/app-config')
            ]);
            
            const data = await bannersRes.json();
            if (data.success) {
                setBanners(data.data);
            }

            const configData = await configRes.json();
            if (configData.success) {
                const cfg = configData.data;
                setStripImageUrl(cfg.promo_strip_image_url || '');
                setStripLinkUrl(cfg.promo_strip_link_url || '');
                setStripActive(cfg.promo_strip_active === 'true');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBanners();
    }, []);

    const handleAddBanner = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/promotions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    image_url: newBanner.image_url,
                    link_url: newBanner.link_url || null,
                    sort_order: Number(newBanner.sort_order),
                    is_active: newBanner.is_active,
                    section_id: newBanner.section_id || 'home',
                })
            });
            const data = await res.json();
            if (data.success) {
                setIsAddModalOpen(false);
                setNewBanner({ image_url: '', link_url: '', sort_order: 0, is_active: true, section_id: 'home' });
                fetchBanners();
            } else {
                alert('Error adding banner: ' + data.error);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this banner?')) return;
        try {
            const res = await fetch(`/api/promotions/${id}`, { method: 'DELETE' });
            if (res.ok) {
                fetchBanners();
            }
        } catch (error) {
            console.error(error);
        }
    };

    const handleSaveStrip = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSavingStrip(true);
        try {
            const res = await fetch('/api/app-config', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    promo_strip_image_url: stripImageUrl,
                    promo_strip_link_url: stripLinkUrl,
                    promo_strip_active: String(stripActive),
                })
            });
            const data = await res.json();
            if (data.success) {
                alert('Promotional strip saved successfully!');
            } else {
                alert('Error saving strip: ' + data.error);
            }
        } catch (error) {
            console.error(error);
            alert('Failed to save promotional strip.');
        } finally {
            setIsSavingStrip(false);
        }
    };

    return (
        <div className="w-full mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Promotions Manager</h1>
                    <p className="text-slate-500 mt-1">Manage scrolling banners and active promotions on the app home screen.</p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#000AC3] text-white rounded-lg font-bold shadow-md hover:bg-blue-800 transition-colors">
                    <Plus className="w-5 h-5" />
                    Add New Banner
                </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Megaphone className="w-5 h-5 text-indigo-500" /> Active Banners</h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-white text-slate-500 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4">Preview</th>
                                <th className="px-6 py-4">Section</th>
                                <th className="px-6 py-4">Order</th>
                                <th className="px-6 py-4">Link URL</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-500">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-[#000AC3]" />
                                        Loading banners...
                                    </td>
                                </tr>
                            ) : banners.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-500">
                                        No banners found. Click "Add New Banner" to get started.
                                    </td>
                                </tr>
                            ) : (
                                banners.map((banner) => (
                                    <tr key={banner.id} className="transition-colors hover:bg-slate-50">
                                        <td className="px-6 py-4">
                                            <div className="w-32 h-16 bg-slate-100 rounded overflow-hidden flex items-center justify-center border border-slate-200">
                                                {banner.image_url ? (
                                                    <img src={banner.image_url} alt="Banner" className="w-full h-full object-cover" />
                                                ) : (
                                                    <ImageIcon className="w-6 h-6 text-slate-300" />
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                                                banner.section_id === 'app_detail'
                                                    ? 'bg-purple-100 text-purple-700'
                                                    : 'bg-blue-100 text-blue-700'
                                            }`}>
                                                {banner.section_id === 'app_detail' ? 'App Detail' : 'Home'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-bold text-slate-900">{banner.sort_order}</td>
                                        <td className="px-6 py-4 truncate max-w-[200px] text-blue-500 hover:underline">
                                            {banner.link_url ? (
                                                <a href={banner.link_url} target="_blank" rel="noreferrer">{banner.link_url}</a>
                                            ) : (
                                                <span className="text-slate-400 italic">No link</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {banner.is_active ? (
                                                <span className="px-3 py-1 bg-green-100 text-green-700 rounded-md font-bold text-xs">Active</span>
                                            ) : (
                                                <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-md font-bold text-xs">Inactive</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-3 text-slate-400">
                                                <button onClick={() => handleDelete(banner.id)} className="hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Promo Strip Section */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mt-8">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-pink-500" /> Promotional Strip Settings
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">Configure the thin banner strip displayed below the "Promote your content" section.</p>
                </div>
                <div className="p-6">
                    <form onSubmit={handleSaveStrip} className="space-y-5">
                        <div className="flex gap-6 flex-col lg:flex-row">
                            <div className="flex-1 space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Strip Image URL <span className="text-red-500">*</span></label>
                                    <input
                                        type="url"
                                        required
                                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                        placeholder="https://example.com/strip.png"
                                        value={stripImageUrl}
                                        onChange={(e) => setStripImageUrl(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Click Link URL (Optional)</label>
                                    <input
                                        type="url"
                                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                        placeholder="https://example.com/target"
                                        value={stripLinkUrl}
                                        onChange={(e) => setStripLinkUrl(e.target.value)}
                                    />
                                </div>
                                <div className="flex items-center gap-2 pt-2">
                                    <input
                                        type="checkbox"
                                        id="stripActive"
                                        className="w-4 h-4 rounded text-[#000AC3] focus:ring-[#000AC3]"
                                        checked={stripActive}
                                        onChange={(e) => setStripActive(e.target.checked)}
                                    />
                                    <label htmlFor="stripActive" className="text-sm font-semibold text-slate-700">Display Strip on Home Screen</label>
                                </div>
                            </div>
                            
                            {/* Preview Area */}
                            <div className="flex-1">
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Live Preview</label>
                                <div className="w-full h-24 bg-slate-100 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center relative">
                                    {stripImageUrl ? (
                                        <img src={stripImageUrl} alt="Strip Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="text-slate-400 flex flex-col items-center">
                                            <ImageIcon className="w-6 h-6 mb-1 opacity-50" />
                                            <span className="text-xs font-medium">No image provided</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100">
                            <button
                                type="submit"
                                disabled={isSavingStrip}
                                className="px-6 py-2 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 transition-colors disabled:opacity-50">
                                {isSavingStrip ? 'Saving...' : 'Save Strip Settings'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Add Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-slate-900">Add New Banner</h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleAddBanner} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Image URL <span className="text-red-500">*</span></label>
                                <input
                                    type="url"
                                    required
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                    placeholder="https://example.com/banner.png"
                                    value={newBanner.image_url}
                                    onChange={(e) => setNewBanner({ ...newBanner, image_url: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Click Link URL (Optional)</label>
                                <input
                                    type="url"
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                    placeholder="https://google.com or app route"
                                    value={newBanner.link_url}
                                    onChange={(e) => setNewBanner({ ...newBanner, link_url: e.target.value })}
                                />
                            </div>
                            <div className="flex gap-4">
                                <div className="flex-1">
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Sort Order</label>
                                    <input
                                        type="number"
                                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                        value={newBanner.sort_order}
                                        onChange={(e) => setNewBanner({ ...newBanner, sort_order: Number(e.target.value) })}
                                    />
                                </div>
                                <div className="flex-1">
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Section <span className="text-red-500">*</span></label>
                                    <select
                                        className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#000AC3]"
                                        value={newBanner.section_id}
                                        onChange={(e) => setNewBanner({ ...newBanner, section_id: e.target.value })}
                                    >
                                        <option value="home">🏠 Home Screen</option>
                                        <option value="app_detail">📱 App Detail Screen</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    className="w-4 h-4 rounded text-[#000AC3] focus:ring-[#000AC3]"
                                    checked={newBanner.is_active}
                                    onChange={(e) => setNewBanner({ ...newBanner, is_active: e.target.checked })}
                                />
                                <label htmlFor="isActive" className="text-sm font-semibold text-slate-700">Set as Active</label>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="flex-1 px-4 py-2 hover:bg-slate-50 text-slate-700 font-bold rounded-lg transition-colors border border-slate-200">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex-1 px-4 py-2 bg-[#000AC3] text-white font-bold rounded-lg shadow-md hover:bg-blue-800 transition-colors disabled:opacity-50">
                                    {isSubmitting ? 'Saving...' : 'Save Banner'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
