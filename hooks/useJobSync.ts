
import React, { useState, useEffect, useRef } from 'react';
import { JobData, User } from '../types';
import { StorageService } from '../services/firebaseBackend';
import { OfflineStorage } from '../services/offlineStorage';

// Constants
const MAX_RETRIES_PER_ITEM = 3;
const SYNC_INTERVAL_MS = 5000;
const BACKOFF_DURATION_MS = 60000; // 60 seconds pause on global failure

export const useJobSync = (
  job: JobData | null, 
  setJob: React.Dispatch<React.SetStateAction<JobData | null>>, 
  user: User | null,
  view: string
) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Set<string>>(new Set());
  
  // Stable Refs to access latest state inside interval without triggering re-renders
  const jobRef = useRef<JobData | null>(null);
  const userRef = useRef<User | null>(null);
  const viewRef = useRef<string>(view);
  const setJobRef = useRef(setJob);
  
  // Sync State Tracking
  const isRunning = useRef(false);
  const failedUploads = useRef<Map<string, number>>(new Map());
  const backoffUntil = useRef<number>(0);

  // Keep refs updated
  useEffect(() => { jobRef.current = job; }, [job]);
  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => { setJobRef.current = setJob; }, [setJob]);

  // Network Listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // MAIN SYNC LOOP
  useEffect(() => {
      const loop = async () => {
          // 1. Basic Checks
          if (!navigator.onLine || isRunning.current) return;
          if (Date.now() < backoffUntil.current) return; // In backoff period
          if (viewRef.current !== 'editor') return;
          
          const currentJob = jobRef.current;
          if (!currentJob || !userRef.current) return;

          // 2. Find Offline Photos
          const offlinePhotos = (currentJob.photos || []).filter(p => p.url?.startsWith('offline:'));
          
          // Filter out items that have already failed max times to stop endless loop
          const actionablePhotos = offlinePhotos.filter(p => {
              const failures = failedUploads.current.get(p.id) || 0;
              return failures < MAX_RETRIES_PER_ITEM;
          });

          if (actionablePhotos.length === 0) {
              if (isSyncing) setIsSyncing(false);
              // Update error state if needed
              if (uploadErrors.size !== failedUploads.current.size) {
                  setUploadErrors(new Set(failedUploads.current.keys()));
              }
              return;
          }

          // 3. Start Sync Cycle
          isRunning.current = true;
          setIsSyncing(true);

          try {
              // Process ONE at a time to avoid flooding
              for (const photo of actionablePhotos) {
                  // Double check failure count inside loop
                  const failures = failedUploads.current.get(photo.id) || 0;
                  if (failures >= MAX_RETRIES_PER_ITEM) continue;

                  // Attempt Upload
                  const success = await processUpload(photo, setJobRef.current);
                  
                  if (!success) {
                      // If one failed, stop this cycle to prevent hammering
                      break;
                  }
              }
          } catch (e) {
              console.error("Sync Loop Fatal Error:", e);
          } finally {
              isRunning.current = false;
              
              // Update Error State for UI
              setUploadErrors(new Set(failedUploads.current.keys()));

              // Update Syncing State
              const remaining = (jobRef.current?.photos || []).filter(p => p.url?.startsWith('offline:'));
              const active = remaining.filter(p => (failedUploads.current.get(p.id) || 0) < MAX_RETRIES_PER_ITEM);
              setIsSyncing(active.length > 0);
          }
      };

      const intervalId = setInterval(loop, SYNC_INTERVAL_MS);
      return () => clearInterval(intervalId);
  }, []); 

  const processUpload = async (photo: any, setJobFunc: React.Dispatch<React.SetStateAction<JobData | null>>): Promise<boolean> => {
      const offlineKey = photo.url.replace('offline:', '');
      
      try {
          // 1. Get Blob
          const blob = await OfflineStorage.getPhoto(offlineKey);
          if (!blob) {
              console.warn(`Sync: Local data missing for ${offlineKey}. Marking as failed.`);
              failedUploads.current.set(photo.id, MAX_RETRIES_PER_ITEM + 1); 
              return true; 
          }

          // 2. Upload
          console.log(`Attempting upload: ${photo.id}`);
          const fileName = `photos/${Date.now()}-${Math.random().toString(36).substr(2, 5)}.jpg`;
          const downloadUrl = await StorageService.uploadFile(blob, fileName);

          if (downloadUrl) {
              console.log(`Upload success: ${photo.id}`);
              
              // 3. Update State
              setJobFunc(prev => {
                  if (!prev) return null;
                  const exists = prev.photos.find(p => p.id === photo.id);
                  if (!exists) return prev;

                  return {
                      ...prev,
                      photos: prev.photos.map(p => 
                          p.id === photo.id ? { ...p, url: downloadUrl } : p
                      )
                  };
              });

              // NOTE: Auto-deletion removed to allow AI Visualizer to access high-res local data.
              // OfflineStorage.removePhoto(offlineKey) is NOT called here.
              
              failedUploads.current.delete(photo.id);
              return true;
          }
          return false;

      } catch (error: any) {
          console.error(`Upload failed for ${photo.id}:`, error);
          
          const count = failedUploads.current.get(photo.id) || 0;
          failedUploads.current.set(photo.id, count + 1);

          if (error.message?.includes('CORS') || error.message?.includes('network') || error.message?.includes('Failed to fetch')) {
              console.warn(`CORS/Network error detected. Pausing sync for ${BACKOFF_DURATION_MS/1000}s.`);
              backoffUntil.current = Date.now() + BACKOFF_DURATION_MS;
          }
          
          return false;
      }
  };

  const handleManualSync = () => {
      if (navigator.onLine) {
          setIsOnline(true);
          backoffUntil.current = 0; 
          failedUploads.current.clear(); 
          setUploadErrors(new Set());
          console.log("Manual sync triggered.");
      } else {
          alert("You are currently offline.");
      }
  };

  const pendingPhotosCount = (job?.photos || []).filter(p => {
      if (!p.url?.startsWith('offline:')) return false;
      if (uploadErrors.has(p.id)) return false;
      return true;
  }).length;

  return {
    isOnline,
    isSyncing,
    pendingPhotosCount,
    uploadErrors,
    handleSync: handleManualSync
  };
};
