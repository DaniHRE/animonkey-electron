import type { AnivexaDesktopResponse } from '../types/anivexa.ts';

export const REQUEST_CANCELLED_MESSAGE = 'Anivexa request cancelled.';

export async function settleAnivexaDesktopRequest(
  request: Promise<AnivexaDesktopResponse>,
): Promise<AnivexaDesktopResponse> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof Error && error.message === REQUEST_CANCELLED_MESSAGE) {
      return { status: 499, body: '' };
    }

    throw error;
  }
}
