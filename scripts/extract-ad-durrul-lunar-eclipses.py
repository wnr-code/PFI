"""Extract the book's printed lunar eclipse elements, pp. 316–350.
Requires PyMuPDF. Output JSON to stdout; dates and values are as printed,
not independent astronomical validation or confirmation of calendar system.
"""
import datetime
import json
from pathlib import Path
import re
import sys
import pymupdf

pdf = pymupdf.open(Path(__file__).resolve().parents[1] / 'docs/referensi/terjemah-ad-durrul-aniq.pdf')
top = re.compile(r'^\s*(\d{1,2})\s+(\d{1,4})\s+(\d{1,2})\s+(.+)$')
bottom = re.compile(r'^\s*(\d{1,2})\s+(\d{1,2})\s+(\d{3,4})\s+([NPT])\s+(.+)$')
# Some cells touch; one row on p. 332 has 2 or 3 decimal places as printed.
decimal = re.compile(r'-?\d+\.\d{2,4}')
keys0=['x0','y0','L10','L20','L30','Sc0','M0','dm0']
keys1=['x1','y1','L11','L21','L31','Sc1','M1','dm1']
items=[]
for page in range(325,360):
    lines=pdf[page-1].get_text(sort=True).splitlines()
    count=0
    for i,line in enumerate(lines):
        a=top.match(line)
        if not a: continue
        aa=decimal.findall(a.group(4))
        if len(aa)!=8: continue
        b=bottom.match(lines[i+1] if i+1<len(lines) else '')
        if not b: raise ValueError(('missing bottom row',page,line))
        bb=decimal.findall(b.group(5))
        if len(bb)!=8: raise ValueError(('missing elements',page,line,bb))
        month,year,td=map(int,a.groups()[:3]); day,gm,gy=map(int,b.groups()[:3])
        if not (1<=month<=12 and 0<=td<=24): raise ValueError(('invalid month/TD',page,line))
        if gy>=1583:
            date=datetime.date(gy,gm,day).isoformat()
        else:
            if not (1<=gm<=12 and 1<=day<=31): raise ValueError(('invalid historical date',page,line))
            date=f'{gy:04d}-{gm:02d}-{day:02d}'
        values=dict(zip(keys0+keys1,map(float,aa+bb)))
        if not (0<values['L30']<values['L20']<values['L10'] and values['Sc0']>0 and 0<values['x1']<3000 and 0<=values['M0']<360 and 14<values['M1']<15): raise ValueError(('out of bounds',page,date,values))
        items.append({'dateTD':date,'hijriYear':year,'hijriMonth':month,'TD':td,'kind':b.group(4),'printedPage':page-9,**values})
        count+=1
    if count!=(23 if page==359 else 25): raise ValueError(('unexpected row count',page,count))
dates=[row['dateTD'] for row in items]
if len(set(dates))!=len(dates) or dates!=sorted(dates): raise ValueError('Duplicate or unordered printed dates')
json.dump({'source':'Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 316–350; elemen gerhana Bulan','items':items},sys.stdout,ensure_ascii=False,separators=(',',':'))
sys.stdout.write('\n')
