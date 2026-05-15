import Link from 'next/link';

export default function SelectionWayHome() {
    return (
        <div className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500/30">
            {/* Hero Section */}
            <div className="relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]"></div>
                <div className="relative pt-24 pb-16 sm:pt-32 sm:pb-24 px-6 lg:px-8 max-w-7xl mx-auto text-center">
                    <div className="inline-flex space-x-6 mb-8 items-center bg-indigo-500/10 rounded-full px-4 py-1.5 border border-indigo-500/20">
                        <span className="text-xs font-semibold tracking-wide uppercase text-indigo-400">New Feature</span>
                        <span className="w-1 h-1 bg-indigo-500 rounded-full"></span>
                        <span className="text-sm font-medium text-slate-300">Powered by AES-256-GCM Security</span>
                    </div>
                    <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8">
                        Welcome to <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">Selection Way</span>
                    </h1>
                    <p className="max-w-2xl mx-auto text-lg md:text-xl text-slate-400 mb-10 leading-relaxed">
                        Access premium educational batches securely. Our military-grade encrypted pipelines ensure zero data leakage, delivering high-quality content directly to your screen.
                    </p>
                    <div className="flex justify-center gap-4">
                        <Link href="/selection-way/batches" className="rounded-full px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-500/30 transition-all hover:scale-105">
                            Browse Batches
                        </Link>
                        <Link href="/" className="rounded-full px-8 py-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold transition-all">
                            Back to Main Site
                        </Link>
                    </div>
                </div>
            </div>

            {/* Features Section */}
            <div className="py-24 bg-slate-900/50">
                <div className="max-w-7xl mx-auto px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="p-8 rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:border-indigo-500/50 transition-colors">
                            <div className="w-12 h-12 bg-indigo-500/20 rounded-lg flex items-center justify-center mb-6">
                                <svg className="w-6 h-6 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-3">End-to-End Encryption</h3>
                            <p className="text-slate-400 leading-relaxed">All payloads are secured with robust 5-key AES-256-GCM derivation.</p>
                        </div>
                        <div className="p-8 rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:cyan-500/50 transition-colors">
                            <div className="w-12 h-12 bg-cyan-500/20 rounded-lg flex items-center justify-center mb-6">
                                <svg className="w-6 h-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-3">Lightning Fast</h3>
                            <p className="text-slate-400 leading-relaxed">Server-side decryption means your browser processes lightweight JSON instantly.</p>
                        </div>
                        <div className="p-8 rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:emerald-500/50 transition-colors">
                            <div className="w-12 h-12 bg-emerald-500/20 rounded-lg flex items-center justify-center mb-6">
                                <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-3">Vast Library</h3>
                            <p className="text-slate-400 leading-relaxed">Explore dozens of high-quality premium batches from NextMate.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
