class BKMonitoringPopup {
    constructor() {
        this.isMonitoring = false;
        this.startTime = null;
        this.timerInterval = null;
        this.stats = { errorCount: 0, emailsSent: 0 };
        this.splashElapsed = 0;
        
        this.initializeElements();
        this.bindEvents();
        this.loadSettings();
        this.loadMonitoringState();
        this.updateDisplay();
        this.checkCurrentTab();

        this.runSplash();
        this.setupBackgroundListener();
    }

    initializeElements() {
        // Main view elements
        this.splashScreen = document.getElementById('splashScreen');
        this.splashLoader = document.getElementById('splashLoader');
        this.settingsBtn = document.getElementById('settingsBtn');
        this.mainView = document.getElementById('mainView');
        this.settingsView = document.getElementById('settingsView');
        this.backBtn = document.getElementById('backBtn');
        this.toggleBtn = document.getElementById('toggleBtn');
        this.statusDot = document.getElementById('statusDot');
        this.statusText = document.getElementById('statusText');
        this.powerIcon = document.getElementById('powerIcon');
        this.timer = document.getElementById('timer');
        this.errorCountEl = document.getElementById('errorCount');
        this.emailsSentEl = document.getElementById('emailsSent');
        this.currentUrl = document.getElementById('currentUrl');

        // Settings elements
        this.settingsTabs = document.querySelectorAll('.settings-tab');
        this.tabContents = document.querySelectorAll('.tab-content');
        this.urlInput = document.getElementById('urlInput');
        this.addUrlBtn = document.getElementById('addUrlBtn');
        this.urlList = document.getElementById('urlList');
        this.saveSettings = document.getElementById('saveSettings');
        this.addCategoryBtn = document.getElementById('addCategoryBtn');
        this.errorCategories = document.getElementById('errorCategories');

        // Monitoring tab fields
        this.frequencySelect = document.getElementById('frequency');
        this.autoStartCheckbox = document.getElementById('autoStart');

        // Alerts tab fields
        this.errorRulesContainer = document.getElementById('errorRules');
        this.addRuleBtn = document.getElementById('addRuleBtn');
        this.transactionColumnInput = document.getElementById('transactionColumn');
        this.errorMessageColumnInput = document.getElementById('errorMessageColumn');
        this.exportBtn = document.getElementById('exportBtn');
        this.importBtn = document.getElementById('importBtn');
        this.importFileInput = document.getElementById('importFile');

        // Error type mapping elements
        this.errorTypeMappings = document.getElementById('errorTypeMappings');
        this.addMappingBtn = document.getElementById('addMappingBtn');
        
        // Email tab fields
        this.emailjsServiceInput = document.getElementById('emailjsService');
        this.emailjsTemplateInput = document.getElementById('emailjsTemplate');
        this.emailjsUserInput = document.getElementById('emailjsUser');
        this.emailTemplateTextarea = document.getElementById('emailTemplate');
        this.senderNameInput = document.getElementById('senderName');
        this.senderEmailInput = document.getElementById('senderEmail');
    }

