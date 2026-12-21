"""Re-extract available tables in an isolated temp dir; never alter the checkout.
Requires PyMuPDF: PYTHONPATH=... python3 scripts/verify-ad-durrul-tables.py
Checks five general datasets and solar eclipse element pp. 258–314; not independent validation or interpretation of text.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
pdf = root / 'docs/referensi/terjemah-ad-durrul-aniq.pdf'
expected_pdf = '9882edf5532948296307be40eb5cb88f8c2ca0ad2381b623c502ed1818e6a294'
if hashlib.sha256(pdf.read_bytes()).hexdigest() != expected_pdf:
    raise SystemExit('PDF reference hash differs; refusing to verify.')
pairs = [
    ('extract-ad-durrul-hilal.py','ad-durrul-hilal-corrections.json'),
    ('extract-ad-durrul-motion.py','ad-durrul-motion.json'),
    ('extract-ad-durrul-solar-table.py','ad-durrul-solar-daily.json'),
]
with tempfile.TemporaryDirectory(prefix='pfi-ad-durrul-') as folder:
    tmp = Path(folder)
    for path in ('scripts','src/lib/data','docs/referensi'):
        (tmp/path).mkdir(parents=True)
    shutil.copy2(pdf,tmp/'docs/referensi'/pdf.name)
    for script, data in pairs:
        shutil.copy2(root/'scripts'/script,tmp/'scripts'/script)
        subprocess.run([sys.executable,str(tmp/'scripts'/script)],check=True)
        actual = json.loads((tmp/'src/lib/data'/data).read_text())
        existing = json.loads((root/'src/lib/data'/data).read_text())
        if actual != existing:
            raise SystemExit(f'MISMATCH: {data}')
        print(f'MATCH: {data}')
print('Re-extraction matches; this does not independently validate extraction logic.')

# Independently parse the ijtimak year/month tables and signed correction
# cells, and Nurul Qamar values. Retain source numbers rather than refitting.
import re
import pymupdf
book = pymupdf.open(pdf)
ijtima = json.loads((root/'src/lib/data/ad-durrul-ijtima.json').read_text())
number = re.compile(r'-?\d+(?:\.\d+)?$')
def numerical_rows(page):
    result=[]
    for line in book[page-1].get_text(sort=True).splitlines():
        fields=line.split()
        if len(fields)==5 and all(number.fullmatch(x) for x in fields) and '.' in fields[1]:
            result.append((int(fields[0]),[float(x) for x in fields[1:]]))
    return result
for key, pages in [('years',[233,234]), ('yearOffsets',[235])]:
    rows = [row for page in pages for row in numerical_rows(page)]
    expected = {str(k):v for k,v in rows}
    if key == 'yearOffsets': expected['0']=[0,0,0,0]
    if ijtima[key] != expected: raise SystemExit(f'MISMATCH ijtima {key}')
    print(f'MATCH ijtima {key}: {len(expected)} rows')
months=[]
for line in book[235].get_text(sort=True).splitlines():
    fields=line.split()
    if fields and fields[0] in ('Muharram','Safar','Rabiul','Jumadal','Rajab','Syakban','Ramadan','Syawwal','Zulkaidah','Zulhijah') and len(fields)>=5:
        vals=fields[-4:]
        if all(number.fullmatch(x) for x in vals): months.append([float(x) for x in vals])
if len(months)!=12 or ijtima['months']!=months: raise SystemExit('MISMATCH ijtima months')
print('MATCH ijtima months: 12 rows')
corrections=[]
for page in range(236,241):
    blocks=book[page-1].get_text('blocks')
    headers=sorted((b for b in blocks if b[0]<65 and re.fullmatch(r'(?:0|30|60|90|120|150)\s*[+-]',b[4].strip())),key=lambda b:b[1])
    assert len(headers) in (6,12), (page,len(headers))
    for start in range(0,len(headers),6):
        values=[None]*361
        for header in headers[start:start+6]:
            base,sign=re.fullmatch(r'(\d+)\s*([+-])',header[4].strip()).groups()
            base=int(base); y=(header[1]+header[3])/2
            right=[b for b in blocks if b[0]>header[0]+400 and abs((b[1]+b[3])/2-y)<8 and re.fullmatch(r'\d+\s*[+-]',b[4].strip())]
            assert len(right)==1
            rightbase,rightsign=re.fullmatch(r'(\d+)\s*([+-])',right[0][4].strip()).groups()
            assert int(rightbase)==330-base
            cells=sorted((b for b in blocks if header[0]+9<b[0]<header[0]+408 and abs((b[1]+b[3])/2-y)<8 and re.fullmatch(r'\d+\.\d+',b[4].strip())),key=lambda b:b[0])
            assert len(cells)==31,(page,base,len(cells))
            for index,cell in enumerate(cells):
                magnitude=float(cell[4].strip())
                for angle,marker in ((base+index,sign),(360-base-index,rightsign)):
                    value=magnitude if marker=='+' else -magnitude
                    if values[angle] is not None and values[angle]!=value: raise ValueError((page,angle,values[angle],value))
                    values[angle]=value
        assert all(v is not None for v in values)
        corrections.append(values)
if len(corrections)!=8 or corrections!=ijtima['corrections']: raise SystemExit('MISMATCH ijtima corrections')
print('MATCH ijtima corrections: 8 × 361 entries')
text=book[264].get_text().split('Tabel Nurul Qamar diambil dengan dalil (i)',1)[1]
values=[float(x) for x in re.findall(r'(\d+\.\d+)\s*%',text)]
assert len(values)==186
nurul=[None]*181
for row,base in enumerate([150,120,90,60,30,0]):
    for index,value in enumerate(values[row*31:(row+1)*31]):
        angle=base+index
        if nurul[angle] is not None and nurul[angle]!=value: raise ValueError(('Nurul overlap',angle))
        nurul[angle]=value
if nurul!=json.loads((root/'src/lib/data/ad-durrul-nurul-qamar.json').read_text())['percent']: raise SystemExit('MISMATCH Nurul Qamar')
print('MATCH Nurul Qamar: 181 entries')

# Solar eclipse table pp. 260–314: compare an isolated stdout extraction.
raw=subprocess.run([sys.executable,str(root/'scripts/extract-ad-durrul-solar-eclipses.py')],check=True,capture_output=True,text=True).stdout
solar=json.loads(raw)
if solar!=json.loads((root/'src/lib/data/ad-durrul-solar-eclipses.json').read_text()): raise SystemExit('MISMATCH solar eclipse elements')
print(f"MATCH solar eclipse elements: {len(solar['items'])} rows (pp. 260–314)")

raw=subprocess.run([sys.executable,str(root/'scripts/extract-ad-durrul-solar-eclipses.py'),'--historical'],check=True,capture_output=True,text=True).stdout
historical=json.loads(raw)
if historical!=json.loads((root/'src/lib/data/ad-durrul-solar-eclipses-historical.json').read_text()): raise SystemExit('MISMATCH historical solar eclipse elements')
print(f"MATCH historical solar eclipse elements: {len(historical['items'])} rows (pp. 258–259); calendar convention not verified")

raw=subprocess.run([sys.executable,str(root/'scripts/extract-ad-durrul-lunar-eclipses.py')],check=True,capture_output=True,text=True).stdout
lunar=json.loads(raw)
if lunar!=json.loads((root/'src/lib/data/ad-durrul-lunar-eclipses.json').read_text()): raise SystemExit('MISMATCH lunar eclipse elements')
print(f"MATCH lunar eclipse elements: {len(lunar['items'])} rows (pp. 316–350); not independent validation")
