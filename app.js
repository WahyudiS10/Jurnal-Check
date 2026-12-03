import { JournalDatabase } from './database.js';
import { ActivityLogger } from './logger.js';

class JurnalCheckApp {
    constructor() {
        this.db = new JournalDatabase();
        this.logger = new ActivityLogger();
        this.currentTab = 'search';
        this.history = JSON.parse(localStorage.getItem('jurnalcheck_history') || '[]');


        this.isAdmin = localStorage.getItem('jurnalcheck_admin') === 'true';


        this.elements = {
            tabs: document.querySelectorAll('.nav-tab'),
            panels: document.querySelectorAll('.tab-panel'),
            searchForm: document.getElementById('search-form'),
            searchInput: document.getElementById('search-input'),
            searchBtn: document.getElementById('search-btn'),
            clearBtn: document.getElementById('clear-btn'),
            resultsArea: document.getElementById('results-area'),
            historySection: document.getElementById('history-section'),
            historyList: document.getElementById('history-list'),
            clearHistoryBtn: document.getElementById('clear-history-btn'),
            dbBody: document.getElementById('database-body'),
            dbTypeFilter: document.getElementById('type-filter'),
            dbSearchInput: document.getElementById('db-search'),
            syncBtn: document.getElementById('sync-btn'),
            settingsBtn: document.getElementById('settings-btn'),
            settingsModal: document.getElementById('settings-modal'),
            settingsClose: document.getElementById('settings-close'),
            settingsCloseBtn: document.getElementById('settings-close-btn'),
            saveGasBtn: document.getElementById('save-gas-btn'),
            gasUrlInput: document.getElementById('gas-url-input'),
            openAlexApiKeyInput: document.getElementById('openalex-api-key-input'),
            localLogsList: document.getElementById('local-logs-list'),
            downloadLogBtn: document.getElementById('download-log-btn'),
            exampleChips: document.querySelectorAll('.example-chip'),
            toastContainer: document.getElementById('toast-container'),
            stats: {
                journals: document.getElementById('stat-journals'),
                publishers: document.getElementById('stat-publishers'),
                hijacked: document.getElementById('stat-hijacked'),
                discontinued: document.getElementById('stat-discontinued'),
                lastUpdate: document.getElementById('stat-last-update')
            }
        };

        this.init();
    }

    async init() {
        this.applyAdminState();
        this.setupEventListeners();
        this.renderHistory();


        this.showToast('Memuat database...', 'info');
        const success = await this.db.init();

        if (success) {
            this.updateStats();
            this.showToast('Database berhasil dimuat', 'success');
        } else {
            this.showToast('Gagal memuat database referensi', 'error');
        }
    }

    applyAdminState() {
        const settingsBtn = document.getElementById('settings-btn');
        const dbTab = document.querySelector('[data-tab="database"]');
        const syncBtn = document.getElementById('sync-btn');
        const detailExportBtn = document.getElementById('modal-export-btn');
        const guideGoogleSheets = document.getElementById('guide-google-sheets');
        const footerAdminLinks = document.getElementById('footer-admin-links');

        if (this.isAdmin) {

            if (settingsBtn) settingsBtn.style.display = '';
            if (dbTab) dbTab.style.display = '';
            if (syncBtn) syncBtn.style.display = '';
            if (detailExportBtn) detailExportBtn.style.display = '';
            if (guideGoogleSheets) guideGoogleSheets.style.display = '';
            if (footerAdminLinks) footerAdminLinks.style.display = '';
        } else {

            if (settingsBtn) settingsBtn.style.display = 'none';
            if (dbTab) dbTab.style.display = 'none';
            if (syncBtn) syncBtn.style.display = 'none';
            if (detailExportBtn) detailExportBtn.style.display = 'none';
            if (guideGoogleSheets) guideGoogleSheets.style.display = 'none';
            if (footerAdminLinks) footerAdminLinks.style.display = 'none';
        }


        this.setupHiddenAdminLogin();
    }

    setupHiddenAdminLogin() {
        const logo = document.querySelector('.logo');
        if (!logo || logo.dataset.adminSetup) return;
        logo.dataset.adminSetup = 'true';

        let clickCount = 0;
        let resetTimer = null;

        logo.addEventListener('click', () => {
            clickCount++;
            if (resetTimer) clearTimeout(resetTimer);
            if (clickCount >= 5) {
                clickCount = 0;
                this.promptAdminLogin();
            } else {
                resetTimer = setTimeout(() => clickCount = 0, 3000);
            }
        });
    }

