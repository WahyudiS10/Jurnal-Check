/**
 * JurnalCheck - Cloudflare Worker Backend
 *
 * Menggantikan logika server-side yang sebelumnya ada di app.js + database.js + logger.js.
 * Data referensi besar (cekjurnal-predator.json, beallslist-hijacked.json, scopus-discontinued.json)
 * disimpan di Cloudflare KV binding `JURNAL_DB`.
 *
 * Endpoints:
 *   GET  /                       -> redirect ke https://jurnalcheck.com/ (atau index.html)
 *   GET  /api/health            -> status worker
 *   POST /api/search            -> { query, filterType }  -> hasil pencarian
 *   GET  /api/stats             -> jumlah entry per kategori
 *   POST /api/sync              -> re-fetch CSV + JSON (butuh ADMIN_TOKEN)
 *   POST /api/admin-check       -> { token } -> valid / invalid (untuk frontend login admin)
 *   GET  /api/logs              -> log aktivitas terakhir (untuk admin, butuh ADMIN_TOKEN)
 */

const FRONTEND = 'https://cekjurnal.kelasdata.my.id/';

// ====== Reference CSV URLs (public, di-fetch langsung di Worker saat /api/sync) ======
const REF_URLS = {
    journals: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/journals.csv',
    publishers: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/publishers.csv',
    hijacked: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/hijacked.csv',
    discontinued: 'https://raw.githubusercontent.com/WahyudiS10/Jurnal-Check/main/data/scopus-discontinued.json',
    safe_journals: 'https://raw.githubusercontent.com/WahyudiS10/Jurnal-Check/main/data/jurnal.json',
    safe_scopus: 'https://raw.githubusercontent.com/WahyudiS10/Jurnal-Check/main/data/jurnal_scopus.json',
    safe_doaj: 'https://raw.githubusercontent.com/WahyudiS10/Jurnal-Check/main/data/jurnal_doaj.json',
};

// ====== OpenAlex + Crossref (gratis, tanpa API key; optional api_key di KV) ======
const OPENALEX_BASE = 'https://api.openalex.org';
const CROSSREF_BASE = 'https://api.crossref.org';

// ====== Local constants (same logic as database.js) ======
const STOPWORDS = new Set([
    'the','and','of','in','for','on','with','by','to','a','an','or','but','nor','so','yet',
    'as','at','from','into','during','including','until','against','among','between','through','across',
    'along','around','behind','beyond','despite','except','inside','near','outside','past','regarding','since','toward','under',
    'underneath','unlike','upon','versus','via','within','without',
    'i','you','he','she','it','we','they','me','him','her','us','them','my','your','his','its','our','their','self','myself',
    'yourself','himself','herself','itself','ourselves','yourselves','themselves','this','that','these','those','who','whom','whose',
    'which','what','where','when','how','why',
    'is','are','was','were','be','been','being','am','has','have','had','having','do','does','did','doing','done',
    'will','would','could','should','may','might','must','shall','can','ought','need','dare','used',
    'journal','journals','jurnal','dergi','dergisi','derg','review','reviews','bulletin','proceedings','transactions','archive',
    'archives','annals','magazine','mag','news','report','reports','letter','letters','notes','note','study','studies',
    'open','access','oa','free','gratis',
    'doi','issn','isbn','url','http','https','www','com','org','net','edu','gov','pdf','xml','html',
    'vol','volume','issue','number','no','edition','series','part','supplement','suppl','abstract','abstracts','index','indices',
    'int','jnl','j','e','i','ii','iii','iv','v','vi','vii','viii','ix','x',
    'international','national','global','world','regional','local','inter','intra','multi','poly','bi','tri','quadr','penta','hexa',
    'micro','macro','nano','hyper','super','ultra','meta','para',
    'per','post','pre','pro','re','de','la','le','el','los','las','von','van','der','den','het','zu','auf','im','bei',
    'current','contemporary','modern','new','advance','advances','progress','research','applied','theoretical','experimental',
    'clinical','diagnostic','therapeutic','therapy','treatment','prevention','preventive','prognosis','epidemiology',
]);

const ABBREVIATIONS = {
    'int':'international','j':'journal','jnl':'journal','jurnal':'journal','dergisi':'dergisi','dergi':'dergisi',
    'rev':'review','revs':'reviews','lett':'letters','letter':'letters','bull':'bulletin','bulls':'bulletins','bullet':'bulletin',
    'proc':'proceedings','proceed':'proceedings','proceeding':'proceedings','trans':'transactions','transaction':'transactions',
    'arch':'archive','archiv':'archive','archives':'archive','archief':'archive','ann':'annals','annal':'annals','annals':'annals',
    'mag':'magazine','magz':'magazine','res':'research','research':'research','studies':'study','study':'study',
    'sci':'science','scien':'science','science':'science','eng':'engineering','engineering':'engineering',
    'technol':'technology','techn':'technology','tech':'technology','med':'medicine','medical':'medicine',
    'klin':'clinical','klinisch':'clinical','klinika':'clinical','kliniki':'clinical','biol':'biology','bio':'biology',
    'botan':'botany','chem':'chemistry','chemi':'chemistry','chemie':'chemistry','phys':'physics','fizik':'physics',
    'fizika':'physics','mat':'mathematics','matematika':'mathematics','matematik':'mathematics',
    'comput':'computer','inform':'information','informatika':'information','appl':'applied','theor':'theoretical',
    'exp':'experimental','prog':'progress','adv':'advances','advances':'advances','curr':'current','contemp':'contemporary',
    'natl':'national','nasion':'national','nasional':'national','amer':'american','amerika':'american',
    'eur':'european','europe':'european','afr':'african','afrika':'african','lat':'latin','latam':'latin','vol':'volume','edisi':'edition'
};

