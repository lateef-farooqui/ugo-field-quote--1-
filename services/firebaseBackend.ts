
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import "firebase/compat/storage";
import { auth, db, storage, firebaseConfig } from "../firebaseConfig";
import { JobData, User, PricingConfig, CompanyProfile, ProjectMetadata, JobStatus, MaterialType, UserRole, SidingType, WindowBrand, DeckMaterial, WindowStyle, WindowFrameType, WindowGlassType, WindowInstallType, ElevationData } from '../types';
import { DEFAULT_PRICING, DEFAULT_COMPANY } from '../constants';

// Helper function to deeply clean data for Firestore
const cleanFirestoreData = (obj: any): any => {
    if (obj === null || obj === undefined) {
        return null;
    }
    
    // Check for FieldValue markers
    if (obj && typeof obj === 'object' && obj._methodName) {
        return undefined; // Will be filtered out
    }
    
    if (Array.isArray(obj)) {
        return obj
            .map(item => cleanFirestoreData(item))
            .filter(item => item !== undefined);
    }
    
    if (typeof obj === 'object') {
        const cleaned: any = {};
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                const value = obj[key];
                
                // Skip undefined values
                if (value === undefined) continue;
                
                // Skip FieldValue markers
                if (value && typeof value === 'object' && value._methodName) {
                    continue;
                }
                
                // Recursively clean nested objects
                const cleanedValue = cleanFirestoreData(value);
                if (cleanedValue !== undefined) {
                    cleaned[key] = cleanedValue;
                }
            }
        }
        return cleaned;
    }
    
    return obj;
};

// Standalone Delete Function for robustness
const deleteProjectById = async (projectId: string): Promise<void> => {
    try {
        // 1. Fetch Job to get photo URLs
        const docRef = db.collection("projects").doc(projectId);
        const docSnap = await docRef.get();

        if (docSnap.exists) {
            const jobData = docSnap.data();
            const photos = jobData?.photos || [];

            // 2. Delete all images from Storage in parallel
            const deletePromises = photos.map(async (photo: any) => {
                if (photo.url && photo.url.includes('firebasestorage.googleapis.com')) {
                    try {
                        // Helper to extract path from URL for deletion
                        let path = photo.url;
                        if (photo.url.includes('/o/')) {
                            const parts = photo.url.split('/o/');
                            if (parts[1]) {
                                path = decodeURIComponent(parts[1].split('?')[0]);
                            }
                        }
                        const imageRef = storage.ref(path);
                        await imageRef.delete();
                    } catch (storageErr) {
                        console.warn(`Failed to delete orphaned image: ${photo.url}`, storageErr);
                    }
                }
            });

            await Promise.all(deletePromises);
        }

        // 3. Delete Document
        await docRef.delete();
    } catch (e) {
        console.error(`Error deleting project ${projectId}:`, e);
        throw e;
    }
};

// Helper to convert Blob to Data URL (Base64) for fallback upload
const blobToDataURL = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const StorageService = {
    uploadFile: async (file: Blob | File, path: string): Promise<string> => {
        try {
            const ref = storage.ref(path);
            await ref.put(file);
            return await ref.getDownloadURL();
        } catch (error) {
            console.error("Storage Upload Error:", error);
            throw error;
        }
    },

    downloadData: async (url: string): Promise<Blob> => {
        try {
            let ref;
            if (url.startsWith('http')) {
                ref = storage.refFromURL(url);
            } else {
                ref = storage.ref(url);
            }
            // getDownloadURL gives a public URL, but we want blob data.
            // Using fetch on the download URL is standard for client side.
            const downloadUrl = await ref.getDownloadURL();
            const response = await fetch(downloadUrl);
            return await response.blob();
        } catch (error) {
            console.error("Storage Download Error:", error);
            throw error;
        }
    }
};

