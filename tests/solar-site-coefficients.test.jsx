// @vitest-environment happy-dom
import React from 'react';import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookLocal} from '../src/components/SolarEclipseBookLocal.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('interpolates supplied table rows, fills peak, and clears derived values on change',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');render(<SolarEclipseBookLocal t={x=>x} peakValues={{...row,deltaT:'69.6'}} tableRow={row}/>);
 const entries=[['Lintang lokasi puncak (°)','-7.2'],['Bujur lokasi puncak (°)','113.25'],['Elevasi koefisien (m)','0'],['Lintang tabel bawah (° mutlak)','7'],['Lintang tabel atas (° mutlak)','8'],['P1 tabel bawah (positif)','.12106'],['P1 tabel atas (positif)','.13825'],['P2 tabel bawah','.99260'],['P2 tabel atas','.99033']];
 for(const [label,value] of entries)fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Interpolasi dan isi koefisien'}));
 expect(Number(screen.getByLabelText('Koefisien P′1 manual').value)).toBeCloseTo(-.124498,9);expect(Number(screen.getByLabelText('Koefisien P′2 manual').value)).toBeCloseTo(.992146,9);
 fireEvent.click(screen.getByRole('button',{name:'Hitung perkiraan puncak lokal kitab'}));expect(screen.getByText('Perkiraan puncak lokal bersyarat')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Elevasi koefisien (m)'),{target:{value:'1'}});expect(screen.queryByText('Perkiraan puncak lokal bersyarat')).toBeNull();expect(screen.getByLabelText('Koefisien P′1 manual').value).toBe('');
 fireEvent.click(screen.getByRole('button',{name:'Interpolasi dan isi koefisien'}));
 fireEvent.change(screen.getByLabelText('Koefisien P′1 manual'),{target:{value:'-.125'}});
 expect(screen.getByLabelText('Koefisien P′2 manual').value).toBe('');
 fireEvent.click(screen.getByRole('button',{name:'Interpolasi dan isi koefisien'}));
 fireEvent.change(screen.getByLabelText('Lintang lokasi puncak (°)'),{target:{value:'-7.3'}});expect(screen.getByLabelText('Koefisien P′2 manual').value).toBe('');
});