function normalizeText(text) {
    if (!text) return '';
    const normalized = String(text).toLowerCase().replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim();
    return normalized.split(' ')
        .map(t => ABBREVIATIONS[t] || t)
        .filter(t => t.length > 1 && !STOPWORDS.has(t))
        .sort().join(' ');
}

function levenshteinDistance(s1, s2) {
    if (s1.length === 0) return s2.length;
    if (s2.length === 0) return s1.length;
    const m = Array.from({length: s2.length + 1}, () => new Array(s1.length + 1).fill(0));
    for (let i = 0; i <= s1.length; i++) m[0][i] = i;
    for (let j = 0; j <= s2.length; j++) m[j][0] = j;
    for (let j = 1; j <= s2.length; j++) {
        for (let i = 1; i <= s1.length; i++) {
            const cost = s1[i-1] === s2[j-1] ? 0 : 1;
            m[j][i] = Math.min(m[j][i-1] + 1, m[j-1][i] + 1, m[j-1][i-1] + cost);
        }
    }
    return m[s2.length][s1.length];
}

function similarityRatio(s1, s2) {
    const mx = Math.max(s1.length, s2.length);
    if (mx === 0) return 1;
    return 1 - levenshteinDistance(s1, s2) / mx;
}

function isSimilar(t1, t2, threshold = 0.75) {
    if (!t1 || !t2) return false;
    const a = new Set(t1.split(' ')), b = new Set(t2.split(' '));
    const inter = [...a].filter(x => b.has(x)).length;
    const union = new Set([...a, ...b]).size;
    if (inter / union >= threshold) return true;
    return similarityRatio(t1, t2) >= threshold;
}

function isMatch(query, fields, exact, detectedType) {
    const valid = fields.filter(f => f && f.length > 0);
    if (valid.length === 0) return false;

    if (detectedType === 'issn') {
        const q = query.replace(/-/g, '');
        return valid.some(f => {
            const c = f.replace(/-/g, '');
            if (!c || c.length < 6 || !c.match(/\d{4}/)) return false;
            return c === q;
        });
    }

    if (detectedType === 'url') {
        let qd = '';
        try {
            const u = new URL(query.startsWith('http') ? query : `https://${query}`);
            qd = u.hostname.replace(/^www\./, '').toLowerCase();
        } catch {
            qd = query.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
        }
        if (!qd) return false;
        return valid.some(f => {
            let fd = '';
            try {
                const u = new URL(f.startsWith('http') ? f : `https://${f}`);
                fd = u.hostname.replace(/^www\./, '').toLowerCase();
            } catch {
                fd = f.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
            }
            if (!fd) return false;
            return fd === qd || qd.endsWith('.' + fd) || fd.endsWith('.' + qd);
        });
    }

    if (detectedType === 'doi') {
        let d = query;
        if (d.includes('doi.org/')) d = d.split('doi.org/')[1];
        const dl = d.toLowerCase();
        return valid.some(f => {
            const fl = f.toLowerCase();
            return fl.includes(dl) || dl.includes(fl);
        });
    }

    const nq = normalizeText(query);
    if (!nq) return valid.some(f => f.toLowerCase() === query.toLowerCase());
    if (exact) return valid.some(f => normalizeText(f) === nq);

    for (const f of valid) {
        const nf = normalizeText(f);
        if ((f.length < 3) || !nf) continue;
        if (query.length >= 3 && (f.toLowerCase().includes(query.toLowerCase()) || query.toLowerCase().includes(f.toLowerCase()))) return true;
        if (nf === nq) return true;
        if (nf.length >= 3 && isSimilar(nq, nf, 0.85)) return true;
        const qt = nq.split(' '), ft = nf ? nf.split(' ') : [];
        if (ft.length >= 2) {
            const matched = qt.filter(t => ft.includes(t)).length;
            if (qt.length > 0 && matched / qt.length >= 0.85) return true;
        }
    }
    return false;
}

function detectInputType(query) {
    const q = query.toLowerCase().trim();
    if (q.includes('doi.org/') || /^10\.\d{4,9}\/[-._;()/:a-zA-Z0-9]+$/.test(q)) return 'doi';
    if (/^10\d{2}-\d{3}[\dX]$/.test(q.replace(/[-\s]/g, '').toLowerCase().replace(/^/, '')) ||
        /^\d{4}-?\d{3}[\dX]$/.test(q)) return 'issn';
    if (/^(https?:\/\/)?(www\.)?[\w-]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(q)) return 'url';
    return 'text';
}

