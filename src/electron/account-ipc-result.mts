export interface AccountIpcFailure {
  __accountIpcFailure: true;
  message: string;
}

export function isAccountIpcFailure(
  value: unknown,
): value is AccountIpcFailure {
  return (
    value !== null &&
    typeof value === 'object' &&
    '__accountIpcFailure' in value &&
    value.__accountIpcFailure === true &&
    'message' in value &&
    typeof value.message === 'string'
  );
}

export async function settleAccountIpcRequest<T>(
  request: Promise<T>,
  isExpectedServiceFailure: (error: unknown) => error is Error,
): Promise<T | AccountIpcFailure> {
  try {
    return await request;
  } catch (error) {
    if (isExpectedServiceFailure(error)) {
      return { __accountIpcFailure: true, message: error.message };
    }
    throw error;
  }
}

export function unwrapAccountIpcResult<T>(value: T | AccountIpcFailure): T {
  if (isAccountIpcFailure(value)) throw new Error(value.message);
  return value;
}
