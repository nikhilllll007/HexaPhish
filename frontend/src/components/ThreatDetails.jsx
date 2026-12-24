import { Info, AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';

const ThreatDetails = ({ threats }) => {
  if (!threats || threats.length === 0) return null;

  const getSeverityStyles = (severity) => {
    switch (severity) {
      case 'critical':
        return {
          border: 'border-danger/25',
          icon: 'text-danger bg-danger/10',
          badge: 'bg-danger/10 text-danger border-danger/20',
        };
      case 'high':
        return {
          border: 'border-danger/20',
          icon: 'text-danger bg-danger/10',
          badge: 'bg-danger/10 text-danger border-danger/20',
        };
      case 'medium':
        return {
          border: 'border-warning/25',
          icon: 'text-warning bg-warning/10',
          badge: 'bg-warning/10 text-warning border-warning/20',
        };
      case 'low':
        return {
          border: 'border-primary/20',
          icon: 'text-primary bg-primary/10',
          badge: 'bg-primary/10 text-primary border-primary/20',
        };
      default:
        return {
          border: 'border-surface-200',
          icon: 'text-text-500 bg-surface-100',
          badge: 'bg-surface-100 text-text-600 border-surface-200',
        };
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical':
        return <ShieldAlert size={18} />;
      case 'high':
        return <AlertTriangle size={18} />;
      case 'medium':
        return <Info size={18} />;
      case 'low':
        return <ShieldCheck size={18} />;
      default:
        return <Info size={18} />;
    }
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-4 mb-3 px-1">
        <h3 className="text-sm font-semibold text-text-900">
          Findings
        </h3>
        <span className="text-xs text-text-500">
          {threats.length} {threats.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      <div className="divide-y divide-surface-100 bg-white border border-surface-200 rounded-2xl shadow-soft overflow-hidden">
        {threats.map((threat, index) => {
          const styles = getSeverityStyles(threat?.severity);

          return (
            <div
              key={`${threat?.type || 'finding'}-${index}`}
              className="p-4 sm:p-5 flex items-start gap-3.5 hover:bg-surface-50/70 transition-colors"
            >
              <div className={`p-2 rounded-lg ${styles.icon} shrink-0 mt-0.5`}>
                {getSeverityIcon(threat?.severity)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h4 className="font-semibold text-sm sm:text-base text-text-900">
                    {threat?.type || 'Security notice'}
                  </h4>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md capitalize border ${styles.badge}`}
                  >
                    {threat?.severity || 'info'}
                  </span>
                </div>

                <p className="text-text-600 text-sm leading-relaxed break-words">
                  {threat?.description}
                </p>

                {threat?.whyItMatters && (
                  <p className="text-xs text-text-500 mt-2 leading-relaxed">
                    {threat.whyItMatters}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ThreatDetails;


