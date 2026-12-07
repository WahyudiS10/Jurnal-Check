#!/usr/bin/env node
/**
 * scripts/sync-data.mjs
 *
 * Push data referensi JSON (cekjurnal-predator.json, beallslist-hijacked.json,
 * scopus-discontinued.json) ke Cloudflare KV.
 *
 * Prasyarat:
 *   - wrangler sudah login (npx wrangler login)
 *   - KV namespace sudah dibuat dan ID-nya terisi di wrangler.toml
 *
 * Cara pakai:
 *   node scripts/sync-data.mjs
 *
 * Setelah script ini, Worker akan membaca data dari KV saat request pertama
 * dan tidak perlu fetch ulang ke GitHub Pages.
 */

import { readFileSync, existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)));

// Files JSON yang harus disimpan di KV
const KV_KEYS = [
    { key: 'cekjurnal',          file: 'cekjurnal-predator.json',      origin: 'cekjurnal.id' },
    { key: 'beall_hijacked',     file: 'beallslist-hijacked.json',     origin: "beallslist.net" },
    { key: 'scopus_discontinued',file: 'scopus-discontinued.json',     origin: 'scopus' },
];

// CSV di-fetch langsung dari GitHub oleh Worker saat /api/sync, jadi tidak perlu sync ke KV.
// Tapi untuk kecepatan, cache juga di sini:
const CSV_KEYS = [
    { key: 'journals',   url: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/journals.csv' },
    { key: 'publishers', url: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/publishers.csv' },
    { key: 'hijacked',   url: 'https://raw.githubusercontent.com/stop-predatory-journals/stop-predatory-journals.github.io/master/_data/hijacked.csv' },
];

function cmd(args) {
    console.log('$', args.join(' '));
    const shellCmd = args.map(a => (a.includes(' ') ? `"${a}"` : a)).join(' ');
    execSync(shellCmd, { stdio: 'inherit', cwd: ROOT, shell: '/bin/bash' });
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

async function main() {
    console.log('=== JurnalCheck KV Sync ===\n');

    // 1. Sync JSON files
    for (const item of KV_KEYS) {
        const path = join(ROOT, item.file);
        if (!existsSync(path)) {
            console.warn(`[SKIP] ${item.file} not found`);
            continue;
        }
        const content = readFileSync(path, 'utf8');
        const size = (content.length / 1024 / 1024).toFixed(2);
        console.log(`[JSON] ${item.file} -> kv:${item.key} (${size} MB)`);
        cmd([
            'npx', 'wrangler', 'kv', 'key', 'put', item.key,
            `--path=${path}`,
            `--remote=true`,
            `--binding=JURNAL_DB`,
            `--preview=false`,
        ]);
    }

    // 2. CSV -> JSON -> KV
    for (const item of CSV_KEYS) {
        try {
            const res = await fetch(item.url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            const type = item.key === 'journals' ? 'journal' : item.key === 'publishers' ? 'publisher' : 'hijacked';
            const parsed = parseCSV(text, type);
            const jsonStr = JSON.stringify(parsed);
            const tmp = join(ROOT, `tmp-${item.key}.json`);
            writeFileSync(tmp, jsonStr);
            console.log(`[CSV] ${item.key} -> kv:${item.key} (${(jsonStr.length/1024/1024).toFixed(2)} MB, ${parsed.length} rows)`);
            cmd([
                'npx', 'wrangler', 'kv', 'key', 'put', item.key,
                `--path=${tmp}`,
                `--remote=true`,
                `--binding=JURNAL_DB`,
                `--preview=false`,
            ]);
            unlinkSync(tmp);
        } catch (e) {
            console.error(`[FAIL] ${item.key}: ${e.message}`);
        }
    }

    console.log('\n=== Done ===');
}

main().catch(e => { console.error(e); process.exit(1); });
