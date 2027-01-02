/** Guardar una foto o un vídeo en el móvil: con el menú de compartir (en iPhone, «Guardar imagen») o descargándola. */
export async function savePhoto(url: string, name = 'vayro', video = false): Promise<boolean> {
  try {
    const r = await fetch(url);
    const blob = await r.blob();
    const type = blob.type || (video ? 'video/mp4' : 'image/jpeg');
    const ext = type.includes('quicktime') ? 'mov' : type.includes('webm') ? 'webm' : type.startsWith('video/') ? 'mp4' : type.includes('png') ? 'png' : 'jpg';
    const file = new File([blob], `${name}-${Date.now()}.${ext}`, { type });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return true;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  } catch {
    return false;
  }
}