function evaluateRisk(localMatch, scimagoData) {
    let score = localMatch ? localMatch._score : 0;
    const hasPred = !!localMatch && localMatch._matchType !== 'safe';
    const matchType = localMatch ? localMatch._matchType : null;

    if (scimagoData && scimagoData.found) {
        if (hasPred) score = 100;
        else {
            let q = 0;
            if (scimagoData.inScopus) q += 40;
            if (scimagoData.inDoaj) q += 30;
            if (scimagoData.inWos) q += 25;
            if (scimagoData.citedByCount > 10000) q += 20;
            else if (scimagoData.citedByCount > 1000) q += 10;
            else if (scimagoData.citedByCount > 100) q += 5;
            if (scimagoData.worksCount > 1000) q += 10;
            else if (scimagoData.worksCount > 100) q += 5;
            if (scimagoData.hIndex > 50) q += 15;
            else if (scimagoData.hIndex > 20) q += 10;
            else if (scimagoData.hIndex > 10) q += 5;
            if (scimagoData.i10Index > 500) q += 10;
            else if (scimagoData.i10Index > 100) q += 5;
            const reps = ['elsevier','springer','wiley','nature','sage','taylor','oxford','cambridge','ieee','acm','acs','rsc','aps','aip','wiley-vch','de gruyter','emergald','frontiers','mdpi','plos','bmc','hindawi','dove','karger','karger medical'];
            const pl = (scimagoData.publisher || '').toLowerCase();
            if (reps.some(p => pl.includes(p))) q += 15;
            score = Math.max(0, 100 - q);
        }
    }

    let statusClass = 'safe', summary = '', recommendation = '', suggestions = [];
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
    } else if (hasPred) {
        if (score >= 90) {
            statusClass = 'critical'; summary = 'TERKONFIRMASI PREDATOR / HIJACKED'; recommendation = 'JANGAN SUBMIT JURNAL INI';
            suggestions = ['Jurnal ini terdaftar dalam database predator/hijacked','Website palsu atau publisher bermasalah dikonfirmasi','Risiko sangat tinggi: APC tidak wajar, peer review palsu, indeks palsu','Cari jurnal alternatif yang terindeks Scopus/DOAJ/Web of Science'];
        } else if (score >= 70) {
            statusClass = 'danger'; summary = 'RISIKO TINGGI - KEMUNGKINAN PREDATOR'; recommendation = 'SANGAT DIHINDARI';
            suggestions = ['Indikator kuat jurnal predator atau publisher bermasalah','Perlu verifikasi manual ketat sebelum mempertimbangkan','Cek ISSN di portal ISSN resmi, cek indeks di Scopus/DOAJ'];
        } else if (score >= 40) {
            statusClass = 'warning'; summary = 'RISIKO SEDANG - PERLU HATI-HATI'; recommendation = 'PERLU VERIFIKASI MANUAL';
            suggestions = ['Beberapa red flag terdeteksi','Verifikasi website publisher, editorial board, indeks','Bandingkan dengan jurnal serupa yang bereputasi'];
        } else {
            statusClass = 'warning'; summary = 'RISIKO RENDAH - TETAP VERIFIKASI'; recommendation = 'HATI-HATI';
            suggestions = ['Minimal indikator, tapi tetap lakukan due diligence','Cek indeks di database bereputasi (Scopus/DOAJ/WoS)'];
        }
    } else if (scimagoData && scimagoData.found) {
        if (score <= 20) {
            statusClass = 'safe'; summary = 'AMAN - JURNAL TERINDEKS BEREPUTASI'; recommendation = 'RELATIF AMAN UNTUK SUBMIT';
            suggestions = [
                `Terindeks di: ${[scimagoData.inScopus && 'Scopus', scimagoData.inDoaj && 'DOAJ', scimagoData.inWos && 'WoS'].filter(Boolean).join(', ')}`,
                `H-Index: ${scimagoData.hIndex || 'N/A'}, I10-Index: ${scimagoData.i10Index || 'N/A'}`,
                `Publisher: ${scimagoData.publisher || 'N/A'}`,
                'Lakukan verifikasi final di website resmi jurnal'
            ];
        } else {
            statusClass = 'safe'; summary = 'TIDAK DITEMUKAN DI DATABASE PREDATOR'; recommendation = 'VERIFIKASI MANUAL DISARANKAN';
            suggestions = ['Jurnal tidak terdaftar di database predator kami','Tetap cek indeks Scopus/DOAJ/WoS dan reputasi publisher','Gunakan ThinkCheckSubmit.org untuk checklist lengkap'];
        }
    } else if (matchType === 'safe') {
        statusClass = 'safe'; summary = 'AMAN - JURNAL TERCATAT DI DATABASE BEREPUTASI'; recommendation = 'RELATIF AMAN UNTUK SUBMIT';
        suggestions = [
            `Jurnal ini terdaftar dalam ${localMatch.source || 'database aman'}`,
            `Sinta: ${localMatch.sinta || 'N/A'}; Scopus: ${localMatch.scopus || 'N/A'}`,
            'Verifikasi status terbaru di website resmi jurnal',
            'Cek APC, peer review process, dan reputasi editor'
        ];
    } else {
        statusClass = 'warning'; summary = 'TIDAK DITEMUKAN DATA REFERENSI'; recommendation = 'PERLU VERIFIKASI MANDIRI';
        suggestions = ['Jurnal tidak ditemukan di database predator maupun indeks bereputasi','Cek manual: ISSN Portal, Scopus, DOAJ, Web of Science','Verifikasi website publisher, editorial board, APC transparency','Hati-hati dengan jurnal baru / baru diluncurkan'];
    }
    return { score, statusClass, summary, recommendation, suggestions };
}

function parseCSVLine(line) {
    const result = []; let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
            if (inQ && line[i+1] === '"') { cur += '"'; i++; }
            else inQ = !inQ;
        } else if (c === ',' && !inQ) { result.push(cur); cur = ''; }
        else cur += c;
    }
    result.push(cur);
    return result;
}

