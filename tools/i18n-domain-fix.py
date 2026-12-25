import json, time, urllib.request, re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = Path(__file__).resolve().parent.parent
KEYS = json.loads((ROOT / 'src/i18n/source-strings.json').read_text())
LANGS = ['en','ja','ko','es','fr','ru','vi','id']
SEP = '\n__777__\n'
SEP_RE = re.compile(r'_\s*_\s*777\s*_\s*_')
ENDPOINT = 'https://translate.volcengine.com/crx/translate/v1/'
DOMAIN_KEYS = [k for k in KEYS if ('跑付' in k or '号台' in k)]
PARTIAL = Path('/tmp/aiflow-i18n-domain')
PARTIAL.mkdir(parents=True, exist_ok=True)

def prep(text):
    return (text.replace('APIFLOW', 'APIFLOW')
                .replace('跑付号台', 'Paofu station')
                .replace('跑付平台', 'Paofu platform')
                .replace('号台', 'station')
                .replace('跑付', 'Paofu')
                .replace('刀', ' USD')
                .replace('APIFLOW', 'APIFLOW'))

def request_batch(texts, tl):
    joined = SEP.join(prep(x) for x in texts)
    payload = {'text': joined, 'source_language': 'zh', 'target_language': tl}
    req = urllib.request.Request(ENDPOINT, data=json.dumps(payload).encode(), headers={
        'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=90) as r:
        obj = json.load(r)
    parts = [p.strip() for p in SEP_RE.split(obj.get('translation', ''))]
    if len(parts) != len(texts):
        raise ValueError(f'delimiter mismatch {len(parts)} != {len(texts)}')
    return parts

def translate_chunk(items, tl):
    last = None
    for attempt in range(4):
        try:
            return request_batch(items, tl)
        except Exception as e:
            last = e
            time.sleep(5 * (attempt + 1))
    if len(items) > 1:
        mid = len(items) // 2
        return translate_chunk(items[:mid], tl) + translate_chunk(items[mid:], tl)
    raise RuntimeError(f'failed {items[0]!r}: {last}')

def make_chunks(keys):
    chunks=[]; cur=[]; size=0
    for k in keys:
        add = len(prep(k)) + len(SEP)
        if cur and size + add > 1600:
            chunks.append(cur); cur=[]; size=0
        cur.append(k); size += add
    if cur: chunks.append(cur)
    return chunks

def main():
    result = json.loads((ROOT / 'src/i18n/translations.json').read_text())
    print('domain keys', len(DOMAIN_KEYS), flush=True)
    for tl in LANGS:
        outfile = PARTIAL / f'{tl}.json'
        existing = json.loads(outfile.read_text()) if outfile.exists() else {}
        missing = [k for k in DOMAIN_KEYS if k not in existing]
        if missing:
            chunks = make_chunks(missing)
            with ThreadPoolExecutor(max_workers=3) as ex:
                futs = {ex.submit(translate_chunk, chunk, tl): i for i, chunk in enumerate(chunks)}
                for fut in as_completed(futs):
                    i = futs[fut]
                    parts = fut.result()
                    for key, val in zip(chunks[i], parts):
                        existing[key] = val.replace('APIFLOW APIFLOW', 'APIFLOW')
                    outfile.write_text(json.dumps(existing, ensure_ascii=False, indent=2))
                    print(f'{tl}: {len(existing)}/{len(DOMAIN_KEYS)}', flush=True)
        for key, val in existing.items():
            result[tl][key] = val
    (ROOT / 'src/i18n/translations.json').write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print('done', len(result['en']), flush=True)

if __name__ == '__main__':
    main()
