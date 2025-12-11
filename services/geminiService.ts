import { JobData, BuildingDepartment, Source, ElevationData, PhotoEntry, Measurements } from '../types';
import { OfflineStorage } from './offlineStorage';
import { StorageService } from './firebaseBackend';
import { GoogleGenAI } from "@google/genai";
import { getWorkingApiKey } from '../utils/apiKeyManager';

// ============================================================================
// CONFIGURATION
// ============================================================================

// Define SchemaType locally (not exported by SDK)
const SchemaType = {
    STRING: "STRING",
    NUMBER: "NUMBER",
    INTEGER: "INTEGER",
    BOOLEAN: "BOOLEAN",
    ARRAY: "ARRAY",
    OBJECT: "OBJECT"
} as const;

const AI_CONFIG = {
    models: {
        textAnalysis: 'gemini-2.5-flash',
        imageGeneration: 'gemini-2.5-flash-image',
        videoGeneration: 'veo-3.1-fast-generate-preview'
    },
    video: {
        resolution: '1080p' as const,
        aspectRatio: '16:9' as const,
        maxPollAttempts: 60,
        pollIntervalMs: 5000
    },
    image: {
        temperature: 0.4,
        maxRetries: 3
    },
    timeouts: {
        imageGeneration: 120000, // 2 minutes
        videoGeneration: 300000  // 5 minutes
    }
} as const;

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface ModificationDetail {
    description: string;
}

export interface DesignModifications {
    roof?: ModificationDetail;
    siding?: ModificationDetail;
    windows?: ModificationDetail;
    doors?: ModificationDetail;
    garage?: ModificationDetail;
    deck?: ModificationDetail;
    trim?: ModificationDetail;
    custom?: string;
}

interface ComplianceResult {
    complianceReport: string;
    permitRequired: boolean;
    buildingDepartment: BuildingDepartment;
    sources?: Source[];
}

