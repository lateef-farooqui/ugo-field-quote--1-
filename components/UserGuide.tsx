
import React, { useState, useEffect } from 'react';
import { ChevronRight, X, CheckCircle2, User, Camera, Ruler, ClipboardList, FileText } from 'lucide-react';

interface UserGuideProps {
  isOpen: boolean;
  onClose: () => void;
  onStepChange: (step: number) => void;
  userId: string;
}

// Simplified steps mapping to actual App.tsx enum values
// INFO=1, FIELD=2, MEASURE=3, ACC=4, BREAK=5, PREVIEW=6, VIZ=7
const TOUR_STEPS = [
  {
    targetStep: 1,
    title: "Project Setup",
    content: "Start here. Enter customer details to initialize the project.",
    Icon: User
  },
  {
    targetStep: 2,
    title: "Smart Inspection",
    content: "Take photos. Use AI to analyze elevations and count windows/doors automatically.",
    Icon: Camera
  },
  {
    targetStep: 3,
    title: "Measurements",
    content: "Input roof dimensions manually or upload an EagleView/Roofr PDF to auto-fill.",
    Icon: Ruler
  },
  {
    targetStep: 4,
    title: "Materials & Upgrades",
    content: "Review auto-calculated materials. Add custom line items or upgrades.",
    Icon: ClipboardList
  },
  {
    targetStep: 6, // Skip Scope Audit (5) for brevity
    title: "Quote & Sign",
    content: "Present Good/Better/Best options and capture a signature on the spot.",
    Icon: FileText
  }
];

export const UserGuide: React.FC<UserGuideProps> = ({ isOpen, onClose, onStepChange, userId }) => {
  const [currentTourIndex, setCurrentTourIndex] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Sync the app's view with the tour step
  useEffect(() => {
    if (isOpen) {
      onStepChange(TOUR_STEPS[currentTourIndex].targetStep);
    }
  }, [currentTourIndex, isOpen, onStepChange]);

  const handleNext = () => {
    if (currentTourIndex < TOUR_STEPS.length - 1) {
      setCurrentTourIndex(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = () => {
    // Logic fix: Ensure preference is saved whenever the guide is closed/completed
    // if the user has selected the option.
    if (dontShowAgain && userId) {
      localStorage.setItem(`ugo_guide_seen_${userId}`, 'true');
    }
    onClose();
    // Reset to start for next time
    setTimeout(() => setCurrentTourIndex(0), 500);
  };

  if (!isOpen) return null;

  const currentStep = TOUR_STEPS[currentTourIndex];
  const isLastStep = currentTourIndex === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-center items-center p-4 bg-black/40 backdrop-blur-sm transition-all">
      {/* Guide Card */}
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200">
        
        {/* Header */}
        <div className="bg-slate-900 p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
                 <div className="bg-yellow-400 text-slate-900 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter">UGO</div>
                <span className="text-white font-bold text-sm">Quick Start</span>
            </div>
            <button 
                onClick={handleComplete}
                className="text-white/50 hover:text-white transition-colors"
            >
                <X size={20} />
            </button>
        </div>

        {/* Content */}
        <div className="p-6 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600 shadow-sm border border-blue-100">
                <currentStep.Icon size={32} />
            </div>

            <h3 className="text-xl font-bold text-slate-900 mb-2">{currentStep.title}</h3>
            
            <p className="text-slate-600 text-sm leading-relaxed mb-6 h-12">
                {currentStep.content}
            </p>

            {/* Dots */}
            <div className="flex justify-center gap-1.5 mb-6">
                {TOUR_STEPS.map((_, idx) => (
                    <div 
                        key={idx} 
                        className={`w-2 h-2 rounded-full transition-colors ${idx === currentTourIndex ? 'bg-blue-600' : 'bg-slate-200'}`} 
                    />
                ))}
            </div>

            {/* Controls */}
            <button 
                onClick={handleNext}
                className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg bg-slate-900 text-white hover:bg-slate-800 transition-all"
            >
                {isLastStep ? 'Get Started' : 'Next'}
                {isLastStep ? <CheckCircle2 size={16} /> : <ChevronRight size={16} />}
            </button>

            {/* Don't Show Again */}
            <div className="mt-4 pt-4 border-t border-slate-100">
                <label className="flex items-center justify-center gap-2 cursor-pointer group select-none">
                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${dontShowAgain ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'}`}>
                        {dontShowAgain && <CheckCircle2 size={12} />}
                    </div>
                    <input 
                        type="checkbox" 
                        className="hidden" 
                        checked={dontShowAgain} 
                        onChange={(e) => setDontShowAgain(e.target.checked)} 
                    />
                    <span className="text-xs font-medium text-slate-500 group-hover:text-slate-700">Don't show this again</span>
                </label>
            </div>
        </div>
      </div>
    </div>
  );
};
