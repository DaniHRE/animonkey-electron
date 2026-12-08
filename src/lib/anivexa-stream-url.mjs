export function isAnivexaInternalStreamUrl(value) {
  try {
    return new globalThis.URL(value).hostname === 'anivexa.internal';
  } catch {
    return false;
  }
}
