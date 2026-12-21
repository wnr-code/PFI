// @vitest-environment happy-dom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const harness = vi.hoisted(() => ({ context: {}, go: vi.fn() }));
vi.mock('../src/state.jsx', () => ({
  usePFI: () => harness.context,
  go: harness.go,
}));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn() }));

import Onboarding from '../src/pages/Onboarding.jsx';
import { api } from '../src/lib/api.js';

const account = {
  id: 'google-new', name: 'Nama Google', email: 'google@example.test',
  username: 'nama-google', whatsapp: '', org: '', bio: '',
  avatarUrl: 'https://example.test/avatar.jpg', coverTheme: 'orbit',
  role: 'observer', verification: 'none', onboardingRequired: true,
};

beforeEach(() => {
  harness.context = {
    data: { account },
    t: (id) => id,
    tell: vi.fn(),
    update: vi.fn(),
  };
  api.mockReset();
  harness.go.mockReset();
});
afterEach(() => cleanup());

describe('Google first-login onboarding', () => {
  it('prefills Google identity and asks for the missing private identity fields', () => {
    render(<Onboarding />);
    expect(screen.getByLabelText(/Nama lengkap/i).value).toBe('Nama Google');
    expect(screen.getByLabelText(/Email Google/i).value).toBe('google@example.test');
    expect(screen.getByLabelText(/Nama pengguna/i).value).toBe('nama-google');
    expect(screen.getByLabelText(/Nomor WhatsApp/i).value).toBe('');
    expect(api).not.toHaveBeenCalled();
  });

  it('saves the completed identity once and continues to the private profile', async () => {
    api.mockResolvedValue({
      ...account, name: 'Nama Lengkap', username: 'pengamat-baru',
      whatsapp: '+628123456789', org: 'Observatorium', bio: 'Pengamat hilal',
      onboardingRequired: false,
    });
    render(<Onboarding />);
    fireEvent.change(screen.getByLabelText(/Nama lengkap/i), { target: { value: 'Nama Lengkap' } });
    fireEvent.change(screen.getByLabelText(/Nama pengguna/i), { target: { value: 'pengamat-baru' } });
    fireEvent.change(screen.getByLabelText(/Nomor WhatsApp/i), { target: { value: '+628123456789' } });
    fireEvent.change(screen.getByLabelText(/Organisasi/i), { target: { value: 'Observatorium' } });
    fireEvent.change(screen.getByLabelText(/Tentang Anda/i), { target: { value: 'Pengamat hilal' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan dan lanjutkan/i }));

    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/profile', 'PUT', expect.objectContaining({
      name: 'Nama Lengkap', username: 'pengamat-baru', whatsapp: '+628123456789',
      org: 'Observatorium', bio: 'Pengamat hilal', completeOnboarding: true,
    })));
    await waitFor(() => expect(harness.go).toHaveBeenCalledWith('profil'));
    expect(harness.context.update).toHaveBeenCalledWith({
      account: expect.objectContaining({ onboardingRequired: false, whatsapp: '+628123456789' }),
    });
  });

  it('does not show the identity form again after onboarding is complete', () => {
    harness.context.data.account = { ...account, onboardingRequired: false };
    render(<Onboarding />);
    expect(screen.queryByRole('button', { name: /Simpan dan lanjutkan/i })).toBeNull();
    expect(screen.getByText(/Onboarding sudah selesai/i)).toBeTruthy();
  });
});