interface VideoOperation {
    done: boolean;
    response?: {
        generatedVideos?: Array<{
            video?: {
                uri?: string;
            };
        }>;
    };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Initialize Gemini Client with Working API Key
 */
const getAI = () => {
    const key = getWorkingApiKey();
    if (!key) {
        throw new Error("Missing Working API Key for AI operations. Please configure your API key.");
    }
    return new GoogleGenAI({ apiKey: key });
};

/**
 * Convert Blob to Base64 string
 */
const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result as string;
            const base64Data = base64String.includes(',') 
                ? base64String.split(',')[1] 
                : base64String;
            resolve(base64Data);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

/**
 * Validate base64 image data
 */
const validateImageData = (base64Data: string): boolean => {
    if (!base64Data || base64Data.length < 100) {
        throw new Error("Invalid or empty image data");
    }
    try {
        atob(base64Data.substring(0, 100));
        return true;
    } catch {
        throw new Error("Corrupted image data - not valid base64");
    }
};

/**
 * Get image data with fallback priority: Offline Cache > Storage > Remote URL
 */
const getImageData = async (url: string, photoId?: string): Promise<string> => {
    try {
        // Priority 1: Offline Cache by photoId
        if (photoId) {
            try {
                const blob = await OfflineStorage.getPhoto(photoId);
                if (blob && blob.size > 0) {
                    const base64 = await blobToBase64(blob);
                    validateImageData(base64);
                    return base64;
                }
            } catch (e) {
                console.warn("Offline cache fetch failed:", e);
            }
        }
        
        // Priority 2: Offline Protocol URL
        if (url.startsWith('offline:')) {
            const id = url.replace('offline:', '');
            const blob = await OfflineStorage.getPhoto(id);
            if (blob) {
                const base64 = await blobToBase64(blob);
                validateImageData(base64);
                return base64;
            }
            throw new Error("Local image not found in offline storage");
        }

        // Priority 3: Firebase Storage
        if (url.includes('firebasestorage')) {
            const blob = await StorageService.downloadData(url);
            const base64 = await blobToBase64(blob);
            validateImageData(base64);
            return base64;
        }

        // Priority 4: Remote URL fetch
        const response = await fetch(url, { mode: 'cors' });
        if (!response.ok) {
            throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
        }
        const blob = await response.blob();
        const base64 = await blobToBase64(blob);
        validateImageData(base64);
        return base64;

    } catch (error: any) {
        console.error("Error fetching image data:", error);
        throw new Error(`Image fetch failed: ${error.message}`);
    }
};

/**
 * Clean JSON response (remove markdown code fences)
 */
const cleanJson = (text: string): string => {
    if (!text) return '{}';
    let clean = text.trim();
    
    // Remove markdown code fences
    if (clean.startsWith('```json')) {
        clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
        clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    
    return clean;
};

/**
 * Parse JSON with better error handling
 */
const safeJsonParse = (jsonStr: string, context: string): any => {
    try {
        const cleaned = cleanJson(jsonStr);
        return JSON.parse(cleaned);
    } catch (error) {
        console.error(`JSON parse error in ${context}:`, error);
        console.error('Raw response:', jsonStr);
        throw new Error(`Failed to parse ${context} response as JSON`);
    }
};

/**
 * Get detailed error message based on error type
 */
const getDetailedError = (error: any, context: string): string => {
    const baseMsg = error.message || "Unknown error occurred";
    
    if (baseMsg.includes('quota') || baseMsg.includes('429')) {
        return `API quota exceeded. Please try again later or upgrade your plan. (${context})`;
    }
    if (baseMsg.includes('invalid') || baseMsg.includes('400')) {
        return `Invalid request parameters. Please check your input data. (${context})`;
    }
    if (baseMsg.includes('model') || baseMsg.includes('404')) {
        return `AI model unavailable or incorrect model specified. (${context})`;
    }
    if (baseMsg.includes('timeout')) {
        return `Operation timed out. The request took too long to process. (${context})`;
    }
    if (baseMsg.includes('unauthorized') || baseMsg.includes('401')) {
        return `API key invalid or unauthorized. Please check your credentials. (${context})`;
    }
    
    return `${context}: ${baseMsg}`;
};

/**
 * Poll video generation operation with progress logging
 */
const pollVideoGeneration = async (
    ai: any, 
    initialOperation: any
): Promise<any> => {
    let operation = initialOperation;
    let attempts = 0;
    const maxAttempts = AI_CONFIG.video.maxPollAttempts;
    
    while (!operation.done && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, AI_CONFIG.video.pollIntervalMs));
        
        try {
            operation = await ai.operations.getVideosOperation({ operation });
        } catch (error) {
            console.error(`Video polling error at attempt ${attempts}:`, error);
            throw new Error(`Video generation polling failed: ${error}`);
        }
        
        attempts++;
        
        // Log progress every 30 seconds
        if (attempts % 6 === 0) {
            const elapsed = (attempts * AI_CONFIG.video.pollIntervalMs) / 1000;
            console.log(`Video generation in progress... ${elapsed}s elapsed`);
        }
    }
    
    if (!operation.done) {
        const totalTime = (maxAttempts * AI_CONFIG.video.pollIntervalMs) / 1000;
        throw new Error(`Video generation timeout after ${totalTime} seconds`);
    }
    
    return operation;
};

// ============================================================================
// MAIN AI OPERATIONS
// ============================================================================

/**
 * Analyze elevation photo to extract building measurements and features
 */
