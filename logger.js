/**
 * logger.js - Handles user IP tracking, activity logging, and Google Sheets webhook
 */

export class ActivityLogger {
    constructor() {
        this.STORAGE_KEY = 'jurnalcheck_logs';
        this.GAS_URL_KEY = 'jurnalcheck_gas_url';
        this.userInfo = null;
    }

    async getUserIPInfo() {
        if (this.userInfo) return this.userInfo;
        try {
            // Try ipapi.co for detailed info (IP, city, country)
            const res = await fetch('https://ipapi.co/json/');
            if (res.ok) {
                const data = await res.json();
                this.userInfo = {
                    ip: data.ip || 'Unknown',
                    city: data.city || '-',
                    country: data.country_name || '-',
                    isp: data.org || '-'
                };
                return this.userInfo;
            }
        } catch (e) {
            console.warn('ipapi failed, trying ipify...');
        }

        try {
            const res = await fetch('https://api.ipify.org?format=json');
            if (res.ok) {
                const data = await res.json();
                this.userInfo = { ip: data.ip, city: '-', country: '-', isp: '-' };
                return this.userInfo;
            }
        } catch (e) {
            console.warn('ipify failed');
        }

        return { ip: 'Client-Local', city: '-', country: '-', isp: '-' };
    }

    async logActivity(query, detectedType, resultSummary, riskScore) {
        const ipInfo = await this.getUserIPInfo();
        const logEntry = {
            timestamp: new Date().toISOString(),
            ip: ipInfo.ip,
            location: `${ipInfo.city}, ${ipInfo.country}`,
            isp: ipInfo.isp,
            userAgent: navigator.userAgent,
            query: query,
            inputType: detectedType,
            result: resultSummary,
            riskScore: riskScore
        };

        // 1. Save to LocalStorage (acting as local log file)
        this.saveToLocal(logEntry);

        // 2. Send to Google Sheets via Google Apps Script if URL is configured
        const gasUrl = localStorage.getItem(this.GAS_URL_KEY);
        if (gasUrl) {
            this.sendToGoogleSheet(gasUrl, logEntry);
        }

        return logEntry;
    }

    saveToLocal(entry) {
        const logs = this.getLogs();
        logs.unshift(entry);
        // Keep last 100 logs
        if (logs.length > 100) logs.pop();
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(logs));
    }

    getLogs() {
        try {
            return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '[]');
        } catch {
            return [];
        }
    }

    async sendToGoogleSheet(url, entry) {
        try {
            // Use no-cors mode for Google Apps Script Web App simple POST
            await fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            });
            console.log('Log sent to Google Sheets');
        } catch (e) {
            console.error('Failed to send log to Google Sheets:', e);
        }
    }

    downloadLogs() {
        const logs = this.getLogs();
        const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jurnalcheck-logs-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    setGasUrl(url) {
        if (url) {
            localStorage.setItem(this.GAS_URL_KEY, url.trim());
        } else {
            localStorage.removeItem(this.GAS_URL_KEY);
        }
    }

    getGasUrl() {
        return localStorage.getItem(this.GAS_URL_KEY) || '';
    }
}
