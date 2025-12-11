// ============================================================================
// COMPLETE INSPECTION COMPONENTS FILE
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import { 
    JobData, PhotoEntry, PhotoCategory, InspectionStage, MaterialType, 
    ActionType, ValleyType, UnderlaymentType, SidingType, DeckMaterial,
    WindowStyle, WindowFrameType, WindowGlassType, WindowInstallType, ElevationData,
    JobScope
} from '../types';
import { triggerHaptic } from '../utils/ui';
import { OfflineStorage } from '../services/offlineStorage';
import { analyzeElevationPhoto } from '../services/geminiService';
import { SmartImage } from './SmartImage';
import { ActionSelector } from './ActionSelector';
import { MASTER_WINDOWS } from '../products';
import { 
    Camera, ChevronRight, ChevronLeft, MapPin, 
    Home, Layers, Grid3X3, PaintBucket, LayoutGrid, 
    Trash2, Plus, AlertTriangle, CheckCircle2, RotateCw, Wand2, Loader2, ArrowDown,
    MessageSquare, Tag, Ruler, Smartphone, Scan, Eye, X, User, Calendar, Phone, Mail,
    Square, TrendingUp, ArrowUpDown, Minus, Calculator, Package, FileText, Send, ArrowRight,
    Building2, Download, AlertCircle, CheckSquare
} from 'lucide-react';

// ============================================================================
// STICKY FOOTER COMPONENT (Local)
// ============================================================================

interface StickyFooterProps {
    onBack: () => void;
    onNext: () => void;
    hideNext?: boolean;
    hideBack?: boolean;
    nextLabel?: string;
    backLabel?: string;
}

export const StickyFooter: React.FC<StickyFooterProps> = ({ 
    onBack, 
    onNext, 
    hideNext = false,
    hideBack = false,
    nextLabel = 'Next',
    backLabel = 'Back'
}) => {
    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-slate-950 via-slate-950 to-slate-950/95 backdrop-blur-xl border-t border-slate-800/50 shadow-2xl">
            <div className="max-w-3xl mx-auto px-4 py-4 flex gap-3">
                {!hideBack && (
                    <button
                        onClick={onBack}
                        className="flex-1 py-4 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-300 font-bold hover:bg-slate-800 hover:border-slate-700 transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg"
                    >
                        <ChevronLeft size={20} />
                        {backLabel}
                    </button>
                )}
                {!hideNext && (
                    <button
                        onClick={onNext}
                        className="flex-[2] py-4 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-bold shadow-2xl shadow-blue-900/30 hover:shadow-blue-900/50 active:scale-95 transition-all flex items-center justify-center gap-2"
                    >
                        {nextLabel}
                        <ChevronRight size={20} />
                    </button>
                )}
            </div>
        </div>
    );
};

// ============================================================================
// FIELD INSPECTION COMPONENT
// ============================================================================

// Helper: Compress Image
const compressImage = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
        if (!file.type.startsWith('image/')) { resolve(file); return; }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                const MAX_WIDTH = 1600;
                const MAX_HEIGHT = 1600;
                let width = img.width;
                let height = img.height;
                if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } } 
                else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } }
                canvas.width = width;
                canvas.height = height;
                if (ctx) {
                    ctx.drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => { resolve(blob || file); }, 'image/jpeg', 0.8);
                } else { resolve(file); }
            };
            img.onerror = () => resolve(file);
        };
        reader.onerror = () => resolve(file);
    });
};

// Helper: Get Geolocation
const getGeolocation = (): Promise<{lat: number, lon: number} | null> => {
    return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        const timeout = setTimeout(() => resolve(null), 3000);
        navigator.geolocation.getCurrentPosition(
            (pos) => { clearTimeout(timeout); resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }); },
            () => { clearTimeout(timeout); resolve(null); },
            { enableHighAccuracy: true, timeout: 3000, maximumAge: 10000 }
        );
    });
};

const STAGES: { id: InspectionStage; label: string; icon: any }[] = [
    { id: 'FRONT', label: 'Front', icon: Home },
    { id: 'RIGHT', label: 'Right', icon: ChevronRight },
    { id: 'REAR', label: 'Rear', icon: LayoutGrid },
    { id: 'LEFT', label: 'Left', icon: ChevronLeft },
    { id: 'LADDER', label: 'Ladder', icon: RotateCw },
    { id: 'ROOF', label: 'Roof', icon: Layers }
];

const DEFAULT_ELEVATION: ElevationData = {
    sidingMaterial: 'Vinyl',
    paintSqFt: 0,
    windows: { small: 0, standard: 0, large: 0 },
    shutters: 0,
    doors: { entry: 0, patio: 0, garage: 0 },
    downspouts: 0
};

