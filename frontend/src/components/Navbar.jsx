import { ShieldAlert, LayoutDashboard } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import useIsMobile from '../utils/useIsMobile';

const NAV_LINKS = [
  { name: 'Analyzer', path: '/', icon: ShieldAlert },
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
];

const Navbar = ({ isModalOpen }) => {
  const location = useLocation();
  const isMobile = useIsMobile();
  const shouldHide = isModalOpen && isMobile;

  return (
    <motion.nav
      initial={false}
      animate={{
        y: shouldHide ? -80 : 0,
        opacity: shouldHide ? 0 : 1,
      }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      style={{ pointerEvents: shouldHide ? 'none' : 'auto' }}
      className="sticky top-0 z-50 w-full border-b border-surface-200 bg-white/80 backdrop-blur-xl"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center shrink-0">
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-text-900 select-none">
              HEXA<span className="text-primary">PHISH</span>
            </span>
          </Link>

          <div className="flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const isActive = location.pathname === link.path;
              const Icon = link.icon;

              return (
                <Link
                  key={link.name}
                  to={link.path}
                  aria-label={link.name}
                  className={`relative px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors flex items-center gap-1.5
                    ${isActive ? 'text-primary' : 'text-text-600 hover:text-text-900 hover:bg-surface-100'}
                  `}
                >
                  <Icon size={15} className="shrink-0" />
                  <span className="hidden xs:block sm:block">{link.name}</span>
                  {isActive && (
                    <motion.div
                      layoutId="nav-pill"
                      className="absolute inset-0 bg-primary/10 rounded-lg border border-primary/15"
                      initial={false}
                      transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </motion.nav>
  );
};

export default Navbar;


