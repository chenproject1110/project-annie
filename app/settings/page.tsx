import type { Metadata } from 'next';
import { SettingsList } from '@/components/SettingsList';

export const metadata: Metadata = { title: 'Settings - ANNIE' };

export default function SettingsPage() {
  return (
    <main className="page slim enter">
      <h1 className="title">Settings</h1>
      <SettingsList />
    </main>
  );
}
