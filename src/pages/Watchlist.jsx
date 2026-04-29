import { useState, useEffect, useCallback } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { getMarketData } from '../services/coingeckoAPI';
import CryptoTable from '../components/CryptoTable';

export default function Watchlist() {
    const { user } = useAuth();
    const [watchlist, setWatchlist] = useState([]);
    const [allCoins, setAllCoins] = useState([]);
    const [loading, setLoading] = useState(true);

    // Fetch watchlist from Supabase
    const fetchWatchlist = useCallback(async () => {
        if (!user) return;
        const { data, error } = await supabase
            .from('watchlists')
            .select('coin_id')
            .eq('user_id', user.id);
        if (error) {
            console.error('Watchlist fetch error:', error.message);
            return;
        }
        if (data) {
            setWatchlist(data.map(row => row.coin_id));
        }
    }, [user]);

    useEffect(() => {
        fetchWatchlist();
    }, [fetchWatchlist]);

    useEffect(() => {
        getMarketData(1, 250)
            .then(setAllCoins)
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    // Real-time subscription for watchlist changes
    useEffect(() => {
        if (!user) return;
        const channel = supabase
            .channel('watchlist-changes')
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
                setWatchlist(prev => [...prev, coinId]);
            }
        } else {
            setWatchlist(prev => [...prev, coinId]);
            const { error } = await supabase
                .from('watchlists')
                .insert({ user_id: user.id, coin_id: coinId });
            if (error) {
                console.error('Watchlist insert error:', error.message);
                setWatchlist(prev => prev.filter(id => id !== coinId));
            }
        }
    };

    const clearAll = async () => {
        if (!user) return;
        const oldWatchlist = [...watchlist];
        setWatchlist([]);
        const { error } = await supabase
            .from('watchlists')
            .delete()
            .eq('user_id', user.id);
        if (error) {
            console.error('Watchlist clear error:', error.message);
            setWatchlist(oldWatchlist);
        }
    };

    const watchedCoins = allCoins.filter(c => watchlist.includes(c.id));

    return (
        <div className="page-container py-6 space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-warning to-orange-500 flex items-center justify-center">
                        <Star className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary">Watchlist</h1>
                        <p className="text-sm text-text-secondary">{watchlist.length} coins tracked</p>
                    </div>
                </div>
                {watchlist.length > 0 && (
                    <button
                        onClick={clearAll}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-danger bg-danger/10 hover:bg-danger/20 transition-colors"
                    >
                        <Trash2 className="w-4 h-4" />
                        Clear All
                    </button>
                )}
            </div>

            {watchlist.length === 0 ? (
                <div className="glass-card p-16 text-center">
                    <Star className="w-12 h-12 text-text-muted mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-text-primary mb-2">Your watchlist is empty</h3>
                    <p className="text-sm text-text-secondary">Star your favourite coins from the dashboard to track them here.</p>
                </div>
            ) : (
                <CryptoTable
                    coins={watchedCoins}
                    loading={loading}
                    watchlist={watchlist}
                    onToggleWatchlist={toggleWatchlist}
                    perPage={50}
                />
            )}
        </div>
    );
}
