import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import useIsMobile from '../utils/useIsMobile';

const MODAL_CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    content: (
      <div className="space-y-5 text-text-600 text-sm leading-relaxed">
        <p>
          HexaPhish checks URLs without accounts, tracking cookies, or personal identifiers.
        </p>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Data Collection</h4>
          <p>
            Only the URL you submit is sent to the API for analysis. No personal information or browsing history is linked to requests.
          </p>
        </section>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Storage</h4>
          <p>
            Scan history is saved locally in your browser via <code className="font-mono text-xs bg-surface-100 px-1 py-0.5 rounded">localStorage</code>. You can clear it anytime from the Dashboard.
          </p>
        </section>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Third Parties</h4>
          <p>
            We do not sell, trade, or share submitted URLs with advertisers or data brokers.
          </p>
        </section>
      </div>
    ),
  },
  terms: {
    title: 'Terms of Service',
    content: (
      <div className="space-y-5 text-text-600 text-sm leading-relaxed">
        <p>
          By using HexaPhish, you acknowledge the following limitations:
        </p>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Heuristic Guidance</h4>
          <p>
            HexaPhish uses rule-based URL heuristics for informational purposes. A low risk score is not a guarantee that a site is safe.
          </p>
        </section>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Accuracy</h4>
          <p>
            Phishing techniques change constantly. Always verify unfamiliar links independently before entering credentials or downloading files.
          </p>
        </section>
        <section className="space-y-1.5">
          <h4 className="text-text-900 font-semibold text-sm">Liability</h4>
          <p>
            HexaPhish is provided as-is without warranty. Its authors are not liable for any loss or security incident resulting from its use.
          </p>
        </section>
      </div>
    ),
  },
};

const Footer = ({ activeModal, setActiveModal }) => {
  const isMobile = useIsMobile();
  const currentModal = activeModal ? MODAL_CONTENT[activeModal] : null;

  useEffect(() => {
    if (!currentModal) return;

    const handleEsc = (e) => {
      if (e.key === 'Escape') setActiveModal(null);
    };

    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    const prevPosition = document.body.style.position;
    const prevTop = document.body.style.top;
    const prevWidth = document.body.style.width;

    window.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';

    // Fixed-position body lock on mobile prevents Android double-scrolling while preserving scrollY
    if (isMobile) {
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
    }

    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = prevOverflow;
      document.body.style.position = prevPosition;
      document.body.style.top = prevTop;
      document.body.style.width = prevWidth;
      if (isMobile) {
        window.scrollTo(0, scrollY);
      }
    };
  }, [currentModal, isMobile, setActiveModal]);

  return (
    <footer
      className="w-full border-t border-surface-200 bg-white mt-auto relative z-40"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-text-500">
          <div>&copy; {new Date().getFullYear()} HexaPhish</div>
          <div className="flex items-center gap-6 font-medium">
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="hover:text-text-900 cursor-pointer transition-colors"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('terms')}
              className="hover:text-text-900 cursor-pointer transition-colors"
            >
              Terms
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {currentModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hexaphish-modal-title"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
            style={{
              paddingTop: 'max(1rem, env(safe-area-inset-top))',
              paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
            }}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setActiveModal(null)}
              className="absolute inset-0 bg-text-900/45 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden border border-surface-200 max-h-[85vh] flex flex-col"
            >
              {/* Sticky Header */}
              <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between bg-white z-20 shrink-0">
                <h3
                  id="hexaphish-modal-title"
                  className="text-lg font-bold text-text-900 tracking-tight"
                >
                  {currentModal.title}
                </h3>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setActiveModal(null)}
                  className="p-2 rounded-lg text-text-400 hover:text-text-900 hover:bg-surface-100 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Content Area with Scroll Fades */}
              <div className="relative flex-1 min-h-0 overflow-hidden flex flex-col">
                <div className="absolute top-0 left-0 right-0 h-5 bg-gradient-to-b from-white to-transparent z-10 pointer-events-none" />

                <div className="flex-1 overflow-y-auto px-6 py-5 overscroll-contain custom-scrollbar">
                  {currentModal.content}
                </div>

                <div className="absolute bottom-0 left-0 right-0 h-5 bg-gradient-to-t from-white to-transparent z-10 pointer-events-none" />
              </div>

              {/* Sticky Footer Action */}
              <div className="px-6 py-4 border-t border-surface-100 bg-surface-50/70 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 bg-surface-900 hover:bg-surface-800 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </footer>
  );
};

export default Footer;

