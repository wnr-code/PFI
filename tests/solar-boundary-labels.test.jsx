// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookBoundaries} from '../src/components/SolarEclipseBookBoundaries.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('warns when book boundary labels do not match latitude ordering',()=>{
 const row=table.items.find(x=>x.dateTD==='2021-12-04');
 render(<SolarEclipseBookBoundaries t={id=>id} inputs={{...row,deltaT:70,utHours:row.TD}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung batas pada jam ini'}));
 expect(screen.getByRole('note').textContent).toMatch(/lintang cabang “utara” lebih rendah/);
 expect(screen.getByText('Sentral utara').nextSibling.textContent).toContain('-78.70445');
 expect(screen.getByText('Sentral selatan').nextSibling.textContent).toContain('-70.76981');
});
it('does not warn for a book example with latitude ordered branches',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');
 render(<SolarEclipseBookBoundaries t={id=>id} inputs={{...row,deltaT:69.6,utHours:1/3}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung batas pada jam ini'}));
 expect(screen.queryByRole('note')).toBeNull();
});
