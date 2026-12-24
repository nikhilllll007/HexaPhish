import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, AlertTriangle, Skull, History, Trash2, ExternalLink, Search, RotateCw, X } from 'lucide-react';
import useIsMobile from '../utils/useIsMobile';
import { clearScanHistory, getScanHistory, removeScanEntry } from '../utils/storage';
import { getSafeExternalHref } from '../utils/url';

const STATUS_FILTERS = ['All', 'Safe', 'Suspicious', 'Dangerous'];

const formatTimestamp = (timestamp) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString();
};

const Dashboard = ({ isModalOpen }) => {
  const [history, setHistory] = useState(() => getScanHistory());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const isMobile = useIsMobile();

  const stats = useMemo(() => {
    return history.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === 'Safe') acc.safe += 1;
        else if (item.status === 'Suspicious') acc.suspicious += 1;
        else if (item.status === 'Dangerous') acc.dangerous += 1;
        return acc;
      },
      { total: 0, safe: 0, suspicious: 0, dangerous: 0 }
    );
  }, [history]);

  const filteredHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      const matchesQuery = !query || String(item.url || '').toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [history, searchQuery, statusFilter]);

  const handleClearHistory = () => {
    clearScanHistory();
    setHistory([]);
    setSearchQuery('');
    setStatusFilter('All');
  };

  const handleRemoveEntry = (timestamp, url) => {
    setHistory(removeScanEntry(timestamp, url));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Safe':
        return 'text-success bg-success/10 border-success/20';
      case 'Suspicious':
        return 'text-warning bg-warning/10 border-warning/20';
      case 'Dangerous':
        return 'text-danger bg-danger/10 border-danger/20';
      default:
        return 'text-text-400 bg-surface-100 border-surface-200';
    }
  };

  const getScoreColor = (status, score) => {
    if (status === 'Dangerous' || score >= 75) return 'text-danger';
    if (status === 'Suspicious' || score >= 35) return 'text-warning';
    return 'text-success';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Safe':
        return <ShieldCheck size={16} />;
      case 'Suspicious':
        return <AlertTriangle size={16} />;
      case 'Dangerous':
        return <Skull size={16} />;
      default:
        return null;
    }
  };

  return (
    <div
      className={`w-full max-w-6xl mx-auto py-12 px-4 sm:px-6 transition-all duration-500 ${
        isModalOpen && isMobile ? 'blur-md brightness-75 scale-[0.98]' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-6 border-b border-surface-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-text-900 tracking-tight flex items-center gap-2.5">
            <History size={22} className="text-primary" />
            Scan History
          </h1>
          <p className="text-text-500 text-sm mt-1">URLs analyzed in this browser.</p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={handleClearHistory}
            className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 rounded-lg transition-colors border border-transparent hover:border-danger/20 cursor-pointer"
          >
            <Trash2 size={14} />
            Clear all
          </button>
        )}
      </div>

      {history.length > 0 && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <div className="bg-white border border-surface-200 rounded-xl p-4 shadow-soft">
              <div className="text-xs font-medium text-text-500">Total</div>
              <div className="text-2xl font-bold text-text-900 tabular-nums mt-1">{stats.total}</div>
            </div>
            <div className="bg-white border border-surface-200 rounded-xl p-4 shadow-soft">
              <div className="text-xs font-medium text-success">Safe</div>
              <div className="text-2xl font-bold text-success tabular-nums mt-1">{stats.safe}</div>
            </div>
            <div className="bg-white border border-surface-200 rounded-xl p-4 shadow-soft">
              <div className="text-xs font-medium text-warning">Suspicious</div>
              <div className="text-2xl font-bold text-warning tabular-nums mt-1">{stats.suspicious}</div>
            </div>
            <div className="bg-white border border-surface-200 rounded-xl p-4 shadow-soft">
              <div className="text-xs font-medium text-danger">Dangerous</div>
              <div className="text-2xl font-bold text-danger tabular-nums mt-1">{stats.dangerous}</div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter URLs..."
                aria-label="Filter scanned URLs"
                className="w-full pl-9 pr-8 py-2 bg-white border border-surface-200 rounded-lg text-sm font-mono text-text-900 placeholder:text-text-400 outline-none focus:border-primary/60 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-400 hover:text-text-900 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map((filter) => {
                const isActive = statusFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setStatusFilter(filter)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-surface-900 text-white border-surface-900'
                        : 'bg-white text-text-600 border-surface-200 hover:border-surface-300 hover:text-text-900'
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {history.length === 0 ? (
        <div className="text-center py-16 bg-white border border-surface-200 rounded-2xl shadow-soft">
          <History size={36} className="mx-auto text-surface-300 mb-3" />
          <h3 className="text-base font-semibold text-text-900">No scans yet</h3>
          <p className="text-text-500 text-sm mt-1">Scanned URLs will appear here.</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 mt-5 px-4 py-2 bg-primary hover:bg-primary-600 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Scan a URL
          </Link>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="text-center py-14 bg-white border border-surface-200 rounded-2xl shadow-soft">
          <Search size={32} className="mx-auto text-surface-300 mb-3" />
          <h3 className="text-base font-semibold text-text-900">No matching scans</h3>
          <p className="text-text-500 text-sm mt-1">Try a different search or filter.</p>
        </div>
      ) : (
        <div className="divide-y divide-surface-100 bg-white border border-surface-200 rounded-2xl shadow-soft overflow-hidden">
          {filteredHistory.map((item, index) => {
            const safeHref = item.status === 'Dangerous' ? null : getSafeExternalHref(item.url);

            return (
              <motion.div
                key={`${item.timestamp}-${item.url}-${index}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
                className="p-4 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-surface-50/70 transition-colors"
              >
                <div className="flex-1 min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium text-[11px] border ${getStatusColor(
                        item.status
                      )}`}
                    >
                      {getStatusIcon(item.status)}
                      {item.status}
                    </span>
                    <span className="text-xs text-text-400">
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-text-700 truncate font-mono text-sm">
                    <span className="truncate" title={item.url}>
                      {item.url}
                    </span>
                    {safeHref && (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${item.url} in new tab`}
                        className="text-text-400 hover:text-primary shrink-0 transition-colors"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="shrink-0 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-4 sm:pl-4 sm:border-l border-surface-100">
                  <div className="flex items-center gap-1 order-2 sm:order-1">
                    <Link
                      to={`/?url=${encodeURIComponent(item.url)}`}
                      title="Re-scan URL"
                      aria-label={`Re-scan ${item.url}`}
                      className="p-1.5 rounded-lg text-text-400 hover:text-primary hover:bg-primary/10 transition-colors"
                    >
                      <RotateCw size={14} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveEntry(item.timestamp, item.url)}
                      title="Delete entry"
                      aria-label={`Delete ${item.url} from history`}
                      className="p-1.5 rounded-lg text-text-400 hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="sm:text-right order-1 sm:order-2 min-w-[48px]">
                    <div className="text-[11px] text-text-400">Score</div>
                    <div
                      className={`text-xl font-bold tabular-nums leading-tight ${getScoreColor(
                        item.status,
                        item.score
                      )}`}
                    >
                      {item.score}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
