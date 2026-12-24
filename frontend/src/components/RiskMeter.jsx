import { useEffect, useState } from 'react';
import { motion, animate } from 'framer-motion';
import { AlertTriangle, ShieldCheck, Skull, Copy, Check, Globe, Lock } from 'lucide-react';

const RiskMeter = ({ score = 0, status = 'Safe', confidence = 0, url, hostname, protocol, threats = [] }) => {
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0));
  const safeConfidence = Math.max(0, Math.min(100, Number(confidence) || 0));
  const normalizedStatus = status || 'Safe';
  const [displayScore, setDisplayScore] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controls = animate(0, safeScore, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayScore(Math.round(latest)),
    });
    return () => controls.stop();
  }, [safeScore]);

  const handleCopyReport = async () => {
    const summaryLines = [
      `HexaPhish Report`,
      url ? `URL: ${url}` : null,
      `Status: ${normalizedStatus}`,
      `Risk Score: ${safeScore}/100`,
      `Confidence: ${safeConfidence}%`,
      threats.length > 0 ? `Findings: ${threats.map((t) => `${t.type} (${t.severity})`).join(', ')}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summaryLines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  let colorClass = 'text-primary';
  let bgClass = 'bg-primary';
  let tintClass = 'bg-primary/10 border-primary/20';
  let Icon = ShieldCheck;

  if (normalizedStatus === 'Suspicious') {
    colorClass = 'text-warning';
    bgClass = 'bg-warning';
    tintClass = 'bg-warning/10 border-warning/20';
    Icon = AlertTriangle;
  } else if (normalizedStatus === 'Dangerous') {
    colorClass = 'text-danger';
    bgClass = 'bg-danger';
    tintClass = 'bg-danger/10 border-danger/20';
    Icon = Skull;
  }

  return (
    <div className="w-full p-5 sm:p-8 bg-white border border-surface-200 rounded-2xl shadow-soft-md">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-surface-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`p-2.5 rounded-xl border ${tintClass} ${colorClass} shrink-0`}>
            <Icon size={22} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-text-500">Verdict</div>
            <h2 className={`text-xl sm:text-2xl font-bold tracking-tight ${colorClass}`}>
              {normalizedStatus}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1.5 rounded-lg bg-surface-50 border border-surface-200 text-xs text-text-600 tabular-nums">
            Confidence <strong className="text-text-900 font-semibold">{safeConfidence}%</strong>
          </span>
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-50 hover:bg-surface-100 border border-surface-200 text-text-700 text-xs font-medium transition-colors cursor-pointer"
          >
            {copied ? <Check size={13} className="text-primary" /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Score & Meter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
        <div className="flex items-baseline gap-1.5">
          <span className="text-5xl sm:text-6xl font-bold tabular-nums text-text-900 tracking-tight leading-none">
            {displayScore}
          </span>
          <span className="text-base font-medium text-text-400">/ 100 risk score</span>
        </div>

        {(url || hostname || protocol) && (
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {protocol && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium uppercase border ${
                  protocol === 'https'
                    ? 'bg-primary/10 text-primary border-primary/20'
                    : protocol === 'http'
                      ? 'bg-warning/10 text-warning border-warning/20'
                      : 'bg-danger/10 text-danger border-danger/20'
                }`}
              >
                <Lock size={10} />
                {protocol}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-surface-50 border border-surface-200 text-text-600 font-mono text-xs max-w-[260px] truncate">
              <Globe size={11} className="shrink-0 text-text-400" />
              <span className="truncate">{hostname || url}</span>
            </span>
          </div>
        )}
      </div>

      <div className="w-full h-2.5 bg-surface-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${safeScore}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`h-full rounded-full ${bgClass}`}
        />
      </div>

      <div className="w-full flex justify-between text-[11px] font-medium text-text-400 mt-2">
        <span className={normalizedStatus === 'Safe' ? 'text-primary font-semibold' : ''}>0 · Safe</span>
        <span className={normalizedStatus === 'Suspicious' ? 'text-warning font-semibold' : ''}>35 · Suspicious</span>
        <span className={normalizedStatus === 'Dangerous' ? 'text-danger font-semibold' : ''}>75+ · Dangerous</span>
      </div>
    </div>
  );
};

export default RiskMeter;


