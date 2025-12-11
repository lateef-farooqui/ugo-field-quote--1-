
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const https = require('https');

// Access API Key from environment variables or use provided fallback
// We prioritize the known working key (AIzaSyApC...) for backend AI/Solar tasks
const apiKey = process.env.API_KEY || "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y";

// Helper to lazy load GoogleGenAI with validation
const getAI = () => {
  // Use the specific Gemini Key regardless of other env vars to ensure backend stability
  const validKey = "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y";

  try {
    const { GoogleGenAI } = require("@google/genai");
    return new GoogleGenAI({ apiKey: validKey });
  } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND') {
        throw new Error('Backend dependency @google/genai is missing. Run npm install in functions folder.');
    }
    throw new Error(`Backend dependency error: ${e.message}`);
  }
};

// Helper for native HTTP requests (Solar API)
const nativeGet = (url) => {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        let json = null;
        try {
            json = JSON.parse(data);
        } catch (e) {
            // response might be text/html on error
        }
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, json, text: data });
      });
    });
    req.on('error', (err) => resolve({ ok: false, status: 0, text: err.message, json: null }));
    req.end();
  });
};

// Helper to clean JSON string from Markdown blocks
const cleanJson = (text) => {
  if (!text) return '{}';
  let clean = text.trim();
  if (clean.startsWith('```json')) {
    clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (clean.startsWith('```')) {
    clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return clean;
};

// 1. Generate Scope of Work
exports.generateScopeOfWork = onCall({ timeoutSeconds: 60 }, async (request) => {
  const { job } = request.data;
  if (!job) return { text: "Error: Job data missing." };

  try {
    const ai = getAI();

    const squaresList = job.measurements?.squaresLayered || [];
    const totalSquares = squaresList.reduce((sum, item) => sum + (item.squares || 0), 0);
    
    const getAccessoriesList = () => {
        const entries = Object.entries(job.accessories || {});
        const active = entries.filter(([_, count]) => count > 0);
        if (active.length === 0) return "None";
        return active.map(([key, count]) => {
            const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
            return `${count} x ${label}`;
        }).join(', ');
    };

    const layers = job.removal?.layers || [];
    const removalDetails = layers.length > 0
      ? `Tear off of ${layers.length} layer(s): ${layers.map(l => l.type).join(', ')}`
      : "No tear off specified";

    const prompt = `
      Act as a professional roofing estimator. Create a formal "Scope of Work" document.
      
      **Project Details:**
      - Customer: ${job.customerName || 'Valued Customer'}
      - Location: ${job.address || 'Project Location'}
      
      **Project Specifications:**
      - Roof Size: ${totalSquares} Squares (inc. ${job.measurements?.wasteFactor || 0}% waste)
      - Pitch: ${job.measurements?.pitch || 0}/12
      - Layers to Remove: ${removalDetails}
      
      **System Components:**
      - Underlayment: ${job.removal?.components?.underlaymentInstall || 'Standard'}
      - Valleys: ${job.removal?.components?.valleyInstall || 'Standard'}
      - Accessories: ${getAccessoriesList()}
      
      **Format Requirements:**
      Please output the response in strictly formatted Markdown.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    return { text: response.text || "Summary generation failed." };

  } catch (error) {
    console.error("Scope Generation Error:", error);
    
    const safeSquares = (job?.measurements?.squaresLayered || []).reduce((s,l)=>s+(l.squares||0),0);
    const safePitch = job?.measurements?.pitch || 0;
    
    const fallbackText = `**Scope of Work (Manual Review Required)**\n\n` +
      `Project for: ${job?.customerName || 'Valued Customer'}\nAddress: ${job?.address || 'Address'}\n\n` +
      `**Specifications:**\n- Roof Size: ${safeSquares} SQ\n` +
      `- Pitch: ${safePitch}/12\n\n` +
      `*Note: AI-generated details are currently unavailable (${error.message}). Please review specifications manually.*`;
      
    return { text: fallbackText };
  }
});

// 2. Generate Compliance Report (Two-Step)
exports.generateComplianceReport = onCall({ timeoutSeconds: 60 }, async (request) => {
  const { job } = request.data;
  if (!job) return { complianceReport: "Error: Missing job data." };
  
  try {
      const ai = getAI();
      
      const searchPrompt = `
        Research local building codes, permit requirements, and recent severe weather history for:
        Address: "${job.address}"
        Date of Interest: "${job.stormDate || "Recent"}"

        Find: Building Dept info, Permit Reqs, Ice/Water Shield codes, Storm history.
      `;

      let reportText = "";
      let sources = [];

      // Step 1: Search (Try with tool first)
      try {
          const searchResponse = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: searchPrompt,
              config: { tools: [{ googleSearch: {} }] } 
          });
          reportText = searchResponse.text || "No report generated.";
          
          if (searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks) {
              searchResponse.candidates[0].groundingMetadata.groundingChunks.forEach((chunk) => {
                  if (chunk.web?.uri && chunk.web?.title) {
                      sources.push({ title: chunk.web.title, uri: chunk.web.uri });
                  }
              });
          }
      } catch (toolError) {
          console.warn("Search Tool Failed, falling back to basic generation:", toolError);
          // Fallback without tools if search fails (avoids 'internal' error on tool failure)
          const fallbackResponse = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: searchPrompt + "\n(Please provide general knowledge based on location if live search is unavailable.)"
          });
          reportText = fallbackResponse.text || "No report generated.";
      }
      
      // Step 2: Extract JSON
      const extractionPrompt = `
        Analyze this report and extract structured data:
        ${reportText}
        Return JSON with: permitRequired (bool), buildingDepartment (object with name, phone, address, website, email, contactPerson).
      `;

      const extractionResponse = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: extractionPrompt,
          config: {
              responseMimeType: "application/json",
              responseSchema: {
                  type: "OBJECT",
                  properties: {
                      permitRequired: { type: "BOOLEAN" },
                      buildingDepartment: {
                          type: "OBJECT",
                          properties: {
                              name: { type: "STRING" },
                              phone: { type: "STRING" },
                              address: { type: "STRING" },
                              website: { type: "STRING" },
                              email: { type: "STRING" },
                              contactPerson: { type: "STRING" }
                          }
                      }
                  }
              }
          }
      });

      let jsonStr = extractionResponse.text || '{}';
      jsonStr = cleanJson(jsonStr);
      const extractedData = JSON.parse(jsonStr);

      return {
          complianceReport: reportText,
          permitRequired: extractedData.permitRequired || false,
          buildingDepartment: extractedData.buildingDepartment || {},
          sources
      };

  } catch (error) {
      console.error("Compliance Generation Error:", error);
      // Graceful fallback
      return {
          complianceReport: `**Verification Unavailable**\n\nSystem encountered an error: ${error.message}. Please verify local codes manually.`,
          permitRequired: false,
          buildingDepartment: {},
          sources: []
      };
  }
});

// 3. Solar API Proxy
exports.findSolarPotential = onCall(async (request) => {
  const { lat, lon } = request.data;
  
  // Use backend fallback key - Must be the Solar/Maps enabled key (Gemini Key)
  const activeKey = "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y"; 

  if (!activeKey || activeKey.includes('AIzaSyBkA7w')) {
      console.warn("Solar API: Missing or placeholder API Key");
      return { solarPotential: null, error: { code: 403, message: 'API Key not configured' } };
  }

  try {
    const url = `https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=${lat}&location.longitude=${lon}&requiredQuality=HIGH&key=${activeKey}`;
    const response = await nativeGet(url);

    if (!response.ok) {
      console.warn(`Solar API Error ${response.status}: ${response.text}`);
      return { solarPotential: null, error: { code: response.status, message: 'Solar data unavailable' } };
    }
    return response.json;
  } catch (error) {
    console.error("Solar Backend Exception:", error);
    return { solarPotential: null, error: { message: error.message } };
  }
});

// 4. Analyze Photo (Vision)
exports.analyzeElevationPhoto = onCall(async (request) => {
    const { base64Image } = request.data;
    if (!base64Image) return { error: "No image data provided" };
    
    try {
        const ai = getAI();
        const prompt = `
            Analyze this house elevation image.
            Return JSON with:
            - sidingMaterial (enum: Vinyl, Brick, Stucco, Wood, Fiber Cement)
            - paintSqFt (number, estimate paintable area)
            - eaveLF (number, estimate visible eave length)
            - rakeLF (number, estimate visible rake length)
            - windows (object with counts: small, standard, large)
            - shutters (number, pairs)
            - doors (object with counts: entry, patio, garage)
            - downspouts (number)
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                    { text: prompt }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        sidingMaterial: { type: "STRING" },
                        paintSqFt: { type: "NUMBER" },
                        eaveLF: { type: "NUMBER" },
                        rakeLF: { type: "NUMBER" },
                        windows: { type: "OBJECT", properties: { small: { type: "NUMBER" }, standard: { type: "NUMBER" }, large: { type: "NUMBER" } } },
                        shutters: { type: "NUMBER" },
                        doors: { type: "OBJECT", properties: { entry: { type: "NUMBER" }, patio: { type: "NUMBER" }, garage: { type: "NUMBER" } } },
                        downspouts: { type: "NUMBER" }
                    }
                }
            }
        });
        
        let jsonStr = response.text || '{}';
        jsonStr = cleanJson(jsonStr);
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("Vision Analysis Error:", error);
        throw new HttpsError('internal', error.message || "AI Analysis Unavailable");
    }
});