export const analyzeElevationPhoto = async (
    photoEntry: PhotoEntry
): Promise<Partial<ElevationData> | null> => {
    try {
        const ai = getAI();
        const base64Image = await getImageData(photoEntry.url || '', photoEntry.id);
        
        const elevationSchema = {
            type: SchemaType.OBJECT,
            properties: {
                sidingMaterial: {
                    type: SchemaType.STRING,
                    enum: ["Vinyl", "Brick", "Stucco", "Wood", "Fiber Cement", "Stone", "Metal", "Composite", "Unknown"],
                    description: "Primary exterior siding material"
                },
                paintSqFt: {
                    type: SchemaType.NUMBER,
                    description: "Estimated paintable surface area in square feet"
                },
                eaveLF: {
                    type: SchemaType.NUMBER,
                    description: "Total horizontal eave length in linear feet"
                },
                rakeLF: {
                    type: SchemaType.NUMBER,
                    description: "Total sloped rake edge length in linear feet"
                },
                windows: {
                    type: SchemaType.OBJECT,
                    properties: {
                        small: { 
                            type: SchemaType.INTEGER,
                            description: "Windows under 15 sq ft"
                        },
                        standard: { 
                            type: SchemaType.INTEGER,
                            description: "Windows 15-30 sq ft"
                        },
                        large: { 
                            type: SchemaType.INTEGER,
                            description: "Windows over 30 sq ft"
                        }
                    },
                    required: ["small", "standard", "large"]
                },
                shutters: {
                    type: SchemaType.INTEGER,
                    description: "Number of decorative shutter pairs"
                },
                doors: {
                    type: SchemaType.OBJECT,
                    properties: {
                        entry: { 
                            type: SchemaType.INTEGER,
                            description: "Entry/front doors"
                        },
                        patio: { 
                            type: SchemaType.INTEGER,
                            description: "Patio/sliding doors"
                        },
                        garage: { 
                            type: SchemaType.INTEGER,
                            description: "Garage doors"
                        }
                    },
                    required: ["entry", "patio", "garage"]
                },
                downspouts: {
                    type: SchemaType.INTEGER,
                    description: "Number of visible gutter downspouts"
                },
                confidence: {
                    type: SchemaType.STRING,
                    enum: ["high", "medium", "low"],
                    description: "Overall analysis confidence level"
                },
                notes: {
                    type: SchemaType.STRING,
                    description: "Additional observations or caveats"
                }
            },
            required: ["sidingMaterial", "confidence"]
        };
        
        const prompt = `
You are a professional building estimator analyzing this house elevation photograph.

ANALYZE AND EXTRACT:

1. **Siding Material**: Identify the primary exterior cladding material
2. **Paintable Area**: Estimate total square footage of paintable exterior surfaces
3. **Eave Length**: Measure all horizontal eave edges (linear feet)
4. **Rake Length**: Measure all sloped roof edges (linear feet)
5. **Windows**: Count and categorize by approximate size:
   - Small: < 15 sq ft (typical bathroom windows)
   - Standard: 15-30 sq ft (typical bedroom/living windows)
   - Large: > 30 sq ft (picture windows, bay windows)
6. **Shutters**: Count pairs of decorative shutters
7. **Doors**: Categorize all visible doors (entry, patio/sliding, garage)
8. **Downspouts**: Count visible gutter downspout locations

CONFIDENCE LEVELS:
- **high**: Clear, well-lit photo with unobstructed view of elevation
- **medium**: Partial obstruction, angled view, or moderate lighting
- **low**: Poor image quality, heavy obstruction, or unclear features

INSTRUCTIONS:
- Provide best estimates based on visible portions
- Scale measurements proportionally from visible elements
- Note any limitations in the "notes" field
- Be conservative with estimates if uncertain

Return accurate JSON data matching the schema.
        `.trim();

        const response = await ai.models.generateContent({
            model: AI_CONFIG.models.textAnalysis,
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                    { text: prompt }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: elevationSchema
            }
        });

        const result = safeJsonParse(response.text || '{}', 'elevation analysis');
        
        // Validation warnings
        if (result.confidence === 'low') {
            console.warn("⚠️ Low confidence elevation analysis - results may be inaccurate");
        }
        
        return result;

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Elevation Photo Analysis');
        console.error(detailedError);
        throw new Error(detailedError);
    }
};

/**
 * Parse measurement report (PDF/Image) to extract roofing data
 */
