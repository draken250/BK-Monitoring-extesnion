let monitoringEnabled = false;
let currentSettings = {};
let stats = { errorCount: 0, emailsSent: 0 };
let monitoringInterval = null;

chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.sync.get(null, (data) => {
        currentSettings = data || {};
    });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateSettings') {
        currentSettings = message.settings || {};
        sendResponse({ ok: true });
        return true;
    }

    if (message.action === 'startMonitoring') {
        startBackgroundMonitoring();
        sendResponse({ ok: true });
        return true;
    }

    if (message.action === 'stopMonitoring') {
        stopBackgroundMonitoring();
        sendResponse({ ok: true });
        return true;
    }

    if (message.action === 'errorDetected') {
        // Update stats and process through 3-step pipeline
        stats.errorCount += message.matches?.length || 0;
        const emailsForBatch = (message.matches || []).filter(m => !!m.email).length;
        
        // Process through 3-step pipeline
        processErrorPipeline(message.matches || []);
        
        stats.emailsSent += emailsForBatch;
        chrome.runtime.sendMessage({ action: 'updateStats', stats });
        sendResponse({ ok: true });
        return true;
    }

    if (message.action === 'getStatus') {
        sendResponse({ monitoringEnabled, stats, settings: currentSettings });
        return true;
    }
});

function startBackgroundMonitoring() {
    if (monitoringEnabled) return;
    
    monitoringEnabled = true;
    stats = { errorCount: 0, emailsSent: 0 };
    
    // Start continuous monitoring
    monitoringInterval = setInterval(() => {
        performMonitoringCheck();
    }, (currentSettings.frequency || 60) * 1000);
    
    // Initial check
    performMonitoringCheck();
    
    // Update badge
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#00AA00' });
    
    notifyContentOfMonitoring(true);
}

function stopBackgroundMonitoring() {
    if (!monitoringEnabled) return;
    
    monitoringEnabled = false;
    
    if (monitoringInterval) {
        clearInterval(monitoringInterval);
        monitoringInterval = null;
    }
    
    // Reset stats
    stats = { errorCount: 0, emailsSent: 0 };
    
    // Update badge
    chrome.action.setBadgeText({ text: '' });
    
    notifyContentOfMonitoring(false);
}

async function performMonitoringCheck() {
    if (!monitoringEnabled) return;
    
    try {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!activeTab || !currentSettings.targetUrls) return;
        
        const shouldMonitor = currentSettings.targetUrls.some(targetUrl => 
            activeTab.url.includes(targetUrl)
        );
        
        if (!shouldMonitor) return;
        
        // Inject content script to scrape
        const results = await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            files: ['scraper.js']
        });
        
    } catch (error) {
        console.error('Monitoring check failed:', error);
    }
}

// Store past errors (max 100) with timestamps
const errorStore = [];
const MAX_ERROR_HISTORY = 100;

function processErrorPipeline(matches) {
    if (!Array.isArray(matches) || matches.length === 0) return;
    
    // Enrich with similarity data
    let enhancedMatches = matchErrorSimilarity(matches);
    
    // Format data
    const formattedData = formatErrorData(enhancedMatches);
    
    // Send emails based on similarity clustering
    processEmailAssignments(enhancedMatches, formattedData);
    
    // Add to error history
    updateErrorStore(enhancedMatches);
}

function matchErrorSimilarity(matches) {
    return matches.map(match => {
        // Calculate similarity scores against previous errors
        const similarErrors = errorStore.map(oldError => ({
            similarity: calculateStringSimilarity(oldError.errorMessage, match.errorMessage),
            ...oldError
        })).filter(e => e.similarity > 0.6);
        
        return {
            ...match,
            isNew: similarErrors.length === 0,
            similarCount: similarErrors.length, 
            firstOccurrence: similarErrors.length 
                ? similarErrors.reduce((min, e) => e.timestamp < min ? e.timestamp : min, Date.now()) 
                : Date.now()
        };
    });
}

function calculateStringSimilarity(a = '', b = '') {
    const maxLen = Math.max(a.length, b.length);
    if (maxLen === 0) return 0;
    
    const distance = levenshtein(a, b);
    return 1 - distance / maxLen;
}

