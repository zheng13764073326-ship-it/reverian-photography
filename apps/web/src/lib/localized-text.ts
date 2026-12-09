declare global {
  interface Window { reverianText?: (source: string) => string }
}
export function localizedText(source: string): string {
  return typeof window === 'undefined' ? source : window.reverianText?.(source) ?? source;
}
