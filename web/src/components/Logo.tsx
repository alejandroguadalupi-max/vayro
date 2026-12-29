import Link from 'next/link';

export function Logo({ small, href = '/' }: { small?: boolean; href?: string }) {
  return (
    <Link className="logo" href={href} aria-label="TAP, inicio" style={small ? { fontSize: 18 } : undefined}>
      TAP<i />
    </Link>
  );
}
