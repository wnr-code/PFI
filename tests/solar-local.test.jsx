// @vitest-environment happy-dom
import React from 'react';import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookLocal} from '../src/components/SolarEclipseBookLocal.jsx';
import data from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('requires site and manual coefficients, calculates and invalidates the result',()=>{
 const row=data.items.find(x=>x.dateTD==='2016-03-09');render(<SolarEclipseBookLocal t={x=>x} peakValues={{...row,deltaT:'69.6'}} tableRow={row}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung perkiraan puncak lokal kitab'}));expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
 for(const [label,value] of [['Lintang lokasi puncak (°)','-7.2'],['Bujur lokasi puncak (°)','113.25'],['Koefisien P′1 manual','-.124498'],['Koefisien P′2 manual','.992146']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung perkiraan puncak lokal kitab'}));
 expect(screen.getByText('Perkiraan puncak lokal bersyarat')).toBeTruthy();expect(screen.getByText(/00:26:22.70/)).toBeTruthy();expect(screen.getByText('Jenis lokal bersyarat')).toBeTruthy();expect(screen.getByText('Sebagian')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Koefisien P′1 manual'),{target:{value:'0'}});expect(screen.queryByText('Perkiraan puncak lokal bersyarat')).toBeNull();
});

it('invalidates manually entered coefficients when latitude changes',()=>{
 const row=data.items.find(x=>x.dateTD==='2016-03-09');render(<SolarEclipseBookLocal t={x=>x} peakValues={{...row,deltaT:'69.6'}} tableRow={row}/>);
 for(const [label,value] of [['Lintang lokasi puncak (°)','-7.2'],['Bujur lokasi puncak (°)','113.25'],['Koefisien P′1 manual','-.124498'],['Koefisien P′2 manual','.992146']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.change(screen.getByLabelText('Lintang lokasi puncak (°)'),{target:{value:'-8'}});
 expect(screen.getByLabelText('Koefisien P′1 manual').value).toBe('');
 expect(screen.getByLabelText('Koefisien P′2 manual').value).toBe('');
 fireEvent.click(screen.getByRole('button',{name:'Hitung perkiraan puncak lokal kitab'}));
 expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
});
