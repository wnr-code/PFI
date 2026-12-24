// @vitest-environment happy-dom
import React from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HilalChain } from '../src/components/HilalChain.jsx';
afterEach(cleanup);
const t = value => value;
it('fills the ending month and coordinates from an explicit Hisab result, never automatically overwriting edits', () => {
  const { container } = render(<HilalChain t={t} seed={{ year: 1448, month: 1, lat: -7.3, lon: 108.2, elev: 350, offset: 7 }}/ >);
  const inputs = container.querySelectorAll('form input');
  expect(inputs[0].value).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Isi dari hasil Hisab di atas' }));
  expect([...inputs].map(input => input.value)).toEqual(['1447', '12', '-7.3', '108.2', '350', '7']);
  fireEvent.change(inputs[2], { target: { value: '-7.4' } });
  expect(inputs[2].value).toBe('-7.4');
});
