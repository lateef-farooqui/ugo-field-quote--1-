
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { JobData, JobStatus, PhotoEntry, PhotoCategory, CompanyProfile, PricingConfig } from '../types';
import { ProjectService, AuthService, StorageService } from '../services/firebaseBackend';
import { EmbedVisualizer } from './EmbedVisualizer';
import { OfflineStorage } from '../services/offlineStorage';
import { SmartImage } from './SmartImage';
import { 
    CheckCircle2, Loader2, MapPin, 
    Sparkles, Lock, DollarSign, Zap, AlertCircle, Camera, Check, RefreshCw, Upload, Trash2, Wand2, FileText, Grid3X3, Scaling, ScanEye, Sun, Bug, Activity, ShieldCheck, Globe, Info
} from 'lucide-react';
import { DEFAULT_COMPANY, DEFAULT_PRICING, APP_VERSION } from '../constants';
import { auth } from '../firebaseConfig';

interface LeadCaptureWidgetProps {
    companyId: string;
}

// Helper to compress image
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
                const ctx = canvas.getContext('2d');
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

const DemoHero = () => {
    const [pos, setPos] = useState(50);
    useEffect(() => {
        const timer = setInterval(() => {
            setPos(p => {
                const time = Date.now() / 1000;
                return 50 + Math.sin(time) * 25; 
            });
        }, 30);
        return () => clearInterval(timer);
    }, []);

    return (
        <div className="w-full max-w-md mb-8 relative group rounded-2xl overflow-hidden shadow-2xl aspect-video border-4 border-white bg-slate-200 cursor-ew-resize select-none">
            <div className="absolute inset-0">
                 <img 
                    src="https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800" 
                    className="w-full h-full object-cover" 
                    style={{ filter: 'hue-rotate(200deg) contrast(1.1) saturate(1.2)' }}
                    alt="New Look"
                 />
                 <div className="absolute top-3 right-3 bg-purple-600 text-white text-[10px] font-black px-2 py-1 rounded shadow-sm z-10">NEW LOOK</div>
            </div>
            <div 
                className="absolute inset-0 border-r-2 border-white shadow-[0_0_20px_rgba(0,0,0,0.5)] bg-slate-300"
                style={{ clipPath: `inset(0 ${100-pos}% 0 0)` }}
            >
                <img 
                    src="https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800" 
                    className="w-full h-full object-cover" 
                    alt="Original"
                />
                <div className="absolute top-3 left-3 bg-slate-800 text-white text-[10px] font-black px-2 py-1 rounded shadow-sm z-10">ORIGINAL</div>
            </div>
            <div 
                className="absolute top-0 bottom-0 w-1 bg-white z-20 shadow-[0_0_10px_rgba(0,0,0,0.5)] flex items-center justify-center"
                style={{ left: `${pos}%` }}
            >
                <div className="w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center transform hover:scale-110 transition-transform">
                    <div className="flex gap-0.5">
                        <div className="w-0.5 h-3 bg-slate-400"></div>
                        <div className="w-0.5 h-3 bg-slate-400"></div>
                    </div>
                </div>
            </div>
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-12 text-center pointer-events-none">
                <p className="text-white text-sm font-bold drop-shadow-md">Visualize Your New Exterior</p>
            </div>
        </div>
    );
};

type Step = 'address' | 'loading' | 'upload' | 'design' | 'success';
type GateContext = 'render' | 'quote';

