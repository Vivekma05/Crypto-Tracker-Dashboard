import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, DollarSign, BarChart3, Bitcoin } from 'lucide-react';
import { getGlobalData } from '../services/coingeckoAPI';
import { formatCurrency, formatPercent } from '../utils/formatters';
import SkeletonLoader from './SkeletonLoader';

export default function MarketOverview() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getGlobalData()
            .then(setData)
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <SkeletonLoader type="card" count={4} />;
    if (!data) return null;

    const cards = [
        {
            label: 'Total Market Cap',
            value: formatCurrency(data.total_market_cap?.usd),
            change: data.market_cap_change_percentage_24h_usd,
            icon: DollarSign,
            gradient: 'from-indigo-500 to-purple-600',
        },
        {
            label: '24h Volume',
            value: formatCurrency(data.total_volume?.usd),
            change: null,
            icon: BarChart3,
            gradient: 'from-cyan-500 to-blue-600',
        },
        {
            label: 'BTC Dominance',
            value: (data.market_cap_percentage?.btc || 0).toFixed(1) + '%',
            change: null,
            icon: Bitcoin,
            gradient: 'from-amber-500 to-orange-600',
        },
        {
            label: 'ETH Dominance',
            value: (data.market_cap_percentage?.eth || 0).toFixed(1) + '%',
            change: null,
            icon: TrendingUp,
            gradient: 'from-emerald-500 to-teal-600',
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card, i) => (
                <div key={i} className="glass-card p-5 animate-fadeIn" style={{ animationDelay: `${i * 80}ms` }}>
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-sm font-medium text-text-secondary">{card.label}</span>
                        <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.gradient} flex items-center justify-center`}>
                            <card.icon className="w-4 h-4 text-white" />
                        </div>
                    </div>
                    <div className="text-xl font-bold text-text-primary mb-1">{card.value}</div>
                    {card.change != null && (
                        <div className={`flex items-center gap-1 text-sm font-medium ${card.change >= 0 ? 'text-success' : 'text-danger'}`}>
                            {card.change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                            {formatPercent(card.change)} (24h)
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
