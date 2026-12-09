export const languagePrefix = (path:string) => path.match(/^\/(zh-hant|en)(?=\/|$)/)?.[0] || '';
export function sourcePath(path:string) { return path.slice(languagePrefix(path).length) || '/'; }
export function currentPath(path:string) {
  const prefix = typeof location === 'undefined' ? '' : languagePrefix(location.pathname);
  return prefix + path;
}
