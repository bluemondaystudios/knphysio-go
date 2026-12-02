import logoUrl from '../assets/logo.png';

// The KN Physio logo with the Go tag: the patients' app.
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={`logo logo-${size}`}>
      <img className="logo-mark" src={logoUrl} alt="" width={size === 'lg' ? 96 : 40} height={size === 'lg' ? 96 : 40} />
      <span className="logo-text">
        <span className="logo-name">KN Physio</span>
        <span className="logo-tag">Go</span>
      </span>
    </span>
  );
}
