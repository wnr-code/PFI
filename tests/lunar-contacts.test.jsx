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
 fireEvent.change(screen.getByLabelText('L30'),{target:{value:'1400'}});expect(screen.queryByText('Fase global dan posisi lokasi')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak Bulan kitab'}));
 expect(screen.getByRole('alert').textContent).toMatch(/L3 tidak konsisten/);
 expect(screen.queryByText('Fase global dan posisi lokasi')).toBeNull();
});

it('reports a contradictory totality boundary rather than displaying incompatible contacts',()=>{
 const row=table.items.find(r=>r.dateTD==='2015-04-04');
 const n2=row.x1**2+row.y1**2,T=-(row.x0*row.x1+row.y0*row.y1)/n2;
 const m=Math.hypot(row.x0+row.x1*T,row.y0+row.y1*T),L2=row.L20+row.L21*T;
 const Sc0=(L2-(m+.0005))/2-row.Sc1*T,L30=m-.0005-row.L31*T;
 const source={...row,Sc0,L30};
 render(<LunarEclipseBookContacts t={id=>id} peakValues={{...source,deltaT:'69.1'}} tableRow={source}/>);
 fireEvent.change(screen.getByLabelText('Lintang lokasi gerhana (°)'),{target:{value:'-7.25'}});
 fireEvent.change(screen.getByLabelText('Bujur lokasi gerhana (°)'),{target:{value:'112.75'}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak Bulan kitab'}));
 expect(screen.getByRole('alert').textContent).toMatch(/Jenis magnitudo dan batas kontak total bertentangan/);
 expect(screen.queryByText('Fase global dan posisi lokasi')).toBeNull();
});

it('shows an undefined azimuth at a geographic pole without hiding contact heights',()=>{
 const row=table.items.find(r=>r.dateTD==='2015-04-04');
 render(<LunarEclipseBookContacts t={id=>id} peakValues={{...row,deltaT:'69.1'}} tableRow={row}/>);
 fireEvent.change(screen.getByLabelText('Lintang lokasi gerhana (°)'),{target:{value:'90'}});
 fireEvent.change(screen.getByLabelText('Bujur lokasi gerhana (°)'),{target:{value:'0'}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak Bulan kitab'}));
 const midpoint=screen.getByText('Tengah').closest('tr');
 expect(midpoint.cells[2].textContent).toMatch(/°/);
 expect(midpoint.cells[3].textContent).toBe('—');
 expect(screen.getByText(/Azimut tepat di kutub geografis/)).toBeTruthy();
});
