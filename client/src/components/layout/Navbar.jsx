import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { buttonClass } from '../ui/Button';
import { cn } from '../../utils/cn';
import toast from 'react-hot-toast';

function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const overHero = location.pathname === '/' && !scrolled;
  const transparent = overHero && !menuOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const onPointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [profileOpen]);

  const linkClass = ({ isActive }) =>
    cn(
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
      transparent
        ? isActive
          ? 'text-white'
          : 'text-white/75 hover:text-white'
        : isActive
          ? 'text-forest'
          : 'text-ink-soft hover:text-ink'
    );

  const handleLogout = () => {
    logout();
    setProfileOpen(false);
    toast.success('Signed out');
    navigate('/');
  };

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-colors duration-250 print:hidden',
        transparent
          ? 'bg-transparent'
          : 'border-b border-line/80 bg-canvas/90 backdrop-blur-md'
      )}
    >
      <div className="container-page flex h-20 items-center justify-between gap-4">
        <Link
          to="/"
          className={cn(
            'flex items-center gap-2 font-display text-[26px] leading-none tracking-tight transition-colors',
            transparent ? 'text-white' : 'text-ink'
          )}
          aria-label="StayBook home"
        >
          StayBook
          <span className="mt-2 h-1 w-1 rounded-full bg-gold" aria-hidden="true" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          <NavLink to="/rooms" className={linkClass}>
            Rooms
          </NavLink>
          {isAuthenticated ? (
            <NavLink to="/bookings" className={linkClass}>
              My bookings
            </NavLink>
          ) : null}
          {isAdmin ? (
            <NavLink to="/admin/dashboard" className={linkClass}>
              Dashboard
            </NavLink>
          ) : null}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className={cn(
                  'flex items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 transition-colors duration-150',
                  transparent
                    ? 'border-white/30 text-white hover:bg-white/10'
                    : 'border-line bg-surface text-ink hover:border-ink-muted/40'
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold',
                    transparent
                      ? 'bg-white/15 text-white'
                      : 'bg-forest-soft text-forest-deep'
                  )}
                  aria-hidden="true"
                >
                  {initials(user?.name) || 'G'}
                </span>
                <span className="max-w-[110px] truncate text-sm">
                  {user?.name?.split(' ')[0]}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-150',
                    profileOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>

              {profileOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+10px)] w-56 animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-float"
                >
                  <div className="border-b border-line/70 px-3 py-2.5">
                    <p className="truncate text-sm font-medium text-ink">
                      {user?.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {user?.email}
                    </p>
                  </div>
                  <Link
                    to="/bookings"
                    role="menuitem"
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    My bookings
                  </Link>
                  {isAdmin ? (
                    <Link
                      to="/admin/dashboard"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink"
                    >
                      <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                      Admin dashboard
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-danger"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className={buttonClass({
                  variant: transparent ? 'ghost' : 'ghost',
                  size: 'sm',
                  className: transparent
                    ? 'text-white hover:bg-white/10 hover:text-white'
                    : '',
                })}
              >
                Sign in
              </Link>
              <Link
                to="/rooms"
                className={buttonClass({
                  variant: transparent ? 'outlineLight' : 'primary',
                  size: 'sm',
                })}
              >
                Book a room
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className={cn(
            'rounded-lg p-2 transition-colors md:hidden',
            transparent
              ? 'text-white hover:bg-white/10'
              : 'text-ink hover:bg-canvas'
          )}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen ? (
        <div className="border-t border-line bg-canvas px-5 pb-6 pt-3 md:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            <Link
              to="/rooms"
              className="rounded-lg px-3 py-2.5 text-sm text-ink-soft hover:bg-surface hover:text-ink"
            >
              Rooms
            </Link>
            {isAuthenticated ? (
              <Link
                to="/bookings"
                className="rounded-lg px-3 py-2.5 text-sm text-ink-soft hover:bg-surface hover:text-ink"
              >
                My bookings
              </Link>
            ) : null}
            {isAdmin ? (
              <Link
                to="/admin/dashboard"
                className="rounded-lg px-3 py-2.5 text-sm text-ink-soft hover:bg-surface hover:text-ink"
              >
                Admin dashboard
              </Link>
            ) : null}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {isAuthenticated ? (
              <>
                <p className="px-3 text-xs text-ink-muted">
                  Signed in as {user?.email}
                </p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                  Sign in
                </Link>
                <Link to="/register" className={buttonClass({ size: 'md' })}>
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
