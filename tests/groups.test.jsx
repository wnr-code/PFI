// @vitest-environment happy-dom
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const ctx = vi.hoisted(() => ({ data: { account: { id: 'a' }, groups: ['g'] }, t: (id) => id, refresh: vi.fn(async () => {}), tell: vi.fn(), open: vi.fn() }));
vi.mock('../src/state.jsx', () => ({ usePFI: () => ctx }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(async (path) => path === '/api/groups' ? [{id:'g',name:'Hilal',description:'Grup',members:2}] : path.endsWith('/members') ? {name:'Hilal',coordinator:'a',members:[{id:'a',name:'A'},{id:'b',name:'B'}]} : {ok:true}) }));
import { api } from '../src/lib/api.js';
import GroupManager from '../src/components/GroupManager.jsx';
beforeEach(() => {
  ctx.data.account = { id: 'a' };
  ctx.data.groups = ['g'];
  ctx.open = vi.fn();
  vi.clearAllMocks();
});
afterEach(() => cleanup());
it('allows the coordinator to choose a member and transfer the role', async () => {
  window.confirm = vi.fn(() => true);
  render(<GroupManager/>);
  fireEvent.click(await screen.findByRole('button', { name:'Anggota' }));
  fireEvent.change(await screen.findByLabelText('Alihkan koordinator'), { target: {value:'b'} });
  fireEvent.click(screen.getByRole('button', {name:'Alihkan'}));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/api/groups/g/coordinator', 'PUT', {userId:'b'}));
  await waitFor(() => expect(screen.getByText('B · Koordinator')).toBeTruthy());
});

it('opens authentication for a guest join without sending a mutation', async () => {
  ctx.data.account = null;
  ctx.data.groups = [];
  render(<GroupManager/>);
  fireEvent.click(await screen.findByRole('button', { name: 'Bergabung' }));
  expect(ctx.open).toHaveBeenCalledWith('auth');
  expect(api.mock.calls.some(([, method]) => method === 'POST')).toBe(false);
});
