// @vitest-environment happy-dom
import React from 'react';
import {afterEach, expect, it} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {HilalHorizonKitab} from '../src/components/HilalHorizonKitab.jsx';
import {dataGerakKitab} from '../src/lib/adDurrulMotion.js';

afterEach(cleanup);
it('shows the printed z subtraction and warns about the azimuth seam',()=>{
 const motion=dataGerakKitab({year:1434,month:8,day:29,hour:17,minute:57,second:7,longitude:113.25}).result;
 render(<HilalHorizonKitab t={id=>id} motion={motion} initialST="176" initialLongitude="113.25"/>);
 fireEvent.change(screen.getByLabelText('Lintang (°; utara positif)'),{target:{value:'64'}});
 fireEvent.change(screen.getByLabelText('Elevasi (m)'),{target:{value:'5'}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung horizon dari tabel kitab'}));
 expect(screen.getByText('Beda azimut z kitab').nextSibling.textContent).toMatch(/^-334\.0105/);
 expect(screen.getByText(/Azimut melintasi 0°/).textContent).toMatch(/25\.9895°/);
});


it('refuses an inconsistent bound ST even if a readonly field is modified programmatically',()=>{
 const motion=dataGerakKitab({year:1434,month:8,day:29,hour:17,minute:57,second:7,longitude:113.25}).result;
 render(<HilalHorizonKitab t={id=>id} motion={motion} initialST={String(motion.ST)} initialLongitude="113.25" initialSite={{latitude:-7.2,elevation:5}} bindMotion/>);
 fireEvent.change(screen.getByLabelText('Waktu najmi ST (°)'),{target:{value:'120'}});
 fireEvent.click(screen.getByRole('button',{name:'Hitung horizon dari tabel kitab'}));
 expect(screen.getByRole('alert').textContent).toMatch(/harus sesuai sumber/);
 expect(screen.queryByText('Hasil horizon tabel kitab')).toBeNull();
});
