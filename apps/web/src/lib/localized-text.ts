declare global {
  interface Window { reverianText?: (source: string) => string }
}
export function localizedText(source: string): string {
  return typeof window === 'undefined' ? source : window.reverianText?.(source) ?? source;
}
export function localizedFormat(source: string, ...values: (string | number)[]): string {
  return localizedText(source).replace(/\{(\d+)\}/g, (token, i) =>
    values[i] === undefined ? token : localizedText(String(values[i]))
  );
}
