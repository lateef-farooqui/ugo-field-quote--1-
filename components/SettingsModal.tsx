
import React, { useState, useEffect } from 'react';
import { User, UserRole, PricingTier, PricingConfig } from '../types';
import { AuthService, ProjectService, StorageService } from '../services/firebaseBackend';
import { OfflineStorage } from '../services/offlineStorage';
import { useJob } from '../contexts/JobContext';
import { triggerHaptic } from '../utils/ui';
import { MASTER_PRODUCTS, MASTER_WINDOWS, ProductLine } from '../products';
import { firebaseConfig } from '../firebaseConfig';
import { APP_VERSION, BUILD_DATE } from '../constants';
import { 
    X, Settings, Key, Building, User as UserIcon, Users, DollarSign, Save, 
    Trash2, Loader2, CheckCircle2, Package, ChevronDown, ChevronRight, Tag, 
    ShieldAlert, Copy, Cloud, Terminal, Eye, EyeOff, ExternalLink, HelpCircle,
    Upload, Camera, Ruler, Layers, Hammer, Divide, PenTool, Grid3X3, AlertCircle, Globe, Zap, Info, ShieldCheck, RefreshCw, Power,
    Webhook, Send, VideoOff
} from 'lucide-react';

interface SettingsModalProps {
    onClose: () => void;
    user: User;
    setUser: (u: User) => void;
    onSolarRetry?: () => void;
}

// Default list matches constants.ts and Visualizer fallback
const DEFAULT_ENABLED_MANUFS = ['owens_corning', 'gaf', 'mastic'];

// Explicitly defined working URL for embeds as requested
const EMBED_BASE_URL = "https://copy-of-ugo-field-quote-637961649528.us-west1.run.app";

