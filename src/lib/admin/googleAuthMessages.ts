export function adminGoogleErrorMessage(reason: string | null | undefined): string | null {
  if (!reason) return null;
  switch (reason) {
    case 'not-allowlisted':
      return 'That Google account is not on the admin allowlist.';
    case 'allowlist-empty':
      return 'Google admin sign-in is not configured yet.';
    case 'google-unavailable':
      return 'Google sign-in is not configured on this deployment.';
    case 'oauth':
    case 'email-not-verified':
    case 'provider-not-allowed':
    case 'no-session':
      return 'Google sign-in did not complete. Try again with an allowlisted Google account.';
    default:
      return 'Unable to sign in with Google.';
  }
}
