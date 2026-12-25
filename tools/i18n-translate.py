import json, time, urllib.request, urllib.error, re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = Path(__file__).resolve().parent.parent
KEYS = json.loads((ROOT / 'src/i18n/source-strings.json').read_text())
LANGS = ['en','ja','ko','es','fr','ru','vi','id']
SEP = '\n__777__\n'
SEP_RE = re.compile(r'_\s*_\s*777\s*_\s*_')
ENDPOINT = 'https://translate.volcengine.com/crx/translate/v1/'
PARTIAL = Path('/tmp/aiflow-i18n-partial')
PARTIAL.mkdir(parents=True, exist_ok=True)

def prep(text):
    return text.replace('APIFLOW', 'APIFLOW').replace('刀', ' USD').replace('APIFLOW', 'APIFLOW')

def request_batch(texts, tl):
    joined = SEP.join(texts)
    payload = {'text': joined, 'source_language': 'zh', 'target_language': tl}
    data = json.dumps(payload).encode()
    req = urllib.request.Request(ENDPOINT, data=data, headers={
        'User-Agent': 'Mozilla/5.0',
        'Content-Type': 'application/json',
    })
    with urllib.request.urlopen(req, timeout=90) as r:
        obj = json.load(r)
    out = obj.get('translation', '')
    parts = [p.strip() for p in SEP_RE.split(out)]
    if len(parts) != len(texts):
        raise ValueError(f'delimiter mismatch {len(parts)} != {len(texts)}')
    return parts

def translate_chunk(items, tl):
    prepared = [prep(x) for x in items]
    last_err = None
    for attempt in range(4):
        try:
            return request_batch(prepared, tl)
        except Exception as e:
            last_err = e
            wait = 5 * (attempt + 1)
            print(f'retry {tl} attempt {attempt+1} after {wait}s: {str(e)[:100]}', flush=True)
            time.sleep(wait)
    if len(items) > 1:
        mid = len(items) // 2
        return translate_chunk(items[:mid], tl) + translate_chunk(items[mid:], tl)
    raise RuntimeError(f'failed {items[0]!r}: {last_err}')

def make_chunks(keys):
    chunks=[]; cur=[]; size=0
    limit=1600
    for k in keys:
        p = prep(k)
        add = len(p) + len(SEP)
        if cur and size + add > limit:
            chunks.append(cur); cur=[]; size=0
        cur.append(k); size += add
    if cur: chunks.append(cur)
    return chunks

def main():
    import threading
    lock = threading.Lock()
    existing_by_lang = {}
    jobs = []
    for tl in LANGS:
        outfile = PARTIAL / f'{tl}.json'
        existing = json.loads(outfile.read_text()) if outfile.exists() else {}
        existing_by_lang[tl] = existing
        missing = [k for k in KEYS if k not in existing]
        if missing:
            chunks = make_chunks(missing)
            for i, chunk in enumerate(chunks):
                jobs.append((tl, i, len(chunks), chunk))
        print(f'{tl}: existing={len(existing)} missing={len(missing)}', flush=True)
    print('global jobs', len(jobs), flush=True)

    def process(job):
        tl, i, total, chunk = job
        parts = translate_chunk(chunk, tl)
        with lock:
            existing = existing_by_lang[tl]
            for key, translated in zip(chunk, parts):
                if key == '/ 刀':
                    translated = '/ USD'
                elif key == '刀':
                    translated = 'USD'
                elif key == '汇流':
                    translated = 'APIFLOW'
                existing[key] = translated
            outfile = PARTIAL / f'{tl}.json'
            outfile.write_text(json.dumps(existing, ensure_ascii=False, indent=2))
            print(f'{tl}: chunk {i+1}/{total} done ({len(existing)}/{len(KEYS)})', flush=True)

    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(process, job) for job in jobs]
        for fut in as_completed(futs):
            fut.result()

    all_result = {}
    for tl in LANGS:
        outfile = PARTIAL / f'{tl}.json'
        existing = json.loads(outfile.read_text()) if outfile.exists() else {}
        if len(existing) < len(KEYS):
            missing = [k for k in KEYS if k not in existing]
            raise RuntimeError(f'{tl}: still missing {len(missing)} translations')
        all_result[tl] = {
            k: existing.get(k, k).replace('APIFLOW APIFLOW', 'APIFLOW') for k in KEYS
        }
        print(f'{tl}: complete ({len(all_result[tl])})', flush=True)
    (ROOT / 'src/i18n/translations.json').write_text(json.dumps(all_result, ensure_ascii=False, indent=2))
    print('written translations.json', {tl: len(all_result[tl]) for tl in LANGS}, flush=True)

if __name__ == '__main__':
    main()