function levenshtein(a, b) {
    // Return optimal Levenshtein implementation
    if (!a || !b) return Math.max(a?.length || 0, b?.length || 0);
    const matrix = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= b.length; j++) matrix[j][0] = j;
    for (let j = 1; j <= b.length; j++) {
        for (let i = 1; i <= a.length; i++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[j][i] = Math.min(
                matrix[j][i - 1] + 1,
                matrix[j - 1][i] + 1,
                matrix[j - 1][i - 1] + cost
            );
        }
    }
    return matrix[b.length][a.length];
}

function updateErrorStore(matches) {
    errorStore.push(...matches.map(m => ({
        errorMessage: m.errorMessage,
        errorType: m.errorType,
        transactionId: m.transactionId,
        timestamp: Date.now()
    })));
    
    // Keep only last N errors
    if (errorStore.length > MAX_ERROR_HISTORY) {
        errorStore.splice(0, errorStore.length - MAX_ERROR_HISTORY);
    }
}

function processEmailAssignments(enhancedMatches, formattedData) {
    // Get email assignment rules
    const rules = currentSettings.errorTypes || [];
    
    // Group by similar error type
    const matchesByType = {};
    
    enhancedMatches.forEach((match, i) => {
        const type = match.errorType || 'default';
        if (!matchesByType[type]) matchesByType[type] = [];
        matchesByType[type].push(formattedData[i]);
    });
    
    // Send bundled emails per type
    Object.entries(matchesByType).forEach(([type, emails]) => {
        // Find email target from rules
        const targetEmail = rules.find(r => r.errorType === type)?.email 
            || currentSettings.defaultEmail 
            || '';
        if (!targetEmail) return;
        
        // Create single email per type
        const content = emails.map(e => e.body).join('\n\n--------\n\n');
        
        chrome.runtime.sendMessage({
            action: 'sendEmails',
            settings: currentSettings || {},
            emails: [{
                to: targetEmail,
                subject: `[${type}] Multiple Errors Detected (${emails.length})`,
                body: `BK Monitoring Alert:
-------------------
${content}`
            }]
        });
    });
}

function formatErrorData(rawData) {
    return rawData.map(match => ({
        to: currentSettings.defaultEmail || '',
        subject: `BK Alert - ${match.errorType || 'Transaction Error'}`,
        body: `From: BK Monitoring System <monitoring@bk.rw>
        
Transaction Time: ${match.transactionId.split(' - ')[0] || new Date().toISOString()}
User/Account: ${match.transactionId.split(' - ')[1] || 'N/A'}
Error Type: ${match.errorType || 'Unknown error'}
Full Message: ${match.errorMessage || 'No details available'}

Source URL: ${match.sourceUrl || window.location.href}

Please investigate this transaction failure.`,
        priority: 'high'
    }));
}

function sendFormattedEmails(formattedData) {
    if (!currentSettings.emailjsConfig?.service || !currentSettings.emailjsConfig?.template || !currentSettings.emailjsConfig?.user) {
        // Fallback to mailto
        formattedData.forEach(email => {
            const url = `mailto:${encodeURIComponent(email.to)}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`;
            try { chrome.tabs.create({ url }); } catch (e) {}
        });
    } else {
        // Use EmailJS
        formattedData.forEach(email => {
            sendEmailJS(email);
        });
    }
}

async function sendEmailJS(emailData) {
    try {
        // Load EmailJS if not already loaded
        await loadEmailJS();
        
        const response = await emailjs.send(
            currentSettings.emailjsConfig.service,
            currentSettings.emailjsConfig.template,
            {
                to_email: emailData.to,
                subject: emailData.subject,
                message: emailData.body
            },
            currentSettings.emailjsConfig.user
        );
        
        console.log('Email sent via EmailJS:', response);
    } catch (error) {
        console.error('EmailJS send failed:', error);
        // Fallback to mailto
        const url = `mailto:${encodeURIComponent(emailData.to)}?subject=${encodeURIComponent(emailData.subject)}&body=${encodeURIComponent(emailData.body)}`;
        try { chrome.tabs.create({ url }); } catch (e) {}
    }
}

function loadEmailJS() {
    return new Promise((resolve, reject) => {
        if (window.emailjs) {
            resolve();
            return;
        }
        
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js';
        script.onload = () => {
            emailjs.init(currentSettings.emailjsConfig.user);
            resolve();
        };
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

function notifyContentOfMonitoring(enabled) {
    chrome.tabs.query({}, (tabs) => {
        for (const tab of tabs) {
            if (!tab.id) continue;
            try { chrome.tabs.sendMessage(tab.id, { action: 'monitoringToggle', enabled, settings: currentSettings }); } catch (e) {}
        }
    });
}
