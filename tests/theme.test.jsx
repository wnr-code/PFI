// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
vi.mock('../src/state.jsx', () => ({ usePFI: () => ({page:'pengaturan',t:(id)=>id,lang:'id',data:{account:null},site:'',setSite:()=>{},open:()=>{}}), go:()=>{} }));
import { ThemeProvider, THEME_KEY } from '../src/theme.jsx';
import { Topbar } from '../src/components/Shell.jsx';
import Pengaturan from '../src/pages/Pengaturan.jsx';

afterEach(() => { cleanup(); localStorage.clear(); delete document.documentElement.dataset.theme; vi.restoreAllMocks(); });
const view = () => render(<ThemeProvider><Topbar/><Pengaturan/></ThemeProvider>);
describe('local appearance', () => {
  it('keeps the topbar and settings in sync and restores the choice', () => {
    const first = view();
    const toggle = screen.getByRole('switch', {name:'Tema siang'});
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('day');
    expect(screen.getByRole('button',{name:/Siang Terang/}).getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(THEME_KEY)).toBe('day');
    first.unmount(); view();
    expect(screen.getByRole('switch',{name:'Tema siang'}).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button',{name:/Malam Tenang/}));
    expect(document.documentElement.dataset.theme).toBe('night');
    expect(localStorage.getItem(THEME_KEY)).toBe('night');
  });
  it('continues working when storage is unavailable', () => {
    vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('blocked'); });
    view(); fireEvent.click(screen.getByRole('switch',{name:'Tema siang'}));
    expect(document.documentElement.dataset.theme).toBe('day');
  });
});
