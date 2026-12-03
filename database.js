
export class JournalDatabase {
    constructor() {
        this.data = {
            journals: [],
            publishers: [],
            hijacked: [],
            discontinued: []
        };
        this.lastUpdate = null;
        this.isLoaded = false;
        



        try {
            this.OPENALEX_API_KEY = typeof localStorage !== 'undefined' ? localStorage.getItem('openalex_api_key') : '';
        } catch {
            this.OPENALEX_API_KEY = '';
        }
        

        this.REF_URLS = {
            journals: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/journals.csv',
            publishers: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/publishers.csv',
            hijacked: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/hijacked.csv',

            cekjurnal: 'cekjurnal-predator.json',

            beallslist_hijacked: 'beallslist-hijacked.json',

            scopus_discontinued: 'scopus-discontinued.json'
        };


        this.STOPWORDS = new Set([

            'the', 'and', 'of', 'in', 'for', 'on', 'with', 'by', 'to', 'a', 'an',
            'or', 'but', 'nor', 'so', 'yet', 'as', 'at', 'from', 'into', 'during',
            'including', 'until', 'against', 'among', 'between', 'through', 'across',
            'along', 'around', 'behind', 'beyond', 'despite', 'except', 'inside',
            'near', 'outside', 'past', 'regarding', 'since', 'toward', 'under',
            'underneath', 'unlike', 'upon', 'versus', 'via', 'within', 'without',

            'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
            'my', 'your', 'his', 'its', 'our', 'their', 'self', 'myself',
            'yourself', 'himself', 'herself', 'itself', 'ourselves', 'yourselves',
            'themselves', 'this', 'that', 'these', 'those', 'who', 'whom', 'whose',
            'which', 'what', 'where', 'when', 'how', 'why',

            'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am',
            'has', 'have', 'had', 'having', 'do', 'does', 'did', 'doing', 'done',
            'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can',
            'ought', 'need', 'dare', 'used',

            'journal', 'journals', 'jurnal', 'dergi', 'dergisi', 'derg',
            'review', 'reviews', 'bulletin', 'proceedings', 'transactions', 'archive',
            'archives', 'annals', 'magazine', 'mag', 'news', 'report', 'reports',
            'letter', 'letters', 'notes', 'note', 'study', 'studies',

            'open', 'access', 'oa', 'free', 'gratis',

            'doi', 'issn', 'isbn', 'url', 'http', 'https', 'www', 'com', 'org', 'net', 'edu', 'gov',
            'pdf', 'xml', 'html',

            'vol', 'volume', 'issue', 'number', 'no', 'edition', 'series', 'part',
            'supplement', 'suppl', 'abstract', 'abstracts', 'index', 'indices',

            'int', 'jnl', 'j', 'e', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x',

            'international', 'national', 'global', 'world', 'regional', 'local',
            'inter', 'intra', 'multi', 'poly', 'bi', 'tri', 'quadr', 'penta', 'hexa',
            'micro', 'macro', 'nano', 'hyper', 'super', 'ultra', 'meta', 'para',
            'per', 'post', 'pre', 'pro', 're', 'de', 'la', 'le', 'el', 'los', 'las',
            'von', 'van', 'der', 'den', 'het', 'zu', 'auf', 'im', 'bei',

            'current', 'contemporary', 'modern', 'new', 'advance', 'advances',
            'progress', 'research', 'applied', 'theoretical', 'experimental',
            'clinical', 'diagnostic', 'therapeutic', 'therapy', 'treatment',
            'prevention', 'preventive', 'prognosis', 'epidemiology',
        ]);


        this.ABBREVIATIONS = {
            'int': 'international',
            'j': 'journal',
            'jnl': 'journal',
            'jurnal': 'journal',
            'dergisi': 'dergisi',
            'dergi': 'dergisi',
            'rev': 'review',
            'revs': 'reviews',
            'lett': 'letters',
            'letter': 'letter',
            'bull': 'bulletin',
            'bulls': 'bulletins',
            'bullet': 'bulletin',
            'proc': 'proceedings',
            'proceed': 'proceedings',
            'proceeding': 'proceedings',
            'trans': 'transactions',
            'transaction': 'transactions',
            'arch': 'archive',
            'archiv': 'archive',
            'archives': 'archive',
            'archief': 'archive',
            'ann': 'annals',
            'annal': 'annals',
            'annals': 'annals',
            'mag': 'magazine',
            'magz': 'magazine',
            'res': 'research',
            'research': 'research',
            'studies': 'study',
            'study': 'study',
            'sci': 'science',
            'scien': 'science',
            'science': 'science',
            'eng': 'engineering',
            'engineering': 'engineering',
            'technol': 'technology',
            'techn': 'technology',
            'tech': 'technology',
            'med': 'medicine',
            'medical': 'medicine',
            'klin': 'clinical',
            'klinisch': 'clinical',
            'klinika': 'clinical',
            'kliniki': 'clinical',
            'biol': 'biology',
            'bio': 'biology',
            'botan': 'botany',
            'chem': 'chemistry',
            'chemi': 'chemistry',
            'chemie': 'chemistry',
            'phys': 'physics',
            'fizik': 'physics',
            'fizika': 'physics',
            'mat': 'mathematics',
            'matematika': 'mathematics',
            'matematik': 'mathematics',
            'comput': 'computer',
            'inform': 'information',
            'informatika': 'information',
            'appl': 'applied',
            'theor': 'theoretical',
            'exp': 'experimental',
            'prog': 'progress',
            'adv': 'advances',
            'advances': 'advances',
            'curr': 'current',
            'contemp': 'contemporary',
            'contemp': 'contemporary',
            'natl': 'national',
            'nasion': 'national',
            'nasional': 'national',
            'amer': 'american',
            'amerika': 'american',
            'eur': 'european',
            'europe': 'european',
            'afr': 'african',
            'afrika': 'african',
            'lat': 'latin',
            'latam': 'latin',
            'vol': 'volume',
            'edisi': 'edition'
        };
    }

