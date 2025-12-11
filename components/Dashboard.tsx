
import React, { useEffect, useState } from 'react';
import { ProjectService } from '../services/firebaseBackend';
import { User, ProjectMetadata, JobData, JobStatus, ActivityLogEntry } from '../types';
import { 
    Home, Wand2, FileText, User as UserIcon, 
    Search, Settings, LogOut, Loader2, ChevronRight,
    LayoutDashboard, Trash2, Check, X, Plus, Filter,
    Calendar, DollarSign, Zap, Globe, ExternalLink
} from 'lucide-react';
import { SmartImage } from './SmartImage';

// Explicitly defined working URL for embeds to ensure consistency with SettingsModal
const EMBED_BASE_URL = "https://copy-of-ugo-field-quote-637961649528.us-west1.run.app";

interface DashboardProps {
    user: User;
    onOpenProject: (job: JobData) => void;
    onCreateProject: () => void;
    onOpenSettings: () => void;
    onLogout: () => void;
}

type DashboardFilter = 'ALL' | 'VISUALIZER' | 'QUOTES' | 'LEADS';

export const Dashboard: React.FC<DashboardProps> = ({ user, onOpenProject, onCreateProject, onOpenSettings, onLogout }) => {
    const [projects, setProjects] = useState<(ProjectMetadata & { activityLog?: ActivityLogEntry[] })[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState<DashboardFilter>('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    
    // Delete State
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const getLeadSourceType = (
  project: ProjectMetadata & { activityLog?: ActivityLogEntry[] }
): 'lighting' | 'website' | 'manual' => {
  const raw = (project.leadSource || '').toLowerCase().trim();

  // Robust match
  if (raw.includes('light')) return 'lighting';
  if (raw.includes('web')) return 'website';
  if (raw === 'manual') return 'manual';

  // Legacy heuristics
  const name = (project.customerName || '').toLowerCase();
  if (name.includes('lighting lead')) return 'lighting';
  if (name.includes('website lead')) return 'website';

  // As a last resort, treat as manual
  return 'manual';
};

    useEffect(() => {
        if (user && user.id) {
            loadProjects();
        }
    }, [user.id]);

    const loadProjects = async () => {
        setIsLoading(true);
        try {
            const data = await ProjectService.getAll(user);
            setProjects(data);
        } catch (error) {
            console.error("Failed to load projects:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpen = async (id: string) => {
        if (deletingId) return; // Prevent opening if in delete mode
        const fullJob = await ProjectService.getById(id);
        if (fullJob) onOpenProject(fullJob);
    };

    const handleDeletePrompt = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setDeletingId(id);
    };

    const handleDeleteCancel = (e: React.MouseEvent) => {
        e.stopPropagation();
        setDeletingId(null);
    };

    const handleDeleteConfirm = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setIsDeleting(true);
        try {
            await ProjectService.delete(id);
            setProjects(prev => prev.filter(p => p.id !== id));
        } catch (error) {
            alert("Failed to delete project");
            console.error(error);
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>, id: string) => {
        e.stopPropagation();
        const newStatus = e.target.value as JobStatus;
        
        // Optimistic update
        setProjects(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
        
        try {
            await ProjectService.updateStatus(id, newStatus);
        } catch (error) {
            console.error("Failed to update status", error);
            // Revert on failure
            loadProjects();
        }
    };

    const handlePreviewPage = (pageType: 'roofing' | 'lighting') => {
        // Construct URL for the capture page using the fixed production URL
        // This ensures the preview matches the embed code given to users
        const params = new URLSearchParams();
        params.append('embedId', user.companyId);
        
        if (pageType === 'lighting') {
            params.append('type', 'lighting');
        }
        
        window.open(`${EMBED_BASE_URL}/?${params.toString()}`, '_blank');
    };

    const filteredProjects = projects.filter(p => {
        const matchesSearch = (p.customerName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                              (p.address || '').toLowerCase().includes(searchTerm.toLowerCase());
        
        let matchesFilter = true;
        if (filter === 'QUOTES') {
            matchesFilter = p.status === JobStatus.QUOTED || p.status === JobStatus.WON;
        } else if (filter === 'LEADS') {
            matchesFilter = p.status === JobStatus.DRAFT;
        } else if (filter === 'VISUALIZER') {
            matchesFilter = true; // In real app, filter by 'hasVisualizations' or similar if needed
        }

        return matchesSearch && matchesFilter;
    });

    const activeProjectCount = projects.length;
    const wonCount = projects.filter(p => p.status === JobStatus.WON || p.status === JobStatus.SIGNED).length;

    // Helper for filter tab style
    const getTabClass = (f: DashboardFilter) => 
        `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all border ${
            filter === f 
            ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-900/20' 
            : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200'
        }`;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-500/30">
            {/* Background Texture */}
            <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black pointer-events-none" />

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                
                {/* Header Row */}
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="bg-yellow-400 text-slate-950 px-2 py-0.5 rounded text-xs font-black tracking-tighter transform -rotate-3">UGO</div>
                            <h1 className="text-xl font-bold tracking-tight text-white">Dashboard</h1>
                        </div>
                        <p className="text-slate-400 text-xs">Welcome back, {user.firstName}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Preview Buttons for Capture Pages */}
                        <div className="hidden md:flex items-center gap-2 mr-2">
                            <button 
                                onClick={() => handlePreviewPage('roofing')}
                                className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/50 rounded-lg transition-all text-slate-400 hover:text-blue-400 text-xs font-medium"
                                title="Preview Roofing Page"
                            >
                                <Globe size={14} />
                                <span>Roofing Page</span>
                                <ExternalLink size={12} />
                            </button>
                            {user.lightingEnabled && (
                                <button 
                                    onClick={() => handlePreviewPage('lighting')}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-yellow-500/50 rounded-lg transition-all text-slate-400 hover:text-yellow-400 text-xs font-medium"
                                    title="Preview Lighting Page"
                                >
                                    <Zap size={14} />
                                    <span>Lighting Page</span>
                                    <ExternalLink size={12} />
                                </button>
                            )}
                        </div>
                        
                        <button onClick={onOpenSettings} className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-xl transition-all text-slate-400 hover:text-white" title="Settings">
                            <Settings size={18} />
                        </button>
                        <button onClick={onLogout} className="p-2.5 bg-slate-900 hover:bg-red-900/20 border border-slate-800 hover:border-red-900/50 rounded-xl transition-all text-slate-400 hover:text-red-400" title="Sign Out">
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-4 rounded-2xl border border-slate-700/50 shadow-sm relative overflow-hidden group">
                        <div className="absolute right-0 top-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity"><LayoutDashboard size={40}/></div>
                        <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Total Jobs</div>
                        <div className="text-2xl font-white font-black">{activeProjectCount}</div>
                    </div>
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-4 rounded-2xl border border-slate-700/50 shadow-sm relative overflow-hidden group">
                        <div className="absolute right-0 top-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity"><DollarSign size={40}/></div>
                        <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Est. Revenue</div>
                        <div className="text-2xl font-white font-black text-green-400">${(wonCount * 15000 / 1000).toFixed(1)}k</div>
                    </div>
                    {/* Placeholder Stats */}
                    <div className="hidden md:block bg-gradient-to-br from-slate-800 to-slate-900 p-4 rounded-2xl border border-slate-700/50 shadow-sm relative overflow-hidden opacity-50">
                        <div className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Win Rate</div>
                        <div className="text-2xl font-white font-black">--%</div>
                    </div>
                    <div className="hidden md:block bg-gradient-to-br from-slate-800 to-slate-900 p-4 rounded-2xl border border-slate-700/50 shadow-sm relative overflow-hidden opacity-50">
                        <div className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Pending</div>
                        <div className="text-2xl font-white font-black">--</div>
                    </div>
                </div>

                {/* Mobile Preview Buttons - Dropdown/Modal style */}
                <div className="md:hidden mb-4">
                    <div className="flex gap-2">
                        <button 
                            onClick={() => handlePreviewPage('roofing')}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-all text-slate-300 text-xs font-medium"
                        >
                            <Globe size={14} />
                            <span>Preview Roofing</span>
                        </button>
                        {user.lightingEnabled && (
                            <button 
                                onClick={() => handlePreviewPage('lighting')}
                                className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-all text-slate-300 text-xs font-medium"
                            >
                                <Zap size={14} />
                                <span>Preview Lighting</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Main Action Bar */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 sticky top-2 z-30 bg-slate-950/80 backdrop-blur-md p-2 -mx-2 rounded-2xl border border-white/5">
                    
                    {/* Search Input */}
                    <div className="relative w-full md:w-96 group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors" size={16} />
                        <input 
                            type="text" 
                            placeholder="Search properties..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 text-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all placeholder:text-slate-600"
                        />
                    </div>

                    {/* Desktop Create Button */}
                    <button 
                        onClick={() => { setFilter('ALL'); onCreateProject(); }}
                        className="hidden md:flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-blue-900/20 transition-all hover:scale-105"
                    >
                        <Plus size={18} strokeWidth={3} /> New Scan
                    </button>
                </div>

                {/* Filter Tabs (Horizontal Scroll on Mobile) */}
                <div className="flex overflow-x-auto gap-2 pb-4 mb-2 no-scrollbar">
                    <button onClick={() => setFilter('ALL')} className={getTabClass('ALL')}>
                        <LayoutDashboard size={14} /> All
                    </button>
                    <button onClick={() => setFilter('QUOTES')} className={getTabClass('QUOTES')}>
                        <FileText size={14} /> Quotes
                    </button>
                    <button onClick={() => setFilter('VISUALIZER')} className={getTabClass('VISUALIZER')}>
                        <Wand2 size={14} /> Visuals
                    </button>
                    <button onClick={() => setFilter('LEADS')} className={getTabClass('LEADS')}>
                        <UserIcon size={14} /> Leads
                    </button>
                </div>

                {/* Project Grid */}
                <div className="pb-24">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <Loader2 className="animate-spin text-blue-500 mb-4" size={32} />
                            <p className="text-slate-500 text-sm">Loading projects...</p>
                        </div>
                    ) : filteredProjects.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredProjects.map((project) => {
                                // Normalize lead source to one of three types
                                const sourceType = getLeadSourceType(project);
                                
                                return (
                                    <div 
                                        key={project.id}
                                        onClick={() => handleOpen(project.id)}
                                        className="group bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 rounded-2xl p-3 cursor-pointer transition-all duration-200 relative overflow-hidden"
                                    >
                                        <div className="flex gap-4 items-start">
                                            {/* Thumbnail */}
                                            <div className="w-20 h-20 rounded-xl bg-slate-950 border border-slate-800 flex-shrink-0 overflow-hidden relative">
                                                {project.thumbnail ? (
                                                    <SmartImage src={project.thumbnail} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-slate-700">
                                                        <Home size={24} />
                                                    </div>
                                                )}
                                                {/* Status Dot */}
                                                <div className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full border border-slate-900 shadow-sm z-20
                                                    ${project.status === JobStatus.WON || project.status === JobStatus.SIGNED ? 'bg-green-500' :
                                                      project.status === JobStatus.QUOTED ? 'bg-blue-500' :
                                                      project.status === JobStatus.LOST ? 'bg-red-500' : 'bg-slate-500'}
                                                `} />
                                            </div>

                                            <div className="flex-1 min-w-0 py-1 flex flex-col justify-between">
                                                <div className="flex justify-between items-start gap-2 mb-1">
                                                    <h3 className="font-bold text-slate-100 text-sm truncate leading-snug">
                                                        {project.customerName}
                                                    </h3>
                                                    {/* Lead Source Badge - Always visible */}
                                                    <div className={`
                                                        flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase border flex-shrink-0 tracking-wider
                                                        ${sourceType === 'lighting' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' : 
                                                          sourceType === 'website' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 
                                                          'bg-slate-800 text-slate-400 border-slate-700'}
                                                    `}>
                                                        {sourceType === 'lighting' ? (
                                                            <>
                                                                <Zap size={10} className="fill-yellow-400/20"/> 
                                                                <span>Light</span>
                                                            </>
                                                        ) : sourceType === 'website' ? (
                                                            <>
                                                                <Globe size={10}/> 
                                                                <span>Web</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <UserIcon size={10}/>
                                                                <span>Manual</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                                
                                                <p className="text-xs text-slate-400 truncate mb-3">
                                                    {project.address}
                                                </p>
                                                
                                                <div className="flex items-center justify-between mt-auto">
                                                    <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                                                        <Calendar size={10} />
                                                        {project.updatedAt ? new Date(project.updatedAt).toLocaleDateString(undefined, {month: 'short', day: 'numeric'}) : 'N/A'}
                                                    </div>
                                                    
                                                    {/* Status Pill */}
                                                    <div onClick={(e) => e.stopPropagation()} className="relative z-10">
                                                        <select
                                                            value={project.status}
                                                            onChange={(e) => handleStatusChange(e, project.id)}
                                                            className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase appearance-none cursor-pointer outline-none transition-colors border border-transparent hover:border-slate-600
                                                                ${project.status === JobStatus.WON || project.status === JobStatus.SIGNED ? 'bg-green-900/30 text-green-400' :
                                                                  project.status === JobStatus.QUOTED ? 'bg-blue-900/30 text-blue-400' :
                                                                  project.status === JobStatus.LOST ? 'bg-red-900/30 text-red-400' :
                                                                  'bg-slate-800 text-slate-400'}
                                                            `}
                                                        >
                                                            <option value={JobStatus.DRAFT}>Draft</option>
                                                            <option value={JobStatus.QUOTED}>Pending</option> 
                                                            <option value={JobStatus.WON}>Won</option>
                                                            <option value={JobStatus.LOST}>Lost</option>
                                                            <option value={JobStatus.SIGNED}>Signed</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Delete Overlay */}
                                        {deletingId === project.id ? (
                                            <div className="absolute inset-0 bg-slate-900/95 backdrop-blur-sm z-20 flex items-center justify-center gap-4 animate-in fade-in">
                                                <span className="text-xs font-bold text-red-400">Delete?</span>
                                                <button 
                                                    onClick={(e) => handleDeleteConfirm(e, project.id)}
                                                    className="p-2 bg-red-600 text-white rounded-full hover:bg-red-500"
                                                >
                                                    {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                                </button>
                                                <button 
                                                    onClick={handleDeleteCancel}
                                                    className="p-2 bg-slate-700 text-slate-300 rounded-full hover:bg-slate-600"
                                                    disabled={isDeleting}
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={(e) => handleDeletePrompt(e, project.id)}
                                                className="absolute top-2 right-2 p-1.5 text-slate-600 hover:text-red-400 hover:bg-slate-800 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-500 border-2 border-dashed border-slate-800 rounded-2xl bg-slate-900/50">
                            <Search size={48} className="mb-4 opacity-50"/>
                            <p className="text-lg font-medium text-slate-400">No projects found</p>
                            <p className="text-sm opacity-60">Try adjusting your filters or search</p>
                        </div>
                    )}
                </div>

                {/* Mobile Floating Action Button (Only visible on small screens) */}
                <button 
                    onClick={() => { setFilter('ALL'); onCreateProject(); }}
                    className="md:hidden fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-2xl shadow-blue-600/40 flex items-center justify-center z-50 hover:scale-110 active:scale-95 transition-transform"
                >
                    <Plus size={28} strokeWidth={3} />
                </button>

            </div>
        </div>
    );
};