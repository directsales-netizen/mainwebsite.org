import 'next-auth';
import 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    /** True only after a Google sign-in whose profile had email_verified === true. */
    googleEmailVerified?: boolean;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    googleEmailVerified?: boolean;
  }
}
