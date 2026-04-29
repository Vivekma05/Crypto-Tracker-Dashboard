import axios from 'axios';

const BASE_URL = 'https://api.coingecko.com/api/v3';

const API_KEY = 'CG-2eaD8dpV9T4zLYzPisdr3Jtr';

const api = axios.create({
    baseURL: BASE_URL,
    timeout: 15000,
    params: {
        x_cg_demo_api_key: API_KEY,
    },
});

// Simple retry logic
const withRetry = async (fn, retries = 2) => {
    for (let i = 0; i <= retries; i++) {
        try {
            return await fn();
        } catch (err) {
            if (i === retries) throw err;
            await new Promise(r => setTimeout(r, 1000 * (i + 1)));
        }
    }
};

export const getMarketData = (page = 1, perPage = 100, currency = 'usd') =>
    withRetry(() =>
        api.get('/coins/markets', {
            params: {
                vs_currency: currency,
                order: 'market_cap_desc',
                per_page: perPage,
                page,
                sparkline: true,
                price_change_percentage: '1h,24h,7d',
            },
        }).then(res => res.data)
    );

export const getCoinDetail = (id) =>
    withRetry(() =>
        api.get(`/coins/${id}`, {
            params: {
                localization: false,
                tickers: false,
                community_data: false,
                developer_data: false,
                sparkline: true,
            },
        }).then(res => res.data)
    );

export const getCoinChart = (id, days = 7, currency = 'usd') =>
    withRetry(() =>
        api.get(`/coins/${id}/market_chart`, {
            params: {
                vs_currency: currency,
                days,
            },
        }).then(res => res.data)
    );

export const getGlobalData = () =>
    withRetry(() =>
        api.get('/global').then(res => res.data.data)
    );

export const getTrendingCoins = () =>
    withRetry(() =>
        api.get('/search/trending').then(res => res.data.coins)
    );

export const searchCoins = (query) =>
    withRetry(() =>
        api.get('/search', { params: { query } }).then(res => res.data.coins)
    );