export const LeadCaptureWidget: React.FC<LeadCaptureWidgetProps> = ({ companyId }) => {
    const [step, setStep] = useState<Step>(() => {
        return window.location.search.includes('step=design') ? 'design' : 'address';
    });
    const [theme, setTheme] = useState<'dark' | 'light'>('dark');
    const [isLoading, setIsLoading] = useState(false);
    const [isConfigLoading, setIsConfigLoading] = useState(true);
    const [isGuestMode, setIsGuestMode] = useState(false);
    
    // Strict Source Detection Logic
    const sessionSource = useMemo((): 'lighting' | 'website' => {
        try {
            const params = new URLSearchParams(window.location.search);
            const typeParam = params.get('type');
            const sourceParam = params.get('source');

            // Explicitly check for lighting indicators
            if (typeParam === 'lighting' || sourceParam === 'lighting' || sourceParam === 'web-lighting') {
                return 'lighting';
            }
            return 'website';
        } catch (e) {
            return 'website';
        }
    }, []);
    
    const [companyConfig, setCompanyConfig] = useState<{profile: CompanyProfile, pricing: PricingConfig, features?: { lighting: boolean }} | null>(null);
    const [address, setAddress] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const searchTimeoutRef = useRef<number | null>(null);
    const [loadingStage, setLoadingStage] = useState('');
    const [loadedImages, setLoadedImages] = useState<string[]>([]);
    const [solarData, setSolarData] = useState<{squares: number, pitch: number, facets?: number} | null>(null);
    const [job, setJob] = useState<JobData | null>(null);
    const [leadInfo, setLeadInfo] = useState({ name: '', email: '', phone: '' });
    const [showGate, setShowGate] = useState(false);
    const [gateContext, setGateContext] = useState<GateContext>('quote');
    const [sessionRenderCount, setSessionRenderCount] = useState(0);
    const [uploadedPhotos, setUploadedPhotos] = useState<{ [key: string]: boolean }>({
        FRONT: false, RIGHT: false, REAR: false, LEFT: false
    });

    const fallbackInputRef = useRef<HTMLInputElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const activeUploadLabel = useRef<string>('');
    const topOfPageRef = useRef<HTMLDivElement>(null);

    // Initialize
    useEffect(() => {
        const initWidget = async () => {
            if (!companyId) {
                setIsConfigLoading(false);
                return;
            }
            try {
                if (!auth.currentUser) {
                    try {
                        await auth.signInAnonymously();
                        setIsGuestMode(false);
                    } catch (e) {
                        console.warn("Widget: Initial auth failed.", e);
                    }
                } else {
                    setIsGuestMode(false);
                }
                
                if (auth.currentUser) {
                    try {
                        const ownerKey = await AuthService.getCompanyApiKey(companyId);
                        if (ownerKey) localStorage.setItem('ugo_custom_api_key', ownerKey);
                    } catch (dbError) {
                        console.warn("Widget: Could not fetch company API key.", dbError);
                    }
                }
                
                try {
                    const config = await AuthService.getCompanyConfig(companyId);
                    if (config) {
                        setCompanyConfig(config);
                    }
                } catch (e) { 
                    console.warn("Config fetch failed", e); 
                }

            } catch (e) { 
                console.warn("Widget: Initialization error", e); 
            } finally {
                setIsConfigLoading(false);
            }
        };
        initWidget();
    }, [companyId]);

    // Scroll to top
    useEffect(() => {
        topOfPageRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [step]);

    const handleFallbackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setAddress(val);
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        if (val.length < 4) { setSearchResults([]); return; }
        setIsSearching(true);
        searchTimeoutRef.current = window.setTimeout(async () => {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&countrycodes=us&limit=5&addressdetails=1`);
                if (res.ok) { setSearchResults(await res.json()); }
            } catch (err) { console.error(err); } finally { setIsSearching(false); }
        }, 600);
    };

    const selectFallbackAddress = (result: any) => {
        setAddress(result.display_name);
        setSearchResults([]);
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        fetchPropertyData(lat, lng);
    };

    const fetchPropertyData = async (lat: number, lng: number) => {
        setIsLoading(true);
        setStep('loading');
        setLoadedImages([]);
        
        const apiKey = localStorage.getItem('ugo_custom_api_key');
        
        if (apiKey) {
            try {
                const url = `https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=${lat}&location.longitude=${lng}&requiredQuality=HIGH&key=${apiKey}`;
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    if (data.solarPotential?.wholeRoofStats?.areaMeters2) {
                        const squares = Math.ceil((data.solarPotential.wholeRoofStats.areaMeters2 * 10.764) / 100);
                        let calculatedPitch = 6;
                        let facets = 0;
                        if (data.solarPotential.roofSegmentStats) {
                            facets = data.solarPotential.roofSegmentStats.length;
                            let totalPitchWeight = 0;
                            let count = 0;
                            data.solarPotential.roofSegmentStats.forEach((seg: any) => {
                                if (seg.pitchDegrees) {
                                    const pitch12 = Math.round(12 * Math.tan(seg.pitchDegrees * (Math.PI / 180)));
                                    totalPitchWeight += pitch12;
                                    count++;
                                }
                            });
                            if (count > 0) calculatedPitch = Math.round(totalPitchWeight / count);
                        }
                        setSolarData({ squares, pitch: calculatedPitch, facets });
                    }
                }
            } catch (e) {
                console.warn("Failed to fetch solar data", e);
            }
            await fetchStreetViewImages(lat, lng, apiKey);
        } else {
            setTimeout(() => {
                createJobAndProceed();
            }, 1000);
        }
        setIsLoading(false);
    };

    const fetchStreetViewImages = async (lat: number, lng: number, apiKey: string) => {
        const angles = [
            { label: 'Front View', heading: 0 },
            { label: 'Right Side', heading: 90 },
            { label: 'Rear View', heading: 180 },
            { label: 'Left Side', heading: 270 }
        ];
        const newPhotos: PhotoEntry[] = [];
        try {
            for (const angle of angles) {
                setLoadingStage(`Scouting ${angle.label}...`);
                const streetUrl = `https://maps.googleapis.com/maps/api/streetview?size=800x800&location=${lat},${lng}&fov=90&pitch=5&heading=${angle.heading}&source=outdoor&key=${apiKey}`;
                try {
                    const resp = await fetch(streetUrl);
                    if (resp.ok) {
                        const blob = await resp.blob();
                        if (blob.size > 10000) {
                            const id = `${Date.now()}-${angle.heading}`;
                            const key = `${id}-street`;
                            await OfflineStorage.savePhoto(key, blob);
                            newPhotos.push({
                                id, label: angle.label, category: PhotoCategory.ELEVATIONS, url: `offline:${key}`, timestamp: Date.now()
                            });
                            setLoadedImages(prev => [...prev, angle.label]);
                        }
                    }
                } catch (e) { console.error(`Street View fetch failed`, e); }
                await new Promise(r => setTimeout(r, 600));
            }
            if (newPhotos.length > 0) {
                (window as any).__tempStreetViewPhotos = newPhotos;
            }
        } catch (e) { console.error("Multi-fetch error", e); }
        setTimeout(() => {
            createJobAndProceed();
        }, 500);
    };

    const createJobAndProceed = async () => {
        setIsLoading(true);
        try {
            let user = auth.currentUser;
            if (!user) {
                try {
                    const cred = await auth.signInAnonymously();
                    user = cred.user;
                } catch (authErr) { console.warn("Auth retry failed:", authErr); }
            }

            const userId = user ? user.uid : `guest_${Date.now()}`;
            const profile = companyConfig?.profile || DEFAULT_COMPANY;
            const pricing = companyConfig?.pricing || DEFAULT_PRICING;

            // Use Detected Source - force fallback if undefined
            const leadType = sessionSource || 'website';
            const placeholderName = leadType === 'lighting' ? 'Lighting Lead' : 'Website Lead';

            console.log(`[LeadCapture] Creating Job. Source: ${leadType}`);

            const tempJob = ProjectService.create({ 
                id: userId, companyId, companyProfile: profile, defaultPricing: pricing 
            } as any, {
                leadSource: leadType, 
                customerName: placeholderName 
            });

            // Ensure source is explicitly set
            const newJob: JobData = {
                ...tempJob,
                customerName: placeholderName, 
                address: address,
                status: JobStatus.DRAFT,
                companyId: companyId,
                userId: userId,
                leadSource: leadType, 
                measurements: {
                    ...tempJob.measurements,
                    squaresLayered: [{ id: '1', story: 1, squares: solarData?.squares || 0 }],
                    pitch: solarData?.pitch || 0
                },
                activityLog: [
                    { timestamp: Date.now(), action: 'LEAD_INITIATED', details: `Source: ${leadType}` }
                ]
            };
            
            // Clean legacy field if present
            if ((newJob as any).source) delete (newJob as any).source;

            const streetViewPhotos = (window as any).__tempStreetViewPhotos || [];
            if (streetViewPhotos.length > 0) {
                newJob.photos = [...(newJob.photos || []), ...streetViewPhotos];
            }

            try {
                const savedId = await ProjectService.save(userId, newJob);
                setJob({ ...newJob, id: savedId });
                setIsGuestMode(false);
            } catch (saveErr) {
                console.warn("Cloud save failed. Guest Mode.", saveErr);
                setJob({ ...newJob, id: `guest_${Date.now()}` });
                setIsGuestMode(true);
            }

            setStep('upload');
        } catch (e) { 
            alert("Application error. Please refresh."); 
        } finally { 
            setIsLoading(false); 
        }
    };

    const triggerUpload = (side: string) => {
        activeUploadLabel.current = side;
        fileInputRef.current?.click();
    };

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !job) return;
        
        setIsLoading(true);
        const side = activeUploadLabel.current || 'Other';

        try {
            const blob = await compressImage(file);
            const timestamp = Date.now();
            let photoUrl = '';
            const folderId = (job.id && job.id.length > 5 && !job.id.startsWith('guest_')) ? job.id : `temp_${job.userId}`;
            
            try {
                const uploadPath = `leads/${folderId}/${side}_${timestamp}.jpg`;
                photoUrl = await StorageService.uploadFile(blob, uploadPath);
            } catch (uploadErr) {
                console.warn("Direct upload failed, falling back to local.", uploadErr);
            }

            if (!photoUrl) {
                const offlineId = `lead-${timestamp}`;
                await OfflineStorage.savePhoto(offlineId, blob);
                photoUrl = `offline:${offlineId}`;
            }

            const label = `${side} View`;
            const updatedPhotos = (job.photos || []).filter(p => p.label !== label);
            
            const newPhoto: any = { 
                id: timestamp.toString(), label: label, category: PhotoCategory.ELEVATIONS, url: photoUrl, timestamp: timestamp 
            };
            updatedPhotos.push(newPhoto);
            
            const updatedJob = { ...job, photos: updatedPhotos };
            
            setJob(updatedJob);
            setUploadedPhotos(prev => ({ ...prev, [side]: true }));
            
            if (!isGuestMode) {
               try { await ProjectService.save(job.userId, updatedJob); } catch (err) {}
            }

        } catch (e) { 
            console.error("Photo logic error", e);
            alert("Failed to save photo. Please try again."); 
        } finally { 
            setIsLoading(false); 
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleRemovePhoto = (e: React.MouseEvent, side: string) => {
        e.stopPropagation();
        if (!job) return;
        const label = `${side} View`;
        const photo = job.photos?.find(p => p.label === label);
        
        const updatedPhotos = (job.photos || []).filter(p => p.label !== label);
        const updatedJob = { ...job, photos: updatedPhotos };
        
        setJob(updatedJob);
        setUploadedPhotos(prev => ({ ...prev, [side]: false }));

        if (photo && photo.url && photo.url.startsWith('offline:')) {
            try {
                const key = photo.url.replace('offline:', '');
                OfflineStorage.removePhoto(key);
            } catch(err) { console.warn("Failed to clear offline photo", err); }
        }

        if (!isGuestMode) {
            ProjectService.save(job.userId, updatedJob).catch(console.error);
        }
    };

    const handleQuoteRequest = () => {
        if (leadInfo.email && leadInfo.name) {
            setStep('success');
        } else {
            setGateContext('quote');
            setShowGate(true);
        }
    };

    const handleRenderGateTrigger = () => {
        if (!leadInfo.email) {
            setGateContext('render');
            setShowGate(true);
        }
    };

    const calculateQuote = () => {
        if (!solarData) return 0;
        
        const squares = solarData.squares || 0;
        const facets = solarData.facets || 0;
        
        // Smart Waste Logic
        let wasteFactor = 1.10; // Default 10%
        if (facets >= 6 && facets <= 12) wasteFactor = 1.15; // 15%
        if (facets > 12) wasteFactor = 1.20; // 20%
        
        // Estimates (Generic or from config if available, but for lead mag we keep it simple but realistic)
        const LABOR_RATE = 90;
        const MATERIAL_RATE = 150; // Shingle + access
        const BASE_COST = LABOR_RATE + MATERIAL_RATE;
        const OVERHEAD_PROFIT = 1.35; // 35% margin
        
        // Formula: Squares * Waste * (Labor+Mat) * O&P
        const total = squares * wasteFactor * BASE_COST * OVERHEAD_PROFIT;
        
        return Math.round(total / 100) * 100; // Round to nearest 100
    };

    const handleGateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!leadInfo.name || !leadInfo.email) return;
        
        setIsLoading(true);
        try {
            let currentUser = auth.currentUser;
            if (!currentUser) {
                try {
                    const cred = await auth.signInAnonymously();
                    currentUser = cred.user;
                } catch (e) {}
            }

            const activeUserId = currentUser ? currentUser.uid : (job?.userId || `guest_${Date.now()}`);

            // Determine safe lead source. Prefer existing job source if valid, otherwise fallback to session.
            const safeLeadSource = (job?.leadSource && job.leadSource !== 'manual') ? job.leadSource : (sessionSource || 'website');

            const updatedJob = { 
                ...job!, 
                customerName: leadInfo.name, 
                email: leadInfo.email, 
                phone: leadInfo.phone,
                userId: activeUserId,
                status: JobStatus.DRAFT, 
                companyId: companyId,
                leadSource: safeLeadSource, // Use the safe source
                activityLog: [...(job?.activityLog || []), { timestamp: Date.now(), action: 'lead_info_captured', details: gateContext }]
            };
            
            try {
                const savedId = await ProjectService.save(activeUserId, updatedJob);
                setJob({ ...updatedJob, id: savedId });
                setIsGuestMode(false);
            } catch (saveErr) {
                console.error("Gate save failed:", saveErr);
            }

            setShowGate(false);
            if (gateContext === 'quote') setStep('success');
            
        } catch (e: any) { 
            alert(e.message || "Save failed.");
        } finally { 
            setIsLoading(false); 
        }
    };

    // Styles
    const containerClass = theme === 'dark' ? 'bg-slate-900 text-white' : 'bg-white text-slate-900';
    const cardClass = theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200';
    const inputClass = theme === 'dark' ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900';

    if (isConfigLoading) {
        return (
            <div className={`min-h-screen ${containerClass} flex items-center justify-center`}>
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="animate-spin text-blue-500" size={40} />
                    <p className="text-sm opacity-60 font-bold tracking-wider uppercase">Loading Studio...</p>
                </div>
            </div>
        );
    }

    // Explicit Video Check (In-Component)
    const searchParams = new URLSearchParams(window.location.search);
    const forceDisableVideo = 
        searchParams.get('light') === '0' || 
        searchParams.get('light') === 'false' ||
        searchParams.get('light') === 'off' ||
        searchParams.get('video') === '0' ||
        searchParams.get('video') === 'false' ||
        searchParams.get('video') === 'off';
        
    const isLightingSource = sessionSource === 'lighting';
    const companyHasLighting = companyConfig?.features?.lighting === true;
    
    // Strict logic: Video is ONLY enabled if:
    // 1. NOT forced disabled by URL (light=0)
    // 2. IS a lighting source URL
    // 3. Company HAS lighting feature
    const videoEnabled = !forceDisableVideo && isLightingSource && companyHasLighting;

    return (
        <div ref={topOfPageRef} className={`min-h-screen ${containerClass} font-sans flex flex-col transition-colors duration-500 pt-8`}>
            {/* FORCE DISPLAY BANNER */}
            <div className="fixed top-0 left-0 right-0 bg-red-600 text-white text-xs font-bold text-center py-1 z-[9999] animate-pulse">
                UPDATE V. 5 - NEW VISUALIZER LIVE
            </div>
            
            {/* Header - Only show when not in design step */}
            {step !== 'design' && (
                <div className={`px-6 py-4 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200 bg-white'} flex justify-between items-center shadow-sm z-50`}>
                    <div className="flex items-center gap-3">
                        {companyConfig?.profile.logoUri ? (
                            <img src={companyConfig.profile.logoUri} alt="Logo" className="h-12 object-contain" />
                        ) : (
                            <div className="bg-yellow-400 text-slate-900 px-2 py-1 rounded text-sm font-black tracking-tighter">UGO</div>
                        )}
                        <span className="font-bold text-sm tracking-wide opacity-80 uppercase">Design Studio</span>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* Only show Lighting Mode badge if enabled by URL AND Permitted */}
                        {videoEnabled && (
                            <div className="hidden md:flex items-center gap-1 bg-yellow-500/10 border border-yellow-500/30 text-yellow-500 px-2 py-1 rounded text-[10px] font-bold uppercase animate-pulse">
                                <Zap size={10} /> Lighting Mode
                            </div>
                        )}
                        <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className={`p-2 rounded-full ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'} transition-colors`}>{theme === 'dark' ? <Sun size={16} /> : <div className="w-4 h-4 bg-slate-900 rounded-full"/>}</button>
                    </div>
                </div>
            )}

            {/* Global Gate Modal */}
            {showGate && (
                <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className={`${cardClass} border p-8 rounded-2xl max-w-md w-full shadow-2xl relative animate-in zoom-in-95`}>
                        <button onClick={() => setShowGate(false)} className="absolute top-4 right-4 text-slate-400 hover:text-red-500 transition-colors"><Lock size={20}/></button>
                        <div className="text-center mb-6">
                            <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-purple-900/50">
                                <Sparkles size={32} className="text-white" />
                            </div>
                            <h3 className="text-2xl font-bold mb-2">
                                {gateContext === 'quote' ? 'View Your Quote' : 'Unlock Full Access'}
                            </h3>
                            <p className="text-sm opacity-70">
                                {gateContext === 'quote' 
                                    ? 'Enter your details below to view your instant estimate.'
                                    : 'To continue using the visualizer and unlock unlimited designs, we just need a little info.'
                                }
                            </p>
                        </div>
                        <form onSubmit={handleGateSubmit} className="space-y-4">
                            <input required placeholder="Full Name" className={`w-full p-3 rounded-xl border ${inputClass} focus:ring-2 focus:ring-purple-500 outline-none transition-all`} value={leadInfo.name} onChange={e => setLeadInfo({...leadInfo, name: e.target.value})} />
                            <input required type="email" placeholder="Email Address" className={`w-full p-3 rounded-xl border ${inputClass} focus:ring-2 focus:ring-purple-500 outline-none transition-all`} value={leadInfo.email} onChange={e => setLeadInfo({...leadInfo, email: e.target.value})} />
                            <input required type="tel" placeholder="Phone Number" className={`w-full p-3 rounded-xl border ${inputClass} focus:ring-2 focus:ring-purple-500 outline-none transition-all`} value={leadInfo.phone} onChange={e => setLeadInfo({...leadInfo, phone: e.target.value})} />
                            <button type="submit" disabled={isLoading} className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white py-4 rounded-xl font-bold shadow-lg transition-all flex justify-center items-center gap-2">
                                {isLoading ? <Loader2 className="animate-spin"/> : (gateContext === 'quote' ? 'See Pricing' : 'Unlock Visualizer')}
                            </button>
                            <p className="text-[10px] text-center text-slate-500 leading-tight px-4">
                                By clicking button above, you authorize {companyConfig?.profile.name || 'us'} to contact you regarding this estimate via email, SMS, or phone.
                            </p>
                        </form>
                    </div>
                </div>
            )}

            {/* Content Swapper */}
            {step === 'design' && job ? (
                <div className="flex-1 overflow-hidden relative flex flex-col">
                    <div className="flex-1 overflow-hidden relative">
                        {/* Always use EmbedVisualizer, control video mode via prop */}
                        <EmbedVisualizer 
                            job={job}
                            setJob={setJob}
                            onBack={() => setStep('upload')}
                            isPublic={true}
                            isLocked={!leadInfo.email && sessionRenderCount >= 1}
                            onGateTrigger={handleRenderGateTrigger}
                            onRenderComplete={() => setSessionRenderCount(c => c + 1)}
                            enableVideo={videoEnabled}
                        />
                    </div>
                    
                    {/* Fixed Bottom CTA - Outside visualizer to prevent interference */}
                    <div className={`w-full p-4 border-t z-50 flex items-center justify-center ${theme === 'dark' ? 'bg-slate-900/95 backdrop-blur-md border-slate-800' : 'bg-white/95 backdrop-blur-md border-slate-200'} shadow-xl`}>
                         <button 
                             onClick={handleQuoteRequest}
                             className="w-full max-w-md bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-500 hover:to-emerald-400 text-white py-4 rounded-xl font-black text-lg shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all"
                         >
                             <DollarSign size={24} strokeWidth={3} /> GET YOUR QUOTE
                         </button>
                    </div>
                </div>
            ) : step === 'success' ? (
                <div className={`flex-1 flex items-center justify-center p-6`}>
                    <div className={`${cardClass} border p-8 rounded-2xl max-w-lg w-full shadow-2xl relative animate-in zoom-in-95`}>
                        <div className="absolute top-6 left-6">
                            {companyConfig?.profile.logoUri ? (
                                <img src={companyConfig.profile.logoUri} alt="Logo" className="h-12 object-contain" />
                            ) : (
                                <span className="font-bold text-lg">Estimate</span>
                            )}
                        </div>
                        <div className="text-center mb-8 mt-8">
                            <h2 className="text-3xl font-black mb-2">Estimate Ready!</h2>
                            <div className="text-5xl font-black text-green-500 my-6">${calculateQuote().toLocaleString()}</div>
                            
                            <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-left mb-6">
                                <div className="flex items-start gap-3">
                                    <AlertCircle className="text-yellow-500 mt-0.5 flex-shrink-0" size={18} />
                                    <div className="space-y-2">
                                        <p className="text-sm font-bold text-yellow-500 uppercase tracking-wide">Roofing Only Estimate</p>
                                        <p className="text-xs text-slate-500 leading-relaxed">
                                            This figure represents a preliminary estimate for roof replacement based on satellite data. 
                                            For a comprehensive home exterior quote (including siding, windows, etc.), we require an on-site evaluation or additional details.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <p className="text-xs text-slate-400">
                                Tip: For the most accurate AI design results, consider going back and uploading clear photos of all sides of your home.
                            </p>

                            {!isGuestMode && <div className="mt-4 p-2 bg-green-500/10 text-green-500 rounded text-xs font-bold flex items-center justify-center gap-2"><Check size={14}/> Sent to Office</div>}
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => setStep('design')} className={`flex-1 py-3 rounded-xl font-bold text-sm transition-colors ${theme === 'dark' ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-slate-100 text-slate-900 hover:bg-slate-200'}`}>Back to Designer</button>
                            <button onClick={() => setStep('upload')} className={`flex-1 py-3 border rounded-xl font-bold text-sm transition-colors ${theme === 'dark' ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>Upload More Photos</button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">
                    {/* START STEPS */}
                    {step === 'address' && (
                        <div className="w-full max-w-md space-y-8 relative z-10 animate-in slide-in-from-bottom-8 fade-in duration-500">
                            <DemoHero />
                            <div className="text-center space-y-4">
                                <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
                                    Transform your home with our <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">AI Design Studio</span>
                                </h1>
                                <p className="text-lg opacity-70">Visualize a new look and get an instant quote in seconds.</p>
                            </div>
                            <div className={`p-2 rounded-2xl shadow-2xl border ${cardClass} relative group transition-all hover:scale-[1.01]`}>
                                <div className="relative">
                                    <MapPin className={`absolute left-4 top-4 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`} />
                                    <input ref={fallbackInputRef} value={address} onChange={handleFallbackChange} placeholder="Enter address manually..." className={`w-full pl-12 pr-4 py-4 rounded-xl text-lg font-medium outline-none transition-colors ${theme === 'dark' ? 'bg-slate-900 text-white placeholder-slate-500' : 'bg-white text-slate-900 placeholder-slate-400'}`} />
                                    {isSearching && <Loader2 className="absolute right-4 top-4 animate-spin text-blue-500" />}
                                </div>
                                {searchResults.length > 0 && (
                                    <div className={`absolute top-full left-0 right-0 mt-2 rounded-xl shadow-xl z-50 overflow-hidden ${cardClass}`}>
                                        {searchResults.map((result: any, i) => (
                                            <button key={i} onClick={() => selectFallbackAddress(result)} className={`w-full text-left p-3 text-sm hover:opacity-80 transition-opacity border-b last:border-0 ${theme === 'dark' ? 'border-slate-700' : 'border-slate-100'}`}>{result.display_name}</button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {videoEnabled && (
                                <div className="flex justify-center">
                                    <span className="bg-yellow-500/10 text-yellow-500 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 border border-yellow-500/20 animate-pulse">
                                        <Zap size={12} /> Lighting Mode Active
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {step === 'loading' && (
                        <div className="w-full max-w-sm flex flex-col items-center justify-center animate-in fade-in zoom-in-95">
                            <div className="relative mb-8">
                                <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse"></div>
                                <ScanEye size={64} className="text-blue-400 relative z-10 animate-bounce" />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2 text-center">{loadingStage || 'Analyzing Property...'}</h2>
                            <p className="text-slate-400 text-sm mb-8 text-center">Finding the best angles of your home.</p>
                            <div className="w-full space-y-3">
                                {['Front View', 'Right Side', 'Rear View', 'Left Side'].map((label) => {
                                    const isLoaded = loadedImages.includes(label);
                                    const isCurrent = loadingStage.includes(label);
                                    return (
                                        <div key={label} className={`flex items-center justify-between p-3 rounded-lg border transition-all ${isLoaded ? 'bg-green-900/20 border-green-800' : isCurrent ? 'bg-blue-900/20 border-blue-800 scale-105 shadow-lg' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                                            <div className="flex items-center gap-3">
                                                <Camera size={16} className={isLoaded ? 'text-green-400' : isCurrent ? 'text-blue-400' : 'text-slate-600'} />
                                                <span className={`text-sm font-bold ${isLoaded ? 'text-green-400' : 'text-slate-300'}`}>{label}</span>
                                            </div>
                                            {isLoaded ? <CheckCircle2 size={16} className="text-green-400" /> : isCurrent ? <Loader2 size={16} className="animate-spin text-blue-400" /> : null}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {step === 'upload' && (
                        <div className="w-full max-w-2xl space-y-6 animate-in slide-in-from-right-8 duration-300">
                            <input type="file" ref={fileInputRef} accept="image/*" capture="environment" className="hidden" onChange={handlePhotoUpload} />
                            {solarData && (
                                <div className="grid grid-cols-3 gap-2 mb-6">
                                    <div className={`p-3 rounded-xl text-center border ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                                        <div className="text-xs text-slate-400 font-bold uppercase">Squares</div>
                                        <div className="text-xl font-black flex justify-center items-center gap-1"><Grid3X3 size={16} className="text-blue-500"/> {solarData.squares}</div>
                                    </div>
                                    <div className={`p-3 rounded-xl text-center border ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                                        <div className="text-xs text-slate-400 font-bold uppercase">Pitch</div>
                                        <div className="text-xl font-black flex justify-center items-center gap-1"><Scaling size={16} className="text-purple-500"/> {solarData.pitch}/12</div>
                                    </div>
                                    <div className={`p-3 rounded-xl text-center border ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                                        <div className="text-xs text-slate-400 font-bold uppercase">Facets</div>
                                        <div className="text-xl font-black flex justify-center items-center gap-1"><FileText size={16} className="text-green-500"/> {solarData.facets || 'N/A'}</div>
                                    </div>
                                </div>
                            )}
                            <div className="text-center mb-8">
                                <h3 className="text-2xl font-bold mb-2">Upload Your Photos</h3>
                                <p className="text-xs text-blue-400 font-bold bg-blue-900/20 p-3 rounded-lg inline-block border border-blue-900/50 max-w-lg leading-relaxed">
                                    For the best design experience, please ensure photos are clear. We recommend uploading all 4 sides.
                                </p>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {['FRONT', 'RIGHT', 'REAR', 'LEFT'].map(side => {
                                    const label = `${side} View`;
                                    const photo = job?.photos?.find(p => p.label === label);
                                    return (
                                        <button 
                                            key={side}
                                            onClick={() => !photo && triggerUpload(side)} 
                                            className={`aspect-[4/3] rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all relative overflow-hidden group ${photo ? 'border-green-500 bg-slate-800' : `${theme === 'dark' ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}`}
                                        >
                                            {/* Clear Label for User Context */}
                                            <div className="absolute top-2 left-2 z-20 bg-black/60 px-2 py-1 rounded text-[10px] font-bold text-white uppercase tracking-wider backdrop-blur-sm pointer-events-none">
                                                {side}
                                            </div>

                                            {photo ? (
                                                <>
                                                    <SmartImage src={photo.url} className="w-full h-full object-cover opacity-80 group-hover:opacity-40 transition-opacity" />
                                                    <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity gap-2 z-20">
                                                        <div onClick={(e) => { e.stopPropagation(); triggerUpload(side); }} className="bg-blue-600 text-white px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-lg hover:bg-blue-500 cursor-pointer"><RefreshCw size={12}/> Replace</div>
                                                        <div onClick={(e) => handleRemovePhoto(e, side)} className="bg-red-600 text-white p-1.5 rounded-full shadow-lg hover:bg-red-500 cursor-pointer"><Trash2 size={14}/></div>
                                                    </div>
                                                    <div className="absolute bottom-1 right-1 bg-green-500 text-white p-0.5 rounded-full shadow-sm pointer-events-none z-10"><Check size={10} /></div>
                                                </>
                                            ) : (
                                                <>
                                                    <Upload className="opacity-50 mb-2 group-hover:scale-110 transition-transform" size={24} />
                                                    <span className="text-xs font-bold opacity-50 uppercase">Upload</span>
                                                </>
                                            )}
                                            {isLoading && activeUploadLabel.current === side && <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-30"><Loader2 className="animate-spin text-white" /></div>}
                                        </button>
                                    );
                                })}
                            </div>
                            {job?.photos && job.photos.length > 0 && (
                                <div className="mt-8">
                                    <p className="text-center text-sm text-slate-500 mb-4">or use our auto-captured street views</p>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        {job.photos.map(photo => {
                                            const isUserUploaded = uploadedPhotos[photo.label.split(' ')[0]];
                                            if (isUserUploaded) return null;
                                            return (
                                                <div 
                                                    key={photo.id} 
                                                    className="aspect-[4/3] rounded-xl overflow-hidden border-2 border-slate-700 hover:border-blue-500 transition-all cursor-pointer relative group"
                                                    onClick={() => { const side = photo.label.split(' ')[0].toUpperCase(); setUploadedPhotos(prev => ({ ...prev, [side]: true })); }}
                                                >
                                                    <SmartImage src={photo.url} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                                                    <div className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-bold text-white uppercase">{photo.label}</div>
                                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="bg-blue-600 text-white px-3 py-2 rounded-full text-xs font-bold flex items-center gap-1 shadow-lg"><Check size={12} /> Use This</span></div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            <div className="flex flex-col gap-4 mt-6 items-center">
                                <button 
                                    onClick={() => setStep('design')}
                                    disabled={!uploadedPhotos['FRONT']}
                                    className={`w-full py-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all ${uploadedPhotos['FRONT'] ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:scale-[1.01]' : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'}`}
                                >
                                    <Wand2 size={20} /> Go To Visualizer
                                </button>
                                <button onClick={handleQuoteRequest} className="text-sm text-slate-400 hover:text-white transition-colors font-medium underline decoration-slate-700 underline-offset-4">Skip Visualizer & Get Instant Quote</button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
