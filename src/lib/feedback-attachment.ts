export const MAX_FEEDBACK_IMAGE_BYTES = 2 * 1024 * 1024;
export const FEEDBACK_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type FeedbackImageType = (typeof FEEDBACK_IMAGE_TYPES)[number];

export interface FeedbackImageAttachment {
  contentType: FeedbackImageType;
  sizeBytes: number;
  base64: string;
}

export function isFeedbackImageType(
  value: unknown,
): value is FeedbackImageType {
  return (
    typeof value === 'string' &&
    FEEDBACK_IMAGE_TYPES.includes(value as FeedbackImageType)
  );
}

export function isFeedbackImageAttachment(
  value: unknown,
): value is FeedbackImageAttachment {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const attachment = value as Record<string, unknown>;
  return (
    isFeedbackImageType(attachment.contentType) &&
    typeof attachment.sizeBytes === 'number' &&
    Number.isSafeInteger(attachment.sizeBytes) &&
    attachment.sizeBytes > 0 &&
    attachment.sizeBytes <= MAX_FEEDBACK_IMAGE_BYTES &&
    typeof attachment.base64 === 'string' &&
    attachment.base64.length > 0 &&
    attachment.base64.length <= 4 * Math.ceil(MAX_FEEDBACK_IMAGE_BYTES / 3) &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(attachment.base64)
  );
}

export async function encodeFeedbackImage(
  file: File,
): Promise<FeedbackImageAttachment> {
  if (!isFeedbackImageType(file.type)) {
    throw new Error('Anexe uma imagem JPEG, PNG ou WebP.');
  }
  if (file.size < 1 || file.size > MAX_FEEDBACK_IMAGE_BYTES) {
    throw new Error('A imagem deve ter até 2 MiB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return {
    contentType: file.type,
    sizeBytes: file.size,
    base64: btoa(binary),
  };
}
