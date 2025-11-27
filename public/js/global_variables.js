document.addEventListener('DOMContentLoaded', async () => {
    console.log("🚀 Script loaded successfully! Fetching global settings for sphere.html...");

    async function updateHeader() {
        try {
            console.log("🔄 Requesting /global-settings...");
            const response = await fetch('/global-settings');
            if (!response.ok) throw new Error(`❌ HTTP error! Status: ${response.status}`);

            const data = await response.json();
            console.log("✅ Fetched Data from /global-settings:", JSON.stringify(data));

            // Target the button for display and apply styling
            const headerButton = document.getElementById('headerButton');
            if (headerButton) {
                headerButton.textContent = `Project: ${data.projectName || 'N/A'} \xa0\xa0\xa0\xa0\xa0\xa0 Device ID: ${data.deviceId || 'N/A'}`;
                headerButton.classList.add('devicedetails-button'); // Apply the styling class
            } else {
                console.error("❌ headerButton not found in sphere.html!");
            }
        } catch (error) {
            console.error("❌ Error fetching global settings:", error);
        }
    }

    // Immediately fetch global settings when sphere.html loads
    updateHeader();

    // Sidebar toggle functionality
    const sidebar = document.getElementById('sidebar');
    const toggleButton = document.getElementById('toggleButton');
    if (sidebar && toggleButton) {
        console.log("🛠 Initializing sidebar toggle...");
        toggleButton.addEventListener('click', () => {
            sidebar.classList.toggle('open');
        });
    } else {
        console.error("❌ Sidebar or toggle button not found!");
    }

    // Checkbox functionality
    const plotPotsEnabled = document.getElementById('plotPotentials');
    const plotTracksEnabled = document.getElementById('plotAllSources');

    if (plotPotsEnabled) {
        console.log("🎛 Plot Potentials checkbox detected.");
        plotPotsEnabled.addEventListener('change', () => {
            console.log(`📊 Plot Potentials Checkbox State: ${plotPotsEnabled.checked}`);
        });
    } else {
        console.error("❌ Plot Potentials checkbox not found!");
    }

    if (plotTracksEnabled) {
        console.log("🎛 Plot All Sources checkbox detected.");
        plotTracksEnabled.addEventListener('change', () => {
            console.log(`📊 Plot All Sources Checkbox State: ${plotTracksEnabled.checked}`);
        });
    } else {
        console.error("❌ Plot All Sources checkbox not found!");
    }

    let micSensitivityThreshold = 0.5; // Default mic sensitivity

    // Handle slider input dynamically
    const micSensitivity = document.getElementById('micSensitivity');
    if (micSensitivity) {
        console.log("🎚 Mic sensitivity slider detected.");
        micSensitivity.addEventListener('input', () => {
            console.log(`🎛 Mic Sensitivity: ${micSensitivity.value}`);
        });
    } else {
        console.error("❌ Mic sensitivity slider not found!");
    }
});