function parseCSV(text, type) {
    const lines = text.split('\n');
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const out = [];
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const vals = parseCSVLine(lines[i]);
        if (vals.length < headers.length) continue;
        const row = {};
        headers.forEach((h, idx) => row[h] = vals[idx]?.trim() || '');
        if (type === 'journal') out.push({ name: row.name || row.title || '', url: row.url || row.website || '', issn: row.issn || '', publisher: row.publisher || '', _source: row.source || 'stop-predatory-journals', _origin: 'stop-predatory-journals.github.io' });
        else if (type === 'publisher') out.push({ name: row.name || '', url: row.url || row.website || '', _source: row.source || 'stop-predatory-journals', _origin: 'stop-predatory-journals.github.io' });
        else if (type === 'hijacked') out.push({ hijacked: row.hijacked_name || row.name || '', hijackedurl: row.hijacked_url || row.url || '', authentic: row.authentic_name || '', authenticurl: row.authentic_url || '', issn: row.issn || '', _source: row.source || 'stop-predatory-journals', _origin: 'stop-predatory-journals.github.io' });
    }
    return out;
}

async function fetchText(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
    return r.text();
}

async function fetchJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
    return r.json();
}

async function getOpenAlexApiKey(env) {
    try {
        const v = await env.JURNAL_DB.get('openalex_api_key');
        return v || '';
    } catch { return ''; }
}

function buildOpenAlexUrl(endpoint, params, apiKey) {
    const u = new URL(`${OPENALEX_BASE}/${endpoint}`);
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null) u.searchParams.set(k, v); });
    if (apiKey) u.searchParams.set('api_key', apiKey);
    return u.toString();
}

async function fetchScimagoMetadata(query, type, apiKey) {
    let targetIssn = null, journalTitle = null, publisherName = null;
    if (type === 'doi') {
        try {
            const r = await fetch(`${CROSSREF_BASE}/works/${query}`);
            if (r.ok) {
                const d = await r.json();
                const m = d.message;
                targetIssn = (m.ISSN && m.ISSN[0]) ? m.ISSN[0] : null;
                journalTitle = (m['container-title'] && m['container-title'][0]) ? m['container-title'][0] : 'Unknown Journal';
                publisherName = m.publisher || null;
            }
        } catch (e) { /* ignore */ }
    } else if (type === 'issn') {
        targetIssn = query;
        try {
            const r = await fetch(`${CROSSREF_BASE}/works?filter=issn:${query}&rows=1`);
            if (r.ok) {
                const d = await r.json();
                if (d.message.items.length > 0) {
                    const it = d.message.items[0];
                    journalTitle = (it['container-title'] && it['container-title'][0]) ? it['container-title'][0] : 'Unknown Journal';
                    publisherName = it.publisher || null;
                }
            }
        } catch (e) { /* ignore */ }
    }
    if (!targetIssn) return null;

    try {
        let info = { found: false, title: journalTitle, issn: targetIssn, publisher: publisherName };
        const url = buildOpenAlexUrl('sources', { filter: `issn:${targetIssn}`, 'per-page': 1, select: 'display_name,summary_stats,host_organization_name,issn,listed_in' }, apiKey);
        const r = await fetch(url);
        if (r.ok) {
            const d = await r.json();
            if (d.results && d.results.length > 0) {
                const s = d.results[0];
                if (s.summary_stats || s.listed_in) {
                    info = {
                        found: true,
                        title: s.display_name || journalTitle,
                        issn: targetIssn,
                        publisher: s.host_organization_name || s.publisher || publisherName,
                        hIndex: s.summary_stats?.h_index || 0,
                        i10Index: s.summary_stats?.i10_index || 0,
                        citedByCount: s.summary_stats?.['2yr_mean_citedness'] ? Math.round(s.summary_stats['2yr_mean_citedness'] * 1000) : 0,
                        worksCount: s.summary_stats?.works_count || 0,
                    };
                    if (s.listed_in && Array.isArray(s.listed_in)) {
                        if (s.listed_in.includes('scopus') || s.listed_in.includes('cwts-core')) info.inScopus = true;
                        if (s.listed_in.includes('doaj')) info.inDoaj = true;
                        if (s.listed_in.includes('wos')) info.inWos = true;
                    }
                } else {
                    info.title = s.display_name;
                    info.publisher = s.host_organization_name || s.publisher || publisherName;
                }
            }
        }
        return info;
    } catch (e) { return null; }
}