// Digital Pitch Gauge Component
const DigitalPitchGauge: React.FC<{ onClose: () => void; onCapture: (blob: Blob, pitchValue: number) => void }> = ({ onClose, onCapture }) => {
    const [pitch, setPitch] = useState(0);
    const [angle, setAngle] = useState(0);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [permissionGranted, setPermissionGranted] = useState(false);

    useEffect(() => {
        const handleOrientation = (event: DeviceOrientationEvent) => {
            const beta = Math.abs(event.beta || 0); 
            const safeAngle = Math.min(Math.max(beta, 0), 85);
            setAngle(safeAngle);
            const rawPitch = Math.tan(safeAngle * (Math.PI / 180)) * 12;
            setPitch(Math.ceil(rawPitch));
        };

        const requestAccess = async () => {
            if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
                try {
                    const permission = await (DeviceOrientationEvent as any).requestPermission();
                    if (permission === 'granted') {
                        setPermissionGranted(true);
                        window.addEventListener('deviceorientation', handleOrientation);
                    } else {
                        alert("Permission to access device orientation was denied.");
                    }
                } catch (e) { console.error(e); }
            } else {
                setPermissionGranted(true);
                window.addEventListener('deviceorientation', handleOrientation);
            }
        };
        requestAccess();
        return () => window.removeEventListener('deviceorientation', handleOrientation);
    }, []);

    const handleTakeScreenshot = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = 1200;
        canvas.height = 1200;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.beginPath();
        ctx.arc(600, 600, 500, 0, 2 * Math.PI);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 20;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 400px monospace';
        ctx.fillText(`${pitch}/12`, 600, 600);
        
        ctx.font = '100px monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`${angle.toFixed(1)}°`, 600, 750);

        ctx.font = '60px monospace';
        ctx.fillText(new Date().toLocaleString(), 600, 1100);

        canvas.toBlob((blob) => {
            if (blob) onCapture(blob, pitch);
        }, 'image/jpeg', 0.8);
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col items-center justify-center p-4 text-white font-mono">
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-slate-950 via-slate-950/95 to-transparent">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">Pitch Sensor Active</span>
                </div>
                <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-slate-900 hover:bg-slate-800 rounded-full border border-slate-800 transition-colors">
                    <X size={16} className="text-slate-400" />
                </button>
            </div>
            
            <div className="relative w-80 h-80 rounded-full border-4 border-slate-800 flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950 shadow-2xl shadow-blue-900/10 mb-8">
                <div className="text-center z-10">
                    <div className="text-9xl font-black tracking-tighter bg-gradient-to-br from-white to-blue-100 bg-clip-text text-transparent">{pitch}</div>
                    <div className="text-3xl font-bold text-slate-500 -mt-2">/ 12</div>
                </div>
                <div className="absolute inset-0 border-2 border-blue-500/20 rounded-full border-dashed animate-[spin_10s_linear_infinite]"></div>
                <div 
                    className="absolute w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent transition-transform duration-100 blur-sm" 
                    style={{ transform: `rotate(${angle}deg)` }}
                />
            </div>

            <div className="text-center mb-8 space-y-3">
                <p className="text-slate-400 text-sm">Place device flat on surface</p>
                <div className="inline-flex items-center gap-3 bg-slate-900 px-6 py-3 rounded-xl border border-slate-800">
                    <div className="text-blue-400 text-lg font-black">{angle.toFixed(1)}°</div>
                    <div className="text-slate-600">|</div>
                    <div className="text-xs font-bold text-slate-500 uppercase">Angle</div>
                </div>
            </div>

            <div className="flex gap-3 w-full max-w-sm">
                <button 
                    onClick={onClose} 
                    className="flex-1 py-4 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-400 font-bold hover:bg-slate-800 hover:border-slate-700 transition-all active:scale-95"
                >
                    Cancel
                </button>
                <button 
                    onClick={handleTakeScreenshot}
                    className="flex-[2] py-4 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-bold shadow-xl shadow-blue-900/30 hover:shadow-blue-900/50 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                    <Camera size={20} /> Capture Reading
                </button>
            </div>
            <canvas ref={canvasRef} className="hidden" />
        </div>
    );
};

interface FieldInspectionProps {
    job: JobData;
    setJob: React.Dispatch<React.SetStateAction<JobData | null>>;
    onBack: () => void;
    onNext: () => void;
}

