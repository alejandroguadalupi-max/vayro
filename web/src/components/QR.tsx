import QRCode from 'qrcode';

/** QR en SVG generado en el servidor (sin dependencias en el navegador). */
export async function QR({ value, label }: { value: string; label: string }) {
  const svg = await QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#0E0F12', light: '#FFFFFF' } });
  return <div className="qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}
