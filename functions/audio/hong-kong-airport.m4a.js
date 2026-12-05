// Pages can serve the complete asset even when a media player requests a byte range.
export async function onRequest({request, next}) {
  const response = await next();
  if (response.status !== 200 || !['GET', 'HEAD'].includes(request.method)) return response;
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  if (!range || request.method === 'HEAD' || (ifRange && ifRange !== headers.get('ETag') && ifRange !== headers.get('Last-Modified'))) {
    return new Response(response.body, {headers});
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return new Response(response.body, {headers});
  const bytes = await response.arrayBuffer();
  const size = bytes.byteLength;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    headers.set('Content-Range', 'bytes */' + size);
    headers.set('Content-Length', '0');
    return new Response(null, {status: 416, headers});
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), {status: 206, headers});
}