// Helper for Pricing Inputs
const PricingInput: React.FC<{ label: string, value: any, onChange: (v: number) => void, unit?: string }> = ({ label, value, onChange, unit }) => (
    <div className="flex flex-col">
        <label className="text-[10px] font-bold text-slate-500 uppercase mb-1">{label}</label>
        <div className="relative">
            <div className="absolute left-2 top-2.5 text-slate-500 text-xs">$</div>
            <input 
                type="number" 
                value={value || 0} 
                onChange={e => onChange(parseFloat(e.target.value))}
                className="w-full pl-5 pr-2 py-2 bg-slate-900 border border-slate-700 rounded text-white text-sm focus:ring-1 focus:ring-blue-500 outline-none"
            />
            {unit && <div className="absolute right-2 top-2.5 text-slate-500 text-[10px] uppercase font-bold">{unit}</div>}
        </div>
    </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, user, setUser, onSolarRetry }) => {
    const { job, updateCompany, updatePricing } = useJob();
    const [settingsTab, setSettingsTab] = useState<'pricing' | 'company' | 'profile' | 'team' | 'materials' | 'widget' | 'system'>('company');
    
    const [saveMessage, setSaveMessage] = useState<string | null>(null);
    
    // Widget Gen State
    const [forceDisableVideo, setForceDisableVideo] = useState(false);

    // Profile & Team State
    const [profileForm, setProfileForm] = useState({ firstName: user.firstName, lastName: user.lastName, photoURL: user.photoURL || '' });
    const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
    const [teamMembers, setTeamMembers] = useState<User[]>([]);
    const [isLoadingTeam, setIsLoadingTeam] = useState(false);
    const [inviteForm, setInviteForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'rep' as UserRole });
    const [isInviting, setIsInviting] = useState(false);
    
    // Upload States
    const [isUploadingLogo, setIsUploadingLogo] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    
    // Materials State
    const [expandedManufs, setExpandedManufs] = useState<string[]>([]);

    // Initialize state
    useEffect(() => {
        // Ensure defaults if missing
        if (job && !job.company.enabledManufacturers) {
            updateCompany({ enabledManufacturers: DEFAULT_ENABLED_MANUFS });
        }
    }, []);

    // Fetch Team when opening tab
    useEffect(() => {
        if (settingsTab === 'team' && user.companyId) {
            setIsLoadingTeam(true);
            AuthService.getTeamMembers(user.companyId)
              .then(members => setTeamMembers(members))
              .catch(console.error)
              .finally(() => setIsLoadingTeam(false));
        }
    }, [settingsTab, user.companyId]);

    const handleInviteUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsInviting(true);
        try {
            await AuthService.inviteUser(user, inviteForm);
            alert('User invited successfully!');
            setInviteForm({ firstName: '', lastName: '', email: '', password: '', role: 'rep' });
            const members = await AuthService.getTeamMembers(user.companyId);
            setTeamMembers(members);
        } catch (err: any) {
            console.error(err);
            alert('Error inviting user: ' + err.message);
        } finally {
            setIsInviting(false);
        }
    };

    const handleSaveSettings = async () => {
        triggerHaptic(10);
        setSaveMessage(null);

        try {
            if (settingsTab === 'profile') {
                await AuthService.updateUserProfile(user.id, {
                    firstName: profileForm.firstName,
                    lastName: profileForm.lastName,
                    photoURL: profileForm.photoURL
                });
                
                if (passwordForm.current && passwordForm.new) {
                    if (passwordForm.new !== passwordForm.confirm) throw new Error("New passwords do not match");
                    await AuthService.changePassword(passwordForm.current, passwordForm.new);
                    setPasswordForm({ current: '', new: '', confirm: '' });
                }
                
                const updatedUser = await AuthService.getUserProfile(user.id);
                setUser(updatedUser);
                setSaveMessage("Profile Updated");
                setTimeout(() => setSaveMessage(null), 3000);

            } else if (['pricing', 'company', 'materials'].includes(settingsTab)) {
                if (job) {
                    await AuthService.updateUserSettings(user.id, job.company, job.pricing);
                    setSaveMessage("Configuration Saved");
                    setTimeout(() => setSaveMessage(null), 3000);
                }
            }
        } catch (e: any) {
            console.error(e);
            alert("Error saving settings: " + e.message);
        }
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        
        setIsUploadingLogo(true);
        try {
            const path = `logos/${user.companyId}_${Date.now()}_logo.jpg`;
            const url = await StorageService.uploadFile(file, path);
            updateCompany({ logoUri: url });
        } catch (err: any) {
            console.error(err);
            alert("Logo upload failed: " + err.message);
        } finally {
            setIsUploadingLogo(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        
        setIsUploadingAvatar(true);
        try {
            const path = `avatars/${user.id}_${Date.now()}_avatar.jpg`;
            const url = await StorageService.uploadFile(file, path);
            setProfileForm(prev => ({ ...prev, photoURL: url }));
        } catch (err: any) {
            console.error(err);
            alert("Photo upload failed: " + err.message);
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const toggleManuf = (id: string) => {
        if (!job) return;
        const current = job.company.enabledManufacturers || [];
        const newSet = current.includes(id) 
            ? current.filter(m => m !== id)
            : [...current, id];
        updateCompany({ enabledManufacturers: newSet });
    };

    const toggleProduct = (prodId: string) => {
        if (!job) return;
        const currentSettings = job.company.productSettings || {};
        const isEnabled = currentSettings[prodId]?.enabled !== false;
        
        const newSettings = {
            ...currentSettings,
            [prodId]: {
                ...currentSettings[prodId],
                enabled: !isEnabled
            }
        };
        updateCompany({ productSettings: newSettings });
    };

    const setProductTier = (prodId: string, tier: PricingTier | '') => {
        if (!job) return;
        const currentSettings = job.company.productSettings || {};
        
        const newSettings = {
            ...currentSettings,
            [prodId]: {
                ...currentSettings[prodId],
                tier: tier === '' ? undefined : tier
            }
        };
        updateCompany({ productSettings: newSettings });
    };

    const copyEmbedCode = (isLighting: boolean) => {
        // Use the explicit working URL instead of dynamic location
        const params = new URLSearchParams();
        params.append('embedId', user.companyId);
        
        if (isLighting) {
            params.append('type', 'lighting');
        }
        
        if (forceDisableVideo) {
            params.append('light', '0');
        }
        
        const embedSrc = `${EMBED_BASE_URL}/?${params.toString()}`;
        
        const code = `<iframe src="${embedSrc}" width="100%" height="800" frameborder="0" allow="camera; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>`;
        navigator.clipboard.writeText(code);
        alert("Embed code copied to clipboard!");
    };

    const handleForceUpdate = async () => {
        if (!confirm("This will reload the app and clear the cache. Any unsaved changes on this screen may be lost. Continue?")) return;
        
        try {
            if ('serviceWorker' in navigator) {
                const registrations = await navigator.serviceWorker.getRegistrations();
                for (const registration of registrations) {
                    await registration.unregister();
                }
            }
            // Force reload from server, ignoring cache
            window.location.reload();
        } catch (e) {
            console.error("Force update failed", e);
            window.location.reload();
        }
    };

    const handleTestWebhook = async () => {
        const url = job?.company.leadWebhookUrl;
        if (!url) {
            alert("Please enter a webhook URL first.");
            return;
        }

        const testPayload = {
            recordId: 'TEST-RECORD-ID',
            customerName: 'Test Customer',
            address: '123 Test St, Test City, TS 12345',
            email: 'test@example.com',
            phone: '(555) 123-4567',
            source: 'test-button',
            timestamp: new Date().toISOString(),
            details: 'This is a test payload from the configuration screen.'
        };

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(testPayload)
            });

            if (response.ok) {
                alert("✅ Test sent! Check your CRM or Zapier history.");
            } else {
                alert(`⚠️ Webhook received error: ${response.status} ${response.statusText}`);
            }
        } catch (e: any) {
            console.error("Test webhook error:", e);
            alert("❌ Failed to send: " + e.message + "\n\nNote: If this is a CORS error, your webhook provider must allow requests from this domain.");
        }
    };

    return (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-800 w-full max-w-4xl h-[90vh] rounded-2xl shadow-2xl border border-slate-700 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                
                {/* Header */}
                <div className="flex justify-between items-center p-6 border-b border-slate-700 bg-slate-900">
                    <div className="flex items-center gap-3">
                        <Settings className="text-blue-500" size={24} />
                        <h2 className="text-xl font-bold text-white">Settings & Configuration</h2>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
                    {/* Sidebar / Top Nav Mobile */}
                    <div className="lg:w-64 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-700 flex flex-row lg:flex-col overflow-x-auto lg:overflow-y-auto no-scrollbar flex-shrink-0">
                        <div className="p-2 flex lg:flex-col gap-1">
                            <button onClick={() => setSettingsTab('company')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'company' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <Building size={16} /> Company
                            </button>
                            <button onClick={() => setSettingsTab('widget')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'widget' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <Globe size={16} /> Lead Widget
                            </button>
                            <button onClick={() => setSettingsTab('pricing')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'pricing' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <DollarSign size={16} /> Pricing Model
                            </button>
                            <button onClick={() => setSettingsTab('materials')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'materials' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <Package size={16} /> Materials
                            </button>
                            <button onClick={() => setSettingsTab('profile')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'profile' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <UserIcon size={16} /> Profile
                            </button>
                            <button onClick={() => setSettingsTab('team')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'team' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
                                <Users size={16} /> Team
                            </button>
                            <div className="lg:mt-auto pt-4 border-t border-slate-800 lg:border-t-0">
                                <button onClick={() => setSettingsTab('system')} className={`lg:w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${settingsTab === 'system' ? 'bg-red-900/30 text-red-400' : 'text-slate-500 hover:text-white hover:bg-slate-800/50'}`}>
                                    <ShieldCheck size={16} /> System Info
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Main Panel */}
                    <div className="flex-1 overflow-y-auto bg-slate-800 p-4 lg:p-8">
                        
                        {/* SYSTEM TAB */}
                        {settingsTab === 'system' && (
                            <div className="max-w-2xl">
                                <h3 className="text-lg font-bold text-white mb-4">System Status</h3>
                                <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 mb-6">
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                                            <span className="text-slate-400 text-sm">App Version</span>
                                            <span className="text-white font-mono font-bold">{APP_VERSION}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                                            <span className="text-slate-400 text-sm">Build Timestamp</span>
                                            <span className="text-white font-mono text-xs">{BUILD_DATE}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                                            <span className="text-slate-400 text-sm">User ID</span>
                                            <span className="text-slate-500 font-mono text-xs">{user.id}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-sm">Company ID</span>
                                            <span className="text-slate-500 font-mono text-xs">{user.companyId}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-slate-900 p-6 rounded-xl border border-slate-700">
                                    <h4 className="text-white font-bold mb-2 flex items-center gap-2">
                                        <RefreshCw size={18} className="text-blue-400"/> Troubleshooting
                                    </h4>
                                    <p className="text-sm text-slate-400 mb-4">
                                        If you are experiencing issues with the app or seeing outdated data, try forcing an update. This will clear the application cache and reload the latest version.
                                    </p>
                                    <button 
                                        onClick={handleForceUpdate}
                                        className="bg-blue-600 text-white px-6 py-3 rounded-lg font-bold text-sm hover:bg-blue-500 transition-colors flex items-center gap-2 w-full justify-center"
                                    >
                                        <Power size={16} /> Force Update & Reload
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* LEAD WIDGET TAB */}
                        {settingsTab === 'widget' && (
                            <div className="max-w-3xl space-y-8">
                                <div>
                                    <div className="flex justify-between items-start mb-6">
                                        <div>
                                            <h3 className="text-lg font-bold text-white mb-1">Lead Capture Widgets</h3>
                                            <p className="text-sm text-slate-400">Embed these tools on your website to capture leads automatically.</p>
                                        </div>
                                        
                                        {/* Force Disable Video Toggle */}
                                        <button 
                                            onClick={() => setForceDisableVideo(!forceDisableVideo)}
                                            className={`flex items-center gap-3 px-4 py-2 rounded-lg border transition-all ${forceDisableVideo ? 'bg-red-900/20 border-red-500/50 text-red-400' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'}`}
                                        >
                                            <div className={`w-4 h-4 rounded border flex items-center justify-center ${forceDisableVideo ? 'bg-red-500 border-red-500 text-white' : 'border-slate-500'}`}>
                                                {forceDisableVideo && <CheckCircle2 size={12} />}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <VideoOff size={16} />
                                                <span className="text-xs font-bold">Disable Video Features</span>
                                            </div>
                                        </button>
                                    </div>
                                    
                                    {/* General Widget */}
                                    <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 mb-6">
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400">
                                                <Globe size={20} />
                                            </div>
                                            <div>
                                                <h4 className="text-sm font-bold text-white uppercase">General Home Visualizer</h4>
                                                <p className="text-xs text-slate-500">Full exterior visualizer (Roof, Siding, Windows).</p>
                                            </div>
                                        </div>
                                        
                                        <div className="relative">
                                            <pre className="bg-black p-4 rounded-lg text-xs font-mono text-green-400 overflow-x-auto whitespace-pre-wrap break-all border border-slate-800">
                                                {`<iframe src="${EMBED_BASE_URL}/?embedId=${user.companyId}${forceDisableVideo ? '&light=0' : ''}" width="100%" height="800" frameborder="0" allow="camera; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>`}
                                            </pre>
                                            <button 
                                                onClick={() => copyEmbedCode(false)}
                                                className="absolute top-2 right-2 p-2 bg-slate-800 text-white rounded hover:bg-slate-700 transition-colors border border-slate-600"
                                                title="Copy Code"
                                            >
                                                <Copy size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Lighting Widget */}
                                    {user.lightingEnabled && (
                                        <div className="bg-slate-900 p-6 rounded-xl border border-slate-700">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="p-2 bg-yellow-500/10 rounded-lg text-yellow-400">
                                                    <Zap size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white uppercase">Lighting Visualizer Only</h4>
                                                    <p className="text-xs text-slate-500">Specialized mode for holiday & architectural lighting.</p>
                                                </div>
                                            </div>
                                            
                                            <div className="relative">
                                                <pre className="bg-black p-4 rounded-lg text-xs font-mono text-green-400 overflow-x-auto whitespace-pre-wrap break-all border border-slate-800">
                                                    {`<iframe src="${EMBED_BASE_URL}/?embedId=${user.companyId}&type=lighting${forceDisableVideo ? '&light=0' : ''}" width="100%" height="800" frameborder="0" allow="camera; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>`}
                                                </pre>
                                                <button 
                                                    onClick={() => copyEmbedCode(true)}
                                                    className="absolute top-2 right-2 p-2 bg-slate-800 text-white rounded hover:bg-slate-700 transition-colors border border-slate-600"
                                                    title="Copy Code"
                                                >
                                                    <Copy size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    
                                    <div className="mt-6 p-4 bg-blue-900/20 border border-blue-900/50 rounded-lg flex gap-3 items-start">
                                        <Info className="text-blue-400 mt-0.5 flex-shrink-0" size={16} />
                                        <div className="text-xs text-blue-200 leading-relaxed">
                                            <strong>How it works:</strong> All leads generated via these widgets will appear in your dashboard with a "Lead" status. Visitors can upload photos, visualize their home, and request a quote instantly.
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* PRICING TAB */}
                        {settingsTab === 'pricing' && job && (
                            <div className="max-w-4xl space-y-8">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h3 className="text-lg font-bold text-white mb-1">Pricing Model</h3>
                                        <p className="text-sm text-slate-400">Configure global rates and material costs.</p>
                                    </div>
                                    <button onClick={handleSaveSettings} className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-green-700">
                                        <Save size={16} /> Save Changes
                                    </button>
                                </div>

                                {/* Global Parameters */}
                                <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-blue-400 mb-4 flex items-center gap-2"><DollarSign size={16}/> Global Parameters</h4>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <PricingInput label="Base Labor (per sq)" value={job.pricing.laborPerSq} onChange={v => updatePricing('laborPerSq', '', v)} unit="/SQ" />
                                        <PricingInput label="Waste Factor" value={job.pricing.wasteFactor} onChange={v => updatePricing('wasteFactor', '', v)} unit="%" />
                                        <PricingInput label="Profit Margin" value={job.pricing.profitMargin} onChange={v => updatePricing('profitMargin', '', v)} unit="%" />
                                        <PricingInput label="Story Charge" value={job.pricing.surcharges.story} onChange={v => updatePricing('surcharges', 'story', v)} unit="/SQ" />
                                        <PricingInput label="Steep Charge" value={job.pricing.surcharges.steep} onChange={v => updatePricing('surcharges', 'steep', v)} unit="/SQ" />
                                    </div>
                                </div>

                                {/* Shingles */}
                                <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-orange-400 mb-4 flex items-center gap-2"><Layers size={16}/> Shingle Tiers (Material Cost)</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {['good', 'better', 'best'].map((tier) => (
                                            <div key={tier} className="bg-slate-800 p-3 rounded border border-slate-600">
                                                <div className="text-xs font-bold text-slate-400 uppercase mb-2 text-center">{tier} Tier</div>
                                                <div className="space-y-2">
                                                    <input 
                                                        value={(job.pricing.shingles as any)[tier].name}
                                                        onChange={e => updatePricing('shingles', tier, { name: e.target.value })}
                                                        className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-xs text-white mb-2"
                                                        placeholder="Product Name"
                                                    />
                                                    <PricingInput label="Price Per Sq" value={(job.pricing.shingles as any)[tier].pricePerSq} onChange={v => updatePricing('shingles', tier, { pricePerSq: v })} unit="/SQ" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Siding */}
                                <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-yellow-400 mb-4 flex items-center gap-2"><Layers size={16}/> Siding Rates</h4>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <PricingInput label="Vinyl Material" value={job.pricing.siding?.vinylMaterial} onChange={v => updatePricing('siding', 'vinylMaterial', v)} unit="/SQ" />
                                        <PricingInput label="Vinyl Labor" value={job.pricing.siding?.laborVinyl} onChange={v => updatePricing('siding', 'laborVinyl', v)} unit="/SQ" />
                                        <PricingInput label="Hardie Material" value={job.pricing.siding?.hardieMaterial} onChange={v => updatePricing('siding', 'hardieMaterial', v)} unit="/SQ" />
                                        <PricingInput label="Hardie Labor" value={job.pricing.siding?.laborHardie} onChange={v => updatePricing('siding', 'laborHardie', v)} unit="/SQ" />
                                        <PricingInput label="Corner Post" value={job.pricing.siding?.cornerPost} onChange={v => updatePricing('siding', 'cornerPost', v)} unit="/Pc" />
                                        <PricingInput label="J-Channel" value={job.pricing.siding?.jChannel} onChange={v => updatePricing('siding', 'jChannel', v)} unit="/Pc" />
                                        <PricingInput label="Starter" value={job.pricing.siding?.starter} onChange={v => updatePricing('siding', 'starter', v)} unit="/Pc" />
                                        <PricingInput label="House Wrap" value={job.pricing.siding?.houseWrap} onChange={v => updatePricing('siding', 'houseWrap', v)} unit="/SQ" />
                                    </div>
                                </div>

                                {/* Windows Catalog */}
                                <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-blue-400 mb-4 flex items-center gap-2"><Grid3X3 size={16}/> Window Catalog Pricing</h4>
                                    <div className="mb-4 p-3 bg-blue-900/20 border border-blue-900/50 rounded-lg text-xs text-blue-200">
                                        Set the base material price for a standard double-hung window. The system automatically calculates modifiers for size (Small x0.7, Large x1.5, Slider x2.5).
                                    </div>
                                    <PricingInput label="Installation Labor (Base)" value={job.pricing.windows?.installLabor} onChange={v => updatePricing('windows', 'installLabor', v)} unit="/Unit" />
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                                        {MASTER_WINDOWS.map(manuf => (
                                            manuf.products.map(prod => (
                                                <div key={prod.id} className="flex justify-between items-center bg-slate-800 p-2 rounded border border-slate-700">
                                                    <div className="text-xs">
                                                        <div className="font-bold text-slate-300">{manuf.name}</div>
                                                        <div className="text-slate-500">{prod.name}</div>
                                                    </div>
                                                    <div className="w-24">
                                                        <PricingInput 
                                                            label="" 
                                                            value={job.pricing.windowCatalogPrices?.[prod.id]} 
                                                            onChange={v => updatePricing('windowCatalogPrices', prod.id, v)} 
                                                            unit="" 
                                                        />
                                                    </div>
                                                </div>
                                            ))
                                        ))}
                                    </div>
                                </div>

                                {/* Exterior (Paint & Deck) */}
                                <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-purple-400 mb-4 flex items-center gap-2"><Hammer size={16}/> Exterior Trades</h4>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <PricingInput label="Paint Body (Labor)" value={job.pricing.paint?.bodyLabor} onChange={v => updatePricing('paint', 'bodyLabor', v)} unit="/SF" />
                                        <PricingInput label="Paint Body (Mat)" value={job.pricing.paint?.bodyMaterial} onChange={v => updatePricing('paint', 'bodyMaterial', v)} unit="/SF" />
                                        <PricingInput label="Deck Treated" value={job.pricing.deck?.treatedWood} onChange={v => updatePricing('deck', 'treatedWood', v)} unit="/SF" />
                                        <PricingInput label="Deck Composite" value={job.pricing.deck?.composite} onChange={v => updatePricing('deck', 'composite', v)} unit="/SF" />
                                        <PricingInput label="Deck Labor" value={job.pricing.deck?.laborPerSq} onChange={v => updatePricing('deck', 'laborPerSq', v)} unit="/SF" />
                                    </div>
                                </div>

                                {/* Linear & Accessories */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                        <h4 className="text-sm font-bold text-slate-300 mb-4 flex items-center gap-2"><Ruler size={16}/> Linear Rates (Labor+Mat)</h4>
                                        <div className="grid grid-cols-2 gap-3">
                                            {Object.entries(job.pricing.linear).map(([k, v]) => (
                                                <PricingInput key={k} label={k} value={v} onChange={(val) => updatePricing('linear', k, val)} unit="/LF" />
                                            ))}
                                        </div>
                                    </div>
                                    <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                                        <h4 className="text-sm font-bold text-slate-300 mb-4 flex items-center gap-2"><Package size={16}/> Accessory Units</h4>
                                        <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                                            {Object.entries(job.pricing.accessories).map(([k, v]) => (
                                                <PricingInput key={k} label={k.replace(/([A-Z])/g, ' $1')} value={v} onChange={(val) => updatePricing('accessories', k, val)} unit="/Ea" />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* COMPANY TAB */}
                        {settingsTab === 'company' && (
                            <div className="max-w-2xl">
                                <h3 className="text-lg font-bold text-white mb-4">Company Profile</h3>
                                <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 text-center">
                                    <div className="w-24 h-24 bg-slate-800 rounded-lg mx-auto mb-4 flex items-center justify-center border-2 border-dashed border-slate-600 relative overflow-hidden group">
                                        {job?.company.logoUri ? (
                                            <img src={job.company.logoUri} className="w-full h-full object-contain" />
                                        ) : (
                                            <Upload className="text-slate-500" />
                                        )}
                                        <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={handleLogoUpload} />
                                    </div>
                                    <p className="text-sm text-slate-400">Upload Company Logo</p>
                                </div>
                                <div className="mt-6 space-y-4">
                                    <input 
                                        value={job?.company.name} 
                                        onChange={e => updateCompany({ name: e.target.value })}
                                        placeholder="Company Name"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    <input 
                                        value={job?.company.address} 
                                        onChange={e => updateCompany({ address: e.target.value })}
                                        placeholder="Address"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    <input 
                                        value={job?.company.cityStateZip} 
                                        onChange={e => updateCompany({ cityStateZip: e.target.value })}
                                        placeholder="City, State Zip"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    <input 
                                        value={job?.company.phone} 
                                        onChange={e => updateCompany({ phone: e.target.value })}
                                        placeholder="Phone Number"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    <input 
                                        value={job?.company.email} 
                                        onChange={e => updateCompany({ email: e.target.value })}
                                        placeholder="Email Address"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    <input 
                                        value={job?.company.website} 
                                        onChange={e => updateCompany({ website: e.target.value })}
                                        placeholder="Website URL"
                                        className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-white"
                                    />
                                    
                                    {/* Webhook Configuration */}
                                    <div className="pt-4 border-t border-slate-700 mt-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Webhook size={16} className="text-purple-400" />
                                            <label className="text-sm font-bold text-white uppercase">Integrations</label>
                                        </div>
                                        <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700 mb-2">
                                            <p className="text-xs text-slate-400 leading-relaxed mb-2">
                                                Automatically send new lead data to your CRM (Zapier, HighLevel, Make) when contact info is captured.
                                            </p>
                                            <div className="flex gap-2">
                                                <input 
                                                    value={job?.company.leadWebhookUrl || ''} 
                                                    onChange={e => updateCompany({ leadWebhookUrl: e.target.value })}
                                                    placeholder="https://hooks.zapier.com/..."
                                                    className="flex-1 p-2 bg-slate-950 border border-slate-600 rounded text-xs text-white font-mono placeholder-slate-600"
                                                />
                                                <button 
                                                    onClick={handleTestWebhook}
                                                    className="bg-purple-600 hover:bg-purple-500 text-white px-3 py-1 rounded text-xs font-bold flex items-center gap-1 transition-colors"
                                                    title="Send Test Data"
                                                >
                                                    <Send size={12} /> Test
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <button onClick={handleSaveSettings} className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold mt-4">Save Company Info</button>
                                </div>
                            </div>
                        )}

                        {/* PROFILE TAB */}
                        {settingsTab === 'profile' && (
                            <div className="max-w-2xl space-y-6">
                                <div>
                                    <h3 className="text-lg font-bold text-white mb-4">Your Profile</h3>
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="w-20 h-20 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden border-2 border-slate-600 relative group">
                                            {profileForm.photoURL ? (
                                                <img src={profileForm.photoURL} className="w-full h-full object-cover" />
                                            ) : (
                                                <UserIcon size={32} className="text-slate-400" />
                                            )}
                                            <label className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                                                {isUploadingAvatar ? <Loader2 className="animate-spin text-white" /> : <Camera className="text-white" size={20} />}
                                                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                                            </label>
                                        </div>
                                        <div>
                                            <div className="font-bold text-white text-lg">{user.firstName} {user.lastName}</div>
                                            <div className="text-sm text-slate-400">{user.email}</div>
                                            <div className="text-xs bg-slate-700 px-2 py-0.5 rounded inline-block mt-1 text-slate-300 uppercase font-bold">{user.role}</div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">First Name</label>
                                            <input 
                                                value={profileForm.firstName}
                                                onChange={e => setProfileForm({...profileForm, firstName: e.target.value})}
                                                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Last Name</label>
                                            <input 
                                                value={profileForm.lastName}
                                                onChange={e => setProfileForm({...profileForm, lastName: e.target.value})}
                                                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
                                            />
                                        </div>
                                    </div>

                                    <div className="border-t border-slate-700 pt-4 mt-6">
                                        <h4 className="text-sm font-bold text-white mb-4">Change Password</h4>
                                        <div className="space-y-3">
                                            <input 
                                                type="password"
                                                placeholder="Current Password"
                                                value={passwordForm.current}
                                                onChange={e => setPasswordForm({...passwordForm, current: e.target.value})}
                                                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
                                            />
                                            <input 
                                                type="password"
                                                placeholder="New Password"
                                                value={passwordForm.new}
                                                onChange={e => setPasswordForm({...passwordForm, new: e.target.value})}
                                                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
                                            />
                                            <input 
                                                type="password"
                                                placeholder="Confirm New Password"
                                                value={passwordForm.confirm}
                                                onChange={e => setPasswordForm({...passwordForm, confirm: e.target.value})}
                                                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-6 flex justify-end">
                                        <button 
                                            onClick={handleSaveSettings}
                                            className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors"
                                        >
                                            Save Profile
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* MATERIALS CONFIG TAB */}
                        {settingsTab === 'materials' && (
                            <div className="max-w-3xl">
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-white">Product Catalog</h3>
                                        <p className="text-sm text-slate-400">Enable manufacturers and products for your team.</p>
                                    </div>
                                    <button onClick={handleSaveSettings} className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-green-700">
                                        <Save size={16} /> Save Changes
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    {MASTER_PRODUCTS.map(manuf => {
                                        const isEnabled = (job?.company.enabledManufacturers || []).includes(manuf.id);
                                        const isExpanded = expandedManufs.includes(manuf.id);
                                        
                                        return (
                                            <div key={manuf.id} className={`border rounded-xl overflow-hidden transition-all ${isEnabled ? 'border-slate-600 bg-slate-800' : 'border-slate-800 bg-slate-900/50 opacity-75'}`}>
                                                <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-700/50" onClick={() => setExpandedManufs(prev => prev.includes(manuf.id) ? prev.filter(id => id !== manuf.id) : [...prev, manuf.id])}>
                                                    <div className="flex items-center gap-4">
                                                        <div 
                                                            onClick={(e) => { e.stopPropagation(); toggleManuf(manuf.id); }}
                                                            className={`w-10 h-6 rounded-full p-1 cursor-pointer transition-colors ${isEnabled ? 'bg-green-500' : 'bg-slate-600'}`}
                                                        >
                                                            <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${isEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                                                        </div>
                                                        <span className={`font-bold ${isEnabled ? 'text-white' : 'text-slate-400'}`}>{manuf.name}</span>
                                                        <span className="text-[10px] uppercase bg-slate-900 text-slate-500 px-2 py-0.5 rounded font-bold">{manuf.type}</span>
                                                    </div>
                                                    <ChevronDown size={20} className={`text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                                </div>
                                                
                                                {isExpanded && isEnabled && (
                                                    <div className="bg-slate-900/50 p-4 border-t border-slate-700 space-y-2">
                                                        {manuf.products.map(prod => {
                                                            const prodSettings = job?.company.productSettings?.[prod.id];
                                                            const isProdEnabled = prodSettings?.enabled !== false;
                                                            
                                                            return (
                                                                <div key={prod.id} className="flex items-center justify-between p-2 rounded hover:bg-slate-800 transition-colors">
                                                                    <div className="flex items-center gap-3">
                                                                        <button 
                                                                            onClick={() => toggleProduct(prod.id)}
                                                                            className={`w-4 h-4 border rounded flex items-center justify-center ${isProdEnabled ? 'bg-blue-600 border-blue-600' : 'border-slate-500'}`}
                                                                        >
                                                                            {isProdEnabled && <CheckCircle2 size={12} className="text-white" />}
                                                                        </button>
                                                                        <span className={`text-sm ${isProdEnabled ? 'text-slate-200' : 'text-slate-500'}`}>{prod.name}</span>
                                                                    </div>
                                                                    
                                                                    {/* Tier Selector */}
                                                                    {isProdEnabled && (
                                                                        <select
                                                                            value={prodSettings?.tier || ''}
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            onChange={(e) => setProductTier(prod.id, e.target.value as PricingTier | '')}
                                                                            className={`text-[10px] py-1 px-2 rounded uppercase font-bold outline-none border focus:ring-1 focus:ring-blue-500 cursor-pointer transition-colors
                                                                                ${prodSettings?.tier === 'good' ? 'bg-slate-700 text-slate-200 border-slate-600' :
                                                                                  prodSettings?.tier === 'better' ? 'bg-blue-900/30 text-blue-300 border-blue-800' :
                                                                                  prodSettings?.tier === 'best' ? 'bg-yellow-900/30 text-yellow-300 border-yellow-800' :
                                                                                  'bg-slate-950 text-slate-500 border-slate-700'
                                                                                }`}
                                                                        >
                                                                            <option value="">- Assign Tier -</option>
                                                                            <option value="good">Good</option>
                                                                            <option value="better">Better</option>
                                                                            <option value="best">Best</option>
                                                                        </select>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* TEAM TAB */}
                        {settingsTab === 'team' && (
                            <div className="max-w-3xl">
                                <h3 className="text-lg font-bold text-white mb-4">Team Management</h3>
                                <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden mb-8">
                                    {isLoadingTeam ? (
                                        <div className="p-8 text-center"><Loader2 className="animate-spin inline text-blue-500" /></div>
                                    ) : (
                                        <table className="w-full text-left text-sm text-slate-300">
                                            <thead className="bg-slate-950 text-slate-500 font-bold uppercase text-xs">
                                                <tr>
                                                    <th className="px-6 py-3">Name</th>
                                                    <th className="px-6 py-3">Email</th>
                                                    <th className="px-6 py-3">Role</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800">
                                                {teamMembers.map(m => (
                                                    <tr key={m.id}>
                                                        <td className="px-6 py-3 font-medium text-white">{m.firstName} {m.lastName}</td>
                                                        <td className="px-6 py-3">{m.email}</td>
                                                        <td className="px-6 py-3 uppercase text-xs font-bold">{m.role}</td>
                                                    </tr>
                                                ))}
                                                {teamMembers.length === 0 && (
                                                    <tr><td colSpan={3} className="p-6 text-center text-slate-500">No other team members found.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}
                                </div>

                                <div className="bg-slate-900 p-6 rounded-xl border border-slate-700">
                                    <h4 className="font-bold text-white mb-4">Invite New Member</h4>
                                    <form onSubmit={handleInviteUser} className="grid grid-cols-2 gap-4">
                                        <input 
                                            placeholder="First Name" 
                                            value={inviteForm.firstName}
                                            onChange={e => setInviteForm({...inviteForm, firstName: e.target.value})}
                                            className="p-3 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                            required
                                        />
                                        <input 
                                            placeholder="Last Name" 
                                            value={inviteForm.lastName}
                                            onChange={e => setInviteForm({...inviteForm, lastName: e.target.value})}
                                            className="p-3 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                            required
                                        />
                                        <input 
                                            type="email" 
                                            placeholder="Email Address" 
                                            value={inviteForm.email}
                                            onChange={e => setInviteForm({...inviteForm, email: e.target.value})}
                                            className="col-span-2 p-3 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                            required
                                        />
                                        <input 
                                            type="password"
                                            placeholder="Temporary Password" 
                                            value={inviteForm.password}
                                            onChange={e => setInviteForm({...inviteForm, password: e.target.value})}
                                            className="col-span-2 p-3 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                            required
                                            minLength={6}
                                        />
                                        <button 
                                            type="submit"
                                            disabled={isInviting}
                                            className="col-span-2 bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors disabled:opacity-50"
                                        >
                                            {isInviting ? 'Sending Invite...' : 'Send Invitation'}
                                        </button>
                                    </form>
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            </div>
            
            {saveMessage && (
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-green-600 text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-2 animate-in slide-in-from-bottom-5 fade-in">
                    <CheckCircle2 size={20} />
                    <span className="font-bold">{saveMessage}</span>
                </div>
            )}
        </div>
    );
};
