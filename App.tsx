
import React, { useState, useEffect, useRef } from 'react';
import { 
  JobData, 
  User,
  JobStatus,
  PhotoCategory,
  SidingMeasurements,
  WindowBrand,
  DeckMaterial,
  WindowStyle,
  WindowFrameType,
  WindowGlassType,
  WindowInstallType,
  MaterialType,
  Accessories,
  Measurements,
  ActionType
} from './types';
import { AuthService, ProjectService } from './services/firebaseBackend';
import { OfflineStorage } from './services/offlineStorage';
import { parseMeasurementReport } from './services/geminiService';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { QuotePreview } from './components/QuotePreview';
import { ScopeAudit } from './components/ScopeAudit';
import { SettingsModal } from './components/SettingsModal';
import { StickyFooter } from './components/StickyFooter';
import { CustomerQuoteViewer } from './components/CustomerQuoteViewer';
import { VisualizerStudio } from './components/VisualizerStudio';
import { UserGuide } from './components/UserGuide';
import { FieldInspection } from './components/FieldInspection';
import { LeadCaptureWidget } from './components/LeadCaptureWidget';
import { auth } from "./firebaseConfig";
import { triggerHaptic } from './utils/ui';
import { GOOGLE_MAPS_KEY, GEMINI_API_KEY, FIREBASE_API_KEY } from './constants';
import { useJob } from './contexts/JobContext';
import { useSolar } from './hooks/useSolar';
import { useJobSync } from './hooks/useJobSync';
import { Lock, Eye } from 'lucide-react';
import { getWorkingApiKey, cleanupBlockedKeys, validateCustomKey } from './utils/apiKeyManager';

// Import New Refactored Components
import { AppHeader } from './components/AppHeader';
import { ProjectInfoStep } from './components/steps/ProjectInfoStep';
import { MeasurementsStep } from './components/steps/MeasurementsStep';
import { AccessoriesStep } from './components/steps/AccessoriesStep';
import { SavingModal } from './components/ui/SavingModal';

// Define Step Enum (Consolidated)
enum Step {
  INFO = 1,
  FIELD_INSPECTION = 2,
  MEASUREMENTS = 3,
  ACCESSORIES = 4,
  BREAKDOWN = 5,
  PREVIEW = 6,
  VISUALIZER = 7
}

// Declare Google Maps global for type safety
declare global {
  interface Window {
    gm_authFailure?: () => void;
    google?: any;
    html2pdf?: any;
  }
}

