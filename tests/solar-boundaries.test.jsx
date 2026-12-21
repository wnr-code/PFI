// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookBoundaries} from '../src/components/SolarEclipseBookBoundaries.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('renders four boundary points at one selected instant',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');
 render(<SolarEclipseBookBoundaries t={x=>x} inputs={{...row,deltaT:69.6,utHours:1/3}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung batas pada jam ini'}));
 expect(screen.getByText('Koordinat perkiraan batas')).toBeTruthy();expect(screen.getByText('Sentral utara')).toBeTruthy();expect(screen.getByText('Penumbra selatan')).toBeTruthy();
 expect(screen.getByText(/101\.28661°/)).toBeTruthy();
});
