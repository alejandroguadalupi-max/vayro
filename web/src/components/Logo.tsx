import Link from 'next/link';

export function Logo({ small, href = '/' }: { small?: boolean; href?: string }) {
  return (
    <Link className="logo" href={href} aria-label="Vayro, inicio" style={small ? { fontSize: 18 } : undefined}>
      vayro<i />
    </Link>
  );
}
