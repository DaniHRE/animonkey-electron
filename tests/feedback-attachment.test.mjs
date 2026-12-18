import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isFeedbackImageAttachment,
  isFeedbackImageType,
  MAX_FEEDBACK_IMAGE_BYTES,
} from '../src/lib/feedback-attachment.ts';

test('feedback image metadata accepts supported MIME types and size limit', () => {
  assert.equal(isFeedbackImageType('image/jpeg'), true);
  assert.equal(isFeedbackImageType('image/png'), true);
  assert.equal(isFeedbackImageType('image/webp'), true);
  assert.equal(isFeedbackImageType('image/svg+xml'), false);
  assert.equal(
    isFeedbackImageAttachment({
      contentType: 'image/png',
      sizeBytes: MAX_FEEDBACK_IMAGE_BYTES,
      base64: 'A'.repeat(4 * Math.ceil(MAX_FEEDBACK_IMAGE_BYTES / 3)),
    }),
    true,
  );
});

test('feedback image metadata rejects oversized or malformed attachments', () => {
  const valid = {
    contentType: 'image/jpeg',
    sizeBytes: 4,
    base64: 'AAAA',
  };
  assert.equal(
    isFeedbackImageAttachment({
      ...valid,
      sizeBytes: MAX_FEEDBACK_IMAGE_BYTES + 1,
    }),
    false,
  );
  assert.equal(
    isFeedbackImageAttachment({ ...valid, base64: 'not base64!' }),
    false,
  );
  assert.equal(
    isFeedbackImageAttachment({ ...valid, contentType: 'image/svg+xml' }),
    false,
  );
});
