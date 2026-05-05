'use client';

interface VersionChartProps {
    versions: { version: string; count: number }[];
    colors: string[];
    total: number;
}

export function VersionChart({ versions, colors, total }: VersionChartProps) {
    if (versions.length === 0) return null;

    const maxCount = Math.max(...versions.map(v => v.count));

    return (
        <div className="space-y-4">
            {/* Horizontal bar chart */}
            <div className="space-y-3">
                {versions.map((v, i) => {
                    const pct = total > 0 ? Math.round((v.count / total) * 100) : 0;
                    const barWidth = maxCount > 0 ? Math.max((v.count / maxCount) * 100, 4) : 4;
                    const color = colors[i % colors.length];

                    return (
                        <div key={v.version} className="group">
                            <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-2">
                                    <span
                                        className="w-3 h-3 rounded-sm shrink-0"
                                        style={{ backgroundColor: color }}
                                    />
                                    <span className="text-sm font-bold text-slate-800">
                                        v{v.version}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-black text-slate-900">
                                        {v.count.toLocaleString()}
                                    </span>
                                    <span className="text-xs font-semibold text-slate-400">
                                        ({pct}%)
                                    </span>
                                </div>
                            </div>
                            <div className="w-full h-6 bg-slate-100 rounded-lg overflow-hidden">
                                <div
                                    className="h-full rounded-lg transition-all duration-700 ease-out group-hover:opacity-80"
                                    style={{
                                        width: `${barWidth}%`,
                                        backgroundColor: color,
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Summary pills */}
            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                {versions.slice(0, 4).map((v, i) => {
                    const pct = total > 0 ? Math.round((v.count / total) * 100) : 0;
                    return (
                        <span
                            key={v.version}
                            className="px-3 py-1.5 rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: colors[i % colors.length] }}
                        >
                            v{v.version}: {pct}%
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