export const AuthService = {
    register: async (email: string, password: string, firstName: string, lastName: string): Promise<User> => {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const firebaseUser = userCredential.user;
        if (firebaseUser) {
            await firebaseUser.updateProfile({ displayName: `${firstName} ${lastName}` });
            
            const companyRef = await db.collection("companies").add({
                ownerId: firebaseUser.uid,
                profile: DEFAULT_COMPANY,
                pricing: DEFAULT_PRICING,
                createdAt: Date.now()
            });

            let role: UserRole = 'admin';
            if (email.toLowerCase() === 'lateef@bossupsolutions.com') {
                role = 'super_admin';
            }

            await db.collection("users").doc(firebaseUser.uid).set({
                firstName,
                lastName,
                email,
                companyId: companyRef.id,
                role,
                isDisabled: false,
                lightingEnabled: false
            });

            return {
                id: firebaseUser.uid,
                email: email,
                firstName,
                lastName,
                companyProfile: DEFAULT_COMPANY,
                defaultPricing: DEFAULT_PRICING,
                role,
                companyId: companyRef.id,
                isDisabled: false,
                lightingEnabled: false
            };
        }
        throw new Error("Registration failed");
    },

    login: async (email: string, password: string): Promise<User> => {
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        if (!userCredential.user) throw new Error("Login failed");
        
        const user = await AuthService.getUserProfile(userCredential.user.uid);
        
        if (email.toLowerCase() === 'lateef@bossupsolutions.com' && user.role !== 'super_admin') {
            await db.collection("users").doc(user.id).update({ role: 'super_admin' });
            user.role = 'super_admin';
        }

        if (user.isDisabled && user.role !== 'super_admin') {
            await auth.signOut();
            throw new Error("Access Denied. Please check your UGO subscription status.");
        }

        return user;
    },

    getUserProfile: async (uid: string): Promise<User> => {
        const userDocSnap = await db.collection("users").doc(uid).get();
        
        if (!userDocSnap.exists) throw new Error("User profile not found");
        
        const userData = userDocSnap.data() as any;
        const companyDocSnap = await db.collection("companies").doc(userData.companyId).get();
        
        let companyProfile = DEFAULT_COMPANY;
        let defaultPricing = DEFAULT_PRICING;
        
        if (companyDocSnap.exists) {
            const companyData = companyDocSnap.data() as any;
            companyProfile = companyData.profile || DEFAULT_COMPANY;
            defaultPricing = companyData.pricing || DEFAULT_PRICING;
        }
        
        const mergedPricing = { ...DEFAULT_PRICING, ...defaultPricing };
        if (defaultPricing.accessories) mergedPricing.accessories = { ...DEFAULT_PRICING.accessories, ...defaultPricing.accessories };
        if (defaultPricing.linear) mergedPricing.linear = { ...DEFAULT_PRICING.linear, ...defaultPricing.linear };
        if (defaultPricing.valley) mergedPricing.valley = { ...DEFAULT_PRICING.valley, ...defaultPricing.valley };
        if (defaultPricing.siding) mergedPricing.siding = { ...DEFAULT_PRICING.siding, ...defaultPricing.siding };
        if (defaultPricing.windowCatalogPrices) mergedPricing.windowCatalogPrices = { ...DEFAULT_PRICING.windowCatalogPrices, ...defaultPricing.windowCatalogPrices };
        
        return {
            id: uid,
            email: userData.email || "",
            firstName: userData.firstName || "User",
            lastName: userData.lastName || "",
            photoURL: userData.photoURL || "",
            companyProfile,
            defaultPricing: mergedPricing,
            role: userData.role || 'admin',
            companyId: userData.companyId,
            customApiKey: userData.customApiKey,
            isDisabled: userData.isDisabled || false,
            lightingEnabled: userData.lightingEnabled || false
        };
    },
    
    getAllUsers: async (): Promise<User[]> => {
        const snapshot = await db.collection("users").get();
        return snapshot.docs.map(d => {
            const data = d.data();
            return {
                id: d.id,
                email: data.email,
                firstName: data.firstName,
                lastName: data.lastName,
                role: data.role,
                companyId: data.companyId,
                isDisabled: data.isDisabled,
                lightingEnabled: data.lightingEnabled || false,
                photoURL: data.photoURL,
                companyProfile: DEFAULT_COMPANY,
                defaultPricing: DEFAULT_PRICING
            } as User;
        });
    },

    toggleUserStatus: async (userId: string, isDisabled: boolean) => {
        await db.collection("users").doc(userId).update({ isDisabled });
    },

    toggleUserFeature: async (userId: string, feature: 'lightingEnabled', value: boolean) => {
        await db.collection("users").doc(userId).update({ [feature]: value });
    },
    
    updateUserProfile: async (userId: string, data: { firstName: string; lastName: string; photoURL?: string }) => {
        const firebaseUser = auth.currentUser;
        if (firebaseUser) {
            await firebaseUser.updateProfile({ 
                displayName: `${data.firstName} ${data.lastName}`,
                photoURL: data.photoURL
            });
        }
        await db.collection("users").doc(userId).update({
            firstName: data.firstName,
            lastName: data.lastName,
            photoURL: data.photoURL
        });
    },

    updateUserApiKey: async (userId: string, apiKey: string | null) => {
        await db.collection("users").doc(userId).update({
            customApiKey: apiKey
        });
    },

    changePassword: async (currentPassword: string, newPassword: string) => {
        const user = auth.currentUser;
        if (!user || !user.email) throw new Error("No user logged in");
        
        const credential = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
        await user.reauthenticateWithCredential(credential);
        await user.updatePassword(newPassword);
    },

    logout: async () => { await auth.signOut(); },
    resetPassword: async (email: string) => { await auth.sendPasswordResetEmail(email); return true; },
    
    updateUserSettings: async (userId: string, company: CompanyProfile, pricing: PricingConfig) => {
        const userDocSnap = await db.collection("users").doc(userId).get();
        if (!userDocSnap.exists) return;
        const userData = userDocSnap.data() as any;
        const companyId = userData.companyId;
        await db.collection("companies").doc(companyId).update({ profile: company, pricing: pricing });
    },

    inviteUser: async (adminUser: User, newUser: { email: string; password: string; firstName: string; lastName: string; role: UserRole }) => {
        const secondaryApp = firebase.initializeApp(firebaseConfig, "Secondary");
        const secondaryAuth = secondaryApp.auth();

        try {
            const userCredential = await secondaryAuth.createUserWithEmailAndPassword(newUser.email, newUser.password);
            const firebaseUser = userCredential.user;
            
            if (firebaseUser) {
                await firebaseUser.updateProfile({ displayName: `${newUser.firstName} ${newUser.lastName}` });

                await db.collection("users").doc(firebaseUser.uid).set({
                    firstName: newUser.firstName,
                    lastName: newUser.lastName,
                    email: newUser.email,
                    companyId: adminUser.companyId,
                    role: newUser.role,
                    isDisabled: false,
                    lightingEnabled: false
                });
            }
            
            await secondaryAuth.signOut();
            return true;
        } catch (e) {
            throw e;
        } finally {
            await secondaryApp.delete();
        }
    },

    getTeamMembers: async (companyId: string): Promise<User[]> => {
        try {
            const snapshot = await db.collection("users").where("companyId", "==", companyId).get();
            return snapshot.docs.map(d => {
                const data = d.data();
                return { 
                    id: d.id, 
                    firstName: data.firstName,
                    lastName: data.lastName,
                    email: data.email,
                    role: data.role || 'rep',
                    companyId: data.companyId,
                    isDisabled: data.isDisabled,
                    lightingEnabled: data.lightingEnabled || false,
                    photoURL: data.photoURL,
                    companyProfile: DEFAULT_COMPANY,
                    defaultPricing: DEFAULT_PRICING
                } as User;
            });
        } catch (e) {
            console.error(e);
            return [];
        }
    },

    getCompanyApiKey: async (companyId: string): Promise<string | null> => {
        try {
            const companyDoc = await db.collection("companies").doc(companyId).get();
            if (!companyDoc.exists) return null;
            
            const companyData = companyDoc.data();
            const ownerId = companyData?.ownerId;
            
            if (!ownerId) return null;

            const userDoc = await db.collection("users").doc(ownerId).get();
            if (!userDoc.exists) return null;

            const userData = userDoc.data();
            return userData?.customApiKey || null;
        } catch (e) {
            console.error("Error fetching company API key:", e);
            return null;
        }
    },

    getCompanyConfig: async (companyId: string): Promise<{ profile: CompanyProfile, pricing: PricingConfig, features?: { lighting: boolean } } | null> => {
        try {
            const doc = await db.collection("companies").doc(companyId).get();
            if (doc.exists) {
                const data = doc.data();
                // To check permissions, we need to check the company owner's user record
                // because lightingEnabled is currently stored on the User object.
                let lighting = false;
                
                if (data?.ownerId) {
                    const ownerDoc = await db.collection("users").doc(data.ownerId).get();
                    if (ownerDoc.exists) {
                        const ownerData = ownerDoc.data();
                        lighting = ownerData?.lightingEnabled || false;
                    }
                }

                return {
                    profile: data?.profile || DEFAULT_COMPANY,
                    pricing: data?.pricing || DEFAULT_PRICING,
                    features: {
                        lighting
                    }
                };
            }
            return null;
        } catch (e) {
            console.error("Error fetching company config:", e);
            return null;
        }
    }
};

