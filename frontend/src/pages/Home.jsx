import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Loader2, Link2, AlertCircle, X } from 'lucide-react';
import axios from 'axios';
import RiskMeter from '../components/RiskMeter';
import ThreatDetails from '../components/ThreatDetails';
import useIsMobile from '../utils/useIsMobile';
import { getAnalyzeEndpoint, isValidScanUrl } from '../utils/url';
import { saveScanEntry } from '../utils/storage';

const SCAN_STEPS = [
  'Checking URL structure...',
  'Inspecting domain and TLD...',
  'Checking for spoofing patterns...',
  'Calculating risk score...',
];

const MIN_SCAN_DURATION_MS = 900;
const SLOW_LOADING_MS = 8000;
const REQUEST_TIMEOUT_MS = 25000;

const Home = ({ isModalOpen }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSlowLoading, setIsSlowLoading] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [scanProgress, setScanProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState('');

  const isMobile = useIsMobile();
  const activeRequestRef = useRef({
    controller: null,
    slowTimer: null,
    timeoutTimer: null,
    timedOut: false,
    cancelled: false,
  });
  const lastAutoScannedRef = useRef('');

  const clearRequestTimers = () => {
    if (activeRequestRef.current.slowTimer) {
      clearTimeout(activeRequestRef.current.slowTimer);
      activeRequestRef.current.slowTimer = null;
    }
    if (activeRequestRef.current.timeoutTimer) {
      clearTimeout(activeRequestRef.current.timeoutTimer);
      activeRequestRef.current.timeoutTimer = null;
    }
  };

  useEffect(() => {
    const reqState = activeRequestRef.current;
    return () => {
      if (reqState.controller) reqState.controller.abort();
      if (reqState.slowTimer) clearTimeout(reqState.slowTimer);
      if (reqState.timeoutTimer) clearTimeout(reqState.timeoutTimer);
    };
  }, []);

  useEffect(() => {
    if (!loading) return;

    const stepInterval = setInterval(() => {
      setScanStep((prev) => (prev < SCAN_STEPS.length - 1 ? prev + 1 : prev));
    }, 320);

    const progressInterval = setInterval(() => {
      setScanProgress((prev) => {
        if (prev >= 92) return 92;
        return Math.min(92, prev + (prev < 60 ? 5 : 1));
      });
    }, 45);

    return () => {
      clearInterval(stepInterval);
      clearInterval(progressInterval);
    };
  }, [loading]);

  const runAnalysis = useCallback(async (targetUrl) => {
    if (activeRequestRef.current.controller) return;

    const trimmedUrl = targetUrl.trim();
    setValidationError('');
    setError('');

    if (!trimmedUrl) {
      setValidationError('Enter a URL to check.');
      return;
    }

    if (!isValidScanUrl(trimmedUrl)) {
      setValidationError('Enter a valid URL (for example, https://example.com).');
      return;
    }

    setScanStep(0);
    setScanProgress(0);
    setIsSlowLoading(false);
    setResult(null);
    setLoading(true);

    const controller = new AbortController();
    activeRequestRef.current.controller = controller;
    activeRequestRef.current.timedOut = false;
    activeRequestRef.current.cancelled = false;

    activeRequestRef.current.slowTimer = setTimeout(() => {
      setIsSlowLoading(true);
    }, SLOW_LOADING_MS);

    activeRequestRef.current.timeoutTimer = setTimeout(() => {
      activeRequestRef.current.timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    const startedAt = Date.now();

    try {
      const response = await axios.post(
        getAnalyzeEndpoint(),
        { url: trimmedUrl },
        { signal: controller.signal }
      );

      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_SCAN_DURATION_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_SCAN_DURATION_MS - elapsed));
      }

      if (controller.signal.aborted) return;

      setScanProgress(100);
      setResult(response.data);

      saveScanEntry({
        url: response.data.url,
        score: response.data.riskScore,
        status: response.data.status,
        timestamp: response.data.timestamp,
      });
    } catch (err) {
      if (activeRequestRef.current.timedOut) {
        setError('Request timed out. Please try again.');
      } else if (activeRequestRef.current.cancelled) {
        setError('');
      } else if (axios.isCancel(err) || err?.code === 'ERR_CANCELED') {
        return;
      } else if (err?.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError('Could not reach the scanner API. Make sure the backend server is running.');
      }
      console.error('URL analysis failed:', err);
    } finally {
      clearRequestTimers();
      activeRequestRef.current.controller = null;
      setLoading(false);
      setIsSlowLoading(false);
      setScanStep(0);
      setScanProgress(0);
    }
  }, []);

  useEffect(() => {
    const queryUrl = searchParams.get('url');
    if (!queryUrl || lastAutoScannedRef.current === queryUrl) return;
    lastAutoScannedRef.current = queryUrl;
    setUrl(queryUrl);
    setSearchParams({}, { replace: true });
    runAnalysis(queryUrl);
  }, [searchParams, setSearchParams, runAnalysis]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        if (validationError) setValidationError('');
        if (error) setError('');
      }
    } catch (err) {
      console.error('Failed to read clipboard:', err);
    }
  };

  const handleClear = () => {
    setUrl('');
    setValidationError('');
    setError('');
  };

  const handleCancelScan = () => {
    if (activeRequestRef.current.controller) {
      activeRequestRef.current.cancelled = true;
      activeRequestRef.current.controller.abort();
    }
  };

  const analyzeUrl = (e) => {
    if (e) e.preventDefault();
    runAnalysis(url);
  };

  return (
    <div
      className={`w-full min-h-[calc(100vh-8rem)] flex flex-col items-center justify-center py-12 sm:py-20 px-4 sm:px-6 relative overflow-x-clip transition-all duration-300 ${
        isModalOpen && isMobile ? 'blur-md brightness-75 scale-[0.98]' : ''
      }`}
    >
      <div className="text-center mb-8 sm:mb-12 relative z-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-3">
          URL Security Scanner
        </p>
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold mb-4 text-text-900 tracking-tight leading-none">
          HEXA<span className="text-primary">PHISH</span>
        </h1>
        <p className="text-text-600 max-w-xl mx-auto text-sm sm:text-base md:text-lg leading-relaxed px-2">
          Paste a link to check for spoofing, obfuscation, and phishing signals.
        </p>
      </div>

      <form
        onSubmit={analyzeUrl}
        className="w-full max-w-2xl relative mb-10 sm:mb-14 z-10"
      >
        <div
          className={`flex flex-col sm:flex-row items-stretch sm:items-center bg-white rounded-2xl border ${
            loading
              ? 'border-primary ring-2 ring-primary/15'
              : validationError
                ? 'border-danger ring-2 ring-danger/10'
                : 'border-surface-200 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10'
          } p-1.5 shadow-soft-lg transition-all duration-200`}
        >
          <div className="flex items-center flex-1 min-w-0">
            <button
              type="button"
              onClick={handlePaste}
              disabled={loading}
              title="Paste from clipboard"
              aria-label="Paste URL from clipboard"
              className={`pl-3.5 pr-2 py-2.5 flex items-center justify-center transition-colors outline-none cursor-pointer ${
                validationError ? 'text-danger' : 'text-text-400 hover:text-primary'
              }`}
            >
              <Link2 size={18} />
            </button>
            <input
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (validationError) setValidationError('');
                if (error) setError('');
              }}
              disabled={loading}
              placeholder="https://example.com"
              aria-label="URL to analyze"
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-text-900 px-1.5 py-3 font-mono text-sm sm:text-base placeholder:text-text-400 focus:ring-0"
            />
            {url && !loading && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear URL input"
                className="p-2 mr-1 rounded-lg text-text-400 hover:text-text-900 hover:bg-surface-100 transition-colors cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="w-full sm:w-auto sm:ml-2 bg-primary hover:bg-primary-600 text-white px-6 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />}
            <span>{loading ? 'Scanning' : 'Scan URL'}</span>
          </button>
        </div>

        <AnimatePresence mode="wait">
          {loading && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 flex flex-col items-center gap-2.5"
            >
              <div className="w-full max-w-md flex items-center justify-between gap-3 text-xs text-text-600 px-1">
                <span className="font-medium truncate">{SCAN_STEPS[scanStep]}</span>
                <span className="font-mono font-medium text-text-500 tabular-nums">{scanProgress}%</span>
              </div>
              <div className="w-full max-w-md h-1 bg-surface-200 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${scanProgress}%` }}
                  transition={{ ease: 'easeOut', duration: 0.12 }}
                />
              </div>
              {isSlowLoading && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <p className="text-xs text-text-500">
                    Server is waking up — this can take a moment on free hosting.
                  </p>
                  <button
                    type="button"
                    onClick={handleCancelScan}
                    className="text-xs font-medium text-text-600 hover:text-danger underline underline-offset-2 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {!loading && validationError && (
            <motion.div
              key="validation-error"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="mt-3 px-2 flex items-center gap-2 text-danger text-sm font-medium"
            >
              <AlertCircle size={15} className="shrink-0" />
              <span>{validationError}</span>
            </motion.div>
          )}

          {!loading && error && (
            <motion.div
              key="request-error"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="mt-3 px-2 flex items-center justify-center sm:justify-start gap-2 text-danger text-sm font-medium"
            >
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      <AnimatePresence mode="wait">
        {result && (
          <motion.div
            key={`${result.url}-${result.timestamp}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="w-full max-w-3xl space-y-6 z-10 pb-12"
          >
            <RiskMeter
              score={result.riskScore}
              status={result.status}
              confidence={result.confidence}
              url={result.url}
              hostname={result.hostname}
              protocol={result.protocol}
              threats={result.threats}
            />
            <ThreatDetails threats={result.threats} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Home;




