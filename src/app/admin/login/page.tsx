import { getConfiguredOAuthProviders } from '@/lib/auth/config';
import AdminLoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  const googleEnabled = getConfiguredOAuthProviders().google;
  return <AdminLoginForm googleEnabled={googleEnabled} />;
}
