import React, { createContext, useContext, useState, ReactNode } from 'react';
import { JobData, PricingConfig, Accessories, CompanyProfile, Measurements } from '../types';
import { triggerHaptic } from '../utils/ui';

interface JobContextType {
  job: JobData | null;
  setJob: React.Dispatch<React.SetStateAction<JobData | null>>;
  updatePricing: (section: keyof PricingConfig | 'shingles' | 'linear' | 'accessories' | 'underlayment' | 'valley' | 'removal' | 'surcharges' | 'windows' | 'paint' | 'deck' | 'siding' | 'windowCatalogPrices', key: string, value: any) => void;
  updateAccessory: (key: keyof Accessories, change: number) => void;
  setAccessoryValue: (key: keyof Accessories, value: number) => void;
  updateMeasurement: (key: keyof Measurements, value: any) => void;
  updateCompany: (updates: Partial<CompanyProfile>) => void;
}

const JobContext = createContext<JobContextType | undefined>(undefined);

export const JobProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [job, setJob] = useState<JobData | null>(null);

  const updatePricing = (section: string, key: string, value: any) => {
      if (!job) return;
      setJob(prev => {
          if (!prev) return null;
          const newPricing = { ...prev.pricing };
          if (section === 'shingles') {
               // @ts-ignore
              newPricing.shingles[key] = { ...newPricing.shingles[key], ...value };
          } else if (['linear', 'accessories', 'surcharges', 'underlayment', 'valley', 'removal', 'windows', 'paint', 'deck', 'siding', 'windowCatalogPrices'].includes(section)) {
               // @ts-ignore
               newPricing[section][key] = value;
          } else {
               // @ts-ignore
              newPricing[section] = value;
          }
          return { ...prev, pricing: newPricing };
      });
  };

  const updateAccessory = (key: keyof Accessories, change: number) => {
    triggerHaptic(5);
    setJob(prev => {
      if (!prev) return null;
      return {
        ...prev,
        accessories: {
            ...prev.accessories,
            [key]: Math.max(0, prev.accessories[key] + change)
        }
      }
    });
  };
  
  const setAccessoryValue = (key: keyof Accessories, value: number) => {
    setJob(prev => {
      if (!prev) return null;
      return {
        ...prev,
        accessories: {
            ...prev.accessories,
            [key]: Math.max(0, value)
        }
      }
    });
  };

  const updateMeasurement = (key: keyof Measurements, value: any) => {
    setJob(prev => prev ? ({
      ...prev,
      measurements: { ...prev.measurements, [key]: value }
    }) : null);
  };
  
  const updateCompany = (updates: Partial<CompanyProfile>) => {
      if (!job) return;
      setJob(prev => {
          if (!prev) return null;
          return {
             ...prev,
             company: { ...prev.company, ...updates }
          }
      });
  };

  return (
    <JobContext.Provider value={{ 
        job, 
        setJob, 
        updatePricing, 
        updateAccessory, 
        setAccessoryValue, 
        updateMeasurement,
        updateCompany
    }}>
      {children}
    </JobContext.Provider>
  );
};

export const useJob = () => {
  const context = useContext(JobContext);
  if (context === undefined) {
    throw new Error('useJob must be used within a JobProvider');
  }
  return context;
};