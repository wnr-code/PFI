// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookPath} from '../src/components/SolarEclipseBookPath.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('fills elements, calculates a central-axis candidate, and clears stale output',()=>{
 const tableRow=table.items.find(r=>r.dateTD==='2016-03-09');
 render(<SolarEclipseBookPath t={id=>id} peakValues={{...tableRow,deltaT:'69.6'}} tableRow={tableRow}/>);
 expect(screen.getByLabelText('d0').value).toBe(String(tableRow.d0));
 fireEvent.click(screen.getByRole('button',{name:'Hitung titik sumbu kitab'}));expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
 fireEvent.change(screen.getByLabelText('Jam UT desimal relatif hari TD'),{target:{value:String(1/3)}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung titik sumbu kitab'}));expect(screen.getByText('Titik geometris sumbu kitab')).toBeTruthy();
 expect(screen.getByText('101.72637°')).toBeTruthy();
 expect(screen.getByText('Tinggi rumus kitab')).toBeTruthy();
 expect(screen.getByText('Tinggi alternatif konsisten θ')).toBeTruthy();
 expect(screen.getByText(/Perbedaan sumber: hlm. 92/)).toBeTruthy();
 expect(screen.getByText('14.54287°')).toBeTruthy();
 expect(screen.getByText('14.25308°')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('d0'),{target:{value:'5'}});expect(screen.queryByText('Titik geometris sumbu kitab')).toBeNull();
});
