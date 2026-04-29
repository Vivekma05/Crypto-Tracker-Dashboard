import { useState, useEffect } from 'react';
import { Gauge } from 'lucide-react';

export default function FearGreedIndex() {
    const [index, setIndex] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('https://api.alternative.me/fng/?limit=1')
            .then(r => r.json())
            .then(data => {
                if (data?.data?.[0]) setIndex(data.data[0]);
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="glass-card p-5">
                <div className="skeleton h-5 w-36 mb-4"></div>
                <div className="skeleton h-24 w-24 rounded-full mx-auto"></div>
            </div>
        );
    }

    if (!index) return null;

    const value = parseInt(index.value);
    const label = index.value_classification;

    const getColor = (v) => {
        if (v <= 25) return '#ef4444';
        if (v <= 45) return '#f97316';
        if (v <= 55) return '#eab308';
        if (v <= 75) return '#84cc16';
        return '#22c55e';
    };

    const color = getColor(value);
    const rotation = (value / 100) * 180 - 90;

    return (
        <div className="glass-card p-5 animate-fadeIn">
            <div className="flex items-center gap-2 mb-4">
                <Gauge className="w-5 h-5 text-primary" />
                <h2 className="text-base font-semibold text-text-primary">Fear & Greed Index</h2>
            </div>
            <div className="flex flex-col items-center">
                {/* Gauge */}
                <div className="relative w-36 h-[72px] overflow-hidden mb-3">
                    <svg viewBox="0 0 200 100" className="w-full h-full">
                        <defs>
                            <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#ef4444" />
                                <stop offset="25%" stopColor="#f97316" />
                                <stop offset="50%" stopColor="#eab308" />
                                <stop offset="75%" stopColor="#84cc16" />
                                <stop offset="100%" stopColor="#22c55e" />
                            </linearGradient>
                        </defs>
                        <path d="M 20 95 A 80 80 0 0 1 180 95" fill="none" stroke="url(#gaugeGrad)" strokeWidth="12" strokeLinecap="round" />
                        {/* Needle */}
                        <line
                            x1="100" y1="95"
                            x2={100 + 60 * Math.cos((rotation * Math.PI) / 180)}
                            y2={95 + 60 * Math.sin((rotation * Math.PI) / 180)}
                            stroke={color}
                            strokeWidth="3"
                            strokeLinecap="round"
                        />
                        <circle cx="100" cy="95" r="5" fill={color} />
                    </svg>
                </div>
                <div className="text-3xl font-bold" style={{ color }}>{value}</div>
                <div className="text-sm font-medium text-text-secondary mt-1">{label}</div>
            </div>
        </div>
    );
}
