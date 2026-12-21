// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {LunarEclipseBookContacts} from '../src/components/LunarEclipseBookContacts.jsx';
import table from '../src/lib/data/ad-durrul-lunar-eclipses.json';
afterEach(cleanup);
it('populates table elements, requires coordinates, and clears stale results',()=>{
 const tableRow=table.items.find(r=>r.dateTD==='2015-04-04');
 render(<LunarEclipseBookContacts t={id=>id} peakValues={{...tableRow,deltaT:'69.1'}} tableRow={tableRow}/>);
 expect(screen.getByLabelText('L30').value).toBe('1458.166');
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak Bulan kitab'}));expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
 fireEvent.change(screen.getByLabelText('Lintang lokasi gerhana (°)'),{target:{value:'-7.25'}});
 fireEvent.change(screen.getByLabelText('Bujur lokasi gerhana (°)'),{target:{value:'112.75'}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak Bulan kitab'}));
 expect(screen.getByText('Fase global dan posisi lokasi')).toBeTruthy();expect(screen.getByText('Awal Total')).toBeTruthy();expect(screen.getByText('Tengah')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('dm1'),{target:{value:'0'}});expect(screen.queryByText('Fase global dan posisi lokasi')).toBeNull();
});
