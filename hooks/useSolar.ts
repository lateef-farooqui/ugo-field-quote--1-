
import React, { useState, useCallback } from 'react';
import { JobData } from '../types';
import { getWorkingApiKey } from '../utils/apiKeyManager';

export const useSolar = (setJob: React.Dispatch<React.SetStateAction<JobData | null>>) => {
  const [isSolarLoading, setIsSolarLoading] = useState(false);
  const [solarError, setSolarError] = useState<string | null>(null);
  const [hasSolarData, setHasSolarData] = useState(false);

  const fetchSolarData = useCallback(async (lat: string, lon: string) => {
      setIsSolarLoading(true);
      setSolarError(null);
      setHasSolarData(false);

      const apiKey = getWorkingApiKey();
      
      if (!apiKey) {
          setSolarError("API Configuration Error: Working Key missing.");
          return;
      }

      try {
          // Direct Client-Side Call to Google Solar API
          const url = `https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=${lat}&location.longitude=${lon}&requiredQuality=HIGH&key=${apiKey}`;
          
          const response = await fetch(url);
          const data = await response.json();

          if (!response.ok) {
              // Handle specific error codes
              if (response.status === 404) {
                  setSolarError("Solar data not available for this location.");
              } else if (response.status === 403) {
                  setSolarError("Solar API permission denied. Check API key restrictions.");
              } else {
                  setSolarError(data.error?.message || "Solar data unavailable");
              }
              return;
          }

          if (data.solarPotential?.wholeRoofStats?.areaMeters2) {
              const areaSqM = data.solarPotential.wholeRoofStats.areaMeters2;
              const totalSquares = Math.ceil((areaSqM * 10.764) / 100);
              let calculatedPitch = 6;
              
              if (data.solarPotential.roofSegmentStats) {
                  let totalPitchWeight = 0;
                  let count = 0;
                  data.solarPotential.roofSegmentStats.forEach((seg: any) => {
                      if (seg.pitchDegrees) {
                          const pitch12 = Math.round(12 * Math.tan(seg.pitchDegrees * (Math.PI / 180)));
                          totalPitchWeight += pitch12;
                          count++;
                      }
                  });
                  if (count > 0) calculatedPitch = Math.round(totalPitchWeight / count);
              }

              setJob(prev => {
                  if (!prev) return null;
                  return {
                      ...prev,
                      measurements: {
                          ...prev.measurements,
                          squaresLayered: [{ id: '1', story: 1, squares: totalSquares }],
                          pitch: calculatedPitch
                      }
                  };
              });
              setHasSolarData(true);
          } else {
             setSolarError("No roof statistics found for this location.");
          }

      } catch (err: any) {
          console.error("Solar API Error:", err);
          setSolarError("Failed to fetch solar data. Please verify address.");
      } finally {
          setIsSolarLoading(false);
      }
  }, [setJob]);

  return {
    isSolarLoading,
    solarError,
    hasSolarData,
    setHasSolarData,
    fetchSolarData
  };
};