export const parseMeasurementReport = async (
    file: File
): Promise<Partial<Measurements> & { totalSquares?: number }> => {
    try {
        const ai = getAI();
        const base64File = await blobToBase64(file);
        
        const measurementSchema = {
            type: SchemaType.OBJECT,
            properties: {
                totalSquares: {
                    type: SchemaType.NUMBER,
                    description: "Total roof area in squares (1 square = 100 sq ft)"
                },
                pitch: {
                    type: SchemaType.NUMBER,
                    description: "Roof pitch (rise over 12 inch run)"
                },
                overhangLength: {
                    type: SchemaType.NUMBER,
                    description: "Total overhang length in linear feet"
                },
                eaveLength: {
                    type: SchemaType.NUMBER,
                    description: "Total eave length in linear feet"
                },
                valleyLength: {
                    type: SchemaType.NUMBER,
                    description: "Total valley length in linear feet"
                },
                hipLength: {
                    type: SchemaType.NUMBER,
                    description: "Total hip length in linear feet"
                },
                ridgeLength: {
                    type: SchemaType.NUMBER,
                    description: "Total ridge length in linear feet"
                },
                rakeLength: {
                    type: SchemaType.NUMBER,
                    description: "Total rake edge length in linear feet"
                },
                wallFlashing: {
                    type: SchemaType.NUMBER,
                    description: "Wall flashing length in linear feet"
                },
                stepFlashing: {
                    type: SchemaType.NUMBER,
                    description: "Step flashing length in linear feet"
                },
                confidence: {
                    type: SchemaType.STRING,
                    enum: ["high", "medium", "low"]
                }
            },
            required: ["totalSquares"]
        };
        
        const prompt = `
You are analyzing a roofing measurement report document.

EXTRACT ALL MEASUREMENTS:

**Primary Measurements:**
- Total Squares (roof area in 100 sq ft units)
- Roof Pitch (X/12 format)

**Linear Measurements (in feet):**
- Overhang length
- Eave length (horizontal edges)
- Valley length (internal angles)
- Hip length (external angles)
- Ridge length (peak lines)
- Rake length (gable edges)
- Wall flashing (where roof meets walls)
- Step flashing (along slopes)

**Instructions:**
- Extract all numeric values precisely as stated
- Convert all measurements to the specified units
- If a measurement is missing, omit that field
- Set confidence based on document clarity and completeness

Return structured JSON data matching the schema.
        `.trim();

        const response = await ai.models.generateContent({
            model: AI_CONFIG.models.textAnalysis,
            contents: {
                parts: [
                    { 
                        inlineData: { 
                            mimeType: file.type || 'application/pdf', 
                            data: base64File 
                        } 
                    },
                    { text: prompt }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: measurementSchema
            }
        });

        const result = safeJsonParse(response.text || '{}', 'measurement report parsing');
        
        return result;

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Measurement Report Parsing');
        console.error(detailedError);
        throw new Error(detailedError);
    }
};

/**
 * Generate photorealistic roof/exterior visualization with modifications
 */
export const generateRoofVisualization = async ({
    originalImageUrl,
    photoId,
    modifications
}: {
    originalImageUrl: string;
    photoId?: string;
    modifications: DesignModifications;
}): Promise<string | null> => {
    try {
        const ai = getAI();
        const base64Image = await getImageData(originalImageUrl, photoId);
        
        // Build structured modification instructions
        const modificationsList: string[] = [];
        
        if (modifications.roof) {
            modificationsList.push(
                `**ROOF SYSTEM**: ${modifications.roof.description}\n` +
                `  → Maintain exact roof pitch, lines, valleys, hips, and ridges\n` +
                `  → Apply new material/color to visible roof surfaces only`
            );
        }
        
        if (modifications.siding) {
            modificationsList.push(
                `**EXTERIOR SIDING**: ${modifications.siding.description}\n` +
                `  → Preserve exact wall structure, dimensions, and architectural details\n` +
                `  → Apply new material/color/texture to exterior walls`
            );
        }
        
        if (modifications.windows) {
            modificationsList.push(
                `**WINDOWS**: ${modifications.windows.description}\n` +
                `  → Keep exact window placement, sizes, and quantities\n` +
                `  → Modify frame style/color as specified`
            );
        }
        
        if (modifications.doors) {
            modificationsList.push(
                `**DOORS**: ${modifications.doors.description}\n` +
                `  → Maintain door positions, sizes, and swing directions\n` +
                `  → Update door style/material/color as specified`
            );
        }
        
        if (modifications.garage) {
            modificationsList.push(
                `**GARAGE**: ${modifications.garage.description}\n` +
                `  → Preserve garage structure and opening dimensions\n` +
                `  → Modify door panel style/color as specified`
            );
        }
        
        if (modifications.deck) {
            modificationsList.push(
                `**DECK/PATIO**: ${modifications.deck.description}\n` +
                `  → Maintain deck layout and railing structure\n` +
                `  → Update materials/finishes as specified`
            );
        }
        
        if (modifications.trim) {
            modificationsList.push(
                `**TRIM/ACCENTS**: ${modifications.trim.description}\n` +
                `  → Keep trim locations and profiles\n` +
                `  → Change colors/materials as specified`
            );
        }

        const prompt = `
TASK: Professional Architectural Renovation Visualization

ORIGINAL IMAGE REFERENCE:
Use the provided house photograph as the exact structural base.

═══════════════════════════════════════════════════════════════

MODIFICATIONS TO APPLY:

${modificationsList.join('\n\n')}

${modifications.custom ? `\n**ADDITIONAL REQUIREMENTS:**\n${modifications.custom}\n` : ''}

═══════════════════════════════════════════════════════════════

STRICT PRESERVATION REQUIREMENTS:

✓ **Geometry**: Maintain EXACT house geometry
  - All roof pitches, angles, and slopes
  - Wall heights and proportions
  - Window and door dimensions
  - Structural lines and edges

✓ **Perspective**: Keep EXACT camera viewpoint
  - Same viewing angle
  - Same distance/zoom level
  - Same lens distortion characteristics

✓ **Environment**: Preserve surrounding context
  - Sky and weather conditions
  - Landscaping and vegetation
  - Driveway, walkways, and hardscaping
  - Neighboring structures (if visible)
  - Lighting direction and time of day

✓ **Lighting**: Match existing light conditions
  - Sun angle and intensity
  - Shadow directions and softness
  - Natural light color temperature
  - Ambient lighting levels

═══════════════════════════════════════════════════════════════

QUALITY STANDARDS:

🎯 **Photorealism**: Professional architectural photography quality
🎯 **Resolution**: Sharp, high-detail rendering
🎯 **Materials**: Realistic textures with proper:
   - Reflectivity and sheen
   - Surface depth and grain
   - Weathering and natural variation
🎯 **Color Accuracy**: True-to-life color representation
🎯 **Consistency**: Uniform lighting across all modified surfaces
🎯 **Natural Integration**: Seamless blending of old and new elements

═══════════════════════════════════════════════════════════════

CRITICAL CONSTRAINTS:

⚠️ Apply modifications ONLY to the specified building elements
⚠️ Do NOT alter: foundation, landscaping, sky, trees, driveways
⚠️ Do NOT add: people, vehicles, furniture, decorations
⚠️ Do NOT change: time of day, weather, season, or lighting
⚠️ Do NOT distort: proportions, perspective, or structural geometry

═══════════════════════════════════════════════════════════════

OUTPUT: Single photorealistic image showing the renovated house from the identical viewpoint with specified modifications applied professionally.
        `.trim();

        const response = await ai.models.generateContent({
            model: AI_CONFIG.models.imageGeneration,
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                    { text: prompt }
                ]
            },
            config: {
                temperature: AI_CONFIG.image.temperature
            }
        });

        // Extract image data from response
        const candidates = response.candidates || [];
        for (const candidate of candidates) {
            const parts = candidate.content?.parts || [];
            for (const part of parts) {
                if (part.inlineData && part.inlineData.data) {
                    const imageData = part.inlineData.data;
                    validateImageData(imageData);
                    return `data:image/png;base64,${imageData}`;
                }
            }
        }
        
        throw new Error("No image data returned from AI model");

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Roof Visualization Generation');
        console.error(detailedError);
        
        // Provide helpful error messages
        if (error.message?.includes('model')) {
            throw new Error(
                'Image generation model unavailable. Please verify the model name ' +
                `"${AI_CONFIG.models.imageGeneration}" is correct for your API version.`
            );
        }
        
        throw new Error(detailedError);
    }
};