// 5. Visualize Exterior (Image Generation)
exports.visualizeExterior = onCall({ timeoutSeconds: 60 }, async (request) => {
    const { base64Image, modifications } = request.data;
    
    try {
        const ai = getAI();
        let promptAction = "A photorealistic architectural renovation. Maintain perspective/environment. Modify:\n";
        
        // Safety check for modifications object
        if (modifications) {
            if (modifications.roof) promptAction += `- ROOF: ${modifications.roof.description}\n`;
            if (modifications.siding) promptAction += `- SIDING: ${modifications.siding.description}\n`;
            if (modifications.windows) promptAction += `- WINDOWS: ${modifications.windows.description}\n`;
            if (modifications.doors) promptAction += `- DOORS: ${modifications.doors.description}\n`;
            if (modifications.garage) promptAction += `- GARAGE: ${modifications.garage.description}\n`;
            if (modifications.deck) promptAction += `- DECK: ${modifications.deck.description}\n`;
            if (modifications.trim) promptAction += `- TRIM: ${modifications.trim.description}\n`;
            if (modifications.custom) promptAction += `\nNote: ${modifications.custom}`;
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                    { text: promptAction }
                ]
            }
        });

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData && part.inlineData.data) {
                return { base64Image: part.inlineData.data };
            }
        }
        throw new Error("No image generated");
    } catch (error) {
        console.error("Visualization Error:", error);
        throw new HttpsError('internal', error.message || "Visualization failed");
    }
});

