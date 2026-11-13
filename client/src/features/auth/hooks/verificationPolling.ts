export function shouldPollVerification(
  linkSent: boolean,
  isFocused: boolean,
  platform: string,
): boolean {
  return linkSent && (platform === 'web' || isFocused);
}
