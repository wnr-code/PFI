// @vitest-environment happy-dom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MoonPhaseExplorer} from '../src/components/MoonPhaseExplorer.jsx';
import {SITES,lunar} from '../src/lib/astro.js';
const t=(id)=>id;
afterEach(cleanup);

it('switches between live and calculated waxing and waning gibbous simulation',()=>{
 const now=new Date('2026-11-09T14:15:00Z'),site=SITES[0];
 render(<MoonPhaseExplorer now={now} liveMoon={lunar(now)} loc={site} lang="id" t={t}/>);
 expect(screen.getByText('Bulan Baru')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Simulasi'}));
 fireEvent.change(screen.getByLabelText('Tanggal'),{target:{value:'2026-11-18'}});
 fireEvent.change(screen.getByLabelText('Waktu'),{target:{value:'21:15'}});
 expect(screen.getByText('Cembung Awal')).toBeTruthy();
 expect(screen.getByText(/60\.9% permukaan/)).toBeTruthy();
 const waxing=screen.getByRole('img',{name:/60\.9%/});
 expect(within(waxing).getByTestId('moon-illuminated-shape').parentElement.getAttribute('transform')).toBe(null);
 fireEvent.change(screen.getByLabelText('Tanggal'),{target:{value:'2026-11-27'}});
 expect(screen.getByText('Cembung Akhir')).toBeTruthy();
 expect(screen.getByText(/87\.3% permukaan/)).toBeTruthy();
 const waning=screen.getByRole('img',{name:/87\.3%/});
 expect(within(waning).getByTestId('moon-illuminated-shape').parentElement.getAttribute('transform')).toBe('scale(-1 1)');
 fireEvent.change(screen.getByLabelText('Tanggal'),{target:{value:''}});
 expect(screen.getByRole('alert').textContent).toMatch(/Periksa tanggal/);
 expect(screen.queryByText('Cembung Akhir')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Kembali live'}));
 expect(screen.getByText('Bulan Baru')).toBeTruthy();
 expect(screen.queryByRole('alert')).toBeNull();
 expect(screen.getByText(/Dihitung dari jam perangkat/)).toBeTruthy();
});

it('updates live when the device-clock instant changes',()=>{
 const a=new Date('2026-11-09T14:15:00Z'),b=new Date('2026-11-18T14:15:00Z');
 const {rerender}=render(<MoonPhaseExplorer now={a} liveMoon={lunar(a)} loc={SITES[0]} lang="id" t={t}/>);
 expect(screen.getByText('Bulan Baru')).toBeTruthy();
 rerender(<MoonPhaseExplorer now={b} liveMoon={lunar(b)} loc={SITES[0]} lang="id" t={t}/>);
 expect(screen.getByText('Cembung Awal')).toBeTruthy();
});
