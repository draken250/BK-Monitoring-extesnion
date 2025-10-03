// Step 1: Scraper - Extracts raw data from web pages
class BKScraper {
    constructor() {
        this.settings = {};
        this.isMonitoring = false;
    }

    init(settings) {
        this.settings = settings || {};
        this.isMonitoring = true;
    }

    // Main scraping function
    scrapePage() {
        try {
            const errors = [];
            
            // Get all table rows
            const tableRows = document.querySelectorAll('table tr');
            
            if (tableRows.length === 0) {
                console.log('No tables found on page');
                return { errors: [], pageInfo: this.getPageInfo() };
            }

            // Find header row to identify columns
            const headerRow = this.findHeaderRow(tableRows);
            const columnMap = this.mapColumns(headerRow);
            
            if (!columnMap.transactionColumn || !columnMap.errorColumn) {
                console.log('Required columns not found');
                return { errors: [], pageInfo: this.getPageInfo() };
            }

            // Process data rows
            const dataRows = Array.from(tableRows).slice(1); // Skip header
            dataRows.forEach((row, index) => {
                const error = this.extractErrorFromRow(row, columnMap, index);
                if (error) {
                    errors.push(error);
                }
            });

            return {
                errors,
                pageInfo: this.getPageInfo(),
                totalRows: dataRows.length,
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error('Scraping error:', error);
            return { errors: [], pageInfo: this.getPageInfo(), error: error.message };
        }
    }

    findHeaderRow(tableRows) {
        for (const row of tableRows) {
            const cells = row.querySelectorAll('th, td');
            if (cells.length > 0) {
                const firstCellText = cells[0].textContent.trim().toLowerCase();
                if (firstCellText.includes('transaction') || firstCellText.includes('id') || firstCellText.includes('ref')) {
                    return row;
                }
            }
        }
        return tableRows[0]; // Fallback to first row
    }

    mapColumns(headerRow) {
        const cells = Array.from(headerRow.querySelectorAll('th, td'));
        const columnMap = {};
        
        cells.forEach((cell, index) => {
            const text = cell.textContent.trim().toLowerCase();
            
            if (text.includes('transaction') || text.includes('id') || text.includes('ref')) {
                columnMap.transactionColumn = index;
            }
            if (text.includes('error') || text.includes('status') || text.includes('message')) {
                columnMap.errorColumn = index;
            }
            if (text.includes('time') || text.includes('date')) {
                columnMap.timeColumn = index;
            }
        });

        return columnMap;
    }

    extractErrorFromRow(row, columnMap, index) {
        const cells = Array.from(row.querySelectorAll('td, th'));
        
        if (cells.length <= Math.max(columnMap.transactionColumn || 0, columnMap.errorColumn || 0)) {
            return null;
        }

        const transactionId = cells[columnMap.transactionColumn]?.textContent.trim() || `AUTO_${Date.now()}_${index}`;
        const errorMessage = cells[columnMap.errorColumn]?.textContent.trim() || '';
        const timestamp = cells[columnMap.timeColumn]?.textContent.trim() || new Date().toISOString();

        // Check if this row contains an error based on rules
        const matchingRule = this.findMatchingRule(errorMessage);
        
        if (matchingRule) {
            return {
                transactionId,
                errorMessage,
                timestamp,
                condition: matchingRule.condition,
                email: matchingRule.email,
                sourceUrl: window.location.href,
                rowIndex: index
            };
        }

        return null;
    }

    findMatchingRule(errorMessage) {
        if (!this.settings.errorRules || !Array.isArray(this.settings.errorRules)) {
            return null;
        }

        for (const rule of this.settings.errorRules) {
            if (!rule.condition || !rule.email) continue;

            const haystack = rule.caseSensitive ? errorMessage : errorMessage.toLowerCase();
            const needle = rule.caseSensitive ? rule.condition : rule.condition.toLowerCase();
            
            const matches = rule.exactMatch ? 
                haystack === needle : 
                haystack.includes(needle);

            if (matches) {
                return rule;
            }
        }

        return null;
    }

    getPageInfo() {
        return {
            title: document.title,
            url: window.location.href,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent
        };
    }

    stop() {
        this.isMonitoring = false;
    }
}

// Initialize scraper
const bkScraper = new BKScraper();

// Listen for monitoring commands
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'monitoringToggle') {
        bkScraper.init(message.settings);
        sendResponse({ ok: true });
    } else if (message.action === 'scrape') {
        const result = bkScraper.scrapePage();
        sendResponse(result);
    }
});

// Auto-scrape when page loads if monitoring is enabled
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // Small delay to ensure page is fully loaded
        setTimeout(() => {
            if (bkScraper.isMonitoring) {
                const result = bkScraper.scrapePage();
                if (result.errors.length > 0) {
                    chrome.runtime.sendMessage({
                        action: 'errorDetected',
                        matches: result.errors
                    });
                }
            }
        }, 1000);
    });
} else {
    // Page already loaded
    setTimeout(() => {
        if (bkScraper.isMonitoring) {
            const result = bkScraper.scrapePage();
            if (result.errors.length > 0) {
                chrome.runtime.sendMessage({
                    action: 'errorDetected',
                    matches: result.errors
                });
            }
        }
    }, 1000);
}