    bindEvents() {
        // Navigation
        this.settingsBtn.addEventListener('click', () => this.showSettings());
        this.backBtn.addEventListener('click', () => this.showMain());
        
        // Main toggle
        this.toggleBtn.addEventListener('click', () => this.toggleMonitoring());
        
        // Settings tabs
        this.settingsTabs.forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });
        
        // URL management
        this.addUrlBtn.addEventListener('click', () => this.addUrl());
        this.urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addUrl();
        });
        
        // Error categories
        if (this.addCategoryBtn) {
            this.addCategoryBtn.addEventListener('click', () => this.addErrorCategory());
        }
        
        // Save settings
        this.saveSettings.addEventListener('click', () => this.saveAllSettings());

        // Rules
        if (this.addRuleBtn) {
            this.addRuleBtn.addEventListener('click', () => {
                this.createRuleItem();
            });
        }

        // Export/Import
        if (this.exportBtn) {
            this.exportBtn.addEventListener('click', () => this.exportConfig());
        }
        if (this.importBtn && this.importFileInput) {
            this.importBtn.addEventListener('click', () => this.importFileInput.click());
            this.importFileInput.addEventListener('change', (e) => this.handleImportFile(e));
        }
    }

    runSplash() {
        if (!this.splashScreen || !this.splashLoader) return;
        const splashDurationMs = 1200;
        const interval = 20;
        let progress = 0;
        const step = (interval / splashDurationMs) * 100;
        const id = setInterval(() => {
            progress = Math.min(100, progress + step);
            this.splashLoader.style.width = progress + '%';
            if (progress >= 100) {
                clearInterval(id);
                this.splashScreen.classList.add('hidden');
            }
        }, interval);
    }

    loadConfigIntoUI(settings) {
        try {
            // URLs
            this.urlList.innerHTML = '';
            (settings.targetUrls || []).forEach(url => this.createUrlItem(url));

            // Monitoring
            if (this.frequencySelect && settings.frequency) {
                this.frequencySelect.value = String(settings.frequency);
            }
            if (this.autoStartCheckbox) {
                this.autoStartCheckbox.checked = Boolean(settings.autoStart);
            }

            // Alerts
            if (this.transactionColumnInput) this.transactionColumnInput.value = settings.transactionColumn || '';
            if (this.errorMessageColumnInput) this.errorMessageColumnInput.value = settings.errorMessageColumn || '';
            this.renderErrorRules(settings.errorRules || []);

            // Email
            if (this.emailjsServiceInput) this.emailjsServiceInput.value = settings.emailjsConfig?.service || '';
            if (this.emailjsTemplateInput) this.emailjsTemplateInput.value = settings.emailjsConfig?.template || '';
            if (this.emailjsUserInput) this.emailjsUserInput.value = settings.emailjsConfig?.user || '';
            if (this.emailTemplateTextarea) this.emailTemplateTextarea.value = settings.emailTemplate || '';
            if (this.senderNameInput) this.senderNameInput.value = settings.sender?.name || '';
            if (this.senderEmailInput) this.senderEmailInput.value = settings.sender?.email || '';
        } catch (e) {
            console.error('Error loading config into UI', e);
        }
    }

    getAllSettings() {
        // URLs
        const targetUrls = Array.from(this.urlList.querySelectorAll('span')).map(s => s.textContent.trim()).filter(Boolean);

        // Error rules
        const errorRules = Array.from(this.errorRulesContainer?.children || []).map(ruleEl => {
            const condition = ruleEl.querySelector('.rule-condition')?.value?.trim() || '';
            const email = ruleEl.querySelector('.rule-email')?.value?.trim() || '';
            const caseSensitive = !!ruleEl.querySelector('.rule-case')?.checked;
            const exactMatch = !!ruleEl.querySelector('.rule-exact')?.checked;
            return { condition, email, caseSensitive, exactMatch };
        }).filter(r => r.condition && r.email);

        // Error type mappings
        const errorTypeMappings = [];
        const mappingEls = this.errorTypeMappings?.querySelectorAll('.error-type-mapping') || [];
        mappingEls.forEach(el => {
            const errorType = el.querySelector('.error-type')?.value?.trim() || '';
            const email = el.querySelector('.mapping-email')?.value?.trim() || '';
            if (errorType && email) {
                errorTypeMappings.push({ errorType, email });
            }
        });

        return {
            targetUrls,
            frequency: String(this.frequencySelect?.value || '60'),
            autoStart: Boolean(this.autoStartCheckbox?.checked),
            transactionColumn: this.transactionColumnInput?.value?.trim() || '',
            errorMessageColumn: this.errorMessageColumnInput?.value?.trim() || '',
            errorRules,
            errorTypes: errorTypeMappings, // Save under 'errorTypes' to match background.js
            emailjsConfig: {
                service: this.emailjsServiceInput?.value?.trim() || '',
                template: this.emailjsTemplateInput?.value?.trim() || '',
                user: this.emailjsUserInput?.value?.trim() || ''
            },
            emailTemplate: this.emailTemplateTextarea?.value || '',
            sender: {
                name: this.senderNameInput?.value?.trim() || '',
                email: this.senderEmailInput?.value?.trim() || ''
            }
        };
    }

    renderErrorRules(rules) {
        if (!this.errorRulesContainer) return;
        this.errorRulesContainer.innerHTML = '';
        rules.forEach(rule => this.createRuleItem(rule));
    }

    createRuleItem(rule = { condition: '', email: '', caseSensitive: false, exactMatch: false }) {
        if (!this.errorRulesContainer) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'border border-gray-200 rounded-md p-3';
        wrapper.innerHTML = `
            <div class="grid grid-cols-1 gap-2">
                <input type="text" class="rule-condition px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="Condition (e.g., timeout)" value="${(rule.condition || '').replace(/\"/g, '&quot;')}">
                <input type="email" class="rule-email px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="Email (e.g., dev-team@bk.rw)" value="${(rule.email || '').replace(/\"/g, '&quot;')}">
                <div class="flex items-center justify-between">
                    <label class="flex items-center space-x-2 text-sm text-gray-700">
                        <input type="checkbox" class="rule-case rounded border-gray-300 text-bk-blue" ${rule.caseSensitive ? 'checked' : ''}>
                        <span>Case sensitive</span>
                    </label>
                    <label class="flex items-center space-x-2 text-sm text-gray-700">
                        <input type="checkbox" class="rule-exact rounded border-gray-300 text-bk-blue" ${rule.exactMatch ? 'checked' : ''}>
                        <span>Exact match</span>
                    </label>
                    <button class="text-red-500 hover:text-red-700 text-xs ml-2 px-2 py-1 hover:bg-red-50 rounded">Remove</button>
                </div>
            </div>
        `;
        const removeBtn = wrapper.querySelector('button');
        removeBtn.addEventListener('click', () => wrapper.remove());
        this.errorRulesContainer.appendChild(wrapper);
    }

    exportConfig() {
        try {
            const settings = this.getAllSettings();
            const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'bk-monitoring-config.json';
            a.click();
            URL.revokeObjectURL(url);
        } catch (e) {
            console.error('Export failed', e);
        }
    }

    handleImportFile(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const json = JSON.parse(String(reader.result || '{}'));
                this.loadConfigIntoUI(json);
                await chrome.storage.sync.set(json);
            } catch (err) {
                console.error('Invalid config file', err);
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    showSettings() {
        this.mainView.classList.add('hidden');
        this.settingsView.classList.remove('hidden');
        this.settingsView.style.display = 'flex';
    }

    showMain() {
        this.settingsView.classList.add('hidden');
        this.settingsView.style.display = 'none';
        this.mainView.classList.remove('hidden');
    }

    switchTab(tabName) {
        // Update tab buttons
        this.settingsTabs.forEach(tab => {
            if (tab.dataset.tab === tabName) {
                tab.classList.add('active', 'border-bk-blue', 'text-bk-blue');
                tab.classList.remove('border-transparent', 'text-gray-500');
            } else {
                tab.classList.remove('active', 'border-bk-blue', 'text-bk-blue');
                tab.classList.add('border-transparent', 'text-gray-500');
            }
        });

        // Update tab content
        this.tabContents.forEach(content => {
            if (content.id === `${tabName}-tab`) {
                content.classList.remove('hidden');
            } else {
                content.classList.add('hidden');
            }
        });
    }

    async toggleMonitoring() {
        this.isMonitoring = !this.isMonitoring;
        
        if (this.isMonitoring) {
            this.startTime = Date.now();
            this.startTimer();
            await this.sendMessageToBackground({ action: 'startMonitoring' });
        } else {
            this.stopTimer();
            this.resetStats();
            await this.sendMessageToBackground({ action: 'stopMonitoring' });
        }
        
        await this.saveMonitoringState();
        this.updateDisplay();
    }

    startTimer() {
        this.timerInterval = setInterval(() => {
            this.updateTimer();
        }, 1000);
    }

    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    resetStats() {
        this.stats = { errorCount: 0, emailsSent: 0 };
        this.startTime = null;
    }

    updateTimer() {
        if (!this.startTime) {
            this.timer.textContent = '00:00:00';
            return;
        }
        
        const elapsed = Date.now() - this.startTime;
        const hours = Math.floor(elapsed / 3600000);
        const minutes = Math.floor((elapsed % 3600000) / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        
        this.timer.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    updateDisplay() {
        if (this.isMonitoring) {
            this.statusDot.className = 'w-3 h-3 bg-green-500 rounded-full animate-pulse';
            this.statusText.textContent = 'Connected';
            this.toggleBtn.className = 'w-28 h-28 bg-bk-blue hover:bg-bk-dark-blue rounded-full flex items-center justify-center transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95';
            this.powerIcon.innerHTML = '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>';
        } else {
            this.statusDot.className = 'w-3 h-3 bg-red-500 rounded-full';
            this.statusText.textContent = 'Disconnected';
            this.toggleBtn.className = 'w-28 h-28 bg-gray-400 hover:bg-gray-500 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95';
            this.powerIcon.innerHTML = '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 012 0v3a1 1 0 11-2 0V7zM8 11a1 1 0 012 0v1a1 1 0 11-2 0v-1z" clip-rule="evenodd"></path>';
            this.timer.textContent = '00:00:00';
        }
        
        this.errorCountEl.textContent = this.stats.errorCount;
        this.emailsSentEl.textContent = this.stats.emailsSent;
    }

    async checkCurrentTab() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                const url = new URL(tab.url);
                this.currentUrl.textContent = `${url.hostname}${url.pathname}`;
                
                // Check if current URL matches any target URLs
                const settings = await this.loadSettings();
                if (settings.targetUrls && settings.targetUrls.some(targetUrl => url.href.includes(targetUrl))) {
                    if (settings.autoStart && !this.isMonitoring) {
                        this.toggleMonitoring();
                    }
                }
            }
        } catch (error) {
            console.error('Error checking current tab:', error);
            this.currentUrl.textContent = 'Unable to detect current page';
        }
    }

    addUrl() {
        const url = this.urlInput.value.trim();
        if (url) {
            this.createUrlItem(url);
            this.urlInput.value = '';
        }
    }

    createUrlItem(url) {
        const urlItem = document.createElement('div');
        urlItem.className = 'flex items-center justify-between bg-gray-50 rounded-md p-2 text-sm';
        urlItem.innerHTML = `
            <span class="text-gray-700 flex-1 truncate">${url}</span>
            <button class="text-red-500 hover:text-red-700 text-xs ml-2 px-2 py-1 hover:bg-red-50 rounded" onclick="this.parentElement.remove()">Remove</button>
        `;
        this.urlList.appendChild(urlItem);
    }

    addErrorCategory() {
        const categoryId = Date.now();
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'border border-gray-200 rounded-md p-3';
        categoryDiv.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <input type="text" placeholder="Category Name (e.g., Development Errors)" class="flex-1 text-sm font-medium px-2 py-1 border border-gray-300 rounded">
                <button class="text-red-500 hover:text-red-700 text-xs ml-2" onclick="this.closest('.border').remove()">Remove</button>
            </div>
            <input type="email" placeholder="dev-team@bk.rw" class="w-full px-3 py-1 border border-gray-300 rounded-md text-sm mb-2">
            <input type="text" placeholder="Keywords: timeout, 500, database, connection" class="w-full px-3 py-1 border border-gray-300 rounded-md text-sm">
        `;
        this.errorCategories.appendChild(categoryDiv);
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get([
                'targetUrls',
                'frequency',
                'autoStart',
                'errorRules',
                'transactionColumn',
                'errorMessageColumn',
                'emailjsConfig',
                'emailTemplate',
                'sender'
            ]);
            
            // Load settings into UI
            this.loadConfigIntoUI(result);
            
            return result;
        } catch (error) {
            console.error('Error loading settings:', error);
            return {};
        }
    }

    async loadMonitoringState() {
        try {
            const result = await chrome.storage.local.get([
                'isMonitoring',
                'startTime',
                'stats'
            ]);
            
            if (result.isMonitoring && result.startTime) {
                this.isMonitoring = true;
                this.startTime = result.startTime;
                this.stats = result.stats || { errorCount: 0, emailsSent: 0 };
                this.startTimer();
            }
        } catch (error) {
            console.error('Error loading monitoring state:', error);
        }
    }

    async saveMonitoringState() {
        try {
            await chrome.storage.local.set({
                isMonitoring: this.isMonitoring,
                startTime: this.startTime,
                stats: this.stats
            });
        } catch (error) {
            console.error('Error saving monitoring state:', error);
        }
    }

    async saveAllSettings() {
        try {
            const settings = this.getAllSettings();
            
            await chrome.storage.sync.set(settings);
            
            // Send settings to background script
            await this.sendMessageToBackground({ 
                action: 'updateSettings', 
                settings 
            });
            
            // Show success feedback
            const originalText = this.saveSettings.textContent;
            this.saveSettings.textContent = 'Saved!';
            this.saveSettings.classList.add('bg-green-500');
            
            setTimeout(() => {
                this.saveSettings.textContent = originalText;
                this.saveSettings.classList.remove('bg-green-500');
            }, 2000);
            
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    async sendMessageToBackground(message) {
        try {
            return await chrome.runtime.sendMessage(message);
        } catch (error) {
            console.error('Error sending message to background:', error);
        }
    }

    // Listen for updates from background script
    setupBackgroundListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'updateStats') {
                this.stats = message.stats;
                this.saveMonitoringState();
                this.updateDisplay();
            }
        });
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new BKMonitoringPopup();
});
