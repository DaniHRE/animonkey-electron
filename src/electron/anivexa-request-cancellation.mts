import type { AnivexaDesktopResponse } from '../types/anivexa.ts';

export const REQUEST_CANCELLED_MESSAGE = 'Anivexa request cancelled.';
export const REQUEST_TIMEOUT_MESSAGE = 'Anivexa request timed out.';

export async function settleAnivexaDesktopRequest(
  request: Promise<AnivexaDesktopResponse>,
): Promise<AnivexaDesktopResponse> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof Error && error.message === REQUEST_CANCELLED_MESSAGE) {
      return { status: 499, body: '' };
    }
    if (error instanceof Error && error.message === REQUEST_TIMEOUT_MESSAGE) {
      return { status: 504, body: '' };
    }

    throw error;
  }
}
