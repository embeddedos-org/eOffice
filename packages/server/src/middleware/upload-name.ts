/**
 * The original name of an uploaded file.
 *
 * Browsers send it as UTF-8, but multer 1.x reads it as Latin-1, so "é"
 * arrives as "Ã©". Turn the characters back into bytes and decode those as
 * UTF-8. A name that is not such a string (it has characters above U+00FF, or
 * its bytes are not valid UTF-8) was read correctly and is returned as is.
 */
export function uploadFileName(originalName: string): string {
  if ([...originalName].some((ch) => ch.charCodeAt(0) > 0xff)) return originalName;
  const decoded = Buffer.from(originalName, 'latin1').toString('utf8');
  return decoded.includes('\ufffd') ? originalName : decoded;
}
