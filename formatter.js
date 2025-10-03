// Step 2: Formatter - Converts raw scraped data into email format
class BKFormatter {
    constructor() {
        this.settings = {};
    }

    init(settings) {
        this.settings = settings || {};
    }

    // Main formatting function
    formatErrorData(rawErrors) {
        if (!Array.isArray(rawErrors) || rawErrors.length === 0) {
            return [];
        }

        return rawErrors.map(error => this.formatSingleError(error));
    }

    formatSingleError(error) {
        const senderName = this.settings.sender?.name || 'BK Monitor';
        const senderEmail = this.settings.sender?.email || '';
        
        // Format timestamp
        const formattedTime = this.formatTimestamp(error.timestamp);
        
        // Create email subject
        const subject = this.createSubject(error);
        
        // Create email body
        const body = this.createBody(error, senderName, senderEmail, formattedTime);
        
        // Determine priority
        const priority = this.determinePriority(error);
        
        return {
            to: error.email,
            subject: subject,
            body: body,
            priority: priority,
            transactionId: error.transactionId,
            errorType: error.condition,
            timestamp: error.timestamp,
            sourceUrl: error.sourceUrl,
            sender: {
                name: senderName,
                email: senderEmail
            }
        };
    }

    createSubject(error) {
        const baseSubject = 'BK Alert - Error Detected';
        
        if (error.condition) {
            return `${baseSubject} (${error.condition})`;
        }
        
        return baseSubject;
    }

    createBody(error, senderName, senderEmail, formattedTime) {
        const senderLine = senderEmail ? 
            `From: ${senderName} <${senderEmail}>` : 
            `From: ${senderName}`;

        const template = this.settings.emailTemplate || this.getDefaultTemplate();
        
        return template
            .replace('{sender_name}', senderName)
            .replace('{sender_email}', senderEmail || '')
            .replace('{transaction_id}', error.transactionId)
            .replace('{error_message}', error.errorMessage)
            .replace('{error_condition}', error.condition || 'Unknown')
            .replace('{timestamp}', formattedTime)
            .replace('{source_url}', error.sourceUrl || 'Unknown')
            .replace('{rule_email}', error.email)
            .replace('{priority}', this.determinePriority(error))
            .replace('{sender_line}', senderLine);
    }

    formatTimestamp(timestamp) {
        try {
            const date = new Date(timestamp);
            return date.toLocaleString('en-US', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                timeZoneName: 'short'
            });
        } catch (error) {
            return new Date().toLocaleString();
        }
    }

    determinePriority(error) {
        const highPriorityKeywords = ['critical', 'fatal', 'timeout', 'connection failed', 'database error'];
        const errorText = (error.errorMessage + ' ' + (error.condition || '')).toLowerCase();
        
        return highPriorityKeywords.some(keyword => errorText.includes(keyword)) ? 'high' : 'normal';
    }

    getDefaultTemplate() {
        return `{sender_line}

Error Alert from Bank of Kigali Monitoring System

Error Details:
- Condition Matched: {error_condition}
- Transaction ID: {transaction_id}
- Error Message: {error_message}
- Time Detected: {timestamp}
- Source URL: {source_url}
- Assigned Email: {rule_email}
- Priority: {priority}

This is an automated message from the BK Monitoring Extension. Please do not reply to this email.

---
Bank of Kigali Monitoring System`;
    }

    // Batch formatting for multiple errors
    formatBatchErrors(rawErrors) {
        if (!Array.isArray(rawErrors) || rawErrors.length === 0) {
            return [];
        }

        // Group errors by email recipient
        const groupedErrors = this.groupErrorsByRecipient(rawErrors);
        
        // Format each group
        return Object.entries(groupedErrors).map(([email, errors]) => {
            if (errors.length === 1) {
                return this.formatSingleError(errors[0]);
            } else {
                return this.formatBatchEmail(email, errors);
            }
        });
    }

    groupErrorsByRecipient(errors) {
        return errors.reduce((groups, error) => {
            const email = error.email || 'unknown@bk.rw';
            if (!groups[email]) {
                groups[email] = [];
            }
            groups[email].push(error);
            return groups;
        }, {});
    }

    formatBatchEmail(email, errors) {
        const senderName = this.settings.sender?.name || 'BK Monitor';
        const senderEmail = this.settings.sender?.email || '';
        const senderLine = senderEmail ? 
            `From: ${senderName} <${senderEmail}>` : 
            `From: ${senderName}`;

        const subject = `BK Alert - Multiple Errors Detected (${errors.length})`;
        
        let body = `${senderLine}

Multiple Error Alert from Bank of Kigali Monitoring System

Found ${errors.length} errors that match your monitoring rules:

`;

        errors.forEach((error, index) => {
            body += `${index + 1}. Transaction ID: ${error.transactionId}
   Error: ${error.errorMessage}
   Condition: ${error.condition || 'Unknown'}
   Time: ${this.formatTimestamp(error.timestamp)}
   Source: ${error.sourceUrl || 'Unknown'}

`;
        });

        body += `This is an automated message from the BK Monitoring Extension. Please do not reply to this email.

---
Bank of Kigali Monitoring System`;

        return {
            to: email,
            subject: subject,
            body: body,
            priority: 'high',
            transactionId: errors.map(e => e.transactionId).join(', '),
            errorType: 'Multiple Errors',
            timestamp: new Date().toISOString(),
            sourceUrl: errors[0]?.sourceUrl || 'Unknown',
            sender: {
                name: senderName,
                email: senderEmail
            },
            errorCount: errors.length
        };
    }
}

// Initialize formatter
const bkFormatter = new BKFormatter();

// Listen for formatting commands
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'formatErrors') {
        bkFormatter.init(message.settings);
        const formatted = bkFormatter.formatErrorData(message.errors);
        sendResponse({ formatted });
    } else if (message.action === 'formatBatch') {
        bkFormatter.init(message.settings);
        const formatted = bkFormatter.formatBatchErrors(message.errors);
        sendResponse({ formatted });
    }
});

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BKFormatter;
}
