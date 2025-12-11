
import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { AuthService, ProjectService } from '../services/firebaseBackend';
import { Users, LayoutGrid, CheckCircle2, UserCheck, UserX, LogIn, Search, Loader2, LogOut, Activity, AlertTriangle, Trash2, X, Zap } from 'lucide-react';

interface SuperAdminDashboardProps {
    user: User;
    onImpersonate: (targetUser: User) => void;
    onLogout: () => void;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ user, onImpersonate, onLogout }) => {
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [stats, setStats] = useState({ totalProjects: 0, activeProjects: 0, totalWon: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Purge State
    const [isPurging, setIsPurging] = useState(false);
    const [showPurgeModal, setShowPurgeModal] = useState(false);
    const [purgeConfirmInput, setPurgeConfirmInput] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const [users, globalStats] = await Promise.all([
                AuthService.getAllUsers(),
                ProjectService.getGlobalStats()
            ]);
            setAllUsers(users);
            setStats(globalStats);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleToggleStatus = async (targetId: string, currentStatus: boolean | undefined) => {
        if (targetId === user.id) return; // Can't disable self
        const newStatus = !currentStatus;
        try {
            await AuthService.toggleUserStatus(targetId, newStatus);
            setAllUsers(prev => prev.map(u => u.id === targetId ? { ...u, isDisabled: newStatus } : u));
        } catch (e) {
            alert("Failed to update user status");
        }
    };

    const handleToggleLighting = async (targetId: string, currentStatus: boolean | undefined) => {
        const newStatus = !currentStatus;
        try {
            await AuthService.toggleUserFeature(targetId, 'lightingEnabled', newStatus);
            setAllUsers(prev => prev.map(u => u.id === targetId ? { ...u, lightingEnabled: newStatus } : u));
        } catch (e) {
            alert("Failed to toggle lighting status");
        }
    };

    const handleImpersonateClick = async (targetId: string) => {
        try {
            // Need to fetch full profile including company settings for correct impersonation context
            const fullProfile = await AuthService.getUserProfile(targetId);
            onImpersonate(fullProfile);
        } catch (e) {
            alert("Failed to fetch user profile for login.");
        }
    };
    
    const handleOpenPurgeModal = () => {
        setPurgeConfirmInput('');
        setShowPurgeModal(true);
    };

    const executePurge = async () => {
        if (purgeConfirmInput !== 'DELETE') return;
        
        setIsPurging(true);
        try {
            const count = await ProjectService.purgeAll();
            alert(`Successfully deleted ${count} projects and associated files.`);
            setShowPurgeModal(false);
            loadData(); // Refresh stats
        } catch (e) {
            console.error(e);
            alert("Failed to purge projects. Check console for details.");
        } finally {
            setIsPurging(false);
        }
    };

    const filteredUsers = allUsers.filter(u => 
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
        u.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.lastName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
            {/* Purge Confirmation Modal */}
            {showPurgeModal && (
                <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-slate-800 border border-red-900 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3 text-red-500">
                                <div className="p-2 bg-red-900/30 rounded-full">
                                    <AlertTriangle size={28} />
                                </div>
                                <h3 className="text-xl font-bold">Danger Zone</h3>
                            </div>
                            <button 
                                onClick={() => setShowPurgeModal(false)}
                                disabled={isPurging}
                                className="text-slate-400 hover:text-white"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        
                        <p className="text-slate-300 mb-6 leading-relaxed">
                            You are about to permanently delete <strong>ALL projects and photos</strong> in the database. 
                            This action involves iterating through every record and wiping storage files. 
                            <br/><br/>
                            <span className="text-red-400 font-bold">This action cannot be undone.</span>
                        </p>

                        <div className="mb-6">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                                Type "DELETE" to confirm
                            </label>
                            <input 
                                type="text" 
                                value={purgeConfirmInput} 
                                onChange={(e) => setPurgeConfirmInput(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white font-mono focus:ring-2 focus:ring-red-600 outline-none placeholder-slate-600"
                                placeholder="DELETE"
                                autoFocus
                            />
                        </div>

                        <div className="flex gap-3">
                            <button 
                                onClick={() => setShowPurgeModal(false)}
                                disabled={isPurging}
                                className="flex-1 py-3 rounded-lg font-bold text-slate-300 hover:bg-slate-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={executePurge}
                                disabled={isPurging || purgeConfirmInput !== 'DELETE'}
                                className="flex-[2] py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isPurging ? <Loader2 className="animate-spin" size={20} /> : <Trash2 size={20} />}
                                {isPurging ? 'Purging Database...' : 'Confirm Purge'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Super Admin Header */}
            <header className="bg-slate-950 border-b border-slate-800 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-yellow-400 text-slate-900 px-2 py-0.5 rounded border border-white transform -rotate-2">
                            <span className="font-black text-lg tracking-tighter leading-none">UGO</span>
                        </div>
                        <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                            <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Super Admin</span>
                            Control Center
                        </h1>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="hidden md:block text-right">
                            <div className="text-sm font-bold text-white">{user.firstName} {user.lastName}</div>
                            <div className="text-xs text-slate-400">{user.email}</div>
                        </div>
                        <button onClick={onLogout} className="p-2 bg-slate-800 hover:bg-red-900/50 text-slate-300 hover:text-red-400 rounded-lg transition-colors" title="Sign Out">
                            <LogOut size={20} />
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 py-8">
                
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg"><Users size={20} /></div>
                            <h3 className="text-sm font-bold text-slate-400 uppercase">Total Users</h3>
                        </div>
                        <div className="text-3xl font-black text-white">{allUsers.length}</div>
                    </div>
                    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-purple-500/10 text-purple-400 rounded-lg"><LayoutGrid size={20} /></div>
                            <h3 className="text-sm font-bold text-slate-400 uppercase">Total Projects</h3>
                        </div>
                        <div className="text-3xl font-black text-white">{stats.totalProjects}</div>
                    </div>
                    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-green-500/10 text-green-400 rounded-lg"><CheckCircle2 size={20} /></div>
                            <h3 className="text-sm font-bold text-slate-400 uppercase">Won Jobs</h3>
                        </div>
                        <div className="text-3xl font-black text-white">{stats.totalWon}</div>
                    </div>
                    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-yellow-500/10 text-yellow-400 rounded-lg"><Activity size={20} /></div>
                            <h3 className="text-sm font-bold text-slate-400 uppercase">Active (30d)</h3>
                        </div>
                        <div className="text-3xl font-black text-white">{stats.activeProjects}</div>
                    </div>
                </div>

                {/* User Management */}
                <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-xl overflow-hidden">
                    <div className="p-6 border-b border-slate-700 flex flex-col md:flex-row justify-between items-center gap-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Users className="text-blue-400" /> User Directory
                        </h2>
                        <div className="relative w-full md:w-96">
                            <Search className="absolute left-3 top-3 text-slate-500" size={18} />
                            <input 
                                type="text" 
                                placeholder="Search users by name or email..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-white placeholder-slate-500 transition-all"
                            />
                        </div>
                    </div>

                    {isLoading ? (
                         <div className="flex justify-center p-12"><Loader2 className="animate-spin text-blue-500" size={32} /></div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-300">
                                <thead className="bg-slate-900/50 text-slate-400 uppercase font-bold text-xs">
                                    <tr>
                                        <th className="px-6 py-4">User</th>
                                        <th className="px-6 py-4">Role</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-700">
                                    {filteredUsers.map(u => (
                                        <tr key={u.id} className="hover:bg-slate-700/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-white">{u.firstName} {u.lastName}</div>
                                                <div className="text-xs text-slate-500">{u.email}</div>
                                                {u.id === user.id && <span className="inline-block mt-1 text-[10px] bg-blue-900 text-blue-200 px-1.5 py-0.5 rounded">YOU</span>}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-block px-2 py-1 rounded text-xs font-bold uppercase ${
                                                    u.role === 'super_admin' ? 'bg-red-900/50 text-red-400 border border-red-900' :
                                                    u.role === 'admin' ? 'bg-purple-900/50 text-purple-400 border border-purple-900' :
                                                    'bg-blue-900/50 text-blue-400 border border-blue-900'
                                                }`}>
                                                    {u.role.replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {u.isDisabled ? (
                                                    <span className="flex items-center gap-1.5 text-red-400 font-bold"><UserX size={14} /> Disabled</span>
                                                ) : (
                                                    <span className="flex items-center gap-1.5 text-green-400 font-bold"><UserCheck size={14} /> Active</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    {u.id !== user.id && (
                                                        <>
                                                            <button 
                                                                onClick={() => handleToggleLighting(u.id, u.lightingEnabled)}
                                                                className={`p-2 rounded-lg transition-colors ${u.lightingEnabled ? 'bg-yellow-900/30 text-yellow-400 hover:bg-yellow-900/50' : 'bg-slate-700 text-slate-500 hover:bg-slate-600'}`}
                                                                title={u.lightingEnabled ? "Disable Lighting Feature" : "Enable Lighting Feature"}
                                                            >
                                                                <Zap size={16} className={u.lightingEnabled ? "fill-yellow-400/20" : ""} />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleToggleStatus(u.id, u.isDisabled)}
                                                                className={`p-2 rounded-lg transition-colors ${u.isDisabled ? 'bg-green-900/30 text-green-400 hover:bg-green-900/50' : 'bg-red-900/30 text-red-400 hover:bg-red-900/50'}`}
                                                                title={u.isDisabled ? "Enable User" : "Disable User"}
                                                            >
                                                                {u.isDisabled ? <UserCheck size={16} /> : <UserX size={16} />}
                                                            </button>
                                                            <button 
                                                                onClick={() => handleImpersonateClick(u.id)}
                                                                className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-xs flex items-center gap-2 shadow-sm transition-colors"
                                                            >
                                                                <LogIn size={14} /> Login As
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {filteredUsers.length === 0 && (
                                <div className="text-center py-12 text-slate-500">
                                    No users found matching "{searchTerm}"
                                </div>
                            )}
                        </div>
                    )}
                </div>
                
                {/* Danger Zone */}
                <div className="bg-slate-800 p-6 rounded-xl border border-red-900/50 mt-8">
                    <h3 className="text-red-500 font-bold mb-4 flex items-center gap-2">
                        <AlertTriangle size={20} /> Danger Zone
                    </h3>
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="font-bold text-white">Purge All Properties</div>
                            <div className="text-xs text-slate-400">Permanently delete all projects and associated photos. User accounts are preserved.</div>
                        </div>
                        <button 
                            onClick={handleOpenPurgeModal}
                            className="bg-red-600 text-white px-4 py-2 rounded-lg font-bold text-sm hover:bg-red-700 transition-colors flex items-center gap-2"
                        >
                            <Trash2 size={16} />
                            Purge Database
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
};