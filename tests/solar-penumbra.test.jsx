// @vitest-environment happy-dom
import React from 'react';import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {SolarEclipseBookPenumbral} from '../src/components/SolarEclipseBookPenumbral.jsx';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json';
afterEach(cleanup);
it('fills elements and calculates global penumbral times with relative day',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');
 render(<SolarEclipseBookPenumbral t={x=>x} peakValues={{...row,deltaT:'69.6'}} tableRow={row}/>);
 fireEvent.click(screen.getByRole('button',{name:'Hitung penumbra global kitab'}));
 expect(screen.getByText('Perkiraan penumbra global')).toBeTruthy();expect(screen.getByText(/23:19:18\.9[45] UT · hari relatif TD -1/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText('d0 penumbra'),{target:{value:''}});expect(screen.queryByText('Perkiraan penumbra global')).toBeNull();
});
