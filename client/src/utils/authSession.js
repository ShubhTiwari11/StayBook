export function isConfirmedAuthFailure(error) {
  const status = error?.response?.status;
  return status === 401 || status === 403;
}

export async function restoreSession({
  getMe,
  isCancelled = () => false,
}) {
  try {
    const user = await getMe();
    if (isCancelled()) return { status: 'cancelled' };
    return { status: 'authenticated', user };
  } catch (error) {
    if (isCancelled()) return { status: 'cancelled' };
    if (isConfirmedAuthFailure(error)) return { status: 'clear' };
    return { status: 'preserve' };
  }
}
