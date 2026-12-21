// @vitest-environment happy-dom
import React from 'react';import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookLocalContacts} from '../src/components/SolarEclipseBookLocalContacts.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('displays conditional contacts including previous UT day and omits central phase for partial case',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');render(<SolarEclipseBookLocalContacts t={x=>x} inputs={{...row,deltaT:69.6,latitude:-7.2,longitude:113.25,P1:-.124498,P2:.992146}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung kontak lokal kitab'}));
 expect(screen.getByText('Kontak lokal bersyarat')).toBeTruthy();expect(screen.getByText(/23:21:32\.36 UT · hari relatif TD -1/)).toBeTruthy();
 expect(screen.getAllByText('Tidak dihitung / batas')).toHaveLength(2);
});
