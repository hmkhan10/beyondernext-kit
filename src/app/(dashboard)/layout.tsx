import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth/get-user';
import { DashboardShell } from '@/components/design/DashboardShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  if (!user) {
    redirect('/login');
  }

  return <DashboardShell>{children}</DashboardShell>;
}
