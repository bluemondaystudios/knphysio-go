import { NavLink, Outlet } from 'react-router';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { useOnline } from '../lib/useOnline';
import { useMeContext } from '../features/auth/RequirePatient';

type Tab = { to: string; label: string; icon: IconName; end?: boolean };
const TABS: Tab[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/exercises', label: 'Exercises', icon: 'dumbbell' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/visits', label: 'Visits', icon: 'calendar' },
  { to: '/me', label: 'Me', icon: 'person' },
];

function TabLink({ to, label, icon, end }: Tab) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
      <Icon name={icon} />
      <span>{label}</span>
    </NavLink>
  );
}

export function GoShell() {
  const online = useOnline();
  const me = useMeContext();
  return (
    <div className="shell go-shell">
      <header className="topbar">
        <Logo />
        <span className="topbar-user">{me.preferred_name || me.first_name}</span>
      </header>
      {!online ? (
        <div className="offline-banner" role="status"><Icon name="wifiOff" size={18} /> You're offline. Your visits will load again when you're back online.</div>
      ) : null}
      <nav className="rail" aria-label="Main">{TABS.map((t) => <TabLink key={t.to} {...t} />)}</nav>
      <main className="content" id="main"><Outlet /></main>
      <nav className="bottomnav go-bottomnav" aria-label="Main">{TABS.map((t) => <TabLink key={t.to} {...t} />)}</nav>
    </div>
  );
}
