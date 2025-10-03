let contentMonitoringEnabled = false;
let contentSettings = {};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'monitoringToggle') {
        contentMonitoringEnabled = message.enabled;
        contentSettings = message.settings || {};
        if (contentMonitoringEnabled) {
            scanTablesOnce();
        }
    }
});

function scanTablesOnce() {
    if (!contentMonitoringEnabled) return;
    
    // Target dashboard-specific tables
    const transactionsTable = document.getElementById('transactions-table');
    if (!transactionsTable) return;
    
    const matches = [];
    const rows = Array.from(transactionsTable.querySelectorAll('tbody tr'));
    
    for (const row of rows) {
        const cells = Array.from(row.children);
        if (cells.length < 4) continue;
        
        // Check if error row
        const statusCell = cells[2].querySelector('.status.error');
        if (!statusCell) continue;
        
        const txTime = cells[0].textContent.trim();
        const userAccount = cells[1].textContent.trim();
        const errorMessage = cells[3].textContent.trim();
        
        matches.push({
            transactionId: `${txTime} - ${userAccount}`,
            errorMessage: errorMessage,
            errorType: statusCell.textContent.trim(),
            sourceUrl: window.location.href
        });
    }

    if (matches.length) {
        chrome.runtime.sendMessage({ action: 'errorDetected', matches });
    }
}
