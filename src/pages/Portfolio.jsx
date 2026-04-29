import { useState, useEffect, useMemo, useCallback } from 'react';
import { Briefcase, Plus, Trash2, X, Search, TrendingUp, TrendingDown } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { getMarketData } from '../services/coingeckoAPI';
import { formatCurrency, formatPercent } from '../utils/formatters';
import AllocationChart from '../components/charts/AllocationChart';

export default function Portfolio() {
    const { user } = useAuth();
    const [holdings, setHoldings] = useState([]);
    const [coins, setCoins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const [search, setSearch] = useState('');
    const [selectedCoin, setSelectedCoin] = useState(null);
    const [qty, setQty] = useState('');
    const [buyPrice, setBuyPrice] = useState('');

    // Fetch portfolio from Supabase
    const fetchHoldings = useCallback(async () => {
        if (!user) return;
        const { data, error } = await supabase
            .from('portfolio_holdings')
            .select('*')
            .eq('user_id', user.id)
            .order('added_at', { ascending: false });
        if (!error && data) {
            setHoldings(data.map(h => ({
                id: h.id,
                coinId: h.coin_id,
                coinName: h.coin_name,
                coinSymbol: h.coin_symbol,
                coinImage: h.coin_image,
                quantity: Number(h.quantity),
                buyPrice: Number(h.buy_price),
                addedAt: new Date(h.added_at).getTime(),
            })));
        }
    }, [user]);

    useEffect(() => {
        fetchHoldings();
    }, [fetchHoldings]);

    useEffect(() => {
        getMarketData(1, 250)
            .then(setCoins)
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    // Real-time subscription
    useEffect(() => {
        if (!user) return;
        const channel = supabase
            .channel('portfolio-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'portfolio_holdings',
                filter: `user_id=eq.${user.id}`,
            }, () => {
                fetchHoldings();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user, fetchHoldings]);

    const coinMap = useMemo(() => {
        const map = {};
        coins.forEach(c => { map[c.id] = c; });
        return map;
    }, [coins]);

    const portfolioData = useMemo(() => {
        return holdings.map(h => {
            const coin = coinMap[h.coinId];
            const currentPrice = coin?.current_price || 0;
            const currentValue = currentPrice * h.quantity;
            const investedValue = h.buyPrice * h.quantity;
            const pnl = currentValue - investedValue;
            const pnlPercent = investedValue > 0 ? (pnl / investedValue) * 100 : 0;
            return {
                ...h,
                coin,
                currentPrice,
                currentValue,
                investedValue,
                pnl,
                pnlPercent,
            };
        });
    }, [holdings, coinMap]);

    const totalValue = portfolioData.reduce((sum, h) => sum + h.currentValue, 0);
    const totalInvested = portfolioData.reduce((sum, h) => sum + h.investedValue, 0);
    const totalPnl = totalValue - totalInvested;
    const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

    const chartHoldings = portfolioData
        .filter(h => h.currentValue > 0)
        .map(h => ({ name: h.coin?.name || h.coinId, value: h.currentValue }));

    const filteredCoins = coins.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.symbol.toLowerCase().includes(search.toLowerCase())
    ).slice(0, 10);

    const addHolding = async () => {
        if (!selectedCoin || !qty || parseFloat(qty) <= 0 || !user) return;

        const newHolding = {
            user_id: user.id,
            coin_id: selectedCoin.id,
            coin_name: selectedCoin.name,
            coin_symbol: selectedCoin.symbol,
            coin_image: selectedCoin.image,
            quantity: parseFloat(qty),
            buy_price: parseFloat(buyPrice) || selectedCoin.current_price,
        };

        // Optimistic update
        setHoldings(prev => [
            ...prev,
            {
                id: Date.now(), // temp id
                coinId: newHolding.coin_id,
                coinName: newHolding.coin_name,
                coinSymbol: newHolding.coin_symbol,
                coinImage: newHolding.coin_image,
                quantity: newHolding.quantity,
                buyPrice: newHolding.buy_price,
                addedAt: Date.now(),
            },
        ]);

        setShowAdd(false);
        setSelectedCoin(null);
        setQty('');
        setBuyPrice('');
        setSearch('');

        const { error } = await supabase.from('portfolio_holdings').insert(newHolding);
        if (error) {
            console.error('Portfolio insert error:', error.message);
        }
        // Re-fetch to get real IDs
        await fetchHoldings();
    };

    const removeHolding = async (holdingId) => {
        const oldHoldings = [...holdings];
        // Optimistic update
        setHoldings(prev => prev.filter(h => h.id !== holdingId));

        const { error } = await supabase
            .from('portfolio_holdings')
            .delete()
            .eq('id', holdingId)
            .eq('user_id', user.id);
        if (error) {
            console.error('Portfolio delete error:', error.message);
            setHoldings(oldHoldings);
        }
    };

    return (
        <div className="page-container py-6 space-y-6 animate-fadeIn">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                        <Briefcase className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary">Portfolio</h1>
                        <p className="text-sm text-text-secondary">{holdings.length} assets</p>
                    </div>
                </div>
                <button onClick={() => setShowAdd(true)} className="btn-primary">
                    <Plus className="w-4 h-4" /> Add Asset
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="glass-card p-5">
                    <span className="text-sm text-text-secondary">Total Value</span>
                    <div className="text-2xl font-bold text-text-primary mt-1">{formatCurrency(totalValue)}</div>
                </div>
                <div className="glass-card p-5">
                    <span className="text-sm text-text-secondary">Total Invested</span>
                    <div className="text-2xl font-bold text-text-primary mt-1">{formatCurrency(totalInvested)}</div>
                </div>
                <div className="glass-card p-5">
                    <span className="text-sm text-text-secondary">Total P&L</span>
                    <div className={`text-2xl font-bold mt-1 flex items-center gap-2 ${totalPnl >= 0 ? 'text-success' : 'text-danger'}`}>
                        {totalPnl >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                        {formatCurrency(Math.abs(totalPnl))} ({formatPercent(totalPnlPercent)})
                    </div>
                </div>
            </div>

            {/* Chart + Holdings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Allocation Chart */}
                <div className="glass-card p-6">
                    <h3 className="text-base font-semibold text-text-primary mb-4">Allocation</h3>
                    <AllocationChart holdings={chartHoldings} />
                </div>

                {/* Holdings List */}
                <div className="lg:col-span-2 glass-card overflow-hidden">
                    <div className="px-5 py-4 border-b border-border">
                        <h3 className="text-base font-semibold text-text-primary">Holdings</h3>
                    </div>
                    {holdings.length === 0 ? (
                        <div className="p-12 text-center">
                            <Briefcase className="w-10 h-10 text-text-muted mx-auto mb-3" />
                            <p className="text-sm text-text-secondary">No assets yet. Add your first holding!</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border/50">
                            {portfolioData.map((h) => (
                                <div key={h.id} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-hover/50 transition-colors">
                                    <img src={h.coinImage || h.coin?.image} alt="" className="w-8 h-8 rounded-full" />
                                    <div className="flex-1 min-w-0">
                                        <div className="font-semibold text-text-primary text-sm">{h.coinName}</div>
                                        <div className="text-xs text-text-muted uppercase">{h.coinSymbol} · {h.quantity} units</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-semibold text-sm text-text-primary">{formatCurrency(h.currentValue)}</div>
                                        <div className={`text-xs font-medium ${h.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                                            {h.pnl >= 0 ? '+' : ''}{formatCurrency(h.pnl)} ({formatPercent(h.pnlPercent)})
                                        </div>
                                    </div>
                                    <button onClick={() => removeHolding(h.id)} className="p-1.5 hover:bg-danger/10 rounded-lg transition-colors text-text-muted hover:text-danger">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Add Modal */}
            {showAdd && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowAdd(false)}>
                    <div className="bg-surface border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fadeIn" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-lg font-bold text-text-primary">Add Asset</h3>
                            <button onClick={() => setShowAdd(false)} className="p-1 rounded-lg hover:bg-surface-hover text-text-muted"><X className="w-5 h-5" /></button>
                        </div>

                        {/* Coin Search */}
                        {!selectedCoin ? (
                            <div>
                                <div className="relative mb-3">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                                    <input
                                        type="text"
                                        placeholder="Search coins..."
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-alt border border-border text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                                        autoFocus
                                    />
                                </div>
                                <div className="max-h-64 overflow-y-auto space-y-1">
                                    {filteredCoins.map(c => (
                                        <button
                                            key={c.id}
                                            onClick={() => { setSelectedCoin(c); setBuyPrice(c.current_price.toString()); }}
                                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-hover transition-colors text-left"
                                        >
                                            <img src={c.image} alt="" className="w-7 h-7 rounded-full" />
                                            <div className="flex-1">
                                                <div className="text-sm font-medium text-text-primary">{c.name}</div>
                                                <div className="text-xs text-text-muted uppercase">{c.symbol}</div>
                                            </div>
                                            <span className="text-sm text-text-secondary">{formatCurrency(c.current_price)}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-alt">
                                    <img src={selectedCoin.image} alt="" className="w-8 h-8 rounded-full" />
                                    <div>
                                        <div className="font-semibold text-text-primary text-sm">{selectedCoin.name}</div>
                                        <div className="text-xs text-text-muted uppercase">{selectedCoin.symbol}</div>
                                    </div>
                                    <button onClick={() => setSelectedCoin(null)} className="ml-auto text-xs text-primary">Change</button>
                                </div>
                                <div>
                                    <label className="text-sm text-text-secondary mb-1 block">Quantity</label>
                                    <input
                                        type="number"
                                        value={qty}
                                        onChange={e => setQty(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full px-4 py-2.5 rounded-xl bg-surface-alt border border-border text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                                        step="any"
                                        min="0"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm text-text-secondary mb-1 block">Buy Price (USD)</label>
                                    <input
                                        type="number"
                                        value={buyPrice}
                                        onChange={e => setBuyPrice(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full px-4 py-2.5 rounded-xl bg-surface-alt border border-border text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                                        step="any"
                                        min="0"
                                    />
                                </div>
                                <button onClick={addHolding} className="btn-primary w-full justify-center py-3">
                                    <Plus className="w-4 h-4" /> Add to Portfolio
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
