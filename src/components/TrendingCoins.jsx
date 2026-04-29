import { useState, useEffect } from 'react';
import { TrendingUp, Flame } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getTrendingCoins } from '../services/coingeckoAPI';

export default function TrendingCoins() {
    const [coins, setCoins] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        getTrendingCoins()
            .then(data => setCoins(data.slice(0, 7)))
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="glass-card p-5">
                <div className="skeleton h-5 w-36 mb-4"></div>
                <div className="flex gap-3 overflow-hidden">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="skeleton h-20 w-36 rounded-xl shrink-0"></div>
                    ))}
                </div>
            </div>
        );
    }

    if (coins.length === 0) return null;

    return (
        <div className="glass-card p-5 animate-fadeIn">
            <div className="flex items-center gap-2 mb-4">
                <Flame className="w-5 h-5 text-orange-500" />
                <h2 className="text-base font-semibold text-text-primary">Trending</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
                {coins.map((item, i) => {
                    const coin = item.item;
                    return (
                        <button
                            key={coin.id}
                            onClick={() => navigate(`/coin/${coin.id}`)}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-alt hover:bg-surface-hover border border-border transition-all shrink-0 min-w-[160px]"
                            style={{ animationDelay: `${i * 60}ms` }}
                        >
                            <img src={coin.small} alt={coin.name} className="w-8 h-8 rounded-full" />
                            <div className="text-left">
                                <div className="text-sm font-semibold text-text-primary truncate max-w-[80px]">{coin.name}</div>
                                <div className="text-xs text-text-muted uppercase">{coin.symbol}</div>
                            </div>
                            <span className="ml-auto text-xs text-text-muted">#{coin.market_cap_rank || '—'}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
