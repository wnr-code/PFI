"""Transcribe book motion tables printed pp. 237–245. Requires PyMuPDF."""
from pathlib import Path
import json, re
import pymupdf
root = Path(__file__).resolve().parents[1]
pdf = pymupdf.open(root/'docs/referensi/terjemah-ad-durrul-aniq.pdf')
number = re.compile(r'^-?\d+(?:\.\d+)?$')
def rows(page, columns):
    out = []
    for line in pdf[page-1].get_text(sort=True).splitlines():
        cells = line.split()
        if len(cells)==columns and all(number.fullmatch(cell) for cell in cells):
            out.append([float(v) if '.' in v else int(v) for v in cells])
    return out
major = rows(246,12)+rows(247,12)
offsets = rows(248,12)
monthday = rows(249,12)
page250 = rows(250,12)
hour = rows(250,8)
minutes = rows(251,8)+rows(252,8)
seconds = rows(253,8)+rows(254,8)
print('row counts:',*[len(x) for x in (major,offsets,monthday,page250,hour,minutes,seconds)])
assert [len(x) for x in (major,offsets,monthday,page250,hour,minutes,seconds)] == [67,31,34,8,25,61,61]
months, days = monthday[:12], monthday[12:]+page250
assert [r[0] for r in major] == list(range(-180,1801,30))
assert [r[0] for r in offsets] == list(range(31))
assert [r[0] for r in months] == list(range(1,13))
assert [r[0] for r in days] == list(range(1,31))
assert [r[0] for r in hour] == list(range(25))
assert [r[0] for r in minutes] == list(range(61))
assert [r[0] for r in seconds] == list(range(61))
full_fields=['alamah','h','p','S','m','M','A','N','D','O','ST']
time_fields=['S','m','M','A','N','D','ST']
def to_map(table, fields):
    return {str(row[0]): dict(zip(fields,row[1:])) for row in table}
obj={'source':'Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 237–245; epoch Sampang',
     'majmuah':to_map(major,full_fields),'mabsuthah':to_map(offsets,full_fields),
     'months':to_map(months,full_fields),'days':to_map(days,full_fields),
     'hours':to_map(hour,time_fields),'minutes':to_map(minutes,time_fields),'seconds':to_map(seconds,time_fields)}
(root/'src/lib/data/ad-durrul-motion.json').write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
