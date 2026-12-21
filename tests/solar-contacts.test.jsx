// @vitest-environment happy-dom
import React from 'react';import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookContacts} from '../src/components/SolarEclipseBookContacts.jsx';
import data from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('requires an explicit hybrid assumption and clears stale output after change',()=>{
 const row=data.items.find(x=>x.dateTD==='2023-04-20');render(<SolarEclipseBookContacts t={x=>x} peakValues={{...row,deltaT:'73.5'}} tableRow={row}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung kandidat kontak global'}));expect(screen.getByRole('alert').textContent).toMatch(/pilih asumsi/);
 fireEvent.change(screen.getByLabelText('Asumsi koreksi'),{target:{value:'hybrid'}});fireEvent.click(screen.getByRole('button',{name:'Hitung kandidat kontak global'}));
 expect(screen.getByText('Kandidat bersyarat, bukan penentuan gerhana')).toBeTruthy();expect(screen.getByText(/02:36:33\.71 UT/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Asumsi koreksi'),{target:{value:'nonhybrid'}});expect(screen.queryByText('Kandidat bersyarat, bukan penentuan gerhana')).toBeNull();
});
