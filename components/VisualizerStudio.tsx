import React, { useState, useEffect, useRef } from 'react';
import { JobData, VisualizationEntry, PhotoCategory } from '../types';
import { generateRoofVisualization, generateLightingVideo, DesignModifications } from '../services/geminiService';
import { MASTER_PRODUCTS } from '../products';
import {
  Loader2,
  Wand2,
  Play,
  Camera,
  Lock,
  Film,
  LayoutGrid,
  Image as ImageIcon,
  Trash2,
  Download,
  Sliders,
  Grid3X3,
  Sparkles,
  ArrowLeft,
  Video,
  Zap
} from 'lucide-react';
import { SmartImage } from './SmartImage';
import { ProjectService, StorageService } from '../services/firebaseBackend';
import { OfflineStorage } from '../services/offlineStorage';

interface VisualizerStudioProps {
  job: JobData;
  setJob: React.Dispatch<React.SetStateAction<JobData | null>>;
  onBack: () => void;
  isPublic?: boolean;
  isLocked?: boolean;
  onGateTrigger?: () => void;
  onRenderComplete?: () => void;
  triggerGenerateRef?: React.MutableRefObject<(() => void) | undefined>;
  enableVideo?: boolean;
}

// --- OPTION CONSTANTS ---
const WINDOW_TYPES = ['Double Hung', 'Casement', 'Sliding', 'Picture', 'Bay/Bow', 'Modern Minimalist'];
const WINDOW_GRIDS = ['No Grid', 'Colonial', 'Prairie', 'Craftsman', 'Diamond', 'Horizontal Bar'];
const WINDOW_COLORS = ['White', 'Black', 'Dark Bronze', 'Sandtone', 'Terratone', 'Forest Green', 'Almond', 'Clay', 'Anodized Silver'];

const DOOR_STYLES = ['Modern', 'Traditional', 'Craftsman', 'Rustic', 'French Double', 'Mid-Century'];
const DOOR_GLASS = ['Solid (No Glass)', 'Full Lite', 'Half Lite', '3/4 Lite', 'Oval Lite', 'Decorative'];
const DOOR_COLORS = ['White', 'Black', 'Red', 'Navy Blue', 'Dark Wood Stain', 'Light Wood Stain', 'Charcoal', 'Slate Blue', 'Hunter Green'];

const GARAGE_STYLES = ['Raised Panel', 'Carriage House', 'Modern Flat', 'Contemporary Glass', 'Wood Overlay'];
const GARAGE_COLORS = ['White', 'Almond', 'Sandstone', 'Brown', 'Charcoal', 'Black', 'Wood Tone', 'Dark Grey'];

const DECK_MATERIALS = ['Pressure Treated Wood', 'Composite (Grey)', 'Composite (Brown)', 'Concrete', 'Stamped Concrete', 'Pavers', 'Flagstone'];
const DECK_RAILINGS = ['No Railing', 'Wood Pickets', 'Aluminum (Black)', 'Vinyl (White)', 'Cable Rail', 'Glass Panel'];
const DECK_COLORS = ['Natural/Grey', 'Brown/Tan', 'Redwood', 'Slate', 'Concrete/Stone', 'Pebble Grey', 'Saddle'];

const SHUTTER_COLORS = ['Black', 'Navy Blue', 'Forest Green', 'Burgundy', 'White', 'Gray', 'Brown', 'None (Remove)'];
const TRIM_COLORS = ['White', 'Cream', 'Black', 'Bronze', 'Clay', 'Charcoal', 'Arctic White', 'Sail Cloth'];

interface DesignState {
  roof: { manufId: string; prodId: string; color: string };
  siding: { manufId: string; prodId: string; color: string };
  windows: { type: string; grid: string; color: string };
  doors: { style: string; glass: string; color: string };
  garage: { style: string; color: string };
  deck: { material: string; railing: string; color: string };
  shutters: { color: string };
  trim: { color: string };
  customInstruction: string;
}

// Helper to strip undefined values
const sanitize = <T,>(obj: T): T => {
  return JSON.parse(JSON.stringify(obj));
};

// Helper to convert Base64 Data URI to Blob
const dataURItoBlob = (dataURI: string): Blob | null => {
  try {
    const split = dataURI.split(',');
    if (split.length < 2) return null;

    const byteString = atob(split[1]);
    const mimeString = split[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeString });
  } catch (e) {
    console.error('Blob conversion failed', e);
    return null;
  }
};