    promptAdminLogin() {
        const pass = prompt('Ketik password admin untuk membuka fitur pengaturan:');
        if (pass === null) return;


        const hash = btoa(pass.trim());
        const expectedHash = btoa('jurnalcheck2025');

        if (hash === expectedHash) {
            this.isAdmin = true;
            localStorage.setItem('jurnalcheck_admin', 'true');
            this.applyAdminState();
            this.showToast('Mode Admin Aktif. Fitur pengaturan terbuka.', 'success');
        } else {
            this.showToast('Password salah. Akses ditolak.', 'error');
        }
    }

    logoutAdmin() {
        this.isAdmin = false;
        localStorage.removeItem('jurnalcheck_admin');
        this.applyAdminState();
        this.elements.settingsModal?.classList.add('hidden');
        this.showToast('Mode Admin Nonaktif. Fitur tersembunyi lagi.', 'info');
    }

    setupEventListeners() {

        this.elements.tabs.forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });


        this.elements.searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSearch();
        });


        this.elements.searchInput.addEventListener('input', () => {
            this.elements.clearBtn.style.display = this.elements.searchInput.value ? 'block' : 'none';
        });

        this.elements.clearBtn.addEventListener('click', () => {
            this.elements.searchInput.value = '';
            this.elements.clearBtn.style.display = 'none';
            this.elements.searchInput.focus();
        });


        this.elements.clearHistoryBtn.addEventListener('click', () => {
            this.history = [];
            localStorage.setItem('jurnalcheck_history', '[]');
            this.renderHistory();
        });


        this.elements.exampleChips.forEach(chip => {
            chip.addEventListener('click', () => {
                this.elements.searchInput.value = chip.dataset.query;
                this.handleSearch();
            });
        });


        this.elements.settingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.openSettings();
        });


        const adminLogoutBtn = document.getElementById('admin-logout-btn');
        if (adminLogoutBtn) {
            adminLogoutBtn.addEventListener('click', () => {
                this.logoutAdmin();
            });
        }

        this.elements.settingsClose.onclick = () => this.elements.settingsModal.classList.add('hidden');
        this.elements.settingsCloseBtn.onclick = () => this.elements.settingsModal.classList.add('hidden');

        this.elements.saveGasBtn.onclick = () => {
            this.logger.setGasUrl(this.elements.gasUrlInput.value);
            this.showToast('Konfigurasi logging disimpan', 'success');
        };


        this.elements.saveOpenAlexBtn = document.getElementById('save-openalex-btn');
        this.elements.openAlexApiKeyInput = document.getElementById('openalex-api-key-input');
        if (this.elements.saveOpenAlexBtn) {
            this.elements.saveOpenAlexBtn.onclick = () => {
                const apiKey = this.elements.openAlexApiKeyInput?.value?.trim() || '';
                this.db.setOpenAlexApiKey(apiKey);
                this.showToast(apiKey ? 'OpenAlex API Key disimpan' : 'OpenAlex API Key dihapus', 'success');
            };
        }

        this.elements.downloadLogBtn.onclick = () => this.logger.downloadLogs();


        document.addEventListener('click', (e) => {
            if (e.target.id === 'modal-export-btn') {
                if (!this.isAdmin) {
                    this.showToast('Fitur export hanya untuk admin.', 'error');
                    return;
                }
                this.exportToPDF();
            }
        });


        this.elements.syncBtn.addEventListener('click', async () => {
            this.elements.syncBtn.disabled = true;
            this.showToast('Sinkronisasi ulang...', 'info');
            await this.db.init();
            this.updateStats();
            this.elements.syncBtn.disabled = false;
            this.showToast('Database diperbarui', 'success');
        });


        this.elements.dbTypeFilter?.addEventListener('change', () => this.renderDatabase());
        this.elements.dbSearchInput?.addEventListener('input', () => this.renderDatabase());


        document.querySelectorAll('.sheet-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const sheet = tab.dataset.sheet;
                document.querySelectorAll('.sheet-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.sheet-panel').forEach(p => p.classList.remove('active'));
                tab.classList.add('active');
                document.getElementById(`sheet-${sheet}`).classList.add('active');
            });
        });
    }

    openSettings() {
        if (!this.isAdmin) {
            this.promptAdminLogin();
            return;
        }
        this.elements.settingsModal.classList.remove('hidden');
        this.elements.gasUrlInput.value = this.logger.getGasUrl();
        this.renderLocalLogs();
    }

    renderLocalLogs() {
        const logs = this.logger.getLogs();
        if (logs.length === 0) {
            this.elements.localLogsList.innerHTML = '<p class="text-center">Belum ada aktivitas tercatat.</p>';
            return;
        }
        this.elements.localLogsList.innerHTML = logs.map(log => `
            <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 0.5rem; margin-bottom: 0.5rem;">
                <div style="font-weight: bold; color: var(--primary);">${new Date(log.timestamp).toLocaleString()}</div>
                <div>IP: ${log.ip} | Loc: ${log.location}</div>
                <div>Query: <span style="color: #6366f1;">${log.query}</span></div>
                <div>Risk: <span style="font-weight: bold; color: ${log.riskScore > 70 ? 'var(--danger)' : 'var(--success)'}">${log.riskScore}</span> - ${log.result}</div>
            </div>
        `).join('');
    }

    addToHistory(query, risk) {

        this.history = this.history.filter(h => h.query !== query);
        this.history.unshift({ query, riskClass: risk.statusClass, timestamp: Date.now() });

        if (this.history.length > 10) this.history.pop();
        localStorage.setItem('jurnalcheck_history', JSON.stringify(this.history));
        this.renderHistory();
    }

    renderHistory() {
        if (this.history.length === 0) {
            this.elements.historySection.classList.add('hidden');
            return;
        }
        this.elements.historySection.classList.remove('hidden');
        this.elements.historyList.innerHTML = this.history.map(h => `
            <button class="example-chip" style="background: var(--bg-app); border: 1px solid var(--border);" onclick="window.app.reSearch('${h.query}')">
                <span style="width: 8px; height: 8px; border-radius: 50%; background: var(--${h.riskClass === 'safe' ? 'success' : 'danger'}); display: inline-block; margin-right: 5px;"></span>
                ${h.query.length > 25 ? h.query.substring(0, 25) + '...' : h.query}
            </button>
        `).join('');
    }

    reSearch(query) {
        this.elements.searchInput.value = query;
        this.handleSearch();
    }

    switchTab(tabId) {
        this.currentTab = tabId;
        this.elements.tabs.forEach(tab => {
            tab.classList.toggle('active', tab.dataset.tab === tabId);
            tab.setAttribute('aria-selected', tab.dataset.tab === tabId);
        });
        this.elements.panels.forEach(panel => {
            panel.classList.toggle('active', panel.id === `tab-${tabId}`);
        });

        if (tabId === 'database') {
            this.renderDatabase();
        }
    }

    async handleSearch() {
        const query = this.elements.searchInput.value.trim();
        if (!query) return;


        this.elements.searchBtn.querySelector('.btn-text').classList.add('hidden');
        this.elements.searchBtn.querySelector('.btn-loading').classList.remove('hidden');
        this.elements.searchBtn.disabled = true;
        this.elements.resultsArea.classList.add('hidden');

        try {

            const filterType = document.getElementById('search-type-filter')?.value || 'auto';

            const options = {
                exactMatch: false,
                includeHijacked: true,
                filterType: filterType
            };

            const results = await this.db.search(query, options);
            this.renderResults(results, filterType);


            const mainMatch = results.matches[0] || null;
            const risk = this.db.evaluateRisk(mainMatch, results.scimago);


            this.logger.logActivity(query, results.detectedType, risk.summary, risk.score);


            this.addToHistory(query, risk);

        } catch (error) {
            console.error('Search error:', error);
            this.showToast('Terjadi kesalahan saat mencari', 'error');
        } finally {
            this.elements.searchBtn.querySelector('.btn-text').classList.remove('hidden');
            this.elements.searchBtn.querySelector('.btn-loading').classList.add('hidden');
            this.elements.searchBtn.disabled = false;
        }
    }

    exportToPDF() {
        if (!this.isAdmin) {
            this.showToast('Fitur export hanya untuk admin.', 'error');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const content = document.getElementById('results-area').innerText;

        doc.setFontSize(18);
        doc.text("Laporan Pengecekan Jurnal - JurnalCheck", 10, 20);
        doc.setFontSize(10);
        doc.text(`Dicetak pada: ${new Date().toLocaleString()} | Develop by tezzaigha`, 10, 30);
        doc.line(10, 35, 200, 35);

        const splitText = doc.splitTextToSize(content, 180);
        doc.text(splitText, 10, 45);

        doc.save(`Hasil-Cek-Jurnal-${Date.now()}.pdf`);
        this.showToast('PDF Berhasil Diunduh', 'success');
    }

    renderResults(results, filterType = 'auto') {
        this.elements.resultsArea.innerHTML = '';
        this.elements.resultsArea.classList.remove('hidden');

        const localMatches = results.matches || [];
        const scimago = results.scimago;


        const filterLabels = {
            auto: 'Auto-Deteksi',
            journal: 'Nama Jurnal',
            publisher: 'Nama Publisher',
            issn: 'ISSN / DOI',
            url: 'Link Jurnal'
        };

        const filterBanner = document.createElement('div');
        filterBanner.style.cssText = 'padding: 0.75rem 1rem; background: var(--primary-light); border-radius: 0.5rem; margin-bottom: 1rem; font-size: 0.875rem; color: var(--primary); display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;';
        
        let bannerContent = `<strong>Filter:</strong> ${filterLabels[filterType]} — ${localMatches.length} hasil ditemukan`;
        

        if (filterType !== 'auto' && results.detectedType !== filterType) {
            const typeHints = {
                issn: 'Format input tidak sesuai ISSN/DOI',
                doi: 'Format input tidak sesuai ISSN/DOI',
                url: 'Format input tidak sesuai URL',
                journal: 'Pencarian nama jurnal',
                publisher: 'Pencarian nama penerbit'
            };
            bannerContent += ` <span style="display: inline-block; margin-left: 0.5rem; padding: 0.25rem 0.5rem; background: var(--warning); color: white; border-radius: 0.25rem; font-size: 0.75rem;">⚠️ ${typeHints[filterType] || 'Input tidak cocok dengan filter terpilih'}</span>`;
        }
        
        filterBanner.innerHTML = bannerContent;
        this.elements.resultsArea.appendChild(filterBanner);

        if (localMatches.length === 0 && (!scimago || !scimago.found)) {
            this.renderEmptyResult(results.query);
            return;
        }


        localMatches.forEach(match => {
            const risk = this.db.evaluateRisk(match, scimago);
            this.renderResultCard(match._title, risk, match, scimago);
        });


        if (localMatches.length === 0 && scimago && scimago.found) {
            const risk = this.db.evaluateRisk(null, scimago);
            this.renderResultCard(scimago.title, risk, null, scimago);
        }


        if (scimago && scimago.found && localMatches.length === 0) {
            this.renderScimagoCard(scimago);
        }


        this.elements.resultsArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    renderResultCard(title, risk, match, scimago) {
        const card = document.createElement('div');
        card.className = 'result-card mb-6';
        

        const isDiscontinued = match && match._matchType === 'discontinued';
        const bannerClass = isDiscontinued ? 'banner-warning' : `banner-${risk.statusClass}`;
        const iconClass = isDiscontinued ? 'icon-warning' : `icon-${risk.statusClass}`;
        
        card.innerHTML = `
            <div class="result-status-banner ${bannerClass}">
                <div class="status-icon ${iconClass}">${this.getStatusIcon(isDiscontinued ? 'warning' : risk.statusClass)}</div>
                <div class="status-title">
                    <span class="status-label" style="color: var(--${isDiscontinued ? 'warning' : (risk.statusClass === 'safe' ? 'success' : (risk.statusClass === 'warning' ? 'warning' : 'danger'))})">${match ? match._subtitle : 'JURNAL TERIDENTIFIKASI'}</span>
                    <h2>${title}</h2>
                </div>
                <div class="score-display">
                    <div class="score-value" style="color: var(--${isDiscontinued ? 'warning' : (risk.statusClass === 'safe' ? 'success' : (risk.statusClass === 'warning' ? 'warning' : 'danger'))})">${risk.score}</div>
                    <div class="score-label">RISK SCORE</div>
                </div>
            </div>
            <div class="result-content">
                <div class="journal-info-card">
                    <div class="info-row"><span class="info-label">Kesimpulan:</span><span class="info-value"><strong>${risk.summary}</strong></span></div>
                    ${match && match.url ? `<div class="info-row"><span class="info-label">Website:</span><span class="info-value"><a href="${match.url}" target="_blank">${match.url}</a></span></div>` : ''}
                    ${match && match.issn ? `<div class="info-row"><span class="info-label">ISSN:</span><span class="info-value">${match.issn}</span></div>` : ''}
                    ${match && match.eissn ? `<div class="info-row"><span class="info-label">E-ISSN:</span><span class="info-value">${match.eissn}</span></div>` : ''}
                    ${scimago && scimago.issn ? `<div class="info-row"><span class="info-label">ISSN:</span><span class="info-value">${scimago.issn}</span></div>` : ''}
                    ${match && match.publisher ? `<div class="info-row"><span class="info-label">Publisher:</span><span class="info-value">${match.publisher}</span></div>` : ''}
                    ${scimago && scimago.publisher ? `<div class="info-row"><span class="info-label">Publisher:</span><span class="info-value">${scimago.publisher}</span></div>` : ''}
                    ${match && match.year ? `<div class="info-row"><span class="info-label">Tahun Berhenti:</span><span class="info-value">${match.year}</span></div>` : ''}
                    ${match && match.indexation_change ? `<div class="info-row"><span class="info-label">Jenis Perubahan:</span><span class="info-value">${match.indexation_change}</span></div>` : ''}
                    ${match && match._reason ? `<div class="info-row"><span class="info-label">Indikator:</span><span class="info-value">${match._reason}</span></div>` : ''}
                </div>
                <div class="recommendation-card">
                    <div class="rec-title">Rekomendasi</div>
                    <p class="rec-text"><strong>${risk.recommendation}</strong></p>
                    <ul class="rec-list">${risk.suggestions.map(s => `<li>${s}</li>`).join('')}</ul>
                    ${this.isAdmin ? '<button class="btn btn-primary mt-4" style="width: 100%;" onclick="window.app.exportToPDF()">Unduh Laporan PDF</button>' : ''}
                </div>
                ${this.renderSpecificDetails(match)}
            </div>
            ${scimago && scimago.found ? this.renderScimagoDetail(scimago) : ''}
        `;
        this.elements.resultsArea.appendChild(card);
    }

    renderScimagoDetail(scimago) {
        if (!scimago.found) return '';

        const indexing = [];
        if (scimago.inScopus) indexing.push('Scopus');
        if (scimago.inDoaj) indexing.push('DOAJ');
        if (scimago.inWos) indexing.push('Web of Science');

        const indexingBadges = indexing.length
            ? indexing.map(i => `<span class="badge badge-success" style="font-size: 0.75rem;">${i}</span>`).join(' ')
            : '<span class="badge badge-warning" style="font-size: 0.75rem;">Belum Diketahui</span>';

        return `
            <div class="detail-section" style="margin-top: 1rem; padding: 1rem; background: var(--bg-app); border-radius: 0.5rem; border: 1px solid var(--border);">
                <h3 style="font-size: 1rem; margin-bottom: 0.75rem; color: var(--primary);">📊 Metadata Scimago/OpenAlex</h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem;">
                    <div style="text-align: center; padding: 0.5rem;">
                        <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">H-Index</div>
                        <div style="font-size: 1.5rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${scimago.hIndex || '-'}</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem;">
                        <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">I10 Index</div>
                        <div style="font-size: 1.5rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${(scimago.i10Index || 0).toLocaleString()}</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem;">
                        <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Sitasi</div>
                        <div style="font-size: 1.5rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${(scimago.citedByCount || 0).toLocaleString()}</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem;">
                        <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Terindeks</div>
                        <div style="margin-top: 0.25rem; display: flex; gap: 0.25rem; justify-content: center; flex-wrap: wrap;">${indexingBadges}</div>
                    </div>
                </div>
                ${scimago.issn ? `<div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid var(--border); font-size: 0.875rem; color: var(--text-muted);">
                    <strong style="color: var(--text-main);">ISSN:</strong> ${scimago.issn}
                    ${scimago.publisher ? ` &nbsp;|&nbsp; <strong style="color: var(--text-main);">Publisher:</strong> ${scimago.publisher}` : ''}
                </div>` : ''}
            </div>
        `;
    }

    renderScimagoCard(scimago) {
        if (!scimago.found) return;

        const indexing = [];
        if (scimago.inScopus) indexing.push('Scopus');
        if (scimago.inDoaj) indexing.push('DOAJ');
        if (scimago.inWos) indexing.push('Web of Science');

        const indexingBadges = indexing.length
            ? indexing.map(i => `<span class="badge badge-success" style="font-size: 0.75rem;">${i}</span>`).join(' ')
            : '<span class="badge badge-warning" style="font-size: 0.75rem;">Belum Diketahui</span>';

        const card = document.createElement('div');
        card.className = 'result-card mb-6';
        card.innerHTML = `
            <div class="result-status-banner banner-safe">
                <div class="status-icon icon-safe"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg></div>
                <div class="status-title"><span class="status-label" style="color: var(--success)">JURNAL TERIDENTIFIKASI</span><h2>${scimago.title}</h2></div>
            </div>
            <div class="result-content" style="grid-template-columns: 1fr;">
                <div class="detail-section" style="padding: 1rem; background: var(--bg-app); border-radius: 0.5rem;">
                    <h3 style="font-size: 1rem; margin-bottom: 0.75rem; color: var(--primary);">📊 Detail Metadata</h3>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem;">
                        <div style="text-align: center; padding: 0.75rem; background: white; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">H-Index</div>
                            <div style="font-size: 2rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${scimago.hIndex || '-'}</div>
                        </div>
                        <div style="text-align: center; padding: 0.75rem; background: white; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">I10 Index</div>
                            <div style="font-size: 2rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${(scimago.i10Index || 0).toLocaleString()}</div>
                        </div>
                        <div style="text-align: center; padding: 0.75rem; background: white; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Total Sitasi</div>
                            <div style="font-size: 2rem; font-weight: 700; color: var(--primary); margin-top: 0.25rem;">${(scimago.citedByCount || 0).toLocaleString()}</div>
                        </div>
                        <div style="text-align: center; padding: 0.75rem; background: white; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Terindeks</div>
                            <div style="margin-top: 0.5rem; display: flex; gap: 0.25rem; justify-content: center; flex-wrap: wrap;">${indexingBadges}</div>
                        </div>
                    </div>
                    ${scimago.issn ? `<div style="margin-top: 1rem; padding: 0.75rem; background: white; border-radius: 0.5rem; border: 1px solid var(--border); font-size: 0.875rem;">
                        <strong style="color: var(--text-main);">ISSN:</strong> <span style="font-family: monospace;">${scimago.issn}</span>
                        ${scimago.publisher ? ` &nbsp;|&nbsp; <strong style="color: var(--text-main);">Publisher:</strong> ${scimago.publisher}` : ''}
                    </div>` : ''}
                </div>
            </div>
        `;
        this.elements.resultsArea.appendChild(card);
    }

    renderSpecificDetails(match) {
        if (match && match._matchType === 'hijacked') {
            return `
                <div class="detail-section">
                    <h3 class="mb-4">Perbandingan Jurnal Hijacked vs Asli</h3>
                    <div class="detail-grid">
                        <div class="indicator-card border-danger">
                            <h4 class="text-danger mb-2">Versi Bajakan (Link ini)</h4>
                            <p><strong>Nama:</strong> ${match.hijacked}</p>
                            <p><strong>URL:</strong> <span class="text-danger">${match.hijackedurl}</span></p>
                        </div>
                        <div class="indicator-card border-success">
                            <h4 class="text-success mb-2">Versi Autentik (Asli)</h4>
                            <p><strong>Nama:</strong> ${match.authentic}</p>
                            <p><strong>URL:</strong> <a href="${match.authenticurl}" target="_blank" class="text-success">${match.authenticurl}</a></p>
                        </div>
                    </div>
                    <p class="mt-4 text-muted small">*Jangan terkecoh dengan tampilan website yang mirip. Selalu periksa domain resminya.</p>
                </div>
            `;
        }
        
        if (match && match._matchType === 'discontinued') {
            const finalCoverage = [
                match.volume ? `Vol. ${match.volume}` : '',
                match.issue ? `No. ${match.issue}` : '',
                match.page_range ? `p. ${match.page_range}` : ''
            ].filter(Boolean).join(', ') || '-';
            
            return `
                <div class="detail-section">
                    <h3 class="mb-4">Detail Jurnal Discontinued (Scopus)</h3>
                    <div class="detail-grid">
                        <div class="indicator-card border-warning">
                            <h4 class="text-warning mb-2">Status: ${match.indexation_change || 'Discontinuation'}</h4>
                            <p><strong>Tahun Berhenti:</strong> ${match.year || 'Tidak diketahui'}</p>
                            <p><strong>Final Coverage (Volume/Issue terakhir terindeks):</strong> ${finalCoverage}</p>
                            <p><strong>ISSN:</strong> ${match.issn || '-'}</p>
                            <p><strong>E-ISSN:</strong> ${match.eissn || '-'}</p>
                            <p><strong>Publisher:</strong> ${match.publisher || '-'}</p>
                        </div>
                    </div>
                    <div class="mt-4 p-4" style="background: #fffbeb; border-radius: 0.5rem; border: 1px solid #fde68a;">
                        <h4 style="color: #92400e; margin-bottom: 0.5rem;">⚠️ Penting untuk Diketahui</h4>
                        <ul style="padding-left: 1.25rem; color: #78350f; font-size: 0.875rem; line-height: 1.8;">
                            <li><strong>Artikel yang sudah terbit SEBELUM tanggal discontinued</strong> tetap valid dan terindeks di Scopus</li>
                            <li><strong>Jurnal ini TIDAK LAGI menerima submission baru</strong> untuk indeksasi Scopus</li>
                            <li>Jika Anda submit sekarang, artikel Anda <strong>TIDAK AKAN TERINDEKS di Scopus</strong></li>
                            <li>Cek status terbaru di <a href="https://www.scopus.com/sourceid" target="_blank" style="color: #2563eb;">Scopus Source List</a> atau <a href="https://cekjurnal.id/discontinued-scopus" target="_blank" style="color: #2563eb;">cekjurnal.id/discontinued-scopus</a></li>
                            <li>Cari jurnal alternatif yang masih aktif terindeks di Scopus/DOAJ/Web of Science</li>
                        </ul>
                    </div>
                </div>
            `;
        }
        
        return '';
    }

    renderEmptyResult(query) {
        const card = document.createElement('div');
        card.className = 'result-card p-12 text-center';
        card.innerHTML = `
            <div class="status-icon icon-safe mx-auto mb-6" style="width: 5rem; height: 5rem;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 100%; height: 100%;">
                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/>
                    <path d="M22 4L12 14.01l-3-3"/>
                </svg>
            </div>
            <h2 class="text-2xl font-bold mb-2">Tidak Ditemukan Risiko Langsung</h2>
            <p class="text-muted mb-8">Pencarian untuk "<strong>${query}</strong>" tidak ditemukan dalam database jurnal predator, publisher bermasalah, atau jurnal hijacked kami.</p>
            
            <div class="max-w-2xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                <div class="recommendation-card">
                    <h4 class="font-bold mb-2">Kesimpulan</h4>
                    <p class="text-sm">Jurnal ini <strong>Relatif Aman</strong> berdasarkan database referensi kami saat ini.</p>
                </div>
                <div class="recommendation-card">
                    <h4 class="font-bold mb-2">Saran Keamanan</h4>
                    <ul class="text-sm list-disc pl-4">
                        <li>Cek apakah terindeks di Scopus/DOAJ</li>
                        <li>Verifikasi biaya APC di awal</li>
                        <li>Cek Editorial Board di LinkedIn</li>
                    </ul>
                </div>
            </div>
        `;
        this.elements.resultsArea.appendChild(card);
    }

    getStatusIcon(status) {
        if (status === 'safe') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>';
        if (status === 'warning') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>';
        if (status === 'critical') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v2M12 17h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>';
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>';
    }

    updateStats() {
        this.elements.stats.journals.textContent = this.db.data.journals.length.toLocaleString();
        this.elements.stats.publishers.textContent = this.db.data.publishers.length.toLocaleString();
        this.elements.stats.hijacked.textContent = this.db.data.hijacked.length.toLocaleString();
        this.elements.stats.lastUpdate.textContent = this.db.lastUpdate ? this.db.lastUpdate.toLocaleDateString() : '-';
        

        if (this.elements.stats.discontinued && this.db.data.discontinued) {
            this.elements.stats.discontinued.textContent = this.db.data.discontinued.length.toLocaleString();
        }
        

        console.log('Database Stats:', {
            journals: this.db.data.journals.length,
            publishers: this.db.data.publishers.length,
            hijacked: this.db.data.hijacked.length,
            discontinued: this.db.data.discontinued.length
        });
    }

    renderDatabase() {
        const body = this.elements.dbBody;
        body.innerHTML = '';
        

        const typeFilter = this.elements.dbTypeFilter?.value || 'all';
        const searchQuery = (this.elements.dbSearchInput?.value || '').toLowerCase().trim();
        const pageSize = 50;
        const currentPage = this.dbCurrentPage || 1;
        

        let allData = [
            ...this.db.data.journals.map(j => ({ ...j, type: 'Predatory Journal', color: 'danger', status: 'Predator' })),
            ...this.db.data.publishers.map(p => ({ ...p, type: 'Predatory Publisher', color: 'warning', status: 'Predator' })),
            ...this.db.data.hijacked.map(h => ({ ...h, name: h.hijacked || h.authentic, url: h.hijackedurl, type: 'Hijacked Journal', color: 'critical', status: 'Hijacked' })),
            ...this.db.data.discontinued.map(d => ({ ...d, type: 'Discontinued', color: 'info', status: 'Discontinued', url: '' }))
        ];
        

        if (typeFilter === 'predatory') {
            allData = allData.filter(item => item.type.includes('Predatory'));
        } else if (typeFilter === 'hijacked') {
            allData = allData.filter(item => item.type.includes('Hijacked'));
        } else if (typeFilter === 'discontinued') {
            allData = allData.filter(item => item.type === 'Discontinued');
        }
        

        if (searchQuery) {
            allData = allData.filter(item => {
                const searchFields = [item.name, item.title, item.url, item.issn, item.publisher, item.hijacked, item.authentic];
                return searchFields.some(f => f && f.toLowerCase().includes(searchQuery));
            });
        }
        

        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        const pageData = allData.slice(start, end);
        

        pageData.forEach((item, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${start + index + 1}</td>
                <td><span class="badge badge-${item.color}">${item.type}</span></td>
                <td><strong>${item.name || item.title || 'N/A'}</strong></td>
                <td><a href="${item.url || '#'}" target="_blank" style="color: var(--primary); text-decoration: underline;">${item.url ? item.url.substring(0, 30) + (item.url.length > 30 ? '...' : '') : '-'}</a></td>
                <td>${item.issn || '-'}</td>
                <td>${item.publisher || '-'}</td>
                <td><span class="badge badge-${item.color}">${item.status || 'Flagged'}</span></td>
                <td><button class="btn btn-secondary py-1 px-2 text-xs" onclick="window.app.openDetailModal('${item.name?.replace(/'/g, "\\'")}')">Detail</button></td>
            `;
            body.appendChild(tr);
        });
        

        document.getElementById('db-total-count')?.textContent?.toString() !== 'undefined' && (document.getElementById('db-total-count').textContent = allData.length);
        

        this.renderDatabasePagination(allData.length, currentPage, pageSize);
    }

    renderDatabasePagination(totalItems, currentPage, pageSize) {
        const totalPages = Math.ceil(totalItems / pageSize);
        const pagination = document.getElementById('pagination');
        if (!pagination) return;
        
        if (totalPages <= 1) {
            pagination.innerHTML = `<p style="text-align: center; color: var(--text-muted);">Menampilkan semua ${totalItems} item</p>`;
            return;
        }
        
        let html = '<div style="display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap;">';
        html += `<button class="btn btn-secondary py-2 px-4 text-xs" ${currentPage === 1 ? 'disabled' : ''} onclick="window.app.goToDbPage(1)">«</button>`;
        html += `<button class="btn btn-secondary py-2 px-4 text-xs" ${currentPage === 1 ? 'disabled' : ''} onclick="window.app.goToDbPage(${currentPage - 1})">← Sebelumnya</button>`;
        

        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, startPage + 4);
        html += `<span class="btn py-2 px-4 text-xs" style="background: var(--primary); color: white;">${currentPage} / ${totalPages}</span>`;
        
        html += `<button class="btn btn-secondary py-2 px-4 text-xs" ${currentPage === totalPages ? 'disabled' : ''} onclick="window.app.goToDbPage(${currentPage + 1})">Berikutnya →</button>`;
        html += `<button class="btn btn-secondary py-2 px-4 text-xs" ${currentPage === totalPages ? 'disabled' : ''} onclick="window.app.goToDbPage(${totalPages})">»</button>`;
        html += '</div>';
        
        pagination.innerHTML = html;
    }

    goToDbPage(page) {
        this.dbCurrentPage = page;
        this.renderDatabase();
        document.getElementById('database-body')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    openDetailModal(journalName) {

        this.elements.searchInput.value = journalName;
        this.switchTab('search');
        this.handleSearch();
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<div class="toast-content">${message}</div>`;
        this.elements.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 500);
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new JurnalCheckApp();
});
