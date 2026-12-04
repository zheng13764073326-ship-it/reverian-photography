export function bindPhotoDownload(dialog: HTMLDialogElement) {
  const control = dialog.querySelector<HTMLElement>('[data-photo-download]')!;
  const button = control.querySelector('button')!;
  const label = control.querySelector<HTMLElement>('[data-download-label]')!;
  const status = control.querySelector<HTMLElement>('[role="status"]')!;
  let current: {source: string; name: string} | undefined;
  let pending: AbortController | undefined;

  const select = (source?: string, name?: string) => {
    pending?.abort();
    pending = undefined;
    current = source ? {source, name: name || '摄影作品'} : undefined;
    control.hidden = !current;
    button.removeAttribute('aria-busy');
    label.textContent = '下载';
    status.textContent = '';
  };

  dialog.addEventListener('close', () => { if (!dialog.open) select(); });
  button.addEventListener('click', async () => {
    if (!current || pending) return;
    const {source, name} = current;
    const request = new AbortController();
    pending = request;
    button.setAttribute('aria-busy', 'true');
    label.textContent = '制作中';
    status.textContent = '';
    try {
      const {signedJpeg} = await import('./signed-jpeg');
      const file = await signedJpeg(source, request.signal);
      if (request.signal.aborted || !dialog.open) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Reverian-' + name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 90) + '.jpg';
      document.body.append(link);
      try { link.click(); } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch {
      if (!request.signal.aborted) status.textContent = '下载失败，请重试';
    } finally {
      if (pending === request) {
        pending = undefined;
        button.removeAttribute('aria-busy');
        label.textContent = '下载';
      }
    }
  });
  return select;
}
