
import React, { useState, useRef, useEffect, Dispatch, SetStateAction } from 'react';
import { Camera, Plus, MessageSquare, Trash2, Loader2, CloudOff, RefreshCw, CheckCircle2, Cloud, AlertTriangle } from 'lucide-react';
import { PhotoEntry, PhotoCategory } from '../types';
import { OfflineStorage } from '../services/offlineStorage';
import { triggerHaptic } from '../utils/ui';
import { SmartImage } from './SmartImage';

interface PhotoUploaderProps {
  photos: PhotoEntry[];
  setPhotos: Dispatch<SetStateAction<PhotoEntry[]>>;
  activeCategory?: PhotoCategory;
  setActiveCategory?: (category: PhotoCategory) => void;
  uploadErrors?: Set<string>;
}

const PRESET_SHOTS: { category: PhotoCategory; label: string }[] = [
  { category: PhotoCategory.ELEVATIONS, label: 'Front Elevation' },
  { category: PhotoCategory.ELEVATIONS, label: 'Left Elevation' },
  { category: PhotoCategory.ELEVATIONS, label: 'Rear Elevation' },
  { category: PhotoCategory.ELEVATIONS, label: 'Right Elevation' },
  { category: PhotoCategory.LADDER, label: 'Gutter Condition' },
  { category: PhotoCategory.LADDER, label: 'Drip Edge / Eaves' },
  { category: PhotoCategory.LADDER, label: 'Starter Strip' },
  { category: PhotoCategory.LADDER, label: 'Underlayment Check' },
  { category: PhotoCategory.LADDER, label: 'Pitch Gauge Photo' },
  { category: PhotoCategory.ROOF, label: 'Front Slope' },
  { category: PhotoCategory.ROOF, label: 'Rear Slope' },
  { category: PhotoCategory.ROOF, label: 'Pipe Boots / Penetrations' },
  { category: PhotoCategory.ROOF, label: 'Chimney Flashing' },
  { category: PhotoCategory.ROOF, label: 'General Damages' },
];

// Helper to get current location with SHORT timeout
export const getGeolocation = (): Promise<{lat: number, lon: number} | null> => {
    return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        
        const timeout = setTimeout(() => resolve(null), 5000); // 5s timeout
        
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                clearTimeout(timeout);
                resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
            },
            (err) => {
                clearTimeout(timeout);
                resolve(null);
            },
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 10000 }
        );
    });
};

