import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppShell() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr] bg-gray-50 dark:bg-[#0b0f19] text-gray-900 dark:text-gray-100 transition-colors">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex flex-col min-h-screen">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="flex-1 p-4 sm:p-5 md:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
        <footer className="py-2.5 px-4 text-xs text-center text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-800/80 bg-white/50 dark:bg-gray-900/40">
          Predictions can be wrong. Not Spam is not proof of safety. SplitStream Mail never deletes,
          sends or changes your email.
        </footer>
      </div>
    </div>
  );
}
