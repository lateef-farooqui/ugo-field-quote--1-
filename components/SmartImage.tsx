
import React, { useState, useEffect } from 'react';
import { OfflineStorage } from '../services/offlineStorage';
import { StorageService } from '../services/firebaseBackend';
import { Loader2, ImageOff } from 'lucide-react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({ src, className, alt, ...props }) => {
  const [displaySrc, setDisplaySrc] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    let active = true;
    
    // Reset state when prop changes
    setIsLoading(true);
    setError(false);
    setIsRecovering(false);
    setDisplaySrc(undefined);

    const resolveSrc = async () => {
      if (!src) {
          if(active) setIsLoading(false);
          return;
      }

      // 1. Offline Blob Strategy
      if (src.startsWith('offline:')) {
        try {
          const id = src.replace('offline:', '');
          const blob = await OfflineStorage.getPhoto(id);
          if (blob && active) {
            if (blob.size === 0) {
                // Quietly warn, don't spam error log
                console.debug(`SmartImage: Empty blob found for ${id}`);
                setError(true);
            } else {
                const objectUrl = URL.createObjectURL(blob);
                setDisplaySrc(objectUrl);
            }
          } else if (active) {
            // Not found in IDB
            setError(true);
          }
        } catch (e) {
          // Suppress offline storage errors
          if (active) setError(true);
        } finally {
          if (active) setIsLoading(false);
        }
        return;
      } 
      
      // 2. Remote URL Strategy
      if (active) {
          setDisplaySrc(src);
          setIsLoading(false);
      }
    };

    resolveSrc();

    return () => {
      active = false;
      // Cleanup object URLs if we created any in this scope
      if (displaySrc && displaySrc.startsWith('blob:')) {
          URL.revokeObjectURL(displaySrc);
      }
    };
  }, [src]);

  // Handle Image Load Error (likely CORS or 403 or 404 or Quota)
  const handleError = async () => {
      if (!src || isRecovering || src.startsWith('offline:') || src.startsWith('blob:') || src.startsWith('data:')) {
          // If it's already a local blob/data URL and failed, we can't recover it via network
          setError(true);
          setIsLoading(false);
          return;
      }

      // If standard image load failed, try SDK recovery
      // This helps with CORS but also might hit quota limits.
      // We need to be careful not to spam console if quota is hit or object is missing.
      setIsRecovering(true);
      setIsLoading(true);

      try {
          // Fallback: Download bytes via SDK
          const blob = await StorageService.downloadData(src);
          const recoveryUrl = URL.createObjectURL(blob);
          setDisplaySrc(recoveryUrl);
          setIsLoading(false);
      } catch (e: any) {
          // Check for Quota or 402/403/404 specific errors to suppress noise
          const msg = e.message || '';
          if (
              msg.includes('quota') || 
              msg.includes('402') || 
              msg.includes('403') ||
              msg.includes('object-not-found') || // File deleted or path mismatch
              msg.includes('404')
          ) {
              // Silent failure for missing files or quota
              console.debug("SmartImage: Load failed (Recoverable)", msg);
          } else {
              console.warn("SmartImage: Recovery failed", msg);
          }
          setError(true);
          setIsLoading(false);
      } finally {
          setIsRecovering(false);
      }
  };

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <ImageOff size={24} />
      </div>
    );
  }

  if (isLoading || !displaySrc) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-50 text-blue-500 gap-2 ${className}`}>
        <Loader2 className="animate-spin" size={24} />
        {isRecovering && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Recovering...</span>}
      </div>
    );
  }

  return (
      <img 
        src={displaySrc} 
        alt={alt} 
        className={className} 
        {...props} 
        onError={handleError}
        onLoad={() => setIsLoading(false)}
      />
  );
};
