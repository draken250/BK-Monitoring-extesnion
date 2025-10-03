let MAILEROO_API_KEY = '';
const MAX_LOG_ENTRIES = 200; // Keep last 200 log entries

class BKSender {
    constructor() {
        this.logs = [];
        this.apiKey = '';
        this.initLogs();
    }

    async initConfig() {
        const result = await chrome.storage.local.get('bkConfig');
        const config = result.bkConfig || {};
        this.apiKey = config.smtpConfig?.auth?.pass || '';
        return true;
    }

    async initLogs() {
        const result = await chrome.storage.local.get('bkLogs');
        this.logs = result.bkLogs || [];
    }

    async logEvent(type, data) {
        const entry = {
            timestamp: new Date().toLocaleString(),
            type,
            data
        };
        
        this.logs.unshift(entry); // Add newest to top
        if (this.logs.length > MAX_LOG_ENTRIES) {
            this.logs.pop(); // Remove oldest if over limit
        }
        
        await chrome.storage.local.set({ bkLogs: this.logs });
    }

    async sendEmails(emails) {
        if (!Array.isArray(emails) || emails.length === 0) {
            await this.logEvent('no-emails', { message: "No emails provided for sending" });
            return [];
        }

        const results = [];
        for (const email of emails) {
            try {
                const response = await fetch('https://api.maileroo.com/send', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        to: email.to,
                        subject: email.subject,
                        text: email.body
                    })
                });

                const result = {
                    to: email.to,
                    status: response.status,
                    success: response.ok
                };

                if (response.ok) {
                    await this.logEvent('email-sent', {...email, status: response.status});
                } else {
                    const error = await response.text();
                    await this.logEvent('email-failed', {...email, error});
                    result.error = error;
                }
                results.push(result);
            } catch (error) {
                const errorInfo = {
                    message: error.message,
                    stack: error.stack
                };
                await this.logEvent('system-error', {
                    email: email?.to || 'unknown',
                    error: errorInfo
                });
                results.push({
                    to: email?.to || 'unknown',
                    success: false,
                    error: errorInfo
                });
            }
        }
        
        return results;
    }

    async getLogs() {
        return this.logs;
    }
}

const bkSender = new BKSender();

// Background messaging
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch(message.action) {
        case 'sendEmails':
            // Initialize config before sending emails
            bkSender.initConfig().then(() => {
                bkSender.sendEmails(message.emails).then(results => {
                    sendResponse({ success: true, results });
                });
            });
            return true;
            
        case 'getActivityLogs':
            bkSender.getLogs().then(logs => {
                sendResponse({ logs });
            });
            return true;
            
        case 'clearLogs':
            bkSender.logs = [];
            chrome.storage.local.set({ bkLogs: [] }).then(() => {
                sendResponse({ success: true });
            });
            return true;
    }
});
