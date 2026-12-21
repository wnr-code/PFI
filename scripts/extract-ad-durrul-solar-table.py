"""Transcribe the book's printed daily declination and equation of time.
Printed pp. 235–236 (PDF 244–245). Requires PyMuPDF.
The table is a fixed month/day reference, not a year-specific ephemeris.
"""
import json, re
from pathlib import Path
import pymupdf
root=Path(__file__).resolve().parents[1]
pdf=pymupdf.open(root/'docs/referensi/terjemah-ad-durrul-aniq.pdf')
pattern=re.compile(r'^(-?)(?:(\d+)°\s*)?(\d+)\'\s*(\d+(?:\.\d+)?)"$')
months={}
for page in (244,245):
    blocks=pdf[page-1].get_text('blocks')
    headers=sorted((b for b in blocks if b[4].strip() in ('Tdl Wkt','Deklinasi')),key=lambda b:b[1])
    assert len(headers)==12
    for index in range(6):
        month=(6-index) if page==244 else (12-index)
        series=[]
        for header in headers[index*2:index*2+2]:
            cells=sorted((b for b in blocks if 86<b[0]<482 and abs(b[1]-header[1])<8 and "'" in b[4]),key=lambda b:b[0])
            values=[]
            for cell in cells:
                match=pattern.fullmatch(cell[4].strip())
                assert match, (page,month,header[4],cell[4])
                sign,degrees,minutes,seconds=match.groups()
                value=(int(degrees or 0)*3600+int(minutes)*60+float(seconds))*(-1 if sign else 1)
                values.append(round(value,2))
            series.append(values)
        assert len(series[0])==len(series[1]), (page,month)
        assert len(series[0]) == ([31,29,31,30,31,30,31,31,30,31,30,31][month-1]),month
        months[str(month)]={'equationSeconds':series[0], 'declinationArcseconds':series[1]}
assert len(months)==12
out={'source':'Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 235–236; tabel tanggal tetap tanpa tahun','months':months}
(root/'src/lib/data/ad-durrul-solar-daily.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('Transcribed 12 months; 366 entries')
