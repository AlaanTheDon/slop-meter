document.addEventListener('DOMContentLoaded', () => {
    const strictToggle = document.getElementById('strictMode');
    const banToggle = document.getElementById('banFarms');
    const slopCount = document.getElementById('slopCount');

    // 1. Load saved settings
    chrome.storage.local.get(['strictMode', 'banFarms', 'slopBlockedCount'], (data) => {
        strictToggle.checked = data.strictMode || false;
        banToggle.checked = data.banFarms !== false; // Default to true
        slopCount.innerText = data.slopBlockedCount || 0;
    });

    // 2. Save settings on change
    strictToggle.addEventListener('change', () => {
        chrome.storage.local.set({ strictMode: strictToggle.checked });
        // Optional: Reload tabs to apply changes immediately
    });

    banToggle.addEventListener('change', () => {
        chrome.storage.local.set({ banFarms: banToggle.checked });
    });
});