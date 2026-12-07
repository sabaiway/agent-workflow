export const TEXT_ENCODING = 'utf8';
export const LINE_BREAK = '\n';

const STRICT_DECODING = Object.freeze({ fatal: true, ignoreBOM: true });

export const decodeStrictUtf8 = (bytes) => new TextDecoder(TEXT_ENCODING, STRICT_DECODING).decode(bytes);
