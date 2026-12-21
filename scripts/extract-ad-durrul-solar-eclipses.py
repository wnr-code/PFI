"""Extract published solar eclipse elements, printed pages 260–314.

Requires PyMuPDF. Use --historical for printed pages 258–259 (the calendar convention is not inferred). A/B/etc. are preserved as printed;
ΔT is not in these tables and must be supplied separately. Output to stdout.
"""
import datetime
import json
from pathlib import Path
import re
import sys
import pymupdf

root=Path(__file__).resolve().parents[1]
pdf=pymupdf.open(root/'docs/referensi/terjemah-ad-durrul-aniq.pdf')
# Fixed five-decimal cells may touch, e.g. -16.03495146.49738.
historical = sys.argv[1:] == ['--historical']
if sys.argv[1:] not in ([], ['--historical']): raise SystemExit('Usage: extract-ad-durrul-solar-eclipses.py [--historical]')
head=re.compile(r'^\s*(\d{1,2})\s+(\d{1,4})\s+(\d{1,2})\s+(\d{1,2})\s+(\d{3,4})\s+(\d{1,2})\s+(rt|t|r|p)\s+(.*)$')
decimal=re.compile(r'-?\d+\.\d{5}')
keys0=['A0','B0','d0','W0','R0','S0','Z0']
keys1=['A1','B1','d1','W1','R1','S1','Z1']
items=[]
for page in (range(267,269) if historical else range(269,324)):
    lines=pdf[page-1].get_text(sort=True).splitlines()
    page_count=0
    for index,line in enumerate(lines):
        match=head.match(line)
        if not match: continue
        month,year,day,gm,gy,td,kind=match.groups()[:7]
        top=decimal.findall(match.group(8))
        bottom=decimal.findall(lines[index+1] if index+1<len(lines) else '')
        if len(top)!=7 or len(bottom)!=7: raise ValueError((page,index,top,bottom))
        month,year,day,gm,gy,td=map(int,(month,year,day,gm,gy,td))
        # Preserve historical printed date without assuming Julian or Gregorian.
        if historical:
            if not (1<=gm<=12 and 1<=day<=31): raise ValueError(('invalid printed date',gy,gm,day))
            date=f'{gy:04d}-{gm:02d}-{day:02d}'
        else:
            date=datetime.date(gy,gm,day).isoformat()
        if not (1<=month<=12 and 0<=td<=24): raise ValueError((page,date,month,td))
        values=dict(zip(keys0+keys1,map(float,top+bottom)))
        if not (abs(values['A0'])<2 and abs(values['B0'])<2 and abs(values['d0'])<25 and 0<=values['W0']<360 and .4<values['R0']<.7 and abs(values['S0'])<.1 and 0<values['Z0']<.01 and 0<values['A1']<1 and abs(values['B1'])<1 and 14<values['W1']<16):
            raise ValueError(('element outside sanity bounds',page,date,values))
        items.append({'dateTD':date,'hijriYear':year,'hijriMonth':month,'TD':td,'kind':kind,'printedPage':page-9,**values})
        page_count+=1
    if page_count!=25: raise ValueError(('unexpected row count',page,page_count))
dates=[x['dateTD'] for x in items]
if len(set(dates))!=len(dates) or dates!=sorted(dates): raise ValueError('Dates are duplicated or not ascending.')
obj={'source':('Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 258–259; elemen gerhana Matahari; kalender tanggal belum dipastikan' if historical else 'Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 260–314; elemen gerhana Matahari'),'items':items}
json.dump(obj,sys.stdout,ensure_ascii=False,separators=(',',':'))
sys.stdout.write('\n')
