
import React from 'react';
import { Loader2 } from 'lucide-react';

export const SavingModal = () => (
  <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center">
    <div className="bg-slate-800 p-6 rounded-xl shadow-2xl flex flex-col items-center gap-4 min-w-[200px] border border-slate-700">
      <Loader2 className="animate-spin text-blue-500" size={40} />
      <div className="text-lg font-bold text-white">Saving Project...</div>
    </div>
  </div>
);
