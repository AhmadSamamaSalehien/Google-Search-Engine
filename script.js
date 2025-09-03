function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    if (document.body.classList.contains('dark-mode')) {
        localStorage.setItem('darkMode', 'enabled');
    } else {
        localStorage.setItem('darkMode', 'disabled');
    }
}

window.addEventListener('DOMContentLoaded', function() {
    if (localStorage.getItem('darkMode') === 'enabled') {
        document.body.classList.add('dark-mode');
    }
});

let recognition = null;
let wakeWordRecognition = null;

const micButton = document.getElementById('microphone');
const searchInput = document.getElementById('searchInput');
const statusMessage = document.getElementById('statusMessage');
const virtualAssistant = document.getElementById('virtualAssistant');

async function checkMicrophonePermission() {
    if (!navigator.permissions || !navigator.permissions.query) {
        return 'unknown';
    }
    try {
        const permissionStatus = await navigator.permissions.query({ name: 'microphone' });
        return permissionStatus.state;
    } catch (error) {
        console.error('Permission query error:', error);
        return 'unknown';
    }
}

function startWakeWordListener() {
    if (!('webkitSpeechRecognition' in window)) {
        console.log('Wake word detection not supported in this browser.');
        return;
    }
    wakeWordRecognition = new webkitSpeechRecognition();
    wakeWordRecognition.continuous = true;
    wakeWordRecognition.interimResults = true;
    wakeWordRecognition.lang = 'en-US';
    wakeWordRecognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }
        const combinedTranscript = (finalTranscript + interimTranscript).toLowerCase();
        if (combinedTranscript.includes('ok')) {
            wakeWordRecognition.stop();
            toggleVoiceSearch();
        }
    };
    wakeWordRecognition.onerror = (event) => {
        console.error('Wake word recognition error:', event.error);
        if (event.error === 'not-allowed') {
            statusMessage.className = 'status-message error-message';
            statusMessage.textContent = 'Microphone access denied for wake word. Please allow it in browser settings.';
        }
        if (event.error !== 'not-allowed') {
            setTimeout(startWakeWordListener, 1000);
        }
    };
    wakeWordRecognition.onend = () => {
        if (wakeWordRecognition) {
            setTimeout(startWakeWordListener, 1000);
        }
    };
    try {
        wakeWordRecognition.start();
        console.log('Wake word listener started.');
    } catch (error) {
        console.error('Error starting wake word listener:', error);
    }
}

async function toggleVoiceSearch() {
    if (!('webkitSpeechRecognition' in window)) {
        statusMessage.className = 'status-message error-message';
        statusMessage.textContent = 'Voice input is not supported in this browser. Please use Chrome.';
        return;
    }
    if (!window.location.protocol.includes('https') && window.location.hostname !== 'localhost') {
        statusMessage.className = 'status-message error-message';
        statusMessage.textContent = 'Voice input requires a secure connection (HTTPS or localhost).';
        return;
    }
    const permissionState = await checkMicrophonePermission();
    if (permissionState === 'denied') {
        statusMessage.className = 'status-message error-message';
        statusMessage.textContent = 'Microphone access is blocked. Please allow it in browser settings.';
        return;
    }
    if (recognition && recognition.running) {
        recognition.stop();
        return;
    }
    recognition = new webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onstart = () => {
        micButton.classList.add('mic-active');
        statusMessage.className = 'status-message';
        statusMessage.textContent = 'Listening... Speak now.';
        virtualAssistant.classList.add('active');
    };
    recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }
        searchInput.value = finalTranscript || interimTranscript;
        statusMessage.textContent = finalTranscript ? 'Voice input received!' : 'Processing...';
    };
    recognition.onend = () => {
        micButton.classList.remove('mic-active');
        statusMessage.textContent = '';
        virtualAssistant.classList.remove('active');
        recognition = null;
        if (searchInput.value) search();
        if (!wakeWordRecognition) startWakeWordListener();
    };
    recognition.onerror = (event) => {
        micButton.classList.remove('mic-active');
        virtualAssistant.classList.remove('active');
        recognition = null;
        statusMessage.className = 'status-message error-message';
        let errorMsg = 'Voice input error: ';
        switch (event.error) {
            case 'no-speech':
                errorMsg += 'No speech detected. Try speaking clearly.';
                break;
            case 'not-allowed':
                errorMsg += 'Microphone access denied. Please allow it in browser settings.';
                break;
            case 'network':
                errorMsg += 'Network error. Check your internet connection.';
                break;
            default:
                errorMsg += event.error;
        }
        statusMessage.textContent = errorMsg;
        if (!wakeWordRecognition && event.error !== 'not-allowed') startWakeWordListener();
    };
    try {
        recognition.start();
        if (wakeWordRecognition) wakeWordRecognition.stop();
    } catch (error) {
        console.error('Error starting recognition:', error);
        statusMessage.className = 'status-message error-message';
        statusMessage.textContent = 'Error starting voice input. Please ensure microphone access is allowed.';
        virtualAssistant.classList.remove('active');
        if (!wakeWordRecognition) startWakeWordListener();
    }
}

async function search() {
    const query = searchInput.value.trim();
    if (!query) {
        document.getElementById('results').innerHTML = '<p>Please enter a search query.</p>';
        return;
    }
    const apiKey = 'AIzaSyBTCZBDrgxOYstLSrXisxm23RqfDXPp0Q0';
    const cseId = '66c11f09da19446ce';
    const apiUrl = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${cseId}&q=${encodeURIComponent(query)}`;
    const resultsContainer = document.getElementById('results');
    resultsContainer.innerHTML = `
        <div class="loading-container">
            <div class="dot"></div>
            <div class="dot"></div>
            <div class="dot"></div>
            <div class="dot"></div>
        </div>
    `;
    try {
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            }
        });
        if (!response.ok) {
            console.error('Fetch error:', response.status, response.statusText);
            throw new Error(`HTTP error! status: ${response.status} ${response.statusText}`);
        }
        const text = await response.text();
        console.log('Raw API Response:', text);
        let data;
        try {
            data = JSON.parse(text);
        } catch (jsonError) {
            console.error('JSON parse error:', jsonError);
            throw new Error(`Invalid JSON response: ${jsonError.message}`);
        }
        console.log('Parsed API Response:', data);
        resultsContainer.innerHTML = '';
        if (data.error) {
            resultsContainer.innerHTML = `<p class="error-message">Error: ${data.error.message || data.error}</p>`;
        } else if (data.items && data.items.length > 0) {
            data.items.forEach(result => {
                const resultDiv = document.createElement('div');
                resultDiv.className = 'result';
                resultDiv.innerHTML = `
                    <h3><a href="${result.link}" target="_blank">${result.title}</a></h3>
                    <p class="url">${result.displayLink}</p>
                    <p>${result.snippet}</p>
                `;
                resultsContainer.appendChild(resultDiv);
            });
        } else {
            resultsContainer.innerHTML = '<p>No results found.</p>';
        }
    } catch (error) {
        console.error('Search error:', error);
        resultsContainer.innerHTML = `<p class="error-message">Error fetching results: ${error.message}. Please try again.</p>`;
    }
}

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        search();
    }
});

window.addEventListener('load', () => {
    checkMicrophonePermission().then(permissionState => {
        if (permissionState !== 'denied') {
            startWakeWordListener();
        } else {
            statusMessage.className = 'status-message error-message';
            statusMessage.textContent = 'Microphone access is blocked. Please allow it to enable wake word detection.';
        }
    });
});