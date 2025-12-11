
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { JobData } from '../../types';
import { User as UserIcon, MapPin, Loader2, LocateFixed, Phone, Mail, Calendar } from 'lucide-react';
import { StickyFooter } from '../StickyFooter';
import { triggerHaptic } from '../../utils/ui';
import { OfflineStorage } from '../../services/offlineStorage';
import { getWorkingApiKey, validateCustomKey } from '../../utils/apiKeyManager';

interface ProjectInfoStepProps {
    job: JobData;
    setJob: (job: JobData | null | ((prev: JobData | null) => JobData | null)) => void;
    onNext: () => void;
    googleScriptLoaded: boolean;
    mapsError: boolean;
    setSolarCoords: (coords: {lat: string, lon: string} | null) => void;
    fetchSolarData: (lat: string, lon: string) => void;
    localName: string;
    setLocalName: (val: string) => void;
    localAddress: string;
    setLocalAddress: (val: string) => void;
    localPhone: string;
    setLocalPhone: (val: string) => void;
    localEmail: string;
    setLocalEmail: (val: string) => void;
    commitLocalFields: () => void;
}

export const ProjectInfoStep: React.FC<ProjectInfoStepProps> = ({
    job, setJob, onNext, googleScriptLoaded, mapsError, 
    setSolarCoords, fetchSolarData,
    localName, setLocalName, localAddress, setLocalAddress,
    localPhone, setLocalPhone, localEmail, setLocalEmail,
    commitLocalFields
}) => {
    const addressInputRef = useRef<HTMLInputElement>(null);
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearchingFallback, setIsSearchingFallback] = useState(false);
    const searchTimeoutRef = useRef<number | null>(null);
    const [phoneError, setPhoneError] = useState(false);
    const [emailError, setEmailError] = useState(false);

    // Helper to Auto-Fetch Property Images
    const fetchPropertyImages = async (lat: number, lon: number) => {
        let apiKey = localStorage.getItem('ugo_custom_api_key');
        apiKey = validateCustomKey(apiKey);
        if (!apiKey) apiKey = getWorkingApiKey();

        if (!apiKey || !job) return;

        try {
            const satUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lon}&zoom=20&size=600x600&maptype=satellite&key=${apiKey}`;
            const resp = await fetch(satUrl);
            if (resp.ok) {
                const blob = await resp.blob();
                const id = Date.now().toString();
                const key = `${id}-sat`;
                await OfflineStorage.savePhoto(key, blob);
                
                setJob(prev => {
                    if (!prev) return null;
                    const hasSat = prev.photos.some(p => p.label === 'Satellite Overhead');
                    if (hasSat) return prev;
                    
                    return { ...prev, photos: [...prev.photos, {
                        id: id,
                        label: 'Satellite Overhead',
                        category: "Elevations" as any,
                        url: `offline:${key}`,
                        timestamp: Date.now(),
                        notes: 'Auto-generated from Google Maps'
                    }] }
                });
            }
        } catch (e) {
            console.error("Failed to auto-fetch property images", e);
        }
    };

    const handleFallbackSearch = useCallback((val: string) => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        if (val.length < 4) {
            setSearchResults([]);
            setIsSearchingFallback(false);
            return;
        }

        searchTimeoutRef.current = window.setTimeout(async () => {
            setIsSearchingFallback(true);
            try {
                // Using Nominatim for reliable address search without API keys
                const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&countrycodes=us&limit=5&addressdetails=1`);
                if (response.ok) {
                    const data = await response.json();
                    setSearchResults(data);
                }
            } catch (e) {
                console.error("Fallback search error", e);
            } finally {
                setIsSearchingFallback(false);
            }
        }, 600);
    }, []);

    const handleFallbackSelect = (result: any) => {
        const lat = parseFloat(result.lat);
        const lon = parseFloat(result.lon);
        
        setLocalAddress(result.display_name);
        setJob(prev => prev ? ({ ...prev, address: result.display_name }) : null);
        setSearchResults([]);
        
        // Trigger data fetches immediately upon selection
        setSolarCoords({ lat: lat.toString(), lon: lon.toString() });
        fetchSolarData(lat.toString(), lon.toString());
        fetchPropertyImages(lat, lon);
        triggerHaptic(10);
    };

    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert("Geolocation not supported.");
            return;
        }
        setIsSearchingFallback(true);
        navigator.geolocation.getCurrentPosition(async (position) => {
            const { latitude, longitude } = position.coords;
            setSolarCoords({ lat: latitude.toString(), lon: longitude.toString() });
            
            try {
                const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data && data.display_name) {
                        setLocalAddress(data.display_name);
                        setJob(prev => prev ? ({ ...prev, address: data.display_name }) : null);
                        fetchSolarData(latitude.toString(), longitude.toString());
                        fetchPropertyImages(latitude, longitude);
                    }
                }
            } catch (e) { console.warn("Reverse geocode failed"); }
            finally { setIsSearchingFallback(false); }
        });
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let val = e.target.value.replace(/\D/g, '');
        if (val.length > 10) val = val.slice(0, 10);
        if (val.length > 6) val = `(${val.slice(0,3)}) ${val.slice(3,6)}-${val.slice(6)}`;
        else if (val.length > 3) val = `(${val.slice(0,3)}) ${val.slice(3)}`;
        setLocalPhone(val);
        
        const digits = val.replace(/\D/g, '');
        setPhoneError(digits.length > 0 && digits.length < 10);
    };

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setLocalEmail(val);
        const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
        setEmailError(val.length > 0 && !isValid);
    };

    return (
        <div className="space-y-6 max-w-2xl mx-auto">
            <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <UserIcon className="text-blue-500" /> Customer Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="col-span-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Full Name <span className="text-red-500">*</span></label>
                        <input 
                            type="text" 
                            value={localName}
                            onChange={(e) => setLocalName(e.target.value)}
                            onBlur={() => setJob(prev => prev ? {...prev, customerName: localName} : null)}
                            className="w-full p-3 bg-slate-950 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-slate-600"
                            placeholder="e.g. John Doe"
                        />
                    </div>
                    <div className="col-span-1 md:col-span-2 relative">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Property Address <span className="text-red-500">*</span></label>
                        <div className="relative">
                            <MapPin className="absolute left-3 top-3 text-slate-500" size={18} />
                            <input 
                                ref={addressInputRef}
                                type="text" 
                                autoComplete="off"
                                value={localAddress}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setLocalAddress(val);
                                    // FORCE Fallback Logic: Always trigger internal search
                                    handleFallbackSearch(val);
                                }}
                                onBlur={() => setJob(prev => prev ? {...prev, address: localAddress} : null)}
                                className="w-full pl-10 pr-10 py-3 bg-slate-950 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-slate-600"
                                placeholder="Enter address manually..."
                            />
                            {isSearchingFallback && (
                                <div className="absolute right-3 top-3">
                                    <Loader2 className="animate-spin text-blue-500" size={18} />
                                </div>
                            )}
                            <button 
                                type="button"
                                onClick={handleUseCurrentLocation}
                                className="absolute right-3 top-3 text-slate-400 hover:text-blue-400 transition-colors"
                                title="Use GPS Location"
                            >
                                <LocateFixed size={18} />
                            </button>
                        </div>
                        
                        {/* Search Results Dropdown */}
                        {searchResults.length > 0 && (
                            <div className="absolute z-20 w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                                {searchResults.map((result: any, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleFallbackSelect(result)}
                                        className="w-full text-left p-3 hover:bg-slate-700 text-sm border-b border-slate-700 last:border-0 text-slate-200"
                                    >
                                        {result.display_name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Contact Info Row */}
                    <div className="relative">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Phone Number</label>
                        <div className="relative">
                            <Phone className="absolute left-3 top-3 text-slate-500" size={18} />
                            <input 
                                type="tel" 
                                value={localPhone}
                                onChange={handlePhoneChange}
                                onBlur={() => setJob(prev => prev ? {...prev, phone: localPhone} : null)}
                                className={`w-full pl-10 p-3 bg-slate-950 border ${phoneError ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-700'} text-white rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-slate-600`}
                                placeholder="(555) 123-4567"
                            />
                        </div>
                    </div>
                    <div className="relative">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Email Address</label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-3 text-slate-500" size={18} />
                            <input 
                                type="email" 
                                value={localEmail}
                                onChange={handleEmailChange}
                                onBlur={() => setJob(prev => prev ? {...prev, email: localEmail} : null)}
                                className={`w-full pl-10 p-3 bg-slate-950 border ${emailError ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-700'} text-white rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-slate-600`}
                                placeholder="client@email.com"
                            />
                        </div>
                    </div>

                    {/* Storm Date Row */}
                    <div className="col-span-1 md:col-span-2">
                        <label htmlFor="stormDate" className="block text-xs font-bold text-slate-400 uppercase mb-1">Date of Loss / Storm Date</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-3 text-slate-500 pointer-events-none" size={18} />
                            <input 
                                id="stormDate"
                                type="date" 
                                max={new Date().toISOString().split('T')[0]}
                                value={job.stormDate || ''}
                                onChange={(e) => setJob({...job, stormDate: e.target.value})}
                                onClick={(e) => {
                                    if ('showPicker' in HTMLInputElement.prototype) {
                                        try {
                                            (e.target as HTMLInputElement).showPicker();
                                        } catch (error) {}
                                    }
                                }}
                                className="w-full pl-10 p-3 bg-slate-950 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all [color-scheme:dark]"
                            />
                        </div>
                    </div>
                </div>
            </section>

            <StickyFooter 
                nextLabel="Start Field Inspection"
                onNext={() => {
                    commitLocalFields();
                    if (!localName || !localAddress) {
                        alert("Please enter Customer Name and Address.");
                        return;
                    }
                    onNext();
                }}
            />
        </div>
    );
};
