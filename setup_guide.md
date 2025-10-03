# BK Monitoring Chrome Extension - Complete Setup Guide

## 📁 File Structure
```
bk-monitoring-extension/
├── manifest.json
├── popup.html
├── popup.js
├── background.js
├── content.js
├── sample-bk-monitoring-config.json
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

## 🚀 Installation Steps

### 1. Create Extension Folder
1. Create a new folder called `bk-monitoring-extension`
2. Copy all the provided files into this folder

### 2. Create Icons
Since we can't include actual image files, create simple BK icons:
- Use any image editor or online icon generator
- Create 16x16, 32x32, 48x48, and 128x128 pixel versions
- Use Bank of Kigali blue (#0066CC) with "BK" text
- Save as PNG files in the `icons/` folder

### 3. Load Extension in Chrome
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select your `bk-monitoring-extension` folder
5. The extension should now appear in your extensions list

### 4. Set up EmailJS (Free Email Service)
1. Go to [EmailJS.com](https://www.emailjs.com/)
2. Create a free account (200 emails/month free)
3. Create an email service:
   - Go to Email Services
   - Add new service (Gmail, Outlook, etc.)
   - Note the Service ID
4. Create an email template:
   - Go to Email Templates
   - Create new template
   - Use these variables: `{{to_email}}`, `{{subject}}`, `{{message}}`
   - Note the Template ID
5. Get your User ID from Account settings

## ⚙️ Configuration

### 1. Understanding the New System
This extension now treats **error messages as simple table data** (like name, phone number, etc.). You configure rules like:
- **If** error message contains "timeout" 
- **Then** send email to dev-team@bk.rw

### 2. Open Extension Settings
1. Click the BK extension icon in your Chrome toolbar
2. Click the settings gear icon
3. Go through each tab to configure:

### 3. Monitoring Tab
- **Target URLs**: Add URLs you want to monitor (e.g., `splunk.bk.rw`)
- **Check Frequency**: How often to scan for errors
- **Auto-start**: Automatically start when visiting target URLs

### 4. Alerts Tab (New JSON-Based System)
- **Error Message Rules**: Create simple if/then rules
  - Condition: Text to look for in error messages
  - Email: Where to send alerts
  - Options: Case sensitive, exact match
- **Table Column Mapping**: Specify column names for transaction IDs and error messages
- **Export/Import**: Save and load JSON configuration files

### 5. Email Tab
- **EmailJS Service ID**: From EmailJS setup
- **EmailJS Template ID**: From EmailJS setup  
- **EmailJS User ID**: From EmailJS setup
- **Email Template**: Customize the email format

## 🎯 How It Works

### Table-Based Error Detection
1. The extension scans HTML tables on target pages
2. It looks for specified column names (transaction_id, status, error_message, etc.)
3. For each row, it checks if the error message matches any of your rules
4. If a match is found, it extracts the transaction ID and sends an email

### Simple Rule Matching
```
If error message contains "timeout" → Send to dev-team@bk.rw
If error message contains "payment declined" → Send to payments@bk.rw
If error message contains "pos system error" → Send to pos-support@bk.rw
```

### JSON Configuration
All settings are stored in a simple JSON format that can be:
- Exported for backup
- Shared between team members
- Version controlled
- Easily edited outside the extension

## 📋 Sample Configuration

Here's an example JSON configuration:

```json
{
  "targetUrls": ["splunk.bk.rw", "monitoring.bk.rw"],
  "frequency": "60",
  "autoStart": true,
  "transactionColumn": "transaction_id",
  "errorMessageColumn": "status", 
  "errorRules": [
    {
      "condition": "timeout",
      "email": "dev-team@bk.rw",
      "caseSensitive": false,
      "exactMatch": false
    },
    {
      "condition": "payment declined", 
      "email": "payments@bk.rw",
      "caseSensitive": false,
      "exactMatch": false
    }
  ],
  "emailjsConfig": {
    "service": "your_service_id",
    "template": "your_template_id",
    "user": "your_user_id"
  }
}
```

## 🔧 Setup Examples

### For Splunk Tables
If your Splunk table has columns like:
| Transaction ID | Status | Message | Time |
|----------------|--------|---------|------|
| TXN123456 | failed | connection timeout | 14:30 |

Configure:
- **Transaction Column**: `transaction id` or `transaction_id`  
- **Error Message Column**: `status` or `message`
- **Rules**: 
  - If status contains "failed" → email ops@bk.rw
  - If message contains "timeout" → email dev@bk.rw

### For POS System Logs
If your table shows:
| Ref Number | Result | Error Description |
|------------|--------|------------------|
| REF789 | declined | insufficient funds |

Configure:
- **Transaction Column**: `ref number`
- **Error Message Column**: `result` or `error description`
- **Rules**:
  - If result contains "declined" → email customer-service@bk.rw

## 🚨 Troubleshooting

### Extension Not Loading
- Check all files are in the correct folder
- Ensure manifest.json is valid JSON
- Check Chrome Developer Tools for errors

### Not Detecting Tables
- Verify target URLs are correctly added
- Check if pages actually contain HTML tables
- Use browser inspector to verify table structure

### Rules Not Matching
- Check column names match exactly (case insensitive by default)
- Verify error messages contain your specified conditions
- Use "Export Config" to check your JSON configuration

### Emails Not Sending
- Verify EmailJS configuration in Email tab
- Check EmailJS dashboard for quota and errors
- Test with simple conditions first

## 💡 Pro Tips

1. **Start Simple**: Begin with one URL and one rule
2. **Use Generic Terms**: "error", "failed", "declined" catch more issues
3. **Test Column Names**: Use browser inspector to verify exact column headers
4. **Export Regularly**: Backup your configuration JSON files
5. **Monitor Quota**: Track EmailJS usage (200 emails/month free)
6. **Team Sharing**: Share JSON configs between team members

## 🔄 Configuration Management

### Export Configuration
1. Go to Alerts tab
2. Click "Export Config" 
3. Save the JSON file with a descriptive name
4. Store in version control or shared folder

### Import Configuration  
1. Click "Import Config"
2. Select your JSON file
3. Settings will be loaded automatically
4. Click "Save Settings" to apply

### Version Control
Keep your configuration files in Git:
```
bk-configs/
├── production-config.json
├── staging-config.json  
└── development-config.json
```

## 🔒 Security Notes

- Extension only works on pages you actively visit
- No external database - everything stored locally
- JSON configs contain email addresses - protect accordingly
- Review EmailJS security settings

## 📞 Support

For technical issues:
1. Check browser console for JavaScript errors
2. Verify EmailJS dashboard for delivery status
3. Test individual components (URL detection, table scanning, email sending)
4. Export configuration to verify JSON structure

This updated system makes it much easier to manage error detection rules and share configurations across your team!