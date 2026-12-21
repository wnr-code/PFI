// @vitest-environment happy-dom
import React from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
const context={t:(id,en)=>context.lang==='en'?en:id,lang:'id',data:{account:null},tell:vi.fn()};
vi.mock('../src/state.jsx',()=>({usePFI:()=>context}));
vi.mock('../src/lib/api.js',()=>({api:vi.fn()}));
import {PedomanKeanggotaan,PedomanLembaga,PedomanVerifikasi,PedomanKeahlian,PedomanRukyat,PedomanEtika} from '../src/pages/PedomanDetail.jsx';

afterEach(()=>{cleanup();context.lang='id';vi.clearAllMocks();});
describe('guideline pages',()=>{
 it.each([
  [PedomanKeanggotaan,'Pedoman Keanggotaan'],[PedomanLembaga,'Pedoman Lembaga Mitra'],
  [PedomanVerifikasi,'Pedoman Verifikasi Pengamat'],[PedomanKeahlian,'Pedoman Verifikasi Keahlian Falak'],
  [PedomanRukyat,'Pedoman Laporan Rukyat'],[PedomanEtika,'Etika dan Kebijakan Komunitas'],
 ])('renders %s with working contents links', (Page,title)=>{
  render(<Page/>);expect(screen.getByRole('heading',{level:1,name:title})).toBeTruthy();
  expect(screen.getByRole('link',{name:/Kembali ke Pusat Pedoman/}).getAttribute('href')).toBe('/pengaturan');
  const nav=screen.getByRole('navigation',{name:'Daftar isi pedoman'});const links=within(nav).getAllByRole('link');
  expect(links).toHaveLength(4);
  links.forEach((link,index)=>{const id=`bagian-${index+1}`;expect(link.getAttribute('href')).toBe(`#${id}`);expect(document.getElementById(id)?.querySelector('h2')?.textContent).toBe(link.textContent.slice(2));});
 });
 it('moves keyboard focus and scrolls to the chosen section without rerouting',()=>{
  render(<PedomanKeanggotaan/>);
  const target=document.getElementById('bagian-2');target.scrollIntoView=vi.fn();
  fireEvent.click(within(screen.getByRole('navigation',{name:'Daftar isi pedoman'})).getAllByRole('link')[1]);
  expect(target.scrollIntoView).toHaveBeenCalledWith({block:'start'});expect(document.activeElement).toBe(target);
 });
 it('offers translated contents and headings in English',()=>{
  context.lang='en';render(<PedomanKeanggotaan/>);
  expect(screen.getByRole('heading',{level:1,name:'Membership Guidelines'})).toBeTruthy();
  expect(within(screen.getByRole('navigation',{name:'Guideline contents'})).getByRole('link',{name:'Who may join'})).toBeTruthy();
 });
 it('renders the institution form and prepares a readable draft without signing in',()=>{
  render(<PedomanLembaga/>);
  fireEvent.change(screen.getByLabelText('Nama resmi lembaga *'),{target:{value:'Lembaga Uji'}});
  fireEvent.click(screen.getByRole('button',{name:'Buat draf untuk disalin'}));
  const draft=screen.getByLabelText('Draf untuk disalin').value;
  expect(draft).toContain('Nama lembaga: Lembaga Uji');expect(draft).toContain('\n');expect(draft).not.toContain('\\n');
  expect(screen.queryByRole('button',{name:'Kirim pengajuan resmi'})).toBeNull();
 });
});
