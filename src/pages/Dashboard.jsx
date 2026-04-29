import { useState, useEffect, useCallback } from 'react';
import { getMarketData } from '../services/coingeckoAPI';
import MarketOverview from '../components/MarketOverview';
import TrendingCoins from '../components/TrendingCoins';
import FearGreedIndex from '../components/FearGreedIndex';
import CryptoTable from '../components/CryptoTable';
import { supabase } from '../services/supabaseClient';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
    const { user } = useAuth();
    const [coins, setCoins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [watchlist, setWatchlist] = useState([]);

    // Fetch watchlist from Supabase
    const fetchWatchlist = useCallback(async () => {
        if (!user) return;
        const { data, error: wlError } = await supabase
            .from('watchlists')
            .select('coin_id')
            .eq('user_id', user.id);
        if (wlError) {
            console.error('Watchlist fetch error:', wlError.message);
            return;
        }
        if (data) {
            setWatchlist(data.map(row => row.coin_id));
        }
    }, [user]);

    useEffect(() => {
        fetchWatchlist();
    }, [fetchWatchlist]);

    const fetchCoins = useCallback(async () => {
        try {
            setError(null);
            const data = await getMarketData(1, 100);
            setCoins(data);
        } catch (err) {
            setError('Failed to load market data. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCoins();
        const interval = setInterval(fetchCoins, 60000);
        return () => clearInterval(interval);
    }, [fetchCoins]);

    // Real-time subscription for watchlist
    useEffect(() => {
        if (!user) return;
        const channel = supabase
            .channel('dashboard-watchlist')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'watchlists',
                filter: `user_id=eq.${user.id}`,
            }, () => {
                fetchWatchlist();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user, fetchWatchlist]);

    const toggleWatchlist = async (coinId) => {
        if (!user) return;

        if (watchlist.includes(coinId)) {
            setWatchlist(prev => prev.filter(id => id !== coinId));
            const { error } = await supabase
                .from('watchlists')
                .delete()
                .eq('user_id', user.id)
                .eq('coin_id', coinId);
            if (error) {
                console.error('Watchlist delete error:', error.message);
                // Revert optimistic update
                setWatchlist(prev => [...prev, coinId]);
            }
        } else {
            setWatchlist(prev => [...prev, coinId]);
            const { error } = await supabase
                .from('watchlists')
                .insert({ user_id: user.id, coin_id: coinId });
            if (error) {
                console.error('Watchlist insert error:', error.message);
                // Revert optimistic update
                setWatchlist(prev => prev.filter(id => id !== coinId));
            }
        }
    };

    return (
        <div className="page-container py-6 space-y-6">
            {/* Market Overview */}
            <MarketOverview />

            {/* Trending + Fear/Greed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                    <TrendingCoins />
                </div>
                <div>
                    <FearGreedIndex />
                </div>
            </div>

            {/* Error Banner */}
            {error && (
                <div className="bg-danger/10 border border-danger/20 text-danger px-4 py-3 rounded-xl flex items-center justify-between">
                    <span className="text-sm">{error}</span>
                    <button onClick={fetchCoins} className="btn-primary text-xs !py-1.5 !px-3">Retry</button>
                </div>
            )}

            {/* Crypto Table */}
            <CryptoTable
                coins={coins}
                loading={loading}
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
            />
        </div>
    );
}
