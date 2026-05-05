'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

export function HealthStatus() {
    const [checking, setChecking] = useState(false);

    const runHealthCheck = async () => {
        setChecking(true);
        try {
            await fetch('/api/health');
            // Reload page to show new results (server component)
            window.location.reload();
        } catch {
            setChecking(false);
        }
    };

    return (
        <button
            onClick={runHealthCheck}
            disabled={checking}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-[#000AC3] hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50"
        >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Check Now'}
        </button>
    );
}