export const VisualizerStudio: React.FC<VisualizerStudioProps> = ({
  job,
  setJob,
  onBack,
  isPublic,
  isLocked,
  onGateTrigger,
  onRenderComplete,
  triggerGenerateRef,
  enableVideo = false,
}) => {
  const [viewMode, setViewMode] = useState<'studio' | 'gallery'>('studio');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  // Tabs
  const [internalTab, setInternalTab] = useState<'image' | 'video'>('image');
  const [activeControlTab, setActiveControlTab] = useState<'essentials' | 'advanced'>('essentials');
  
  // STRICT ENFORCEMENT: Derived state ensures video tab is unreachable if disabled
  const activeTab: 'image' | 'video' = enableVideo ? internalTab : 'image';

  // TIER STATE
  const [activeRoofTier, setActiveRoofTier] = useState<'good' | 'better' | 'best'>('better');
  const [activeSidingTier, setActiveSidingTier] = useState<'good' | 'better' | 'best'>('better');

  // Slider State for image comparison
  const [sliderPosition, setSliderPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enableVideo && internalTab === 'video') {
      setInternalTab('image');
    }
  }, [enableVideo, internalTab]);

  const [designState, setDesignState] = useState<DesignState>({
    roof: { manufId: '', prodId: '', color: '' },
    siding: { manufId: '', prodId: '', color: '' },
    windows: { type: '', grid: '', color: '' },
    doors: { style: '', glass: '', color: '' },
    garage: { style: '', color: '' },
    deck: { material: '', railing: '', color: '' },
    shutters: { color: '' },
    trim: { color: '' },
    customInstruction: '',
  });

  const resolveProductByTier = (type: 'roof' | 'siding', tier: string) => {
    const enabledManufs = MASTER_PRODUCTS.filter(
      (m) => m.type === type && job.company.enabledManufacturers?.includes(m.id),
    );

    for (const manuf of enabledManufs) {
      for (const prod of manuf.products) {
        const settings = job.company.productSettings?.[prod.id];
        if (settings?.enabled !== false && settings?.tier === tier) {
          return { manuf, prod };
        }
      }
    }
    return null;
  };

  useEffect(() => {
    const roofMatch = resolveProductByTier('roof', activeRoofTier);
    if (roofMatch) {
      setDesignState((prev) => ({
        ...prev,
        roof: {
          manufId: roofMatch.manuf.id,
          prodId: roofMatch.prod.id,
          color: prev.roof.prodId === roofMatch.prod.id ? prev.roof.color : roofMatch.prod.colors[0],
        },
      }));
    } else {
      setDesignState((prev) => ({ ...prev, roof: { manufId: '', prodId: '', color: '' } }));
    }
  }, [activeRoofTier, job.company.productSettings, job.company.enabledManufacturers]);

  useEffect(() => {
    const sidingMatch = resolveProductByTier('siding', activeSidingTier);
    if (sidingMatch) {
      setDesignState((prev) => ({
        ...prev,
        siding: {
          manufId: sidingMatch.manuf.id,
          prodId: sidingMatch.prod.id,
          color: prev.siding.prodId === sidingMatch.prod.id ? prev.siding.color : sidingMatch.prod.colors[0],
        },
      }));
    } else {
      setDesignState((prev) => ({ ...prev, siding: { manufId: '', prodId: '', color: '' } }));
    }
  }, [activeSidingTier, job.company.productSettings, job.company.enabledManufacturers]);

  useEffect(() => {
    if (!selectedPhotoId && job.photos.length > 0) {
      const front = job.photos.find(
        (p) => p.label.includes('Front') || p.category === PhotoCategory.ELEVATIONS,
      );
      if (front) setSelectedPhotoId(front.id);
      else setSelectedPhotoId(job.photos[0].id);
    }
  }, [job.photos, selectedPhotoId]);

  const handleSliderInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    let clientX: number;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
    } else {
      clientX = (e as React.MouseEvent).clientX;
    }
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percentage = (x / rect.width) * 100;
    setSliderPosition(percentage);
  };

  const handleDownload = async (url: string, type: 'image' | 'video') => {
    setIsDownloading(true);
    try {
      let downloadUrl = url;
      if (url.startsWith('offline:')) {
        const id = url.replace('offline:', '');
        const blob = await OfflineStorage.getPhoto(id);
        if (blob) downloadUrl = URL.createObjectURL(blob);
      } else if (url.startsWith('http')) {
        try {
          const res = await fetch(url);
          const blob = await res.blob();
          downloadUrl = URL.createObjectURL(blob);
        } catch (err) {
          console.warn('Direct fetch failed');
        }
      }

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Exterior360_Design_${Date.now()}.${type === 'video' ? 'mp4' : 'png'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (downloadUrl.startsWith('blob:')) {
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      }
    } catch (e) {
      console.error(e);
      alert('Could not download file.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    if (!selectedPhotoId) return;

    if (!enableVideo && activeTab === 'video') return;

    if (isLocked && onGateTrigger) {
      onGateTrigger();
      return;
    }

    // Check for Veo Key requirement
    if (activeTab === 'video') {
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        try {
          const hasKey = await aistudio.hasSelectedApiKey();
          if (!hasKey) {
            setStatusMessage('Checking API Key...');
            await aistudio.openSelectKey();
          }
        } catch (e) {
          console.warn('AI Studio Key Check Warning', e);
        }
      }
    }

    setIsGenerating(true);
    setStatusMessage(activeTab === 'video' ? 'Creating Lighting Video...' : 'Designing New Look...');

    try {
      const originalPhoto = job.photos.find((p) => p.id === selectedPhotoId);
      if (!originalPhoto || !originalPhoto.url) throw new Error('Photo not found');

      const roofMatch = resolveProductByTier('roof', activeRoofTier);
      const sidingMatch = resolveProductByTier('siding', activeSidingTier);

      const windowDesc =
        designState.windows.type || designState.windows.color
          ? `${designState.windows.color} ${designState.windows.type} windows${
              designState.windows.grid !== 'No Grid' && designState.windows.grid
                ? ` with ${designState.windows.grid} grid pattern`
                : ''
            }`
          : '';

      const doorDesc =
        designState.doors.style || designState.doors.color
          ? `${designState.doors.color} ${designState.doors.style} entry door${
              designState.doors.glass && designState.doors.glass !== 'Solid (No Glass)'
                ? ` with ${designState.doors.glass}`
                : ''
            }`
          : '';

      const garageDesc =
        designState.garage.style || designState.garage.color
          ? `${designState.garage.color} ${designState.garage.style} garage door`
          : '';

      const deckDesc = designState.deck.material
        ? `${designState.deck.material} deck/patio in ${designState.deck.color} tone${
            designState.deck.railing && designState.deck.railing !== 'No Railing'
              ? ` with ${designState.deck.railing}`
              : ''
          }`
        : '';

      const trimDesc = designState.trim.color ? `${designState.trim.color} trim and fascia` : '';
      const shutterDesc = designState.shutters.color
        ? designState.shutters.color === 'None (Remove)'
          ? 'Remove all shutters'
          : `${designState.shutters.color} shutters`
        : '';

      const combinedTrimDesc = [trimDesc, shutterDesc].filter(Boolean).join('. ');

      const modifications: DesignModifications = {
        custom: designState.customInstruction,
        windows: windowDesc ? { description: windowDesc } : undefined,
        doors: doorDesc ? { description: doorDesc } : undefined,
        garage: garageDesc ? { description: garageDesc } : undefined,
        deck: deckDesc ? { description: deckDesc } : undefined,
        trim: combinedTrimDesc ? { description: combinedTrimDesc } : undefined,
      };

      if (roofMatch && designState.roof.color) {
        modifications.roof = {
          description: `${roofMatch.prod.name} shingles in ${designState.roof.color} color`,
        };
      }

      if (sidingMatch && designState.siding.color) {
        modifications.siding = {
          description: `${sidingMatch.prod.name} siding in ${designState.siding.color} color`,
        };
      }

      let resultUrl: string | null = null;
      let type: 'image' | 'video' = 'image';

      if (activeTab === 'video') {
        type = 'video';
        resultUrl = await generateLightingVideo(originalPhoto.url, originalPhoto.id);
      } else {
        resultUrl = await generateRoofVisualization({
          originalImageUrl: originalPhoto.url,
          photoId: originalPhoto.id,
          modifications,
        });
      }

      if (resultUrl) {
        let finalUrl = resultUrl;

        if (resultUrl.startsWith('data:')) {
          try {
            const blob = dataURItoBlob(resultUrl);
            if (blob) {
              setStatusMessage('Saving Render...');
              try {
                const safeId = job.id && job.id.length > 5 ? job.id : `temp_${job.userId}`;
                const ext = type === 'video' ? 'mp4' : 'png';
                const path = `visualizations/${safeId}/${Date.now()}.${ext}`;
                setStatusMessage('Uploading to Cloud...');
                finalUrl = await StorageService.uploadFile(blob, path);
              } catch (uploadErr: any) {
                console.warn('Cloud upload failed, saving locally.', uploadErr);
                const offlineId = `viz-${Date.now()}`;
                await OfflineStorage.savePhoto(offlineId, blob);
                finalUrl = `offline:${offlineId}`;
              }
            }
          } catch (conversionErr) {
            console.error('Blob conversion failed', conversionErr);
          }
        }

        const newViz: VisualizationEntry = {
          id: Date.now().toString(),
          originalPhotoId: selectedPhotoId,
          type,
          generatedUrl: finalUrl,
          createdAt: Date.now(),
          ...(type === 'video' ? { videoUrl: finalUrl } : {}),
          ...(roofMatch ? { manufacturer: roofMatch.prod.name } : {}),
          ...(designState.roof.color ? { color: designState.roof.color } : {}),
          ...(sidingMatch ? { sidingManufacturer: sidingMatch.prod.name } : {}),
          ...(designState.siding.color ? { sidingColor: designState.siding.color } : {}),
          ...(windowDesc ? { windowDescription: windowDesc } : {}),
          ...(doorDesc ? { doorDescription: doorDesc } : {}),
          ...(garageDesc ? { garageDescription: garageDesc } : {}),
          ...(deckDesc ? { deckDescription: deckDesc } : {}),
          ...(combinedTrimDesc ? { trimDescription: combinedTrimDesc } : {}),
          ...(designState.customInstruction ? { customInstruction: designState.customInstruction } : {}),
        };

        const updatedJob = sanitize({
          ...job,
          visualizations: [newViz, ...(job.visualizations || [])],
        });

        setJob(updatedJob);

        if (job.id && job.id.length > 5) {
          try {
            await ProjectService.save(job.userId, updatedJob);
          } catch (e) {
            console.warn('Auto-save failed silently', e);
          }
        }

        if (onRenderComplete) onRenderComplete();
        setViewMode('studio');
      }
    } catch (e: any) {
      console.error('Generation failed', e);
      const errorMsg = e.message || JSON.stringify(e);
      if (errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
        alert('Veo Quota Exceeded. Please select a paid API Key.');
        const aistudio = (window as any).aistudio;
        if (aistudio) await aistudio.openSelectKey();
      } else {
        alert('Failed to generate. ' + e.message);
      }
    } finally {
      setIsGenerating(false);
      setStatusMessage('');
    }
  };

  useEffect(() => {
    if (triggerGenerateRef) {
      triggerGenerateRef.current = handleGenerate;
    }
  }, [handleGenerate, triggerGenerateRef]);

  const handleDeleteViz = async (e: React.MouseEvent, vizId: string) => {
    e.stopPropagation();
    if (!confirm('Delete this saved render?')) return;
    const updatedVizs = job.visualizations?.filter((v) => v.id !== vizId) || [];
    const updatedJob = sanitize({ ...job, visualizations: updatedVizs });
    setJob(updatedJob);
    if (job.id && job.id.length > 5) {
      try {
        await ProjectService.save(job.userId, updatedJob);
      } catch (err) {
        console.warn('Failed to save deletion', err);
      }
    }
  };

  const recentViz = (job.visualizations || []).filter(
    (v) => v.originalPhotoId === selectedPhotoId && v.type === activeTab
  );
  const activeViz = recentViz.length > 0 ? recentViz[0] : null;

  const TierLabels = {
    good: { label: 'Good Choice', color: 'bg-slate-700 text-slate-200' },
    better: { label: 'Better Choice', color: 'bg-blue-900/50 text-blue-200 border-blue-800' },
    best: { label: 'Best Choice', color: 'bg-yellow-900/50 text-yellow-200 border-yellow-800' },
  };
  

  const TierSelector = ({ 
    type, 
    active, 
    onChange 
  }: { 
    type: 'roof' | 'siding'; 
    active: string; 
    onChange: (t: 'good' | 'better' | 'best') => void; 
  }) => {
    const productMatch = resolveProductByTier(type, active);

    return (
      <div className="space-y-3">
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-700">
          {(['good', 'better', 'best'] as const).map((tier) => (
            <button
              key={tier}
              onClick={() => onChange(tier)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all ${
                active === tier ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        {productMatch ? (
          <div className="space-y-2">
            <div
              className={`text-xs px-3 py-2 rounded-lg border ${
                TierLabels[active as 'good' | 'better' | 'best'].color
              } flex justify-between items-center shadow-sm`}
            >
              <span className="font-bold uppercase tracking-wider">
                {TierLabels[active as 'good' | 'better' | 'best'].label}
              </span>
              <span className="font-mono opacity-80 text-[10px] uppercase bg-black/20 px-1.5 py-0.5 rounded">
                {productMatch.manuf.name}
              </span>
            </div>

            <div className="px-1 text-sm font-bold text-white tracking-tight">{productMatch.prod.name}</div>

            <select
              value={type === 'roof' ? designState.roof.color : designState.siding.color}
              onChange={(e) => {
                const val = e.target.value;
                setDesignState((prev) => ({
                  ...prev,
                  [type]: { ...prev[type], color: val },
                }));
              }}
              className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-blue-500 outline-none"
            >
              {productMatch.prod.colors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="p-3 bg-red-900/20 border border-red-900/50 rounded-lg text-center">
            <p className="text-xs text-red-400 font-bold">No product configured for this tier.</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700"
          >
            <ArrowLeft size={16} />
            <span className="text-xs font-bold hidden md:inline">Back to Photos</span>
          </button>
          <div>
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Wand2 className="text-purple-500" size={20} /> Design Studio
            </h2>
          </div>
        </div>

        <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-800">
          <button
            onClick={() => setViewMode('studio')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${
              viewMode === 'studio' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wand2 size={14} /> Studio
          </button>
          <button
            onClick={() => setViewMode('gallery')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${
              viewMode === 'gallery' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutGrid size={14} /> Saved
          </button>
        </div>
      </div>

      {/* Content */}
      {viewMode === 'gallery' ? (
        <div className="flex-1 overflow-y-auto bg-slate-900 p-6 animate-in fade-in">
          <div className="max-w-6xl mx-auto">
            <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
              <LayoutGrid className="text-purple-500" /> Saved Designs
            </h3>
            {job.photos.map((photo) => {
              const photoViz =
                job.visualizations?.filter(
                  (v) => v.originalPhotoId === photo.id && (enableVideo || v.type !== 'video')
                ) || [];

              if (photoViz.length === 0) return null;

              return (
                <div key={photo.id} className="mb-10">
                  <div className="flex items-center gap-3 mb-4 border-b border-slate-800 pb-2">
                    <SmartImage src={photo.url} className="w-10 h-10 rounded object-cover opacity-60" />
                    <h4 className="text-slate-300 font-bold uppercase text-sm">{photo.label}</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {photoViz.map((viz) => (
                      <div
                        key={viz.id}
                        className="group relative bg-black rounded-lg overflow-hidden border border-slate-800 hover:border-purple-500 cursor-pointer transition-all shadow-lg flex flex-col"
                        onClick={() => {
                          setSelectedPhotoId(viz.originalPhotoId);
                          setInternalTab(viz.type as 'image' | 'video');
                          setViewMode('studio');
                        }}
                      >
                        <div className="aspect-[4/3] relative overflow-hidden bg-slate-900">
                          {viz.type === 'video' ? (
                            <div className="relative w-full h-full">
                              <video
                                src={viz.videoUrl || viz.generatedUrl}
                                className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                                muted
                                loop
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
                                <Play size={32} className="text-white opacity-60 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </div>
                          ) : (
                            <SmartImage
                              src={viz.generatedUrl}
                              className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                            />
                          )}
                          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownload(viz.generatedUrl, viz.type);
                              }}
                              className="p-1.5 bg-blue-600 text-white rounded hover:bg-blue-500"
                            >
                              <Download size={14} />
                            </button>
                            <button
                              onClick={(e) => handleDeleteViz(e, viz.id)}
                              className="p-1.5 bg-black/60 text-white rounded hover:bg-red-600"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="p-3 bg-slate-900 border-t border-slate-800 flex-1 flex flex-col justify-between">
                          <div className="space-y-1 mb-2">
                            {viz.type === 'video' && (
                              <div className="text-[10px] text-yellow-400 font-bold flex items-center gap-1">
                                <Film size={10} /> Lighting Video
                              </div>
                            )}
                            {viz.manufacturer && (
                              <div className="text-[10px] text-slate-300">
                                <span className="font-bold text-slate-500">Roof:</span> {viz.manufacturer} ({viz.color})
                              </div>
                            )}
                            {viz.sidingManufacturer && (
                              <div className="text-[10px] text-slate-300">
                                <span className="font-bold text-slate-500">Siding:</span> {viz.sidingManufacturer} ({viz.sidingColor})
                              </div>
                            )}
                            {viz.windowDescription && (
                              <div className="text-[10px] text-slate-300 truncate">
                                <span className="font-bold text-slate-500">Win:</span> {viz.windowDescription}
                              </div>
                            )}
                            {viz.doorDescription && (
                              <div className="text-[10px] text-slate-300 truncate">
                                <span className="font-bold text-slate-500">Door:</span> {viz.doorDescription}
                              </div>
                            )}
                            {viz.garageDescription && (
                              <div className="text-[10px] text-slate-300 truncate">
                                <span className="font-bold text-slate-500">Garage:</span> {viz.garageDescription}
                              </div>
                            )}
                            {viz.deckDescription && (
                              <div className="text-[10px] text-slate-300 truncate">
                                <span className="font-bold text-slate-500">Deck:</span> {viz.deckDescription}
                              </div>
                            )}
                            {viz.trimDescription && (
                              <div className="text-[10px] text-slate-300 truncate">
                                <span className="font-bold text-slate-500">Trim:</span> {viz.trimDescription}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Controls Sidebar */}
          <div className="w-full md:w-80 bg-slate-900 border-r border-slate-800 flex flex-col overflow-y-auto no-scrollbar z-10">
            
            {/* Guide/Tip Box */}
            <div className="p-4 pb-0">
              <div
                className={`${
                  activeTab === 'video'
                    ? 'bg-yellow-900/20 border-yellow-500/30'
                    : 'bg-purple-900/20 border-purple-500/30'
                } border p-3 rounded-xl`}
              >
                <h4
                  className={`${
                    activeTab === 'video' ? 'text-yellow-400' : 'text-purple-400'
                  } text-xs font-bold flex items-center gap-2 mb-1`}
                >
                  <Sparkles size={12} />{' '}
                  {activeTab === 'video' ? 'AI Lighting Video' : 'Re-imagine your home'}
                </h4>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {activeTab === 'video'
                    ? 'Generate a photorealistic video transitioning from Day to Night showing permanent holiday lighting.'
                    : 'Try different combinations of materials and colors to see what fits best.'}
                </p>
              </div>
            </div>

            {/* Mode Selector */}
            {enableVideo && (
              <div className="p-4 border-b border-slate-800">
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">
                  Visualization Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setInternalTab('image')}
                    className={`p-3 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                      activeTab === 'image'
                        ? 'bg-blue-600/10 border-blue-600 text-blue-400'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    <ImageIcon size={20} />
                    <span className="text-xs font-bold">Renovation</span>
                  </button>
                  <button
                    onClick={() => setInternalTab('video')}
                    className={`p-3 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                      activeTab === 'video'
                        ? 'bg-yellow-600/10 border-yellow-600 text-yellow-400'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    <Video size={20} />
                    <span className="text-xs font-bold">Lighting</span>
                  </button>
                </div>
              </div>
            )}

            {/* Photo Selector */}
            <div className="p-4 border-b border-slate-800">
              <label className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">
                Source Photo
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {job.photos
                  .filter((p) => p.url)
                  .map((photo) => (
                    <div
                      key={photo.id}
                      onClick={() => setSelectedPhotoId(photo.id)}
                      className={`relative w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                        selectedPhotoId === photo.id
                          ? 'border-purple-500 ring-2 ring-purple-500/20'
                          : 'border-slate-700 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <SmartImage src={photo.url} className="w-full h-full object-cover" />
                    </div>
                  ))}
              </div>
            </div>

            {/* Controls Content */}
            {activeTab === 'image' ? (
              <>
                {/* Control Tabs */}
                <div className="px-4 pt-4 pb-2">
                  <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                    <button
                      onClick={() => setActiveControlTab('essentials')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-all ${
                        activeControlTab === 'essentials'
                          ? 'bg-slate-800 text-white shadow-sm'
                          : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      Essentials
                    </button>
                    <button
                      onClick={() => setActiveControlTab('advanced')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-all ${
                        activeControlTab === 'advanced'
                          ? 'bg-slate-800 text-white shadow-sm'
                          : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      Advanced
                    </button>
                  </div>
                </div>

                {/* Control Forms */}
                <div className="p-4 space-y-6 flex-1">
                  {activeControlTab === 'essentials' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
                      <div>
                        <h3 className="text-xs font-bold text-purple-400 uppercase mb-3 flex items-center gap-2">
                          Roofing Options
                        </h3>
                        <TierSelector type="roof" active={activeRoofTier} onChange={setActiveRoofTier} />
                      </div>

                      <div>
                        <h3 className="text-xs font-bold text-blue-400 uppercase mb-3 flex items-center gap-2">
                          Siding Options
                        </h3>
                        <TierSelector type="siding" active={activeSidingTier} onChange={setActiveSidingTier} />
                      </div>
                    </div>
                  )}

                  {activeControlTab === 'advanced' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                      {/* Windows */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Grid3X3 size={10} /> Windows
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.windows.type}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                windows: { ...designState.windows, type: e.target.value },
                              })
                            }
                          >
                            <option value="">- Type -</option>
                            {WINDOW_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.windows.grid}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                windows: { ...designState.windows, grid: e.target.value },
                              })
                            }
                          >
                            <option value="">- Grid -</option>
                            {WINDOW_GRIDS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="col-span-2 p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.windows.color}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                windows: { ...designState.windows, color: e.target.value },
                              })
                            }
                          >
                            <option value="">- Color -</option>
                            {WINDOW_COLORS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Doors */}
                      <div className="space-y-2 pt-4 border-t border-slate-800">
                        <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <LayoutGrid size={10} /> Doors
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.doors.style}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                doors: { ...designState.doors, style: e.target.value },
                              })
                            }
                          >
                            <option value="">- Style -</option>
                            {DOOR_STYLES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.doors.glass}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                doors: { ...designState.doors, glass: e.target.value },
                              })
                            }
                          >
                            <option value="">- Glass -</option>
                            {DOOR_GLASS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="col-span-2 p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.doors.color}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                doors: { ...designState.doors, color: e.target.value },
                              })
                            }
                          >
                            <option value="">- Color -</option>
                            {DOOR_COLORS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Garage */}
                      <div className="space-y-2 pt-4 border-t border-slate-800">
                        <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <LayoutGrid size={10} /> Garage Doors
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.garage.style}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                garage: { ...designState.garage, style: e.target.value },
                              })
                            }
                          >
                            <option value="">- Style -</option>
                            {GARAGE_STYLES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.garage.color}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                garage: { ...designState.garage, color: e.target.value },
                              })
                            }
                          >
                            <option value="">- Color -</option>
                            {GARAGE_COLORS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Exterior Details */}
                      <div className="space-y-2 pt-4 border-t border-slate-800">
                        <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Sliders size={10} /> Exterior Details
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] text-slate-500 block mb-1">Shutters</label>
                            <select
                              className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                              value={designState.shutters.color}
                              onChange={(e) =>
                                setDesignState({ ...designState, shutters: { color: e.target.value } })
                              }
                            >
                              <option value="">- Color -</option>
                              {SHUTTER_COLORS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[9px] text-slate-500 block mb-1">Trim</label>
                            <select
                              className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                              value={designState.trim.color}
                              onChange={(e) =>
                                setDesignState({ ...designState, trim: { color: e.target.value } })
                              }
                            >
                              <option value="">- Color -</option>
                              {TRIM_COLORS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Deck / Patio */}
                      <div className="space-y-2 pt-4 border-t border-slate-800">
                        <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <LayoutGrid size={10} /> Deck / Patio
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className="col-span-2 p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.deck.material}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                deck: { ...designState.deck, material: e.target.value },
                              })
                            }
                          >
                            <option value="">- Material -</option>
                            {DECK_MATERIALS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.deck.railing}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                deck: { ...designState.deck, railing: e.target.value },
                              })
                            }
                          >
                            <option value="">- Railing -</option>
                            {DECK_RAILINGS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            className="p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={designState.deck.color}
                            onChange={(e) =>
                              setDesignState({
                                ...designState,
                                deck: { ...designState.deck, color: e.target.value },
                              })
                            }
                          >
                            <option value="">- Color -</option>
                            {DECK_COLORS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Custom Notes */}
                      <div className="space-y-2 pt-4 border-t border-slate-800">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Custom Requests</label>
                        <textarea
                          className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-xs text-white h-16"
                          placeholder="Describe any specific details..."
                          value={designState.customInstruction}
                          onChange={(e) =>
                            setDesignState((prev) => ({ ...prev, customInstruction: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              // Video Mode - Clean "Ready to Generate" Card
              <div className="p-4 flex-1 flex flex-col justify-center items-center text-center space-y-4">
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-6 max-w-xs">
                  <Zap size={48} className="text-yellow-500 mx-auto mb-3" />
                  <h4 className="text-yellow-400 font-bold mb-2">Ready to Generate</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Click the button below to create an AI-powered day-to-night transition video showcasing permanent holiday lighting on your home.
                  </p>
                </div>
              </div>
            )}

            {/* Generate Button */}
            <div className="p-4">
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className={`w-full py-4 rounded-xl font-bold text-white shadow-lg flex items-center justify-center gap-2 transition-all ${
                  isGenerating
                    ? 'bg-slate-700 cursor-not-allowed'
                    : activeTab === 'video'
                    ? 'bg-gradient-to-r from-yellow-600 to-orange-600 hover:scale-[1.02]'
                    : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:scale-[1.02]'
                }`}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="animate-spin" /> Processing...
                  </>
                ) : (
                  <>
                    {isLocked ? <Lock size={16} /> : <Wand2 size={16} />}{' '}
                    {activeTab === 'video' ? 'Generate Video' : 'Generate Design'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Panel: Preview Area */}
          <div className="flex-1 bg-black/50 relative flex items-center justify-center overflow-hidden">
            <div className="relative w-full h-full max-w-5xl p-4 flex flex-col">
              <div className="flex-1 relative rounded-xl overflow-hidden shadow-2xl bg-black border border-slate-800">
                
                {/* Status Badges */}
                {activeViz && !isGenerating && (
                  <div className="absolute top-4 right-4 z-30 bg-green-500/90 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-lg animate-in fade-in slide-in-from-top-2">
                    <Lock size={12} /> Auto-Saved
                  </div>
                )}
                {activeViz && !isGenerating && (
                  <button
                    onClick={() => handleDownload(activeViz.generatedUrl, activeViz.type)}
                    disabled={isDownloading}
                    className="absolute top-4 right-32 z-30 bg-blue-600/90 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-lg hover:bg-blue-500 transition-colors"
                  >
                    {isDownloading ? <Loader2 className="animate-spin" size={12} /> : <Download size={12} />} Download
                  </button>
                )}

                {/* Content Area */}
                {activeViz ? (
                  activeTab === 'video' ? (
                    // Video Preview
                    <div className="relative w-full h-full">
                      <video
                        src={activeViz.videoUrl || activeViz.generatedUrl}
                        controls
                        autoPlay
                        loop
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    // Image Before/After Slider
                    <div
                      ref={containerRef}
                      className="relative w-full h-full select-none cursor-ew-resize group touch-none"
                      onMouseDown={handleSliderInteraction}
                      onTouchMove={handleSliderInteraction}
                      onMouseMove={(e) => e.buttons === 1 && handleSliderInteraction(e)}
                      onDragStart={(e) => e.preventDefault()}
                    >
                      <div className="absolute inset-0 pointer-events-none">
                        <SmartImage
                          src={job.photos.find((p) => p.id === activeViz.originalPhotoId)?.url}
                          className="w-full h-full object-contain select-none"
                        />
                        <div className="absolute bottom-4 left-4 bg-black/70 text-white px-2 py-1 text-[10px] font-bold uppercase rounded backdrop-blur-sm pointer-events-none tracking-wider">
                          Original
                        </div>
                      </div>
                      <div
                        className="absolute inset-0 overflow-hidden pointer-events-none"
                        style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
                      >
                        <SmartImage
                          src={activeViz.generatedUrl}
                          className="w-full h-full object-contain select-none"
                        />
                        <div className="absolute bottom-4 right-4 bg-purple-600/90 text-white px-2 py-1 text-[10px] font-bold uppercase rounded backdrop-blur-sm pointer-events-none tracking-wider shadow-lg">
                          New Design
                        </div>
                      </div>
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white/80 shadow-[0_0_15px_rgba(0,0,0,0.5)] z-20 pointer-events-none"
                        style={{ left: `${sliderPosition}%` }}
                      >
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-xl flex items-center justify-center border-2 border-slate-200">
                          <Sliders size={16} className="text-slate-600 rotate-90" />
                        </div>
                      </div>
                    </div>
                  )
                ) : (
                  // Empty State
                  selectedPhotoId && (
                    <>
                      <SmartImage
                        src={job.photos.find((p) => p.id === selectedPhotoId)?.url}
                        className="w-full h-full object-contain opacity-50 blur-sm"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                          <Camera size={48} className="mx-auto text-slate-500 mb-2" />
                          <p className="text-slate-400 font-bold">
                            {activeTab === 'video' ? 'Ready to generate lighting video' : 'Select options and click Generate'}
                          </p>
                        </div>
                      </div>
                    </>
                  )
                )}

                {/* Loading Overlay */}
                {isGenerating && (
                  <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                    <Loader2 className={`animate-spin mb-4 ${activeTab === 'video' ? 'text-yellow-500' : 'text-purple-500'}`} size={48} />
                    <h3 className="text-xl font-bold text-white animate-pulse">{statusMessage}</h3>
                    <p className="text-slate-400 text-sm mt-2">
                      {activeTab === 'video' ? 'AI is creating your lighting video' : 'AI is processing architectural details'}
                    </p>
                  </div>
                )}
              </div>

              {/* History Thumbs */}
              {recentViz.length > 1 && (
                <div className="h-20 mt-4 flex gap-2 overflow-x-auto no-scrollbar">
                  {recentViz.map((v) => (
                    <div
                      key={v.id}
                      className={`w-20 h-20 rounded-lg border overflow-hidden flex-shrink-0 cursor-pointer transition-colors relative ${
                        v.id === activeViz?.id
                          ? 'border-purple-500 ring-1 ring-purple-500'
                          : 'border-slate-700 hover:border-white'
                      }`}
                    >
                      {v.type === 'video' ? (
                        <video src={v.videoUrl || v.generatedUrl} className="w-full h-full object-cover" muted />
                      ) : (
                        <SmartImage src={v.generatedUrl} className="w-full h-full object-cover" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