export const FieldInspection: React.FC<FieldInspectionProps> = ({ job, setJob, onBack, onNext }) => {
    const [activeStage, setActiveStage] = useState<InspectionStage>('FRONT');
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showPitchGauge, setShowPitchGauge] = useState(false);
    
    const [slopeCount, setSlopeCount] = useState(1);
    const [activeSlopeForGauge, setActiveSlopeForGauge] = useState<number | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const targetLabelRef = useRef<string>('');

    useEffect(() => {
        if (job.photos) {
            let max = 1;
            job.photos.forEach(p => {
                const match = p.label.match(/^S(\d+)\s/);
                if (match) {
                    const num = parseInt(match[1]);
                    if (num > max) max = num;
                }
            });
            if (max > slopeCount) setSlopeCount(max);
        }
    }, [job.id]);

    useEffect(() => {
        if (!job.elevationDetails) return;
        const stages: InspectionStage[] = ['FRONT', 'RIGHT', 'LEFT', 'REAR'];
        let totals = { 
            winSmall: 0, winStd: 0, winLarge: 0, shutters: 0, entry: 0, patio: 0, downspouts: 0, paintSqFt: 0,
            eaveTotal: 0, rakeTotal: 0 
        };

        stages.forEach(stage => {
            const data = job.elevationDetails[stage];
            if (data) {
                totals.winSmall += data.windows.small || 0;
                totals.winStd += data.windows.standard || 0;
                totals.winLarge += data.windows.large || 0;
                totals.shutters += data.shutters || 0;
                totals.entry += data.doors.entry || 0;
                totals.patio += data.doors.patio || 0;
                totals.downspouts += data.downspouts || 0;
                totals.paintSqFt += data.paintSqFt || 0;
                totals.eaveTotal += data.eaveLF || 0;
                totals.rakeTotal += data.rakeLF || 0;
            }
        });

        const newAcc = { ...job.accessories };
        const newSidingMeas = { ...job.sidingMeasurements };
        let needsUpdate = false;

        if (newAcc.windowSmall !== totals.winSmall) { newAcc.windowSmall = totals.winSmall; needsUpdate = true; }
        if (newAcc.windowStandard !== totals.winStd) { newAcc.windowStandard = totals.winStd; needsUpdate = true; }
        if (newAcc.windowLarge !== totals.winLarge) { newAcc.windowLarge = totals.winLarge; needsUpdate = true; }
        if (newAcc.shutters !== totals.shutters) { newAcc.shutters = totals.shutters; needsUpdate = true; }
        if (newAcc.entryDoorSingle !== totals.entry) { newAcc.entryDoorSingle = totals.entry; needsUpdate = true; }
        if (newAcc.slidingGlassDoor !== totals.patio) { newAcc.slidingGlassDoor = totals.patio; needsUpdate = true; }
        
        // --- UPDATED LOGIC START ---
        // Downspouts & Gutters logic
        if (job.scope.gutters) {
            const estDownspoutLF = totals.downspouts * 15;
            if (newAcc.downspoutsReplace !== estDownspoutLF) { 
                newAcc.downspoutsReplace = estDownspoutLF; 
                needsUpdate = true; 
            }
            
            if (totals.eaveTotal > 0) {
                if (newAcc.guttersReplace !== totals.eaveTotal) {
                    newAcc.guttersReplace = totals.eaveTotal;
                    needsUpdate = true;
                }
                if (newAcc.gutterGuardsReplace !== totals.eaveTotal) {
                    newAcc.gutterGuardsReplace = totals.eaveTotal;
                    needsUpdate = true;
                }
            }
        }

        // Paint/Siding Area
        // Use total paint sqft for net wall area if either paint or siding is in scope
        if ((job.scope.paint || job.scope.siding) && newSidingMeas.netWallArea !== totals.paintSqFt && totals.paintSqFt > 0) { 
            newSidingMeas.netWallArea = totals.paintSqFt; 
            needsUpdate = true; 
        }
        // --- UPDATED LOGIC END ---

        // Linear measurements aggregation
        const newMeasurements = { ...job.measurements };
        let measureUpdate = false;
        
        if (totals.eaveTotal > 0 && Math.abs(newMeasurements.eaveLength - totals.eaveTotal) > 0.1) {
            newMeasurements.eaveLength = totals.eaveTotal;
            measureUpdate = true;
        }
        
        if (totals.rakeTotal > 0 && Math.abs(newMeasurements.rakeLength - totals.rakeTotal) > 0.1) {
            newMeasurements.rakeLength = totals.rakeTotal;
            measureUpdate = true;
        }

        if (needsUpdate || measureUpdate) {
            setJob(prev => prev ? ({
                ...prev, 
                accessories: newAcc, 
                sidingMeasurements: newSidingMeas,
                measurements: measureUpdate ? newMeasurements : prev.measurements
            }) : null);
        }
    }, [job.elevationDetails, job.scope.paint, job.scope.siding, job.scope.gutters, job.measurements.eaveLength, job.measurements.rakeLength]);

    const activeStageIndex = STAGES.findIndex(s => s.id === activeStage);
    const isFirstStage = activeStageIndex === 0;
    const isLastStage = activeStageIndex === STAGES.length - 1;

    const handleStageNext = () => {
        if (!isLastStage) {
            triggerHaptic(5);
            setActiveStage(STAGES[activeStageIndex + 1].id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            onNext();
        }
    };

    const handleStageBack = () => {
        if (!isFirstStage) {
            triggerHaptic(5);
            setActiveStage(STAGES[activeStageIndex - 1].id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            onBack();
        }
    };

    const handleCapture = (label: string) => {
        triggerHaptic(5);
        targetLabelRef.current = label;
        if (fileInputRef.current) fileInputRef.current.click();
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsProcessingPhoto(true);
        triggerHaptic(10);
        try {
            const compressedBlob = await compressImage(file);
            const location = await getGeolocation();
            const photoId = Date.now().toString();
            await OfflineStorage.savePhoto(photoId, compressedBlob);
            let category = PhotoCategory.ELEVATIONS;
            if (activeStage === 'LADDER') category = PhotoCategory.LADDER;
            if (activeStage === 'ROOF') category = PhotoCategory.ROOF;
            const newPhoto: PhotoEntry = {
                id: photoId, label: targetLabelRef.current, category: category,
                url: `offline:${photoId}`, timestamp: Date.now(), location: location || undefined
            };
            setJob(prev => prev ? ({ ...prev, photos: [...prev.photos, newPhoto] }) : null);
        } catch (err) { alert("Failed to save photo."); } 
        finally { setIsProcessingPhoto(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
    };

    const handlePitchCapture = async (blob: Blob, pitchValue: number) => {
        setIsProcessingPhoto(true); setShowPitchGauge(false); triggerHaptic(15);
        try {
            const photoId = Date.now().toString();
            await OfflineStorage.savePhoto(photoId, blob);
            const location = await getGeolocation();
            const label = activeSlopeForGauge ? `S${activeSlopeForGauge} Pitch` : 'Pitch Gauge (Digital)';
            const category = activeSlopeForGauge ? PhotoCategory.ROOF : PhotoCategory.LADDER;
            const newPhoto: PhotoEntry = {
                id: photoId, label: label, category: category, url: `offline:${photoId}`,
                timestamp: Date.now(), location: location || undefined, notes: `Auto-calculated: ${pitchValue}/12 Pitch`
            };
            setJob(prev => prev ? ({ ...prev, photos: [...prev.photos, newPhoto], measurements: { ...prev.measurements, pitch: pitchValue } }) : null);
        } catch (e) { alert("Failed to save pitch reading."); } 
        finally { setIsProcessingPhoto(false); setActiveSlopeForGauge(null); }
    };

    const updatePhoto = (id: string, updates: Partial<PhotoEntry>) => {
        setJob(prev => prev ? ({ ...prev, photos: prev.photos.map(p => p.id === id ? { ...p, ...updates } : p) }) : null);
    };

    const deletePhoto = async (photo: PhotoEntry) => {
        setJob(prev => prev ? ({ ...prev, photos: prev.photos.filter(p => p.id !== photo.id) }) : null);
        if (photo.url?.startsWith('offline:')) {
             try { await OfflineStorage.removePhoto(photo.url.replace('offline:', '')); } catch(e) {}
        }
    };

    const handleAutoAnalyze = async (photo: PhotoEntry) => {
        setIsAnalyzing(true); triggerHaptic(10);
        try {
            const analysis = await analyzeElevationPhoto(photo);
            if (analysis && job.elevationDetails) {
                const current = job.elevationDetails[activeStage] || DEFAULT_ELEVATION;
                const updated: ElevationData = {
                    ...current,
                    sidingMaterial: analysis.sidingMaterial || current.sidingMaterial || 'Vinyl',
                    paintSqFt: analysis.paintSqFt !== undefined ? analysis.paintSqFt : current.paintSqFt, 
                    eaveLF: analysis.eaveLF !== undefined ? analysis.eaveLF : current.eaveLF, 
                    rakeLF: analysis.rakeLF !== undefined ? analysis.rakeLF : current.rakeLF,
                    windows: analysis.windows || current.windows,
                    shutters: analysis.shutters !== undefined ? analysis.shutters : current.shutters,
                    doors: analysis.doors || current.doors,
                    downspouts: analysis.downspouts !== undefined ? analysis.downspouts : current.downspouts
                };
                setJob(prev => prev ? ({ ...prev, elevationDetails: { ...prev.elevationDetails, [activeStage]: updated } }) : null);
            } else { alert("Could not analyze image."); }
        } catch (e: any) { alert(`Analysis failed: ${e.message}`); } 
        finally { setIsAnalyzing(false); }
    };

    const updateElevationData = (field: keyof ElevationData | string, value: any) => {
        if (!job.elevationDetails) return;
        const current = job.elevationDetails[activeStage];
        const updated = { ...current };
        if (field.includes('.')) {
            const [parent, child] = field.split('.');
            // @ts-ignore
            updated[parent] = { ...updated[parent], [child]: value };
        } else {
            // @ts-ignore
            updated[field] = value;
        }
        setJob(prev => prev ? ({ ...prev, elevationDetails: { ...prev.elevationDetails, [activeStage]: updated } }) : null);
    };

    const currentPhotos = job.photos.filter(p => {
        if (activeStage === 'ROOF') return p.category === PhotoCategory.ROOF;
        if (activeStage === 'LADDER') return p.category === PhotoCategory.LADDER;
        const stageName = STAGES.find(s => s.id === activeStage)?.label || '';
        return p.label.includes(stageName);
    });
    const currentElevation = job.elevationDetails?.[activeStage];

    const renderPhotoGallery = (stageLabel: string, excludeLabels: string[] = []) => {
        const galleryPhotos = currentPhotos.filter(p => !excludeLabels.includes(p.label));
        return (
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 rounded-3xl overflow-hidden shadow-xl">
                <div className="bg-slate-950/80 backdrop-blur-md p-5 border-b border-slate-800/50 flex justify-between items-center">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-2">
                        <div className="p-1.5 bg-blue-500/10 rounded-lg">
                            <Camera size={14} className="text-blue-400" />
                        </div>
                        Gallery & Defects
                    </h4>
                    <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-full border border-slate-800">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                        <span className="text-[10px] text-slate-400 font-mono font-bold">{galleryPhotos.length} Shots</span>
                    </div>
                </div>

                <div className="p-5 space-y-4">
                    <div className="grid grid-cols-4 gap-3">
                        {['Damage', 'Detail', 'Inventory', 'Other'].map(type => (
                            <button
                                key={type}
                                onClick={() => handleCapture(`${stageLabel} ${type}`)}
                                className="aspect-square flex flex-col items-center justify-center bg-slate-950 border-2 border-slate-800 rounded-2xl hover:border-blue-500/50 hover:bg-slate-900/50 transition-all group active:scale-95 shadow-sm hover:shadow-blue-500/10"
                            >
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center mb-1.5 group-hover:from-blue-900/30 group-hover:to-blue-800/20 transition-all shadow-inner">
                                    <Plus size={18} className="text-slate-500 group-hover:text-blue-400 transition-colors" />
                                </div>
                                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide group-hover:text-slate-300 transition-colors">{type}</span>
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3">
                        {galleryPhotos.map(photo => {
                            const match = photo.label.match(new RegExp(`${stageLabel} (.*)`));
                            const currentSuffix = match ? match[1] : 'Detail';
                            return (
                                <div key={photo.id} className="flex gap-3 bg-slate-950/60 backdrop-blur-sm p-3 rounded-2xl border border-slate-800/50 shadow-lg hover:border-slate-700/50 transition-all animate-in fade-in slide-in-from-bottom-2">
                                    <div className="w-24 h-24 flex-shrink-0 bg-slate-900 rounded-xl overflow-hidden relative border border-slate-800 shadow-md">
                                        <SmartImage src={photo.url} className="w-full h-full object-cover" />
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                                        <div className="flex justify-between items-center gap-2 mb-2">
                                            <div className="relative flex items-center gap-2 bg-slate-900 px-3 py-2 rounded-xl border border-slate-800 flex-1">
                                                <Tag size={12} className="text-blue-400 flex-shrink-0" />
                                                <select
                                                    value={['Damage', 'Detail', 'Inventory', 'Other'].includes(currentSuffix) ? currentSuffix : 'Other'} 
                                                    onChange={(e) => updatePhoto(photo.id, { label: `${stageLabel} ${e.target.value}` })}
                                                    className="bg-transparent text-white text-xs font-bold outline-none appearance-none flex-1 pr-4"
                                                >
                                                    {['Damage', 'Detail', 'Inventory', 'Other'].map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                                </select>
                                                <ChevronRight size={12} className="text-slate-600 rotate-90 absolute right-2" />
                                            </div>
                                            <button 
                                                onClick={() => deletePhoto(photo)} 
                                                className="w-9 h-9 flex items-center justify-center bg-slate-900 hover:bg-red-500/10 text-slate-500 hover:text-red-400 rounded-xl transition-all border border-slate-800 hover:border-red-500/30 shadow-sm active:scale-95"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="relative">
                                            <MessageSquare size={12} className="absolute left-3 top-3 text-slate-500 pointer-events-none" />
                                            <input 
                                                type="text"
                                                value={photo.notes || ''}
                                                onChange={(e) => updatePhoto(photo.id, { notes: e.target.value })}
                                                placeholder="Add notes..."
                                                className="w-full bg-slate-900/80 text-white text-xs border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none placeholder-slate-600 transition-all focus:bg-slate-900 shadow-sm"
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        {galleryPhotos.length === 0 && (
                            <div className="text-center py-8 text-slate-600 text-sm border-2 border-dashed border-slate-800 rounded-2xl bg-slate-950/30">
                                <Camera size={24} className="mx-auto mb-2 opacity-30" />
                                <p className="font-medium">No details captured yet</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const renderStageContent = () => {
        switch (activeStage) {
            case 'FRONT': case 'RIGHT': case 'LEFT': case 'REAR':
                const stageLabel = STAGES.find(s => s.id === activeStage)?.label || activeStage;
                const mainPhotoLabel = `${stageLabel} Elevation`;
                const mainPhoto = currentPhotos.find(p => p.label === mainPhotoLabel);

                return (
                    <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4">
                        {/* Main Hero Card */}
                        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 rounded-3xl overflow-hidden shadow-2xl border border-slate-800/50 relative group">
                            <div 
                                onClick={() => handleCapture(mainPhotoLabel)}
                                className="aspect-video relative bg-slate-950 flex flex-col items-center justify-center cursor-pointer overflow-hidden"
                            >
                                {mainPhoto ? (
                                    <>
                                        <SmartImage src={mainPhoto.url} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
                                        <div className="absolute bottom-5 left-5">
                                            <span className="bg-gradient-to-r from-blue-600 to-blue-500 text-white text-xs font-bold px-4 py-2 rounded-full shadow-xl uppercase tracking-wider">Overview</span>
                                        </div>
                                        <div className="absolute top-5 right-5 bg-black/40 backdrop-blur-lg p-3 rounded-full border border-white/10 opacity-0 group-hover:opacity-100 transition-all shadow-xl">
                                            <RotateCw size={18} className="text-white" />
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center space-y-4 p-8">
                                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 flex items-center justify-center mx-auto border-2 border-slate-800 shadow-2xl group-hover:scale-110 group-hover:border-blue-500/50 transition-all">
                                            <Camera className="text-slate-600 group-hover:text-blue-400 transition-colors" size={36} />
                                        </div>
                                        <div>
                                            <h3 className="text-white font-bold text-xl mb-1">{stageLabel} Elevation</h3>
                                            <p className="text-slate-500 text-sm uppercase tracking-wider font-medium">Tap to Capture</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                            
                            {/* AI Analysis Bar */}
                            {mainPhoto && (
                                <div className="p-4 bg-slate-950/80 backdrop-blur-md border-t border-slate-800/50">
                                    <button 
                                        onClick={() => handleAutoAnalyze(mainPhoto)}
                                        disabled={isAnalyzing}
                                        className="w-full bg-gradient-to-r from-blue-600/10 to-purple-600/10 hover:from-blue-600/20 hover:to-purple-600/20 text-blue-400 border-2 border-blue-600/30 py-4 rounded-2xl text-sm font-bold uppercase flex items-center justify-center gap-3 transition-all active:scale-[0.98] shadow-lg hover:shadow-blue-500/10 disabled:opacity-50"
                                    >
                                        {isAnalyzing ? <Loader2 size={18} className="animate-spin"/> : <Wand2 size={18} />}
                                        {isAnalyzing ? 'Analyzing with AI...' : 'AI Scan Inventory'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Gallery */}
                        {renderPhotoGallery(stageLabel)}

                        {/* Inventory Grid */}
                        {currentElevation && (
                            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 rounded-3xl overflow-hidden shadow-xl">
                                <div className="bg-slate-950/80 backdrop-blur-md p-5 border-b border-slate-800/50">
                                    <h4 className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-2">
                                        <div className="p-1.5 bg-purple-500/10 rounded-lg">
                                            <Scan size={14} className="text-purple-400" />
                                        </div>
                                        Feature Inventory
                                    </h4>
                                </div>
                                <div className="p-5 space-y-6">
                                    {/* Material Section */}
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                            <PaintBucket size={14} className="text-slate-500"/>
                                            Surface Material
                                        </label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <select 
                                                value={currentElevation.sidingMaterial} 
                                                onChange={(e) => updateElevationData('sidingMaterial', e.target.value)}
                                                className="bg-slate-950 text-white text-sm font-medium p-4 rounded-xl border-2 border-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none appearance-none shadow-sm hover:border-slate-700 transition-all"
                                            >
                                                {['Vinyl', 'Brick', 'Stucco', 'Wood', 'Fiber Cement', 'Aluminum', 'Other'].map(o => <option key={o} value={o}>{o}</option>)}
                                            </select>
                                            <div className="relative">
                                                <input 
                                                    type="number"
                                                    value={currentElevation.paintSqFt || ''}
                                                    onChange={(e) => updateElevationData('paintSqFt', parseFloat(e.target.value))}
                                                    className="w-full bg-slate-950 text-white text-sm font-medium p-4 rounded-xl border-2 border-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none pl-4 pr-14 shadow-sm hover:border-slate-700 transition-all"
                                                    placeholder="0"
                                                />
                                                <span className="absolute right-4 top-4 text-xs font-bold text-slate-500 pointer-events-none">SQFT</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Eave & Rake Linear Feet */}
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                            <Ruler size={14} className="text-slate-500"/>
                                            Eave & Rake Lengths
                                        </label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="bg-slate-950 rounded-xl border-2 border-slate-800 p-3 hover:border-slate-700 focus-within:border-blue-500 transition-all shadow-sm">
                                                <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 tracking-wide">Eave LF</div>
                                                <input 
                                                    type="number"
                                                    value={currentElevation.eaveLF || ''}
                                                    onChange={(e) => updateElevationData('eaveLF', parseFloat(e.target.value) || 0)}
                                                    className="w-full bg-transparent text-center text-white font-black text-2xl outline-none"
                                                    placeholder="0"
                                                />
                                            </div>
                                            <div className="bg-slate-950 rounded-xl border-2 border-slate-800 p-3 hover:border-slate-700 focus-within:border-blue-500 transition-all shadow-sm">
                                                <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 tracking-wide">Rake LF</div>
                                                <input 
                                                    type="number"
                                                    value={currentElevation.rakeLF || ''}
                                                    onChange={(e) => updateElevationData('rakeLF', parseFloat(e.target.value) || 0)}
                                                    className="w-full bg-transparent text-center text-white font-black text-2xl outline-none"
                                                    placeholder="0"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Windows Grid */}
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                            <Grid3X3 size={14} className="text-slate-500"/>
                                            Windows & Shutters
                                        </label>
                                        <div className="grid grid-cols-4 gap-3">
                                            {[
                                                { k: 'windows.small', l: 'Small' },
                                                { k: 'windows.standard', l: 'Standard' },
                                                { k: 'windows.large', l: 'Large' },
                                                { k: 'shutters', l: 'Shutters' }
                                            ].map(item => (
                                                <div key={item.k} className="bg-slate-950 rounded-xl border-2 border-slate-800 p-3 text-center group hover:border-slate-700 focus-within:border-blue-500 transition-all shadow-sm">
                                                    <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 tracking-wide">{item.l}</div>
                                                    <input 
                                                        type="number"
                                                        // @ts-ignore
                                                        value={item.k.includes('.') ? currentElevation.windows[item.k.split('.')[1]] : currentElevation[item.k]}
                                                        onChange={(e) => updateElevationData(item.k, parseFloat(e.target.value))}
                                                        className="w-full bg-transparent text-center text-white font-black text-2xl outline-none"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Doors Grid */}
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                            <LayoutGrid size={14} className="text-slate-500"/>
                                            Doors & Accessories
                                        </label>
                                        <div className="grid grid-cols-4 gap-3">
                                            {[
                                                { k: 'doors.entry', l: 'Entry' },
                                                { k: 'doors.patio', l: 'Patio' },
                                                { k: 'doors.garage', l: 'Garage' },
                                                { k: 'downspouts', l: 'Downspouts' }
                                            ].map(item => (
                                                <div key={item.k} className="bg-slate-950 rounded-xl border-2 border-slate-800 p-3 text-center group hover:border-slate-700 focus-within:border-blue-500 transition-all shadow-sm">
                                                    <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 tracking-wide">{item.l}</div>
                                                    <input 
                                                        type="number"
                                                        // @ts-ignore
                                                        value={item.k.includes('.') ? currentElevation.doors[item.k.split('.')[1]] : currentElevation[item.k]}
                                                        onChange={(e) => updateElevationData(item.k, parseFloat(e.target.value))}
                                                        className="w-full bg-transparent text-center text-white font-black text-2xl outline-none"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        
                        {activeStage === 'REAR' && job.scope.deck && (
                            <div className="bg-gradient-to-br from-yellow-900/10 to-yellow-950/20 border-2 border-yellow-800/30 rounded-2xl p-5 flex items-center justify-between shadow-lg">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
                                        <LayoutGrid size={24} className="text-yellow-500"/>
                                    </div>
                                    <div>
                                        <div className="text-sm font-bold text-white mb-1">Deck Material</div>
                                        <div className="text-xs text-slate-500">Required for rear elevation</div>
                                    </div>
                                </div>
                                <select 
                                    value={job.deckMaterial || DeckMaterial.NONE}
                                    onChange={(e) => setJob({ ...job, deckMaterial: e.target.value as DeckMaterial })}
                                    className="bg-slate-950 text-white text-sm font-medium p-3 rounded-xl border-2 border-slate-800 outline-none focus:border-yellow-500 hover:border-slate-700 transition-all shadow-sm"
                                >
                                    {Object.values(DeckMaterial).filter(x => x !== DeckMaterial.NONE).map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                        )}
                    </div>
                );

            case 'LADDER':
                const ladderPresets = ['Soffit', 'Gutter', 'Layers', 'Pitch'];
                return (
                    <div className="space-y-6 max-w-3xl mx-auto animate-in slide-in-from-right-8">
                        <div className="grid grid-cols-2 gap-4">
                            {ladderPresets.map(label => {
                                const hasPhoto = currentPhotos.some(p => p.label === label);
                                return (
                                    <div 
                                        key={label} 
                                        onClick={() => handleCapture(label)} 
                                        className={`aspect-[4/3] rounded-3xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all relative overflow-hidden group shadow-lg
                                            ${hasPhoto ? 'border-green-500/50 bg-gradient-to-br from-green-900/20 to-slate-900' : 'border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 hover:border-slate-600 hover:shadow-xl'}
                                        `}
                                    >
                                        {hasPhoto ? (
                                            <>
                                                <SmartImage src={currentPhotos.find(p => p.label === label)?.url} className="w-full h-full object-cover" />
                                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 to-transparent"></div>
                                            </>
                                        ) : (
                                            <>
                                                <Camera className="text-slate-600 mb-3 group-hover:scale-110 group-hover:text-slate-400 transition-all" size={28} />
                                                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide group-hover:text-slate-300 transition-colors">{label}</span>
                                            </>
                                        )}
                                        {hasPhoto && (
                                            <div className="absolute bottom-3 right-3 bg-green-500 text-white p-2 rounded-full shadow-2xl">
                                                <CheckCircle2 size={14}/>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <button 
                            onClick={() => { setActiveSlopeForGauge(null); setShowPitchGauge(true); }}
                            className="w-full py-5 bg-gradient-to-r from-blue-600 to-blue-500 rounded-2xl flex items-center justify-center gap-4 shadow-2xl shadow-blue-900/30 active:scale-[0.98] transition-all group hover:shadow-blue-900/50"
                        >
                            <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm group-hover:bg-white/30 transition-colors">
                                <Smartphone size={22} className="text-white" />
                            </div>
                            <div className="text-left">
                                <div className="text-base font-bold text-white">Digital Pitch Gauge</div>
                                <div className="text-xs text-blue-100 opacity-90">Use device orientation sensor</div>
                            </div>
                        </button>

                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 rounded-3xl p-6 shadow-xl">
                            <h3 className="text-xs font-bold text-white uppercase mb-5 flex items-center gap-2 border-b border-slate-800 pb-3">
                                <div className="p-1.5 bg-yellow-500/10 rounded-lg">
                                    <Ruler size={14} className="text-yellow-400"/>
                                </div>
                                Eave Components
                            </h3>
                            <div className="space-y-6">
                                <ActionSelector 
                                    label="Drip Edge" 
                                    value={job.removal.components.dripEdgeEave} 
                                    onChange={(v) => setJob({...job, removal: {...job.removal, components: {...job.removal.components, dripEdgeEave: v}}})} 
                                />
                                <div className="space-y-3">
                                    <label className="text-xs font-bold text-slate-400 uppercase">Gutter Action</label>
                                    <div className="flex bg-slate-950 p-1.5 rounded-xl border-2 border-slate-800 shadow-inner">
                                        {['None', 'Replace', 'Detach'].map((mode) => (
                                            <button
                                                key={mode}
                                                onClick={() => {
                                                    const newAcc = { ...job.accessories, guttersReplace: 0, guttersDetachReset: 0 };
                                                    if (mode === 'Replace') newAcc.guttersReplace = job.measurements.eaveLength || 150;
                                                    if (mode === 'Detach') newAcc.guttersDetachReset = job.measurements.eaveLength || 150;
                                                    setJob({ ...job, accessories: newAcc });
                                                }}
                                                className={`flex-1 py-3 rounded-lg text-xs font-bold transition-all ${
                                                    (mode === 'Replace' && job.accessories.guttersReplace > 0) || (mode === 'Detach' && job.accessories.guttersDetachReset > 0) || (mode === 'None' && job.accessories.guttersReplace === 0 && job.accessories.guttersDetachReset === 0)
                                                    ? 'bg-gradient-to-br from-slate-700 to-slate-800 text-white shadow-lg scale-105' : 'text-slate-500 hover:text-slate-300'
                                                }`}
                                            >
                                                {mode}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                        {renderPhotoGallery('Ladder')}
                    </div>
                );

            case 'ROOF':
                return (
                    <div className="space-y-6 max-w-3xl mx-auto animate-in slide-in-from-right-8">
                        <div className="space-y-4">
                            {Array.from({ length: slopeCount }).map((_, i) => {
                                const slopeNum = i + 1;
                                const prefix = `S${slopeNum}`;
                                const photos = job.photos.filter(p => p.label.startsWith(prefix + ' '));
                                return (
                                    <div key={slopeNum} className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 rounded-3xl p-5 shadow-xl">
                                        <div className="flex justify-between items-center mb-4">
                                            <h4 className="text-sm font-bold text-white flex items-center gap-3">
                                                <div className="p-2 bg-purple-500/10 rounded-xl">
                                                    <Layers size={18} className="text-purple-400"/>
                                                </div>
                                                Slope {slopeNum}
                                            </h4>
                                            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-full border border-slate-800">
                                                <div className="w-1.5 h-1.5 bg-purple-500 rounded-full"></div>
                                                <span className="text-xs font-bold text-slate-500">{photos.length} Photos</span>
                                            </div>
                                        </div>
                                        <div className="flex gap-3 overflow-x-auto pb-3 no-scrollbar mb-4">
                                            {photos.map(p => (
                                                <div key={p.id} className="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden relative border-2 border-slate-800 shadow-lg group">
                                                    <SmartImage src={p.url} className="w-full h-full object-cover" />
                                                    <button 
                                                        onClick={() => deletePhoto(p)} 
                                                        className="absolute top-1 right-1 bg-red-600/90 p-1 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                                                    >
                                                        <Trash2 size={10}/>
                                                    </button>
                                                </div>
                                            ))}
                                            <button 
                                                onClick={() => handleCapture(`${prefix} Overview`)} 
                                                className="w-20 h-20 flex-shrink-0 rounded-xl border-2 border-dashed border-slate-800 bg-slate-950 flex flex-col items-center justify-center gap-1 hover:border-slate-600 hover:bg-slate-900 transition-all shadow-sm"
                                            >
                                                <Camera size={18} className="text-slate-600"/>
                                                <span className="text-[9px] uppercase font-bold text-slate-600">Add</span>
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button 
                                                onClick={() => { setActiveSlopeForGauge(slopeNum); setShowPitchGauge(true); }} 
                                                className="bg-slate-950 border-2 border-slate-800 hover:border-blue-500/50 hover:bg-blue-500/5 text-slate-300 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
                                            >
                                                <Smartphone size={16}/> Measure Pitch
                                            </button>
                                            <button 
                                                onClick={() => handleCapture(`${prefix} Detail`)} 
                                                className="bg-slate-950 border-2 border-slate-800 hover:border-red-500/50 hover:bg-red-500/5 text-slate-300 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
                                            >
                                                <AlertTriangle size={16}/> Report Issue
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                            <button 
                                onClick={() => setSlopeCount(c => c + 1)} 
                                className="w-full py-4 rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/50 text-slate-400 font-bold hover:bg-slate-900 hover:text-white hover:border-slate-700 transition-all flex items-center justify-center gap-2 shadow-sm active:scale-95"
                            >
                                <Plus size={18} /> Add Slope Facet
                            </button>
                        </div>

                        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 rounded-3xl p-6 shadow-xl">
                            <h3 className="text-xs font-bold text-white uppercase mb-5 flex items-center gap-2 border-b border-slate-800 pb-3">
                                <div className="p-1.5 bg-blue-500/10 rounded-lg">
                                    <Eye size={14} className="text-blue-400"/>
                                </div>
                                System Overview
                            </h3>
                            <div className="grid grid-cols-2 gap-3 mb-6">
                                {['Shingle Detail', 'Test Square', 'Ventilation', 'Flashings'].map(label => (
                                    <button 
                                        key={label}
                                        onClick={() => handleCapture(label)}
                                        className={`p-4 rounded-2xl border-2 text-left transition-all shadow-sm active:scale-95 ${
                                            currentPhotos.some(p => p.label === label) 
                                            ? 'bg-green-900/10 border-green-500/30 hover:border-green-500/50' 
                                            : 'bg-slate-950 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                                        }`}
                                    >
                                        <div className="text-xs font-bold text-slate-500 uppercase mb-2 tracking-wide">{label}</div>
                                        <div className={`text-sm font-bold flex items-center gap-2 ${currentPhotos.some(p => p.label === label) ? 'text-green-400' : 'text-slate-300'}`}>
                                            {currentPhotos.some(p => p.label === label) ? <CheckCircle2 size={16}/> : <Camera size={16}/>}
                                            {currentPhotos.some(p => p.label === label) ? 'Captured' : 'Tap to Add'}
                                        </div>
                                    </button>
                                ))}
                            </div>
                            
                            <div className="bg-slate-950/70 p-5 rounded-2xl border border-slate-800">
                                <div className="flex justify-between items-center mb-4">
                                    <span className="text-sm font-bold text-white">Roof Layers</span>
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={() => { if(job.removal.layers.length > 0) { const l = [...job.removal.layers]; l.pop(); setJob({...job, removal: {...job.removal, layers: l}}); }}} 
                                            className="w-8 h-8 flex items-center justify-center bg-slate-900 rounded-lg text-slate-500 hover:bg-red-900/30 hover:text-red-400 transition-all border border-slate-800 active:scale-95"
                                        >
                                            <Trash2 size={14}/>
                                        </button>
                                        <button 
                                            onClick={() => { if(job.removal.layers.length < 3) { setJob({...job, removal: {...job.removal, layers: [...job.removal.layers, {id: Date.now().toString(), type: MaterialType.ASPHALT_3TAB}]}}); }}} 
                                            className="w-8 h-8 flex items-center justify-center bg-blue-600 hover:bg-blue-500 rounded-lg text-white transition-all shadow-lg active:scale-95"
                                        >
                                            <Plus size={14}/>
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    {job.removal.layers.map((l, i) => (
                                        <div key={l.id} className="flex items-center gap-3">
                                            <div className="w-8 h-8 flex items-center justify-center bg-slate-900 rounded-lg border border-slate-800 text-xs font-mono font-bold text-slate-500">{i+1}</div>
                                            <select 
                                                value={l.type}
                                                onChange={(e) => { const newL = [...job.removal.layers]; newL[i] = { ...newL[i], type: e.target.value as MaterialType }; setJob({...job, removal: {...job.removal, layers: newL}}); }}
                                                className="flex-1 bg-slate-900 text-white text-sm font-medium p-3 rounded-xl border-2 border-slate-800 outline-none hover:border-slate-700 focus:border-blue-500 transition-all shadow-sm"
                                            >
                                                {Object.values(MaterialType).map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="flex flex-col min-h-screen bg-slate-950">
            <input type="file" ref={fileInputRef} accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />
            
            <div className="sticky top-16 z-40 bg-gradient-to-b from-slate-950 via-slate-950 to-slate-950/95 backdrop-blur-xl border-b border-slate-800/50 shadow-2xl">
                <div className="px-4 py-4 overflow-x-auto no-scrollbar">
                    <div className="flex gap-2 min-w-max mx-auto max-w-3xl">
                        {STAGES.map((stage) => {
                            const isActive = activeStage === stage.id;
                            return (
                                <button
                                    key={stage.id}
                                    onClick={() => { triggerHaptic(5); setActiveStage(stage.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                    className={`
                                        relative flex items-center gap-2.5 px-5 py-3 rounded-full text-xs font-bold transition-all duration-300
                                        ${isActive 
                                            ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-2xl shadow-blue-900/40 scale-105' 
                                            : 'bg-slate-900/80 text-slate-500 hover:text-slate-300 hover:bg-slate-800 border border-slate-800/50 hover:border-slate-700'
                                        }
                                    `}
                                >
                                    <stage.icon size={16} className={isActive ? 'drop-shadow-lg' : ''} />
                                    <span className="tracking-wide">{stage.label}</span>
                                    {isActive && <div className="absolute -inset-1 rounded-full border-2 border-blue-500/20 animate-ping"></div>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="flex-1 pb-32 pt-8 px-4 bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900">
                {renderStageContent()}
            </div>

            <StickyFooter onBack={handleStageBack} onNext={handleStageNext} />

            {isProcessingPhoto && (
                <div className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center">
                    <div className="bg-gradient-to-br from-slate-900 to-slate-950 p-8 rounded-3xl border border-slate-800 shadow-2xl">
                        <Loader2 className="animate-spin text-blue-500 mb-4 mx-auto" size={56} />
                        <span className="text-white font-bold text-lg animate-pulse block text-center">Processing Image...</span>
                    </div>
                </div>
            )}
            
            {showPitchGauge && (
                <DigitalPitchGauge 
                    onClose={() => setShowPitchGauge(false)} 
                    onCapture={handlePitchCapture}
                />
            )}
        </div>
    );
};