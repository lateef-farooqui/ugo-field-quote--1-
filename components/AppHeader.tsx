
import React, { useRef, useEffect } from 'react';
import { JobData, JobStatus, User } from '../types';
import { 
  User as UserIcon, Camera, Ruler, ClipboardList, Calculator, FileText, Wand2,
  HelpCircle, Moon, Sun, Save, Loader2, Wifi, WifiOff, RefreshCw, Lock
} from 'lucide-react';

interface AppHeaderProps {
    job: JobData;
    localName: string;
    localAddress: string;
    currentStep: number;
    setCurrentStep: (step: number) => void;
    handleSaveAndExit: () => void;
    handleSaveProject: () => void;
    isSaving: boolean;
    isSyncing: boolean;
    isOnline: boolean;
    pendingPhotosCount: number;
    handleSync: () => void;
    setShowGuide: (show: boolean) => void;
    toggleHighContrast: () => void;
    isHighContrast: boolean;
    commitLocalFields: () => void;
}

// Define Step Enum (Must match App.tsx)
enum Step {
  INFO = 1,
  FIELD_INSPECTION = 2,
  MEASUREMENTS = 3,
  ACCESSORIES = 4,
  BREAKDOWN = 5,
  PREVIEW = 6,
  VISUALIZER = 7
}

const steps = [
    { id: Step.INFO, label: 'Details', icon: UserIcon },
    { id: Step.FIELD_INSPECTION, label: 'Inspect', icon: Camera },
    { id: Step.MEASUREMENTS, label: 'Measure', icon: Ruler },
    { id: Step.ACCESSORIES, label: 'Items', icon: ClipboardList },
    { id: Step.BREAKDOWN, label: 'Scope', icon: Calculator },
    { id: Step.PREVIEW, label: 'Quote', icon: FileText },
    { id: Step.VISUALIZER, label: 'Visualize', icon: Wand2 },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
    job, localName, localAddress, currentStep, setCurrentStep,
    handleSaveAndExit, handleSaveProject, isSaving, isSyncing, isOnline,
    pendingPhotosCount, handleSync, setShowGuide, toggleHighContrast, isHighContrast,
    commitLocalFields
}) => {
    const mobileNavRef = useRef<HTMLDivElement>(null);

    // Auto-scroll Mobile Nav to active step
    useEffect(() => {
        if (mobileNavRef.current) {
            const activeNode = mobileNavRef.current.querySelector(`[data-step="${currentStep}"]`);
            if (activeNode) {
                activeNode.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        }
    }, [currentStep]);

    return (
        <div className="bg-slate-950 border-b border-slate-800 sticky top-0 z-30 shadow-sm no-print">
            <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                    <button onClick={handleSaveAndExit} className="flex items-center gap-1 hover:opacity-80 transition-opacity mr-2 flex-shrink-0" title="Return to Dashboard">
                        <div className="bg-yellow-400 text-slate-900 px-2 py-0.5 rounded border-2 border-slate-900 transform -rotate-2 shadow-[2px_2px_0px_0px_rgba(30,41,59,1)]">
                            <span className="font-black text-lg tracking-tighter leading-none">UGO</span>
                        </div>
                    </button>
                    <div className="min-w-0 flex flex-col justify-center">
                        <h2 className="font-bold text-white leading-tight truncate text-sm md:text-base">{localName || 'New Project'}</h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide truncate block">
                        <span className={`block truncate ${localAddress && localAddress.length > 40 ? 'max-w-[200px] md:max-w-md' : ''}`}>
                            {localAddress || 'No Address'}
                        </span>
                        </p>
                    </div>
                </div>

                <div className="hidden md:flex items-center gap-1 bg-slate-800 p-1 rounded-lg flex-shrink-0">
                    {steps.map((step) => (
                        <button
                            key={step.id}
                            onClick={() => {
                                commitLocalFields();
                                if (!localName || !localAddress) { alert("Please complete Project Details first."); return; }
                                setCurrentStep(step.id);
                            }}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${currentStep === step.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        >
                            <step.icon size={14} /> {step.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                    <button onClick={() => setShowGuide(true)} className="p-2 text-slate-400 hover:bg-slate-800 hover:text-white rounded-lg transition-colors" title="Help Guide">
                        <HelpCircle size={20} />
                    </button>
                    <button onClick={toggleHighContrast} className={`p-2 rounded-lg transition-colors flex items-center gap-2 ${isHighContrast ? 'bg-white text-slate-900' : 'text-slate-400 hover:bg-slate-800 hover:text-yellow-400'}`} title="High Contrast">
                        {isHighContrast ? <Moon size={20} /> : <Sun size={20} />}
                    </button>
                    <button onClick={handleSaveProject} disabled={isSaving || job.status === JobStatus.WON || job.status === JobStatus.SIGNED} className="p-2 text-slate-400 hover:bg-slate-800 hover:text-white rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" title="Save">
                        {isSaving ? <Loader2 className="animate-spin" size={20}/> : <Save size={20} />}
                    </button>
                </div>
            </div>
            
            {(pendingPhotosCount > 0 || !isOnline) && (
                <div className="bg-blue-900/30 border-b border-blue-900 py-1 px-4">
                    <div className="max-w-6xl mx-auto flex justify-between items-center text-xs">
                        <div className="flex items-center gap-2">
                            <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${isOnline ? 'bg-green-900/30 text-green-400 border-green-800' : 'bg-red-900/30 text-red-400 border-red-800'}`}>
                                {isOnline ? <Wifi size={10}/> : <WifiOff size={10}/>}
                                <span>{isOnline ? 'System Online' : 'Offline Mode'}</span>
                            </div>
                        </div>
                        {pendingPhotosCount > 0 && (
                            <button onClick={handleSync} disabled={isSyncing || !isOnline} className="flex items-center gap-2 text-blue-400 hover:text-blue-300 font-bold">
                                {isSyncing ? <Loader2 className="animate-spin" size={12}/> : <RefreshCw size={12} />}
                                <span>{isSyncing ? 'Syncing to Cloud...' : `${pendingPhotosCount} Pending Uploads`}</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Mobile Step Nav - Intelligent Scrollable Bar */}
            <div 
                ref={mobileNavRef}
                className="md:hidden overflow-x-auto flex items-center gap-2 px-4 py-3 bg-slate-950 border-t border-slate-800 no-scrollbar select-none"
            >
                {steps.map((step) => {
                    const isActive = currentStep === step.id;
                    return (
                        <button
                            key={step.id}
                            data-step={step.id}
                            onClick={() => {
                                commitLocalFields();
                                if ((!localName || !localAddress) && step.id !== Step.INFO) {
                                    alert("Please complete Customer Name and Address first.");
                                    return;
                                }
                                setCurrentStep(step.id);
                            }}
                            className={`
                                flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all flex-shrink-0
                                ${isActive 
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20 scale-105' 
                                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                                }
                            `}
                        >
                            <step.icon size={14} />
                            <span>{step.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
