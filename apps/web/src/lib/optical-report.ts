import type {ReportSnapshot} from './report-export';

export function createOpticalReport(root: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const card = get('[data-report]');
  const reviewPanel = get<HTMLDetailsElement>('[data-review-panel]');
  const preview = get<HTMLDialogElement>('[data-report-preview]');
  const previewImage = get<HTMLImageElement>('[data-report-preview-image]');
  const exportButton = get<HTMLButtonElement>('[data-export-report]');
  const exportStatus = get('[data-export-status]');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');

  let generation = 0;
  let snapshot: ReportSnapshot | undefined;
  let urls: string[] = [];
  let lastSlug = '';

  const releaseUrls = () => {
    urls.forEach(url => URL.revokeObjectURL(url));
    urls = [];
    previewImage.hidden = true;
    previewImage.removeAttribute('src');
  };

  function reset() {
    generation++;
    snapshot = undefined;
    reviewPanel.open = false;
    if (preview.open) preview.close();
    releaseUrls();
    exportButton.disabled = true;
    exportButton.textContent = '保存纪念卡';
    exportStatus.textContent = '';
  }

  function present(input: {correct: boolean[]; score: number; title: string; message: string; id: string; name: string}) {
    reset();
    const now = new Date();
    const dateStamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('.');
    const shortId = input.id.replaceAll('-', '').slice(0, 6).toUpperCase();
    const id = `NO.${shortId}`;

    get('[data-report-subject]').textContent = input.name ? `To ${input.name}` : '';
    get('[data-report-id]').textContent = id;
    get('[data-report-time]').textContent = dateStamp;
    get('[data-report-time]').setAttribute('datetime', now.toISOString());

    const images = [...root.querySelectorAll<HTMLImageElement>('[data-match]')];
    const pool = images.length > 1 ? images.filter(img => img.dataset.slug !== lastSlug) : images;
    const image = pool[Math.floor(Math.random() * pool.length)] || images[0];
    lastSlug = image?.dataset.slug || '';
    images.forEach(img => { img.hidden = img !== image; });

    const photoTitle = image?.dataset.photoTitle || '';
    const place = [image?.dataset.city, image?.dataset.photoDate?.slice(0, 4)].filter(Boolean).join(' · ');
    get('[data-match-title]').textContent = photoTitle;
    get('[data-match-place]').textContent = place;

    snapshot = {
      ...input,
      id,
      timestamp: dateStamp,
      image,
      photoTitle,
      place,
    };

    exportButton.disabled = false;
  }

  get('[data-preview-close]').addEventListener('click', () => preview.close());
  preview.addEventListener('click', event => { if (event.target === preview) preview.close(); });
  preview.addEventListener('close', () => {
    if (!preview.open) {
      releaseUrls();
      exportButton.focus({preventScroll: true});
    }
  });

  exportButton.addEventListener('click', async () => {
    if (!snapshot) return;
    const token = generation;
    const current = snapshot;
    const mobile = !mouse.matches;
    exportButton.disabled = true;
    exportButton.textContent = '正在生成…';
    exportStatus.textContent = '';
    releaseUrls();

    if (mobile) {
      get('[data-preview-hint]').textContent = '正在生成高清图片…';
      get('[data-preview-download]').hidden = true;
      preview.showModal();
    }

    try {
      await Promise.race([
        current.image.decode(),
        new Promise<never>((_, reject) => setTimeout(() => reject(Error('图片读取超时')), 12000)),
      ]);
      const {renderReport} = await import('./report-export');
      const blob = await renderReport(current, card);
      if (token !== generation) return;
      if (mobile && !preview.open) return;

      const url = URL.createObjectURL(blob);
      urls.push(url);
      const filename = `reverian-tacit-${current.id.toLowerCase().replace(/[^a-z0-9]/g, '')}.png`;

      if (mobile) {
        previewImage.src = url;
        previewImage.hidden = false;
        const download = get<HTMLAnchorElement>('[data-preview-download]');
        download.href = url;
        download.download = filename;
        download.hidden = false;
        get('[data-preview-hint]').textContent = '长按保存图片，或点击下方按钮下载。';
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.append(a);
        a.click();
        a.remove();
      }
    } catch {
      if (token !== generation) return;
      exportStatus.textContent = '纪念卡暂未生成，请稍后重试。';
      if (mobile && preview.open) get('[data-preview-hint]').textContent = '纪念卡暂未生成，请关闭后重试。';
    } finally {
      if (token === generation) {
        exportButton.disabled = false;
        exportButton.textContent = '保存纪念卡';
      }
    }
  });

  window.addEventListener('pagehide', () => {
    releaseUrls();
    if (preview.open) preview.close();
  });

  return {present, reset};
}