export const ProjectService = {
    getAll: async (user: User): Promise<ProjectMetadata[]> => {
        try {
            let q;
            const projectsRef = db.collection("projects");
            
            if (user.role === 'admin') {
                q = projectsRef.where("companyId", "==", user.companyId);
            } else if (user.role === 'super_admin') {
                q = projectsRef.where("userId", "==", user.id);
            } else {
                q = projectsRef.where("userId", "==", user.id);
            }

            const querySnapshot = await q.get();
            
            const projects = querySnapshot.docs.map(doc => {
                const data = doc.data() as any;
                
                let thumbnail = undefined;
                if (data.photos && Array.isArray(data.photos) && data.photos.length > 0) {
                    const firstPhoto = data.photos[0];
                    if (firstPhoto && firstPhoto.url) {
                        thumbnail = firstPhoto.url;
                    }
                }

                return {
                    id: doc.id,
                    customerName: data.customerName || 'Untitled',
                    address: data.address || '',
                    updatedAt: data.updatedAt || 0,
                    status: data.status || JobStatus.DRAFT,
                    createdAt: data.createdAt || 0,
                    userId: data.userId,
                    leadSource: data.leadSource || data.source || 'manual',
                    activityLog: data.activityLog || [], 
                    thumbnail 
                };
            });

            return projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            
        } catch (e) {
            console.error("Error fetching projects:", e);
            return [];
        }
    },

    findLeadByAddress: async (companyId: string, address: string): Promise<JobData | null> => {
        try {
            const q = db.collection("projects")
                .where("companyId", "==", companyId)
                .where("address", "==", address)
                .limit(1);

            const snapshot = await q.get();
            
            if (!snapshot.empty) {
                const doc = snapshot.docs[0];
                const data = doc.data();
                return { 
                    id: doc.id, 
                    ...(data as any),
                    photos: data?.photos || [],
                    damages: data?.damages || [],
                    complianceSources: data?.complianceSources || [],
                    discountPercentage: data?.discountPercentage || 0,
                    codeRequiredItems: data?.codeRequiredItems || [],
                    excludedQuotePhotoIds: data?.excludedQuotePhotoIds || [],
                    excludedScopePhotoIds: data?.excludedScopePhotoIds || [],
                    customItems: data?.customItems || []
                } as JobData;
            }
            return null;
        } catch (e) {
            console.error("Error searching for existing lead:", e);
            return null;
        }
    },

    getGlobalStats: async () => {
        const projectsSnap = await db.collection("projects").get();
        const projects = projectsSnap.docs.map(d => d.data());
        
        const activeProjects = projects.filter((p: any) => p.updatedAt > Date.now() - (30 * 24 * 60 * 60 * 1000)).length;
        const totalWon = projects.filter((p: any) => p.status === JobStatus.WON || p.status === JobStatus.SIGNED).length;
        
        return {
            totalProjects: projects.length,
            activeProjects,
            totalWon
        };
    },

    getById: async (projectId: string): Promise<JobData | null> => {
        const docRef = db.collection("projects").doc(projectId);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
             const data = docSnap.data();
             return { 
                id: docSnap.id, 
                ...(data as any),
                photos: data?.photos || [],
                damages: data?.damages || [],
                complianceSources: data?.complianceSources || [],
                discountPercentage: data?.discountPercentage || 0,
                codeRequiredItems: data?.codeRequiredItems || [],
                excludedQuotePhotoIds: data?.excludedQuotePhotoIds || [],
                excludedScopePhotoIds: data?.excludedScopePhotoIds || [],
                customItems: data?.customItems || [],
                elevationDetails: data?.elevationDetails || {
                    FRONT: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 },
                    RIGHT: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 },
                    LEFT: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 },
                    REAR: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 },
                    LADDER: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 },
                    ROOF: { sidingMaterial: 'Vinyl', paintSqFt: 0, windows: { small: 0, standard: 0, large: 0 }, shutters: 0, doors: { entry: 0, patio: 0, garage: 0 }, downspouts: 0 }
                }
             } as JobData;
        }
        return null;
    },
    
    updateStatus: async (projectId: string, status: JobStatus) => {
        const docRef = db.collection("projects").doc(projectId);
        await docRef.update({ 
            status: status,
            updatedAt: Date.now() 
        });
    },

    save: async (userId: string, job: JobData): Promise<string> => {
        if (!userId) {
            console.error("Cannot save project: Missing User ID");
            throw new Error("Cannot save project: Missing User ID");
        }
        
        try {
            console.log('[ProjectService.save] Starting save with leadSource:', job.leadSource);
            
            // 1. Create a copy of the job data
            const projectData = { ...job, updatedAt: Date.now() };
            const { id, ...dataToSave } = projectData;
            
            // 2. Ensure critical fields are set
            (dataToSave as any).userId = userId;
            
            // 3. EXPLICITLY preserve leadSource before cleaning
            const explicitLeadSource = job.leadSource || 'manual';
            console.log('[ProjectService.save] Explicit leadSource being preserved:', explicitLeadSource);

            // 4. WEBHOOK TRIGGER LOGIC
            // Check if we need to send a lead webhook
            if (
                job.company.leadWebhookUrl && 
                job.customerName && 
                job.email && 
                job.phone && 
                !job.webhookSentAt
            ) {
                try {
                    const webhookPayload = {
                        recordId: job.id || 'new',
                        customerName: job.customerName,
                        address: job.address,
                        email: job.email,
                        phone: job.phone,
                        source: explicitLeadSource,
                        timestamp: new Date().toISOString()
                    };

                    console.log('🚀 Triggering Lead Webhook:', webhookPayload);
                    
                    // Fire and forget, or handle errors silently to not block save
                    fetch(job.company.leadWebhookUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(webhookPayload)
                    }).catch(err => console.error('Webhook fetch error:', err));

                    // Mark as sent in the data to be saved
                    (dataToSave as any).webhookSentAt = Date.now();
                } catch (webhookError) {
                    console.error('Webhook trigger logic failed:', webhookError);
                }
            }

            // 5. FIRST PASS: Remove undefined and FieldValue markers
            const cleanedData = cleanFirestoreData(dataToSave);
            
            // 6. SECOND PASS: Convert to pure JSON to remove any remaining special objects
            const sanitizedData = JSON.parse(JSON.stringify(cleanedData));
            
            // 7. FORCE leadSource back into sanitized data (in case it was lost)
            sanitizedData.leadSource = explicitLeadSource;
            
            console.log('[ProjectService.save] Final sanitizedData.leadSource:', sanitizedData.leadSource);
            
            // 8. Save to Firestore
            if (job.id && job.id.length > 5) {
                // UPDATE existing document
                console.log("[ProjectService.save] Updating existing project:", job.id);
                
                await db.collection("projects").doc(job.id).set(sanitizedData, { merge: true });
                
                // If there's a legacy 'source' field to remove, do it separately
                try {
                    await db.collection("projects").doc(job.id).update({
                        source: firebase.firestore.FieldValue.delete()
                    });
                } catch (e) {
                    // Ignore error if field doesn't exist
                }
                
                console.log("✓ Project updated successfully:", job.id);
                
                // VERIFICATION: Read back what was saved
                const verifyDoc = await db.collection("projects").doc(job.id).get();
                const verifiedData = verifyDoc.data();
                console.log('[ProjectService.save] VERIFICATION - What was actually saved to DB:', {
                    leadSource: verifiedData?.leadSource,
                    customerName: verifiedData?.customerName,
                    hasLeadSource: 'leadSource' in (verifiedData || {})
                });
                
                return job.id;
            } else {
                // CREATE new document
                console.log("[ProjectService.save] Creating new project...");
                (sanitizedData as any).createdAt = Date.now();
                
                const docRef = await db.collection("projects").add(sanitizedData);
                console.log("✓ New project created:", docRef.id);
                
                // VERIFICATION: Read back what was saved
                const verifyDoc = await db.collection("projects").doc(docRef.id).get();
                const verifiedData = verifyDoc.data();
                console.log('[ProjectService.save] VERIFICATION - What was actually saved to DB:', {
                    leadSource: verifiedData?.leadSource,
                    customerName: verifiedData?.customerName,
                    hasLeadSource: 'leadSource' in (verifiedData || {})
                });
                
                return docRef.id;
            }
        } catch (e) {
            console.error("✗ Error saving project:", e);
            throw e;
        }
    },
    
    delete: deleteProjectById,
    
    purgeAll: async (): Promise<number> => {
        try {
            const snapshot = await db.collection("projects").get();
            const total = snapshot.size;
            await Promise.all(snapshot.docs.map(doc => deleteProjectById(doc.id)));
            return total;
        } catch (e) {
            console.error("Purge failed", e);
            throw e;
        }
    },
    
    create: (user: User, overrides?: Partial<JobData>): JobData => {
        const emptyElevation: ElevationData = {
            sidingMaterial: 'Vinyl',
            paintSqFt: 0,
            windows: { small: 0, standard: 0, large: 0 },
            shutters: 0,
            doors: { entry: 0, patio: 0, garage: 0 },
            downspouts: 0
        };

        const defaultJob: JobData = {
            id: "", 
            userId: user.id,
            companyId: user.companyId, 
            createdAt: Date.now(),
            updatedAt: Date.now(),
            status: JobStatus.DRAFT,
            leadSource: 'manual',
            customerName: '',
            address: '',
            email: '',
            phone: '',
            scope: { roof: true, siding: false, gutters: true, windows: false, paint: false, deck: false },
            windowBrand: WindowBrand.NONE,
            windowDetails: {
                manufacturerId: '',
                productId: '',
                style: WindowStyle.DOUBLE_HUNG,
                frame: WindowFrameType.VINYL,
                glass: WindowGlassType.DOUBLE_PANE,
                installType: WindowInstallType.POCKET
            },
            paintColors: { body: '', trim: '' },
            deckMaterial: DeckMaterial.NONE,
            elevationDetails: {
                FRONT: { ...emptyElevation },
                RIGHT: { ...emptyElevation },
                LEFT: { ...emptyElevation },
                REAR: { ...emptyElevation },
                LADDER: { ...emptyElevation },
                ROOF: { ...emptyElevation }
            },
            permitRequired: false,
            buildingDepartment: { name: '', contactPerson: '', address: '', phone: '', email: '', website: '' },
            company: user.companyProfile, 
            pricing: user.defaultPricing,
            discountPercentage: 0,
            codeRequiredItems: [],
            measurements: {
                squaresLayered: [{ id: '1', story: 1, squares: 0 }],
                pitch: 0, wasteFactor: 10, ridgeLength: 0, eaveLength: 0, hipLength: 0, rakeLength: 0, valleyLength: 0, transitionLength: 0, wallFlashing: 0, stepFlashing: 0, parapetLength: 0, miscLength: 0,
                overhangLength: 0,
                deckArea: 0, deckRailing: 0, deckStairs: 0, paintTrimLength: 0, exteriorDoorCount: 0
            },
            sidingMeasurements: {
                netWallArea: 0, wasteFactor: 10, perimeterLength: 0, outsideCorners: 0, insideCorners: 0, trimLength: 0
            },
            removal: {
                layers: [{ id: Date.now().toString(), type: MaterialType.ASPHALT_3TAB }],
                components: {
                    dripEdgeEave: 'Replace (Remove Existing)' as any,
                    dripEdgeRake: 'Replace (Remove Existing)' as any,
                    starterShinglesEave: 'Replace (Remove Existing)' as any,
                    starterShinglesRake: 'N/A' as any,
                    iceWaterEave: 'N/A' as any,
                    iceWaterRake: 'N/A' as any,
                    iceWaterValley: 'Replace (Remove Existing)' as any,
                    valleyRemove: 'Standard Weave/Cut' as any,
                    valleyInstall: 'Open Metal (Galv)' as any,
                    underlaymentRemove: '15# Felt' as any,
                    underlaymentInstall: 'Synthetic' as any,
                    existingRidgeVent: 'N/A' as any,
                    isAsbestos: false, isDiscontinued: false, isOrganic: false,
                },
                dumpster: { totalWeightLbs: 0, recommendedSize: '20 Yard', count: 1 }
            },
            sidingScope: {
                removeType: 'Vinyl',
                installType: SidingType.VINYL,
                substrateRepair: false,
                houseWrap: true,
                insulation: false
            },
            accessories: {
                ridgeCaps: 0, dripEdge: 0, iceWaterShield: 0, sheathing: 1, wallFlashing: 0, stepFlashing: 0,
                guttersReplace: 0, guttersDetachReset: 0, guttersAdd: 0,
                downspoutsReplace: 0, downspoutsDetachReset: 0, downspoutsAdd: 0,
                gutterGuardsReplace: 0, gutterGuardsDetachReset: 0, gutterGuardsAdd: 0,
                ridgeVents: 0, offRidgeVents: 0, boxVents: 0, turbineVents: 0, powerAtticFans: 0, bathVents: 0, kitchenVents: 0,
                pipeJacks: 0, leadTops: 0, exhaustCaps: 0, rainCaps: 0, electricalMast: 0,
                skylightFlashing: 0, skylightReplacement: 0, solarTubes: 0, solarPanels: 0,
                chimneyFlashing: 0, chimneyCricket: 0, counterFlashing: 0, cupola: 0,
                satelliteDishes: 0, antennas: 0,
                
                sidingPanels: 0, sidingCorners: 0, sidingJChannel: 0, sidingStarter: 0,
                mountingBlocks: 0, splitBlocks: 0, dryerVents: 0, shutters: 0,

                windowSmall: 0, windowStandard: 0, windowLarge: 0, slidingGlassDoor: 0, entryDoorSingle: 0, entryDoorDouble: 0,
                deckFootings: 0, deckPostWraps: 0, deckStairRisers: 0
            },
            customItems: [],
            photos: [], damages: [], complianceSources: [],
            excludedQuotePhotoIds: [],
            excludedScopePhotoIds: []
        };

        // Apply overrides if provided
        if (overrides) {
            return { ...defaultJob, ...overrides };
        }
        return defaultJob;
    }
};
