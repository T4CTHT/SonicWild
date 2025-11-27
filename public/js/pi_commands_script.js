document.addEventListener('DOMContentLoaded', function() {
    const ipAddressInput = document.getElementById('ipAddress');
    const ipAddressDataList = document.getElementById('ipAddresses');
    const userIdInput = document.getElementById('userId');
    const userIdDataList = document.getElementById('userIds');
    const passwordInput = document.getElementById('password');
    const commandOutput = document.getElementById('commandOutput');
    const startCommandBtn = document.getElementById('startCommandBtn');
    const startDockerViewBtn = document.getElementById('startDockerViewBtn');
    const stopCommandBtn = document.getElementById('stopCommandBtn');
    const startAudioStreamBtn = document.getElementById('startAudioStreamBtn');
    const stopAudioStreamBtn = document.getElementById('stopAudioStreamBtn');
    const SyncDevicesBtn = document.getElementById('SyncDevicesBtn');
    const updateSettingsBtn = document.getElementById('updateSettingsBtn');

    // Load previously used IP addresses and user IDs
    const savedIpAddresses = JSON.parse(localStorage.getItem('ipAddresses')) || [];
    const savedUserIds = JSON.parse(localStorage.getItem('userIds')) || [];

    // Populate datalists
    populateDataList(ipAddressDataList, savedIpAddresses);
    populateDataList(userIdDataList, savedUserIds);

    function populateDataList(dataListElement, values) {
        dataListElement.innerHTML = '';
        values.forEach(value => {
            const option = document.createElement('option');
            option.value = value;
            dataListElement.appendChild(option);
        });
    }

    function startCommand(commandType) {
        const ipAddress = ipAddressInput.value;
        const userId = userIdInput.value;
        const password = passwordInput.value;

        // Get the selected filter radio value from the filterControls group:
        const filterRadio = document.querySelector('input[name="filter"]:checked');
        const filterValue = filterRadio ? filterRadio.value : '0'; // Default to "0"

        console.log(`Command Type: ${commandType}`);
        console.log(`IP Address: ${ipAddress}`);
        console.log(`User ID: ${userId}`);
        console.log(`Password: ${password}`);

        // Save IP address and User ID if not already saved
        if (!savedIpAddresses.includes(ipAddress)) {
            savedIpAddresses.push(ipAddress);
            localStorage.setItem('ipAddresses', JSON.stringify(savedIpAddresses));
            populateDataList(ipAddressDataList, savedIpAddresses);  // Update datalist
        }
        if (!savedUserIds.includes(userId)) {
            savedUserIds.push(userId);
            localStorage.setItem('userIds', JSON.stringify(savedUserIds));
            populateDataList(userIdDataList, savedUserIds);  // Update datalist
        }

        fetch('/run-command', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ipAddress, userId, password, commandType, filterValue}) // Default filter value
        })
        .then(response => response.text())
        .then(data => {
            commandOutput.textContent += data + '\n';
        })
        .catch(error => {
            console.error('Error:', error);
            commandOutput.textContent += `Error: ${error.message}\n`;
        });
    }

    SyncDevicesBtn.addEventListener('click', async function() {
        const ipAddress = ipAddressInput.value;
        const userId = userIdInput.value;
        const password = passwordInput.value;

        console.log(`IP Address: ${ipAddress}`);
        console.log(`User ID: ${userId}`);
        console.log(`Password: ${password}`);

        startCommand('SyncDevices');

        // Fetch the current values from the server
        try {
            const response = await fetch('/sync-values', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ ipAddress, userId, password })
            });

            if (!response.ok) throw new Error(`Error: ${response.statusText}`);
            const data = await response.json();

            // Populate the form fields with the fetched values
            document.getElementById('projectName').value = data.projectName;
            document.getElementById('deviceId').value = data.deviceId;
            document.getElementById('recordMin').value = data.recordMin;
            document.getElementById('pauseMin').value = data.pauseMin;
            document.getElementById('wakeTime').value = data.wakeTime;
            document.getElementById('sleepTime').value = data.sleepTime;
        } catch (error) {
            console.error(`Error fetching values: ${error.message}`);
        }
    });

    startCommandBtn.addEventListener('click', function() {
        startCommand('live3d_forest_view');
    });

    startDockerViewBtn.addEventListener('click', function() {
        startCommand('live3d_city_view');
    });

        startArchiverViewBtn.addEventListener('click', function() {
        startCommand('launch_archiver_viewer');
    });

    startAudioStreamBtn.addEventListener('click', function() {
        startCommand('audio_stream');
    });

    stopAudioStreamBtn.addEventListener('click', function() {
        startCommand('stop_audio_stream');
    });

    stopCommandBtn.addEventListener('click', function() {
        const ipAddress = ipAddressInput.value;
        const userId = userIdInput.value;
        const password = passwordInput.value;

        fetch('/stop-command', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ipAddress, userId, password })
        })
        .then(response => response.text())
        .then(data => {
            commandOutput.textContent += data + '\n';
        })
        .catch(error => {
            console.error('Error:', error);
            commandOutput.textContent += `Error: ${error.message}\n`;
        });
    });

    // Add the event listener for updateSettingsBtn
    updateSettingsBtn.addEventListener('click', async function() {
        const projectName = document.getElementById('projectName').value;
        const deviceId = document.getElementById('deviceId').value;
        const recordMin = document.getElementById('recordMin').value;
        const pauseMin = document.getElementById('pauseMin').value;
        const wakeTime = document.getElementById('wakeTime').value;
        const sleepTime = document.getElementById('sleepTime').value;
        const ipAddress = ipAddressInput.value;
        const userId = userIdInput.value;
        const password = passwordInput.value;

        console.log(`Project Name: ${projectName}`);
        console.log(`Device ID: ${deviceId}`);
        console.log(`Record Time (Mins): ${recordMin}`);
        console.log(`Pause Time (Mins): ${pauseMin}`);
        console.log(`Wake Time: ${wakeTime}`);
        console.log(`Sleep Time: ${sleepTime}`);
        console.log(`IP Address: ${ipAddress}`);
        console.log(`User ID: ${userId}`);
        console.log(`Password: ${password}`);

        // Create a settings object to send to the server
        const settings = {
            projectName: projectName,
            deviceId: deviceId,
            recordMin: recordMin,
            pauseMin: pauseMin,
            wakeTime: wakeTime,
            sleepTime: sleepTime,
            ipAddress: ipAddress,
            userId: userId,
            password: password
        };

        try {
            // Send the settings object to the server
            const response = await fetch('/updateSettings', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(settings)
            });

            if (response.ok) {
                const result = await response.json();
                console.log('Settings updated successfully');
                commandOutput.textContent += JSON.stringify(result, null, 2) + '\n';
            } else {
                console.error('Error updating settings');
                const errorText = await response.text();
                commandOutput.textContent += `Error: ${errorText}\n`;
            }
        } catch (error) {
            console.error('Error:', error);
            commandOutput.textContent += `Error: ${error.message}\n`;
        }
    });

        // Retrieve the last session values from local storage
        const lastIp = localStorage.getItem('lastIpAddress') || '';
        const lastUserId = localStorage.getItem('lastUserId') || '';
        const lastPassword = localStorage.getItem('lastPassword') || '';
    
        // Populate the input fields with the last session values
        document.getElementById('ipAddress').value = lastIp;
        document.getElementById('userId').value = lastUserId;
        document.getElementById('password').value = lastPassword;
         // Store the current values back to local storage on form submission
        document.getElementById('sidebar').addEventListener('input', () => {
        const currentIp = document.getElementById('ipAddress').value;
        const currentUserId = document.getElementById('userId').value;
        const currentPassword = document.getElementById('password').value;

        localStorage.setItem('lastIpAddress', currentIp);
        localStorage.setItem('lastUserId', currentUserId);
        localStorage.setItem('lastPassword', currentPassword);
    });
});