export default function App() {
  // Context & Hooks
  const { job, setJob, updateAccessory, setAccessoryValue, updateMeasurement, updateCompany } = useJob();
  const { isSolarLoading, solarError, hasSolarData, setHasSolarData, fetchSolarData } = useSolar(setJob);
  
  // Auth & View State
  const [user, setUser] = useState<User | null>(null);
  const [realAdmin, setRealAdmin] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  const [view, setView] = useState<'auth' | 'dashboard' | 'editor' | 'customer' | 'lead_capture'>(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('embedId')) return 'lead_capture';
      return params.get('jobId') ? 'customer' : 'auth';
  });

  const { isSyncing, pendingPhotosCount, handleSync, isOnline, uploadErrors } = useJobSync(job, setJob, user, view);

  // UI State
  const [isHighContrast, setIsHighContrast] = useState(false);
  const [currentStep, setCurrentStep] = useState<Step>(Step.INFO);
  const [showGuide, setShowGuide] = useState(false);
  
  // Local State for Fluid Typing
  const [localName, setLocalName] = useState('');
  const [localAddress, setLocalAddress] = useState('');
  const [localPhone, setLocalPhone] = useState('');
  const [localEmail, setLocalEmail] = useState('');
  
  const [googleReferenceSquares, setGoogleReferenceSquares] = useState<number | null>(null);
  const [googleScriptLoaded, setGoogleScriptLoaded] = useState(false);
  const [mapsError, setMapsError] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [solarCoords, setSolarCoords] = useState<{lat: string, lon: string} | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isParsingReport, setIsParsingReport] = useState(false);
  const fileReportRef = useRef<HTMLInputElement>(null);
  
  // Ref to track if a save is already in progress to prevent duplicate saves
  const saveInProgressRef = useRef(false);

  // Check for shared link on mount
  useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      const jobId = params.get('jobId');
      
      if (jobId) {
          setView('customer');
          
          const loadJob = async () => {
              if (!auth.currentUser) {
                  try {
                      await auth.signInAnonymously();
                  } catch (e) {
                      console.error("Anonymous auth failed", e);
                  }
              }
              
              const loadedJob = await ProjectService.getById(jobId);
              if (loadedJob) {
                  setJob(loadedJob);
              } else {
                  alert("Project not found or link expired.");
                  window.history.replaceState({}, '', window.location.pathname);
                  setView('auth');
              }
          };
          
          loadJob();
      }
  }, []);

  // Sync Local State with Job State
  useEffect(() => {
      if (job) {
          setLocalName(job.customerName || '');
          setLocalAddress(job.address || '');
          setLocalPhone(job.phone || '');
          setLocalEmail(job.email || '');
      }
  }, [job?.id]);

  // Capture Google Solar Reference
  useEffect(() => {
      if (hasSolarData && job?.measurements.squaresLayered && job.measurements.squaresLayered.length > 0) {
          setGoogleReferenceSquares(job.measurements.squaresLayered[0].squares);
      }
  }, [hasSolarData]);

  // Check for Guide
  useEffect(() => {
      if (view === 'editor' && !showGuide && user?.id) {
          const hasSeen = localStorage.getItem(`ugo_guide_seen_${user.id}`);
          if (!hasSeen) {
              setShowGuide(true);
          }
      }
  }, [view, user?.id]);

  // Firebase Auth Listener
  useEffect(() => {
      if (view === 'customer') return;

      const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
          if (firebaseUser) {
              if (!firebaseUser.isAnonymous) {
                  try {
                      const userProfile = await AuthService.getUserProfile(firebaseUser.uid);
                      
                      if (userProfile.isDisabled && userProfile.role !== 'super_admin') {
                          await AuthService.logout();
                          setUser(null);
                          setView('auth');
                          alert("Access Denied. Please check your UGO subscription status.");
                          setAuthLoading(false);
                          return;
                      }

                      if (userProfile.customApiKey) {
                          const validKey = validateCustomKey(userProfile.customApiKey);
                          if (validKey) {
                              localStorage.setItem('ugo_custom_api_key', validKey);
                          } else {
                              cleanupBlockedKeys();
                          }
                      }

                      setUser(userProfile);
                      if (view === 'auth') setView('dashboard');
                  } catch (e) {
                      console.error("Failed to restore session:", e);
                      setUser(null);
                      setView('auth');
                  }
              }
          } else {
              setUser(null);
              setRealAdmin(null);
              setView('auth');
          }
          setAuthLoading(false);
      });
      return () => unsubscribe();
  }, [view]);

  // High Contrast
  useEffect(() => {
      if (isHighContrast) {
          document.body.classList.add('high-contrast');
      } else {
          document.body.classList.remove('high-contrast');
      }
  }, [isHighContrast]);

  // Schema Migration
  useEffect(() => {
      if (job) {
          let needsUpdate = false;
          const updatedJob = { ...job };
          
          if (typeof updatedJob.accessories.guttersAdd === 'undefined') {
              updatedJob.accessories.guttersAdd = 0;
              needsUpdate = true;
          }
          if (!updatedJob.codeRequiredItems) {
              updatedJob.codeRequiredItems = [];
              needsUpdate = true;
          }
          if (!updatedJob.customItems) {
              updatedJob.customItems = [];
              needsUpdate = true;
          }
          
          if (needsUpdate) {
              setJob(updatedJob);
          }
      }
  }, [job]);

  // Dumpster Auto-Calculation
  useEffect(() => {
    if (!job || view === 'customer') return;

    const totalSquares = job.measurements.squaresLayered.reduce((sum, item) => sum + item.squares, 0);
    const layerCount = Math.max(1, job.removal.layers.length);
    const wasteFactor = job.measurements.wasteFactor;

    if (totalSquares > 0) {
        const wasteMult = 1 + (wasteFactor / 100);
        const grossSquares = totalSquares * wasteMult;
        const weightPerSq = 250; 
        const totalWeight = Math.round(grossSquares * layerCount * weightPerSq);
        const capacityPerDumpster = 8000; 

        let size = '20 Yard';
        if (totalWeight < 4500) size = '10 Yard';
        
        let count = Math.ceil(totalWeight / capacityPerDumpster);
        if (count < 1) count = 1;

        const current = job.removal.dumpster;
        if (
            current.totalWeightLbs !== totalWeight || 
            current.count !== count || 
            (current.totalWeightLbs === 0 && current.recommendedSize !== size)
        ) {
            setJob(prev => prev ? ({
                ...prev,
                removal: {
                    ...prev.removal,
                    dumpster: {
                        totalWeightLbs: totalWeight,
                        recommendedSize: size,
                        count: count
                    }
                }
            }) : null);
        }
    }
  }, [JSON.stringify(job?.measurements.squaresLayered), job?.measurements.wasteFactor, job?.removal.layers.length, view]);

  // Load Google Maps
  useEffect(() => {
    if (view === 'customer') return;

    cleanupBlockedKeys();

    let activeKey = localStorage.getItem('ugo_custom_api_key');
    activeKey = validateCustomKey(activeKey);
    
    if (!activeKey) {
        activeKey = getWorkingApiKey();
    }
    
    window.gm_authFailure = () => {
        console.warn("Google Maps Auth Failure. Switching to Fallback.");
        setMapsError(true);
        setGoogleScriptLoaded(false);
    };

    if (!activeKey || activeKey.length < 20) {
        setMapsError(true);
        return;
    }

    if ((window as any).google?.maps?.places) {
        setGoogleScriptLoaded(true);
        return;
    }

    if (document.querySelector('script[src*="maps.googleapis.com"]')) {
        return; 
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${activeKey}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
        if (!mapsError) setGoogleScriptLoaded(true);
    };
    script.onerror = () => {
        setMapsError(true);
    };
    document.head.appendChild(script);
  }, [view]);

  const fetchPropertyImages = async (lat: number, lon: number) => {
      let apiKey = localStorage.getItem('ugo_custom_api_key');
      apiKey = validateCustomKey(apiKey);
      if (!apiKey) apiKey = getWorkingApiKey();

      if (!apiKey || !job) return;

      const hasSat = job.photos.some(p => p.label === 'Satellite Overhead');
      if (hasSat) return;

      try {
          const satUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lon}&zoom=20&size=600x600&maptype=satellite&key=${apiKey}`;
          const resp = await fetch(satUrl);
          if (resp.ok) {
              const blob = await resp.blob();
              const id = Date.now().toString();
              const key = `${id}-sat`;
              await OfflineStorage.savePhoto(key, blob);
              
              setJob(prev => prev ? ({ ...prev, photos: [...prev.photos, {
                  id: id,
                  label: 'Satellite Overhead',
                  category: PhotoCategory.ELEVATIONS,
                  url: `offline:${key}`,
                  timestamp: Date.now(),
                  notes: 'Auto-generated from Google Maps'
              }] }) : null);
          }
      } catch (e) {
          console.error("Failed to auto-fetch property images", e);
      }
  };

  const toggleHighContrast = () => {
      triggerHaptic(10);
      setIsHighContrast(!isHighContrast);
  };

  const handleLogin = (u: User) => {
      triggerHaptic(10);
      setUser(u);
      setView('dashboard');
  };

  const handleLogout = () => {
      triggerHaptic(10);
      AuthService.logout();
      setUser(null);
      setRealAdmin(null);
      setView('auth');
  };
  
  const handleImpersonate = (targetUser: User) => {
      if (!realAdmin && user?.role === 'super_admin') {
          setRealAdmin(user);
      }
      setUser(targetUser);
      setView('dashboard');
  };

  const stopImpersonation = () => {
      if (realAdmin) {
          setUser(realAdmin);
          setRealAdmin(null);
      }
  };

  const handleCreateProject = () => {
      if (!user) return;
      triggerHaptic(10);
      const newJob = ProjectService.create(user);
      setJob(newJob);
      setLocalName('');
      setLocalAddress('');
      setLocalPhone('');
      setLocalEmail('');
      setCurrentStep(Step.INFO);
      setView('editor');
      setHasSolarData(false);
      setGoogleReferenceSquares(null);
  };

  const handleOpenProject = (existingJob: JobData) => {
      triggerHaptic(5);
      setJob(existingJob);
      setCurrentStep(Step.INFO);
      setView('editor');
      setHasSolarData(existingJob.measurements.squaresLayered.length > 0 && existingJob.measurements.squaresLayered[0].squares > 0);
      setGoogleReferenceSquares(null);
  };
  
  const commitLocalFields = () => {
      if(job) {
          setJob(prev => prev ? ({
              ...prev,
              customerName: localName,
              address: localAddress,
              phone: localPhone,
              email: localEmail
          }) : null);
      }
  };

  // FIXED: Improved save with deduplication
  const handleSaveProject = async (jobOverride?: JobData) => {
      if (!user) {
          console.log("No user - skipping save");
          return;
      }
      
      // Prevent duplicate saves
      if (saveInProgressRef.current) {
          console.log("Save already in progress - skipping");
          return;
      }
      
      const baseJob = jobOverride || job;
      if (!baseJob) {
          console.log("No job data - skipping save");
          return;
      }

      // Build job with current local state
      const updatedJob = { 
          ...baseJob, 
          customerName: localName || baseJob.customerName, 
          address: localAddress || baseJob.address, 
          phone: localPhone || baseJob.phone, 
          email: localEmail || baseJob.email 
      };
      
      // Validate required fields
      if (!updatedJob.customerName || !updatedJob.address) {
          console.log("Missing required fields - skipping save");
          return;
      }

      saveInProgressRef.current = true;
      setIsSaving(true);
      
      try {
          console.log("Saving project...", updatedJob.id || 'new');
          const savedId = await ProjectService.save(user.id, updatedJob);
          
          // Update job state with saved data
          if (updatedJob.id !== savedId) {
              setJob({ ...updatedJob, id: savedId });
          } else {
              setJob(updatedJob);
          }
          
          console.log("✓ Project saved successfully:", savedId);
      } catch (e: any) {
          console.error("✗ Error saving project:", e);
          alert('Error saving project to cloud. It is saved locally.');
      } finally {
          setIsSaving(false);
          saveInProgressRef.current = false;
      }
  };
  
  // FIXED: Save and exit with proper state sync
  const handleSaveAndExit = async () => {
      if (!user || !job) {
          setView('dashboard');
          setJob(null);
          return;
      }

      if (job.status === JobStatus.WON || job.status === JobStatus.SIGNED) {
          setView('dashboard');
          setJob(null);
          return;
      }

      triggerHaptic(15);
      
      // Build job with current local state
      const jobToSave = { 
          ...job, 
          customerName: localName || job.customerName, 
          address: localAddress || job.address, 
          phone: localPhone || job.phone, 
          email: localEmail || job.email 
      };
      
      // Save if we have minimum data
      if (jobToSave.customerName && jobToSave.address) {
          setIsSaving(true);
          try {
              await ProjectService.save(user.id, jobToSave);
              localStorage.removeItem(`ugo_draft_job_${user.id}`);
              console.log("✓ Project saved on exit");
          } catch (e) {
              console.error("✗ Save failed on exit:", e);
              if (!confirm("Cloud save failed. Exit to dashboard anyway?")) {
                  setIsSaving(false);
                  return;
              }
          } finally {
              setIsSaving(false);
          }
      } else {
          console.log("Exiting without save - missing required fields");
      }
      
      setView('dashboard');
      setJob(null);
  };

  const handleSheathingAll = () => {
    if (!job) return;
    triggerHaptic(10);
    const totalSquares = job.measurements.squaresLayered.reduce((sum, item) => sum + item.squares, 0);
    const wasteMult = 1 + (job.measurements.wasteFactor / 100);
    const totalSqFt = totalSquares * 100 * wasteMult;
    const sheets = Math.ceil(totalSqFt / 32);
    setJob(prev => prev ? ({
      ...prev,
      accessories: { ...prev.accessories, sheathing: sheets }
    }) : null);
  };
  
  const calculateMaterials = (currentJob: JobData): Partial<Accessories> => {
      const { measurements, removal, sidingMeasurements, scope } = currentJob;
      const updates: Partial<Accessories> = {};
      if (scope.roof) {
          if (removal.components.existingRidgeVent !== ActionType.NONE) {
              updates.ridgeVents = Math.ceil(measurements.ridgeLength / 4);
          }
          const totalCapLength = measurements.ridgeLength + measurements.hipLength;
          if (totalCapLength > 0) updates.ridgeCaps = Math.ceil(totalCapLength / 33);
          let dripLength = 0;
          if (removal.components.dripEdgeEave !== ActionType.NONE) dripLength += measurements.eaveLength;
          if (removal.components.dripEdgeRake !== ActionType.NONE) dripLength += measurements.rakeLength;
          if (dripLength > 0) updates.dripEdge = Math.ceil(dripLength / 10);
          let iceLength = 0;
          let iwsRows = 1; 
          if (measurements.overhangLength + 24 > 36) iwsRows = 2;
          if (removal.components.iceWaterEave !== ActionType.NONE) iceLength += (measurements.eaveLength * iwsRows);
          if (removal.components.iceWaterRake !== ActionType.NONE) iceLength += measurements.rakeLength;
          if (removal.components.iceWaterValley !== ActionType.NONE) iceLength += measurements.valleyLength;
          if (iceLength > 0) updates.iceWaterShield = Math.ceil(iceLength / 65);
          if (measurements.wallFlashing > 0) updates.wallFlashing = Math.ceil(measurements.wallFlashing / 10);
          if (measurements.stepFlashing > 0) updates.stepFlashing = Math.ceil(measurements.stepFlashing * 2);
      }
      if ((currentJob.accessories.guttersReplace || 0) === 0 && measurements.eaveLength > 0) {
          updates.guttersReplace = measurements.eaveLength;
      }
      if (scope.siding) {
          const sm = sidingMeasurements;
          const wasteMult = 1 + (sm.wasteFactor / 100);
          const grossWallSq = sm.netWallArea * wasteMult;
          updates.sidingPanels = Math.ceil(grossWallSq / 100);
          updates.sidingCorners = sm.outsideCorners; 
          if (sm.trimLength > 0) updates.sidingJChannel = Math.ceil(sm.trimLength / 12.5);
          if (sm.perimeterLength > 0) updates.sidingStarter = Math.ceil(sm.perimeterLength / 10);
      }
      return updates;
  };

  const handleContinueToAccessories = async () => {
      if (!job) return;
      triggerHaptic(10);
      
      const autoItems = calculateMaterials(job);
      const updatedJob = {
          ...job,
          accessories: { ...job.accessories, ...autoItems }
      };
      
      setJob(updatedJob);
      
      // Save before navigation
      await handleSaveProject(updatedJob);
      
      setCurrentStep(Step.ACCESSORIES);
  };
  
  const updateSidingMeasurement = (key: keyof SidingMeasurements, value: number) => {
      setJob(prev => prev ? ({
          ...prev,
          sidingMeasurements: { ...prev.sidingMeasurements, [key]: value }
      }) : null);
  };

  const handleDownloadPDF = () => {
      const element = document.getElementById('quote-preview-content');
      if (!element || !job) return;
      triggerHaptic(10);
      setIsDownloadingPdf(true);
      
      const html2pdf = (window as any).html2pdf;
      if (!html2pdf) {
           alert("PDF generation library not loaded. Please wait or refresh.");
           setIsDownloadingPdf(false);
           return;
      }
      const opt = {
          margin: [0.3, 0.3],
          filename: `Quote_${job.customerName.replace(/[^a-zA-Z0-9]/g, '_') || 'ProRoof'}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };
      html2pdf().set(opt).from(element).save()
        .then(() => setIsDownloadingPdf(false))
        .catch((err: any) => {
            console.error("PDF Generation Error", err);
            setIsDownloadingPdf(false);
        });
  };

  const handleReportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      setIsParsingReport(true);
      try {
          const data = await parseMeasurementReport(file);
          if (data && job) {
              let newSquares = job.measurements.squaresLayered;
              
              if (data.totalSquares !== undefined && data.totalSquares > 0) {
                  const currentLayer = newSquares[0] || { id: '1', story: 1, squares: 0 };
                  newSquares = [{ ...currentLayer, squares: data.totalSquares }, ...newSquares.slice(1)];
              }

              setJob({
                  ...job,
                  measurements: {
                      ...job.measurements,
                      ...data, 
                      squaresLayered: newSquares
                  }
              });
              alert("Measurements auto-filled from report!");
          } else {
              alert("No data found in report.");
          }
      } catch (err: any) {
          console.error(err);
          alert("Failed to parse report. " + err.message);
      } finally {
          setIsParsingReport(false);
          if (fileReportRef.current) fileReportRef.current.value = '';
      }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
      
      {realAdmin && (
          <div className="bg-red-600 text-white p-2 sticky top-0 z-[60] flex items-center justify-between px-4 shadow-md">
              <div className="flex items-center gap-2">
                  <Eye size={20} className="animate-pulse" />
                  <span className="font-bold text-sm">Viewing as: {user?.firstName} {user?.lastName}</span>
              </div>
              <button onClick={stopImpersonation} className="bg-white text-red-600 px-3 py-1 rounded-full text-xs font-bold hover:bg-red-50 transition-colors">Exit View</button>
          </div>
      )}

      {view === 'auth' && <AuthScreen onLogin={handleLogin} />}

      {view === 'customer' && job && (
          <CustomerQuoteViewer job={job} setJob={setJob} />
      )}

      {view === 'lead_capture' && (
          <LeadCaptureWidget companyId={new URLSearchParams(window.location.search).get('embedId') || ''} />
      )}
      
      {view === 'dashboard' && user && (
          <>
            {user.role === 'super_admin' && !realAdmin ? (
                <SuperAdminDashboard user={user} onImpersonate={handleImpersonate} onLogout={handleLogout} />
            ) : (
                <Dashboard user={user} onOpenProject={handleOpenProject} onCreateProject={handleCreateProject} onOpenSettings={() => { const tempJob = ProjectService.create(user); tempJob.id = ''; setJob(tempJob); setShowSettings(true); }} onLogout={handleLogout} />
            )}
          </>
      )}

      {view === 'editor' && job && (
          <div className="pb-24 md:pb-0">
              <UserGuide isOpen={showGuide} onClose={() => setShowGuide(false)} onStepChange={(s) => setCurrentStep(s)} userId={user?.id || ''} />

              {(job.status === JobStatus.WON || job.status === JobStatus.SIGNED) && (
                  <div className="bg-slate-900 text-white p-3 text-center text-sm font-bold flex items-center justify-center gap-2 sticky top-0 z-50 shadow-md border-b border-slate-700">
                      <Lock size={16} className="text-yellow-400" />
                      PROJECT IS LOCKED. This agreement is signed. Create a new version to modify.
                  </div>
              )}

              <AppHeader 
                  job={job}
                  localName={localName}
                  localAddress={localAddress}
                  currentStep={currentStep}
                  setCurrentStep={setCurrentStep}
                  handleSaveAndExit={handleSaveAndExit}
                  handleSaveProject={() => handleSaveProject()}
                  isSaving={isSaving}
                  isSyncing={isSyncing}
                  isOnline={isOnline}
                  pendingPhotosCount={pendingPhotosCount}
                  handleSync={handleSync}
                  setShowGuide={setShowGuide}
                  toggleHighContrast={toggleHighContrast}
                  isHighContrast={isHighContrast}
                  commitLocalFields={commitLocalFields}
              />

              <div className="max-w-6xl mx-auto p-4 md:p-6">
                  
                  {currentStep === Step.INFO && (
                      <ProjectInfoStep 
                          job={job} setJob={setJob} 
                          onNext={async () => {
                              commitLocalFields();
                              
                              if (!localName || !localAddress) {
                                  alert("Please enter Customer Name and Address.");
                                  return;
                              }
                              
                              await handleSaveProject();
                              setCurrentStep(Step.FIELD_INSPECTION);
                          }}
                          googleScriptLoaded={googleScriptLoaded}
                          mapsError={mapsError}
                          setSolarCoords={setSolarCoords}
                          fetchSolarData={fetchSolarData}
                          localName={localName} setLocalName={setLocalName}
                          localAddress={localAddress} setLocalAddress={setLocalAddress}
                          localPhone={localPhone} setLocalPhone={setLocalPhone}
                          localEmail={localEmail} setLocalEmail={setLocalEmail}
                          commitLocalFields={commitLocalFields}
                      />
                  )}

                  {currentStep === Step.FIELD_INSPECTION && (
                      <FieldInspection 
                          job={job}
                          setJob={setJob}
                          onBack={() => setCurrentStep(Step.INFO)}
                          onNext={async () => {
                              await handleSaveProject();
                              setCurrentStep(Step.MEASUREMENTS);
                          }}
                      />
                  )}

                  {currentStep === Step.MEASUREMENTS && (
                      <MeasurementsStep 
                          job={job}
                          updateMeasurement={updateMeasurement}
                          updateSidingMeasurement={updateSidingMeasurement}
                          googleReferenceSquares={googleReferenceSquares}
                          fileReportRef={fileReportRef}
                          isParsingReport={isParsingReport}
                          handleReportUpload={handleReportUpload}
                          onBack={() => setCurrentStep(Step.FIELD_INSPECTION)}
                          onNext={handleContinueToAccessories}
                      />
                  )}

                  {currentStep === Step.ACCESSORIES && (
                      <AccessoriesStep 
                          job={job} setJob={setJob}
                          updateAccessory={updateAccessory}
                          setAccessoryValue={setAccessoryValue}
                          handleSheathingAll={handleSheathingAll}
                          onBack={() => setCurrentStep(Step.MEASUREMENTS)}
                          onNext={async () => {
                              await handleSaveProject();
                              setCurrentStep(Step.BREAKDOWN);
                          }}
                      />
                  )}

                  {currentStep === Step.BREAKDOWN && (
                      <div className="space-y-6 pb-24">
                          <ScopeAudit job={job} setJob={setJob} />
                          <StickyFooter 
                              onBack={() => setCurrentStep(Step.ACCESSORIES)}
                              onNext={async () => {
                                  await handleSaveProject();
                                  setCurrentStep(Step.PREVIEW);
                              }}
                          />
                      </div>
                  )}

                  {currentStep === Step.PREVIEW && (
                      <div className="space-y-6 pb-24">
                          <QuotePreview job={job} setJob={setJob} onDownload={handleDownloadPDF} />
                          <StickyFooter 
                              onBack={() => setCurrentStep(Step.BREAKDOWN)}
                              onNext={async () => {
                                  await handleSaveProject();
                                  setCurrentStep(Step.VISUALIZER);
                              }}
                              isDownloading={isDownloadingPdf}
                          />
                      </div>
                  )}

                  {currentStep === Step.VISUALIZER && (
                      <div className="h-[calc(100vh-140px)]">
                          <VisualizerStudio 
                              job={job}
                              setJob={setJob}
                              onBack={() => setCurrentStep(Step.PREVIEW)}
                              enableVideo={user?.lightingEnabled}
                          />
                      </div>
                  )}
              </div>
          </div>
      )}

      {showSettings && user && (
          <SettingsModal 
              user={user} 
              setUser={setUser} 
              onClose={() => {
                  setShowSettings(false);
                  if (job && job.id === '') setJob(null);
              }}
              onSolarRetry={() => {
                  if (job && solarCoords) fetchSolarData(solarCoords.lat, solarCoords.lon);
              }}
          />
      )}

      {isSaving && <SavingModal />}
    </div>
  );
}