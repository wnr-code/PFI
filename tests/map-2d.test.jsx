// @vitest-environment happy-dom
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
const fake=vi.hoisted(()=>({layers:[],markers:[],maps:[],api:vi.fn(),offline:vi.fn()}));
vi.mock('../src/state.jsx',()=>({usePFI:()=>({data:{site:'tasik',account:null},t:(id)=>id,lang:'id'})}));
vi.mock('../src/lib/api.js',()=>({api:fake.api,offlineGet:fake.offline}));
vi.mock('leaflet',()=>{
 const map=vi.fn(()=>{
  const active=new Set();
  const obj={setView:vi.fn(function(){return obj;}),hasLayer:layer=>active.has(layer),removeLayer:layer=>active.delete(layer),invalidateSize:vi.fn(),remove:vi.fn(),_active:active};
  fake.maps.push(obj);return obj;
 });
 const tileLayer=vi.fn((url)=>{
  const layer={url,events:{},on:vi.fn(function(name,fn){layer.events[name]=fn;return layer;}),addTo:vi.fn(function(m){m._active.add(layer);return layer;})};
  fake.layers.push(layer);return layer;
 });
 const layerGroup=vi.fn(()=>({addTo:vi.fn(function(){return this;}),clearLayers:vi.fn()}));
 const marker=vi.fn((point,options)=>{
  const obj={point,options,addTo:vi.fn(function(){return obj;}),bindTooltip:vi.fn(),on:vi.fn()};fake.markers.push(obj);return obj;
 });
 const circle=vi.fn(()=>({addTo:vi.fn(function(){return this;})}));
 return {default:{map,tileLayer,layerGroup,marker,circle,divIcon:vi.fn(value=>value)}};
});
import PetaRukyat from '../src/pages/PetaRukyat.jsx';

beforeEach(()=>{fake.layers.length=0;fake.markers.length=0;fake.maps.length=0;fake.api.mockReset();fake.offline.mockReset();fake.api.mockResolvedValue([]);fake.offline.mockResolvedValue([]);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('2D map controls and trustworthy data',()=>{
 it('loads a local renderer, switches basemaps and offers a reset',async()=>{
  render(<PetaRukyat/>);fireEvent.click(screen.getByRole('button',{name:'Peta 2D'}));
  await waitFor(()=>expect(fake.maps.length).toBe(1));
  const map=fake.maps[0];expect(screen.getByRole('region',{name:'Peta laporan rukyat 2D'})).toBeTruthy();
  expect(screen.getByText(/Peta dasar memerlukan internet/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Tampilan peta'),{target:{value:'satellite'}});
  expect(map.hasLayer(fake.layers[1])).toBe(true);expect(map.hasLayer(fake.layers[0])).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'Lihat Indonesia'}));
  expect(map.setView).toHaveBeenCalledWith([-2.5,118],4.5);
  fake.layers[1].events.tileerror();
  expect(await screen.findByText(/Sebagian ubin peta gagal dimuat/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Muat ulang peta'}));
  await waitFor(()=>expect(fake.maps.length).toBe(2));expect(map.remove).toHaveBeenCalled();
 });
 it('filters null coordinates and private cached reports, and treats labels as text',async()=>{
  fake.api.mockRejectedValue(new Error('offline'));
  fake.offline.mockResolvedValue([
   {id:'valid',type:'rukyat',status:'verified',latitude:0,longitude:0,city:'<img src=x onerror=bad()>'},
   {id:'missing',type:'rukyat',status:'verified',latitude:null,longitude:0,city:'No latitude'},
   {id:'blank',type:'rukyat',status:'verified',latitude:' ',longitude:0,city:'Blank latitude'},
   {id:'private',type:'rukyat',status:'verified',latitude:1,longitude:2,group:'private',city:'Private'},
  ]);
  render(<PetaRukyat/>);fireEvent.click(screen.getByRole('button',{name:'Peta 2D'}));
  await waitFor(()=>expect(fake.markers.length).toBe(1));
  const tip=fake.markers[0].bindTooltip.mock.calls[0][0];expect(tip.textContent).toBe('<img src=x onerror=bad()>');expect(tip.querySelector('img')).toBeNull();
  expect(screen.queryByText('No latitude')).toBeNull();expect(screen.queryByText('Private')).toBeNull();
  expect(screen.getByText('Data offline mungkin tidak terbaru.')).toBeTruthy();
 });
 it('does not invent zero GPS accuracy when unavailable',async()=>{
  const original=navigator.geolocation;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:vi.fn(success=>success({coords:{latitude:-7,longitude:108,accuracy:null}}))}});
  try {
   render(<PetaRukyat/>);fireEvent.click(screen.getByRole('button',{name:'Peta 2D'}));await waitFor(()=>expect(fake.maps.length).toBe(1));
   fireEvent.click(screen.getByRole('button',{name:'Lokasi saya'}));
   expect(await screen.findByText('Akurasi GPS tidak tersedia')).toBeTruthy();
   expect(fake.maps[0].setView).toHaveBeenCalledWith([-7,108],15,{animate:true});
  } finally {Object.defineProperty(navigator,'geolocation',{configurable:true,value:original});}
 });
});
