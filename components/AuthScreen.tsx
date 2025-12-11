import React, { useState } from 'react';
import { AuthService } from '../services/firebaseBackend';
import { User } from '../types';
import { Mail, Lock, User as UserIcon, ArrowRight, Loader2, Home, AlertTriangle, ExternalLink, UserCircle2, Key } from 'lucide-react';
import { auth, firebaseConfig } from '../firebaseConfig';

interface AuthScreenProps {
    onLogin: (user: User) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin }) => {
    const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [showDebug, setShowDebug] = useState(false);

    // Form State
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMsg(null);
        setIsLoading(true);
        setShowDebug(false);

        try {
            if (mode === 'login') {
                const user = await AuthService.login(email, password);
                onLogin(user);
            } else if (mode === 'register') {
                if (!firstName || !lastName) throw new Error("Name fields are required");
                const user = await AuthService.register(email, password, firstName, lastName);
                onLogin(user);
            } else if (mode === 'forgot') {
                await AuthService.resetPassword(email);
                setSuccessMsg("If an account exists for this email, you will receive password reset instructions.");
                setIsLoading(false);
                return; // Don't login
            }
        } catch (err: any) {
            console.error("Auth Error:", err);
            let msg = err.message || "An error occurred";
            let isConfigError = false;
            
            // Handle specific Firebase Configuration Errors with helpful messages
            if (msg.includes('requests-to-this-api-identitytoolkit-method-google.cloud.identitytoolkit.v1.authenticationservice.signinwithpassword-are-blocked') || msg.includes('identitytoolkit')) {
                msg = "API KEY RESTRICTION: The 'Identity Toolkit API' is blocked for this API Key. \n\nFIX: Go to Google Cloud Console > APIs & Credentials > Edit API Key > API Restrictions. Add 'Identity Toolkit API' to the allowed list.";
                isConfigError = true;
            } else if (msg.includes('auth/operation-not-allowed')) {
                msg = "FIREBASE ERROR: Email/Password provider is disabled. Go to Firebase Console > Authentication > Sign-in method and enable 'Email/Password'.";
                isConfigError = true;
            } else if (msg.includes('auth/configuration-not-found')) {
                msg = "FIREBASE CONFIG ERROR: API Key does not match the Project ID where Auth is enabled.\n\nThis usually happens if you used an AI Key for Login instead of the Firebase Key.";
                isConfigError = true;
                setShowDebug(true);
            } else if (msg.includes('auth/invalid-api-key')) {
                msg = "CONFIG ERROR: Invalid API Key in firebaseConfig.ts. Please check your project settings.";
                isConfigError = true;
                setShowDebug(true);
            } else if (msg.includes('auth/project-not-found')) {
                msg = "CONFIG ERROR: Project ID not found. Check firebaseConfig.ts matches your Firebase project.";
                isConfigError = true;
                setShowDebug(true);
            } else if (msg.includes('auth/user-not-found') || msg.includes('auth/wrong-password')) {
                msg = "Invalid email or password.";
            }

            setError(msg);
            setIsLoading(false);
        }
    };

    const handleGuestLogin = async () => {
        setError(null);
        setIsLoading(true);
        try {
            // Anonymous login attempts to bypass Identity Platform restrictions if Anon is enabled
            await auth.signInAnonymously();
            // App.tsx listener will handle the redirect
        } catch (err: any) {
            console.error("Guest Auth Error:", err);
            let msg = "Guest login failed. ";
            if (err.message.includes('admin-restricted-operation')) {
                msg += "Anonymous auth is disabled in Firebase Console. Enable it in Authentication > Sign-in method.";
            } else {
                msg += err.message;
            }
            setError(msg);
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 font-sans text-white">
            <div className="max-w-md w-full bg-slate-800 rounded-3xl shadow-2xl p-8 border border-slate-700">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-900 rounded-2xl border border-slate-700 mb-4 shadow-lg">
                        <Home className="text-blue-500" size={32} />
                    </div>
                    <h1 className="text-3xl font-black text-white tracking-tight mb-1">Exterior360™</h1>
                    <p className="text-slate-400 text-sm font-medium">Professional Inspection & Quoting</p>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-900/30 text-red-200 text-xs md:text-sm rounded-xl border border-red-800 text-left flex flex-col gap-2">
                        <div className="flex items-start gap-3 font-bold">
                            <AlertTriangle size={20} className="text-red-400 flex-shrink-0 mt-0.5" />
                            <span>Authentication Failed</span>
                        </div>
                        <p className="ml-8 opacity-90 leading-relaxed whitespace-pre-line">{error}</p>
                        
                        {showDebug && (
                             <div className="ml-8 mt-2 p-2 bg-black/30 rounded font-mono text-[10px] text-slate-400 border border-white/10">
                                 <strong>Connection Diagnostics:</strong><br/>
                                 Project ID: {firebaseConfig.projectId}<br/>
                                 Auth Domain: {firebaseConfig.authDomain}<br/>
                                 API Key: ...{firebaseConfig.apiKey.slice(-6)}
                             </div>
                        )}

                        {error.includes("API KEY RESTRICTION") && (
                            <a 
                                href="https://console.cloud.google.com/apis/credentials" 
                                target="_blank" 
                                rel="noreferrer"
                                className="ml-8 mt-2 text-blue-400 hover:text-blue-300 underline flex items-center gap-1"
                            >
                                Open Google Cloud Console <ExternalLink size={12}/>
                            </a>
                        )}
                         {error.includes("FIREBASE CONFIG ERROR") && (
                            <a 
                                href="https://console.firebase.google.com/project/_/authentication/providers" 
                                target="_blank" 
                                rel="noreferrer"
                                className="ml-8 mt-2 text-blue-400 hover:text-blue-300 underline flex items-center gap-1"
                            >
                                Open Firebase Console <ExternalLink size={12}/>
                            </a>
                        )}
                    </div>
                )}
                
                {successMsg && (
                    <div className="mb-6 p-3 bg-green-900/30 text-green-200 text-sm rounded-xl border border-green-800 text-center font-medium">
                        {successMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'register' && (
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">First Name</label>
                                <div className="relative">
                                    <UserIcon size={16} className="absolute left-3 top-3.5 text-slate-500" />
                                    <input 
                                        type="text" 
                                        value={firstName}
                                        onChange={e => setFirstName(e.target.value)}
                                        className="w-full pl-9 pr-3 py-3 bg-slate-950 border border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm text-white placeholder-slate-600 transition-all"
                                        required
                                        placeholder="John"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Last Name</label>
                                <input 
                                    type="text" 
                                    value={lastName}
                                    onChange={e => setLastName(e.target.value)}
                                    className="w-full px-3 py-3 bg-slate-950 border border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm text-white placeholder-slate-600 transition-all"
                                    required
                                    placeholder="Doe"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Email Address</label>
                        <div className="relative">
                            <Mail size={16} className="absolute left-3 top-3.5 text-slate-500" />
                            <input 
                                type="email" 
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="w-full pl-9 pr-3 py-3 bg-slate-950 border border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm text-white placeholder-slate-600 transition-all"
                                placeholder="name@company.com"
                                required
                            />
                        </div>
                    </div>

                    {mode !== 'forgot' && (
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Password</label>
                            <div className="relative">
                                <Lock size={16} className="absolute left-3 top-3.5 text-slate-500" />
                                <input 
                                    type="password" 
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    className="w-full pl-9 pr-3 py-3 bg-slate-950 border border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm text-white placeholder-slate-600 transition-all"
                                    placeholder="••••••••"
                                    required
                                    minLength={6}
                                />
                            </div>
                        </div>
                    )}

                    <button 
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white py-4 rounded-xl font-bold hover:shadow-lg hover:scale-[1.01] transition-all flex items-center justify-center gap-2 mt-6 disabled:opacity-70 disabled:hover:scale-100"
                    >
                        {isLoading && mode !== 'forgot' ? <Loader2 className="animate-spin" size={20} /> : (
                            <>
                                {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
                                {mode !== 'forgot' && <ArrowRight size={18} />}
                            </>
                        )}
                    </button>
                </form>

                {mode === 'login' && (
                    <div className="mt-4 pt-4 border-t border-slate-700">
                        <button 
                            type="button"
                            onClick={handleGuestLogin}
                            disabled={isLoading}
                            className="w-full bg-slate-700 text-slate-300 py-3 rounded-xl font-bold hover:bg-slate-600 hover:text-white transition-colors flex items-center justify-center gap-2"
                        >
                           {isLoading ? <Loader2 className="animate-spin" size={18}/> : <UserCircle2 size={18} />} 
                           Continue as Guest
                        </button>
                        <p className="text-center text-[10px] text-slate-500 mt-2">Use for testing if backend auth is restricted.</p>
                    </div>
                )}

                <div className="mt-6 text-center text-sm space-y-4">
                    {mode === 'login' && (
                        <>
                            <p className="text-slate-500">Don't have an account? <button onClick={() => setMode('register')} className="text-blue-400 font-bold hover:text-blue-300 transition-colors">Sign Up</button></p>
                            <button onClick={() => setMode('forgot')} className="text-slate-500 hover:text-slate-300 text-xs font-medium transition-colors">Forgot Password?</button>
                        </>
                    )}
                    {mode === 'register' && (
                         <p className="text-slate-500">Already have an account? <button onClick={() => setMode('login')} className="text-blue-400 font-bold hover:text-blue-300 transition-colors">Sign In</button></p>
                    )}
                    {mode === 'forgot' && (
                         <button onClick={() => setMode('login')} className="text-slate-400 font-bold hover:text-white transition-colors flex items-center justify-center gap-2 w-full">Back to Sign In</button>
                    )}
                </div>
            </div>
            
            <p className="mt-8 text-slate-600 text-xs font-medium">
                &copy; {new Date().getFullYear()} Exterior360. All rights reserved.
            </p>
        </div>
    );
};