async function fetchUrlMetadata(query, apiKey) {
    let domain = '', path = '';
    try {
        const u = new URL(query.startsWith('http') ? query : `https://${query}`);
        domain = u.hostname.replace(/^www\./, '').toLowerCase();
        path = u.pathname.toLowerCase();
    } catch {
        const p = query.replace(/^https?:\/\//, '').split('/');
        domain = p[0].toLowerCase();
        path = p.slice(1).join('/').toLowerCase();
    }
    if (!domain) return null;

    const info = { found: false, title: null, issn: null, publisher: null, homepage: query };
    try {
        const pp = path.split('/').filter(x => x && x !== 'journal' && x !== 'index');
        const guess = pp.length > 0 ? pp[pp.length - 1].replace(/[-_]/g, ' ') : domain;
        const filter = `display_name.search:${guess}`;
        const url = buildOpenAlexUrl('sources', { filter, 'per-page': 1, select: 'display_name,host_organization_name,issn,summary_stats,listed_in' }, apiKey);
        const r = await fetch(url);
        const d = await r.json();
        if (d.results && d.results.length > 0) {
            const s = d.results[0];
            info.title = s.display_name || info.title;
            info.publisher = s.host_organization_name || s.publisher || info.publisher;
            info.homepage = s.homepage_url || query;
            if (s.issn) {
                const vi = s.issn.find(x => x !== null);
                if (vi) { info.issn = vi; }
            }
            if (s.summary_stats) {
                info.found = true;
                info.hIndex = s.summary_stats.h_index || 0;
                info.i10Index = s.summary_stats.i10_index || 0;
                info.citedByCount = s.summary_stats['2yr_mean_citedness'] ? s.summary_stats['2yr_mean_citedness'] * 1000 : 0;
                info.worksCount = s.summary_stats.works_count || 0;
            }
            if (s.listed_in && Array.isArray(s.listed_in)) {
                if (s.listed_in.includes('scopus') || s.listed_in.includes('cwts-core')) info.inScopus = true;
                if (s.listed_in.includes('doaj')) info.inDoaj = true;
                if (s.listed_in.includes('wos')) info.inWos = true;
            }
        }
    } catch (e) { /* ignore */ }
    return info;
}

async function loadData(env) {
    // Load from KV cache; fall back to fetch if not cached
    let journals = [], publishers = [], hijacked = [], discontinued = [], cekjurnal = [], beallHij = [], scopusDisc = [], safeJournals = [];

    const cachedJ = await env.JURNAL_DB.get('journals');
    if (cachedJ) journals = JSON.parse(cachedJ);
    else {
        try {
            const txt = await fetchText(REF_URLS.journals);
            journals = parseCSV(txt, 'journal');
            await env.JURNAL_DB.put('journals', JSON.stringify(journals));
        } catch (e) { journals = []; }
    }

    const cachedP = await env.JURNAL_DB.get('publishers');
    if (cachedP) publishers = JSON.parse(cachedP);
    else {
        try {
            const txt = await fetchText(REF_URLS.publishers);
            publishers = parseCSV(txt, 'publisher');
            await env.JURNAL_DB.put('publishers', JSON.stringify(publishers));
        } catch (e) { publishers = []; }
    }

    const cachedH = await env.JURNAL_DB.get('hijacked');
    if (cachedH) hijacked = JSON.parse(cachedH);
    else {
        try {
            const txt = await fetchText(REF_URLS.hijacked);
            hijacked = parseCSV(txt, 'hijacked');
            await env.JURNAL_DB.put('hijacked', JSON.stringify(hijacked));
        } catch (e) { hijacked = []; }
    }

    const cachedC = await env.JURNAL_DB.get('cekjurnal');
    if (cachedC) cekjurnal = JSON.parse(cachedC);
    else {
        try {
            cekjurnal = await fetchJSON('https://jurnalcheck.com/cekjurnal-predator.json');
            await env.JURNAL_DB.put('cekjurnal', JSON.stringify(cekjurnal));
        } catch (e) { cekjurnal = []; }
    }

    const cachedB = await env.JURNAL_DB.get('beall_hijacked');
    if (cachedB) beallHij = JSON.parse(cachedB);
    else {
        try {
            beallHij = await fetchJSON('https://jurnalcheck.com/beallslist-hijacked.json');
            await env.JURNAL_DB.put('beall_hijacked', JSON.stringify(beallHij));
        } catch (e) { beallHij = []; }
    }

    const cachedS = await env.JURNAL_DB.get('scopus_discontinued');
    if (cachedS) scopusDisc = JSON.parse(cachedS);
    else {
        try {
            scopusDisc = await fetchJSON(REF_URLS.discontinued);
            await env.JURNAL_DB.put('scopus_discontinued', JSON.stringify(scopusDisc));
        } catch (e) { scopusDisc = []; }
    }

    // Load safe journals (3 sources: jurnal.json, jurnal_scopus.json, jurnal_doaj.json)
    const cachedSafe = await env.JURNAL_DB.get('safe_journals');
    if (cachedSafe) safeJournals = JSON.parse(cachedSafe);
    else {
        try {
            // Fetch all 3 in parallel
            const [safe1, safe2, safe3] = await Promise.all([
                fetchJSON(REF_URLS.safe_journals).then(d => (d.journals || d || []).map(j => ({
                    name: j.nama || j.name || '',
                    issn: j.e_issn || j.p_issn || j.issn || '',
                    publisher: j.penerbit || j.publisher || '',
                    sinta: j.sinta || null,
                    scopus: j.scopus || null,
                    source: 'CekJurnal + Sinta'
                }))).catch(() => []),
                fetchJSON(REF_URLS.safe_scopus).then(d => (d.journals || d || []).map(j => ({
                    name: j.nama || j.name || '',
                    issn: j.e_issn || j.p_issn || j.issn || '',
                    publisher: j.penerbit || j.publisher || '',
                    sinta: j.sinta || null,
                    scopus: j.scopus || null,
                    source: 'Scopus'
                }))).catch(() => []),
                fetchJSON(REF_URLS.safe_doaj).then(d => (d.journals || d || []).map(j => ({
                    name: j.nama || j.name || '',
                    issn: j.e_issn || j.p_issn || j.issn || '',
                    publisher: j.penerbit || j.publisher || '',
                    sinta: j.sinta || null,
                    scopus: j.scopus || null,
                    source: 'DOAJ'
                }))).catch(() => [])
            ]);
            // Merge all safe journals
            const allSafe = [...safe1, ...safe2, ...safe3];
            // Deduplicate by name+issn
            const seen = new Set();
            const uniqueSafe = allSafe.filter(j => {
                const key = `${(j.name||'').toLowerCase().trim()}|${(j.issn||'').trim()}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
            safeJournals = uniqueSafe;
            await env.JURNAL_DB.put('safe_journals', JSON.stringify(safeJournals));
        } catch (e) { safeJournals = []; }
    }

    // Merge cekjurnal -> journals/publishers
    const existingJ = new Set(journals.map(j => (j.name || '').toLowerCase()));
    const existingP = new Set(publishers.map(p => (p.name || '').toLowerCase()));
    cekjurnal.forEach(item => {
        const key = (item.name || '').toLowerCase().trim();
        const src = (item.sources || []).join(', ');
        if (item.type === 'Jurnal' && !existingJ.has(key)) {
            journals.push({ name: item.name, url: '', issn: '', _source: src, _origin: 'cekjurnal.id' });
            existingJ.add(key);
        } else if (item.type === 'Publisher' && !existingP.has(key)) {
            publishers.push({ name: item.name, url: '', _source: src, _origin: 'cekjurnal.id' });
            existingP.add(key);
        }
    });

    // Merge beall hijacked -> hijacked
    const existingH = new Set(hijacked.map(h => (h.hijacked || '').toLowerCase()));
    beallHij.forEach(item => {
        const key = (item.hijacked || '').toLowerCase().trim();
        if (item.hijacked && !existingH.has(key)) {
            hijacked.push({
                hijacked: item.hijacked, hijackedurl: item.hijackedurl,
                authentic: item.authentic, authenticurl: item.authenticurl,
                issn: item.issn || '', _source: item.source || "Beall's List", _origin: 'beallslist.net'
            });
            existingH.add(key);
        }
    });

    // Merge scopus discontinued
    const existingD = new Set(scopusDisc.map(d => (d.name || '').toLowerCase()));
    // scopusDisc is already the merged list; just ensure entries have _origin
    scopusDisc.forEach(item => {
        item._source = item.source || 'Scopus';
        item._origin = 'scopus-discontinued';
        if (!existingD.has((item.name || '').toLowerCase())) existingD.add((item.name || '').toLowerCase());
    });

    return { journals, publishers, hijacked, discontinued: scopusDisc, safeJournals };
}

function searchLocal(query, data, options, detectedType, externalInfo = null) {
    const matches = [];
    const ft = options.filterType || 'auto';
    const doJournal = ft === 'auto' || ft === 'journal' || ft === 'issn' || ft === 'url';
    const doPublisher = ft === 'auto' || ft === 'publisher';
    const doHijacked = ft === 'auto' || ft === 'journal' || ft === 'issn' || ft === 'url';

    if (options.includeHijacked && doHijacked) {
        data.hijacked.forEach(item => {
            const hN = (item.hijacked || '').toLowerCase(), hU = (item.hijackedurl || '').toLowerCase();
            const aN = (item.authentic || '').toLowerCase(), issn = (item.issn || '').toLowerCase();
            if (isMatch(query, [hN, hU, aN, issn], options.exactMatch, detectedType)) {
                matches.push({
                    ...item, _matchType: 'hijacked', _score: 100,
                    _title: item.hijacked || item.authentic,
                    _subtitle: 'HIJACKED / CLONED JOURNAL',
                    _reason: `Jurnal ini terindikasi sebagai versi bajakan dari jurnal asli "${item.authentic}".`
                });
            }
        });
    }

    if (doJournal) {
        data.journals.forEach(item => {
            const n = (item.name || '').toLowerCase(), u = (item.url || '').toLowerCase(), issn = (item.issn || '').toLowerCase();
            if (isMatch(query, [n, u, issn], options.exactMatch, detectedType)) {
                const origin = item._origin ? ` (Sumber: ${item._origin})` : '';
                matches.push({
                    ...item, _matchType: 'predatory', _score: 95,
                    _title: item.name, _subtitle: 'PREDATORY JOURNAL',
                    _reason: `Jurnal ini terdaftar dalam daftar jurnal predator.${origin}`
                });
            }
        });
    }

    const doDisc = ft === 'auto' || ft === 'journal' || ft === 'issn';
    if (doDisc) {
        data.discontinued.forEach(item => {
            const n = (item.name || '').toLowerCase(), issn = (item.issn || '').toLowerCase();
            const ei = (item.eissn || '').toLowerCase(), pub = (item.publisher || '').toLowerCase();
            if (isMatch(query, [n, issn, ei, pub], options.exactMatch, detectedType)) {
                const yearInfo = item.year ? ` (tahun: ${item.year})` : '';
                const idxInfo = item.indexation_change ? ` - ${item.indexation_change}` : '';
                const covInfo = (item.volume || item.issue || item.page_range)
                    ? ` | Final Coverage: ${item.volume ? `Vol. ${item.volume}` : ''}${item.issue ? ` No. ${item.issue}` : ''}${item.page_range ? ` p. ${item.page_range}` : ''}`
                    : '';
                matches.push({
                    ...item, _matchType: 'discontinued', _score: 75,
                    _title: item.name, _subtitle: 'DISCONTINUED / REMOVED FROM SCOPUS',
                    _reason: `Jurnal ini telah dihentikan atau dihapus dari indeks Scopus${idxInfo}${yearInfo}.${covInfo} Artikel yang sudah terbit tetap valid dan terindeks, tetapi jurnal ini tidak lagi menerima submission baru untuk indeksasi Scopus.`
                });
            }
        });
    }

    // Check safe journals (upgrade match score if found in safe list)
    if (doJournal) {
        data.safeJournals.forEach(item => {
            const n = (item.name || '').toLowerCase(), issn = (item.issn || '').toLowerCase();
            if (isMatch(query, [n, issn], options.exactMatch, detectedType)) {
                matches.push({
                    ...item, _matchType: 'safe', _score: 5,
                    _title: item.name, _subtitle: 'SAFE JOURNAL (Sinta/Scopus/DOAJ)',
                    _reason: `Jurnal ini terdaftar dalam daftar jurnal aman (${item.source}). Sinta: ${item.sinta || '-'}; Scopus: ${item.scopus || '-'}.`
                });
            }
        });
    }

    if (doPublisher) {
        data.publishers.forEach(item => {
            const n = (item.name || '').toLowerCase(), u = (item.url || '').toLowerCase();
            if (isMatch(query, [n, u], options.exactMatch, detectedType)) {
                matches.push({
                    ...item, _matchType: 'publisher', _score: 85,
                    _title: item.name, _subtitle: 'PREDATORY PUBLISHER',
                    _reason: 'Publisher ini dikenal sebagai pengelompok jurnal predator.'
                });
            }
            if (externalInfo && externalInfo.publisher) {
                const ep = externalInfo.publisher.toLowerCase();
                if (isMatch(ep, [n, u], true, 'text')) {
                    matches.push({
                        ...item, _matchType: 'publisher', _score: 85,
                        _title: item.name, _subtitle: 'PREDATORY PUBLISHER DETECTED',
                        _reason: `Jurnal ini diterbitkan oleh "${item.name}" yang masuk dalam daftar publisher predator.`
                    });
                }
            }
            if (externalInfo && externalInfo.title && externalInfo.title !== 'Unknown' && externalInfo.title.length <= 60) {
                const et = externalInfo.title.toLowerCase();
                if (isMatch(et, [n], true, 'text')) {
                    matches.push({
                        ...item, _matchType: 'publisher', _score: 85,
                        _title: item.name, _subtitle: 'PREDATORY PUBLISHER DETECTED',
                        _reason: `Jurnal ini terkait dengan publisher "${item.name}" yang masuk dalam daftar publisher predator.`
                    });
                }
            }
        });
    }

    const seen = new Set(), uniq = [];
    matches.forEach(m => {
        const k = `${m._title}-${m._matchType}`;
        if (!seen.has(k)) { seen.add(k); uniq.push(m); }
    });
    return uniq.sort((a, b) => b._score - a._score);
}

async function search(query, env, options = {}) {
    const q = query.toLowerCase().trim();
    let detectedType = detectInputType(q);
    const requestedFilter = options.filterType || 'auto';
    if (requestedFilter !== 'auto') {
        if (requestedFilter === 'issn' && detectedType !== 'issn') { /* auto */ }
        else if (requestedFilter === 'doi' && detectedType !== 'doi') { /* auto */ }
        else if (requestedFilter === 'url' && detectedType !== 'url') { /* auto */ }
        else detectedType = requestedFilter;
    }

    const data = await loadData(env);
    const apiKey = await getOpenAlexApiKey(env);

    let scimagoData = null;
    if (detectedType === 'issn' || detectedType === 'doi') {
        scimagoData = await fetchScimagoMetadata(q, detectedType, apiKey);
    }
    if (detectedType === 'url') {
        try { scimagoData = await fetchUrlMetadata(q, apiKey); } catch (e) { /* ignore */ }
    }

    const localMatches = searchLocal(q, data, options, detectedType, scimagoData);
    return {
        query,
        detectedType,
        count: localMatches.length,
        matches: localMatches,
        scimago: scimagoData
    };
}

// ====== HTTP Helpers ======
function json(body, status = 200, headers = {}) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...headers } });
}

async function logActivity(env, entry) {
    try {
        let logs = [];
        const cached = await env.JURNAL_DB.get('activity_logs');
        if (cached) logs = JSON.parse(cached);
        logs.unshift(entry);
        if (logs.length > 500) logs = logs.slice(0, 500);
        await env.JURNAL_DB.put('activity_logs', JSON.stringify(logs));
    } catch (e) { /* non-fatal */ }
}

async function verifyAdminToken(env, token) {
    const expected = env.ADMIN_TOKEN;
    return !!expected && token === expected;
}

async function verifyAdminPass(env, pass) {
    const expected = env.ADMIN_PASS;
    if (!expected || !pass) return false;
    // Simple constant-time-ish compare
    return expected === pass;
}

// ====== Main Handler ======
export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const path = url.pathname;
        const method = request.method;

        // CORS preflight
        if (method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
                    'Access-Control-Max-Age': '86400',
                }
            });
        }

        const ip = request.headers.get('cf-connecting-ip') || 'unknown';

        try {
            // ---- Static/redirect ----
            if (path === '/' || path === '/index.html') {
                return new Response(null, {
                    status: 302,
                    headers: { 'Location': FRONTEND, 'Access-Control-Allow-Origin': '*' }
                });
            }

            // ---- /api/health ----
            if (path === '/api/health') {
                return json({ ok: true, ts: new Date().toISOString() });
            }

            // ---- /api/stats ----
            if (path === '/api/stats' && method === 'GET') {
                const data = await loadData(env);
                return json({
                    journals: data.journals.length,
                    publishers: data.publishers.length,
                    hijacked: data.hijacked.length,
                    discontinued: data.discontinued.length,
                    total: data.journals.length + data.publishers.length + data.hijacked.length + data.discontinued.length
                });
            }

            // ---- /api/search ----
            if (path === '/api/search' && method === 'POST') {
                const body = await request.json().catch(() => ({}));
                const query = (body.query || '').trim();
                if (!query) return json({ error: 'query required' }, 400);
                const filterType = body.filterType || 'auto';
                const options = { exactMatch: false, includeHijacked: true, filterType };

                const t0 = Date.now();
                const result = await search(query, env, options);
                const elapsed = Date.now() - t0;

                await logActivity(env, {
                    timestamp: new Date().toISOString(),
                    ip,
                    userAgent: request.headers.get('user-agent') || '',
                    query,
                    inputType: result.detectedType,
                    resultSummary: result.count > 0 ? 'MATCH' : 'NO_MATCH',
                    riskScore: result.count > 0 ? result.matches[0]._score : 0,
                    elapsedMs: elapsed
                });

                return json({
                    ...result,
                    scimago: result.scimago || null,
                    evaluated: result.matches.length > 0 ? result.matches.map(m => ({ ...m, risk: evaluateRisk(m, result.scimago) })) : [],
                    elapsedMs: elapsed
                });
            }

            // ---- /api/sync (admin only) ----
            if (path === '/api/sync' && method === 'POST') {
                const body = await request.json().catch(() => ({}));
                const ok = await verifyAdminToken(env, body.token);
                if (!ok) return json({ error: 'unauthorized' }, 401);

                // Re-fetch all reference data and write to KV
                const t0 = Date.now();
                const [j, p, h] = await Promise.all([
                    fetchText(REF_URLS.journals).then(t => parseCSV(t, 'journal')).catch(() => []),
                    fetchText(REF_URLS.publishers).then(t => parseCSV(t, 'publisher')).catch(() => []),
                    fetchText(REF_URLS.hijacked).then(t => parseCSV(t, 'hijacked')).catch(() => [])
                ]);
                const c = await fetchJSON('https://jurnalcheck.com/cekjurnal-predator.json').catch(() => []);
                const b = await fetchJSON('https://jurnalcheck.com/beallslist-hijacked.json').catch(() => []);
                const s = await fetchJSON(REF_URLS.discontinued).catch(() => []);
                const [safe1, safe2, safe3] = await Promise.all([
                    fetchJSON(REF_URLS.safe_journals).then(d => (d.journals || d || []).map(j => ({
                        name: j.nama || j.name || '',
                        issn: j.e_issn || j.p_issn || j.issn || '',
                        publisher: j.penerbit || j.publisher || '',
                        sinta: j.sinta || null,
                        scopus: j.scopus || null,
                        source: 'CekJurnal + Sinta'
                    }))).catch(() => []),
                    fetchJSON(REF_URLS.safe_scopus).then(d => (d.journals || d || []).map(j => ({
                        name: j.nama || j.name || '',
                        issn: j.e_issn || j.p_issn || j.issn || '',
                        publisher: j.penerbit || j.publisher || '',
                        sinta: j.sinta || null,
                        scopus: j.scopus || null,
                        source: 'Scopus'
                    }))).catch(() => []),
                    fetchJSON(REF_URLS.safe_doaj).then(d => (d.journals || d || []).map(j => ({
                        name: j.nama || j.name || '',
                        issn: j.e_issn || j.p_issn || j.issn || '',
                        publisher: j.penerbit || j.publisher || '',
                        sinta: j.sinta || null,
                        scopus: j.scopus || null,
                        source: 'DOAJ'
                    }))).catch(() => [])
                ]);
                const allSafe = [...safe1, ...safe2, ...safe3];
                const seen = new Set();
                const uniqueSafe = allSafe.filter(j => {
                    const key = `${(j.name||'').toLowerCase().trim()}|${(j.issn||'').trim()}`;
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                });

                await env.JURNAL_DB.put('journals', JSON.stringify(j));
                await env.JURNAL_DB.put('publishers', JSON.stringify(p));
                await env.JURNAL_DB.put('hijacked', JSON.stringify(h));
                await env.JURNAL_DB.put('cekjurnal', JSON.stringify(c));
                await env.JURNAL_DB.put('beall_hijacked', JSON.stringify(b));
                await env.JURNAL_DB.put('scopus_discontinued', JSON.stringify(s));
                await env.JURNAL_DB.put('safe_journals', JSON.stringify(uniqueSafe));

                const elapsed = Date.now() - t0;
                await logActivity(env, { timestamp: new Date().toISOString(), ip, userAgent: request.headers.get('user-agent') || '', query: 'SYNC', inputType: 'admin', resultSummary: 'OK', riskScore: 0, elapsedMs: elapsed });

                return json({ ok: true, counts: { journals: j.length, publishers: p.length, hijacked: h.length, cekjurnal: c.length, beall_hijacked: b.length, scopus_discontinued: s.length, safe_journals: uniqueSafe.length }, elapsedMs: elapsed });
            }

            // ---- /api/admin-check ----
            if (path === '/api/admin-check' && method === 'POST') {
                const body = await request.json().catch(() => ({}));
                const ok = await verifyAdminPass(env, body.password);
                return json({ valid: ok });
            }

            // ---- /api/logs (admin only) ----
            if (path === '/api/logs' && method === 'GET') {
                const token = request.headers.get('x-admin-token');
                if (!await verifyAdminToken(env, token)) return json({ error: 'unauthorized' }, 401);
                const cached = await env.JURNAL_DB.get('activity_logs');
                return json({ logs: cached ? JSON.parse(cached) : [] });
            }

            // ---- /api/set-openalex-key (admin only) ----
            if (path === '/api/set-openalex-key' && method === 'POST') {
                const token = request.headers.get('x-admin-token');
                if (!await verifyAdminToken(env, token)) return json({ error: 'unauthorized' }, 401);
                const body = await request.json().catch(() => ({}));
                const key = (body.apiKey || '').trim();
                if (key) await env.JURNAL_DB.put('openalex_api_key', key);
                else await env.JURNAL_DB.delete('openalex_api_key');
                return json({ ok: true });
            }

            return json({ error: 'not found' }, 404);

        } catch (err) {
            return json({ error: String(err.message || err) }, 500);
        }
    }
};
