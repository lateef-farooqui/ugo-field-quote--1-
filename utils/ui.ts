
export const triggerHaptic = (ms: number = 10) => {
    // Check if navigator exists and if vibrate is supported
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
            navigator.vibrate(ms);
        } catch (e) {
            // Ignore errors on devices that don't support it or if context is restricted
        }
    }
};
