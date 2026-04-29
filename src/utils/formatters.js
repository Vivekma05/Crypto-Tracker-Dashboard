export const formatCurrency = (num, digits = 2) => {
    if (num == null) return 'N/A';
    if (num >= 1e12) return '$' + (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return '$' + (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return '$' + (num / 1e6).toFixed(2) + 'M';
    if (num >= 1) return '$' + num.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    if (num >= 0.01) return '$' + num.toFixed(4);
    return '$' + num.toFixed(8);
};

export const formatPercent = (num) => {
    if (num == null) return 'N/A';
    return (num >= 0 ? '+' : '') + num.toFixed(2) + '%';
};

export const formatLargeNumber = (num) => {
    if (num == null) return 'N/A';
    if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
    return num.toString();
};

export const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

export const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const getChangeColor = (val) => {
    if (val == null) return '';
    return val >= 0 ? 'text-success' : 'text-danger';
};

export const getChangeBadge = (val) => {
    if (val == null) return '';
    return val >= 0 ? 'badge-green' : 'badge-red';
};
