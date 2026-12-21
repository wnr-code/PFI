// @vitest-environment happy-dom
import React from 'react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
const locale=vi.hoisted(()=>({language:'id'}));
vi.mock('../src/state.jsx',()=>({usePFI:()=>({t:(id,en)=>locale.language==='en'?en:id})}));
import Glossary from '../src/components/Glossary.jsx';
afterEach(()=>{cleanup();locale.language='id';});
describe('glossary coverage and search',()=>{
 it('has unique entries for important concepts used by the application',()=>{
  const {container}=render(<Glossary/>);const names=[...container.querySelectorAll('.glossary-item summary')].map(x=>x.textContent);
  expect(names.length).toBeGreaterThanOrEqual(59);expect(new Set(names).size).toBe(names.length);
  for (const name of ['Paralaks','Refraksi atmosfer','Semidiameter','Geosentris','Toposentris','Ghurub','Muktsul hilal','Nurul Hilal','ΔT / Delta T','Kalender Umm al-Qura','Gerhana Matahari','Gerhana Bulan','Umbra','Penumbra','Magnitudo gerhana','Kontak gerhana','Kiblat','Waktu salat','Subuh dan fajar','Syafak dan Isya','Kulminasi dan Zuhur','Ihtiyat waktu salat','Model hibrida']) expect(names).toContain(name);
 });
 it.each([['asensio','Right ascension'],['deklinasi','Declination'],['efemeris','Ephemeris'],['delta t','ΔT / Delta T'],['ΔT','ΔT / Delta T'],['horizon dip','Kerendahan ufuk (dip)'],['mag u','Magnitudo gerhana']])('finds %s using terms or aliases',(query,expected)=>{
  const {container}=render(<Glossary/>);fireEvent.change(screen.getByRole('searchbox'),{target:{value:query}});
  expect([...container.querySelectorAll('summary')].map(x=>x.textContent)).toContain(expected);
 });
 it('explains assumptions in Indonesian and gives an empty-state reset',()=>{
  render(<Glossary/>);const input=screen.getByRole('searchbox');
  fireEvent.change(input,{target:{value:'delta t'}});
  const item=screen.getByText('ΔT / Delta T').closest('details');
  expect(within(item).getByText(/TT − UT1/)).toBeTruthy();expect(within(item).getByText(/tidak pasti/)).toBeTruthy();
  fireEvent.change(input,{target:{value:'tidakadaistilahxyz'}});expect(screen.getByText(/Istilah tidak ditemukan/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Hapus pencarian'}));expect(screen.getByText('Hilal')).toBeTruthy();
 });
 it('displays English definitions while retaining bilingual search',()=>{
  locale.language='en';render(<Glossary/>);fireEvent.change(screen.getByRole('searchbox'),{target:{value:'deklinasi'}});
  const item=screen.getByText('Declination').closest('details');expect(within(item).getByText(/north–south coordinate/)).toBeTruthy();
 });
});
