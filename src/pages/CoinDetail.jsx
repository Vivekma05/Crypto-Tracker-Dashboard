import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ExternalLink, TrendingUp, TrendingDown, Star, Globe, MessageCircle } from 'lucide-react';
import { getCoinDetail, getCoinChart } from '../services/coingeckoAPI';
import { formatCurrency, formatPercent, formatLargeNumber, getChangeBadge } from '../utils/formatters';
import { supabase } from '../services/supabaseClient';
import { useAuth } from '../context/AuthContext';
import PriceChart from '../components/charts/PriceChart';
import VolumeChart from '../components/charts/VolumeChart';
import SkeletonLoader from '../components/SkeletonLoader';

const TIME_RANGES = [
    { label: '24H', days: 1 },
    { label: '7D', days: 7 },
    { label: '30D', days: 30 },
    { label: '1Y', days: 365 },
];

export default function CoinDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [coin, setCoin] = useState(null);
    const [chartData, setChartData] = useState(null);
    const [days, setDays] = useState(7);
    const [loading, setLoading] = useState(true);
    const [chartLoading, setChartLoading] = useState(true);
    const [watchlist, setWatchlist] = useState([]);

    // Fetch watchlist from Supabase
    const fetchWatchlist = useCallback(async () => {
        if (!user) return;
        const { data, error } = await supabase
            .from('watchlists')
            .select('coin_id')
            .eq('user_id', user.id);
        if (!error && data) {
            setWatchlist(data.map(row => row.coin_id));
        }
    }, [user]);

    useEffect(() => {
        fetchWatchlist();
    }, [fetchWatchlist]);

    useEffect(() => {
        setLoading(true);
        getCoinDetail(id)
            .then(setCoin)
            .catch(() => { })
            .finally(() => setLoading(false));
    }, [id]);

    useEffect(() => {
        setChartLoading(true);
        getCoinChart(id, days)
            .then(setChartData)
            .catch(() => { })
            .finally(() => setChartLoading(false));
    }, [id, days]);

    const isWatchlisted = watchlist.includes(id);
    const toggleWatchlist = async () => {
        if (!user) return;

        if (isWatchlisted) {
            setWatchlist(prev => prev.filter(x => x !== id));
            await supabase
                .from('watchlists')
                .delete()
                .eq('user_id', user.id)
                .eq('coin_id', id);
        } else {
            setWatchlist(prev => [...prev, id]);
            await supabase
                .from('watchlists')
                .insert({ user_id: user.id, coin_id: id });
        }
    };

    if (loading) {
        return (
            <div className="page-container py-6 space-y-6">
                <SkeletonLoader type="card" count={2} />
                <SkeletonLoader type="chart" />
            </div>
        );
    }

    if (!coin) {
        return (
            <div className="page-container py-20 text-center">
                <p className="text-text-secondary text-lg">Coin not found</p>
                <button onClick={() => navigate('/')} className="btn-primary mt-4">Back to Dashboard</button>
            </div>
        );
    }

    const md = coin.market_data;
    const price = md?.current_price?.usd;
    const change24h = md?.price_change_percentage_24h;
    const high24h = md?.high_24h?.usd;
    const low24h = md?.low_24h?.usd;
    const priceRange = high24h && low24h ? ((price - low24h) / (high24h - low24h)) * 100 : 50;

    const stats = [
        { label: 'Market Cap', value: formatCurrency(md?.market_cap?.usd) },
        { label: 'Market Cap Rank', value: `#${coin.market_cap_rank || 'N/A'}` },
        { label: '24h Volume', value: formatCurrency(md?.total_volume?.usd) },
        { label: 'Fully Diluted Valuation', value: formatCurrency(md?.fully_diluted_valuation?.usd) },
        { label: 'Circulating Supply', value: formatLargeNumber(md?.circulating_supply) + ' ' + (coin.symbol?.toUpperCase() || '') },
        { label: 'Total Supply', value: md?.total_supply ? formatLargeNumber(md.total_supply) : '∞' },
        { label: 'Max Supply', value: md?.max_supply ? formatLargeNumber(md.max_supply) : '∞' },
        { label: 'All-Time High', value: formatCurrency(md?.ath?.usd) },
        { label: 'ATH Change', value: formatPercent(md?.ath_change_percentage?.usd) },
        { label: 'All-Time Low', value: formatCurrency(md?.atl?.usd) },
        { label: 'ATL Change', value: formatPercent(md?.atl_change_percentage?.usd) },
    ];

    return (
        <div className="page-container py-6 space-y-6 animate-fadeIn">
            {/* Header */}
            <div className="flex items-center gap-3 flex-wrap">
                <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-surface-hover transition-colors text-text-secondary">
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <img src={coin.image?.large} alt={coin.name} className="w-10 h-10 rounded-full" />
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold text-text-primary">{coin.name}</h1>
                        <span className="text-sm font-medium text-text-muted uppercase bg-surface-alt px-2 py-0.5 rounded-md">{coin.symbol}</span>
                        {coin.market_cap_rank && (
                            <span className="text-xs font-medium text-text-muted bg-surface-alt px-2 py-0.5 rounded-md">Rank #{coin.market_cap_rank}</span>
                        )}
                    </div>
                </div>
                <div className="ml-auto flex items-center gap-2">
                    <button
                        onClick={toggleWatchlist}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${isWatchlisted
                                ? 'bg-warning/10 text-warning border border-warning/20'
                                : 'bg-surface-alt text-text-secondary border border-border hover:bg-surface-hover'
                            }`}
                    >
                        <Star className={`w-4 h-4 ${isWatchlisted ? 'fill-current' : ''}`} />
                        {isWatchlisted ? 'Watchlisted' : 'Add to Watchlist'}
                    </button>
                </div>
            </div>

            {/* Price Section */}
            <div className="glass-card p-6">
                <div className="flex flex-wrap items-end gap-4 mb-4">
                    <span className="text-4xl font-bold text-text-primary">{formatCurrency(price)}</span>
                    <span className={`text-lg font-semibold flex items-center gap-1 ${change24h >= 0 ? 'text-success' : 'text-danger'}`}>
                        {change24h >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                        {formatPercent(change24h)}
                    </span>
                </div>

                {/* 24h Range */}
                {high24h && low24h && (
                    <div className="mb-6">
                        <div className="flex justify-between text-xs text-text-muted mb-1">
                            <span>{formatCurrency(low24h)}</span>
                            <span className="text-text-secondary font-medium">24h Range</span>
                            <span>{formatCurrency(high24h)}</span>
                        </div>
                        <div className="h-2 bg-surface-alt rounded-full overflow-hidden">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-danger via-warning to-success transition-all"
                                style={{ width: `${Math.max(2, Math.min(98, priceRange))}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Time Range Selector */}
                <div className="flex gap-2 mb-4">
                    {TIME_RANGES.map(r => (
                        <button
                            key={r.days}
                            onClick={() => setDays(r.days)}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${days === r.days
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-text-secondary hover:bg-surface-hover'
                                }`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>

                <PriceChart chartData={chartData} days={days} loading={chartLoading} />
            </div>

            {/* Volume Chart */}
            <div className="glass-card p-6">
                <h3 className="text-base font-semibold text-text-primary mb-4">Volume</h3>
                <VolumeChart chartData={chartData} days={days} loading={chartLoading} />
            </div>

            {/* Stats Grid */}
            <div className="glass-card p-6">
                <h3 className="text-base font-semibold text-text-primary mb-4">Market Statistics</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {stats.map((stat, i) => (
                        <div key={i} className="flex justify-between items-center py-3 px-4 rounded-xl bg-surface-alt/50">
                            <span className="text-sm text-text-secondary">{stat.label}</span>
                            <span className="text-sm font-semibold text-text-primary">{stat.value}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Links */}
            {(coin.links?.homepage?.[0] || coin.links?.subreddit_url) && (
                <div className="glass-card p-6">
                    <h3 className="text-base font-semibold text-text-primary mb-4">Links</h3>
                    <div className="flex flex-wrap gap-3">
                        {coin.links?.homepage?.[0] && (
                            <a href={coin.links.homepage[0]} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-alt hover:bg-surface-hover border border-border text-sm text-text-primary transition-colors">
                                <Globe className="w-4 h-4" /> Website
                                <ExternalLink className="w-3 h-3 text-text-muted" />
                            </a>
                        )}
                        {coin.links?.subreddit_url && (
                            <a href={coin.links.subreddit_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-alt hover:bg-surface-hover border border-border text-sm text-text-primary transition-colors">
                                <MessageCircle className="w-4 h-4" /> Reddit
                                <ExternalLink className="w-3 h-3 text-text-muted" />
                            </a>
                        )}
                    </div>
                </div>
            )}

            {/* Description */}
            {coin.description?.en && (
                <div className="glass-card p-6">
                    <h3 className="text-base font-semibold text-text-primary mb-3">About {coin.name}</h3>
                    <div
                        className="text-sm text-text-secondary leading-relaxed prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: coin.description.en.split('. ').slice(0, 5).join('. ') + '.' }}
                    />
                </div>
            )}
        </div>
    );
}
