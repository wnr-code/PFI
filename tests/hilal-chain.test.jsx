// @vitest-environment happy-dom
import React from 'react';
import {afterEach,describe,it,expect} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {HilalChain} from '../src/components/HilalChain.jsx';
afterEach(cleanup);
const t=(id)=>id;
describe('rangkaian hilal kitab',()=>{
 it('requires fields, calculates, and clears stale results after an edit',()=>{
  render(<HilalChain t={t}/>);
  fireEvent.click(screen.getByRole('button',{name:'Hitung rangkaian kitab'}));
  expect(screen.getByRole('alert').textContent).toMatch(/Isi seluruh/);
  const fields=[['Tahun bulan berakhir (H)','1434'],['Bulan berakhir (1–12)','8'],['Lintang rangkaian (°; utara positif)','-7.2'],['Bujur rangkaian (°; timur positif)','113.25'],['Elevasi rangkaian (m)','5'],['Zona UTC tetap (jam)','7']];
  for(const [label,value] of fields) fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fireEvent.click(screen.getByRole('button',{name:'Hitung rangkaian kitab'}));
  expect(screen.getByText('Hasil perkiraan rangkaian kitab')).toBeTruthy();
  expect(screen.getAllByText(/2013-07-08/).length).toBeGreaterThan(0);
  expect(screen.getByText('Nurul Hilal tabel kitab')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Lintang rangkaian (°; utara positif)'),{target:{value:'89'}});
  expect(screen.queryByText('Hasil perkiraan rangkaian kitab')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Hitung rangkaian kitab'}));
  expect(screen.getByRole('alert').textContent).toMatch(/Ghurub/);
 });
});
