// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
vi.mock('../src/state.jsx', () => ({ usePFI: () => ({page:'pengaturan',t:(id)=>id,lang:'id',data:{account:null},site:'',setSite:()=>{},open:()=>{}}), go:vi.fn() }));
import { ThemeProvider, THEME_KEY, RED_VISION_KEY } from '../src/theme.jsx';
import { Topbar } from '../src/components/Shell.jsx';
import Pengaturan from '../src/pages/Pengaturan.jsx';
import { go } from '../src/state.jsx';

afterEach(() => { cleanup(); localStorage.clear(); delete document.documentElement.dataset.theme; delete document.documentElement.dataset.redVision; vi.restoreAllMocks(); });
const view = () => render(<ThemeProvider><Topbar/><Pengaturan/></ThemeProvider>);
describe('local appearance', () => {
  it('offers a public privacy policy from settings', () => {
    view();
    expect(screen.getByRole('link',{name:/Kebijakan Privasi/}).getAttribute('href')).toBe('/kebijakan-privasi');
  });
  it('shows only the five requested palettes and defaults to Monochrome', () => {
    view();
    const group = screen.getByRole('group',{name:'Pilihan tema'});
    expect(group.querySelectorAll('button')).toHaveLength(5);
    expect(screen.getByRole('button',{name:/^Monochrome/}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('switch',{name:'Tema siang'})).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('monochrome');
  });
  it('continues working when storage is unavailable', () => {
    const get = vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const set = vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('blocked'); });
    try { view(); fireEvent.click(screen.getByRole('button',{name:/^Solar Daylight/}));
      expect(document.documentElement.dataset.theme).toBe('solar');
    } finally { set.mockRestore(); get.mockRestore(); }
  });
  it.each([['day','solar'],['night','monochrome']])('maps legacy %s to %s', (legacy, expected) => {
    localStorage.setItem(THEME_KEY, legacy);
    view();
    expect(document.documentElement.dataset.theme).toBe(expected);
  });
  it.each([
    ['monochrome','Monochrome'], ['solar','Solar Daylight'], ['atlas','Atlas Editorial'],
    ['amber','Amber Phosphor'], ['bento','Bento Telemetry'],
  ])('selects and restores %s without affecting red mode', (id, label) => {
    const first = view();
    fireEvent.click(screen.getByRole('button', {name: new RegExp('^' + label)}));
    expect(document.documentElement.dataset.theme).toBe(id);
    expect(document.documentElement.dataset.redVision).toBe('off');
    expect(localStorage.getItem(THEME_KEY)).toBe(id);
    first.unmount(); view();
    expect(screen.getByRole('button', {name: new RegExp('^' + label)}).getAttribute('aria-pressed')).toBe('true');
  });
  it('keeps red mode separate from the chosen palette and restores both', () => {
    const first = view();
    fireEvent.click(screen.getByRole('button',{name:/^Atlas Editorial/}));
    fireEvent.click(screen.getByRole('switch',{name:'Aktifkan Mode Merah'}));
    expect(document.documentElement.dataset.redVision).toBe('on');
    expect(document.documentElement.dataset.theme).toBe('atlas');
    expect(localStorage.getItem(RED_VISION_KEY)).toBe('on');
    fireEvent.click(screen.getByRole('button',{name:/^Bento Telemetry/}));
    expect(document.documentElement.dataset.redVision).toBe('on');
    first.unmount(); view();
    expect(screen.getByRole('switch',{name:'Aktifkan Mode Merah'}).getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.dataset.theme).toBe('bento');
    fireEvent.click(screen.getByRole('switch',{name:'Aktifkan Mode Merah'}));
    expect(document.documentElement.dataset.redVision).toBe('off');
    expect(document.documentElement.dataset.theme).toBe('bento');
  });
  it('falls back to Monochrome for unknown saved values', () => {
    localStorage.setItem(THEME_KEY, 'not-a-theme');
    view();
    expect(document.documentElement.dataset.theme).toBe('monochrome');
  });
  it('continues to apply red mode if storage is blocked', () => {
    const get = vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const set = vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('blocked'); });
    try { view(); fireEvent.click(screen.getByRole('switch',{name:'Aktifkan Mode Merah'}));
      expect(document.documentElement.dataset.redVision).toBe('on');
    } finally { set.mockRestore(); get.mockRestore(); }
  });

  it('exposes theme settings from the topbar without signing in', () => {
    view();
    fireEvent.click(screen.getByRole('button',{name:'Pilihan tema dan Mode Merah'}));
    expect(go).toHaveBeenCalledWith('pengaturan');
  });
  it('synchronizes appearance changes from another tab', () => {
    view();
    localStorage.setItem(THEME_KEY, 'amber');
    localStorage.setItem(RED_VISION_KEY, 'on');
    fireEvent(window, new StorageEvent('storage', { key: THEME_KEY }));
    fireEvent(window, new StorageEvent('storage', { key: RED_VISION_KEY }));
    expect(document.documentElement.dataset.theme).toBe('amber');
    expect(document.documentElement.dataset.redVision).toBe('on');
  });

});
