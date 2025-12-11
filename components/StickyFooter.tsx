
import React from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { triggerHaptic } from '../utils/ui';

interface StickyFooterProps {
    onBack?: () => void;
    onNext?: () => void;
    nextLabel?: React.ReactNode;
    disableNext?: boolean;
    isDownloading?: boolean;
}

export const StickyFooter: React.FC<StickyFooterProps> = ({ 
    onBack, 
    onNext, 
    nextLabel = "Continue", 
    disableNext, 
    isDownloading 
}) => (
    <div className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 p-4 z-40 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.3)] md:static md:shadow-none md:border-0 md:bg-transparent md:p-0 md:mt-8 no-print">
        <div className="flex gap-3 max-w-5xl mx-auto">
            {onBack ? (
                <button 
                    type="button"
                    onClick={() => {
                        triggerHaptic(5);
                        onBack();
                    }}
                    className="flex-1 md:flex-none bg-slate-800 border border-slate-700 text-white py-3 md:py-2 px-6 rounded-lg font-bold text-sm hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
                >
                    <ChevronLeft size={18} /> Back
                </button>
            ) : <div className="flex-1 md:flex-none" />}
            
            {onNext && (
                <button 
                    type="button"
                    onClick={() => {
                        triggerHaptic(10);
                        onNext();
                    }}
                    disabled={disableNext || isDownloading}
                    className="flex-[2] md:flex-none bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 md:py-2 px-8 rounded-lg font-bold text-sm hover:shadow-lg transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98]"
                >
                    {isDownloading ? <Loader2 className="animate-spin" size={18} /> : nextLabel} 
                    {!isDownloading && (typeof nextLabel === 'string' ? <ChevronRight size={18} /> : null)}
                </button>
            )}
        </div>
    </div>
);
