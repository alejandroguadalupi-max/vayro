const COLORS = ['#2F45FF', '#0E0F12', '#0B7A75', '#C2410C', '#475467', '#A3245A', '#1F6FEB', '#5B6B2F'];

export function Avatar({ name, photoUrl, size = '' }: { name: string; photoUrl?: string | null; size?: '' | 'md' | 'lg' }) {
  if (photoUrl) {
    return <div className={`av ${size}`} style={{ backgroundImage: `url(${JSON.stringify(photoUrl)})` }} role="img" aria-label={name} />;
  }
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <div className={`av ${size}`} style={{ ['--c' as string]: color }} aria-hidden="true">
      {initials}
    </div>
  );
}
