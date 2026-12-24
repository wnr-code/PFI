/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BottomNav, primarySection } from '../src/components/Shell.jsx';
import Jelajah from '../src/pages/Jelajah.jsx';
import AkunHub from '../src/pages/AkunHub.jsx';
import { go } from '../src/state.jsx';

const context = { page:'beranda', data:{account:null}, t:(id)=>id, open:vi.fn() };
vi.mock('../src/state.jsx', () => ({ usePFI:()=>context, go:vi.fn() }));
beforeEach(()=>{cleanup();context.page='beranda';context.data={account:null};vi.clearAllMocks()});
afterEach(()=>cleanup());

describe('canonical navigation',()=>{
  it('has five unique destinations, mapping secondary tools to their owner',()=>{
    render(<BottomNav/>);
    const items=[...screen.getByRole('navigation',{name:'Navigasi bawah'}).querySelectorAll('.bottom-item')];
    expect(items.map(item=>item.textContent)).toEqual(['Beranda','Jelajah','Peta','Komunitas','Profil']);
    expect(new Set(items.map(item=>item.getAttribute('href'))).size).toBe(5);
    expect(primarySection('kalender')).toBe('jelajah');
    expect(primarySection('laporan')).toBe('komunitas');
    expect(primarySection('pengaturan')).toBe('akun');
  });
  it('keeps tools in Jelajah, account preferences and privileged access in Akun',()=>{
    render(<Jelajah/>);
    expect(screen.getByRole('button',{name:/Kalender Hijriah/})).toBeTruthy();
    expect(screen.queryByRole('button',{name:/Peta/})).toBeNull();
    cleanup();render(<AkunHub/>);
    expect(screen.getByRole('button',{name:/Tampilan & pengaturan/})).toBeTruthy();
    expect(screen.queryByRole('button',{name:/Moderasi/})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:/Masuk/}));
    expect(context.open).toHaveBeenCalledWith('auth');
    cleanup();context.data={account:{id:'owner',role:'owner',name:'Owner'}};render(<AkunHub/>);
    expect(screen.getByRole('button',{name:/Moderasi/})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/Validasi lembaga/}));
    expect(go).toHaveBeenCalledWith('validasi-lembaga');
  });
});
