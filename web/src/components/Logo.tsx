import Link from 'next/link';

/** Logotipo de Vayro. El PNG se usa como máscara, así toma el color del texto en modo claro y oscuro. */
export function LogoMark({ size = 18 }: { size?: number }) {
  return <span className="logo-mark" role="img" aria-label="Vayro" style={{ height: size }} />;
}

export function Logo({ small, href = '/' }: { small?: boolean; href?: string }) {
  return (
    <Link className="logo" href={href} aria-label="Vayro, inicio">
      <LogoMark size={small ? 22 : 28} />
    </Link>
  );
}
