// The locale used for dates in the interface: the app's language (set in i18n.ts), or the
// system's when the app is in English. Kept in its own file so any module can use it.
let current: string | undefined;
export const uiLocale = () => current;
export function setUiLocale(code: string) {
  current = code === 'en' ? undefined : code;
}
