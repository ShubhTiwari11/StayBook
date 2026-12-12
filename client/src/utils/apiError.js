/**
 * Normalises an Axios error into a predictable shape for the UI.
 * Backend errors look like { success: false, message, errors?: [{ field, message, nextAvailable? }] }.
 */
export function parseApiError(error, fallback = 'Something went wrong. Please try again.') {
  const response = error?.response;

  if (!response) {
    return {
      status: 0,
      message:
        error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Cannot reach the server. Check your connection and try again.',
      fieldErrors: {},
      nextAvailable: null,
    };
  }

  const payload = response.data || {};
  const errors = Array.isArray(payload.errors) ? payload.errors : [];
  const fieldErrors = {};

  errors.forEach((item) => {
    if (item && typeof item === 'object' && item.field) {
      fieldErrors[item.field] = item.message;
    }
  });

  const nextAvailable =
    errors.find((item) => item?.nextAvailable)?.nextAvailable || null;

  const firstFieldMessage = errors.find(
    (item) => typeof item === 'string'
  );

  return {
    status: response.status,
    message:
      payload.message ||
      (typeof firstFieldMessage === 'string' ? firstFieldMessage : null) ||
      fallback,
    fieldErrors,
    nextAvailable,
  };
}