    buildOpenAlexUrl(endpoint, params = {}) {
        const url = new URL(`https://api.openalex.org/${endpoint}`);
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                url.searchParams.set(key, value);
            }
        });
        if (this.OPENALEX_API_KEY) {
            url.searchParams.set('api_key', this.OPENALEX_API_KEY);
        }
        return url.toString();
    }

    setOpenAlexApiKey(apiKey) {
        this.OPENALEX_API_KEY = apiKey || '';
        try {
            if (typeof localStorage !== 'undefined') {
                if (this.OPENALEX_API_KEY) {
                    localStorage.setItem('openalex_api_key', this.OPENALEX_API_KEY);
                } else {
                    localStorage.removeItem('openalex_api_key');
                }
            }
        } catch {

        }
    }

    getOpenAlexApiKey() {
        return this.OPENALEX_API_KEY;
    }

    normalizeText(text) {
        if (!text) return '';
        
        let normalized = text.toLowerCase()
            .replace(/[^\w\s-]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        

        const tokens = normalized.split(' ');
        

        const processedTokens = tokens
            .map(token => this.ABBREVIATIONS[token] || token)
            .filter(token => token.length > 1 && !this.STOPWORDS.has(token))
            .sort();
        
        return processedTokens.join(' ');
    }

    levenshteinDistance(str1, str2) {
        if (str1.length === 0) return str2.length;
        if (str2.length === 0) return str1.length;
        
        const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
        
        for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
        for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
        
        for (let j = 1; j <= str2.length; j++) {
            for (let i = 1; i <= str1.length; i++) {
                const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
                matrix[j][i] = Math.min(
                    matrix[j][i - 1] + 1,
                    matrix[j - 1][i] + 1,
                    matrix[j - 1][i - 1] + cost
                );
            }
        }
        
        return matrix[str2.length][str1.length];
    }

    similarityRatio(str1, str2) {
        const maxLen = Math.max(str1.length, str2.length);
        if (maxLen === 0) return 1;
        const distance = this.levenshteinDistance(str1, str2);
        return 1 - distance / maxLen;
    }

    isSimilar(text1, text2, threshold = 0.75) {
        if (!text1 || !text2) return false;
        
        const tokens1 = text1.split(' ');
        const tokens2 = text2.split(' ');
        

        const set1 = new Set(tokens1);
        const set2 = new Set(tokens2);
        const intersection = [...set1].filter(x => set2.has(x));
        const union = new Set([...set1, ...set2]);
        const jaccard = intersection.length / union.size;
        
        if (jaccard >= threshold) return true;
        

        const ratio = this.similarityRatio(text1, text2);
        return ratio >= threshold;
    }

    isMatch(query, fields, exact, detectedType) {
        const validFields = fields.filter(f => f && f.length > 0);
        if (validFields.length === 0) return false;


        if (detectedType === 'issn') {
            const cleanQuery = query.replace(/-/g, '');
            return validFields.some(f => {
                const cleanF = f.replace(/-/g, '');

                if (!cleanF || cleanF.length < 6 || !cleanF.match(/\d{4}/)) return false;
                return cleanF === cleanQuery;
            });
        }


        if (detectedType === 'url') {
            let queryDomain = '';
            try {
                const url = new URL(query.startsWith('http') ? query : `https://${query}`);
                queryDomain = url.hostname.replace(/^www\./, '').toLowerCase();
            } catch {
                queryDomain = query.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
            }
            if (!queryDomain) return false;

            return validFields.some(f => {
                let fieldDomain = '';
                try {
                    const url = new URL(f.startsWith('http') ? f : `https://${f}`);
                    fieldDomain = url.hostname.replace(/^www\./, '').toLowerCase();
                } catch {
                    fieldDomain = f.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
                }
                if (!fieldDomain) return false;

                return fieldDomain === queryDomain || queryDomain.endsWith('.' + fieldDomain) || fieldDomain.endsWith('.' + queryDomain);
            });
        }


        if (detectedType === 'doi') {
            let cleanDoi = query;
            if (cleanDoi.includes('doi.org/')) {
                cleanDoi = cleanDoi.split('doi.org/')[1];
            }
            const cleanDoiLower = cleanDoi.toLowerCase();
            return validFields.some(f => {
                const fClean = f.toLowerCase();
                return fClean.includes(cleanDoiLower) || cleanDoiLower.includes(fClean);
            });
        }


        const normalizedQuery = this.normalizeText(query);

        if (!normalizedQuery) {
            return validFields.some(f => f.toLowerCase() === query.toLowerCase());
        }

        if (exact) {
            return validFields.some(f => this.normalizeText(f) === normalizedQuery);
        }

        for (const field of validFields) {
            const normalizedField = this.normalizeText(field);
            

            if (field.length < 3) continue;
            if (!normalizedField) continue;
            

            if (query.length >= 3 && (field.toLowerCase().includes(query.toLowerCase()) || query.toLowerCase().includes(field.toLowerCase()))) {
                return true;
            }


            if (normalizedField === normalizedQuery) {
                return true;
            }


            if (normalizedField && normalizedField.length >= 3 && this.isSimilar(normalizedQuery, normalizedField, 0.85)) {
                return true;
            }


            const queryTokens = normalizedQuery.split(' ');
            const fieldTokens = normalizedField ? normalizedField.split(' ') : [];
            if (fieldTokens.length >= 2) {
                const matchedTokens = queryTokens.filter(t => fieldTokens.includes(t));
                if (queryTokens.length > 0 && matchedTokens.length / queryTokens.length >= 0.85) {
                    return true;
                }
            }
        }

        return false;
    }

    evaluateRisk(localMatch, scimagoData) {
        let score = localMatch ? localMatch._score : 0;
        let hasPredatoryIndicator = !!localMatch;
        let matchType = localMatch ? localMatch._matchType : null;

        if (scimagoData && scimagoData.found) {


            if (hasPredatoryIndicator) {
                score = 100;
            } else {

                let qualityScore = 0;
                

                if (scimagoData.inScopus) qualityScore += 40;
                if (scimagoData.inDoaj) qualityScore += 30;
                if (scimagoData.inWos) qualityScore += 25;
                

                if (scimagoData.citedByCount > 10000) qualityScore += 20;
                else if (scimagoData.citedByCount > 1000) qualityScore += 10;
                else if (scimagoData.citedByCount > 100) qualityScore += 5;
                
                if (scimagoData.worksCount > 1000) qualityScore += 10;
                else if (scimagoData.worksCount > 100) qualityScore += 5;
                

                if (scimagoData.hIndex > 50) qualityScore += 15;
                else if (scimagoData.hIndex > 20) qualityScore += 10;
                else if (scimagoData.hIndex > 10) qualityScore += 5;
                
                if (scimagoData.i10Index > 500) qualityScore += 10;
                else if (scimagoData.i10Index > 100) qualityScore += 5;
                

                const reputablePublishers = ['elsevier', 'springer', 'wiley', 'nature', 'sage', 'taylor', 'oxford', 'cambridge', 'ieee', 'acm', 'acs', 'rsc', 'aps', 'aip', 'wiley-vch', 'de gruyter', 'emergald', 'frontiers', 'mdpi', 'plos', 'bmc', 'hindawi', 'dove', 'karger', 'karger medical'];
                const publisherLower = (scimagoData.publisher || '').toLowerCase();
                const isReputable = reputablePublishers.some(p => publisherLower.includes(p));
                if (isReputable) qualityScore += 15;
                

                score = Math.max(0, 100 - qualityScore);
            }
        }


        let statusClass = 'safe';
        let summary = '';
        let recommendation = '';
        let suggestions = [];

        if (matchType === 'discontinued') {

            statusClass = 'warning';
            summary = 'DISCONTINUED - JURNAL DIHENTIKAN DARI SCOPUS';
            recommendation = 'TIDAK DISARANKAN UNTUK SUBMISSION BARU';
            suggestions = [
                'Jurnal ini telah dihentikan pengindeksannya di Scopus (Discontinuation/Change Policy)',
                'Artikel yang sudah terbit SEBELUM tanggal discontinued tetap valid dan terindeks di Scopus',
                'Jurnal ini TIDAK LAGI menerima submission baru untuk indeksasi Scopus',
                'Cari jurnal alternatif yang masih aktif terindeks di Scopus/DOAJ/Web of Science',
                'Verifikasi status terbaru di www.scopus.com/sourceid atau cekjurnal.id/discontinued-scopus'
            ];
        } else if (matchType === 'hijacked') {
            statusClass = 'critical';
            summary = 'TERKONFIRMASI HIJACKED / CLONED JOURNAL';
            recommendation = 'JANGAN SUBMIT - INI JURNAL BAJAKAN';
            suggestions = [
                'Jurnal ini adalah versi bajakan (cloned) dari jurnal asli yang sah',
                'Website, ISSN, dan nama dicuri dari jurnal legitimate',
                'Semua artikel di versi bajakan INI TIDAK TERINDEKS di Scopus/DOAJ',
                'Kunjungi URL jurnal asli (authentic) yang ditampilkan di detail hasil'
            ];
        } else if (hasPredatoryIndicator) {
            if (score >= 90) {
                statusClass = 'critical';
                summary = 'TERKONFIRMASI PREDATOR / HIJACKED';
                recommendation = 'JANGAN SUBMIT JURNAL INI';
                suggestions = [
                    'Jurnal ini terdaftar dalam database predator/hijacked',
                    'Website palsu atau publisher bermasalah dikonfirmasi',
                    'Risiko sangat tinggi: APC tidak wajar, peer review palsu, indeks palsu',
                    'Cari jurnal alternatif yang terindeks Scopus/DOAJ/Web of Science'
                ];
            } else if (score >= 70) {
                statusClass = 'danger';
                summary = 'RISIKO TINGGI - KEMUNGKINAN PREDATOR';
                recommendation = 'SANGAT DIHINDARI';
                suggestions = [
                    'Indikator kuat jurnal predator atau publisher bermasalah',
                    'Perlu verifikasi manual ketat sebelum mempertimbangkan',
                    'Cek ISSN di portal ISSN resmi, cek indeks di Scopus/DOAJ'
                ];
            } else if (score >= 40) {
                statusClass = 'warning';
                summary = 'RISIKO SEDANG - PERLU HATI-HATI';
                recommendation = 'PERLU VERIFIKASI MANUAL';
                suggestions = [
                    'Beberapa red flag terdeteksi',
                    'Verifikasi website publisher, editorial board, indeks',
                    'Bandingkan dengan jurnal serupa yang bereputasi'
                ];
            } else {
                statusClass = 'warning';
                summary = 'RISIKO RENDAH - TETAP VERIFIKASI';
                recommendation = 'HATI-HATI';
                suggestions = [
                    'Minimal indikator, tapi tetap lakukan due diligence',
                    'Cek indeks di database bereputasi (Scopus/DOAJ/WoS)'
                ];
            }
        } else if (scimagoData && scimagoData.found) {
            if (score <= 20) {
                statusClass = 'safe';
                summary = 'AMAN - JURNAL TERINDEKS BEREPUTASI';
                recommendation = 'RELATIF AMAN UNTUK SUBMIT';
                suggestions = [
                    `Terindeks di: ${[scimagoData.inScopus && 'Scopus', scimagoData.inDoaj && 'DOAJ', scimagoData.inWos && 'WoS'].filter(Boolean).join(', ')}`,
                    `H-Index: ${scimagoData.hIndex || 'N/A'}, I10-Index: ${scimagoData.i10Index || 'N/A'}`,
                    `Publisher: ${scimagoData.publisher || 'N/A'}`,
                    'Lakukan verifikasi final di website resmi jurnal'
                ];
            } else {
                statusClass = 'safe';
                summary = 'TIDAK DITEMUKAN DI DATABASE PREDATOR';
                recommendation = 'VERIFIKASI MANUAL DISARANKAN';
                suggestions = [
                    'Jurnal tidak terdaftar di database predator kami',
                    'Tetap cek indeks Scopus/DOAJ/WoS dan reputasi publisher',
                    'Gunakan ThinkCheckSubmit.org untuk checklist lengkap'
                ];
            }
        } else {
            statusClass = 'warning';
            summary = 'TIDAK DITEMUKAN DATA REFERENSI';
            recommendation = 'PERLU VERIFIKASI MANDIRI';
            suggestions = [
                'Jurnal tidak ditemukan di database predator maupun indeks bereputasi',
                'Cek manual: ISSN Portal, Scopus, DOAJ, Web of Science',
                'Verifikasi website publisher, editorial board, APC transparency',
                'Hati-hati dengan jurnal baru / baru diluncurkan'
            ];
        }

        return {
            score,
            statusClass,
            summary,
            recommendation,
            suggestions
        };
    }

    detectInputType(query) {
        const q = query.toLowerCase().trim();
        

        if (q.includes('doi.org/') || /^10\.\d{4,9}\/[-._;()/:a-zA-Z0-9]+$/.test(q)) {
            return 'doi';
        }


        if (/^10\d{2}-\d{3}[\dX]$/.test(q.replace(/[-\s]/g, '').toLowerCase().replace(/^/, '')) || 
            /^\d{4}-?\d{3}[\dX]$/.test(q)) {
            return 'issn';
        }


        if (/^(https?:\/\/)?(www\.)?[\w-]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(q)) {
            return 'url';
        }

        return 'text';
    }

    async init() {
        if (this.isLoaded) return true;
        
        try {
            const results = await Promise.allSettled([
                this.fetchCSV(this.REF_URLS.journals),
                this.fetchCSV(this.REF_URLS.publishers),
                this.fetchCSV(this.REF_URLS.hijacked),
                this.fetchJSON(this.REF_URLS.cekjurnal),
                this.fetchJSON(this.REF_URLS.beallslist_hijacked),
                this.fetchJSON(this.REF_URLS.scopus_discontinued)
            ]);

            if (results[0].status === 'fulfilled') this.data.journals = this.parseCSV(results[0].value, 'journal');
            if (results[1].status === 'fulfilled') this.data.publishers = this.parseCSV(results[1].value, 'publisher');
            if (results[2].status === 'fulfilled') this.data.hijacked = this.parseCSV(results[2].value, 'hijacked');


            if (results[3].status === 'fulfilled') {
                const cekjurnalData = results[3].value;
                console.log('CekJurnal data loaded:', cekjurnalData.length, 'entries');
                this.mergeCekjurnalData(cekjurnalData);
            } else {
                console.warn('CekJurnal data load failed:', results[3].reason);
            }


            if (results[4].status === 'fulfilled') {
                const beallHijacked = results[4].value;
                console.log("Beall's List hijacked journals loaded:", beallHijacked.length, 'entries');
                this.mergeBeallslistHijacked(beallHijacked);
            } else {
                console.warn("Beall's List hijacked data load failed:", results[4].reason);
            }


            if (results[5].status === 'fulfilled') {
                const scopusDiscontinued = results[5].value;
                console.log('Scopus discontinued journals loaded:', scopusDiscontinued.length, 'entries');
                this.mergeScopusDiscontinued(scopusDiscontinued);
            } else {
                console.warn('Scopus discontinued data load failed:', results[5].reason);
            }

            this.lastUpdate = new Date();
            this.isLoaded = true;
            console.log('Database initialized successfully');
            return true;
        } catch (error) {
            console.error('Failed to initialize database:', error);
            return false;
        }
    }

    mergeCekjurnalData(cekjurnalData) {
        console.log(`Merging ${cekjurnalData.length} CekJurnal.id entries...`);

        const existingJournals = new Set(this.data.journals.map(j => (j.name || '').toLowerCase()));
        const existingPublishers = new Set(this.data.publishers.map(p => (p.name || '').toLowerCase()));

        cekjurnalData.forEach(item => {
            const normalizedKey = item.name.toLowerCase().trim();
            const sources = item.sources || [];

            if (item.type === 'Jurnal' && !existingJournals.has(normalizedKey)) {
                this.data.journals.push({
                    name: item.name,
                    url: '',
                    issn: '',
                    _source: sources.join(', '),
                    _origin: 'cekjurnal.id'
                });
                existingJournals.add(normalizedKey);
            } else if (item.type === 'Publisher' && !existingPublishers.has(normalizedKey)) {
                this.data.publishers.push({
                    name: item.name,
                    url: '',
                    _source: sources.join(', '),
                    _origin: 'cekjurnal.id'
                });
                existingPublishers.add(normalizedKey);
            }
        });

        console.log(`After merge: ${this.data.journals.length} journals, ${this.data.publishers.length} publishers`);
    }

    mergeBeallslistHijacked(beallData) {
        console.log(`Merging ${beallData.length} Beall's List hijacked journals...`);
        
        const existingHijacked = new Set(this.data.hijacked.map(h => (h.hijacked || '').toLowerCase()));
        
        beallData.forEach(item => {
            const normalizedKey = (item.hijacked || '').toLowerCase().trim();
            
            if (item.hijacked && !existingHijacked.has(normalizedKey)) {
                this.data.hijacked.push({
                    hijacked: item.hijacked,
                    hijackedurl: item.hijackedurl,
                    authentic: item.authentic,
                    authenticurl: item.authenticurl,
                    issn: item.issn || '',
                    _source: item.source || 'Beall\'s List',
                    _origin: 'beallslist.net'
                });
                existingHijacked.add(normalizedKey);
            }
        });
        
        console.log(`After merge: ${this.data.hijacked.length} hijacked journals`);
    }

    mergeScopusDiscontinued(scopusData) {
        console.log(`Merging ${scopusData.length} Scopus discontinued journals...`);
        
        const existingDiscontinued = new Set(this.data.discontinued.map(d => (d.name || '').toLowerCase()));
        
        scopusData.forEach(item => {
            const normalizedKey = (item.name || '').toLowerCase().trim();
            
            if (item.name && !existingDiscontinued.has(normalizedKey)) {

                const discontinuedEntry = {
                    name: item.name || item.source_title,
                    issn: item.issn || '',
                    eissn: item.eissn || '',
                    publisher: item.publisher || '',
                    status: item.status || item.indexation_change || 'discontinued',
                    year: item.year || null,
                    indexation_change: item.indexation_change || 'Discontinuation',
                    volume: item.volume || null,
                    issue: item.issue || null,
                    page_range: item.page_range || null,
                    _source: item.source || 'Scopus',
                    _origin: 'scopus-discontinued'
                };
                
                this.data.discontinued.push(discontinuedEntry);
                existingDiscontinued.add(normalizedKey);
            }
        });
        
        console.log(`After merge: ${this.data.discontinued.length} discontinued journals`);
    }

    async fetchCSV(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.text();
    }

    async fetchJSON(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.json();
    }

    parseCSV(csvText, type) {
        const lines = csvText.split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const results = [];

        for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            const values = this.splitCSVLine(lines[i]);
            if (values.length < headers.length) continue;

            const row = {};
            headers.forEach((header, index) => {
                row[header] = values[index]?.trim() || '';
            });

            if (type === 'journal') {
                results.push({
                    name: row.name || row.title || '',
                    url: row.url || row.website || '',
                    issn: row.issn || '',
                    publisher: row.publisher || '',
                    _source: row.source || 'stop-predatory-journals',
                    _origin: 'stop-predatory-journals.github.io'
                });
            } else if (type === 'publisher') {
                results.push({
                    name: row.name || '',
                    url: row.url || row.website || '',
                    _source: row.source || 'stop-predatory-journals',
                    _origin: 'stop-predatory-journals.github.io'
                });
            } else if (type === 'hijacked') {
                results.push({
                    hijacked: row.hijacked_name || row.name || '',
                    hijackedurl: row.hijacked_url || row.url || '',
                    authentic: row.authentic_name || '',
                    authenticurl: row.authentic_url || '',
                    issn: row.issn || '',
                    _source: row.source || 'stop-predatory-journals',
                    _origin: 'stop-predatory-journals.github.io'
                });
            }
        }

        return results;
    }

    splitCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    current += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        
        result.push(current);
        return result;
    }

    async fetchUrlMetadata(query) {
        try {

            let domain = '';
            let path = '';
            try {
                const url = new URL(query.startsWith('http') ? query : `https://${query}`);
                domain = url.hostname.replace(/^www\./, '').toLowerCase();
                path = url.pathname.toLowerCase();
            } catch {
                const parts = query.replace(/^https?:\/\//, '').split('/');
                domain = parts[0].toLowerCase();
                path = parts.slice(1).join('/').toLowerCase();
            }

            if (!domain) return null;

            let title = null;
            let publisher = null;
            let issn = null;

            let scimagoInfo = {
                found: false,
                title: title,
                issn: issn,
                publisher: publisher,
                homepage: query
            };


            try {

                const pathParts = path.split('/').filter(p => p && p !== 'journal' && p !== 'index');
                const journalNameGuess = pathParts.length > 0 ? pathParts[pathParts.length - 1].replace(/[-_]/g, ' ') : null;
                
                let openAlexFilter = `display_name.search:${journalNameGuess || domain}`;
                if (issn) openAlexFilter += `,issn:${issn}`;
                
                const openAlexUrl = this.buildOpenAlexUrl('sources', {
                    filter: openAlexFilter,
                    'per-page': 1,
                    select: 'display_name,host_organization_name,issn,summary_stats,listed_in'
                });
                const openAlexRes = await fetch(openAlexUrl);
                const openAlexData = await openAlexRes.json();

                if (openAlexData.results && openAlexData.results.length > 0) {
                    const s = openAlexData.results[0];
                    scimagoInfo.title = s.display_name || title;
                    scimagoInfo.publisher = s.host_organization_name || s.publisher || publisher;
                    scimagoInfo.homepage = s.homepage_url || query;

                    if (s.issn) {
                        const validIssn = s.issn.find(i => i !== null);
                        if (validIssn) {
                            scimagoInfo.issn = validIssn;
                            issn = validIssn;
                        }
                    }

                    if (s.summary_stats) {
                        scimagoInfo.found = true;
                        scimagoInfo.hIndex = s.summary_stats.h_index || 0;
                        scimagoInfo.i10Index = s.summary_stats.i10_index || 0;
                        scimagoInfo.citedByCount = s.summary_stats['2yr_mean_citedness'] ? s.summary_stats['2yr_mean_citedness'] * 1000 : 0;
                        scimagoInfo.worksCount = s.summary_stats.works_count || 0;
                    }

                    if (s.listed_in && Array.isArray(s.listed_in)) {
                        if (s.listed_in.includes('scopus') || s.listed_in.includes('cwts-core')) scimagoInfo.inScopus = true;
                        if (s.listed_in.includes('doaj')) scimagoInfo.inDoaj = true;
                        if (s.listed_in.includes('wos')) scimagoInfo.inWos = true;
                    }
                }
            } catch (e) {
                console.warn("OpenAlex lookup failed:", e.message);
            }


            if (!scimagoInfo.found && issn) {
                try {
                    const crossrefRes = await fetch(`https://api.crossref.org/journals/${issn}`);
                    if (crossrefRes.ok) {
                        const crossrefData = await crossrefRes.json();
                        scimagoInfo.title = crossrefData.message.title || scimagoInfo.title;
                        scimagoInfo.publisher = crossrefData.message.publisher || scimagoInfo.publisher;
                        scimagoInfo.issn = issn;
                        scimagoInfo.found = true;
                    }
                } catch (e) {
                    console.warn("Crossref ISSN lookup failed:", e.message);
                }
            }

            return scimagoInfo;

        } catch (e) {
            console.error("Error fetching URL metadata:", e);
            return null;
        }
    }

    searchLocal(query, options, detectedType, externalInfo = null) {
        const matches = [];
        const filterType = options.filterType || 'auto';


        const searchJournal = filterType === 'auto' || filterType === 'journal' || filterType === 'issn' || filterType === 'url';
        const searchPublisher = filterType === 'auto' || filterType === 'publisher';
        const searchHijacked = filterType === 'auto' || filterType === 'journal' || filterType === 'issn' || filterType === 'url';


        if (options.includeHijacked && searchHijacked) {
            this.data.hijacked.forEach(item => {
                const hName = (item.hijacked || '').toLowerCase();
                const hUrl = (item.hijackedurl || '').toLowerCase();
                const aName = (item.authentic || '').toLowerCase();
                const issn = (item.issn || '').toLowerCase();
                
                if (this.isMatch(query, [hName, hUrl, aName, issn], options.exactMatch, detectedType)) {
                    matches.push({
                        ...item,
                        _matchType: 'hijacked',
                        _score: 100,
                        _title: item.hijacked || item.authentic,
                        _subtitle: 'HIJACKED / CLONED JOURNAL',
                        _reason: `Jurnal ini terindikasi sebagai versi bajakan dari jurnal asli "${item.authentic}".`
                    });
                }
            });
        }


        if (searchJournal) {
            this.data.journals.forEach(item => {
                const name = (item.name || '').toLowerCase();
                const url = (item.url || '').toLowerCase();
                const issn = (item.issn || '').toLowerCase();

                if (this.isMatch(query, [name, url, issn], options.exactMatch, detectedType)) {
                    const origin = item._origin ? ` (Sumber: ${item._origin})` : '';
                    matches.push({
                        ...item,
                        _matchType: 'predatory',
                        _score: 95,
                        _title: item.name,
                        _subtitle: 'PREDATORY JOURNAL',
                        _reason: `Jurnal ini terdaftar dalam daftar jurnal predator.${origin}`
                    });
                }
            });
        }


        const searchDiscontinued = filterType === 'auto' || filterType === 'journal' || filterType === 'issn';
        if (searchDiscontinued) {
            this.data.discontinued.forEach(item => {
                const name = (item.name || '').toLowerCase();
                const issn = (item.issn || '').toLowerCase();
                const eissn = (item.eissn || '').toLowerCase();
                const publisher = (item.publisher || '').toLowerCase();
                
                if (this.isMatch(query, [name, issn, eissn, publisher], options.exactMatch, detectedType)) {

                    const yearInfo = item.year ? ` (tahun: ${item.year})` : '';
                    const indexationInfo = item.indexation_change ? ` - ${item.indexation_change}` : '';
                    const coverageInfo = (item.volume || item.issue || item.page_range) 
                        ? ` | Final Coverage: ${item.volume ? `Vol. ${item.volume}` : ''}${item.issue ? ` No. ${item.issue}` : ''}${item.page_range ? ` p. ${item.page_range}` : ''}` 
                        : '';
                    
                    matches.push({
                        ...item,
                        _matchType: 'discontinued',
                        _score: 75,
                        _title: item.name,
                        _subtitle: 'DISCONTINUED / REMOVED FROM SCOPUS',
                        _reason: `Jurnal ini telah dihentikan atau dihapus dari indeks Scopus${indexationInfo}${yearInfo}.${coverageInfo} Artikel yang sudah terbit tetap valid dan terindeks, tetapi jurnal ini tidak lagi menerima submission baru untuk indeksasi Scopus.`
                    });
                }
            });
        }


        if (searchPublisher) {
            this.data.publishers.forEach(item => {
                const name = (item.name || '').toLowerCase();
                const url = (item.url || '').toLowerCase();


                if (this.isMatch(query, [name, url], options.exactMatch, detectedType)) {
                    matches.push({
                        ...item,
                        _matchType: 'publisher',
                        _score: 85,
                        _title: item.name,
                        _subtitle: 'PREDATORY PUBLISHER',
                        _reason: 'Publisher ini dikenal sebagai pengelompok jurnal predator.'
                    });
                }


                if (externalInfo && externalInfo.publisher) {
                    const extPublisher = externalInfo.publisher.toLowerCase();
                    if (this.isMatch(extPublisher, [name, url], true, 'text')) {
                        matches.push({
                            ...item,
                            _matchType: 'publisher',
                            _score: 85,
                            _title: item.name,
                            _subtitle: 'PREDATORY PUBLISHER DETECTED',
                            _reason: `Jurnal ini diterbitkan oleh "${item.name}" yang masuk dalam daftar publisher predator.`
                        });
                    }
                }


                if (externalInfo && externalInfo.title && externalInfo.title !== 'Unknown' && externalInfo.title.length <= 60) {
                    const extTitle = externalInfo.title.toLowerCase();
                    if (this.isMatch(extTitle, [name], true, 'text')) {
                        matches.push({
                            ...item,
                            _matchType: 'publisher',
                            _score: 85,
                            _title: item.name,
                            _subtitle: 'PREDATORY PUBLISHER DETECTED',
                            _reason: `Jurnal ini terkait dengan publisher "${item.name}" yang masuk dalam daftar publisher predator.`
                        });
                    }
                }
            });
        }


        const uniqueMatches = [];
        const seen = new Set();
        matches.forEach(m => {
            const key = `${m._title}-${m._matchType}`;
            if (!seen.has(key)) {
                seen.add(key);
                uniqueMatches.push(m);
            }
        });

        return uniqueMatches.sort((a, b) => b._score - a._score);
    }

    async search(query, options = { exactMatch: false, includeHijacked: true, filterType: 'auto' }) {
        if (!this.isLoaded) await this.init();
        
        const normalizedQuery = query.toLowerCase().trim();
        

        let detectedType = this.detectInputType(normalizedQuery);
        const requestedFilter = options.filterType || 'auto';
        
        if (requestedFilter !== 'auto') {

            if (requestedFilter === 'issn' && detectedType !== 'issn') {


                console.warn(`Filter ISSN selected but input "${query}" is not a valid ISSN format. Using auto-detection.`);
            } else if (requestedFilter === 'doi' && detectedType !== 'doi') {
                console.warn(`Filter DOI selected but input "${query}" is not a valid DOI format. Using auto-detection.`);
            } else if (requestedFilter === 'url' && detectedType !== 'url') {
                console.warn(`Filter URL selected but input "${query}" is not a valid URL format. Using auto-detection.`);
            } else {

                detectedType = requestedFilter;
            }
        }
        

        let scimagoData = null;
        if (detectedType === 'issn' || detectedType === 'doi') {
            scimagoData = await this.fetchScimagoMetadata(normalizedQuery, detectedType);
        }


        if (detectedType === 'url') {
            try {
                scimagoData = await this.fetchUrlMetadata(normalizedQuery);
            } catch (e) {
                console.warn("Failed to fetch URL metadata:", e);
            }
        }


        const localMatches = this.searchLocal(normalizedQuery, options, detectedType, scimagoData);
        
        return {
            query,
            detectedType,
            count: localMatches.length,
            matches: localMatches,
            scimago: scimagoData
        };
    }

    async fetchScimagoMetadata(query, type) {
        try {
            let targetIssn = null;
            let journalTitle = null;
            let publisherName = null;

            if (type === 'doi') {
                try {
                    const crossrefRes = await fetch(`https://api.crossref.org/works/${query}`);
                    if (crossrefRes.ok) {
                        const crossrefData = await crossrefRes.json();
                        const msg = crossrefData.message;
                        targetIssn = (msg['ISSN'] && msg.ISSN[0]) ? msg.ISSN[0] : null;
                        journalTitle = (msg['container-title'] && msg['container-title'][0]) ? msg['container-title'][0] : 'Unknown Journal';
                        publisherName = msg.publisher || null;
                    }
                } catch (e) {
                    console.warn("Crossref DOI lookup failed:", e.message);
                }
            } else if (type === 'issn') {
                targetIssn = query;

                try {
                    const crossrefRes = await fetch(`https://api.crossref.org/works?filter=issn:${query}&rows=1`);
                    if (crossrefRes.ok) {
                        const crossrefData = await crossrefRes.json();
                        if (crossrefData.message.items.length > 0) {
                            const item = crossrefData.message.items[0];
                            journalTitle = (item['container-title'] && item['container-title'][0]) ? item['container-title'][0] : 'Unknown Journal';
                            publisherName = item.publisher || null;
                        }
                    }
                } catch (e) {
                    console.warn("Crossref ISSN title lookup failed:", e.message);
                }
            }

            if (!targetIssn) return null;


            try {
                let scimagoInfo = { 
                    found: false, 
                    title: journalTitle, 
                    issn: targetIssn,
                    publisher: publisherName
                };


                const allSourcesUrl = this.buildOpenAlexUrl('sources', {
                    filter: `issn:${targetIssn}`,
                    'per-page': 1,
                    select: 'display_name,summary_stats,host_organization_name,issn,listed_in'
                });
                const allSourcesRes = await fetch(allSourcesUrl);
                if (allSourcesRes.ok) {
                    const allSourcesData = await allSourcesRes.json();
                    if (allSourcesData.results && allSourcesData.results.length > 0) {
                        const s = allSourcesData.results[0];
                        if (s.summary_stats || s.listed_in) {
                            scimagoInfo = {
                                found: true,
                                title: s.display_name || journalTitle,
                                issn: targetIssn,
                                publisher: s.host_organization_name || s.publisher || publisherName,
                                hIndex: s.summary_stats?.h_index || 0,
                                i10Index: s.summary_stats?.i10_index || 0,
                                citedByCount: s.summary_stats?.['2yr_mean_citedness'] ? Math.round(s.summary_stats['2yr_mean_citedness'] * 1000) : 0,
                                worksCount: s.summary_stats?.works_count || 0
                            };
                            if (s.listed_in && Array.isArray(s.listed_in)) {
                                if (s.listed_in.includes('scopus') || s.listed_in.includes('cwts-core')) scimagoInfo.inScopus = true;
                                if (s.listed_in.includes('doaj')) scimagoInfo.inDoaj = true;
                                if (s.listed_in.includes('wos')) scimagoInfo.inWos = true;
                            }
                        } else {
                            scimagoInfo.title = s.display_name;
                            scimagoInfo.publisher = s.host_organization_name || s.publisher || publisherName;
                        }
                    }
                }


                if (!scimagoInfo.found) {
                    try {
                        const openAlexWorksUrl = this.buildOpenAlexUrl('works', {
                            filter: `issn:${targetIssn}`,
                            'per-page': 1,
                            select: 'publication_year,primary_location'
                        });
                        const openAlexRes = await fetch(openAlexWorksUrl);
                        if (openAlexRes.ok) {
                            const openAlexData = await openAlexRes.json();
                            if (openAlexData.results && openAlexData.results.length > 0) {
                                const source = openAlexData.results[0].primary_location && openAlexData.results[0].primary_location.source;
                                if (source) {
                                    const srcUrl = this.buildOpenAlexUrl(`sources/${source.id}`, {
                                        select: 'id,display_name,summary_stats,host_organization_name,issn,listed_in'
                                    });
                                    const srcRes = await fetch(srcUrl);
                                    if (srcRes.ok) {
                                        const srcData = await srcRes.json();
                                        if (srcData.summary_stats || srcData.listed_in) {
                                            scimagoInfo = {
                                                found: true,
                                                title: srcData.display_name || journalTitle,
                                                issn: targetIssn,
                                                publisher: srcData.host_organization_name || srcData.publisher || publisherName,
                                                hIndex: srcData.summary_stats?.h_index || 0,
                                                i10Index: srcData.summary_stats?.i10_index || 0,
                                                citedByCount: srcData.summary_stats?.['2yr_mean_citedness'] ? Math.round(srcData.summary_stats['2yr_mean_citedness'] * 1000) : 0,
                                                worksCount: srcData.summary_stats?.works_count || 0
                                            };
                                            if (srcData.listed_in && Array.isArray(srcData.listed_in)) {
                                                if (srcData.listed_in.includes('scopus') || srcData.listed_in.includes('cwts-core')) scimagoInfo.inScopus = true;
                                                if (srcData.listed_in.includes('doaj')) scimagoInfo.inDoaj = true;
                                                if (srcData.listed_in.includes('wos')) scimagoInfo.inWos = true;
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        console.warn("OpenAlex works lookup failed:", e.message);
                    }
                }

                return scimagoInfo;
            } catch (e) {
                console.warn("OpenAlex lookup failed:", e.message);
            }

            return null;

        } catch (e) {
            console.error("Error fetching Scimago data:", e);
            return null;
        }
    }
}