// 6. Generate Video (Veo)
exports.generateVideoPreview = onCall({ timeoutSeconds: 300 }, async (request) => {
    const { base64Image } = request.data;
    
    try {
        const ai = getAI();
        const prompt = `
            Photorealistic video of this house transitioning DAY to NIGHT.
            Show permanent eaves lighting turning on.
            Sequence: Sunset -> Night -> Warm White Lights -> Holiday Colors -> Cool White Security.
            Keep house structure identical.
        `;

        let operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            prompt: prompt,
            image: { imageBytes: base64Image, mimeType: 'image/jpeg' },
            config: { numberOfVideos: 1, resolution: '720p', aspectRatio: '16:9' }
        });

        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 5000));
            operation = await ai.operations.getVideosOperation({ operation });
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (!downloadLink) throw new Error("No video URI returned.");

        const videoBuffer = await new Promise((resolve, reject) => {
             // Using the hardcoded apiKey variable here to fetch the video (Must be Gemini key)
             const validKey = "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y";
             https.get(`${downloadLink}&key=${validKey}`, (res) => {
                 const chunks = [];
                 res.on('data', c => chunks.push(c));
                 res.on('end', () => resolve(Buffer.concat(chunks)));
                 res.on('error', reject);
             });
        });

        return { base64Video: videoBuffer.toString('base64') };

    } catch (error) {
        console.error("Veo Error:", error);
        throw new HttpsError('internal', error.message || "Video generation failed");
    }
});

// 7. Parse Measurement Report
exports.parseMeasurementReport = onCall({ timeoutSeconds: 60 }, async (request) => {
    const { base64File, mimeType } = request.data;
    
    try {
        const ai = getAI();
        const prompt = `
            Extract roofing measurements. Return JSON:
            - totalSquares (number)
            - pitch (number)
            - overhangLength (number)
            - eaveLength (number)
            - valleyLength (number)
            - hipLength (number)
            - ridgeLength (number)
            - rakeLength (number)
            - wallFlashing (number)
            - stepFlashing (number)
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    { inlineData: { mimeType: mimeType || 'application/pdf', data: base64File } },
                    { text: prompt }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        totalSquares: { type: "NUMBER" },
                        pitch: { type: "NUMBER" },
                        overhangLength: { type: "NUMBER" },
                        eaveLength: { type: "NUMBER" },
                        valleyLength: { type: "NUMBER" },
                        hipLength: { type: "NUMBER" },
                        ridgeLength: { type: "NUMBER" },
                        rakeLength: { type: "NUMBER" },
                        wallFlashing: { type: "NUMBER" },
                        stepFlashing: { type: "NUMBER" }
                    }
                }
            }
        });
        
        let jsonStr = response.text || '{}';
        jsonStr = cleanJson(jsonStr);
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("Parsing Error:", error);
        throw new HttpsError('internal', "Failed to parse report.");
    }
});
