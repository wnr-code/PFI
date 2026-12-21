"""Transcribe degree-grid correction tables from the repository PDF.
Requires PyMuPDF. Printed pages 246–256 (PDF pages 255–265).
No coefficient fitting: preserve every printed number and sign.
"""
import json
import re
from pathlib import Path
import pymupdf

root = Path(__file__).resolve().parents[1]
pdf = pymupdf.open(root / 'docs/referensi/terjemah-ad-durrul-aniq.pdf')
series = [('S1','S2'), ('R1','R2'), ('M1','M2'), ('M3','M4'),
          ('M5','M6'), ('M7','M8'), ('M9','B1'), ('B2','B3'),
          ('B4','r1'), ('r2','r3'), ('r4',)]
result = {}
for page_index, names in enumerate(series, start=254):
    blocks = pdf[page_index].get_text('blocks')
    headers = sorted((b for b in blocks if b[0] < 65 and
                      re.fullmatch(r'(?:0|30|60|90|120|150)\s*[+-]', b[4].strip())), key=lambda b: b[1])
    assert len(headers) == 6 * len(names), (page_index + 1, len(headers))
    for i, name in enumerate(names):
        values = [None] * 361
        for header in headers[6*i:6*i+6]:
            base, sign = re.fullmatch(r'(\d+)\s*([+-])', header[4].strip()).groups()
            base = int(base)
            y = (header[1] + header[3]) / 2
            right = [b for b in blocks if b[0] > header[0] + 400 and
                     abs((b[1]+b[3])/2-y) < 8 and re.fullmatch(r'\d+\s*[+-]', b[4].strip())]
            assert len(right) == 1, (name, base, len(right))
            right_base, right_sign = re.fullmatch(r'(\d+)\s*([+-])', right[0][4].strip()).groups()
            assert int(right_base) == 330 - base
            cells = sorted((b for b in blocks if header[0]+9 < b[0] < header[0]+408 and
                            abs((b[1]+b[3])/2-y) < 8 and re.fullmatch(r'\d+\.\d+', b[4].strip())), key=lambda b: b[0])
            assert len(cells) == 31, (name, base, len(cells))
            for j, cell in enumerate(cells):
                magnitude = float(cell[4].strip())
                for angle, marker in ((base+j, sign), (360-base-j, right_sign)):
                    value = magnitude if marker == '+' else -magnitude
                    if values[angle] is not None:
                        assert abs(values[angle] - value) < 1e-9, (name, angle, values[angle], value)
                    values[angle] = value
        assert all(x is not None for x in values), name
        result[name] = values
out = {'source':'Terjemah Ad-Durrul Aniq Kemenag 2025, hlm. 246–256',
       'units':{'S1':'degrees','S2':'degrees','R1':'AU','R2':'AU',
                'M':'degrees','B':'degrees','r':'km'}, 'tables':result}
(root / 'src/lib/data/ad-durrul-hilal-corrections.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',',':'))+'\n')
print('Transcribed', len(result), 'tables; 361 values each')