/**
 * Generate lighting showcase video demonstrating permanent LED track lighting capabilities
 * Shows Jellyfish-style installation with individual LED nodes along all roof edges
 */
export const generateLightingVideo = async (
    originalImageUrl: string,
    photoId?: string
): Promise<string | null> => {
    try {
        const ai = getAI();
        const base64Image = await getImageData(originalImageUrl, photoId);
        const apiKey = getWorkingApiKey();
        
        const prompt = `
Create a photorealistic time-lapse video of this house from DAY to NIGHT showing permanent architectural LED lighting with festive background music.

LIGHTING INSTALLATION:
- Permanent LED track lighting installed along ALL roof edges (every horizontal eave and every sloped rake)
- Individual LED light nodes mounted every 12 inches in continuous aluminum tracks
- Tracks mounted under the soffit/fascia, lights face downward
- During daytime: tracks are barely visible, blend with trim color
- At night: individual LED nodes clearly visible as distinct points of light along entire roofline perimeter
- NOT Christmas string lights - these are permanent architectural fixtures (Jellyfish/Trimlight style)
- Each node is a small puck with RGB LED capability
- Clean architectural installation - NO decorations, NO Santa, NO wreaths, NO garland

VIDEO SEQUENCE (smooth 8-10 second progression):

1. SUNSET (15%) - Golden hour, natural warm light, LED tracks barely visible along all eaves and rakes

2. DUSK (10%) - Sky turning purple-orange, LEDs begin glowing at 20% brightness, nodes becoming visible

3. WARM WHITE MODE (20%) - Full night, soft warm white (2700K) LEDs at 100%, elegant lighting on entire roofline

4. GAME DAY MODE (15%) - Dynamic team colors (red/white or blue/yellow) with chase patterns

5. HOLIDAY MODE (15%) - Festive colors: Christmas red/green, then patriotic red/white/blue, then Halloween orange/purple

6. SECURITY MODE (15%) - Bright cool white (5000K) at maximum brightness, full perimeter illumination

7. RETURN TO WARM WHITE (10%) - Smooth transition back to elegant warm white accent lighting

AUDIO:
Include upbeat, festive background music that is fun and celebratory. Music should enhance the visual showcase with positive energy.

CRITICAL REQUIREMENTS:
✓ Show LED nodes along EVERY roof edge - all horizontal eaves AND all sloped rakes
✓ Individual light nodes at 12 inch spacing (not continuous strips)
✓ Light shines DOWNWARD from under soffit onto walls and ground
✓ House structure NEVER changes - only sky and lighting effects change
✓ Camera completely static - no movement or panning
✓ DO NOT ADD: Santa, decorations, wreaths, garland, snowmen, or any holiday props
✓ ONLY the permanent LED lights change colors - nothing else added to the house

Keep the house, landscaping, and camera angle absolutely identical throughout.
        `.trim();

        console.log('🎬 Starting Jellyfish lighting video generation with music...');
        
        let operation = await ai.models.generateVideos({
            model: AI_CONFIG.models.videoGeneration,
            prompt: prompt,
            image: { 
                imageBytes: base64Image, 
                mimeType: 'image/jpeg' 
            },
            config: { 
                numberOfVideos: 1, 
                resolution: AI_CONFIG.video.resolution,
                aspectRatio: AI_CONFIG.video.aspectRatio
            }
        });

        console.log('⏳ Video generation initiated, polling for completion...');
        
        // Poll until complete
        operation = await pollVideoGeneration(ai, operation);
        
        console.log('✅ Video generation complete, downloading...');

        // Extract download URI
        const downloadUri = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (!downloadUri) {
            throw new Error("No video URI returned from generation operation");
        }

        // Download the video file
        const videoUrl = `${downloadUri}${downloadUri.includes('?') ? '&' : '?'}key=${apiKey}`;
        const videoResponse = await fetch(videoUrl);
        
        if (!videoResponse.ok) {
            throw new Error(
                `Failed to download generated video: ${videoResponse.status} ${videoResponse.statusText}`
            );
        }
        
        const videoBlob = await videoResponse.blob();
        
        // Convert to base64 data URI
        const videoBase64 = await blobToBase64(videoBlob);
        const dataUri = `data:video/mp4;base64,${videoBase64}`;
        
        console.log('✅ Jellyfish lighting video successfully generated with music');
        
        return dataUri;

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Lighting Video Generation');
        console.error(detailedError);
        throw new Error(detailedError);
    }
};

