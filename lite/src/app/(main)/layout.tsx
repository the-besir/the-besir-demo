import { AppBridgeListener } from '@/components/app-bridge-listener';
import { AppShell } from '@/components/shell';
import { AppProvider } from '@/lib/app-context';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <AppBridgeListener />
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