// Helper to compress image
export const compressImage = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
        if (!file.type.startsWith('image/')) {
            resolve(file);
            return;
        }

        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                // Performance optimization for frequent readbacks
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                
                const MAX_WIDTH = 1600;
                const MAX_HEIGHT = 1600;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                
                if (ctx) {
                    ctx.drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => {
                        resolve(blob || file);
                    }, 'image/jpeg', 0.8);
                } else {
                    resolve(file);
                }
            };
            img.onerror = () => resolve(file);
        };
        reader.onerror = () => resolve(file);
    });
};

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({ photos, setPhotos, activeCategory, setActiveCategory, uploadErrors }) => {
    const [isCompressing, setIsCompressing] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const targetLabelRef = useRef<string>('Photo');
    const isMounted = useRef(true);

    useEffect(() => {
        return () => { isMounted.current = false; };
    }, []);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const label = targetLabelRef.current;
        
        setIsCompressing(true);
        triggerHaptic(10);

        try {
            // 1. Compress
            const compressedBlob = await compressImage(file);
            
            // 2. Get GPS
            const location = await getGeolocation(); 

            // 3. Generate IDs
            const photoId = Date.now().toString();
            // Use simple ID key for robust lookup in AI service
            const storageKey = photoId; 
            
            // 4. Save to Offline Storage ONLY - Sync hook handles upload
            await OfflineStorage.savePhoto(storageKey, compressedBlob);

            // 5. Update State with offline reference
            const newPhoto: PhotoEntry = {
                id: photoId,
                label: label,
                category: activeCategory || PhotoCategory.ROOF,
                url: `offline:${storageKey}`,
                timestamp: Date.now(),
                location: location || undefined 
            };

            if (isMounted.current) {
                setPhotos(prev => [...prev, newPhoto]);
            }

        } catch (err) {
            console.error("Photo processing failure", err);
            alert("Failed to process photo. Please try again.");
        } finally {
            if (isMounted.current) {
                setIsCompressing(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        }
    };

    const handleDelete = async (photo: PhotoEntry) => {
        triggerHaptic(10);
        
        // Optimistic update
        setPhotos(prev => prev.filter(p => p.id !== photo.id));

        // Clean up local blob if it hasn't been uploaded yet
        if (photo.url?.startsWith('offline:')) {
            const key = photo.url.replace('offline:', '');
            try {
                await OfflineStorage.removePhoto(key);
            } catch (e) {
                console.warn("Failed to delete local photo blob", e);
            }
        }
    };

    const handleNoteChange = (id: string, note: string) => {
        setPhotos(prev => prev.map(p => p.id === id ? { ...p, notes: note } : p));
    };

    const currentCategory = activeCategory || PhotoCategory.ROOF;
    const categoryPhotos = photos.filter(p => p.category === currentCategory);
    const presets = PRESET_SHOTS.filter(p => p.category === currentCategory);
    
    const triggerCamera = (label: string) => {
        triggerHaptic(5);
        targetLabelRef.current = label;
        if (fileInputRef.current) fileInputRef.current.click();
    };

    // Helper to determine status visual
    const getStatusIndicator = (photo: PhotoEntry) => {
        const isOffline = photo.url?.startsWith('offline:');
        const isFailed = uploadErrors?.has(photo.id);

        if (isFailed) {
            return (
                <div className="bg-red-600/90 text-white px-1.5 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                    <AlertTriangle size={8} />
                    <span className="text-[8px] font-black uppercase">Failed</span>
                </div>
            );
        }
        if (isOffline) {
            return (
                <div className="bg-yellow-500/90 text-white px-1.5 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                    <RefreshCw size={8} className="animate-spin" />
                    <span className="text-[8px] font-black uppercase">Sync</span>
                </div>
            );
        }
        return (
            <div className="bg-green-600/90 text-white px-1.5 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                <Cloud size={8} />
                <span className="text-[8px] font-black uppercase">Saved</span>
            </div>
        );
    };

    const getListStatusIndicator = (photo: PhotoEntry) => {
        const isOffline = photo.url?.startsWith('offline:');
        const isFailed = uploadErrors?.has(photo.id);

        if (isFailed) {
            return <span className="text-red-400 font-bold flex items-center gap-1 bg-red-900/30 px-1.5 py-0.5 rounded-full border border-red-800 text-[10px]"><AlertTriangle size={8}/> Failed</span>;
        }
        if (isOffline) {
            return <span className="text-yellow-400 font-bold flex items-center gap-1 bg-yellow-900/30 px-1.5 py-0.5 rounded-full border border-yellow-800 text-[10px]"><CloudOff size={8}/> Syncing</span>;
        }
        return <span className="text-green-400 font-bold flex items-center gap-1 bg-green-900/30 px-1.5 py-0.5 rounded-full border border-green-800 text-[10px]"><CheckCircle2 size={8}/> Saved</span>;
    };

    return (
        <div className="space-y-6">
            {setActiveCategory && (
                <div className="flex p-1 bg-slate-800 rounded-xl overflow-x-auto no-scrollbar border border-slate-700">
                    {Object.values(PhotoCategory).map((cat) => (
                        <button
                            key={cat}
                            onClick={() => { triggerHaptic(5); setActiveCategory(cat); }}
                            className={`flex-1 py-2 px-4 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                                activeCategory === cat ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            )}

            <input 
                type="file" 
                accept="image/*" 
                capture="environment" 
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileSelect} 
            />

            {isCompressing && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center">
                    <div className="bg-slate-800 p-6 rounded-xl shadow-xl flex flex-col items-center gap-3 animate-in zoom-in-95 border border-slate-700">
                        <Loader2 className="animate-spin text-blue-500" size={32} />
                        <span className="font-bold text-white text-sm">Optimizing...</span>
                    </div>
                </div>
            )}

            {/* Preset Slots */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {presets.map(preset => {
                    const existing = categoryPhotos.filter(p => p.label === preset.label);
                    const hasPhoto = existing.length > 0;
                    const latest = existing[existing.length - 1]; 
                    
                    return (
                        <div key={preset.label} className="space-y-2">
                            <div 
                                onClick={() => !hasPhoto && triggerCamera(preset.label)}
                                className={`aspect-[4/3] rounded-xl border-2 border-dashed flex flex-col items-center justify-center relative overflow-hidden transition-all ${
                                    hasPhoto ? 'border-blue-500 bg-slate-800' : 'border-slate-700 bg-slate-800/50 hover:bg-slate-800 cursor-pointer group'
                                }`}
                            >
                                {hasPhoto ? (
                                    <>
                                        <SmartImage src={latest.url} className={`w-full h-full object-cover transition-opacity ${latest.url?.startsWith('offline:') ? 'opacity-80' : ''}`} />
                                        
                                        {/* Status Indicators */}
                                        <div className="absolute top-1 left-1 z-10">
                                            {getStatusIndicator(latest)}
                                        </div>

                                        <div className="absolute top-2 right-2 flex gap-1 z-20">
                                            <button 
                                                onClick={(e) => { 
                                                    e.stopPropagation(); 
                                                    e.preventDefault(); 
                                                    handleDelete(latest); 
                                                }}
                                                className="p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors shadow-md cursor-pointer"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                        {existing.length > 1 && (
                                            <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold z-10">
                                                +{existing.length - 1}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <Camera className="text-slate-600 mb-2 group-hover:scale-110 transition-transform group-hover:text-slate-400" size={24} />
                                        <span className="text-[10px] text-slate-500 font-bold uppercase text-center px-2 group-hover:text-slate-300">{preset.label}</span>
                                        <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-black/20">
                                            <Plus className="text-white" />
                                        </div>
                                    </>
                                )}
                            </div>
                            {hasPhoto && (
                                <button 
                                    onClick={() => triggerCamera(preset.label)} 
                                    className="w-full py-1 text-[10px] font-bold text-blue-400 bg-blue-900/20 rounded hover:bg-blue-900/40 border border-blue-900/50"
                                >
                                    + Add Another
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Additional Photos List */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-bold text-slate-400">Additional Photos</h4>
                    <button 
                        onClick={() => triggerCamera('Other')}
                        className="text-xs font-bold text-blue-400 flex items-center gap-1 bg-blue-900/20 px-3 py-1.5 rounded-lg hover:bg-blue-900/40 border border-blue-900/50"
                    >
                        <Camera size={14} /> Add Photo
                    </button>
                </div>
                
                <div className="space-y-3">
                    {categoryPhotos.map(photo => {
                        const isOffline = photo.url?.startsWith('offline:');
                        const isFailed = uploadErrors?.has(photo.id);

                        return (
                            <div key={photo.id} className="flex gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl shadow-sm relative group">
                                <div className="w-20 h-20 flex-shrink-0 bg-slate-900 rounded-lg overflow-hidden relative border border-slate-700">
                                    <SmartImage src={photo.url} className="w-full h-full object-cover" />
                                    {isFailed && (
                                        <div className="absolute inset-0 bg-red-900/60 flex items-center justify-center backdrop-blur-[1px]">
                                            <AlertTriangle size={16} className="text-red-200" />
                                        </div>
                                    )}
                                    {isOffline && !isFailed && (
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-[1px]">
                                            <RefreshCw size={16} className="text-white animate-spin" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <div className="font-bold text-sm text-white">{photo.label}</div>
                                            <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-1">
                                                <span>{new Date(photo.timestamp || 0).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                {getListStatusIndicator(photo)}
                                            </div>
                                        </div>
                                        <button 
                                            onClick={() => handleDelete(photo)} 
                                            className="text-slate-500 hover:text-red-400 p-1.5 rounded hover:bg-slate-700 transition-colors cursor-pointer"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    
                                    <div className="relative mt-2">
                                        <MessageSquare size={12} className="absolute left-2 top-2.5 text-slate-500" />
                                        <input 
                                            type="text" 
                                            value={photo.notes || ''} 
                                            onChange={(e) => handleNoteChange(photo.id, e.target.value)}
                                            placeholder="Add notes..."
                                            className="w-full pl-7 pr-2 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded focus:ring-1 focus:ring-blue-500 outline-none transition-all text-white placeholder-slate-600"
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    
                    {categoryPhotos.length === 0 && (
                        <div className="text-center py-8 text-slate-500 text-sm italic bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
                            No photos taken for this category yet.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
