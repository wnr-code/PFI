// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookSize} from '../src/components/SolarEclipseBookSize.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('calculates sizes for a table point and clears output on edit',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');
 render(<SolarEclipseBookSize t={x=>x} inputs={{...row,deltaT:69.6,utHours:1/3}} tableRow={row}/>);
 expect(screen.getByLabelText('Z0').value).toBe(String(row.Z0));
 fireEvent.click(screen.getByRole('button',{name:'Hitung ukuran sumbu kitab'}));
 expect(screen.getByText('Ukuran perkiraan pada sumbu')).toBeTruthy();expect(screen.getByText('109.296 km')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Z1'),{target:{value:''}});expect(screen.queryByText('Ukuran perkiraan pada sumbu')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Hitung ukuran sumbu kitab'}));expect(screen.getByRole('alert').textContent).toMatch(/Isi Z0/);
});