/**
 * Generate professional Scope of Work document from job data
 */
export const generateScopeOfWork = async (job: JobData): Promise<string> => {
    try {
        const ai = getAI();
        
        // Calculate totals
        const squaresList = job.measurements?.squaresLayered || [];
        const totalSquares = squaresList.reduce((sum, item) => sum + (item.squares || 0), 0);
        
        // Build accessories list
        const getAccessoriesList = (): string => {
            const entries = Object.entries(job.accessories || {});
            const active = entries.filter(([_, count]) => count > 0);
            if (active.length === 0) return "None specified";
            return active.map(([key, count]) => {
                const label = key
                    .replace(/([A-Z])/g, ' $1')
                    .replace(/^./, str => str.toUpperCase())
                    .trim();
                return `${count} × ${label}`;
            }).join(', ');
        };

        // Build removal details
        const layers = job.removal?.layers || [];
        const removalDetails = layers.length > 0
            ? `Tear-off of ${layers.length} existing layer(s): ${layers.map(l => l.type).join(', ')}`
            : "No tear-off required (new construction or overlay)";

        // Prepare component strings
        const comps = job.removal?.components;
        
        const iceWaterParts = [];
        if (comps?.iceWaterEave && comps.iceWaterEave !== 'N/A') iceWaterParts.push(`Eaves (${comps.iceWaterEave})`);
        if (comps?.iceWaterValley && comps.iceWaterValley !== 'N/A') iceWaterParts.push(`Valleys (${comps.iceWaterValley})`);
        if (comps?.iceWaterRake && comps.iceWaterRake !== 'N/A') iceWaterParts.push(`Rakes (${comps.iceWaterRake})`);
        const iceWaterText = iceWaterParts.length > 0 ? `**Ice & Water Shield**: ${iceWaterParts.join(', ')}` : '';

        const ventParts = [];
        if (comps?.existingRidgeVent && comps.existingRidgeVent !== 'N/A') ventParts.push(`Ridge Vent (${comps.existingRidgeVent})`);
        const ventText = ventParts.length > 0 ? `**Ventilation**: ${ventParts.join(', ')}` : '';

        const dripParts = [];
        if (comps?.dripEdgeEave && comps.dripEdgeEave !== 'N/A') dripParts.push(`Eaves (${comps.dripEdgeEave})`);
        if (comps?.dripEdgeRake && comps.dripEdgeRake !== 'N/A') dripParts.push(`Rakes (${comps.dripEdgeRake})`);
        const dripText = dripParts.length > 0 ? `**Drip Edge**: ${dripParts.join(', ')}` : '';

        const prompt = `
You are a professional roofing estimator creating a formal "Scope of Work" document.

═══════════════════════════════════════════════════════════════════════════
PROJECT INFORMATION
═══════════════════════════════════════════════════════════════════════════

**Customer**: ${job.customerName || 'Valued Customer'}
**Property Address**: ${job.address || 'Project Location'}
**Project Date**: ${job.stormDate || new Date().toLocaleDateString()}
${job.id ? `**Job Number**: ${job.id}` : ''}

═══════════════════════════════════════════════════════════════════════════
ROOF SPECIFICATIONS
═══════════════════════════════════════════════════════════════════════════

**Total Roof Area**: ${totalSquares} Squares (including ${job.measurements?.wasteFactor || 0}% waste factor)
**Roof Pitch**: ${job.measurements?.pitch || 'TBD'}/12
**Roof Type**: Standard residential

**Measurements**:
${job.measurements?.eaveLength ? `- Eave Length: ${job.measurements.eaveLength} LF` : ''}
${job.measurements?.rakeLength ? `- Rake Length: ${job.measurements.rakeLength} LF` : ''}
${job.measurements?.ridgeLength ? `- Ridge Length: ${job.measurements.ridgeLength} LF` : ''}
${job.measurements?.valleyLength ? `- Valley Length: ${job.measurements.valleyLength} LF` : ''}
${job.measurements?.hipLength ? `- Hip Length: ${job.measurements.hipLength} LF` : ''}

═══════════════════════════════════════════════════════════════════════════
SCOPE OF WORK
═══════════════════════════════════════════════════════════════════════════

**Removal Work**:
${removalDetails}

**Underlayment System**:
${job.removal?.components?.underlaymentInstall || 'Standard synthetic underlayment installation per code'}

**Valley System**:
${job.removal?.components?.valleyInstall || 'Standard valley flashing installation'}

**Flashing & Accessories**:
${getAccessoriesList()}

${iceWaterText}
${ventText}
${dripText}

═══════════════════════════════════════════════════════════════════════════
ADDITIONAL NOTES
═══════════════════════════════════════════════════════════════════════════

${job.notes || 'Standard installation practices and manufacturer specifications will be followed throughout the project.'}

═══════════════════════════════════════════════════════════════════════════

IMPORTANT: Format this as a professional Scope of Work document with:
- Clear section headers
- Proper formatting
- Professional language
- Itemized work breakdown
- Any relevant disclaimers or warranty information

DO NOT include any signature section, acceptance section, or sign here sections as those are handled separately in our system.

Output in clean, well-structured Markdown format suitable for client presentation.
        `.trim();

        const response = await ai.models.generateContent({
            model: AI_CONFIG.models.textAnalysis,
            contents: prompt
        });

        const scopeDocument = response.text || "Scope of Work generation failed.";
        
        return scopeDocument;

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Scope of Work Generation');
        console.error(detailedError);
        return `# Error Generating Scope of Work\n\n${detailedError}\n\nPlease try again or contact support.`;
    }
};

