
// Centralized API Key Manager
// Ensures the correct key is used for the correct service to prevent auth errors.

const WORKING_KEY = "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y"; // Maps, Solar, Gemini
const FIREBASE_KEY = "AIzaSyBkA7wNCAoZHaY5KFoX5Cjxug5yW3G6gB0"; // Firebase Auth/DB Only
const BLOCKED_PREFIX = "AIzaSyBkA";

/**
 * Returns the key meant for Google Maps, Solar API, and Gemini AI.
 * Guaranteed to NOT be the Firebase-restricted key.
 */
export const getWorkingApiKey = (): string => {
    // Safety check
    if (WORKING_KEY.startsWith(BLOCKED_PREFIX)) {
        console.error("🚨 [ApiKeyManager] CRITICAL: Working Key is misconfigured (starts with blocked prefix)!");
        return "";
    }
    // console.debug("✨ [ApiKeyManager] Serving Working Key");
    return WORKING_KEY;
};

/**
 * Returns the key meant specifically for Firebase initialization.
 */
export const getFirebaseApiKey = (): string => {
    // console.debug("🔥 [ApiKeyManager] Serving Firebase Key");
    return FIREBASE_KEY;
};

/**
 * Purges blocked/restricted keys from local storage to prevent accidental usage.
 */
export const cleanupBlockedKeys = (): void => {
    try {
        const stored = localStorage.getItem('ugo_custom_api_key');
        if (stored && stored.startsWith(BLOCKED_PREFIX)) {
            console.log("🧹 [ApiKeyManager] Cleaning up blocked key from localStorage");
            localStorage.removeItem('ugo_custom_api_key');
        }
    } catch (e) {
        console.warn("⚠️ [ApiKeyManager] Storage cleanup failed", e);
    }
};

/**
 * Validates a potential custom key. Returns null if blocked.
 */
export const validateCustomKey = (key: string | null): string | null => {
    if (!key) return null;
    if (key.startsWith(BLOCKED_PREFIX)) {
        console.warn("🚫 [ApiKeyManager] Blocked restricted key usage");
        return null;
    }
    return key;
};
