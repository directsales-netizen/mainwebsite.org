import { NextResponse } from 'next/server';
import { customerLogoutCookies } from '@/lib/auth/logoutCookies';

export { authSessionCookieNames, customerLogoutCookies } from '@/lib/auth/logoutCookies';

export function applyCustomerLogout(response: NextResponse): NextResponse {
  for (const cookie of customerLogoutCookies()) {
    response.cookies.set(cookie.name, cookie.value, {
      path: cookie.path,
      maxAge: cookie.maxAge,
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
    });
  }
  return response;
}