/**
 * Generate compliance report with permit requirements and building department info
 * Uses Google Search grounding for current, accurate local information
 */
export const generateComplianceReport = async (job: JobData): Promise<ComplianceResult | null> => {
    try {
        const ai = getAI();
        
        // Step 1: Research with Google Search
        const searchPrompt = `
Research current building codes and permit requirements for roofing work at this location:

**Address**: ${job.address || 'Unknown location'}
**Storm Date**: ${job.stormDate || 'Recent'}
**Project Type**: Roof replacement/repair

FIND AND REPORT:

1. **Building Department Information**:
   - Official department name
   - Physical address
   - Phone number
   - Website URL
   - Email contact
   - Hours of operation
   - Primary contact person (if available)

2. **Permit Requirements**:
   - Is a roofing permit required for this location?
   - Permit application process
   - Required documentation
   - Estimated permit costs
   - Processing timeframes

3. **Local Building Codes**:
   - Specific roofing codes for this jurisdiction
   - Ice & water shield requirements
   - Underlayment specifications
   - Ventilation requirements
   - Wind rating requirements

4. **Recent Weather Events**:
   - Recent severe weather in this area (hail, wind, hurricanes)
   - Dates of significant storms
   - Impact on local roofing codes/requirements

Provide comprehensive, current information with specific details.
        `.trim();

        console.log('🔍 Researching building codes and requirements...');

        const searchResponse = await ai.models.generateContent({
            model: AI_CONFIG.models.textAnalysis,
            contents: searchPrompt,
            config: {
                tools: [{ googleSearch: {} }]
            }
        });

        const reportText = searchResponse.text || "No compliance information generated.";

        console.log('✅ Compliance research completed');

        // Step 2: Extract structured data from the report
        const extractionSchema = {
            type: SchemaType.OBJECT,
            properties: {
                permitRequired: {
                    type: SchemaType.BOOLEAN,
                    description: "Whether a permit is required for this roofing project"
                },
                buildingDepartment: {
                    type: SchemaType.OBJECT,
                    properties: {
                        name: { 
                            type: SchemaType.STRING,
                            description: "Official name of the building department"
                        },
                        address: { 
                            type: SchemaType.STRING,
                            description: "Physical address of building department"
                        },
                        phone: { 
                            type: SchemaType.STRING,
                            description: "Contact phone number"
                        },
                        website: { 
                            type: SchemaType.STRING,
                            description: "Official website URL"
                        },
                        email: { 
                            type: SchemaType.STRING,
                            description: "Contact email address"
                        },
                        contactPerson: { 
                            type: SchemaType.STRING,
                            description: "Primary contact person name"
                        }
                    },
                    required: ["name"]
                },
                permitCost: {
                    type: SchemaType.STRING,
                    description: "Estimated permit cost or fee range"
                },
                specialRequirements: {
                    type: SchemaType.ARRAY,
                    items: { type: SchemaType.STRING },
                    description: "List of special requirements or codes"
                }
            },
            required: ["permitRequired", "buildingDepartment"]
        };

        const extractionPrompt = `
Analyze the following compliance research report and extract structured data.

REPORT:
${reportText}

Extract and structure the key information according to the provided schema.
If information is not available, use empty strings or appropriate defaults.
        `.trim();

        const extractionResponse = await ai.models.generateContent({
            model: AI_CONFIG.models.textAnalysis,
            contents: extractionPrompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: extractionSchema
            }
        });

        const extractedData = safeJsonParse(
            extractionResponse.text || '{}',
            'compliance data extraction'
        );

        return {
            complianceReport: reportText,
            permitRequired: extractedData.permitRequired || false,
            buildingDepartment: extractedData.buildingDepartment || {
                name: '',
                address: '',
                phone: '',
                website: '',
                email: '',
                contactPerson: ''
            }
        };

    } catch (error: any) {
        const detailedError = getDetailedError(error, 'Compliance Report Generation');
        console.error(detailedError);
        
        // Return error state instead of throwing
        return {
            complianceReport: `# Compliance Report Error\n\n${detailedError}\n\nUnable to retrieve building code information. Please contact your local building department directly.`,
            permitRequired: false,
            buildingDepartment: {
                name: 'Unknown',
                address: '',
                phone: '',
                website: '',
                email: '',
                contactPerson: ''
            }
        };
    }
};

// ============================================================================
// EXPORTS
// ============================================================================

export {
    AI_CONFIG,
    getAI,
    getImageData,
    cleanJson,
    safeJsonParse,
    validateImageData,
    getDetailedError
};